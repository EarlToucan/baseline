"""Links between activities: what waits on what, ready for P6 and MS Project."""

import pytest
from rest_framework.test import APIClient

from programme.models import Activity, ActivityHistory, Product, User

pytestmark = pytest.mark.django_db


@pytest.fixture
def c():
    client = APIClient()
    client.force_authenticate(User.objects.create_user("james"))
    return client


@pytest.fixture
def acts():
    p = Product.objects.create(code="P1", name="Desk Booking App")
    q = Product.objects.create(code="P2", name="Hub")
    return {code: Activity.objects.create(product=prod, code=code, name=code)
            for prod, code in [(p, "P1-01"), (p, "P1-02"), (p, "P1-03"), (q, "P2-01")]}


def link(c, a, b, **kw):
    return c.post("/api/links/", {"predecessor": a.pk, "successor": b.pk, **kw}, format="json")


def test_a_link_is_saved_shown_on_the_activity_and_written_to_history(c, acts):
    r = link(c, acts["P1-01"], acts["P1-02"], lag_days=2)
    assert r.status_code == 201, r.data
    assert r.data["type"] == "FS" and r.data["predecessor_code"] == "P1-01"
    a = c.get(f"/api/activities/{acts['P1-02'].pk}/").data
    assert [(p["code"], p["type"], p["lag_days"]) for p in a["predecessors"]] == [("P1-01", "FS", 2)]
    assert ActivityHistory.objects.get(activity=acts["P1-02"]).changes == {"link": [None, "P1-01 FS +2"]}


def test_links_can_cross_products(c, acts):
    assert link(c, acts["P2-01"], acts["P1-01"]).status_code == 201
    assert len(c.get(f"/api/links/?product={acts['P1-01'].product_id}").data["results"]) == 1


def test_loops_self_links_and_duplicates_are_refused_in_plain_words(c, acts):
    assert link(c, acts["P1-01"], acts["P1-02"]).status_code == 201
    assert link(c, acts["P1-02"], acts["P1-03"]).status_code == 201
    r = link(c, acts["P1-03"], acts["P1-01"])
    assert r.status_code == 400 and "loop" in r.data["detail"]
    assert "itself" in link(c, acts["P1-01"], acts["P1-01"]).data["detail"]
    assert "already waits" in link(c, acts["P1-01"], acts["P1-02"]).data["detail"]


def test_changing_and_removing_a_link(c, acts):
    lid = link(c, acts["P1-01"], acts["P1-02"]).data["id"]
    r = c.patch(f"/api/links/{lid}/", {"type": "SS", "lag_days": -1}, format="json")
    assert r.status_code == 200 and r.data["type"] == "SS"
    assert c.delete(f"/api/links/{lid}/").status_code == 204
    changes = [h.changes for h in ActivityHistory.objects.filter(activity=acts["P1-02"]).order_by("id")]
    assert changes == [{"link": [None, "P1-01 FS"]}, {"link": ["P1-01 FS", "P1-01 SS -1"]}, {"link": ["P1-01 SS -1", None]}]


def test_deleting_an_activity_removes_its_links(c, acts):
    link(c, acts["P1-01"], acts["P1-02"])
    acts["P1-01"].delete()
    assert c.get("/api/links/").data["results"] == []
