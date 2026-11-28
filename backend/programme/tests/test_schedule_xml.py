"""The MS Project and P6 files: same activities as the CSV, with links, and well-formed XML."""

from datetime import date
from xml.etree import ElementTree as ET

import pytest
from rest_framework.test import APIClient

from programme.models import Activity, ActivityLink, Product, User

pytestmark = pytest.mark.django_db


@pytest.fixture
def c():
    c = APIClient()
    c.force_authenticate(User.objects.create_user("james"))
    p = Product.objects.create(code="P1", name="Desk Booking App")
    a = Activity.objects.create(product=p, code="P1-01", name="Plan", status="Completed", start=date(2026, 11, 2),
                                end=date(2026, 11, 13), baseline_end=date(2026, 11, 13), on_roadmap=True, sort_order=1)
    b = Activity.objects.create(product=p, code="P1-02", name="Build", status="In progress", percent_complete=40,
                                start=date(2026, 11, 16), end=date(2026, 12, 4), baseline_end=date(2026, 11, 27),
                                on_roadmap=True, sort_order=2)
    Activity.objects.create(product=p, code="P1-03", name="Hidden", on_roadmap=False, sort_order=3)
    ActivityLink.objects.create(predecessor=a, successor=b, type="FS", lag_days=2)
    return c


def test_ms_project_file_has_the_tasks_and_the_link(c):
    r = c.get("/api/export.xml?kind=msp")
    assert r.status_code == 200 and "baseline-ms-project.xml" in r["Content-Disposition"]
    ns = {"m": "http://schemas.microsoft.com/project"}
    root = ET.fromstring(r.content)
    names = [t.findtext("m:Name", namespaces=ns) for t in root.iterfind("m:Tasks/m:Task", ns)]
    assert names == ["Desk Booking App", "Plan", "Build"]  # off-roadmap row left out, like the CSV
    build = root.findall("m:Tasks/m:Task", ns)[2]
    assert build.findtext("m:PercentComplete", namespaces=ns) == "40"
    assert build.findtext("m:PredecessorLink/m:Type", namespaces=ns) == "1"
    assert build.findtext("m:PredecessorLink/m:LinkLag", namespaces=ns) == "9600"
    assert build.findtext("m:Baseline/m:Finish", namespaces=ns) == "2026-11-27T17:00:00"


def test_p6_file_has_activities_wbs_and_relationship(c):
    r = c.get("/api/export.xml?kind=p6&include=All+items")
    ns = {"p": "http://xmlns.oracle.com/Primavera/P6/V8.3/API/BusinessObjects"}
    root = ET.fromstring(r.content)
    ids = [a.findtext("p:Id", namespaces=ns) for a in root.iterfind("p:Project/p:Activity", ns)]
    assert ids == ["P1-01", "P1-02", "P1-03"]
    rel = root.find("p:Project/p:Relationship", ns)
    assert rel.findtext("p:Type", namespaces=ns) == "Finish to Start" and rel.findtext("p:Lag", namespaces=ns) == "16"


def test_unknown_kind_is_refused(c):
    assert c.get("/api/export.xml?kind=pdf").status_code == 400
