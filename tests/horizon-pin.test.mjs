import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

const COPY = new URL("../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js", import.meta.url);
const PINNED = "81fe71d9abfdf406734079d69884292209360a2ebd5d9fffd7cd8baa55cee65c";

test("the served horizon.js is byte for byte the pinned horizon.mjs of github.com/kevinveenbirkenbach/horizon", () => {
  const actual = createHash("sha256").update(readFileSync(COPY)).digest("hex");
  assert.equal(actual, PINNED, "horizon.js changes only together with its pin: copy horizon.mjs of a horizon release and set PINNED to its sha256");
});

test("the copy offers the skyline, the ground and the credits cosmos calls", async () => {
  const horizon = await import(COPY.href);
  assert.equal(typeof horizon.skyline, "function");
  assert.equal(typeof horizon.ground, "function");
  assert.ok(horizon.credits.map && horizon.credits.mapUrl && horizon.credits.elevation && horizon.credits.elevationUrl);
});
