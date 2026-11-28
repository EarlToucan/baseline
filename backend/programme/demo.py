"""Made-up demo data: three digital and nuclear portfolios, each with 3 to 5 products.

Every name, site and person here is invented. Dates are laid out around the week
the data is loaded, so there is always a realistic mix: work that is done, work in
progress, some running late or behind baseline, and work still to come.

How each product is written down:
  start   weeks from this week to the product's first activity (negative = in the past)
  rows    (workstream, activity, weeks, notes). Each row starts when the one before it
          ends, with a finish-to-start link. Notes, separated by spaces:
            M        a milestone (weeks is 0)
            with     starts at the same time as the row before (start-to-start link)
            slip:N   finishes N weeks after its baseline (later rows move too)
            early:N  finishes N weeks before its baseline
            late     should have started but hasn't (Late start)
            over     its end date has passed and it isn't finished (Overdue)
            off      not on the roadmap
"""

from datetime import timedelta

from django.db import transaction

from . import rules
from .models import Activity, ActivityLink, AppSettings, Portfolio, PortfolioShare, Product, User, Workstream

WORKSTREAMS = ["Discovery", "Design", "Build", "Safety Case", "Test & Assurance", "Deployment", "Change & Training"]

PORTFOLIOS = [
    ("Reactor Digital Twin",
     "A digital copy of the Kestrel Bay new-build plant, kept in step with the real one.", [
         ("Plant 3D Model", "One shared 3D model of the plant, from design data and laser scans.", -20, "A. Patel", [
             ("Discovery", "Agree model scope and level of detail", 4, ""),
             ("Discovery", "Collect design data from the EPC partners", 6, "with"),
             ("Design", "Model structure and naming standard", 4, ""),
             ("Build", "Laser scan of the turbine hall", 5, "early:1"),
             ("Build", "Reactor building model", 10, "slip:2"),
             ("Safety Case", "Model accuracy evidence", 4, ""),
             ("Test & Assurance", "Clash check against the as-built scans", 3, ""),
             ("Deployment", "Model live for engineering teams", 0, "M"),
             ("Change & Training", "Train engineers to use the model", 4, "off"),
         ]),
         ("Sensor & IoT Network", "Wireless sensors on pumps, valves and cooling plant.", -14, "R. Okafor", [
             ("Discovery", "Survey existing plant instrumentation", 4, ""),
             ("Design", "Sensor network design", 5, ""),
             ("Safety Case", "Radio interference assessment", 4, "with slip:3"),
             ("Build", "Install pilot sensors in the auxiliary building", 6, ""),
             ("Test & Assurance", "Pilot data quality review", 3, ""),
             ("Deployment", "Pilot sign-off", 0, "M"),
             ("Build", "Site-wide sensor roll-out", 14, ""),
             ("Deployment", "Hand over to station IT", 2, ""),
         ]),
         ("Thermal-Hydraulic Simulation", "Live simulation of reactor coolant flow, fed by plant data.", -8, "M. Chen", [
             ("Discovery", "Choose the simulation engine", 3, "early:1"),
             ("Design", "Map plant data into the model", 5, ""),
             ("Build", "Core coolant loop model", 8, "late"),
             ("Build", "Steam generator model", 6, "with"),
             ("Safety Case", "Code verification and validation plan", 4, ""),
             ("Test & Assurance", "Benchmark against plant trials", 6, ""),
             ("Deployment", "Simulation available to safety engineers", 0, "M"),
         ]),
         ("Operator Training Simulator", "A full-scope control room simulator built on the twin.", 2, "L. Byrne", [
             ("Discovery", "Training needs analysis", 4, ""),
             ("Design", "Simulator room and console design", 6, ""),
             ("Build", "Console hardware procurement", 10, "with off"),
             ("Build", "Simulator software build", 12, ""),
             ("Test & Assurance", "Instructor acceptance testing", 4, ""),
             ("Safety Case", "Regulator review of training use", 4, ""),
             ("Deployment", "First operator course", 0, "M"),
             ("Change & Training", "Instructor training", 3, "off"),
         ]),
     ]),
    ("Decommissioning & Waste Digital",
     "Digital tools for clean-up and waste at the Ashcombe legacy site.", [
         ("Waste Inventory Tracker", "One record of every waste package from creation to disposal.", -26, "S. Novak", [
             ("Discovery", "Map today's spreadsheets and paper records", 4, ""),
             ("Design", "Waste package data model", 4, ""),
             ("Build", "Tracker build, release 1", 10, ""),
             ("Test & Assurance", "User acceptance testing", 3, ""),
             ("Deployment", "Release 1 live", 0, "M"),
             ("Build", "Barcode labelling and handheld scanners", 8, "slip:2"),
             ("Build", "Link to the national waste inventory", 6, "over"),
             ("Change & Training", "Train waste handlers", 4, ""),
             ("Deployment", "Retire the old spreadsheets", 0, "M"),
         ]),
         ("Robotic Survey Data Platform", "Stores and shows radiation surveys from crawler robots.", -10, "D. Reyes", [
             ("Discovery", "Agree survey data formats with the robotics team", 3, ""),
             ("Design", "Platform architecture", 4, ""),
             ("Safety Case", "Data security classification", 3, "with"),
             ("Build", "Upload and storage service", 6, "slip:1"),
             ("Build", "3D dose map viewer", 8, ""),
             ("Test & Assurance", "Trial with live survey data", 4, ""),
             ("Deployment", "Platform live", 0, "M"),
         ]),
         ("Drone Inspection Programme", "Drones to inspect stacks and roofs without scaffolding.", -4, "K. Holt", [
             ("Discovery", "Inspection use cases and savings", 3, ""),
             ("Safety Case", "Flight safety case for the licensed site", 6, "late"),
             ("Build", "Buy drones and sensors", 4, "with"),
             ("Test & Assurance", "Trial flights over the waste stores", 3, ""),
             ("Deployment", "First routine inspection", 0, "M"),
             ("Change & Training", "Pilot training and certification", 5, ""),
         ]),
     ]),
    ("Fleet Operations Digital",
     "Digital tools for running the operating fleet safely and efficiently.", [
         ("Predictive Maintenance", "Spots failing pumps and motors before they trip.", -30, "J. Imrie", [
             ("Discovery", "Pick the first 50 critical assets", 4, ""),
             ("Design", "Failure models for pumps and motors", 6, ""),
             ("Build", "Data pipeline from the historian", 8, ""),
             ("Build", "Alerting dashboard", 6, ""),
             ("Test & Assurance", "Six-week shadow run", 6, ""),
             ("Deployment", "Live at the first station", 0, "M"),
             ("Deployment", "Roll out to the rest of the fleet", 16, "slip:4"),
             ("Change & Training", "Maintenance planner training", 4, "with"),
         ]),
         ("Outage Planning Tool", "Plans refuelling outages and tracks them day by day.", -12, "T. Ward", [
             ("Discovery", "Lessons from the last three outages", 3, ""),
             ("Design", "Outage schedule and work pack model", 5, ""),
             ("Build", "Planning tool build", 10, "slip:2"),
             ("Build", "Link to the work management system", 6, "with"),
             ("Test & Assurance", "Dry run on the 2027 outage plan", 4, ""),
             ("Deployment", "Ready for the 2027 outage", 0, "M"),
         ]),
         ("Digital Permit-to-Work", "Replaces paper permits with tablets in the field.", -18, "F. Osei", [
             ("Discovery", "Permit process walk-throughs", 4, "early:1"),
             ("Design", "Permit app screens", 5, ""),
             ("Safety Case", "Safety case for electronic isolation records", 6, ""),
             ("Build", "Permit app build", 8, ""),
             ("Test & Assurance", "Field trial on one unit", 4, ""),
             ("Deployment", "Go-live decision", 0, "M"),
             ("Change & Training", "Train authorised persons", 6, ""),
         ]),
         ("OT Cyber Security Uplift", "Protects control systems from cyber attack.", -8, "A. Patel", [
             ("Discovery", "Asset inventory of control networks", 5, "over"),
             ("Design", "Network segmentation design", 6, ""),
             ("Safety Case", "Regulator cyber assessment", 4, "with"),
             ("Build", "Install monitoring sensors", 8, ""),
             ("Test & Assurance", "Penetration test", 3, ""),
             ("Deployment", "Security operations centre live", 0, "M"),
         ]),
         ("Control Room Data Hub", "One place for shift teams to see plant status and logs.", 6, "R. Okafor", [
             ("Discovery", "Shift team interviews", 3, ""),
             ("Design", "Hub design and data sources", 5, ""),
             ("Build", "Hub build", 10, ""),
             ("Test & Assurance", "Shift team trial", 4, ""),
             ("Deployment", "Hub live in the control room", 0, "M"),
         ]),
     ]),
]


