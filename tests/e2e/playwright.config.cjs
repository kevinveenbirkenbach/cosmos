const { defineConfig } = require("@playwright/test");

const baseURL = process.env.APP_BASE_URL;

module.exports = defineConfig({
  testDir: "build/tests",
  testMatch: ["playwright.spec.js", "guide/*.spec.js", "runner/*.spec.js"],
  outputDir: "build/test-results",
  globalTimeout: 8 * 60_000,
  fullyParallel: true,
  workers: 2,
  reporter: [
    ["list"],
    ["github"],
    ["html", { outputFolder: "build/report", open: "never" }],
    ["../../.github/test-list/playwright.cjs", { outputFile: "build/test-list.txt" }],
  ],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({ name: browserName, use: { browserName } })),
  webServer: { command: "node serve.mjs", url: baseURL, reuseExistingServer: false },
});
