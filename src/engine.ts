import Papa from "papaparse";
import Decimal from "decimal.js";
import {
  FIELDS,
  type Field,
  type Mapping,
  type Dataset,
  type Conventions,
  type Decision,
  type Issue,
  type Summary,
  type Analysis,
  type Action,
  type RowView,
} from "./types";

// Bounds below cap each input at 24 digits and 24 decimal places. 120 significant
// digits cover mixed magnitudes/scales, products and a 50,000-record sum exactly.
Decimal.set({ precision: 120, rounding: Decimal.ROUND_HALF_UP });
export const LIMITS = { bytes: 10 * 1024 * 1024, rows: 50_000, columns: 100 };
export const ATTRIBUTION =
  "Chen, D. (2015). Online Retail [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5BW33. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). First 5,000 data records; dates serialized as ISO. Demonstration variant contains disclosed changes in fixture-manifest.json. No endorsement implied.";
const aliases: Record<Field, string[]> = {
  date: ["date", "invoicedate", "orderdate", "transactiondate"],
  quantity: ["quantity", "qty", "units"],
  price: ["unitprice", "price", "priceperunit"],
  country: ["country", "countryname"],
  invoice: ["invoiceno", "invoicenumber", "invoice", "orderid"],
};
const key = (s: string) => s.trim().toLowerCase().replace(/[ _-]/g, "");
export function inferMapping(headers: string[]): Mapping {
  return Object.fromEntries(
    FIELDS.map((f) => {
      const matches = headers
        .map((h, i) => (aliases[f].includes(key(h)) ? i : -1))
        .filter((i) => i >= 0);
      return [f, matches.length === 1 ? matches[0] : null];
    }),
  ) as Mapping;
}
export function validateMapping(mapping: Mapping, width: number) {
  for (const f of FIELDS) {
    const col = mapping[f];
    if (f !== "invoice" && col === null)
      throw new Error(
        `Map the ${f === "price" ? "unit price" : f} column before scanning.`,
      );
    if (col !== null && (!Number.isInteger(col) || col < 0 || col >= width))
      throw new Error("A mapped column is outside this file.");
  }
  const cols = Object.values(mapping).filter((c) => c !== null);
  if (new Set(cols).size !== cols.length)
    throw new Error("Each field needs a different source column.");
}
export function validateConventions(c: Conventions) {
  if (
    !c.confirmed ||
    !["dmy", "mdy", "ymd"].includes(c.dateOrder) ||
    !["dot", "comma"].includes(c.numbers) ||
    !/^[A-Z]{3}$/.test(c.currency)
  )
    throw new Error(
      "Confirm one currency and both date and number conventions before scanning.",
    );
}
export async function parseDataset(
  bytes: ArrayBuffer,
  name: string,
  attribution?: string,
): Promise<Dataset> {
  if (bytes.byteLength > LIMITS.bytes)
    throw new Error(
      "This file exceeds 10 MB. Export a smaller CSV and try again.",
    );
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(
      "This file is not valid UTF-8. Save it as CSV UTF-8 and try again.",
    );
  }
  if (text.includes("\0"))
    throw new Error(
      "This looks like a workbook or UTF-16 file. Save it as CSV UTF-8 first.",
    );
  const result = Papa.parse<string[]>(text, {
    header: false,
    dynamicTyping: false,
    delimiter: ",",
    skipEmptyLines: true,
  });
  if (result.errors.length)
    throw new Error(
      `Malformed CSV: ${result.errors[0].message}. Check the quotes and separators near source record ${Math.max(1, result.errors[0].row ?? 1)}.`,
    );
  const [headers, ...rows] = result.data;
  if (!headers?.length || headers.length < 4)
    throw new Error(
      "Use a comma-separated CSV with a header row and at least four columns.",
    );
  if (headers.length > LIMITS.columns)
    throw new Error(
      "This file exceeds 100 columns. Export fewer columns and try again.",
    );
  if (headers.some((h) => !h.trim()))
    throw new Error("Every column needs a non-empty header.");
  if (
    new Set(headers.map((h) => h.trim().toLowerCase())).size !== headers.length
  )
    throw new Error(
      "Duplicate headers found. Give every column a unique name and try again.",
    );
  if (!rows.length)
    throw new Error("This CSV has headers but no data records.");
  if (rows.length > LIMITS.rows)
    throw new Error(
      "This file exceeds 50,000 data records. Split it into smaller files.",
    );
  const bad = rows.findIndex((r) => r.length !== headers.length);
  if (bad !== -1)
    throw new Error(
      `Source record ${bad + 1} has ${rows[bad].length} values; the header has ${headers.length}. Fix this malformed record and try again.`,
    );
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  return {
    name,
    hash,
    bytes: bytes.byteLength,
    headers,
    rows,
    attribution,
    loadedAt: new Date().toISOString(),
  };
}
export function parseNumber(
  value: string,
  convention: Conventions["numbers"],
): string | null {
  if (!convention) return null;
  const v = value.trim();
  const regex =
    convention === "dot"
      ? /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
      : /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/;
  if (!regex.test(v)) return null;
  const canonical =
    convention === "dot"
      ? v.replace(/,/g, "")
      : v.replace(/\./g, "").replace(",", ".");
  if (
    canonical.replace(/\D/g, "").length > 24 ||
    (canonical.split(".")[1]?.length ?? 0) > 24
  )
    return null;
  return new Decimal(canonical).toFixed();
}
export function parseDate(
  value: string,
  convention: Conventions["dateOrder"],
): string | null {
  const v = value.trim();
  let y: number, m: number, d: number;
  const iso =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(v);
  const local =
    /^(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      v,
    );
  let parts = iso;
  if (iso) [y, m, d] = iso.slice(1, 4).map(Number);
  else {
    if (!local || !convention) return null;
    parts = local;
    const a = Number(local[1]),
      b = Number(local[2]),
      c = Number(local[3]);
    if (convention === "ymd") {
      if (local[1].length !== 4) return null;
      [y, m, d] = [a, b, c];
    } else {
      if (local[3].length !== 4) return null;
      [y, m, d] = convention === "dmy" ? [c, b, a] : [c, a, b];
    }
  }
  const h = Number(parts?.[4] ?? 0),
    min = Number(parts?.[5] ?? 0),
    sec = Number(parts?.[6] ?? 0);
  if (
    y < 1000 ||
    y > 9999 ||
    m < 1 ||
    m > 12 ||
    d < 1 ||
    d > 31 ||
    h > 23 ||
    min > 59 ||
    sec > 59
  )
    return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  )
    return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}${parts?.[4] !== undefined ? `T${pad(h)}:${pad(min)}:${pad(sec)}` : ""}`;
}
export function derive(dataset: Dataset, decisions: Decision[]): RowView[] {
  const edits = new Map<number, Map<number, string>>();
  const excluded = new Map<number, string>();
  for (const decision of decisions) {
    if (decision.kind === "edit")
      for (const e of decision.edits) {
        if (!edits.has(e.record)) edits.set(e.record, new Map());
        edits.get(e.record)!.set(e.column, e.after);
      }
    if (decision.kind === "exclude")
      for (const n of decision.records) excluded.set(n, decision.reason);
  }
  return dataset.rows.map((r, i) => {
    const values = [...r];
    for (const [col, val] of edits.get(i + 1) ?? []) values[col] = val;
    return {
      record: i + 1,
      values,
      original: r,
      excluded: excluded.has(i + 1),
      reason: excluded.get(i + 1),
    };
  });
}
function parsed(row: string[], m: Mapping, c: Conventions) {
  const date = parseDate(row[m.date!] ?? "", c.dateOrder),
    qty = parseNumber(row[m.quantity!] ?? "", c.numbers),
    price = parseNumber(row[m.price!] ?? "", c.numbers),
    country = row[m.country!] ?? "";
  return { date, qty, price, country };
}
export function aggregate(
  rows: RowView[],
  mapping: Mapping,
  conventions: Conventions,
): Summary {
  const countries = new Map<string, { records: number; total: Decimal }>();
  let total = new Decimal(0),
    returnValue = new Decimal(0),
    calculable = 0,
    returnCount = 0,
    excluded = 0;
  let startDate = "",
    endDate = "";
  for (const row of rows) {
    if (row.excluded) {
      excluded++;
      continue;
    }
    const p = parsed(row.values, mapping, conventions);
    if (
      p.date === null ||
      p.qty === null ||
      p.price === null ||
      !p.country.trim()
    )
      continue;
    const value = new Decimal(p.qty).times(p.price);
    total = total.plus(value);
    calculable++;
    if (new Decimal(p.qty).isNegative()) {
      returnCount++;
      returnValue = returnValue.plus(value);
    }
    const g = countries.get(p.country) ?? { records: 0, total: new Decimal(0) };
    g.records++;
    g.total = g.total.plus(value);
    countries.set(p.country, g);
    const date = p.date.slice(0, 10);
    if (!startDate || date < startDate) startDate = date;
    if (!endDate || date > endDate) endDate = date;
  }
  return {
    included: rows.length - excluded,
    excluded,
    unresolved: 0,
    calculable,
    returnCount,
    returnValue: returnValue.toFixed(),
    total: total.toFixed(),
    countries: Array.from(countries, ([country, v]) => ({
      country,
      records: v.records,
      total: v.total.toFixed(),
    })).sort(
      (a, b) =>
        new Decimal(b.total).comparedTo(a.total) ||
        a.country.localeCompare(b.country),
    ),
    startDate,
    endDate,
  };
}
export function analyse(
  dataset: Dataset,
  mapping: Mapping,
  c: Conventions,
  decisions: Decision[],
): Analysis {
  const start = performance.now();
  validateMapping(mapping, dataset.headers.length);
  validateConventions(c);
  const rows = derive(dataset, decisions),
    issues: Issue[] = [];
  const acknowledged = new Set(
    decisions.flatMap((d) => (d.kind === "acknowledge" ? d.issues : [])),
  );
  const groups = new Map<string, number[]>(),
    countryGroups = new Map<string, Set<string>>();
  for (const row of rows)
    if (!row.excluded) {
      const k = JSON.stringify(row.values);
      const g = groups.get(k) ?? [];
      g.push(row.record);
      groups.set(k, g);
      const country = row.values[mapping.country!];
      const variants =
        countryGroups.get(country.trim().toLowerCase()) ?? new Set();
      variants.add(country);
      countryGroups.set(country.trim().toLowerCase(), variants);
    }
  const caseVariants = new Map<string, string[]>();
  for (const [country, variants] of countryGroups)
    caseVariants.set(country, [...new Set([...variants].map((v) => v.trim()))]);
  for (const row of rows) {
    if (row.excluded) continue;
    const p = parsed(row.values, mapping, c);
    const add = (
      kind: Issue["kind"],
      severity: Issue["severity"],
      message: string,
      field?: Field,
      proposed?: string,
      related?: number[],
    ) => {
      const before = field ? row.values[mapping[field]!] : "Exact row match";
      // The full row makes an acknowledgement specific to the reviewed evidence.
      const id = JSON.stringify([
        kind,
        row.record,
        field,
        row.values,
        related,
        message,
      ]);
      issues.push({
        id,
        record: row.record,
        kind,
        severity,
        message,
        field,
        column: field ? mapping[field]! : undefined,
        before,
        proposed,
        related,
        reviewed: acknowledged.has(id),
      });
    };
    for (const f of FIELDS) {
      const col = mapping[f];
      if (col === null) continue;
      const raw = row.values[col];
      if (!raw.trim()) {
        if (f !== "invoice")
          add(
            "missing",
            "blocking",
            `A ${f === "price" ? "unit price" : f} is required for this calculation. Enter a verified value or exclude this record.`,
            f,
          );
        continue;
      }
      const canonical =
        f === "date"
          ? p.date
          : f === "quantity"
            ? p.qty
            : f === "price"
              ? p.price
              : raw.trim();
      if (canonical === null)
        add(
          "invalid",
          "blocking",
          `This ${f === "price" ? "price" : f} cannot be parsed using your conventions. Verify the source value or exclude the record.`,
          f,
        );
      else {
        const numeric = f === "price" || f === "quantity";
        const simpleNumber =
          c.numbers === "comma" ? /^-?\d+(?:,\d+)?$/ : /^-?\d+(?:\.\d+)?$/;
        // Existing ungrouped decimals (including monetary trailing zeros) are
        // already usable. Do not demand cosmetic changes for readiness.
        const formatted =
          numeric && simpleNumber.test(raw)
            ? raw
            : numeric && c.numbers === "comma"
              ? canonical.replace(".", ",")
              : canonical;
        if (raw !== formatted)
          add(
            "format",
            "blocking",
            f === "country"
              ? "Surrounding whitespace can split country groups. Review the exact correction."
              : "This value can be normalised using your confirmed conventions.",
            f,
            formatted,
          );
      }
    }
    if (p.price !== null && new Decimal(p.price).isNegative())
      add(
        "negative-price",
        "warning",
        "A negative price reverses the sign of the sale. Confirm this is intentional, edit it, or exclude the record.",
        "price",
      );
    if (
      mapping.invoice !== null &&
      /^c/i.test(row.values[mapping.invoice].trim()) &&
      p.qty !== null &&
      !new Decimal(p.qty).isNegative()
    )
      add(
        "cancellation",
        "warning",
        "This invoice starts with C, but quantity is not negative. Check the cancellation sign; TableReady will not change it for you.",
        "quantity",
      );
    const dupes = groups.get(JSON.stringify(row.values))!;
    if (dupes.length > 1)
      add(
        "duplicate",
        "warning",
        `${dupes.length} records share these exact values. Other source records include ${dupes
          .slice(0, 9)
          .filter((n) => n !== row.record)
          .slice(0, 8)
          .join(
            ", ",
          )}${dupes.length > 9 ? "…" : ""}. Repeated lines may be legitimate.`,
        undefined,
        undefined,
        dupes.slice(0, 8),
      );
    const variants = caseVariants.get(p.country.trim().toLowerCase());
    if (variants && variants.length > 1)
      add(
        "country-variant",
        "warning",
        `${variants.length} country labels differ in letter case: ${variants
          .slice(0, 4)
          .map((s) => `“${s}”`)
          .join(
            ", ",
          )}${variants.length > 4 ? "…" : ""}. Edit verified labels or accept separate groups.`,
        "country",
      );
  }
  const blocking = issues.filter((i) => i.severity === "blocking"),
    warnings = issues.filter((i) => i.severity === "warning" && !i.reviewed);
  const unresolved = new Set([...blocking, ...warnings].map((i) => i.record))
    .size;
  const summary = aggregate(rows, mapping, c);
  summary.unresolved = unresolved;
  const original = aggregate(derive(dataset, []), mapping, c);
  return {
    issues,
    summary,
    original,
    blockingRecords: new Set(blocking.map((i) => i.record)).size,
    warningRecords: new Set(warnings.map((i) => i.record)).size,
    ready: unresolved === 0 && summary.included > 0,
    scanMs: performance.now() - start,
  };
}
export function makeDecision(
  dataset: Dataset,
  mapping: Mapping,
  conventions: Conventions,
  decisions: Decision[],
  action: Action,
): Decision {
  const analysis = analyse(dataset, mapping, conventions, decisions),
    rows = derive(dataset, decisions);
  const base = { id: crypto.randomUUID(), at: new Date().toISOString() };
  const requested = new Set("issueIds" in action ? action.issueIds : []);
  const checkRecord = (n: number) => {
    if (
      !Number.isInteger(n) ||
      n < 1 ||
      n > rows.length ||
      rows[n - 1].excluded
    )
      throw new Error("Select an included source record.");
  };
  if (action.kind === "normalise") {
    const selected = analysis.issues.filter(
      (i) => requested.has(i.id) && i.proposed !== undefined,
    );
    if (!selected.length) throw new Error("No proposed corrections selected.");
    return {
      ...base,
      kind: "edit",
      label: `Normalised ${selected.length} value${selected.length === 1 ? "" : "s"}`,
      reason: "Approved formatting corrections using confirmed conventions",
      edits: selected.map((i) => ({
        record: i.record,
        column: i.column!,
        before: i.before,
        after: i.proposed!,
      })),
    };
  }
  if (action.kind === "manual") {
    if (!action.reason.trim() || !action.edits.length)
      throw new Error("Enter a verified value and a reason for the edit.");
    const edits = action.edits.map((e) => {
      checkRecord(e.record);
      if (!Object.values(mapping).includes(e.column))
        throw new Error("Only mapped values can be edited.");
      return { ...e, before: rows[e.record - 1].values[e.column] };
    });
    return {
      ...base,
      kind: "edit",
      label: `Edited ${edits.length} value${edits.length === 1 ? "" : "s"}`,
      reason: action.reason.trim(),
      edits,
    };
  }
  if (action.kind === "exclude") {
    if (!action.records.length || !action.reason.trim())
      throw new Error("Select records and give an exclusion reason.");
    action.records.forEach(checkRecord);
    return {
      ...base,
      kind: "exclude",
      label: `Excluded ${action.records.length} record${action.records.length === 1 ? "" : "s"}`,
      records: [...new Set(action.records)],
      reason: action.reason.trim(),
    };
  }
  const selected = analysis.issues.filter(
    (i) => requested.has(i.id) && i.severity === "warning" && !i.reviewed,
  );
  if (!selected.length || !action.reason.trim())
    throw new Error("Only warnings can be acknowledged. Add a review reason.");
  return {
    ...base,
    kind: "acknowledge",
    label: `Reviewed ${selected.length} warning${selected.length === 1 ? "" : "s"}`,
    issues: selected.map((i) => i.id),
    reason: action.reason.trim(),
  };
}
