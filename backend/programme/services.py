"""The work behind the pages: roll-ups, the Figma CSV, and saving with history."""

import csv
import io
from datetime import date

from django.db import transaction
from django.db.models import F

from . import access, live, rules
from .models import Activity, ActivityHistory, ActivityLink, AppSettings, Product

# The Figma Export sheet's columns. Do not change: the CSV must match exactly.
CSV_COLUMNS = [
    "id", "product", "workstream", "activity", "owner", "type", "status", "start", "end",
    "baseline_end", "variance_days", "flag", "start_quarter", "end_quarter", "start_week",
    "duration_weeks", "status_colour",
]

ALL = "All"
DEFAULT_FILTERS = {"include": "Roadmap items only", "portfolio": ALL, "product": ALL, "workstream": ALL,
                   "status": ALL, "type": ALL, "flag": ALL, "from": None, "to": None}


def _iso(d):
    return d.isoformat() if d else ""


def _as_date(v):
    if v in (None, ""):
        return None
    return v if isinstance(v, date) else date.fromisoformat(str(v))


def activities(user=None):
    """Every live activity this person can see, in spreadsheet order, in one query."""
    return (Activity.objects.select_related("product__portfolio", "workstream")
            .filter(product__archived=False).filter(access.products_filter(user, "product__")))


def row(a: Activity, s: AppSettings, today: date, colours: dict):
    """One activity as a Figma Export row."""
    var = a.variance_days()
    return {
        "id": a.code, "product": a.product.name,
        "workstream": a.workstream.name if a.workstream else "",
        "activity": a.name, "owner": a.owner, "type": a.type, "status": a.status,
        "start": _iso(a.start), "end": _iso(a.end), "baseline_end": _iso(a.baseline_end),
        "variance_days": "" if var is None else var,
        "flag": a.flag(today),
        "start_quarter": rules.quarter(a.start, s.fy_start_month),
        "end_quarter": rules.quarter(a.end, s.fy_start_month),
        "start_week": _blank(rules.start_week(a.start, a.end, s.timeline_start)),
        "duration_weeks": _blank(rules.duration_weeks(a.start, a.end)),
        "status_colour": rules.status_colour(a.type, a.status, colours),
        "_on_roadmap": a.on_roadmap, "_start": a.start, "_end": a.end,
    }


def _blank(v):
    return "" if v is None else v


def _export(filters=None, user=None):
    """Every activity that passes the Export Filters, with its Figma Export row."""
    f = {**DEFAULT_FILTERS, **(filters or {})}
    s = AppSettings.get()
    today, colours = s.today(), s.all_colours()
    frm, to = _as_date(f["from"]), _as_date(f["to"])
    for a in activities(user).prefetch_related("predecessor_links"):
        r = row(a, s, today, colours)
        keep = (
            a.name
            and (f["include"] == "All items" or a.on_roadmap)
            and f["portfolio"] in (ALL, a.product.portfolio.name if a.product.portfolio else "")
            and f["product"] in (ALL, r["product"])
            and f["workstream"] in (ALL, r["workstream"])
            and f["status"] in (ALL, r["status"])
            and f["type"] in (ALL, r["type"])
            and f["flag"] in (ALL, r["flag"])
            and (frm is None or (a.end is not None and a.end >= frm))
            and (to is None or (a.start is not None and a.start <= to))
        )
        if keep:
            yield a, r


def export_rows(filters=None, user=None):
    """The Figma Export sheet: every activity that passes the Export Filters."""
    return [{k: r[k] for k in CSV_COLUMNS} for _, r in _export(filters, user)]


def export_activities(filters=None, user=None):
    """The same activities as the CSV, for the MS Project and P6 files."""
    return [a for a, _ in _export(filters, user)]


def export_csv(filters=None, user=None) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=CSV_COLUMNS, lineterminator="\r\n")
    w.writeheader()
    w.writerows(export_rows(filters, user))
    return buf.getvalue()


def programme(include="Roadmap items only", user=None):
    """The Programme tab: one row per product and workstream.
    include="All items" also rolls up activities that aren't on the roadmap."""
    s = AppSettings.get()
    today = s.today()
    by_product = {}
    for a in activities(user):
        by_product.setdefault(a.product, []).append({
            "workstream": a.workstream.name if a.workstream else "", "name": a.name,
            "status": a.status, "start": a.start, "end": a.end,
            "baseline_end": a.baseline_end, "on_roadmap": a.on_roadmap,
        })
    out = []
    for p in Product.objects.filter(archived=False).filter(access.products_filter(user)).select_related("portfolio"):
        for r in rules.rollup(by_product.get(p, []), today, include != "All items"):
            out.append({"product_id": p.id, "code": p.code, "product": p.name,
                        "portfolio_id": p.portfolio_id, "portfolio": p.portfolio.name if p.portfolio else "", **r})
    return out


