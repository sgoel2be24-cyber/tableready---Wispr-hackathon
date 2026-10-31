import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { unzipSync, strFromU8 } from "fflate";

const output = "validation/evidence";
const baseURL =
  process.env.VALIDATION_BASE_URL ||
  "https://tableready-codes-projects-48d92751.vercel.app";
await mkdir(output, { recursive: true });
function independentCheck(bundle) {
  const result = spawnSync(
    "python3",
    ["scripts/validate_reference.py", ...(bundle ? ["--bundle", bundle] : [])],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout);
  console.log(result.stdout.trim());
}
independentCheck();
const baseline = JSON.parse(
  await readFile(`${output}/reference-baseline.json`, "utf8"),
);
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-gpu"],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const errors = [],
  requests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) =>
  requests.push({
    origin: new URL(request.url()).origin,
    path: new URL(request.url()).pathname,
    method: request.method(),
    hasBody: request.postData() !== null,
  }),
);
const started = performance.now();
try {
  const response = await page.goto(baseURL);
  assert.equal(response.status(), 200);
  await page.getByRole("heading", { name: "A cleaner table." }).waitFor();
  const sourceResponse = await page.request.get(
    new URL("/fixtures/online-retail-reference.csv", baseURL).href,
  );
  assert.equal(sourceResponse.status(), 200);
  assert.equal(
    createHash("sha256")
      .update(await sourceResponse.body())
      .digest("hex"),
    baseline.sha256,
  );
  await page
    .getByLabel("Open sales CSV")
    .setInputFiles("public/fixtures/online-retail-reference.csv");
  await page.getByRole("heading", { name: "Match your columns" }).waitFor();
  await page.getByLabel("Currency", { exact: true }).fill("GBP");
  await page.getByLabel("Date convention", { exact: true }).selectOption("dmy");
  await page
    .getByLabel("Number convention", { exact: true })
    .selectOption("dot");
  const attribution =
    "Unmodified reference conversion: Chen, D. (2015), Online Retail, UCI Machine Learning Repository. https://archive.ics.uci.edu/dataset/352/online+retail ; DOI 10.24432/C5BW33; CC BY 4.0. First 5,000 workbook data rows. No demonstration defects. Numerical test retains all source rows; duplicate legitimacy is unverified.";
  await page.getByRole("textbox", { name: "Report context" }).fill(attribution);
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await page
    .getByRole("heading", { name: "Good decisions start here." })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Verify & export", exact: true })
      .isEnabled(),
    false,
  );
  const initialMetrics = await page.locator(".metric").allTextContents();
  await page.screenshot({
    path: `${output}/reference-review.png`,
    fullPage: false,
  });
  await page.getByRole("button", { name: /Duplicate candidates/ }).click();
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
  await page
    .getByRole("textbox", { name: "Review reason" })
    .fill(
      "Numerical validation policy: retain all original transaction lines; no edits or exclusions. Exact repeats may be legitimate; business legitimacy remains unverified.",
    );
  await page
    .getByRole("button", { name: "Keep & acknowledge warnings" })
    .click();
  await page
    .getByRole("button", { name: "Verify & export", exact: true })
    .click();
  await page.getByTestId("reviewed-total").waitFor();
  assert.equal(
    await page.getByTestId("reviewed-total").textContent(),
    "102,189.24",
  );
  assert.equal(
    await page.locator(".ready-badge").textContent(),
    "Ready for this calculation",
  );
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({
    path: `${output}/reference-result.png`,
    fullPage: true,
  });
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download evidence bundle", exact: true })
    .click();
  const download = await downloading;
  const bundle = `${output}/reference-evidence.zip`;
  await download.saveAs(bundle);
  const archive = unzipSync(await readFile(bundle));
  const report = JSON.parse(strFromU8(archive["readiness-report.json"]));
  assert.equal(report.summary.included, baseline.records);
  assert.equal(report.summary.returnCount, baseline.returnCount);
  assert.equal(
    report.reviewedWarnings.length,
    baseline.duplicateCandidateRecords,
  );
  assert.deepEqual(report.unresolvedIssues, []);
  assert.equal(errors.length, 0);
  assert(
    requests.every(
      (r) =>
        r.method === "GET" &&
        !r.hasBody &&
        r.origin === new URL(baseURL).origin,
    ),
  );
  independentCheck(bundle);
  await writeFile(
    `${output}/reference-browser.json`,
    JSON.stringify(
      {
        observedAt: new Date().toISOString(),
        baseURL,
        sourceSha256: report.source.sha256,
        initialMetrics,
        status: report.status,
        summary: report.summary,
        reviewedWarnings: report.reviewedWarnings.length,
        observedEngineScanMs: report.observedReadinessCheckMs,
        automationElapsedMs: Math.round(performance.now() - started),
        timingMeaning:
          "One automated browser run, including static network loads and screenshots. Not human task time or a savings comparison.",
        pageErrors: errors,
        requests,
        humanUsabilityValidation: "not performed",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    JSON.stringify({
      result: "pass",
      netSales: baseline.totalDisplayed,
      included: report.summary.included,
      returns: report.summary.returnCount,
      retainedWarnings: report.reviewedWarnings.length,
      humanUsabilityValidation: "pending",
    }),
  );
} finally {
  await browser.close();
}
