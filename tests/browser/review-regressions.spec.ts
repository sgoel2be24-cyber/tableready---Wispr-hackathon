import { test, expect, type Page } from "@playwright/test";
const artifacts = process.env.TEST_ARTIFACT_DIR || "output/playwright";

const csv = "Date,Quantity,UnitPrice,Country\n2010-12-01,2,0.1,France";
async function upload(page: Page, body = csv, name = "review.csv") {
  await page
    .getByLabel("Open sales CSV")
    .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(body) });
  await expect(
    page.getByRole("heading", { name: "Match your columns" }),
  ).toBeVisible();
}
async function conventions(page: Page) {
  await page.getByLabel("Date convention", { exact: true }).selectOption("dmy");
  await page
    .getByLabel("Number convention", { exact: true })
    .selectOption("dot");
}
async function scan(page: Page) {
  await conventions(page);
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
}

test("all excluded records stay in review; restoring an exclusion enables a valid result", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page);
  await scan(page);
  await page
    .getByRole("button", { name: "Source records", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Select included records on this page" })
    .check();
  await page
    .getByLabel("Source exclusion reason")
    .fill("Exclude the only record to test an empty result");
  await page
    .getByRole("button", { name: "Exclude 1 source record", exact: true })
    .click();
  await expect(page.locator(".metric").nth(1).locator("strong")).toHaveText(
    "0",
  );
  await page.getByRole("button", { name: /Readiness checks/ }).click();
  await expect(
    page.getByRole("heading", { name: "No included records remain." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Verify the result", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Verify & export", exact: true }),
  ).toBeDisabled();
  await expect(page.locator(".ready-badge")).toHaveCount(0);
  await page.screenshot({
    path: `${artifacts}/empty-result-guard.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Restore included records" }).click();
  await expect(page.locator(".metric").nth(1).locator("strong")).toHaveText(
    "1",
  );
  await page
    .getByRole("button", { name: "Verify the result", exact: true })
    .click();
  await expect(page.getByTestId("reviewed-total")).toHaveText("0.20");
});

test("a dataset without sales fields gives context and cannot confirm or scan", async ({
  page,
}) => {
  await page.goto("/");
  await upload(
    page,
    "subject,sessionIndex,rep,H.period\ns001,1,1,0.1",
    "typing-data.csv",
  );
  await conventions(page);
  await expect(page.locator(".mapping-guidance")).toContainText(
    "Date, Quantity, Unit price, Country",
  );
  await expect(page.locator(".mapping-guidance")).toContainText(
    "choose a sales export",
  );
  await expect(
    page.getByRole("checkbox", { name: "I confirm the column matches" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Check report readiness" }),
  ).toBeDisabled();
  await page.screenshot({
    path: `${artifacts}/unsupported-sales-fields.png`,
    fullPage: true,
  });
});

test("manual mappings remain supported and changing any match invalidates confirmation", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page, "when,units,cost,nation\n2010-12-01,2,0.1,France");
  for (const [field, column] of [
    ["Date", "0"],
    ["Quantity", "1"],
    ["Unit price", "2"],
    ["Country", "3"],
  ])
    await page
      .getByLabel(`${field} column`, { exact: true })
      .selectOption(column);
  await conventions(page);
  const confirmation = page.getByRole("checkbox", {
    name: "I confirm the column matches",
  });
  await confirmation.check();
  await page.getByLabel("Date column", { exact: true }).selectOption("1");
  await expect(confirmation).not.toBeChecked();
  await expect(confirmation).toBeDisabled();
  await expect(page.locator(".mapping-guidance")).toContainText(
    "different source column",
  );
  await page.getByLabel("Date column", { exact: true }).selectOption("0");
  await confirmation.check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await page
    .getByRole("button", { name: "Verify & export", exact: true })
    .click();
  await expect(page.getByTestId("reviewed-total")).toHaveText("0.20");
});

test("warning-only input opens the consequential check first", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page, "Date,Quantity,UnitPrice,Country\n2010-12-01,1,-1,France");
  await scan(page);
  await expect(page.locator(".issue-panel h2")).toHaveText("Values to confirm");
  await expect(page.locator(".issue-table")).toContainText(
    "A negative price reverses the sign",
  );
  await expect(page.locator(".empty-check")).toHaveCount(0);
});

test("a stalled local read can be cancelled; a late callback cannot replace the next file", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeReader = window.FileReader;
    let first = true;
    window.FileReader = class {
      result: ArrayBuffer | null = null;
      onload: ((e: Event) => void) | null = null;
      onabort: ((e: Event) => void) | null = null;
      constructor() {
        if (!first) return new NativeReader() as any;
        first = false;
      }
      readAsArrayBuffer(file: File) {
        (window as any).__finishBlockedRead = async () => {
          this.result = await file.arrayBuffer();
          this.onload?.(new Event("load"));
        };
      }
      abort() {
        this.onabort?.(new Event("abort"));
      }
    } as any;
  });
  await page.goto("/");
  await page.getByLabel("Open sales CSV").setInputFiles({
    name: "slow.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(
    page.getByRole("button", { name: "Cancel opening" }),
  ).toBeEnabled();
  await expect(page.getByLabel("Open sales CSV")).toBeDisabled();
  await expect(page.locator(".opening-status")).toContainText(
    "Opening slow.csv",
  );
  await page.getByRole("button", { name: "Cancel opening" }).click();
  await expect(page.locator(".opening-status")).toHaveCount(0);
  await upload(page, csv, "next.csv");
  await page.evaluate(() => (window as any).__finishBlockedRead());
  await expect(page.locator(".file-banner")).toContainText("next.csv");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("decimal-comma formatting stays correct through approval and the result", async ({
  page,
}) => {
  await page.goto("/");
  await upload(
    page,
    'Date,Quantity,UnitPrice,Country\n01/12/2010, 2 ," 1.234,560 ",France',
  );
  await page.getByLabel("Date convention", { exact: true }).selectOption("dmy");
  await page
    .getByLabel("Number convention", { exact: true })
    .selectOption("comma");
  await page
    .getByRole("checkbox", { name: "I confirm the column matches" })
    .check();
  await page.getByRole("button", { name: "Check report readiness" }).click();
  await expect(page.locator(".summary-total")).toContainText("2,469.12");
  await page
    .getByRole("checkbox", { name: "Select all issues in this check" })
    .check();
  await page.getByRole("button", { name: "Apply 3 corrections" }).click();
  await page
    .getByRole("button", { name: "Verify & export", exact: true })
    .click();
  await expect(page.getByTestId("reviewed-total")).toHaveText("2,469.12");
});

test("help dialog supports keyboard navigation, Escape and focus return", async ({
  page,
}) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "About this calculation" });
  await opener.click();
  await expect(page.getByRole("dialog")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Close dialog" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Understood" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
});
