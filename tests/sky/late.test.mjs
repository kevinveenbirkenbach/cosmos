import {after, test} from "node:test";
import assert from "node:assert/strict";
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {Later, lateFrom} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/dom.js";

const MINUTE = 60000;
const directory = mkdtempSync(join(tmpdir(), "cosmos-late-"));
after(() => rmSync(directory, {recursive: true, force: true}));
["upstream", "panel"].forEach((name) => mkdirSync(join(directory, name)));
const callerAt = (path) => lateFrom(`${pathToFileURL(join(directory, path)).href}?v=e2e`);

function brokenAtFirst(name, misses) {
  globalThis.__asked = {...globalThis.__asked, [name]: []};
  writeFileSync(join(directory, "upstream", name), `const asked = globalThis.__asked["${name}"];\nif (asked.push(import.meta.url) <= ${misses}) {\n  throw new Error("${name} is missing");\n}\nexport const there = "${name}";\n`);
  return globalThis.__asked[name];
}

test("a file that is missing twice arrives on the third try, each try asks a new address and keeps the release stamp", async () => {
  const asked = brokenAtFirst("twice.js", 2);
  const late = callerAt("panel/caller.js");
  for (const round of [1, 2]) {
    await assert.rejects(late("../upstream/twice.js?v=e2e"), /twice\.js is missing/, `try ${round}`);
  }
  assert.equal((await late("../upstream/twice.js?v=e2e")).there, "twice.js");
  assert.equal(new Set(asked).size, 3, asked.join("\n"));
  assert.deepEqual(asked.map((address) => new URL(address).searchParams.get("v")), ["e2e", "e2e", "e2e"]);
  await late("../upstream/twice.js?v=e2e");
  assert.equal(asked.length, 3, "a file that arrived is not loaded again");
});

test("callers in different folders share one instance of a file, at the same time and after a failure one of them met", async () => {
  const asked = brokenAtFirst("shared.js", 1);
  const [inside, above] = [callerAt("panel/caller.js"), callerAt("caller.js")];
  const both = () => Promise.allSettled([inside("../upstream/shared.js"), above("./upstream/shared.js")]);
  assert.deepEqual((await both()).map(({status}) => status), ["rejected", "rejected"]);
  assert.equal(asked.length, 1, "two callers at the same time ask one address");
  const [first, second] = await both();
  assert.equal(first.value.there, "shared.js");
  assert.equal(first.value, second.value);
  assert.equal(asked.length, 2);
});

test("a repaint asks for a missing file at most once a minute, a visitor at once, and only a file that arrived is reported as loaded", async (t) => {
  t.mock.timers.enable({apis: ["Date"]});
  t.mock.method(console, "warn", () => null);
  const calls = [];
  let missing = true;
  const later = new Later("the test file", async () => {
    calls.push("asked");
    if (missing) {
      throw new Error("missing");
    }
    return "there";
  }, () => calls.push("loaded"), () => calls.push("told"));
  assert.equal(later.failed, false, "nothing is missing before somebody asks");
  const repaint = async () => {
    later.ask();
    await new Promise((resolve) => setImmediate(resolve));
  };
  await repaint();
  t.mock.timers.tick(MINUTE - 1);
  await repaint();
  assert.deepEqual(calls, ["asked", "told"], "within the minute no repaint asks again");
  assert.equal(later.failed, true);
  assert.equal(await later.get(), null);
  assert.deepEqual(calls.splice(0), ["asked", "told", "asked", "told"], "a visitor does not wait");
  t.mock.timers.tick(MINUTE);
  await repaint();
  assert.deepEqual(calls.splice(0), ["asked", "told"], "after the minute a repaint asks again");
  missing = false;
  later.forget();
  assert.equal(later.failed, true, "only the pause is forgotten, the file is still missing");
  await repaint();
  assert.equal(later.ask(), "there");
  assert.deepEqual(calls, ["asked", "loaded", "told"], "a forgotten failure does not hold the next repaint back");
  assert.equal(later.failed, false);
});

test("a sky that nobody moves asks again at the next full minute, also when the file fails some seconds after it was asked for", async (t) => {
  const OFFSET = 50;
  t.mock.timers.enable({apis: ["Date"], now: 5 * MINUTE + OFFSET + 2});
  t.mock.method(console, "warn", () => null);
  const asked = [];
  let fail = null;
  const later = new Later("the test file", () => new Promise((_, reject) => {
    asked.push(Date.now());
    fail = reject;
  }));
  for (const minute of [6, 7, 8]) {
    later.ask();
    t.mock.timers.tick(3000);
    fail(new Error("missing"));
    await new Promise((resolve) => setImmediate(resolve));
    later.ask();
    t.mock.timers.setTime(minute * MINUTE + OFFSET);
  }
  assert.deepEqual(asked.map((ms) => Math.floor(ms / MINUTE)), [5, 6, 7], "one request in every minute, none in between");
});
