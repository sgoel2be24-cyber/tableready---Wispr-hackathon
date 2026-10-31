"""Independent reference calculation and downloaded-bundle reconciliation.

Python standard library only. Never changes the source CSV. This is numerical
validation on historical public data, not a human usability observation.
"""

import argparse
import csv
import hashlib
import io
import json
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP, getcontext
from pathlib import Path

getcontext().prec = 120
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--bundle", type=Path)
parser.add_argument("--output-dir", type=Path, default=Path("validation/evidence"))
args = parser.parse_args()
args.output_dir.mkdir(parents=True, exist_ok=True)
source = Path("public/fixtures/online-retail-reference.csv")
raw = source.read_bytes()
reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
headers = reader.fieldnames
rows = list(reader)
manifest = json.loads(Path("public/fixtures/fixture-manifest.json").read_text())
source_hash = hashlib.sha256(raw).hexdigest()
assert source_hash == manifest["reference_sha256"], "Reference bytes changed"


def aggregate(records):
    total = Decimal(0)
    returns = Decimal(0)
    return_count = 0
    countries = defaultdict(lambda: {"records": 0, "total": Decimal(0)})
    for row in records:
        quantity, price = Decimal(row["Quantity"]), Decimal(row["UnitPrice"])
        value = quantity * price
        total += value
        countries[row["Country"]]["records"] += 1
        countries[row["Country"]]["total"] += value
        if quantity < 0:
            return_count += 1
            returns += value
    return total, returns, return_count, countries


def displayed(value):
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


total, returns, return_count, countries = aggregate(rows)
counts = Counter(tuple(row[h] for h in headers) for row in rows)
dates = [datetime.fromisoformat(row["InvoiceDate"]) for row in rows]
baseline = {
    "generatedAt": datetime.now(timezone.utc).isoformat(),
    "method": "Python standard-library csv and Decimal, precision 120; no TableReady engine imports",
    "input": str(source),
    "sha256": source_hash,
    "source": manifest["source"],
    "citation": manifest["citation"],
    "license": manifest["license"],
    "selection": manifest["selection"],
    "grain": "Source transaction line; invoice number alone is not a line key",
    "policy": "Retain all source rows and values for numerical reconciliation. Duplicate legitimacy is unverified.",
    "currency": "GBP; sterling per UCI variable definition, declared explicitly in the app",
    "records": len(rows),
    "columns": headers,
    "period": {"start": min(dates).date().isoformat(), "end": max(dates).date().isoformat()},
    "missingRequiredByColumn": {
        field: sum(not row[field].strip() for row in rows)
        for field in ["InvoiceDate", "Quantity", "UnitPrice", "Country"]
    },
    "missingCustomerIds": sum(not row["CustomerID"].strip() for row in rows),
    "zeroPrices": sum(Decimal(row["UnitPrice"]) == 0 for row in rows),
    "duplicateGroups": sum(count > 1 for count in counts.values()),
    "duplicateCandidateRecords": sum(count for count in counts.values() if count > 1),
    "excessRepeatedRows": sum(count - 1 for count in counts.values()),
    "returnCount": return_count,
    "returnValue": str(returns),
    "returnValueDisplayed": displayed(returns),
    "total": str(total),
    "totalDisplayed": displayed(total),
    "countries": {
        country: {"records": data["records"], "total": str(data["total"])}
        for country, data in sorted(countries.items())
    },
    "humanTaskTimeMeasured": False,
}
assert Decimal(manifest["reference_expected"]["total"]) == total
assert len(rows) == 5000 and return_count == 72
(args.output_dir / "reference-baseline.json").write_text(json.dumps(baseline, indent=2) + "\n")

if args.bundle:
    with zipfile.ZipFile(args.bundle) as archive:
        def read_csv(name):
            parsed = csv.DictReader(io.StringIO(archive.read(name).decode("utf-8-sig"), newline=""))
            return parsed.fieldnames, list(parsed)

        report = json.loads(archive.read("readiness-report.json"))
        exported_headers, reviewed = read_csv("reviewed.csv")
        _, excluded = read_csv("excluded-records.csv")
        _, country_sales = read_csv("country-sales.csv")
        _, change_log = read_csv("change-log.csv")
        _, source_map = read_csv("record-map.csv")
        assert exported_headers == headers and reviewed == rows, "Export changed original values or order"
        assert not excluded and report["summary"]["excluded"] == 0
        assert report["source"]["sha256"] == source_hash
        assert report["summary"]["included"] == report["summary"]["calculable"] == 5000
        assert report["summary"]["unresolved"] == 0
        assert Decimal(report["summary"]["total"]) == total
        assert Decimal(report["summary"]["returnValue"]) == returns
        assert report["summary"]["returnCount"] == return_count
        assert report["status"] == "Ready"
        assert len(report["reviewedWarnings"]) == baseline["duplicateCandidateRecords"]
        assert all(w["kind"] == "duplicate" for w in report["reviewedWarnings"])
        assert len(change_log) == baseline["duplicateCandidateRecords"]
        assert all(change["action"] == "acknowledge:duplicate" for change in change_log)
        assert len(report["approvedDecisions"]) == 1
        assert report["approvedDecisions"][0]["kind"] == "acknowledge"
        assert len(source_map) == len(rows)
        assert all(int(row["source_record"]) == int(row["reviewed_data_record"]) == i
                   for i, row in enumerate(source_map, 1))
        assert len(country_sales) == len(countries) == len(report["summary"]["countries"])
        for country in country_sales:
            expected = countries[country["country"]]
            assert Decimal(country["net_sales_exact"]) == expected["total"]
            assert int(country["included_records"]) == expected["records"]
            assert country["currency"] == "GBP"
        for country in report["summary"]["countries"]:
            assert Decimal(country["total"]) == countries[country["country"]]["total"]
        assert manifest["source"] in report["notes"], "Carry source attribution in report notes"
        receipt = {
            "verifiedAt": datetime.now(timezone.utc).isoformat(),
            "method": baseline["method"],
            "sourceSha256": source_hash,
            "bundleSha256": hashlib.sha256(args.bundle.read_bytes()).hexdigest(),
            "allSourceValuesAndColumnOrderPreserved": True,
            "sourceRecordMappingPreserved": True,
            "included": len(reviewed),
            "excluded": len(excluded),
            "returnCount": return_count,
            "total": str(total),
            "totalDisplayed": displayed(total),
            "countryTotalsReconciled": len(countries),
            "warningAcknowledgements": len(change_log),
            "businessLegitimacyOfRepeatedLinesVerified": False,
            "automaticSourceAttribution": report["source"]["attribution"],
            "sourceCitationInExportNotes": True,
            "numericalReconciliation": "pass",
            "humanUsabilityValidation": "not performed",
        }
        (args.output_dir / "reference-reconciliation.json").write_text(json.dumps(receipt, indent=2) + "\n")

print(json.dumps({"records": len(rows), "netSales": displayed(total),
                  "duplicateCandidateRecords": baseline["duplicateCandidateRecords"],
                  "returns": return_count, "bundleReconciled": bool(args.bundle)}))
