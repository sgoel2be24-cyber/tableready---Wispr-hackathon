import { test, expect, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import Papa from "papaparse";
import Decimal from "decimal.js";
import AxeBuilder from "@axe-core/playwright";
Decimal.set({ precision: 120, rounding: Decimal.ROUND_HALF_UP });
const artifacts = process.env.TEST_ARTIFACT_DIR || "output/playwright";
test.beforeAll(async () => {
  await mkdir(artifacts, { recursive: true });
});

async function example(page: Page) {
  if (!page.url().endsWith("/")) await page.goto("/");
  await page.getByRole("button", { name: "Explore the example" }).click();
  await expect(
    page.getByRole("heading", { name: "Match your columns" }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await expect(
    page.getByRole("heading", { name: "Good decisions start here." }),
  ).toBeVisible();
}
async function applyFormats(page: Page) {
  await page.getByRole("button", { name: /Formatting/ }).click();
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
  await page.getByRole("button", { name: /Apply \d+ corrections/ }).click();
  await expect(
    page.getByRole("heading", { name: "This check is clear." }),
  ).toBeVisible();
}

test("complete UCI workflow, undo, reconciled ZIP and local-only file processing", async ({
  page,
}, testInfo) => {
  const start = performance.now();
  const requests: { url: string; method: string; body: string | null }[] = [];
  const errors: string[] = [];
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method(), body: r.postData() }),
  );
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A cleaner table." }),
  ).toBeVisible();
  await page.screenshot({
    path: `${artifacts}/01-open-desktop.png`,
    fullPage: true,
    timeout: 10000,
    animations: "disabled",
  });
  await example(page);
  await page.screenshot({
    path: `${artifacts}/02-review-before.png`,
    fullPage: true,
  });
  const preTotal = await page.locator(".summary-total").textContent();
  const initialIssues = await page.locator(".metric").nth(2).textContent();
  await applyFormats(page);
  await page.getByRole("button", { name: "Undo last decision" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Select all issues in this check" }),
  ).toBeVisible();
  await expect(page.locator(".summary-total")).toHaveText(preTotal);
  await expect(page.locator(".metric").nth(2)).toHaveText(initialIssues);
  await applyFormats(page);
  await page.getByRole("button", { name: /Missing or invalid values/ }).click();
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
  await page
    .getByRole("textbox", { name: "Review reason" })
    .fill("Critical facts unavailable in this demonstration; not inferred.");
  await page
    .getByRole("button", { name: "Exclude 5 selected records" })
    .click();
  await expect(
    page.getByRole("heading", { name: "This check is clear." }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Duplicate candidates/ }).click();
  // Select only the two deliberately appended copies. Natural repeats stay.
  for (let i = 0; i < 20; i++) {
    if (
      await page
        .getByRole("checkbox", {
          name: "Select record 5001 duplicate",
          exact: true,
        })
        .count()
    )
      break;
    await page.getByRole("button", { name: "Next page" }).click();
  }
  await page
    .getByRole("checkbox", {
      name: "Select record 5001 duplicate",
      exact: true,
    })
    .check();
  await page
    .getByRole("checkbox", {
      name: "Select record 5002 duplicate",
      exact: true,
    })
    .check();
  await page
    .getByRole("textbox", { name: "Review reason" })
    .fill("Two appended copies disclosed in fixture manifest.");
  await page
    .getByRole("button", { name: "Exclude 2 selected records" })
    .click();
  await expect(page.locator(".metric").nth(1).locator("strong")).toHaveText(
    "4,995",
  );
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
  await page
    .getByRole("textbox", { name: "Review reason" })
    .fill(
      "Keep original repeated source lines for this disclosed demonstration.",
    );
  await page
    .getByRole("button", { name: "Keep & acknowledge warnings" })
    .click();
  await expect(
    page.getByRole("button", { name: "Verify & export", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Verify & export", exact: true })
    .click();
  await expect(page.getByTestId("reviewed-total")).toHaveText("101,205.59");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await expect(page.locator(".ready-badge")).toHaveText(
    "Ready with exclusions",
  );
  await page
    .getByRole("textbox", { name: "Report context" })
    .fill("Browser test note. Ordinary text; no executable instructions.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `${artifacts}/03-export-desktop.png`,
    fullPage: true,
  });
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download evidence bundle", exact: true })
    .click();
  const download = await downloading;
  const path = await download.path();
  const zip = unzipSync(readFileSync(path!));
  const report = JSON.parse(strFromU8(zip["readiness-report.json"]));
  const manifest = JSON.parse(
    readFileSync("public/fixtures/fixture-manifest.json", "utf8"),
  );
  expect(report.summary.included).toBe(4995);
  expect(report.summary.excluded).toBe(7);
  expect(report.summary.unresolved).toBe(0);
  expect(
    new Decimal(report.summary.total).eq(
      manifest.demo_walkthrough.expected.total,
    ),
  ).toBe(true);
  expect(report.summary.returnCount).toBe(71);
  expect(report.source.sha256).toBe(manifest.demo_sha256);
  const reviewed = Papa.parse<string[]>(
    strFromU8(zip["reviewed.csv"]),
  ).data.slice(1);
  expect(reviewed).toHaveLength(4995);
  expect(
    reviewed
      .reduce(
        (sum, r) => sum.plus(new Decimal(r[3]).times(r[5])),
        new Decimal(0),
      )
      .eq(report.summary.total),
  ).toBe(true);
  expect(Papa.parse(strFromU8(zip["excluded-records.csv"])).data).toHaveLength(
    8,
  );
  expect(errors).toEqual([]);
  expect(requests.every((r) => r.method === "GET" && !r.body)).toBe(true);
  expect(
    requests.filter(
      (r) =>
        !r.url.startsWith(
          new URL(testInfo.project.use.baseURL as string).origin,
        ),
    ),
  ).toEqual([]);
  await download.saveAs(`${artifacts}/verified-example-bundle.zip`);
  await writeFile(
    `${artifacts}/observed-workflow.json`,
    JSON.stringify(
      {
        automationWorkflowMs: Math.round(performance.now() - start),
        observedAt: new Date().toISOString(),
        baseURL: testInfo.project.use.baseURL,
        lastEngineScanMs: report.observedReadinessCheckMs,
        environment: {
          platform: os.platform(),
          arch: os.arch(),
          cpu: os.cpus()[0]?.model,
          memoryGiB: Math.round(os.totalmem() / 2 ** 30),
          node: process.version,
        },
        timingNote:
          "One observed automated browser run, including screenshots and accessibility checks; not a human task-time measurement.",
        sourceRecords: 5002,
        included: 4995,
        total: report.summary.total,
        requests: requests.map((r) => ({
          method: r.method,
          url: new URL(r.url).pathname,
        })),
        pageErrors: errors,
      },
      null,
      2,
    ),
  );
});

test("invalid files and every intake limit have actionable errors", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.getByLabel("Open sales CSV");
  for (const [name, data, expected] of [
    ["book.xlsx", Buffer.from("workbook"), "Choose a .csv file"],
    [
      "duplicate.csv",
      Buffer.from("Date,Quantity,Country,Country\n1,2,3,4"),
      "Duplicate headers",
    ],
    [
      "malformed.csv",
      Buffer.from("Date,Quantity,UnitPrice,Country\n1,2,3"),
      "has 3 values",
    ],
    ["encoding.csv", Buffer.from([255, 254, 192]), "not valid UTF-8"],
    ["huge.csv", Buffer.alloc(10 * 1024 * 1024 + 1, "x"), "exceeds 10 MB"],
    [
      "long.csv",
      Buffer.from(
        "Date,Quantity,UnitPrice,Country\n" +
          "2010-12-01,1,1,France\n".repeat(50001),
      ),
      "exceeds 50,000",
    ],
    [
      "wide.csv",
      Buffer.from(
        Array.from({ length: 101 }, (_, i) => `H${i}`).join(",") +
          "\n" +
          Array(101).fill("1").join(","),
      ),
      "exceeds 100 columns",
    ],
  ] as const) {
    await input.setInputFiles({ name, mimeType: "text/csv", buffer: data });
    await expect(page.getByRole("alert")).toContainText(expected);
    await page.getByRole("button", { name: "Dismiss error" }).click();
  }
});

test("uploaded text stays local; manual verified edit keeps identifiers and returns", async ({
  page,
}) => {
  await page.goto("/");
  const marker = "PRIVATE_FILE_SENTINEL_000078";
  const requests: string[] = [];
  const bodies: string[] = [];
  page.on("request", (r) => {
    requests.push(r.url());
    if (r.postData()) bodies.push(r.postData()!);
  });
  await page.getByLabel("Open sales CSV").setInputFiles({
    name: "private.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      `InvoiceNo,Date,Quantity,UnitPrice,Country,CustomerID,Notes\n000078,01/12/2010,3,,France,,${marker}\nC000078,01/12/2010,-1,0.1,France,,return`,
    ),
  });
  await expect(
    page.getByRole("button", { name: "Check report readiness" }),
  ).toBeDisabled();
  await page.getByLabel("Date convention", { exact: true }).selectOption("dmy");
  await page
    .getByLabel("Number convention", { exact: true })
    .selectOption("dot");
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await applyFormats(page);
  await page.getByRole("button", { name: /Missing or invalid values/ }).click();
  await page.getByRole("button", { name: "Edit verified value" }).click();
  await page
    .getByRole("textbox", { name: "Verified value", exact: true })
    .fill("0.1");
  await page
    .getByRole("textbox", { name: "Edit reason" })
    .fill("Invoice verified in test fixture");
  await page.getByRole("button", { name: "Approve this edit" }).click();
  await expect(page.locator(".summary-total")).toContainText("0.20");
  await page
    .getByRole("button", { name: "Verify & export", exact: true })
    .click();
  await expect(page.getByTestId("reviewed-total")).toHaveText("0.20");
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download evidence bundle", exact: true })
    .click();
  const downloaded = await downloading;
  const zip = unzipSync(readFileSync((await downloaded.path())!));
  const data = Papa.parse<string[]>(strFromU8(zip["reviewed.csv"])).data;
  expect(data[1][0]).toBe("000078");
  expect(data[1][6]).toBe(marker);
  expect(data[2][2]).toBe("-1");
  expect(requests.join("")).not.toContain(marker);
  expect(bodies).toEqual([]);
  // Reload loses the in-memory file and decisions.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "A cleaner table." }),
  ).toBeVisible();
});

test("mobile layout supports setup and review without viewport overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.screenshot({
    path: `${artifacts}/04-open-mobile.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await example(page);
  await page.screenshot({
    path: `${artifacts}/05-review-mobile.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await applyFormats(page);
  await expect(
    page.getByRole("heading", { name: "This check is clear." }),
  ).toBeVisible();
});

test("accessible intake, setup and review have no serious WCAG violations", async ({
  page,
}) => {
  await page.goto("/");
  for (const stage of ["open", "setup", "review"]) {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    if (stage === "open")
      await page.getByRole("button", { name: "Explore the example" }).click();
    if (stage === "setup") {
      await page
        .getByRole("checkbox", { name: "I confirm the column matches" })
        .check();
      await page
        .getByRole("button", { name: "Check report readiness" })
        .click();
    }
  }
});
