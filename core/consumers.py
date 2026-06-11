import json
from channels.generic.websocket import AsyncWebsocketConsumer

# Thread-safe global dictionary to track active client connections.
# Maps channel_name -> {'ip': ip, 'mac': mac}
connected_clients = {}

class ClientConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Retrieve client IP address from scope
        client_ip = self.scope['client'][0] if self.scope.get('client') else 'Unknown'
        
        # Initialize client with pending status
        connected_clients[self.channel_name] = {
            'ip': client_ip,
            'mac': 'Pending...'
        }
        await self.accept()

    async def disconnect(self, close_code):
        # Remove from connected clients list
        connected_clients.pop(self.channel_name, None)
        
        # Broadcast the updated list to admins
        await self.broadcast_devices_to_admins()

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            if data.get('type') == 'register':
                # Update MAC address sent by client
                mac = data.get('mac', 'Unknown')
                if self.channel_name in connected_clients:
                    connected_clients[self.channel_name]['mac'] = mac
                
                # Broadcast the updated list of clients
                await self.broadcast_devices_to_admins()
        except Exception as e:
            print(f"Error processing message: {e}")

    async def broadcast_devices_to_admins(self):
        await self.channel_layer.group_send(
            "admin_updates",
            {
                "type": "admin.update_devices",
                "devices": list(connected_clients.values()),
            }
        )


class AdminConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Admins join the admin updates group
        await self.channel_layer.group_add("admin_updates", self.channel_name)
        await self.accept()
        
        # Immediately send the current list of devices to the newly connected admin dashboard
        await self.send(text_data=json.dumps({
            "devices": list(connected_clients.values())
        }))

    async def disconnect(self, close_code):
        # Leave group
        await self.channel_layer.group_discard("admin_updates", self.channel_name)

    # Handler for messages sent from group_send
    async def admin_update_devices(self, event):
        devices = event["devices"]
        # Send updated devices list to admin client
        await self.send(text_data=json.dumps({
            "devices": devices
        }))
