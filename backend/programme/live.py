"""Live updates: tell every open page that something changed.

Each open page keeps a WebSocket (see consumers.py) and joins one group per
product it shows, plus "programme" for the Portfolio. A save sends a short
note to those groups; the page then fetches just the changed row.
"""

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

PROGRAMME = "programme"


def product_group(product_id):
    return f"product-{product_id}"


def send(group, payload):
    layer = get_channel_layer()
    if layer is not None:
        async_to_sync(layer.group_send)(group, {"type": "note", "payload": payload})


def activity_changed(activity, action):
    payload = {"event": f"activity.{action}", "product": activity.product_id,
               "activity": activity.pk, "code": activity.code, "version": activity.version}
    send(product_group(activity.product_id), payload)
    send(PROGRAMME, payload)


def product_changed(product, action):
    send(PROGRAMME, {"event": f"product.{action}", "product": product.pk})
