import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import reporter from "./reporter.mjs";
import PlaywrightList from "./playwright.cjs";
import {LIMIT, clean, clip, post} from "./post.mjs";

const file = join(process.cwd(), "tests", "a.test.mjs");

async function* recorded() {
  yield {type: "test:enqueue", data: {name: "first", file}};
  yield {type: "test:pass", data: {name: "first", file, details: {type: "test"}}};
  yield {type: "test:fail", data: {name: "second", file, details: {type: "test"}}};
  yield {type: "test:pass", data: {name: "third", file, skip: true, details: {type: "test"}}};
  yield {type: "test:diagnostic", data: {message: "tests 3"}};
  yield {type: "test:pass", data: {name: "group", file, details: {type: "suite"}}};
}

const listFile = (text) => {
  const path = join(mkdtempSync(join(tmpdir(), "test-list-")), "test-list.txt");
  writeFileSync(path, text);
  return path;
};

const env = (paths, conclusion) => ({
  CONCLUSION: conclusion,
  LIST_FILES: paths.join("\n"),
  GITHUB_REPOSITORY: "owner/repo",
  GITHUB_TOKEN: "token",
  HEAD_SHA: "abc",
});

test("the reporter writes one line per test with its result and skips suites", async () => {
  const lines = [];
  for await (const entry of reporter(recorded())) {
    lines.push(entry);
  }
  assert.deepEqual(lines, [
    "pass tests/a.test.mjs > first\n",
    "fail tests/a.test.mjs > second\n",
    "skip tests/a.test.mjs > third\n",
  ]);
});

test("the Playwright reporter writes one line per test with its final result", () => {
  const outputFile = join(mkdtempSync(join(tmpdir(), "test-list-")), "test-list.txt");
  const list = new PlaywrightList({outputFile});
  const spec = (title) => ({title, location: {file: join(process.cwd(), "build", "spec.js")}});
  const [first, second, third, fourth] = ["first", "second", "third", "fourth"].map(spec);
  list.onTestEnd(first, {status: "passed"});
  list.onTestEnd(second, {status: "failed"});
  list.onTestEnd(second, {status: "passed"});
  list.onTestEnd(third, {status: "skipped"});
  list.onTestEnd(fourth, {status: "timedOut"});
  list.onEnd();
  assert.equal(readFileSync(outputFile, "utf8"), [
    "pass build/spec.js > first\n",
    "pass build/spec.js > second\n",
    "skip build/spec.js > third\n",
    "fail build/spec.js > fourth\n",
  ].join(""));
});

test("clipping keeps the text within the limit and names the dropped lines", () => {
  const lines = Array.from({length: 5000}, (_, index) => `pass tests/a.test.mjs > test ${index}`);
  const text = clip(lines, LIMIT);
  assert.ok(text.length <= LIMIT);
  const kept = text.split("\n");
  assert.equal(kept.at(-1), `${lines.length - (kept.length - 1)} more lines dropped`);
  assert.deepEqual(kept.slice(0, -1), lines.slice(0, kept.length - 1));
});

test("cleaning drops control characters but keeps every line", () => {
  const text = "pass a > one\u0007\r\nfail b > t\u001bwo\u0085\nskip c > three";
  assert.deepEqual(clean(text).split("\n"), ["pass a > one", "fail b > two", "skip c > three"]);
});

test("the title counts the full list when the text is clipped", async () => {
  const lines = Array.from({length: 3000}, (_, index) => `${index % 3 ? "pass" : "fail"} tests/a.test.mjs > test ${index}`);
  const calls = [];
  const request = async (url, options) => {
    calls.push({url, body: JSON.parse(options.body)});
    return {ok: true, status: 201};
  };
  await post(env([listFile(`${lines.join("\n")}\n`)], "success"), request);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.github.com/repos/owner/repo/check-runs");
  assert.equal(calls[0].body.output.title, "2000 passed, 1000 failed, 0 skipped");
  assert.ok(calls[0].body.output.text.endsWith("more lines dropped"));
  assert.equal(calls[0].body.conclusion, "neutral");
});

test("the lists of several files are posted in their order", async () => {
  const calls = [];
  const request = async (url, options) => {
    calls.push(JSON.parse(options.body));
    return {ok: true, status: 201};
  };
  await post(env([listFile("pass unit > one\n"), listFile("skip e2e > two\n")], "success"), request);
  assert.equal(calls[0].output.text, "pass unit > one\nskip e2e > two");
  assert.equal(calls[0].output.title, "1 passed, 0 failed, 1 skipped");
});

test("a cancelled run and a run missing an artifact post nothing", async () => {
  const request = async () => assert.fail("no check run request expected");
  const present = listFile("pass a > one\n");
  assert.equal(await post(env([present], "cancelled"), request), null);
  assert.equal(await post(env([present, join(tmpdir(), "absent-test-list.txt")], "failure"), request), null);
});
