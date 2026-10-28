"""Reproduce fixtures from the official UCI workbook with Python's standard library.

Usage: python3 scripts/prepare_fixtures.py /tmp/tableready-uci.zip
Download: https://archive.ics.uci.edu/static/public/352/online%2Bretail.zip
"""
import csv
import hashlib
import io
import json
import sys
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from decimal import Decimal, getcontext
from pathlib import Path

getcontext().prec = 80
root = Path(__file__).resolve().parents[1]
out = root / "public" / "fixtures"
out.mkdir(parents=True, exist_ok=True)
ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
archive = Path(sys.argv[1])
with zipfile.ZipFile(archive) as z:
    workbook_bytes = z.read(next(n for n in z.namelist() if n.endswith(".xlsx")))
with zipfile.ZipFile(io.BytesIO(workbook_bytes)) as book:
    strings = ["".join(si.itertext()) for si in ET.fromstring(book.read("xl/sharedStrings.xml")).findall("s:si", ns)]
    records = []
    for _, element in ET.iterparse(book.open("xl/worksheets/sheet1.xml"), events=("end",)):
        if element.tag != f"{{{ns['s']}}}row":
            continue
        row = [""] * 8
        for cell in element.findall("s:c", ns):
            col = 0
            for letter in ''.join(c for c in cell.attrib["r"] if c.isalpha()):
                col = col * 26 + ord(letter) - 64
            node = cell.find("s:v", ns)
            v = node.text if node is not None and node.text else ""
            if cell.attrib.get("t") == "s":
                v = strings[int(v)]
            elif cell.attrib.get("t") == "inlineStr":
                v = "".join(cell.find("s:is", ns).itertext())
            row[col - 1] = v
        if records:
            # Excel's serial representation becomes an equivalent ISO timestamp.
            stamp = datetime(1899, 12, 30) + timedelta(seconds=round(Decimal(row[4]) * 86400))
            row[4] = stamp.replace(microsecond=0).isoformat(timespec="seconds")
        records.append(row)
        element.clear()
        if len(records) == 5001:
            break
headers, reference = records[0], records[1:]
assert len(reference) == 5000

def write_csv(name, rows):
    with (out / name).open("w", newline="", encoding="utf-8") as f:
        csv.writer(f, lineterminator="\r\n").writerows([headers, *rows])

write_csv("online-retail-reference.csv", reference)
demo = [r[:] for r in reference]
changes = []

def change(record, col, after, category, instruction):
    before = demo[record - 1][col]
    demo[record - 1][col] = after
    changes.append({"source_record": record, "column": headers[col], "before": before, "after": after, "category": category, "demo_resolution": instruction})

for record in [7, 19, 43, 81, 112, 270]:
    change(record, 7, "  " + demo[record - 1][7] + " ", "surrounding whitespace", "Approve proposed trim")
for record in [9, 36, 78]:
    change(record, 5, " " + demo[record - 1][5] + "0 ", "number formatting", "Approve proposed normalisation")
for record in [12, 47, 93]:
    dt = datetime.fromisoformat(demo[record - 1][4])
    change(record, 4, dt.strftime("%d/%m/%Y %H:%M"), "date formatting", "Approve proposed ISO timestamp using day-first")
for record, col in [(25, 5), (66, 3), (104, 7)]:
    change(record, col, "", "missing required value", "Exclude with a reason or restore verified reference value manually")
change(142, 5, "price unknown", "unparseable price", "Exclude with a reason or restore verified reference value manually")
change(182, 4, "31/02/2010", "invalid date", "Exclude with a reason or restore verified reference value manually")
# Append duplicates without altering any other reference record.
for original in [8, 32]:
    demo.append(demo[original - 1][:])
    changes.append({"source_record": len(demo), "duplicate_of": original, "category": "introduced exact duplicate", "demo_resolution": "Explicitly exclude appended copy, or acknowledge candidate"})
write_csv("online-retail-demo.csv", demo)

def totals(rows):
    by_country = defaultdict(lambda: {"records": 0, "total": Decimal(0)})
    total = Decimal(0)
    returns = Decimal(0)
    return_count = 0
    for row in rows:
        value = Decimal(row[3]) * Decimal(row[5])
        total += value
        by_country[row[7]]["records"] += 1
        by_country[row[7]]["total"] += value
        if Decimal(row[3]) < 0:
            return_count += 1
            returns += value
    return {"records": len(rows), "total": str(total), "return_count": return_count, "return_value": str(returns), "countries": {k: {"records": v["records"], "total": str(v["total"])} for k, v in sorted(by_country.items())}}

expected_exclusions = [25, 66, 104, 142, 182, 5001, 5002]
manifest = {
    "source": "https://archive.ics.uci.edu/dataset/352/online+retail",
    "citation": "Chen, D. (2015). Online Retail [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5BW33.",
    "license": "CC BY 4.0 https://creativecommons.org/licenses/by/4.0/",
    "workbook_sha256": hashlib.sha256(workbook_bytes).hexdigest(),
    "selection": "First 5,000 data records in worksheet order (Excel rows 2 through 5001). No filtering or sampling. Dates serialized to equivalent ISO timestamps. Other cell values retained as source strings.",
    "reference_sha256": hashlib.sha256((out / "online-retail-reference.csv").read_bytes()).hexdigest(),
    "demo_sha256": hashlib.sha256((out / "online-retail-demo.csv").read_bytes()).hexdigest(),
    "introduced_changes": changes,
    "original_characteristics": {"returns": sum(Decimal(r[3]) < 0 for r in reference), "missing_customer_identifiers": sum(not r[6] for r in reference), "exact_duplicate_candidates": sum(n for n in Counter(map(tuple, reference)).values() if n > 1), "zero_prices": sum(Decimal(r[5]) == 0 for r in reference)},
    "reference_expected": totals(reference),
    "demo_walkthrough": {"steps": ["Confirm GBP, day-first and decimal-point conventions", "Approve all proposed formatting corrections", "Exclude records in expected_exclusions with explicit reasons", "Acknowledge remaining original duplicate candidates after review", "Verify the ready-with-exclusions result and export"], "expected_exclusions": expected_exclusions, "expected": totals([r for i, r in enumerate(reference, 1) if i not in expected_exclusions])}
}
(out / "fixture-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
print(json.dumps({"reference": manifest["reference_expected"], "demo_expected": manifest["demo_walkthrough"]["expected"], "original": manifest["original_characteristics"]}, indent=2))
