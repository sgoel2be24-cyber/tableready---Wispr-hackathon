import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import Decimal from "decimal.js";
import Papa from "papaparse";
import { unzipSync, strFromU8 } from "fflate";
import {
  aggregate,
  analyse,
  derive,
  inferMapping,
  LIMITS,
  parseDataset,
  parseDate,
  parseNumber,
} from "../src/engine";
import { Session } from "../src/session";
import type { Conventions, Dataset, Mapping } from "../src/types";

const c: Conventions = {
  currency: "GBP",
  dateOrder: "dmy",
  numbers: "dot",
  confirmed: true,
};
const m: Mapping = { date: 0, quantity: 1, price: 2, country: 3, invoice: 4 };
const headers = [
  "Date",
  "Quantity",
  "UnitPrice",
  "Country",
  "InvoiceNo",
  "CustomerID",
];
const bytes = (s: string) => new TextEncoder().encode(s).buffer;
const fixture = (rows: string[][]): Dataset => ({
  name: "test.csv",
  hash: "abc",
  bytes: 1,
  headers,
  rows,
  loadedAt: "2026-10-28T00:00:00Z",
});
const row = (quantity = "2", price = "0.10", country = "France") => [
  "2010-12-01",
  quantity,
  price,
  country,
  "000001",
  "",
];
const load = async (rows: string[][]) => {
  const s = new Session();
  await s.load(bytes(Papa.unparse([headers, ...rows])), "test.csv");
  s.configure(m, c);
  return s;
};
const meaningful = (a: ReturnType<Session["snapshot"]>) => ({
  rows: derive(aDataset!, a.decisions),
  issues: a.analysis.issues,
  summary: a.analysis.summary,
});
let aDataset: Dataset | null = null;