class VersionClash(Exception):
    """Someone else saved this activity first."""

    def __init__(self, current):
        self.current = current


@transaction.atomic
def save_activity(activity: Activity, data: dict, user, expected_version=None):
    """Create or update an activity: checks the version, writes history, tells open pages."""
    is_new = activity.pk is None
    if not is_new:
        current = Activity.objects.select_for_update().get(pk=activity.pk)
        if expected_version is not None and current.version != expected_version:
            raise VersionClash(current)
        before = current.snapshot()
    for k, v in data.items():
        setattr(activity, k, v)
    if is_new:
        if not activity.code:
            activity.code = activity.product.next_activity_code()
        activity.save()
        changes = {k: [None, _json(v)] for k, v in activity.snapshot().items() if v not in (None, "")}
    else:
        Activity.objects.filter(pk=activity.pk).update(version=F("version") + 1)
        activity.version = current.version + 1
        activity.save(update_fields=[*data.keys()] if data else None)
        after = activity.snapshot()
        changes = {k: [_json(before[k]), _json(after[k])] for k in after if before[k] != after[k]}
    if changes:
        ActivityHistory.objects.create(activity=activity, changed_by=user, changes=changes)
    transaction.on_commit(lambda: live.activity_changed(activity, "created" if is_new else "updated"))
    return activity


def _code_number(code):
    head, _, n = code.rpartition("-")
    return (head, int(n)) if head and n.isdigit() else (None, None)


@transaction.atomic
def insert_activity(after: Activity, data: dict, user):
    """Add an activity straight after another one. Everything below moves down one place
    and its code goes up by one (P1-03 becomes P1-04), each through save_activity, so
    history, versions and live updates work as for any edit. Links follow the activity,
    not the code, so they stay right."""
    rows = list(Activity.objects.select_for_update().filter(product_id=after.product_id)
                .order_by("sort_order", "id"))
    below = rows[rows.index(next(r for r in rows if r.pk == after.pk)) + 1:]
    head, n = _code_number(after.code)
    # Bottom first, so each new code is free by the time it's used.
    for r in reversed(below):
        change = {"sort_order": r.sort_order + 1}
        h, m = _code_number(r.code)
        if h == head and m is not None and n is not None and m > n:
            change["code"] = f"{h}-{m + 1:02d}"
        save_activity(r, change, user)
    data = {"workstream": after.workstream, **data, "product_id": after.product_id, "sort_order": after.sort_order + 1}
    data.pop("code", None)
    if n is not None:
        data["code"] = f"{head}-{n + 1:02d}"  # freed up by the move above
    return save_activity(Activity(), data, user)


class LinkProblem(Exception):
    """A link that can't be saved, in words a person can act on."""


@transaction.atomic
def save_link(link: ActivityLink, data: dict, user):
    """Create or change a link: no loops, history on the successor, tells open pages."""
    old = link.label() if link.pk else None
    for k, v in data.items():
        setattr(link, k, v)
    if link.predecessor_id == link.successor_id:
        raise LinkProblem("An activity can't wait on itself.")
    clash = ActivityLink.objects.filter(predecessor=link.predecessor, successor=link.successor).exclude(pk=link.pk)
    if clash.exists():
        raise LinkProblem(f"{link.successor.code} already waits on {link.predecessor.code}.")
    if _reaches(link.successor_id, link.predecessor_id, skip=link.pk):
        raise LinkProblem(f"That would make a loop: {link.predecessor.code} already waits on {link.successor.code}.")
    link.save()
    _link_changed(link.successor, old, link.label(), user)
    return link


@transaction.atomic
def delete_link(link: ActivityLink, user):
    successor, old = link.successor, link.label()
    link.delete()
    _link_changed(successor, old, None, user)


def _reaches(start_id, target_id, skip=None):
    """Can you walk from start to target by following successor links?"""
    seen, todo = set(), [start_id]
    while todo:
        at = todo.pop()
        if at == target_id:
            return True
        if at in seen:
            continue
        seen.add(at)
        todo += ActivityLink.objects.filter(predecessor_id=at).exclude(pk=skip).values_list("successor_id", flat=True)
    return False


def _link_changed(successor, old, new, user):
    if old != new:
        ActivityHistory.objects.create(activity=successor, changed_by=user, changes={"link": [old, new]})
    transaction.on_commit(lambda: live.activity_changed(successor, "updated"))


def _json(v):
    return v.isoformat() if isinstance(v, date) else v
