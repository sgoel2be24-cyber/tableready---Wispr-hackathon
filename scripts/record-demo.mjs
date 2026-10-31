import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";

const baseURL =
  process.env.DEMO_BASE_URL ||
  "https://tableready-codes-projects-48d92751.vercel.app";
const output = "submission/assets";
const raw = "output/playwright/submission-recording/raw";
await mkdir(output, { recursive: true });
await mkdir(raw, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-gpu"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  recordVideo: { dir: raw, size: { width: 1440, height: 1000 } },
  acceptDownloads: true,
});
const page = await context.newPage();
const video = page.video();
const start = performance.now();
const scenes = [];
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const hold = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function caption(title, detail, pause = 0) {
  scenes.push({ atSeconds: (performance.now() - start) / 1000, title, detail });
  console.log(
    JSON.stringify({
      scene: title,
      seconds: Math.round((performance.now() - start) / 1000),
    }),
  );
  await page.evaluate(
    ({ title, detail }) => {
      let card = document.getElementById("demo-caption");
      if (!card) {
        card = document.createElement("aside");
        card.id = "demo-caption";
        Object.assign(card.style, {
          position: "fixed",
          bottom: "14px",
          left: "267px",
          right: "24px",
          zIndex: "2147483647",
          background: "#203f30",
          color: "#f5f8ef",
          padding: "15px 22px",
          borderRadius: "9px",
          boxShadow: "0 4px 30px #182b2033",
          fontFamily: "Arial, sans-serif",
          pointerEvents: "none",
        });
        document.body.appendChild(card);
        document.body.style.paddingBottom = "115px";
      }
      card.replaceChildren();
      const small = document.createElement("div");
      small.textContent = "TABLEREADY · AUTOMATED PRODUCT WALKTHROUGH";
      Object.assign(small.style, {
        fontSize: "9px",
        letterSpacing: "1.5px",
        color: "#cbdcb9",
        marginBottom: "6px",
      });
      const strong = document.createElement("div");
      strong.textContent = title;
      Object.assign(strong.style, {
        fontSize: "19px",
        fontWeight: "600",
        lineHeight: "1.4",
      });
      const text = document.createElement("div");
      text.textContent = detail;
      Object.assign(text.style, {
        fontSize: "12px",
        lineHeight: "1.5",
        color: "#dfebd4",
        marginTop: "4px",
      });
      card.append(small, strong, text);
    },
    { title, detail },
  );
  if (pause) await hold(pause);
}
async function selectAll() {
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
}
async function applyFormats() {
  await selectAll();
  await page.getByRole("button", { name: /Apply \d+ corrections/ }).click();
  await page.getByRole("heading", { name: "This check is clear." }).waitFor();
}

