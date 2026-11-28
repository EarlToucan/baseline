"""The spreadsheet's formulas, as plain Python.

Every function here copies one formula from Programme Template.xlsx, quirks
included, and is tested against the values Excel saved in that file.
Nothing here touches the database.
"""

import math
from datetime import date, timedelta

COMPLETED, IN_PROGRESS, NOT_STARTED = "Completed", "In progress", "Not started"
STATUSES = [NOT_STARTED, IN_PROGRESS, COMPLETED]
ACTIVITY, MILESTONE = "Activity", "Milestone"
TYPES = [ACTIVITY, MILESTONE]
COMPLETE, OVERDUE, LATE_START, BEHIND, ON_TRACK = (
    "Complete", "Overdue", "Late start", "Behind baseline", "On track")
FLAGS = [COMPLETE, OVERDUE, LATE_START, BEHIND, ON_TRACK]

# Settings tab, tbl_Status and tbl_Key.
DEFAULT_COLOURS = {
    NOT_STARTED: "#BEDAE5",
    IN_PROGRESS: "#3F32F1",
    COMPLETED: "#05E560",
    "Past baseline": "#FF2929",
    MILESTONE: "#BE02F8",
    "Baseline end (outline)": "#C00000",
    "Current week": "#FFF2CC",
}


def networkdays(a: date, b: date) -> int:
    """Excel NETWORKDAYS: weekdays from a to b, both included (negative if b < a)."""
    if b < a:
        return -networkdays(b, a)
    weeks, extra = divmod((b - a).days + 1, 7)
    return weeks * 5 + sum((a.weekday() + i) % 7 < 5 for i in range(extra))


def variance_days(end, baseline_end):
    """Days ahead/behind. Note Excel's quirk: same day on a weekend gives -1."""
    if end is None or baseline_end is None:
        return None
    if end <= baseline_end:
        return networkdays(end, baseline_end) - 1
    return -(networkdays(baseline_end, end) - 1)


def flag(name, status, start, end, variance, data_date) -> str:
    if not name:
        return ""
    if status == COMPLETED:
        return COMPLETE
    if end is not None and end < data_date:
        return OVERDUE
    if status == NOT_STARTED and start is not None and start <= data_date:
        return LATE_START
    if (variance or 0) < 0:
        return BEHIND
    return ON_TRACK


def monday_of(d: date) -> date:
    """Excel: d - WEEKDAY(d, 3)."""
    return d - timedelta(days=d.weekday())


def quarter(d, fy_start_month: int) -> str:
    if d is None:
        return ""
    q = (d.month - fy_start_month) % 12 // 3 + 1
    if fy_start_month == 1:
        return f"Q{q} {d.year}"
    return f"Q{q} FY{str(d.year + (d.month >= fy_start_month))[-2:]}"


def start_week(start, end, timeline_start: date):
    if start is None or end is None:
        return None
    return (start - timeline_start).days // 7


def duration_weeks(start, end):
    if start is None or end is None:
        return None
    return max(1, math.ceil(((end - start).days + 1) / 7))


def status_colour(type_, status, colours: dict) -> str:
    if type_ == MILESTONE:
        return colours.get(MILESTONE, "")
    return colours.get(status, "")


def rollup(rows, data_date, roadmap_only=True):
    """The Programme tab for one product.

    rows: dicts with workstream, name, status, start, end, baseline_end, on_roadmap,
    already in the product's row order. Returns one dict per workstream, in the
    order each workstream first appears among roadmap rows.
    roadmap_only=False is Baseline's own addition: roll up every named row, not
    just the roadmap ones (the spreadsheet always uses roadmap rows).
    """
    groups = {}
    for r in rows:
        if (r["on_roadmap"] or not roadmap_only) and r["name"] and (r["workstream"] or "").strip():
            groups.setdefault(r["workstream"], []).append(r)
    out = []
    for ws, items in groups.items():
        n = len(items)
        done = sum(r["status"] == COMPLETED for r in items)
        not_started = sum(r["status"] in (NOT_STARTED, "", None) for r in items)
        flags = {
            flag(r["name"], r["status"], r["start"], r["end"],
                 variance_days(r["end"], r["baseline_end"]), data_date)
            for r in items
        }
        starts = [r["start"] for r in items if r["start"]]
        ends = [r["end"] for r in items if r["end"]]
        bases = [r["baseline_end"] for r in items if r["baseline_end"]]
        end, base = max(ends, default=None), max(bases, default=None)
        var = variance_days(end, base)
        status = COMPLETED if done == n else NOT_STARTED if not_started == n else IN_PROGRESS
        if status == COMPLETED:
            f = COMPLETE
        elif OVERDUE in flags:
            f = OVERDUE
        elif LATE_START in flags:
            f = LATE_START
        elif (var or 0) < 0 or BEHIND in flags:
            f = BEHIND
        else:
            f = ON_TRACK
        out.append({
            "workstream": ws, "activities": n, "done": done,
            "start": min(starts, default=None), "end": end, "status": status,
            "baseline_end": base, "variance_days": var, "flag": f,
        })
    return out
