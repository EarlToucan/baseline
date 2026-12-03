"""Saving, history, clashes, profiles and sharing, through the API the screens will use."""

from datetime import date, timedelta

import pytest
from rest_framework.test import APIClient

from programme.models import Activity, ActivityHistory, Product, Profile, User, Workstream

pytestmark = pytest.mark.django_db


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def james():
    return User.objects.create_user("james", first_name="James", last_name="M", is_staff=True)


@pytest.fixture
def sam():
    return User.objects.create_user("sam", first_name="Sam", last_name="K")


@pytest.fixture
def product():
    p = Product.objects.create(code="P1", name="Resourcing App")
    Activity.objects.create(product=p, code="P1-01", name="Planning", status="In progress",
                            start=date(2026, 11, 1), end=date(2026, 12, 11),
                            baseline_end=date(2026, 12, 11), on_roadmap=True)
    return p


def test_signed_out_people_see_nothing():
    assert APIClient().get("/api/products/").status_code == 403


def test_new_activity_gets_the_next_code_and_a_history_row(james, product):
    ws = Workstream.objects.create(name="Refactor")
    # Dates in the future, so "Not started" stays "On track" whenever the test runs
    # (a fixed start date turned into "Late start" once that day had passed). Both are
    # weekdays: Excel's variance quirk gives -1 for a weekend end, which reads as behind.
    monday = date.today() - timedelta(days=date.today().weekday()) + timedelta(days=14)
    start, end = monday, monday + timedelta(days=4)
    r = client_for(james).post("/api/activities/", {
        "product": product.pk, "workstream": ws.pk, "name": "Build", "status": "Not started",
        "start": start.isoformat(), "end": end.isoformat(), "baseline_end": end.isoformat(), "on_roadmap": True,
    }, format="json")
    assert r.status_code == 201, r.data
    assert r.data["code"] == "P1-02" and r.data["flag"] == "On track"
    assert ActivityHistory.objects.get(activity_id=r.data["id"]).changed_by == james


def test_edit_records_who_changed_what(james, product):
    a = product.activities.get()
    r = client_for(james).patch(f"/api/activities/{a.pk}/", {"end": "2026-12-18", "version": 1}, format="json")
    assert r.status_code == 200 and r.data["version"] == 2 and r.data["variance_days"] == -5
    h = ActivityHistory.objects.get(activity=a)
    assert h.changes == {"end": ["2026-12-11", "2026-12-18"]} and h.changed_by == james


def test_percent_complete_is_saved_with_history_and_kept_to_0_to_100(james, product):
    a = product.activities.get()
    c = client_for(james)
    r = c.patch(f"/api/activities/{a.pk}/", {"percent_complete": 40, "version": 1}, format="json")
    assert r.status_code == 200 and r.data["percent_complete"] == 40
    assert ActivityHistory.objects.get(activity=a).changes == {"percent_complete": [None, 40]}
    assert c.patch(f"/api/activities/{a.pk}/", {"percent_complete": 101, "version": 2},
                   format="json").status_code == 400


def test_two_people_editing_at_once_cannot_overwrite_each_other(james, sam, product):
    a = product.activities.get()
    assert client_for(james).patch(f"/api/activities/{a.pk}/", {"owner": "JM", "version": 1},
                                   format="json").status_code == 200
    r = client_for(sam).patch(f"/api/activities/{a.pk}/", {"owner": "SK", "version": 1}, format="json")
    assert r.status_code == 409 and r.data["current"]["owner"] == "JM"
    a.refresh_from_db()
    assert a.owner == "JM"


def test_deleting_a_product_archives_it(james, product):
    assert client_for(james).delete(f"/api/products/{product.pk}/").status_code == 204
    product.refresh_from_db()
    assert product.archived and product.activities.count() == 1


def test_only_admins_change_app_settings(james, sam):
    assert client_for(sam).patch("/api/settings/", {"fy_start_month": 4}, format="json").status_code == 403
    r = client_for(james).patch("/api/settings/", {"fy_start_month": 4}, format="json")
    assert r.status_code == 200 and r.data["fy_start_month"] == 4


def test_everyone_gets_a_default_profile(sam):
    client_for(sam).get("/api/me/")
    assert Profile.objects.get(owner=sam).is_default


def test_sharing_a_profile_to_use_or_edit(james, sam):
    p = Profile.objects.create(owner=james, name="Board view", filters={"product": "Chronos"})
    jc, sc = client_for(james), client_for(sam)
    assert [x["name"] for x in sc.get("/api/profiles/").data] == []

    assert jc.post(f"/api/profiles/{p.pk}/share/", {"user": sam.pk}, format="json").status_code == 200
    seen = sc.get("/api/profiles/").data
    assert seen[0]["name"] == "Board view" and seen[0]["my_access"] == "use"
    assert sc.patch(f"/api/profiles/{p.pk}/", {"name": "Mine"}, format="json").status_code == 403

    copy = sc.post(f"/api/profiles/{p.pk}/copy/", {}, format="json").data
    assert copy["owner"]["username"] == "sam" and copy["filters"] == {"product": "Chronos"}

    jc.post(f"/api/profiles/{p.pk}/share/", {"user": sam.pk, "can_edit": True}, format="json")
    assert sc.patch(f"/api/profiles/{p.pk}/", {"name": "Board v2"}, format="json").status_code == 200
    assert sc.post(f"/api/profiles/{p.pk}/share/", {"user": james.pk}, format="json").status_code == 403

    jc.delete(f"/api/profiles/{p.pk}/share/", {"user": sam.pk}, format="json")
    assert [x["name"] for x in sc.get("/api/profiles/").data] == ["Board view (copy)"]


