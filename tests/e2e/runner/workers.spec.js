const { execFile } = require("node:child_process");
const { join } = require("node:path");
const { promisify } = require("node:util");
const { test, expect } = require("@playwright/test");

const RUNNER = join(__dirname, "../../../runner/config.cjs");
const PAIR = "front page is served under canonical domain|is served same-origin under the CDN path";

test("in a runner that keeps the tests of one file together, as core's does, the specs of the role still share its workers", async ({}, { project }) => {
  const { stdout } = await promisify(execFile)(process.execPath, [require.resolve("@playwright/test/cli"), "test", "--config", RUNNER, "--project", project.name, "--workers", "2", "--trace", "off", "--grep", PAIR]);
  const [file] = JSON.parse(stdout).suites;
  const results = file.specs.flatMap(({ tests }) => tests.flatMap((entry) => entry.results));
  expect(results.map(({ status }) => status)).toEqual(["passed", "passed"]);
  expect(new Set(results.map(({ workerIndex }) => workerIndex)).size, "two tests of one file on two workers").toBe(2);
});
