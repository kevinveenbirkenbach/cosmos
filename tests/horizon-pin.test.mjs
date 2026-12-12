import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

const COPY = new URL("../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js", import.meta.url);
const LOCK = JSON.parse(readFileSync(new URL("../tools/horizon.lock.json", import.meta.url), "utf8"));

test("the served horizon.js is one nocheck line plus byte for byte the horizon.mjs that tools/horizon.lock.json records", () => {
  assert.match(LOCK.commit, /^[0-9a-f]{40}$/);
  const copy = readFileSync(COPY);
  const cut = copy.indexOf(0x0a) + 1;
  assert.match(copy.subarray(0, cut).toString("utf8"), /^\/\/ nocheck: mirrored-unit-test - vendored copy of kevinveenbirkenbach\/horizon horizon\.mjs, unit-tested there\n$/);
  const actual = createHash("sha256").update(copy.subarray(cut)).digest("hex");
  assert.equal(actual, LOCK.sha256, "horizon.js changes only through tools/horizon.py <tag|commit>, which rewrites the copy and the lock together");
});

test("the copy offers the skyline, the ground and the credits cosmos calls", async () => {
  const horizon = await import(COPY.href);
  assert.equal(typeof horizon.skyline, "function");
  assert.equal(typeof horizon.ground, "function");
  assert.ok(horizon.credits.map && horizon.credits.mapUrl && horizon.credits.elevation && horizon.credits.elevationUrl);
});