def _friday(monday):
    return monday + timedelta(days=4)


def _notes(text):
    out = {}
    for part in text.split():
        k, _, v = part.partition(":")
        out[k] = int(v) if v else True
    return out


def build_rows(start_monday, rows, today):
    """Turn a product's rows into activity fields: baseline dates from the plan,
    real dates with slips carried forward, and status from where today falls."""
    out = []
    plan_at = real_at = start_monday  # where the next row starts, in the plan and for real
    prev = None
    for ws, name, weeks, notes in rows:
        n = _notes(notes)
        if n.get("with") and prev:
            plan_start, real_start = prev["plan_start"], prev["real_start"]
        else:
            plan_start, real_start = plan_at, real_at
        if n.get("M"):
            plan_end, real_end = _friday(plan_start) - timedelta(days=7), _friday(real_start) - timedelta(days=7)
            plan_start, real_start = plan_end, real_end
            plan_next, real_next = plan_at, real_at
        else:
            plan_end = _friday(plan_start + timedelta(weeks=weeks - 1))
            shift = timedelta(weeks=n.get("slip", 0) - n.get("early", 0))
            real_end = _friday(real_start + timedelta(weeks=weeks - 1)) + shift
            plan_next, real_next = plan_end + timedelta(days=3), real_end + timedelta(days=3)

        if n.get("late"):
            status, pct = rules.NOT_STARTED, None
        elif n.get("over"):
            status, pct = rules.IN_PROGRESS, 85
        elif real_end < today:
            status, pct = rules.COMPLETED, 100
        elif real_start <= today:
            span = max((real_end - real_start).days, 1)
            status, pct = rules.IN_PROGRESS, min(95, max(5, round((today - real_start).days / span * 20) * 5))
        else:
            status, pct = rules.NOT_STARTED, 0

        row = {"workstream": ws, "name": name, "type": rules.MILESTONE if n.get("M") else rules.ACTIVITY,
               "status": status, "start": real_start, "end": real_end, "baseline_end": plan_end,
               "percent_complete": pct if not n.get("M") else None, "on_roadmap": not n.get("off"),
               "link": None if prev is None else ("SS" if n.get("with") else "FS"),
               "plan_start": plan_start, "real_start": real_start}
        out.append(row)
        prev = row
        plan_at, real_at = max(plan_at, plan_next), max(real_at, real_next)
    return out


