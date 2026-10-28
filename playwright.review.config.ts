import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
process.env.TEST_ARTIFACT_DIR ||= "output/browser-review-2026-10-28/regression";
export default defineConfig({
  ...base,
  reporter: [
    ["list"],
    ["json", { outputFile: `${process.env.TEST_ARTIFACT_DIR}/results.json` }],
  ],
});
