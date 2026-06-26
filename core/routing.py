from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'^ws/client/$', consumers.ClientConsumer.as_asgi()),
    re_path(r'^ws/admin/$', consumers.AdminConsumer.as_asgi()),
    re_path(r'^ws/blockchain/$', consumers.BlockchainConsumer.as_asgi()),
]
