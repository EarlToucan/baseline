"""The spreadsheet formulas, one by one."""

from datetime import date

from programme import rules

D = date


def test_networkdays_counts_weekdays_inclusive():
    assert rules.networkdays(D(2026, 11, 23), D(2026, 11, 27)) == 5  # Mon to Fri
    assert rules.networkdays(D(2026, 11, 23), D(2026, 11, 30)) == 6  # over a weekend
    assert rules.networkdays(D(2026, 11, 28), D(2026, 11, 29)) == 0  # Sat to Sun
    assert rules.networkdays(D(2026, 11, 27), D(2026, 11, 23)) == -5


def test_variance_positive_when_ahead_negative_when_behind():
    assert rules.variance_days(D(2026, 11, 23), D(2026, 11, 27)) == 4
    assert rules.variance_days(D(2026, 11, 27), D(2026, 11, 23)) == -4
    assert rules.variance_days(D(2026, 11, 27), D(2026, 11, 27)) == 0
    assert rules.variance_days(None, D(2026, 11, 27)) is None


def test_variance_keeps_excels_weekend_quirk():
    # End and baseline on the same Sunday: Excel shows -1, so we do too.
    assert rules.variance_days(D(2027, 1, 17), D(2027, 1, 17)) == -1


def test_flags_are_checked_in_the_spreadsheet_order():
    today = D(2026, 11, 27)
    f = rules.flag
    assert f("", "Completed", None, None, None, today) == ""
    assert f("x", "Completed", None, D(2026, 1, 1), -9, today) == "Complete"
    assert f("x", "In progress", None, D(2026, 11, 26), 0, today) == "Overdue"
    assert f("x", "Not started", D(2026, 11, 27), D(2026, 12, 1), -3, today) == "Late start"
    assert f("x", "In progress", D(2026, 11, 1), D(2026, 12, 1), -1, today) == "Behind baseline"
    assert f("x", "In progress", D(2026, 11, 1), D(2026, 12, 1), 0, today) == "On track"


def test_quarters_calendar_and_financial_year():
    assert rules.quarter(D(2026, 11, 1), 1) == "Q4 2026"
    assert rules.quarter(D(2026, 4, 1), 4) == "Q1 FY27"
    assert rules.quarter(D(2027, 3, 31), 4) == "Q4 FY27"
    assert rules.quarter(None, 1) == ""


def test_weeks():
    ts = rules.monday_of(D(2026, 10, 5))
    assert rules.start_week(D(2026, 11, 1), D(2026, 12, 11), ts) == 3
    assert rules.duration_weeks(D(2026, 11, 1), D(2026, 12, 11)) == 6
    assert rules.duration_weeks(D(2026, 11, 1), D(2026, 11, 1)) == 1
    assert rules.duration_weeks(D(2026, 12, 1), D(2026, 11, 1)) == 1  # never under 1


def test_status_colour_milestones_use_milestone_colour():
    c = rules.DEFAULT_COLOURS
    assert rules.status_colour("Milestone", "In progress", c) == "#BE02F8"
    assert rules.status_colour("Activity", "In progress", c) == "#3F32F1"
    assert rules.status_colour("Activity", "", c) == ""


def test_rollup_counts_only_roadmap_rows_and_keeps_first_seen_order():
    today = D(2026, 11, 27)
    base = {"status": "Completed", "start": D(2026, 11, 1), "end": D(2026, 11, 20),
            "baseline_end": D(2026, 11, 20), "on_roadmap": True}
    rows = [
        {**base, "workstream": "B", "name": "one"},
        {**base, "workstream": "A", "name": "two", "status": "Not started"},
        {**base, "workstream": "A", "name": "off", "on_roadmap": False},
        {**base, "workstream": " ", "name": "no workstream"},
    ]
    out = rules.rollup(rows, today)
    assert [r["workstream"] for r in out] == ["B", "A"]
    assert out[0]["status"] == "Completed" and out[0]["flag"] == "Complete"
    assert out[1]["activities"] == 1 and out[1]["status"] == "Not started" and out[1]["flag"] == "Overdue"
