import {test} from "node:test";
import assert from "node:assert/strict";
import {tones} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {DESK, EXPLORE, FLAT, PHONE, dragView, lens, outlook, paintSky, place} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {BERLIN, NIGHT, SIZE, VIEW, recorder} from "../fixtures/canvas.mjs";

const painted = (options) => {
  const [sky, front] = [recorder(), recorder()];
  const scene = {ms: NIGHT, where: BERLIN, look: tones(NIGHT, BERLIN.latitude, BERLIN.longitude), view: VIEW, turned: true, bare: false, guest: false, ...SIZE, land: FLAT};
  paintSky(sky.paint, {...scene, front: front.paint, ...options});
  return {sky: sky.log, front: front.log};
};
const together = (options) => {
  const {log, paint} = recorder();
  paintSky(paint, {ms: NIGHT, where: BERLIN, look: tones(NIGHT, BERLIN.latitude, BERLIN.longitude), view: VIEW, turned: true, bare: false, guest: false, ...SIZE, land: FLAT, front: paint, ...options});
  return log;
};
const letters = (log) => log.filter(([name]) => name === "fillText").map(([, text]) => text);
const outlines = (log) => log.filter(([name]) => name === "lineTo").length;

test("two canvases get the same strokes in the same order as one, the ground and the compass letters on the front one", () => {
  const {sky, front} = painted({});
  assert.deepEqual([...sky, ...front], together({}));
  assert.ok(outlines(front) > 90, "the ground edge is on the front canvas");
  assert.equal(outlines(sky), 0, "no ground on the sky canvas");
  assert.ok(letters(front).includes("S"), "the compass letter of the south is on the front canvas");
  assert.deepEqual(letters(sky), []);
});

test("a ground of the page takes the place of the own ground and changes nothing else", () => {
  const [own, guest] = [painted({}), painted({guest: true})];
  assert.deepEqual(guest.sky, own.sky, "the stars below the horizon stay hidden");
  assert.equal(outlines(guest.front), 0);
  assert.deepEqual(letters(guest.front), letters(own.front));
});

test("the outlook of the resting sky faces south with its horizon at 86 percent of the window", () => {
  assert.deepEqual(outlook({...DESK, azimuth: 180}, 1280, 800), {azimuth: 180, altitude: 0, fov: 180, horizon: 0.86});
  assert.deepEqual(outlook({...DESK, azimuth: 180}, 390, 844), {azimuth: 180, altitude: 0, fov: 180, horizon: 0.86}, "whatever the size of the window");
});

test("the outlook of a raised phone and of a drag names the row the horizon is drawn on", () => {
  const raised = outlook({...PHONE, azimuth: 90, altitude: 20}, 390, 844);
  assert.equal(raised.horizon, 0.8333, "20 of 60 degrees below the middle");
  const dragged = dragView({...EXPLORE, azimuth: 350, altitude: 10}, -100, 50, 5, "on");
  const seen = outlook(dragged, 1280, 800);
  assert.deepEqual([seen.azimuth, seen.altitude, seen.fov], [10, 20, 90]);
  assert.ok(Math.abs(seen.horizon * 800 - place(lens(dragged, 1280, 800), 0, dragged.azimuth).y) < 0.1);
});

test("the outlook is rounded, so a phone that trembles below a hundredth of a degree reports nothing new", () => {
  const at = (azimuth) => outlook({...PHONE, azimuth, altitude: 0}, 390, 844);
  assert.deepEqual(at(90.001), at(90.004));
  assert.equal(at(359.999).azimuth, 0, "never 360");
});
