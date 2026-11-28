"""The same activities as the Figma CSV, as files that MS Project and Primavera P6 import.

People draft a programme in Baseline and hand it over to a planner, so these are
one-off exports: each product becomes a summary (MS Project) or WBS node (P6) with its
activities under it, keeping codes, dates, % complete, the baseline finish and the
links between activities (links to activities left out by the filters are dropped).
"""

from datetime import date, timedelta
from xml.etree import ElementTree as ET

LINK_MSP = {"FF": "0", "FS": "1", "SF": "2", "SS": "3"}  # MS Project's numbers for link types
LINK_P6 = {"FS": "Finish to Start", "SS": "Start to Start", "FF": "Finish to Finish", "SF": "Start to Finish"}
P6_NS = "http://xmlns.oracle.com/Primavera/P6/V8.3/API/BusinessObjects"


def _sub(parent, tag, text=None):
    e = ET.SubElement(parent, tag)
    if text is not None:
        e.text = str(text)
    return e


def _dates(a):
    """Start and finish, falling back on each other, then on the baseline, so nothing is blank."""
    start = a.start or a.end or a.baseline_end
    finish = a.end or a.start or a.baseline_end
    return start, finish


def _workdays(a: date, b: date) -> int:
    n, d = 0, a
    while d <= b:
        n += d.weekday() < 5
        d += timedelta(days=1)
    return max(n, 0)


def _xml(root) -> bytes:
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def ms_project(acts, title="Baseline export") -> bytes:
    """MS Project XML (File > Open in MS Project, pick the .xml)."""
    root = ET.Element("Project", xmlns="http://schemas.microsoft.com/project")
    _sub(root, "Name", title)
    _sub(root, "ScheduleFromStart", 1)
    _sub(root, "MinutesPerDay", 480)
    _sub(root, "MinutesPerWeek", 2400)
    tasks = _sub(root, "Tasks")
    uid = {a.pk: i + 1 for i, a in enumerate(acts)}
    n = len(acts)
    row = 0
    for product in dict.fromkeys(a.product for a in acts):
        row += 1
        mine = [a for a in acts if a.product_id == product.pk]
        t = _sub(tasks, "Task")
        _sub(t, "UID", n + row)
        _sub(t, "ID", row)
        _sub(t, "Name", product.name)
        _sub(t, "WBS", product.code)
        _sub(t, "OutlineLevel", 1)
        _sub(t, "Summary", 1)
        for a in mine:
            row += 1
            start, finish = _dates(a)
            t = _sub(tasks, "Task")
            _sub(t, "UID", uid[a.pk])
            _sub(t, "ID", row)
            _sub(t, "Name", a.name)
            _sub(t, "WBS", a.code)
            _sub(t, "OutlineLevel", 2)
            _sub(t, "Milestone", int(a.type == "Milestone"))
            if start:
                _sub(t, "Start", f"{start.isoformat()}T08:00:00")
            if finish:
                _sub(t, "Finish", f"{finish.isoformat()}T17:00:00")
            if start and finish and a.type != "Milestone":
                _sub(t, "Duration", f"PT{_workdays(start, finish) * 8}H0M0S")
            pc = 100 if a.status == "Completed" else (a.percent_complete or 0)
            _sub(t, "PercentComplete", pc)
            if a.comments:
                _sub(t, "Notes", a.comments)
            for link in a.predecessor_links.all():
                if link.predecessor_id in uid:
                    p = _sub(t, "PredecessorLink")
                    _sub(p, "PredecessorUID", uid[link.predecessor_id])
                    _sub(p, "Type", LINK_MSP[link.type])
                    _sub(p, "LinkLag", link.lag_days * 4800)  # tenths of a minute, 8-hour days
                    _sub(p, "LagFormat", 7)  # days
            if a.baseline_end:
                b = _sub(t, "Baseline")
                _sub(b, "Number", 0)
                if a.start:
                    _sub(b, "Start", f"{a.start.isoformat()}T08:00:00")
                _sub(b, "Finish", f"{a.baseline_end.isoformat()}T17:00:00")
    return _xml(root)


def primavera(acts, title="Baseline export") -> bytes:
    """Primavera P6 XML (File > Import > Primavera PM XML)."""
    root = ET.Element("APIBusinessObjects", xmlns=P6_NS)
    project = _sub(root, "Project")
    _sub(project, "ObjectId", 1)
    _sub(project, "Id", "BASELINE")
    _sub(project, "Name", title)
    starts = [d for a in acts for d in _dates(a)[:1] if d]
    if starts:
        _sub(project, "PlannedStartDate", f"{min(starts).isoformat()}T08:00:00")
    wbs = {}
    for i, product in enumerate(dict.fromkeys(a.product for a in acts)):
        w = _sub(project, "WBS")
        wbs[product.pk] = 1000 + i
        _sub(w, "ObjectId", wbs[product.pk])
        _sub(w, "Code", product.code)
        _sub(w, "Name", product.name)
        _sub(w, "ProjectObjectId", 1)
    oid = {a.pk: 10000 + i for i, a in enumerate(acts)}
    for a in acts:
        start, finish = _dates(a)
        e = _sub(project, "Activity")
        _sub(e, "ObjectId", oid[a.pk])
        _sub(e, "Id", a.code)
        _sub(e, "Name", a.name)
        _sub(e, "ProjectObjectId", 1)
        _sub(e, "WBSObjectId", wbs[a.product_id])
        _sub(e, "Type", "Finish Milestone" if a.type == "Milestone" else "Task Dependent")
        _sub(e, "Status", {"Completed": "Completed", "In progress": "In Progress"}.get(a.status, "Not Started"))
        if start:
            _sub(e, "PlannedStartDate", f"{start.isoformat()}T08:00:00")
        if finish:
            _sub(e, "PlannedFinishDate", f"{finish.isoformat()}T17:00:00")
        if start and finish and a.type != "Milestone":
            _sub(e, "PlannedDuration", _workdays(start, finish) * 8)
        _sub(e, "PercentCompleteType", "Physical")
        _sub(e, "PhysicalPercentComplete", 100 if a.status == "Completed" else (a.percent_complete or 0))
        if a.baseline_end:
            _sub(e, "BaselineFinishDate", f"{a.baseline_end.isoformat()}T17:00:00")
    n = 0
    for a in acts:
        for link in a.predecessor_links.all():
            if link.predecessor_id in oid:
                n += 1
                r = _sub(project, "Relationship")
                _sub(r, "ObjectId", 50000 + n)
                _sub(r, "PredecessorActivityObjectId", oid[link.predecessor_id])
                _sub(r, "SuccessorActivityObjectId", oid[a.pk])
                _sub(r, "PredecessorProjectObjectId", 1)
                _sub(r, "SuccessorProjectObjectId", 1)
                _sub(r, "Type", LINK_P6[link.type])
                _sub(r, "Lag", link.lag_days * 8)  # hours
    return _xml(root)