def place_late_and_overdue(rows, today):
    """'late' and 'over' rows need their dates either side of today to show their flag.
    The rows are written so this is already true; this keeps it true if today moves on."""
    monday = rules.monday_of(today)
    for r, notes in rows:
        n = _notes(notes)
        if n.get("late") and r["start"] > today:
            length = r["end"] - r["start"]
            r["start"] = monday - timedelta(days=7)
            r["end"] = r["baseline_end"] = r["start"] + length
        if n.get("over") and r["end"] >= today:
            r["end"] = monday - timedelta(days=3)
            r["start"] = min(r["start"], r["end"] - timedelta(days=25))


@transaction.atomic
def load(today, replace=False):
    """Fill the database with the demo portfolios. Returns (portfolios, products, activities)."""
    if Product.objects.exists() or Portfolio.objects.exists():
        if not replace:
            raise ValueError("The database already has data. Add --replace to swap it for the demo data.")
        Product.objects.all().delete()  # activities, links and history go with them
        Portfolio.objects.all().delete()
        Workstream.objects.all().delete()

    monday = rules.monday_of(today)
    s = AppSettings.get()
    s.default_gantt_from = (monday - timedelta(weeks=13)).replace(day=1)
    s.default_gantt_to = (monday + timedelta(weeks=78)).replace(day=1) - timedelta(days=1)
    s.data_date = None
    s.save()

    ws = {name: Workstream.objects.create(name=name, sort_order=i) for i, name in enumerate(WORKSTREAMS)}
    owner = User.objects.filter(is_staff=True).order_by("id").first()
    others = list(User.objects.filter(is_staff=False, is_active=True).order_by("id"))
    n_products = n_acts = 0
    for pi, (pname, pdesc, products) in enumerate(PORTFOLIOS):
        pf = Portfolio.objects.create(name=pname, description=pdesc, owner=owner, sort_order=pi)
        # Show both kinds of sharing: the first portfolio is view-only for others, the last editable.
        for u in others:
            if pi == 0:
                PortfolioShare.objects.create(portfolio=pf, user=u, can_edit=False, shared_by=owner)
            elif pi == len(PORTFOLIOS) - 1:
                PortfolioShare.objects.create(portfolio=pf, user=u, can_edit=True, shared_by=owner)
        for name, desc, start, lead, rows in products:
            n_products += 1
            code = f"P{n_products}"
            p = Product.objects.create(portfolio=pf, code=code, name=name, description=desc, sort_order=n_products)
            built = build_rows(monday + timedelta(weeks=start), rows, today)
            place_late_and_overdue(list(zip(built, [r[3] for r in rows])), today)
            prev = None
            for i, r in enumerate(built):
                a = Activity.objects.create(
                    product=p, code=f"{code}-{i + 1:02d}", workstream=ws[r["workstream"]], name=r["name"],
                    owner=lead if i % 3 == 0 else OWNERS[(n_products + i) % len(OWNERS)], type=r["type"],
                    status=r["status"], start=r["start"], end=r["end"], baseline_end=r["baseline_end"],
                    percent_complete=r["percent_complete"], on_roadmap=r["on_roadmap"], sort_order=i)
                if prev is not None:
                    ActivityLink.objects.create(predecessor=prev, successor=a, type=r["link"])
                prev = a
                n_acts += 1
    return len(PORTFOLIOS), n_products, n_acts


OWNERS = ["A. Patel", "R. Okafor", "L. Byrne", "M. Chen", "S. Novak", "D. Reyes", "K. Holt", "J. Imrie",
          "T. Ward", "F. Osei"]