try {
  await page.goto(baseURL);
  await page.getByRole("heading", { name: "A cleaner table." }).waitFor();
  await caption(
    "Can this sales export support net sales by country?",
    "Open → Review → Export. Your file is processed locally in the browser.",
    6500,
  );
  await page.getByRole("button", { name: "Explore the example" }).click();
  await page.getByRole("heading", { name: "Match your columns" }).waitFor();
  await caption(
    "Start with a disclosed real-world sample",
    "First 5,000 UCI Online Retail records, plus documented demonstration changes. CC BY 4.0.",
    5500,
  );
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .scrollIntoViewIfNeeded();
  await caption(
    "Confirm the interpretation before scanning",
    "Date, quantity, unit price and country. One declared currency; explicit date and number conventions.",
    5500,
  );
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await page
    .getByRole("heading", { name: "Good decisions start here." })
    .waitFor();
  await caption(
    "See counts and evidence, not a confidence percentage",
    "The checks distinguish required-value problems, formatting, duplicate candidates and warnings.",
    5500,
  );
  await page.locator(".issue-table tbody tr").first().scrollIntoViewIfNeeded();
  await caption(
    "Every proposed correction has a before and after",
    "For example: surrounding whitespace would split a country group. Select changes before applying them.",
    5500,
  );
  await applyFormats();
  await caption(
    "Approve the 12 disclosed formatting corrections",
    "Original source records remain unchanged. Approved decisions form the working table.",
    3500,
  );
  await page.getByRole("button", { name: "Undo last decision" }).click();
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .waitFor();
  await caption(
    "Undo restores the preceding review state",
    "Checks and totals are recalculated after every decision.",
    4000,
  );
  await applyFormats();
  await page.getByRole("button", { name: /Missing or invalid values/ }).click();
  await selectAll();
  await page
    .getByLabel("Review reason")
    .fill(
      "Demo: required source values unavailable; explicitly excluded, not inferred.",
    );
  await page
    .getByRole("button", { name: "Exclude 5 selected records" })
    .scrollIntoViewIfNeeded();
  await caption(
    "Unavailable critical facts are not invented",
    "Explicitly exclude these five demo records with a reason. One is a return whose price is unavailable.",
    6500,
  );
  await page
    .getByRole("button", { name: "Exclude 5 selected records" })
    .click();
  await page.getByRole("heading", { name: "This check is clear." }).waitFor();
  await page.getByRole("button", { name: /Duplicate candidates/ }).click();
  for (
    let i = 0;
    i < 20 &&
    !(await page
      .getByRole("checkbox", {
        name: "Select record 5001 duplicate",
        exact: true,
      })
      .count());
    i++
  ) {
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
    .getByLabel("Review reason")
    .fill("Two appended copies explicitly disclosed in the fixture manifest.");
  await page
    .getByRole("button", { name: "Exclude 2 selected records" })
    .scrollIntoViewIfNeeded();
  await caption(
    "Duplicate candidates stay until the analyst decides",
    "Exclude only the two appended copies: stable source records 5001 and 5002.",
    6500,
  );
  await page
    .getByRole("button", { name: "Exclude 2 selected records" })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".metric strong")[1]?.textContent === "4,995",
  );
  await selectAll();
  await page
    .getByLabel("Review reason")
    .fill(
      "Disclosed demo: retain original repeat lines; business legitimacy not independently verified.",
    );
  await page
    .getByRole("button", { name: "Keep & acknowledge warnings" })
    .scrollIntoViewIfNeeded();
  await caption(
    "Retain the original repeated lines for this demonstration",
    "An analyst must verify their own source. Acknowledgement keeps the records; it does not certify their truth.",
    6000,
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
    "101,205.59",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await caption(
    "Ready with exclusions: £101,205.59 net sales",
    "4,995 included · 7 explicitly excluded · 0 unresolved. Decimal quantity × unit price, including signed returns.",
    7500,
  );
  await page
    .locator(".result-return")
    .evaluate((element) => element.scrollIntoView({ block: "center" }));
  await caption(
    "Returns remain signed; incomplete baselines are labelled",
    "71 included returns contribute −£1,838.83. Original calculable coverage: 4,997 of 5,002 records.",
    6500,
  );
  const pendingDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download evidence bundle", exact: true })
    .scrollIntoViewIfNeeded();
  await caption(
    "Take the reviewed data and the evidence together",
    "ZIP: reviewed CSV, exclusions, exact country totals, change log, source-record map and readiness report.",
    5000,
  );
  await page
    .getByRole("button", { name: "Download evidence bundle", exact: true })
    .click();
  const download = await pendingDownload;
  const zipPath = `${output}/TableReady-demo-evidence.zip`;
  await download.saveAs(zipPath);
  const archive = unzipSync(await readFile(zipPath));
  const report = JSON.parse(strFromU8(archive["readiness-report.json"]));
  const fixture = JSON.parse(
    await readFile("public/fixtures/fixture-manifest.json", "utf8"),
  );
  assert.equal(report.source.sha256, fixture.demo_sha256);
  assert.equal(report.summary.included, 4995);
  assert.equal(report.summary.excluded, 7);
  assert.equal(report.summary.returnCount, 71);
  assert.equal(report.summary.total, "101205.5899999999995181");
  assert.equal(errors.length, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await caption(
    "TableReady — considered decisions, with a paper trail",
    "Try the public example yourself. This product recording is separate from genuine Wispr usage evidence.",
    5500,
  );
  await page.screenshot({ path: `${output}/demo-result.png`, fullPage: false });
  await context.close();
  await video.saveAs(`${output}/TableReady-product-demo.webm`);
  const videoBytes = await readFile(`${output}/TableReady-product-demo.webm`);
  const ffmpeg = [
    "/Users/Shikhar/Library/Caches/ms-playwright/ffmpeg-1013/ffmpeg-mac",
    "/Users/Shikhar/Library/Caches/ms-playwright/ffmpeg-1011/ffmpeg-mac",
  ].find(existsSync);
  const media = ffmpeg
    ? spawnSync(ffmpeg, ["-i", `${output}/TableReady-product-demo.webm`], {
        encoding: "utf8",
      }).stderr
    : "";
  const match = media.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const seconds = match
    ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    : null;
  assert(
    seconds !== null && seconds <= 120,
    "The saved video must have a verified duration of at most two minutes.",
  );
  await writeFile(
    "submission/demo-recording.json",
    JSON.stringify(
      {
        recordedAt: new Date().toISOString(),
        baseURL,
        recordingMethod:
          "Playwright browser automation; caption overlay; no voiceover",
        genuineWisprEvidence: false,
        durationSeconds: seconds,
        bytes: videoBytes.length,
        sha256: createHash("sha256").update(videoBytes).digest("hex"),
        pageErrors: errors,
        checkedSourceHash: report.source.sha256,
        checkedResult: report.summary,
        scenes,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    JSON.stringify({
      video: `${output}/TableReady-product-demo.webm`,
      durationSeconds: seconds,
      bytes: videoBytes.length,
      pageErrors: errors.length,
    }),
  );
} finally {
  await context.close().catch(() => {});
  await browser.close();
}
