const { defineConfig } = require("@playwright/test");

const baseURL = process.env.APP_BASE_URL;

module.exports = defineConfig({
  testDir: "build/tests",
  testMatch: "playwright.spec.js",
  outputDir: "build/test-results",
  reporter: [
    ["list"],
    ["github"],
    ["html", { outputFolder: "build/report", open: "never" }],
    ["../../.github/test-list/playwright.cjs", { outputFile: "build/test-list.txt" }],
  ],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "node serve.mjs", url: baseURL, reuseExistingServer: false },
});
