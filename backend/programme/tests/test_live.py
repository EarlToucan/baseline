"""Live updates: open pages hear about saves, and see who else is here."""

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
    assert (await watcher.receive_json_from())["event"] == "presence"  # myself arriving

    bystander = await connect(james)
    await bystander.send_json_to({"action": "watch", "products": [other.pk]})
    await bystander.receive_json_from()

    a = Activity(product=p, name="Planning", start=date(2026, 11, 1), end=date(2026, 12, 11))
    await sync_to_async(services.save_activity)(a, {}, james)
    note = await watcher.receive_json_from()
    assert note["event"] == "activity.created" and note["code"] == "P1-01"
    assert await bystander.receive_nothing()
    await watcher.disconnect()
    await bystander.disconnect()


async def test_others_see_who_is_here_and_what_they_are_editing():
    james = await sync_to_async(User.objects.create_user)("james", first_name="James", last_name="Middle")
    sam = await sync_to_async(User.objects.create_user)("sam", first_name="Sam", last_name="K")
    p = await sync_to_async(Product.objects.create)(code="P1", name="Desk Booking App")

    j = await connect(james)
    await j.send_json_to({"action": "watch", "products": [p.pk]})
    await j.receive_json_from()
    s = await connect(sam)
    await s.send_json_to({"action": "watch", "products": [p.pk]})
    arrived = await j.receive_json_from()
    assert arrived["user"]["initials"] == "SK" and arrived["here"] is True
    await s.receive_json_from()

    await s.send_json_to({"action": "editing", "product": p.pk, "activity": 7})
    editing = await j.receive_json_from()
    assert editing["activity"] == 7 and editing["user"]["initials"] == "SK"
    await s.receive_json_from()

    await s.disconnect()
    left = await j.receive_json_from()
    assert left["here"] is False
    await j.disconnect()
