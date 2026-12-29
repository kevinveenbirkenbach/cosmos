const own = require("../playwright.config.cjs");

module.exports = {
  ...own,
  testDir: "../build/tests",
  testMatch: ["playwright.spec.js"],
  outputDir: "../build/runner-results",
  fullyParallel: false,
  reporter: "json",
  webServer: undefined,
};
