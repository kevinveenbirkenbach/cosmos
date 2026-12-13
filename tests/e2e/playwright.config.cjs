const { defineConfig } = require("@playwright/test");

const baseURL = process.env.APP_BASE_URL;

module.exports = defineConfig({
  testDir: "../../build/e2e/tests",
  testMatch: "playwright.spec.js",
  outputDir: "../../build/e2e/test-results",
  reporter: [["list"], ["github"], ["html", { outputFolder: "../../build/e2e/report", open: "never" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "node serve.mjs", url: baseURL, reuseExistingServer: false },
});