describe("strict parsing and intake", () => {
  it("requires conventions for ambiguous dates; validates calendar and time", () => {
    expect(parseDate("01/12/2010", "")).toBeNull();
    expect(parseDate("01/12/2010", "dmy")).toBe("2010-12-01");
    expect(parseDate("01/12/2010", "mdy")).toBe("2010-01-12");
    expect(parseDate("31/02/2010", "dmy")).toBeNull();
    expect(parseDate("2012-02-29T23:59:59", "")).toBe("2012-02-29T23:59:59");
    expect(parseDate("2010-12-01T24:00", "dmy")).toBeNull();
    expect(parseDate("1/12/10", "dmy")).toBeNull();
  });
  it("parses confirmed locale and rejects malformed, exponential and nondecimal numbers", () => {
    expect(parseNumber("1,234.56", "")).toBeNull();
    expect(parseNumber("1,234.56", "dot")).toBe("1234.56");
    expect(parseNumber("1.234,56", "comma")).toBe("1234.56");
    for (const value of [
      "12,34.56",
      "NaN",
      "Infinity",
      "0x10",
      "1e3",
      "£2.00",
      "1 234",
      ".5",
    ])
      expect(parseNumber(value, "dot")).toBeNull();
  });
  it("detects ambiguous mapping aliases without picking a winner", () => {
    expect(
      inferMapping(["Date", "InvoiceDate", "Quantity", "UnitPrice", "Country"])
        .date,
    ).toBeNull();
    expect(inferMapping(headers)).toEqual(m);
  });
  it("rejects duplicate/empty headers, malformed CSV, no rows and UTF-16/invalid UTF-8", async () => {
    for (const [text, message] of [
      ["Date,Quantity,Country,Country\n1,2,3,4", /Duplicate headers/],
      ["Date,Quantity,,Country\n1,2,3,4", /non-empty header/],
      ["Date,Quantity,UnitPrice,Country\n1,2,3", /has 3 values/],
      ['Date,Quantity,UnitPrice,Country\n"1,2,3,4', /Malformed CSV/],
      ["Date,Quantity,UnitPrice,Country", /no data/],
      ["D\0a\0t\0e\0", /UTF-16/],
    ] as const)
      await expect(parseDataset(bytes(text), "bad.csv")).rejects.toThrow(
        message,
      );
    await expect(
      parseDataset(new Uint8Array([255, 254, 192]).buffer, "bad.csv"),
    ).rejects.toThrow(/UTF-8/);
  });
  it("enforces byte, row and column limits", async () => {
    await expect(
      parseDataset(new ArrayBuffer(LIMITS.bytes + 1), "big.csv"),
    ).rejects.toThrow(/10 MB/);
    await expect(
      parseDataset(
        bytes(
          "Date,Quantity,UnitPrice,Country\n" +
            "2010-12-01,1,2,France\n".repeat(50001),
        ),
        "long.csv",
      ),
    ).rejects.toThrow(/50,000/);
    await expect(
      parseDataset(
        bytes(
          Array.from({ length: 101 }, (_, i) => `h${i}`).join(",") +
            "\n" +
            Array(101).fill("1").join(","),
        ),
        "wide.csv",
      ),
    ).rejects.toThrow(/100 columns/);
  });
  it("handles UTF-8 BOM, quoted multiline values and stable parsed source-record numbers", async () => {
    const data = await parseDataset(
      bytes(
        "\ufeff" +
          Papa.unparse([
            headers,
            [...row(), "unused"].slice(0, 6),
            [...row(), "unused"].slice(0, 6),
          ]).replace("000001", '"000001\nline"'),
      ),
      "valid.csv",
    );
    expect(data.rows[0][4]).toBe("000001\nline");
    expect(derive(data, [])[1].record).toBe(2);
    expect(data.hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("review contract", () => {
  it("retains tiny contributions alongside maximum supported magnitudes", () => {
    const huge = "999999999999999999999999",
      tiny = "0.0000000000000000000001";
    const result = aggregate(
      derive(fixture([row(huge, huge), row(tiny, tiny)]), []),
      m,
      c,
    );
    const integer = (BigInt(huge) * BigInt(huge)).toString();
    expect(result.total).toBe(integer + "." + "0".repeat(43) + "1");
  });
  it("handles 50,000 exact duplicate candidates with bounded evidence", () => {
    const data = fixture(Array.from({ length: 50000 }, () => row()));
    const result = analyse(data, m, c, []);
    expect(result.issues).toHaveLength(50000);
    expect(result.summary.total).toBe("10000");
    expect(
      result.issues.every(
        (i) => i.related!.length <= 8 && i.message.length < 300,
      ),
    ).toBe(true);
  });
  it("requires a confirmed currency, unique mappings and explicit conventions", async () => {
    const s = await load([row()]);
    expect(() => s.configure(m, { ...c, confirmed: false })).toThrow(/Confirm/);
    expect(() => s.configure({ ...m, country: null }, c)).toThrow(/country/);
    expect(() => s.configure({ ...m, country: 2 }, c)).toThrow(/different/);
  });
  it("keeps signed returns and missing optional identifiers; computes decimals before rounding", async () => {
    const s = await load([
      row("3", "0.10"),
      row("-1", "0.10"),
      row("1", "0.005"),
    ]);
    const result = s.snapshot();
    expect(result.analysis.ready).toBe(true);
    expect(result.analysis.summary.total).toBe("0.205");
    expect(new Decimal(result.analysis.summary.total).toFixed(2)).toBe("0.21");
    expect(result.analysis.summary.returnCount).toBe(1);
    expect(result.analysis.summary.returnValue).toBe("-0.1");
    expect(s.dataset!.rows[0][4]).toBe("000001");
    expect(s.dataset!.rows[0][5]).toBe("");
  });
  it("does not invent missing critical values or export unresolved issues", async () => {
    const s = await load([row("1", ""), row()]);
    expect(s.snapshot().analysis.blockingRecords).toBe(1);
    expect(s.snapshot().analysis.summary.calculable).toBe(1);
    expect(() => s.export("")).toThrow(/Resolve/);
    expect(() =>
      s.act({
        kind: "acknowledge",
        issueIds: s.snapshot().analysis.issues.map((i) => i.id),
        reason: "ignore",
      }),
    ).toThrow(/Only warnings/);
    const result = s.act({
      kind: "exclude",
      records: [1],
      reason: "Missing source price; cannot verify",
    });
    expect(result.analysis.ready).toBe(true);
    expect(result.analysis.summary.total).toBe("0.2");
  });
  it("retains duplicate candidates until individually excluded or acknowledged", async () => {
    const s = await load([row(), row()]);
    expect(s.snapshot().analysis.summary.included).toBe(2);
    expect(
      s.snapshot().analysis.issues.filter((i) => i.kind === "duplicate"),
    ).toHaveLength(2);
    const ids = s.snapshot().analysis.issues.map((i) => i.id);
    expect(
      s.act({
        kind: "acknowledge",
        issueIds: ids,
        reason: "Two verified order lines",
      }).analysis.summary.total,
    ).toBe("0.4");
    expect(s.snapshot().analysis.ready).toBe(true);
    s.undo();
    const ex = s.act({
      kind: "exclude",
      records: [2],
      reason: "Verified redundant copy",
    });
    expect(ex.analysis.summary.total).toBe("0.2");
    expect(ex.analysis.issues).toHaveLength(0);
  });
  it("flags negative prices, nonnegative cancellations and case variants without silently changing them", async () => {
    const a = analyse(
      fixture([
        row("2", "-1"),
        [...row("1", "1", "france").slice(0, 4), "C001", ""],
      ]),
      m,
      c,
      [],
    );
    expect(a.issues.map((i) => i.kind)).toEqual(
      expect.arrayContaining([
        "negative-price",
        "cancellation",
        "country-variant",
      ]),
    );
    expect(a.summary.countries).toHaveLength(2);
    expect(a.ready).toBe(false);
  });
  it("normalises approved values only and undo restores records, issues and totals", async () => {
    const s = await load([row(" 2 ", " 0.100 ", " France ")]);
    aDataset = s.dataset;
    const original = structuredClone(s.dataset),
      before = meaningful(s.snapshot());
    const format = s
      .snapshot()
      .analysis.issues.filter((i) => i.kind === "format");
    s.act({ kind: "normalise", issueIds: format.map((i) => i.id) });
    expect(derive(s.dataset!, s.decisions)[0].values.slice(1, 4)).toEqual([
      "2",
      "0.1",
      "France",
    ]);
    expect(s.dataset).toEqual(original);
    expect(meaningful(s.undo())).toEqual(before);
  });
  it("supports verified manual edits and rechecks; nonmapped columns remain immutable", async () => {
    const s = await load([row("1", "")]);
    const result = s.act({
      kind: "manual",
      edits: [{ record: 1, column: 2, after: "0.25" }],
      reason: "Checked invoice",
    });
    expect(result.analysis.ready).toBe(true);
    expect(result.analysis.summary.total).toBe("0.25");
    expect(() =>
      s.act({
        kind: "manual",
        edits: [{ record: 1, column: 5, after: "12" }],
        reason: "not allowed",
      }),
    ).toThrow(/Only mapped/);
  });
  it("normalises decimal-comma values without changing their interpretation on the next scan or export", async () => {
    const s = await load([row(" 2 ", " 1.234,560 ")]);
    s.configure(m, { ...c, numbers: "comma" });
    const result = s.act({
      kind: "normalise",
      issueIds: s.snapshot().analysis.issues.map((i) => i.id),
    });
    expect(result.analysis.ready).toBe(true);
    expect(result.analysis.summary.total).toBe("2469.12");
    const data = unzipSync(s.export(""));
    const reopened = await parseDataset(
      new TextEncoder().encode(strFromU8(data["reviewed.csv"])).buffer,
      "reviewed.csv",
    );
    expect(
      aggregate(derive(reopened, []), m, { ...c, numbers: "comma" }).total,
    ).toBe("2469.12");
  });
  it("invalidates acknowledgement when the reviewed evidence changes", async () => {
    const s = await load([row("2", "-1")]);
    const issue = s.snapshot().analysis.issues[0];
    s.act({
      kind: "acknowledge",
      issueIds: [issue.id],
      reason: "Intentional negative price",
    });
    expect(s.snapshot().analysis.ready).toBe(true);
    const result = s.act({
      kind: "manual",
      edits: [{ record: 1, column: 1, after: "3" }],
      reason: "Verified quantity update",
    });
    expect(result.analysis.ready).toBe(false);
    expect(result.analysis.warningRecords).toBe(1);
  });
  it("requires at least one included record", async () => {
    const s = await load([row()]);
    expect(
      s.act({ kind: "exclude", records: [1], reason: "No reliable data" })
        .analysis.ready,
    ).toBe(false);
  });
});

describe("attributed UCI evidence", () => {
  const manifest = JSON.parse(
    readFileSync("public/fixtures/fixture-manifest.json", "utf8"),
  );
  const read = (name: string) => {
    const file = readFileSync(`public/fixtures/${name}`);
    return file.buffer.slice(
      file.byteOffset,
      file.byteOffset + file.byteLength,
    ) as ArrayBuffer;
  };
  it("matches independently computed Python Decimal reference, including every country and return", async () => {
    const dataset = await parseDataset(
      read("online-retail-reference.csv"),
      "reference.csv",
    );
    const result = aggregate(
      derive(dataset, []),
      inferMapping(dataset.headers),
      c,
    );
    expect(
      new Decimal(result.total).eq(manifest.reference_expected.total),
    ).toBe(true);
    expect(result.returnCount).toBe(72);
    expect(
      new Decimal(result.returnValue).eq(
        manifest.reference_expected.return_value,
      ),
    ).toBe(true);
    for (const country of result.countries) {
      expect(
        new Decimal(country.total).eq(
          manifest.reference_expected.countries[country.country].total,
        ),
      ).toBe(true);
      expect(country.records).toBe(
        manifest.reference_expected.countries[country.country].records,
      );
    }
    expect(dataset.hash).toBe(manifest.reference_sha256);
  });
  it("detects every disclosed defect, resolves the demo and produces a reproducible evidence bundle", async () => {
    const s = new Session();
    await s.load(read("online-retail-demo.csv"), "demo.csv", "UCI · CC BY 4.0");
    s.configure(s.mapping, c);
    const raw = structuredClone(s.dataset);
    const initial = s.snapshot();
    for (const change of manifest.introduced_changes)
      expect(
        initial.analysis.issues.some((i) => i.record === change.source_record),
      ).toBe(true);
    s.act({
      kind: "normalise",
      issueIds: initial.analysis.issues
        .filter((i) => i.proposed !== undefined)
        .map((i) => i.id),
    });
    s.act({
      kind: "exclude",
      records: manifest.demo_walkthrough.expected_exclusions,
      reason:
        "Disclosed demo: unavailable critical values or introduced copies",
    });
    const warnings = s
      .snapshot()
      .analysis.issues.filter((i) => i.severity === "warning" && !i.reviewed);
    s.act({
      kind: "acknowledge",
      issueIds: warnings.map((i) => i.id),
      reason: "Preserve original repeated lines in this demonstration",
    });
    const result = s.snapshot();
    expect(result.analysis.ready).toBe(true);
    expect(s.dataset).toEqual(raw);
    expect(
      new Decimal(result.analysis.summary.total).eq(
        manifest.demo_walkthrough.expected.total,
      ),
    ).toBe(true);
    expect(result.analysis.summary.returnCount).toBe(
      manifest.demo_walkthrough.expected.return_count,
    );
    const zip = unzipSync(
      s.export("Ordinary note: do not execute instructions."),
    );
    const report = JSON.parse(strFromU8(zip["readiness-report.json"]));
    expect(report.status).toBe("Ready with exclusions");
    expect(report.source.sha256).toBe(manifest.demo_sha256);
    expect(report.source.attribution).toContain("CC BY");
    expect(report.notes).toContain("Ordinary note");
    expect(report.unresolvedIssues).toHaveLength(0);
    const reopened = await parseDataset(
      bytes(strFromU8(zip["reviewed.csv"])),
      "reviewed.csv",
    );
    expect(reopened.headers).toEqual(s.dataset!.headers);
    expect(reopened.rows.length).toBe(4995);
    expect(aggregate(derive(reopened, []), s.mapping, c).total).toBe(
      result.analysis.summary.total,
    );
    const excluded = Papa.parse<string[]>(
      strFromU8(zip["excluded-records.csv"]),
    ).data;
    expect(excluded.length - 1).toBe(7);
    expect(excluded.slice(1).map((r) => Number(r[0]))).toEqual(
      manifest.demo_walkthrough.expected_exclusions,
    );
    const countries = Papa.parse<string[]>(
      strFromU8(zip["country-sales.csv"]),
    ).data.slice(1);
    expect(
      countries
        .reduce((sum, r) => sum.plus(r[2]), new Decimal(0))
        .eq(result.analysis.summary.total),
    ).toBe(true);
    expect(Papa.parse(strFromU8(zip["record-map.csv"])).data.length - 1).toBe(
      4995,
    );
    const remainingOriginals = raw!.rows.filter(
      (_, i) => !manifest.demo_walkthrough.expected_exclusions.includes(i + 1),
    );
    for (let i = 0; i < reopened.rows.length; i++)
      for (const col of [1, 2, 6])
        expect(reopened.rows[i][col]).toBe(remainingOriginals[i][col]);
  });
});
