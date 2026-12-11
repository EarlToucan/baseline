"""Import the template (a made-up test copy with no hidden file details) and check every
calculated value against what Excel saved."""

from pathlib import Path

import pytest

from programme import services
from programme.models import Activity, Product
from programme.spreadsheet import compare_with_workbook, import_workbook

XLSX = Path(__file__).parent / "fixtures" / "programme_template.xlsx"
pytestmark = pytest.mark.django_db


@pytest.fixture
def imported():
    import_workbook(XLSX)


def test_import_brings_in_every_product_and_activity(imported):
    assert list(Product.objects.values_list("code", "name")) == [
        ("P1", "Desk Booking App"), ("P2", "Beacon Hub"),
        ("P3", "Compass Assistant"), ("P4", "Atlas")]
    assert Activity.objects.count() == 49


def test_every_value_matches_excel(imported):
    assert compare_with_workbook(XLSX) == []


def test_the_check_notices_a_difference(imported):
    a = Activity.objects.get(code="P1-01")
    a.end = a.end.replace(year=a.end.year + 1)
    a.save()
    diffs = compare_with_workbook(XLSX)
    assert any("P1-01" in d for d in diffs)


def test_import_refuses_a_database_that_has_data(imported):
    with pytest.raises(ValueError):
        import_workbook(XLSX)


def test_csv_has_the_exact_17_figma_columns(imported):
    header = services.export_csv().splitlines()[0]
    assert header == ("id,product,workstream,activity,owner,type,status,start,end,baseline_end,"
                      "variance_days,flag,start_quarter,end_quarter,start_week,duration_weeks,status_colour")


def test_export_filters(imported):
    everything = services.export_rows({"include": "All items"})
    atlas = services.export_rows({"include": "All items", "product": "Atlas"})
    assert len(everything) == 49
    assert atlas and all(r["product"] == "Atlas" for r in atlas)
    assert all(r["start"] <= "2026-12-31" for r in services.export_rows({"to": "2026-12-31"}))
