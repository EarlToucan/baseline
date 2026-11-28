"""The WebSocket each open page keeps to the server.

Messages from the page (JSON):
  {"action": "watch", "products": [1, 2], "programme": true}   which notes to receive

Messages to the page:
  {"event": "activity.updated", ...}                            something changed: refetch it
"""

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

from . import access
from .live import PROGRAMME, product_group
from .models import Product


@database_sync_to_async
def visible(user, ids):
    """Only the products shared with this person."""
    return list(Product.objects.filter(pk__in=ids).filter(access.products_filter(user)).values_list("pk", flat=True))


class LiveConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.user = self.scope.get("user")
        if not self.user or not self.user.is_authenticated:
            await self.close()
            return
        self.groups_joined = set()
        await self.accept()

    async def disconnect(self, code):
        for g in getattr(self, "groups_joined", set()):
            await self.channel_layer.group_discard(g, self.channel_name)

    async def receive_json(self, content, **kwargs):
        action = content.get("action")
        if action == "watch":
            ids = await visible(self.user, [int(p) for p in content.get("products", [])])
            wanted = {product_group(p) for p in ids}
            if content.get("programme"):
                wanted.add(PROGRAMME)
            for g in self.groups_joined - wanted:
                await self.channel_layer.group_discard(g, self.channel_name)
            for g in wanted - self.groups_joined:
                await self.channel_layer.group_add(g, self.channel_name)
            self.groups_joined = wanted

    async def note(self, message):
        await self.send_json(message["payload"])

