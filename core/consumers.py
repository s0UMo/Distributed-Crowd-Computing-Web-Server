import json
from channels.generic.websocket import AsyncWebsocketConsumer

# In-memory registries (reset on server restart).
# connected_clients: channel_name -> device info dict
# historical_data:   mac -> persistent stats dict
connected_clients = {}
historical_data = {}

CREDIT_SUCCESS = 10
CREDIT_ERROR = 2


class ClientConsumer(AsyncWebsocketConsumer):
    """Handles WebSocket connections from client contributor pages."""

    async def connect(self):
        ip = self.scope['client'][0] if self.scope.get('client') else 'Unknown'
        connected_clients[self.channel_name] = {
            'ip': ip,
            'mac': 'Pending...',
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
            if mac and mac in historical_data:
                historical_data[mac]['status'] = 'Disconnected'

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
        except Exception as e:
            print(f'ClientConsumer error: {e}')

    # ── Registration ──────────────────────────────────────────────

    async def _handle_register(self, data):
        mac = data.get('mac', 'Unknown')
        client = connected_clients.get(self.channel_name)
        if not client:
            return

        client['mac'] = mac

        # Create or restore historical record
        if mac not in historical_data:
            historical_data[mac] = {
                'credits': 0,
                'last_task': 'None',
                'last_duration': '-',
                'last_credit': 0,
                'ip': client['ip'],
                'status': 'Connected',
            }
        else:
            historical_data[mac]['status'] = 'Connected'
            historical_data[mac]['ip'] = client['ip']

        # Sync restored stats into the active connection
        hist = historical_data[mac]
        client['credits'] = hist['credits']
        client['last_task'] = hist['last_task']
        client['last_duration'] = hist['last_duration']
        client['last_credit'] = hist['last_credit']

        await self._broadcast_all()

    # ── Task result ───────────────────────────────────────────────

    async def _handle_task_result(self, data):
        admin_channel = data.get('admin_channel')
        result = data.get('result')
        error = data.get('error')
        duration = data.get('duration', 0)

        client = connected_clients.get(self.channel_name, {})
        mac = client.get('mac')

        if mac and mac != 'Pending...' and mac in historical_data:
            task_str = f"{data.get('valA', '')} {data.get('operator', '')} {data.get('valB', '')}"
            credit = CREDIT_SUCCESS if not error else CREDIT_ERROR
            duration_str = f'{duration}ms'

            # Update history
            hist = historical_data[mac]
            hist['credits'] += credit
            hist['last_task'] = task_str
            hist['last_duration'] = duration_str
            hist['last_credit'] = credit

            # Sync to active connection
            client['credits'] = hist['credits']
            client['last_task'] = task_str
            client['last_duration'] = duration_str
            client['last_credit'] = credit

        # Forward result to admin
        if admin_channel:
            await self.channel_layer.send(admin_channel, {
                'type': 'task_result_event',
                'client_mac': mac or 'Unknown',
                'client_ip': client.get('ip', 'Unknown'),
                'result': result,
                'error': error,
            })

        await self._broadcast_all()

    # ── Channel layer event handlers ──────────────────────────────

    async def compute_task(self, event):
        """Forward a calculation task from admin to the client browser."""
        await self.send(text_data=json.dumps({
            'type': 'task',
            'admin_channel': event['admin_channel'],
            'valA': event['valA'],
            'valB': event['valB'],
            'operator': event['operator'],
        }))

    async def client_update_leaderboard(self, event):
        """Push updated leaderboard data to the client browser."""
        await self.send(text_data=json.dumps({
            'type': 'leaderboard',
            'leaderboard': event['leaderboard'],
        }))

    # ── Broadcast helpers ─────────────────────────────────────────

    async def _broadcast_all(self):
        """Convenience: update both admin device list and client leaderboard."""
        await self._broadcast_devices()
        await self._broadcast_leaderboard()

    async def _broadcast_devices(self):
        await self.channel_layer.group_send('admin_updates', {
            'type': 'admin.update_devices',
            'devices': list(connected_clients.values()),
        })

    async def _broadcast_leaderboard(self):
        leaderboard = sorted(
            [
                {
                    'mac': mac,
                    'ip': d.get('ip', 'Unknown'),
                    'last_task': d.get('last_task', 'None'),
                    'last_duration': d.get('last_duration', '-'),
                    'last_credit': d.get('last_credit', 0),
                    'credits': d.get('credits', 0),
                    'status': d.get('status', 'Disconnected'),
                }
                for mac, d in historical_data.items()
            ],
            key=lambda x: x['credits'],
            reverse=True,
        )
        await self.channel_layer.group_send('clients_updates', {
            'type': 'client.update_leaderboard',
            'leaderboard': leaderboard,
        })


class AdminConsumer(AsyncWebsocketConsumer):
    """Handles WebSocket connections from the admin dashboard."""

    async def connect(self):
        await self.channel_layer.group_add('admin_updates', self.channel_name)
        await self.accept()
        await self.send(text_data=json.dumps({
            'devices': list(connected_clients.values()),
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard('admin_updates', self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            if data.get('type') == 'calculate':
                target = data.get('target_channel')
                if target in connected_clients:
                    await self.channel_layer.send(target, {
                        'type': 'compute_task',
                        'admin_channel': self.channel_name,
                        'valA': data.get('valA'),
                        'valB': data.get('valB'),
                        'operator': data.get('operator'),
                    })
                else:
                    await self.send(text_data=json.dumps({
                        'type': 'calculation_result',
                        'error': 'Selected device is no longer connected.',
                        'result': None,
                    }))
        except Exception as e:
            print(f'AdminConsumer error: {e}')

    # ── Channel layer event handlers ──────────────────────────────

    async def admin_update_devices(self, event):
        await self.send(text_data=json.dumps({
            'devices': event['devices'],
        }))

    async def task_result_event(self, event):
        await self.send(text_data=json.dumps({
            'type': 'calculation_result',
            'client_mac': event.get('client_mac', 'Unknown'),
            'client_ip': event.get('client_ip', 'Unknown'),
            'result': event.get('result'),
            'error': event.get('error'),
        }))
