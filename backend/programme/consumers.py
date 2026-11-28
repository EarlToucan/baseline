"""The WebSocket each open page keeps to the server.

Messages from the page (JSON):
  {"action": "watch", "products": [1, 2], "programme": true}   which notes to receive

Messages to the page:
  {"event": "activity.updated", ...}                            something changed: refetch it
"""

from channels.generic.websocket import AsyncJsonWebsocketConsumer

from .live import PROGRAMME, product_group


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
            wanted = {product_group(int(p)) for p in content.get("products", [])}
            if content.get("programme"):
                wanted.add(PROGRAMME)
            for g in self.groups_joined - wanted:
                await self.channel_layer.group_discard(g, self.channel_name)
            for g in wanted - self.groups_joined:
                await self.channel_layer.group_add(g, self.channel_name)
            self.groups_joined = wanted

    async def note(self, message):
        await self.send_json(message["payload"])

