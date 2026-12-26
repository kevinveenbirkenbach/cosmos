import {test} from "node:test";
import assert from "node:assert/strict";
import {moon} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {longPath} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {planet, planetNamed} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/planets.js";
import {lens, place} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {BERLIN, SIZE, VIEW, draw} from "../fixtures/canvas.mjs";
import {COARSE, MOVING, PLACES, PLANETS, PROMISE, SKIES, apart, finder, limitOf, sights, worst} from "../fixtures/truth/truth.mjs";

const SECOND = 1000;
const TURN = 360.9856 / 86400;
const MIDNIGHTS = ["1900-03-01", "1999-12-31", "2000-01-01", "2024-02-29", "2026-12-24", "2050-12-31"];
const MOMENTS = SKIES.flatMap(({moments}) => moments);

for (const name of SKIES[0].bodies) {
  const short = COARSE.includes(name) ? `, not the ${PROMISE.planet}° of the other planets` : "";
  test(`${name} stands within ${limitOf(name)}° of its true place from 1900 to 2050, from pole to pole and on both sides of the date line${short}`, () => {
    const locate = finder(name);
    const far = worst(sights(name).map((seen) => ({...seen, gap: apart(locate(seen.ms, seen.place.latitude, seen.place.longitude), seen)})));
    assert.ok(far.gap <= limitOf(name), `${name} is ${far.gap.toFixed(3)} degrees off over ${far.place.name} at ${far.at}`);
  });
}

test("the lit share of the moon is right at new moon, at full moon and between them", () => {
  const far = worst(MOMENTS.map(({at, lit}) => ({at, gap: Math.abs(moon(Date.parse(`${at}Z`), 0, 0).lit - lit)})));
  assert.ok(far.gap <= PROMISE.lit, `the lit share is ${far.gap.toFixed(4)} off at ${far.at}`);
  assert.ok(MOMENTS.some(({lit}) => lit < 0.001) && MOMENTS.some(({lit}) => lit > 0.999), "the moments hold a new and a full moon");
});

test("the moon is painted where it stands and lit as far as it is, and nothing painted after it moves along", () => {
  for (const at of ["2026-12-13T16:00:00Z", "2026-12-21T21:00:00Z"].map(Date.parse)) {
    const {alt, az, lit} = moon(at, BERLIN.latitude, BERLIN.longitude);
    const spot = place(lens(VIEW, SIZE.width, SIZE.height), alt, az);
    const shifts = [[0, 0]];
    const discs = [];
    let share = null;
    for (const [name, ...args] of draw(at).log) {
      const [x, y] = shifts.at(-1);
      if (name === "save") {
        shifts.push([x, y]);
      } else if (name === "restore" && shifts.length > 1) {
        shifts.pop();
      } else if (name === "translate") {
        shifts[shifts.length - 1] = [x + args[0], y + args[1]];
      } else if (name === "arc") {
        discs.push([x + args[0], y + args[1]]);
      } else if (name === "ellipse") {
        const [, , across, along, , , , back] = args;
        share = (1 + (back ? -across : across) / along) / 2;
      }
    }
    assert.ok(discs.some(([x, y]) => Math.hypot(x - spot.x, y - spot.y) < 1), `no moon at ${spot.x.toFixed(0)}/${spot.y.toFixed(0)}`);
    assert.ok(Math.abs(share - lit) < 1e-9, `${share} of the disc is bright, not ${lit}`);
    assert.deepEqual(shifts, [[0, 0]], "the pen is back in its corner");
  }
});

PLANETS.forEach((name, column) => {
  test(`${name} is as bright as it truly is within ${PROMISE.magnitude} magnitudes, close to the sun too`, () => {
    const far = worst(MOMENTS.map(({at, mag}) => ({at, gap: Math.abs(planet(planetNamed(name), Date.parse(`${at}Z`), 0, 0).mag - mag[column])})));
    assert.ok(far.gap <= PROMISE.magnitude, `${name} is ${far.gap.toFixed(2)} magnitudes off at ${far.at}`);
  });
});

test("no body jumps when one day, year or leap day ends and the next begins", () => {
  for (const day of MIDNIGHTS) {
    const midnight = Date.parse(`${day}T00:00:00Z`);
    for (const name of SKIES[0].bodies) {
      for (const {latitude, longitude} of PLACES) {
        const [before, after] = [midnight - SECOND, midnight + SECOND].map((ms) => finder(name)(ms, latitude, longitude));
        assert.ok(apart(before, after) <= 2 * TURN, `${name} jumps ${apart(before, after)} degrees at ${day} over ${latitude}/${longitude}`);
      }
    }
  }
});

test("the long path of a moving body runs through the place where the body stands now", () => {
  for (const {latitude, longitude} of PLACES) {
    for (const {at} of SKIES[0].moments.filter((_, index) => index % 10 === 0)) {
      const ms = Date.parse(`${at}Z`);
      for (const name of MOVING) {
        const {points} = longPath(name, ms, {latitude, longitude});
        const gap = apart(points[(points.length - 1) / 2], finder(name)(ms, latitude, longitude));
        assert.ok(gap <= PROMISE.planet, `the path of ${name} misses it by ${gap.toFixed(3)} degrees at ${at}`);
      }
    }
  }
});
