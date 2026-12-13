import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PLANETS, PLANET_NAMES, planet, planetNamed} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/planets.js";
import {RISING, locator, longPath, passage} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";

const HORIZONS = JSON.parse(readFileSync(new URL("../fixtures/horizons-2026-12-12.json", import.meta.url), "utf8"));
const RAD = Math.PI / 180;
const BERLIN = {latitude: 52.5, longitude: 13.4};
const separation = (a, b) => Math.acos(Math.min(1, Math.sin(a.dec * RAD) * Math.sin(b.dec * RAD) + Math.cos(a.dec * RAD) * Math.cos(b.dec * RAD) * Math.cos((a.ra - b.ra) * RAD))) / RAD;
const turn = (from, to) => ((to - from + 540) % 360) - 180;

test("the five naked-eye planets are Mercury, Venus, Mars, Jupiter and Saturn, each with its own colour and symbol", () => {
  assert.equal(new Set(PLANET_NAMES).size, 5);
  assert.ok(PLANET_NAMES.every((name) => planetNamed(name).name === name));
  assert.equal(new Set(PLANETS.map(({color}) => color.join())).size, 5);
  assert.equal(new Set(PLANETS.map(({symbol}) => symbol)).size, 5);
});

for (const [name, reference] of Object.entries(HORIZONS.planets)) {
  test(`${name} at ${HORIZONS.instant} lies within 0.1 degrees of JPL Horizons (${HORIZONS.query.replace("{id}", reference.id)})`, () => {
    const computed = planet(planetNamed(name), Date.parse(HORIZONS.instant), BERLIN.latitude, BERLIN.longitude);
    const gap = separation(computed, reference);
    assert.ok(gap <= 0.1, `${name}: ${gap.toFixed(4)} degrees from Horizons`);
  });

  test(`${name} has the brightness Horizons gives within 0.3 magnitudes`, () => {
    const computed = planet(planetNamed(name), Date.parse(HORIZONS.instant), 0, 0);
    assert.ok(Math.abs(computed.mag - reference.mag) <= 0.3, `${name}: ${computed.mag.toFixed(2)} against ${reference.mag}`);
  });
}

test("Mars around its 2027 opposition runs backwards among the stars on part of its 13-month path, then forwards again", () => {
  const path = longPath("mars", Date.parse("2027-02-19T00:00:00Z"), BERLIN);
  const steps = path.points.slice(1).map((point, index) => turn(path.points[index].ra, point.ra));
  assert.ok(path.points.at(-1).ms - path.points[0].ms >= 395 * 86400000, "the path covers 13 months");
  assert.ok(steps.some((step) => step < 0), "right ascension decreases on part of the path");
  assert.ok(steps.filter((step) => step > 0).length > steps.filter((step) => step < 0).length, "most of the path runs forwards");
  assert.ok(longPath("jupiter", Date.parse("2026-12-12T00:00:00Z"), BERLIN).points.length > 1);
});

test("a planet rises and sets where its altitude crosses the horizon, on either side of its transit", () => {
  for (const name of PLANET_NAMES) {
    const locate = locator(name);
    const pass = passage(locate, Date.parse("2026-12-12T00:00:00Z"), BERLIN, RISING.planet);
    assert.ok(pass.rise < pass.transit && pass.transit < pass.set, `${name} rises before and sets after its transit`);
    assert.ok(pass.set - pass.rise < 86400000);
    for (const moment of [pass.rise, pass.set]) {
      assert.ok(Math.abs(locate(moment, BERLIN.latitude, BERLIN.longitude).alt - RISING.planet) < 0.01, `${name} crosses the horizon at ${new Date(moment).toISOString()}`);
    }
    assert.ok(locate(pass.transit, BERLIN.latitude, BERLIN.longitude).alt > RISING.planet);
  }
});
