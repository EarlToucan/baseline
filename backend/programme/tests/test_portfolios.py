"""Sharing by portfolio: what people can see and change."""

from datetime import date

import pytest
from rest_framework.test import APIClient

from programme.models import Activity, Portfolio, Product, User, Workstream

pytestmark = pytest.mark.django_db


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def people():
    return {n: User.objects.create_user(n, is_staff=(n == "admin")) for n in ("admin", "owner", "viewer", "editor", "other")}


@pytest.fixture
def setup(people):
    pf = Portfolio.objects.create(name="Reactor Digital Twin", owner=people["owner"])
    p = Product.objects.create(portfolio=pf, code="P1", name="Plant model")
    a = Activity.objects.create(product=p, code="P1-01", name="Survey", workstream=Workstream.objects.create(name="Design"), status="In progress",
                                start=date(2026, 11, 2), end=date(2026, 12, 11), baseline_end=date(2026, 12, 11),
                                on_roadmap=True)
    owner = client_for(people["owner"])
    assert owner.post(f"/api/portfolios/{pf.pk}/share/", {"user": people["viewer"].pk}, format="json").status_code == 200
    assert owner.post(f"/api/portfolios/{pf.pk}/share/", {"user": people["editor"].pk, "can_edit": True},
                      format="json").status_code == 200
    return pf, p, a


def names(client, url):
    r = client.get(url)
    return [x["name"] for x in (r.data["results"] if isinstance(r.data, dict) else r.data)]


def test_only_people_it_is_shared_with_see_a_portfolio_and_its_products(people, setup):
    for who, sees in [("admin", True), ("owner", True), ("viewer", True), ("editor", True), ("other", False)]:
        c = client_for(people[who])
        assert (names(c, "/api/portfolios/") == ["Reactor Digital Twin"]) is sees, who
        assert (names(c, "/api/products/") == ["Plant model"]) is sees, who
        assert (len(c.get("/api/programme/?include=All items").data) > 0) is sees, who
        assert (len(c.get("/api/export/").data) > 0) is sees, who


def test_access_is_shown_to_each_person(people, setup):
    got = {w: client_for(people[w]).get("/api/portfolios/").data[0]["my_access"] for w in ("owner", "viewer", "editor")}
    assert got == {"owner": "owner", "viewer": "view", "editor": "edit"}


def test_view_only_people_cannot_change_anything(people, setup):
    pf, p, a = setup
    c = client_for(people["viewer"])
    assert c.patch(f"/api/activities/{a.pk}/", {"owner": "VK", "version": 1}, format="json").status_code == 403
    assert c.post("/api/activities/", {"product": p.pk, "name": "New"}, format="json").status_code == 403
    assert c.patch(f"/api/products/{p.pk}/", {"name": "X"}, format="json").status_code == 403
    assert c.post(f"/api/portfolios/{pf.pk}/share/", {"user": people["other"].pk}, format="json").status_code == 403


def test_editors_can_change_activities_but_not_share(people, setup):
    pf, p, a = setup
    c = client_for(people["editor"])
    assert c.patch(f"/api/activities/{a.pk}/", {"owner": "EK", "version": 1}, format="json").status_code == 200
    assert c.post("/api/products/", {"portfolio": pf.pk, "code": "P2", "name": "Sensors"}, format="json").status_code == 201
    assert c.post(f"/api/portfolios/{pf.pk}/share/", {"user": people["other"].pk}, format="json").status_code == 403


def test_people_it_is_not_shared_with_cannot_reach_it(people, setup):
    pf, p, a = setup
    c = client_for(people["other"])
    assert c.get(f"/api/activities/{a.pk}/").status_code == 404
    assert c.post("/api/activities/", {"product": p.pk, "name": "New"}, format="json").status_code == 403
    assert c.post("/api/products/", {"portfolio": pf.pk, "code": "P2", "name": "X"}, format="json").status_code == 403


def test_stopping_a_share_takes_access_away(people, setup):
    pf, *_ = setup
    client_for(people["owner"]).delete(f"/api/portfolios/{pf.pk}/share/", {"user": people["viewer"].pk}, format="json")
    assert names(client_for(people["viewer"]), "/api/products/") == []


def test_anyone_can_make_a_portfolio_and_owns_it(people):
    r = client_for(people["other"]).post("/api/portfolios/", {"name": "Mine"}, format="json")
    assert r.status_code == 201 and r.data["my_access"] == "owner"


def test_a_portfolio_with_products_cannot_be_removed(people, setup):
    pf, *_ = setup
    assert client_for(people["owner"]).delete(f"/api/portfolios/{pf.pk}/").status_code == 400


def test_export_can_be_filtered_by_portfolio(people, setup):
    other = Portfolio.objects.create(name="Fleet Operations Digital", owner=people["owner"])
    p2 = Product.objects.create(portfolio=other, code="P2", name="Outage planner")
    Activity.objects.create(product=p2, code="P2-01", name="Plan", on_roadmap=True)
    c = client_for(people["owner"])
    assert {r["product"] for r in c.get("/api/export/").data} == {"Plant model", "Outage planner"}
    assert {r["product"] for r in c.get("/api/export/?portfolio=Fleet Operations Digital").data} == {"Outage planner"}


def test_naming_switch_is_saved_for_everyone(people):
    assert client_for(people["admin"]).patch("/api/settings/", {"item_word": "Project"}, format="json").data["item_word"] == "Project"
    assert client_for(people["other"]).get("/api/settings/").data["item_word"] == "Project"
    assert client_for(people["admin"]).patch("/api/settings/", {"item_word": "Thing"}, format="json").status_code == 400
