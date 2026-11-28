"""Reading Programme Template.xlsx: the one-off import, and the self-check that
compares Baseline's answers with the values Excel saved in the file."""

import re
from datetime import date, datetime

import openpyxl
from django.db import transaction

from . import rules, services
from .models import Activity, AppSettings, Portfolio, Product, User, Workstream

PRODUCT_SHEET = re.compile(r"^P(\d+)$")  # P1 to P20, as the spreadsheet does


def _d(v):
    if isinstance(v, datetime):
        return v.date()
    return v if isinstance(v, date) else None


def _s(v):
    return "" if v is None else str(v)


def product_sheets(wb):
    names = [n for n in wb.sheetnames if PRODUCT_SHEET.match(n) and 1 <= int(n[1:]) <= 20]
    return sorted(names, key=lambda n: int(n[1:]))


def data_rows(ws):
    """Rows 6 to 505, columns A to N, skipping rows with nothing typed in (J, K and N are formulas)."""
    for r in ws.iter_rows(min_row=6, max_row=505, max_col=14, values_only=True):
        if any(r[i] not in (None, "") for i in (0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12)):
            yield r


@transaction.atomic
def import_workbook(path):
    """Load the spreadsheet into an empty database. All or nothing."""
    if Product.objects.exists():
        raise ValueError("The database already has products. Import only into an empty database.")
    wb = openpyxl.load_workbook(path, data_only=False)
    st = wb["Settings"]

    s = AppSettings.get()
    s.default_gantt_from = _d(st["B4"].value) or s.default_gantt_from
    s.default_gantt_to = _d(st["B5"].value) or s.default_gantt_to
    s.data_date = _d(st["B7"].value)  # =TODAY() in the file, so this stays blank
    s.fy_start_month = int(st["B8"].value or 1)
    colours = {}
    for name_col, hex_col in (("F", "G"), ("I", "J")):
        for row in range(12, 20):
            name, hex_ = st[f"{name_col}{row}"].value, st[f"{hex_col}{row}"].value
            if name and hex_:
                colours[str(name)] = str(hex_)
    s.colours = colours
    s.save()

    workstreams = {}

    def workstream(name):
        name = _s(name)
        if not name.strip():
            return None
        if name not in workstreams:
            workstreams[name] = Workstream.objects.get_or_create(
                name=name, defaults={"sort_order": len(workstreams)})[0]
        return workstreams[name]

    owner = User.objects.filter(is_staff=True).order_by("id").first()
    portfolio = Portfolio.objects.create(name="Programme Template", owner=owner)
    for order, sheet in enumerate(product_sheets(wb)):
        ws = wb[sheet]
        p = Product.objects.create(portfolio=portfolio, code=sheet, name=_s(ws["A1"].value) or sheet, sort_order=order,
                                   gantt_from=_d(ws["B3"].value), gantt_to=_d(ws["B4"].value))
        for i, r in enumerate(data_rows(ws)):
            Activity.objects.create(
                product=p, code=_s(r[0]) or f"{sheet}-{i + 1:02d}", workstream=workstream(r[1]),
                name=_s(r[2]), owner=_s(r[3]), type=_s(r[4]) or rules.ACTIVITY,
                start=_d(r[5]), end=_d(r[6]), status=_s(r[7]), baseline_end=_d(r[8]),
                on_roadmap=_s(r[11]).strip().upper() == "Y", comments=_s(r[12]), sort_order=i)


def compare_with_workbook(path):
    """Baseline's answers vs the values Excel saved. Returns a list of differences (empty = match).

    Uses the data date the file was last calculated with, so it is a fair comparison.
    """
    wb = openpyxl.load_workbook(path, data_only=True)
    s = AppSettings.get()
    saved_date = s.data_date
    s.data_date = _d(wb["Settings"]["B7"].value)
    s.save(update_fields=["data_date"])
    try:
        return _compare(wb)
    finally:
        s.data_date = saved_date
        s.save(update_fields=["data_date"])


def _compare(wb):
    diffs = []
    today = AppSettings.get().today()

    # Each product tab: Days ahead/behind (J) and Flag (K).
    acts = {(a.product.code, a.code): a for a in services.activities()}
    for sheet in product_sheets(wb):
        for r in data_rows(wb[sheet]):
            a = acts.get((sheet, _s(r[0])))
            if a is None:
                diffs.append(f"{sheet} {r[0]}: missing")
                continue
            for label, ours, theirs in (("variance", a.variance_days(), r[9]), ("flag", a.flag(today), r[10])):
                theirs = None if theirs == "" else theirs
                if ours != theirs and not (ours == "" and theirs is None):
                    diffs.append(f"{sheet} {a.code} {label}: Baseline {ours!r}, Excel {theirs!r}")

    # Programme tab.
    excel = []
    for r in wb["Programme"].iter_rows(min_row=6, max_col=11, values_only=True):
        if r[0]:
            excel.append({"code": r[0], "product": r[1], "workstream": r[2], "activities": r[3],
                          "done": r[4], "start": _d(r[5]), "end": _d(r[6]), "status": r[7],
                          "baseline_end": _d(r[8]), "variance_days": None if r[9] == "" else r[9],
                          "flag": r[10]})
    ours = services.programme()
    if len(ours) != len(excel):
        diffs.append(f"Programme: Baseline has {len(ours)} rows, Excel {len(excel)}")
    for o, e in zip(ours, excel):
        for k, v in e.items():
            if o[k] != v:
                diffs.append(f"Programme {e['code']} {e['workstream']} {k}: Baseline {o[k]!r}, Excel {v!r}")

    # Figma Export tab, with the filters saved on the Export Filters tab.
    ef = wb["Export Filters"]
    filters = {"include": ef["B4"].value, "product": ef["B5"].value, "workstream": ef["B6"].value,
               "status": ef["B7"].value, "type": ef["B8"].value, "flag": ef["B9"].value,
               "from": _d(ef["B10"].value), "to": _d(ef["B11"].value)}
    filters = {k: v for k, v in filters.items() if v not in (None, "")}
    header, *rows = list(wb["Figma Export"].iter_rows(values_only=True))
    if list(header) != services.CSV_COLUMNS:
        diffs.append(f"Figma Export columns differ: {header}")
    excel = [dict(zip(header, r)) for r in rows if r[0] not in (None, "")]
    ours = services.export_rows(filters)
    if len(ours) != len(excel):
        diffs.append(f"Figma Export: Baseline has {len(ours)} rows, Excel {len(excel)}")
    for o, e in zip(ours, excel):
        for k in services.CSV_COLUMNS:
            if _s(o[k]) != _s(e[k]):
                diffs.append(f"Figma Export {e['id']} {k}: Baseline {o[k]!r}, Excel {e[k]!r}")
    return diffs