def test_only_admins_share_with_everyone(james, sam):
    r = client_for(sam).post("/api/profiles/", {"name": "All", "shared_with_everyone": True}, format="json")
    assert r.status_code == 400
    r = client_for(james).post("/api/profiles/", {"name": "Standard", "shared_with_everyone": True}, format="json")
    assert r.status_code == 201
    assert [x["name"] for x in client_for(sam).get("/api/profiles/").data] == ["Standard"]


def test_csv_download(james, product):
    r = client_for(james).get("/api/export.csv")
    assert r["Content-Type"].startswith("text/csv")
    assert r.content.decode().splitlines()[1].startswith("P1-01,Resourcing App,,Planning")


def test_sign_in_and_out():
    User.objects.create_user("james", password="a-test-password-123")
    c = APIClient(enforce_csrf_checks=True)
    c.get("/api/csrf/")
    token = c.cookies["csrftoken"].value
    bad = c.post("/api/login/", {"username": "james", "password": "wrong"}, format="json", HTTP_X_CSRFTOKEN=token)
    assert bad.status_code == 400
    ok = c.post("/api/login/", {"username": "james", "password": "a-test-password-123"}, format="json",
                HTTP_X_CSRFTOKEN=token)
    assert ok.status_code == 200 and ok.data["user"]["username"] == "james"
    token = c.cookies["csrftoken"].value
    assert c.get("/api/me/").status_code == 200
    assert c.post("/api/logout/", HTTP_X_CSRFTOKEN=token).status_code == 204
    assert c.get("/api/me/").data == {"user": None}


def test_portfolio_can_include_items_off_the_roadmap(james):
    p = Product.objects.create(code="P2", name="Chronos")
    ws = Workstream.objects.create(name="Tranche 1")
    for code, roadmap in (("P2-01", True), ("P2-02", False)):
        Activity.objects.create(product=p, workstream=ws, code=code, name=code, status="Not started",
                                start=date(2026, 11, 2), end=date(2026, 11, 30), on_roadmap=roadmap)
    c = client_for(james)
    [row] = c.get("/api/programme/").data
    assert (row["product_id"], row["activities"]) == (p.id, 1)
    [row] = c.get("/api/programme/?include=All items").data
    assert row["activities"] == 2
    assert "today" in c.get("/api/settings/").data


def test_people_list_for_sharing_has_names_not_emails(james, sam):
    people = client_for(sam).get("/api/users/").data
    assert {p["username"] for p in people} == {"james", "sam"}
    assert "email" not in people[0]


def test_feedback_can_carry_a_screenshot_but_only_a_picture(james):
    c = client_for(james)
    shot = "data:image/jpeg;base64," + "A" * 1000
    r = c.post("/api/feedback/", {"kind": "idea", "message": "Bigger bars", "page": "Products", "screenshot": shot}, format="json")
    assert r.status_code == 201, r.data
    r = c.post("/api/feedback/", {"kind": "idea", "message": "x", "screenshot": "javascript:alert(1)"}, format="json")
    assert r.status_code == 400


def test_a_profile_keeps_up_to_four_custom_themes(james):
    c = client_for(james)
    pid = c.get("/api/me/").data and Profile.objects.get(owner=james).pk
    slot = {"name": "My orange", "colours": {"bg": "#12222B", "action": "#FF8800"}}
    r = c.patch(f"/api/profiles/{pid}/", {"custom_themes": [slot, None, None, None]}, format="json")
    assert r.status_code == 200 and r.data["custom_themes"][0]["name"] == "My orange"
    assert c.patch(f"/api/profiles/{pid}/", {"custom_themes": [slot] * 5}, format="json").status_code == 400


def test_inserting_a_row_moves_the_codes_below_down_and_keeps_links(james, product):
    from programme.models import ActivityLink
    c = client_for(james)
    a1 = product.activities.get()
    a2 = Activity.objects.create(product=product, code="P1-02", name="Build", sort_order=1)
    a3 = Activity.objects.create(product=product, code="P1-03", name="Test", sort_order=2)
    ActivityLink.objects.create(predecessor=a2, successor=a3)
    r = c.post("/api/activities/", {"product": product.pk, "name": "Design", "insert_after": a1.pk}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["code"] == "P1-02"
    codes = list(product.activities.order_by("sort_order", "id").values_list("code", "name"))
    assert codes == [("P1-01", "Planning"), ("P1-02", "Design"), ("P1-03", "Build"), ("P1-04", "Test")]
    a3.refresh_from_db()
    assert a3.predecessor_links.get().predecessor.code == "P1-03"
    assert ActivityHistory.objects.filter(activity=a3, changes__code=["P1-03", "P1-04"]).exists()
