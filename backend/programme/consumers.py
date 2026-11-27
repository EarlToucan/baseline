"""The WebSocket each open page keeps to the server.

Messages from the page (JSON):
  {"action": "watch", "products": [1, 2], "programme": true}   which notes to receive
  {"action": "editing", "product": 1, "activity": 7}           I'm editing this row (null when done)

Messages to the page:
  {"event": "activity.updated", ...}                            something changed: refetch it
  {"event": "presence", "user": {...}, "product": 1, "activity": 7 or null, "here": true/false}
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
            await self._presence(g, here=False)
            await self.channel_layer.group_discard(g, self.channel_name)

    async def receive_json(self, content, **kwargs):
        action = content.get("action")
        if action == "watch":
            wanted = {product_group(int(p)) for p in content.get("products", [])}
            if content.get("programme"):
                wanted.add(PROGRAMME)
            for g in self.groups_joined - wanted:
                await self._presence(g, here=False)
                await self.channel_layer.group_discard(g, self.channel_name)
            for g in wanted - self.groups_joined:
                await self.channel_layer.group_add(g, self.channel_name)
                await self._presence(g, here=True)
            self.groups_joined = wanted
        elif action == "editing":
            g = product_group(int(content["product"]))
            if g in self.groups_joined:
                await self._presence(g, here=True, activity=content.get("activity"))

    async def _presence(self, group, here, activity=None):
        if group == PROGRAMME:
            return
        u = self.user
        await self.channel_layer.group_send(group, {"type": "note", "payload": {
            "event": "presence", "product": int(group.split("-")[1]), "activity": activity,
            "here": here, "user": {"id": u.pk, "name": u.get_full_name() or u.username,
                                    "initials": initials(u)},
        }})

    async def note(self, message):
        await self.send_json(message["payload"])


def initials(u):
    parts = (u.get_full_name() or u.username).split()
    return "".join(p[0] for p in parts[:2]).upper()
