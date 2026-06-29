import json
import sys
from django.conf import settings
sys.path.append(str(settings.BASE_DIR / 'enc'))
import ecdh_helper
import dnaxorenc

from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from .models import DeviceStats, RewardBlock

# In-memory registries (reset on server restart).
connected_clients = {}  # channel_name -> device info dict
_db_status_reset_done = False

# Unused now that credit calculation is time-based:
# CREDIT_SUCCESS = 10
# CREDIT_ERROR = 2


@database_sync_to_async
def reset_all_device_statuses():
    """Mark all devices as disconnected on server startup."""
    DeviceStats.objects.update(status='Disconnected')


class ClientConsumer(AsyncWebsocketConsumer):
    """Handles WebSocket connections from client contributor pages."""

    async def connect(self):
        global _db_status_reset_done
        if not _db_status_reset_done:
            _db_status_reset_done = True
            await reset_all_device_statuses()

        ip = self.scope['client'][0] if self.scope.get('client') else 'Unknown'
        connected_clients[self.channel_name] = {
            'ip': ip,
            'mac': 'Pending...',
            'nickname': 'Pending...',
            'channel_name': self.channel_name,
            'credits': 0,
            'last_task': 'None',
            'last_duration': '-',
            'last_credit': 0,
        }
        await self.channel_layer.group_add('clients_updates', self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        info = connected_clients.pop(self.channel_name, None)
        if info:
            mac = info.get('mac')
            if mac and mac != 'Pending...':
                await self._update_device_status(mac, 'Disconnected')

        await self.channel_layer.group_discard('clients_updates', self.channel_name)
        await self._broadcast_all()

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            msg_type = data.get('type')

            if msg_type == 'register':
                await self._handle_register(data)
            elif msg_type == 'task_result':
                await self._handle_task_result(data)
            elif msg_type == 'encrypted_task_result':
                client = connected_clients.get(self.channel_name, {})
                shared_password = client.get('shared_password')
                if shared_password:
                    try:
                        encrypted_dna = data.get('encrypted_data', '')
                        decrypted_bytes = dnaxorenc.mode2_decrypt(encrypted_dna, shared_password)
                        decrypted_str = decrypted_bytes.decode('utf-8')
                        decrypted_data = json.loads(decrypted_str)
                        
                        decrypted_data['admin_channel'] = data.get('admin_channel')
                        decrypted_data['encrypted_data'] = encrypted_dna
                        await self._handle_task_result(decrypted_data)
                    except Exception as dec_err:
                        print(f"Decryption error for task result: {dec_err}")
                else:
                    print("Encryption error: No shared password agreed for client.")
        except Exception as e:
            print(f'ClientConsumer error: {e}')

    # ── Registration ──────────────────────────────────────────

    async def _handle_register(self, data):
        mac = data.get('mac', 'Unknown')
        nickname = data.get('nickname', '')
        client = connected_clients.get(self.channel_name)
        if not client:
            return

        client['mac'] = mac
        client['nickname'] = nickname or mac

        client_pem = data.get('public_key')
        if client_pem:
            try:
                server_private, server_public = ecdh_helper.generate_ecdh_keypair()
                client_public_key = ecdh_helper.deserialize_public_key(client_pem.encode('utf-8'))
                shared_password = ecdh_helper.compute_shared_password(server_private, client_public_key)
                client['shared_password'] = shared_password
                
                server_pem = ecdh_helper.serialize_public_key(server_public).decode('utf-8')
                await self.send(text_data=json.dumps({
                    'type': 'handshake_response',
                    'server_public_key': server_pem
                }))
                print(f"[Handshake] ECDH exchange completed for MAC: {mac}. Shared key derived.")
            except Exception as exchange_err:
                print(f"ECDH exchange error for MAC {mac}: {exchange_err}")

        device = await self._get_or_create_device(mac, client['ip'], nickname)

        # Sync restored stats into the active connection
        client['credits'] = device.credits
        client['last_task'] = device.last_task
        client['last_duration'] = device.last_duration
        client['last_credit'] = device.last_credit

        await self._broadcast_all()

    # ── Task result ───────────────────────────────────────────

    async def _handle_task_result(self, data):
        admin_channel = data.get('admin_channel')
        result = data.get('result')
        error = data.get('error')
        duration = data.get('duration', 0)

        client = connected_clients.get(self.channel_name, {})
        mac = client.get('mac')

        if mac and mac != 'Pending...':
            if data.get('task_type') == 'array_stat':
                task_str = f"Array {data.get('stat_type', '').replace('_', ' ').capitalize()}"
                array_length = data.get('array_length', 20)
                task_weight = max(10, array_length * 2)
            else:
                task_str = f"{data.get('valA', '')} {data.get('operator', '')} {data.get('valB', '')}"
                task_weight = 3  # Simple task — lower credit weight

            if error:
                credit = 2
            else:
                # Time-based credit: faster devices get more credit (inversely proportional to duration)
                credit = max(1, int(round((task_weight * 10.0) / (float(duration) + 1.0))))
            duration_str = f'{duration}ms'

            device = await self._update_device_task_result(mac, task_str, duration_str, credit)
            if device:
                client['credits'] = device.credits
                client['last_task'] = task_str
                client['last_duration'] = duration_str
                client['last_credit'] = credit

                # Broadcast blockchain update
                update_data = await self._get_blockchain_update_data()
                await self.channel_layer.group_send('blockchain_updates', {
                    'type': 'blockchain.update',
                    'data': update_data
                })

        if admin_channel:
            event_data = {
                'type': 'task_result_event',
                'client_mac': mac or 'Unknown',
                'client_ip': client.get('ip', 'Unknown'),
                'result': result,
                'error': error,
            }
            for k, v in data.items():
                if k not in ['type', 'admin_channel', 'result', 'error']:
                    event_data[k] = v
            await self.channel_layer.send(admin_channel, event_data)

        await self._broadcast_all()

    # ── Channel layer event handlers ──────────────────────────

    async def compute_task(self, event):
        """Forward a calculation task from admin to the client browser."""
        payload = {
            'type': 'task',
            'admin_channel': event['admin_channel'],
        }
        for k, v in event.items():
            if k not in ['type', 'admin_channel']:
                payload[k] = v

        client = connected_clients.get(self.channel_name, {})
        shared_password = client.get('shared_password')
        
        if shared_password:
            try:
                task_data = {k: v for k, v in payload.items() if k != 'admin_channel'}
                task_json_bytes = json.dumps(task_data).encode('utf-8')
                encrypted_dna = dnaxorenc.mode2_encrypt(task_json_bytes, shared_password)
                
                await self.send(text_data=json.dumps({
                    'type': 'encrypted_task',
                    'admin_channel': payload['admin_channel'],
                    'encrypted_data': encrypted_dna
                }))

                # Notify admin dashboard with the encrypted task details
                await self.channel_layer.send(payload['admin_channel'], {
                    'type': 'admin_task_dispatched_event',
                    'client_mac': client.get('mac', 'Unknown'),
                    'encrypted_data': encrypted_dna
                })
            except Exception as enc_err:
                print(f"Task encryption error: {enc_err}")
                await self.send(text_data=json.dumps(payload))
        else:
            await self.send(text_data=json.dumps(payload))

    async def client_update_leaderboard(self, event):
        """Push updated leaderboard data to the client browser."""
        await self.send(text_data=json.dumps({
            'type': 'leaderboard',
            'leaderboard': event['leaderboard'],
        }))

    # ── Broadcast helpers ─────────────────────────────────────

    async def _broadcast_all(self):
        """Update both admin device list and client leaderboard."""
        await self._broadcast_devices()
        await self._broadcast_leaderboard()

    async def _broadcast_devices(self):
        await self.channel_layer.group_send('admin_updates', {
            'type': 'admin.update_devices',
            'devices': list(connected_clients.values()),
        })

    async def _broadcast_leaderboard(self):
        leaderboard = await self._get_all_leaderboard_devices()
        await self.channel_layer.group_send('clients_updates', {
            'type': 'client.update_leaderboard',
            'leaderboard': leaderboard,
        })
        await self.channel_layer.group_send('admin_updates', {
            'type': 'admin.update_leaderboard',
            'leaderboard': leaderboard,
        })

    # ── Database helpers ──────────────────────────────────────

    @database_sync_to_async
    def _get_or_create_device(self, mac, ip, nickname=""):
        device, created = DeviceStats.objects.get_or_create(
            mac=mac,
            defaults={
                'ip': ip,
                'nickname': nickname or mac,
                'credits': 0,
                'last_task': 'None',
                'last_duration': '-',
                'last_credit': 0,
                'status': 'Connected',
            }
        )
        device.ip = ip
        device.status = 'Connected'
        if nickname:
            device.nickname = nickname
        device.save()
        return device

    @database_sync_to_async
    def _update_device_task_result(self, mac, task_str, duration_str, credit):
        try:
            device = DeviceStats.objects.get(mac=mac)
            device.credits += credit
            device.last_task = task_str
            device.last_duration = duration_str
            device.last_credit = credit
            device.save()

            # Record block in blockchain
            RewardBlock.objects.create(
                server="AdminServer",
                device_mac=mac,
                reward=credit
            )

            return device
        except DeviceStats.DoesNotExist:
            return None

    @database_sync_to_async
    def _get_blockchain_update_data(self):
        blocks_qs = RewardBlock.objects.order_by('id')
        blocks_list = list(blocks_qs)
        
        is_secure = True
        tampered_block_id = None
        prev_calculated_hash = "0"
        
        for block in blocks_list:
            generated = block.generate_hash()
            block.self_hash_valid = (block.current_hash == generated)
            block.link_valid = (block.previous_hash == prev_calculated_hash)
            block.is_secure = block.self_hash_valid and block.link_valid
            
            block.calculated_hash = generated
            block.calculated_hash_prev = prev_calculated_hash
            
            if not block.is_secure:
                is_secure = False
                if tampered_block_id is None:
                    tampered_block_id = block.id
                    
            prev_calculated_hash = generated
            
        total_blocks = len(blocks_list)
        total_rewards = sum(b.reward for b in blocks_list)
        
        device_nicknames = {d.mac: d.nickname for d in DeviceStats.objects.exclude(nickname='')}
        
        if not blocks_list:
            return {
                'total_blocks': 0,
                'total_rewards': 0,
                'is_secure': True,
                'tampered_block_id': None,
                'latest_block': None
            }
            
        latest = blocks_list[-1]
        nickname = device_nicknames.get(latest.device_mac, "")
        
        from django.utils.timezone import localtime
        timestamp_str = localtime(latest.timestamp).strftime('%Y-%m-%d %H:%M:%S')
        
        return {
            'total_blocks': total_blocks,
            'total_rewards': total_rewards,
            'is_secure': is_secure,
            'tampered_block_id': tampered_block_id,
            'latest_block': {
                'id': latest.id,
                'timestamp': timestamp_str,
                'device_mac': latest.device_mac,
                'nickname': nickname,
                'reward': latest.reward,
                'previous_hash': latest.previous_hash,
                'current_hash': latest.current_hash,
                'self_hash_valid': latest.self_hash_valid,
                'link_valid': latest.link_valid,
                'calculated_hash': latest.calculated_hash,
                'calculated_hash_prev': latest.calculated_hash_prev,
                'is_secure': latest.is_secure
            }
        }

    @database_sync_to_async
    def _update_device_status(self, mac, status):
        DeviceStats.objects.filter(mac=mac).update(status=status)

    @database_sync_to_async
    def _get_all_leaderboard_devices(self):
        return list(
            DeviceStats.objects.values(
                'mac', 'ip', 'nickname', 'last_task', 'last_duration', 'last_credit', 'credits', 'status'
            ).order_by('-credits')
        )


class AdminConsumer(AsyncWebsocketConsumer):
    """Handles WebSocket connections from the admin dashboard."""

    async def connect(self):
        global _db_status_reset_done
        if not _db_status_reset_done:
            _db_status_reset_done = True
            await reset_all_device_statuses()

        await self.channel_layer.group_add('admin_updates', self.channel_name)
        await self.accept()

        leaderboard = await self._get_all_leaderboard()
        await self.send(text_data=json.dumps({
            'devices': list(connected_clients.values()),
            'leaderboard': leaderboard,
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard('admin_updates', self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            msg_type = data.get('type')

            if msg_type == 'calculate':
                await self._handle_calculate(data)
            elif msg_type == 'clear_leaderboard':
                await self._clear_all_leaderboard_data()
            elif msg_type == 'verify_blockchain':
                await self._handle_verify_blockchain()
        except Exception as e:
            print(f'AdminConsumer error: {e}')

    async def _handle_verify_blockchain(self):
        res = await self._verify_blockchain_integrity()
        await self.send(text_data=json.dumps({
            'type': 'blockchain_verification',
            'secure': res['secure'],
            'details': res['details']
        }))

    # ── Calculate dispatch ────────────────────────────────────

    async def _handle_calculate(self, data):
        target = data.get('target_channel')
        if target in connected_clients:
            event_data = {
                'type': 'compute_task',
                'admin_channel': self.channel_name,
            }
            for k, v in data.items():
                if k not in ['type', 'target_channel']:
                    event_data[k] = v
            await self.channel_layer.send(target, event_data)
        else:
            await self.send(text_data=json.dumps({
                'type': 'calculation_result',
                'error': 'Selected device is no longer connected.',
                'result': None,
                'task_type': data.get('task_type'),
                'stat_type': data.get('stat_type'),
            }))

    # ── Clear leaderboard ─────────────────────────────────────

    async def _clear_all_leaderboard_data(self):
        await self._db_clear_leaderboard()

        for client in connected_clients.values():
            client['credits'] = 0
            client['last_task'] = 'None'
            client['last_duration'] = '-'
            client['last_credit'] = 0

        await self.channel_layer.group_send('admin_updates', {
            'type': 'admin.update_devices',
            'devices': list(connected_clients.values()),
        })
        await self.channel_layer.group_send('admin_updates', {
            'type': 'admin.update_leaderboard',
            'leaderboard': [],
        })
        await self.channel_layer.group_send('clients_updates', {
            'type': 'client.update_leaderboard',
            'leaderboard': [],
        })
        await self.channel_layer.group_send('blockchain_updates', {
            'type': 'blockchain.clear',
        })

    # ── Channel layer event handlers ──────────────────────────

    async def admin_update_devices(self, event):
        await self.send(text_data=json.dumps({
            'devices': event['devices'],
        }))

    async def admin_update_leaderboard(self, event):
        await self.send(text_data=json.dumps({
            'leaderboard': event['leaderboard'],
        }))

    async def task_result_event(self, event):
        payload = {
            'type': 'calculation_result',
            'client_mac': event.get('client_mac', 'Unknown'),
            'client_ip': event.get('client_ip', 'Unknown'),
            'result': event.get('result'),
            'error': event.get('error'),
        }
        for k, v in event.items():
            if k not in ['type', 'client_mac', 'client_ip', 'result', 'error']:
                payload[k] = v
        await self.send(text_data=json.dumps(payload))

    async def admin_task_dispatched_event(self, event):
        """Forward encrypted task dispatch information to the admin dashboard for inspection."""
        await self.send(text_data=json.dumps({
            'type': 'encrypted_task_dispatched',
            'client_mac': event.get('client_mac', 'Unknown'),
            'encrypted_data': event.get('encrypted_data')
        }))

    # ── Database helpers ──────────────────────────────────────

    @database_sync_to_async
    def _db_clear_leaderboard(self):
        DeviceStats.objects.all().delete()
        RewardBlock.objects.all().delete()

    @database_sync_to_async
    def _verify_blockchain_integrity(self):
        blocks = list(RewardBlock.objects.order_by('id'))
        if not blocks:
            return {
                "secure": True,
                "details": "Blockchain is empty. No blocks to verify."
            }

        for i, block in enumerate(blocks):
            recalculated = block.generate_hash()
            if recalculated != block.current_hash:
                return {
                    "secure": False,
                    "details": f"Unauthorized Modification Detected!\nLocation (Block Number): {i + 1}\nAffected Device: {block.device_mac}\nStored Hash: {block.current_hash}\nRecalculated Hash: {recalculated}"
                }
            if i > 0:
                prev_block = blocks[i - 1]
                if block.previous_hash != prev_block.current_hash:
                    return {
                        "secure": False,
                        "details": f"Blockchain Integrity Violated!\nLocation (Block Number): {i + 1}\nAffected Device: {block.device_mac}\nExpected Previous Hash: {prev_block.current_hash}\nStored Previous Hash: {block.previous_hash}"
                    }
        return {
            "secure": True,
            "details": f"Blockchain Secure!\nTotal verified blocks: {len(blocks)}\nNo unauthorized changes detected."
        }

    @database_sync_to_async
    def _get_all_leaderboard(self):
        return list(
            DeviceStats.objects.values(
                'mac', 'ip', 'nickname', 'last_task', 'last_duration', 'last_credit', 'credits', 'status'
            ).order_by('-credits')
        )


class BlockchainConsumer(AsyncWebsocketConsumer):
    """Handles WebSocket connections from the cryptographic ledger page."""

    async def connect(self):
        await self.channel_layer.group_add('blockchain_updates', self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard('blockchain_updates', self.channel_name)

    async def blockchain_update(self, event):
        """Send a block update to the ledger page."""
        await self.send(text_data=json.dumps({
            'type': 'blockchain_update',
            'data': event['data']
        }))

    async def blockchain_clear(self, event):
        """Send a clear chain notification to the ledger page."""
        await self.send(text_data=json.dumps({
            'type': 'blockchain_clear'
        }))

    async def blockchain_reload(self, event):
        """Send a reload notification to the ledger page."""
        await self.send(text_data=json.dumps({
            'type': 'blockchain_reload'
        }))
