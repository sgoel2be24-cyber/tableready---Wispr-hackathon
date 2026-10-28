import Papa from "papaparse";
import { strToU8, zipSync } from "fflate";
import { analyse, derive } from "./engine";
import {
  LABELS,
  type Dataset,
  type Mapping,
  type Conventions,
  type Decision,
} from "./types";

export function buildBundle(
  dataset: Dataset,
  mapping: Mapping,
  conventions: Conventions,
  decisions: Decision[],
  notes: string,
): Uint8Array {
  const analysis = analyse(dataset, mapping, conventions, decisions);
  if (!analysis.ready)
    throw new Error(
      "Resolve blocking values and review warnings before exporting. At least one record must remain included.",
    );
  const rows = derive(dataset, decisions),
    included = rows.filter((r) => !r.excluded),
    excluded = rows.filter((r) => r.excluded);
  const csv = (data: unknown[][]) =>
    strToU8(Papa.unparse(data, { newline: "\r\n" }));
  const changes: unknown[][] = [
    [
      "decision_id",
      "approved_at",
      "action",
      "source_record",
      "column",
      "before",
      "after",
      "reason",
    ],
  ];
  for (const d of decisions) {
    if (d.kind === "edit")
      for (const e of d.edits)
        changes.push([
          d.id,
          d.at,
          "edit",
          e.record,
          dataset.headers[e.column],
          e.before,
          e.after,
          d.reason,
        ]);
    if (d.kind === "exclude")
      for (const n of d.records)
        changes.push([
          d.id,
          d.at,
          "exclude",
          n,
          "",
          "included",
          "excluded",
          d.reason,
        ]);
    if (d.kind === "acknowledge")
      for (const issue of d.issues) {
        const [kind, record, field] = JSON.parse(issue);
        changes.push([
          d.id,
          d.at,
          `acknowledge:${kind}`,
          record,
          field ? LABELS[field as keyof typeof LABELS] : "",
          issue,
          "reviewed",
          d.reason,
        ]);
      }
  }
  const report = {
    product: "TableReady",
    version: 1,
    generatedAt: new Date().toISOString(),
    observedReadinessCheckMs: analysis.scanMs,
    status: excluded.length ? "Ready with exclusions" : "Ready",
    scope:
      "Net sales by country over the dates represented in this file. Readiness applies only to the checks below.",
    calculation:
      "Sum of quantity × unit price, including signed returns. Decimal arithmetic with precision 120, no intermediate rounding; display rounds half-up to 2 decimals.",
    source: {
      name: dataset.name,
      sha256: dataset.hash,
      bytes: dataset.bytes,
      records: rows.length,
      columns: dataset.headers,
      attribution: dataset.attribution ?? null,
    },
    conventions,
    mappings: Object.fromEntries(
      Object.entries(mapping).map(([f, col]) => [
        f,
        col === null ? null : dataset.headers[col],
      ]),
    ),
    checks: [
      "Required date, quantity, unit price and country",
      "Strict dates and numbers under confirmed conventions",
      "Surrounding whitespace and canonical formatting in mapped fields",
      "Exact duplicate candidates",
      "Negative prices",
      "C-prefixed invoices with nonnegative quantity",
      "Country labels differing only in letter case",
    ],
    summary: analysis.summary,
    originalCalculableSubtotal: {
      ...analysis.original,
      label: `Partial or complete calculable subtotal: ${analysis.original.calculable} of ${rows.length} source records. Not a verified baseline.`,
    },
    unresolvedIssues: analysis.issues.filter(
      (i) => i.severity === "blocking" || !i.reviewed,
    ),
    reviewedWarnings: analysis.issues.filter((i) => i.reviewed),
    approvedDecisions: decisions,
    notes,
    limitations: [
      mapping.invoice === null ? 'No invoice column was mapped, so cancellation prefixes could not be checked.' : 'Cancellation checks use only the mapped invoice column and the documented C prefix rule.',
      "Source facts and the declared single currency have not been independently verified.",
      "Readiness is for this defined sales-export calculation, not accounting revenue recognition.",
      "Returns remain signed. Exact duplicate candidates may be genuine repeat lines; only explicit decisions exclude them.",
      "Country groups use exact reviewed labels. No fuzzy matching or geographic verification.",
      "Optional identifiers are not required; CSV identifiers remain strings, but spreadsheet software may infer types when opened.",
      "No currency conversion, timezone conversion, joins, or missing-value inference.",
      "Blank physical lines are ignored; source-record numbers count parsed data records, not physical lines.",
      "CSV fields are preserved verbatim, including formula-like text. Import CSV as text in spreadsheet software.",
    ],
    exportReopen: {
      encoding: "UTF-8",
      delimiter: ",",
      dateOrder: conventions.dateOrder,
      numbers: conventions.numbers,
      currency: conventions.currency,
      requiredMapping: Object.fromEntries(
        Object.entries(mapping).map(([f, col]) => [
          f,
          col === null ? null : dataset.headers[col],
        ]),
      ),
      sourceReferences:
        "record-map.csv relates reviewed CSV data records to immutable source-record numbers.",
    },
  };
  const prefix = (name: string) => {
    let s = name;
    while (dataset.headers.includes(s)) s = "_" + s;
    return s;
  };
  return zipSync(
    {
      "reviewed.csv": csv([dataset.headers, ...included.map((r) => r.values)]),
      "excluded-records.csv": csv([
        [
          prefix("__source_record"),
          prefix("__exclusion_reason"),
          ...dataset.headers,
        ],
        ...excluded.map((r) => [r.record, r.reason, ...r.values]),
      ]),
      "country-sales.csv": csv([
        ["country", "included_records", "net_sales_exact", "currency"],
        ...analysis.summary.countries.map((c) => [
          c.country,
          c.records,
          c.total,
          conventions.currency,
        ]),
      ]),
      "change-log.csv": csv(changes),
      "record-map.csv": csv([
        ["reviewed_data_record", "source_record"],
        ...included.map((r, i) => [i + 1, r.record]),
      ]),
      "readiness-report.json": strToU8(JSON.stringify(report, null, 2)),
      "README.txt": strToU8(
        "TableReady evidence bundle\n\nRead readiness-report.json for conventions, source hash, limitations and attribution. Source records are 1-based parsed data records, excluding the header. Reopen reviewed.csv using those conventions and string identifiers. Reviewed CSV preserves source column order and unmapped text. Excluded rows appear only in excluded-records.csv. Original input was never mutated. No excluded row contributes to the summary. Country totals are unrounded decimal values.\n",
      ),
    },
    { level: 6 },
  );
}
