import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {hillsOf, terrain} from "../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";

const COPY = new URL("../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js", import.meta.url);
const LOCK = JSON.parse(readFileSync(new URL("../tools/horizon.lock.json", import.meta.url), "utf8"));

test("the served horizon.js after its first line is byte for byte the horizon.mjs that tools/horizon.lock.json records", () => {
  assert.match(LOCK.commit, /^[0-9a-f]{40}$/);
  const copy = readFileSync(COPY);
  const actual = createHash("sha256").update(copy.subarray(copy.indexOf(0x0a) + 1)).digest("hex");
  assert.equal(actual, LOCK.sha256, "horizon.js changes only through tools/horizon.py <tag|commit>, which rewrites the copy and the lock together");
});

test("the copy offers the skyline, the ground and the credits cosmos calls", async () => {
  const horizon = await import(COPY.href);
  assert.equal(typeof horizon.skyline, "function");
  assert.equal(typeof horizon.ground, "function");
  assert.ok(horizon.credits.map && horizon.credits.mapUrl && horizon.credits.elevation && horizon.credits.elevationUrl);
  assert.ok(Array.isArray(horizon.credits.elevationNotices) && horizon.credits.elevationNotices.length > 0);
  assert.ok(typeof horizon.credits.author === "string" && horizon.credits.author.length > 0);
});

test("the hills cosmos asks the copy for end at the copy's own skyline, and ridges come farthest first", async () => {
  const horizon = await import(COPY.href);
  const heights = (zoom, column, row, x, y) => Math.round(900 + 500 * Math.sin((column * 256 + x) / 37) * Math.cos((row * 256 + y) / 53));
  const tiles = async (_, zoom, column, row) => {
    const data = new Uint8ClampedArray(256 * 256 * 4).fill(255);
    for (let index = 0; index < 256 * 256; index += 1) {
      const value = heights(zoom, column, row, index % 256, Math.floor(index / 256)) + 32768;
      data.set([value >> 8, value & 255, 0], index * 4);
    }
    return {width: 256, height: 256, data};
  };
  const request = {latitude: 46.5, longitude: 9.5, tiles};
  const measured = await hillsOf(horizon, request);
  assert.deepEqual(terrain(measured, 1).profile, await horizon.skyline(request));
  const distances = (measured.ridges ?? []).map(({from}) => from);
  assert.deepEqual(distances, [...distances].sort((a, b) => b - a));
});
