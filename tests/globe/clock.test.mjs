import {test} from "node:test";
import assert from "node:assert/strict";
import {connectGlobe, placeGlobe} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/globe/shared.js";
import {repaintDelay} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/globe/model.js";
import {until} from "../fixtures/stage.mjs";

const EDGE = 32;
const DAY = 86400000;

function page() {
  const context = {createImageData: (width, height) => ({data: new Uint8ClampedArray(width * height * 4)}), putImageData: () => null};
  const timers = new Map();
  let last = 0;
  globalThis.document = {visibilityState: "visible", addEventListener: () => null, createElement: () => ({getContext: () => context})};
  globalThis.window = {
    setTimeout: (run, wait) => timers.set(++last, {run, wait}) && last,
    clearTimeout: (id) => timers.delete(id),
  };
  return timers;
}

test("a clock that jumps back by 30 days gets one new picture and then the usual wait", {timeout: 20000}, async (t) => {
  const start = Date.UTC(2026, 11, 26, 12);
  t.mock.timers.enable({apis: ["Date"], now: start});
  const timers = page();
  t.after(() => ["document", "window"].forEach((name) => delete globalThis[name]));
  let pictures = 0;
  const globe = {};
  connectGlobe(globe, {refresh: () => null, show: () => (pictures += 1)});
  placeGlobe(globe, {view: "sun", latitude: null, longitude: null, time: null, edge: EDGE, size: EDGE});
  await until(() => pictures >= 2);
  assert.ok(pictures >= 2, "one picture at once and one with the land and the lights");
  const fire = () => {
    const [[id, {run, wait}], ...more] = timers;
    assert.equal(more.length, 0, "one timer at a time");
    timers.delete(id);
    run();
    return wait;
  };
  t.mock.timers.setTime(start - 30 * DAY);
  pictures = 0;
  const usual = Math.round(repaintDelay(EDGE));
  assert.equal(Math.round(fire()), usual);
  assert.equal(pictures, 1, "the picture of the old time is replaced");
  const [{wait}] = timers.values();
  assert.equal(Math.round(wait), usual);
});
