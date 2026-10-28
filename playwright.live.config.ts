import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  use: {...base.use, baseURL: 'https://tableready-codes-projects-48d92751.vercel.app'},
  webServer: undefined,
  reporter: [['list'], ['json', {outputFile: 'output/playwright/live-results.json'}]],
});
