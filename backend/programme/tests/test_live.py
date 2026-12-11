"""Live updates: open pages hear about saves to what they show."""

from datetime import date

import pytest
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator

from programme import services
from programme.consumers import LiveConsumer
from programme.models import Activity, Product, User

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.asyncio]


async def connect(user):
    c = WebsocketCommunicator(LiveConsumer.as_asgi(), "/ws/live/")
    c.scope["user"] = user
    ok, _ = await c.connect()
    assert ok
    return c


async def test_signed_out_pages_are_turned_away():
    from django.contrib.auth.models import AnonymousUser
    c = WebsocketCommunicator(LiveConsumer.as_asgi(), "/ws/live/")
    c.scope["user"] = AnonymousUser()
    ok, _ = await c.connect()
    assert not ok


async def test_a_save_reaches_pages_watching_that_product():
    james = await sync_to_async(User.objects.create_user)("james", first_name="James", last_name="M")
    p = await sync_to_async(Product.objects.create)(code="P1", name="Desk Booking App")
    other = await sync_to_async(Product.objects.create)(code="P2", name="Atlas")

    watcher = await connect(james)
    await watcher.send_json_to({"action": "watch", "products": [p.pk]})

    bystander = await connect(james)
    await bystander.send_json_to({"action": "watch", "products": [other.pk]})

    a = Activity(product=p, name="Planning", start=date(2026, 11, 1), end=date(2026, 12, 11))
    await sync_to_async(services.save_activity)(a, {}, james)
    note = await watcher.receive_json_from()
    assert note["event"] == "activity.created" and note["code"] == "P1-01"
    assert await bystander.receive_nothing()
    await watcher.disconnect()
    await bystander.disconnect()


async def test_nobody_hears_who_else_is_looking():
    # James asked (28 Nov) for no who's-here: watching a product sends nothing to others.
    james = await sync_to_async(User.objects.create_user)("james")
    sam = await sync_to_async(User.objects.create_user)("sam")
    p = await sync_to_async(Product.objects.create)(code="P1", name="Desk Booking App")
    j = await connect(james)
    await j.send_json_to({"action": "watch", "products": [p.pk]})
    s = await connect(sam)
    await s.send_json_to({"action": "watch", "products": [p.pk]})
    assert await j.receive_nothing()
    await s.disconnect()
    assert await j.receive_nothing()
    await j.disconnect()
