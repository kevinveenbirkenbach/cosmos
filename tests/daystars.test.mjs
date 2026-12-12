import {test} from "node:test";
import assert from "node:assert/strict";
import {NAMES} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";
import {contrast, mix, skyAt, tones} from "../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {DAY, dayInk, skyBehind} from "../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {DESK, FLAT, REACH, lens, paintSky, place} from "../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";

const BERLIN = {latitude: 52.5, longitude: 13.4};
const NOON = Date.parse("2026-06-21T11:10:00Z");
const NIGHT = Date.parse("2026-12-21T21:00:00Z");
const SIZE = {width: 1280, height: 720};
const VIEW = {...DESK, azimuth: 180};
const SIRIUS = NAMES.findIndex(([name]) => name === "Sirius");
const OFF = {paths: [], planets: [], daystars: false};

function recorder() {
  const log = [];
  const gradient = {addColorStop: (...args) => log.push(["addColorStop", ...args])};
  const paint = new Proxy({}, {
    get(_, name) {
      if (name === "createLinearGradient" || name === "createRadialGradient") {
        return (...args) => {
          log.push([name, ...args]);
          return gradient;
        };
      }
      return (...args) => log.push([name, ...args]);
    },
    set(_, name, value) {
      log.push(["set", name, value === gradient ? "gradient" : value]);
      return true;
    },
  });
  return {log, paint};
}

function draw(ms, layers, bare = false) {
  const {log, paint} = recorder();
  const look = tones(ms, BERLIN.latitude, BERLIN.longitude);
  const drawn = paintSky(paint, {ms, where: BERLIN, look, view: VIEW, turned: false, bare, ...SIZE, land: FLAT, ...(layers ? {layers} : {})});
  return {log, look, drawn};
}

const rgb = (text) => text.match(/\d+/g).map(Number);

test("the day outline keeps at least 3:1 against every sky colour from twilight to noon", () => {
  for (let alt = -16; alt <= 90; alt += 0.5) {
    const {top, bottom} = skyAt(alt);
    for (let share = 0; share <= 1; share += 0.05) {
      const sky = mix(top, bottom, share);
      assert.ok(contrast(dayInk(sky), sky) >= DAY.contrast, `sun at ${alt}, share ${share.toFixed(2)}: ${contrast(dayInk(sky), sky).toFixed(2)}`);
    }
  }
});

test("by default no star is drawn while the sun is up", () => {
  assert.deepEqual(draw(NOON).drawn.stars, []);
  assert.deepEqual(draw(NOON, OFF).drawn.stars, []);
});

test("with stars by day at noon Sirius is drawn, and every star dot is outlined at 3:1 against the sky behind it", () => {
  const {log, look, drawn} = draw(NOON, {...OFF, daystars: true});
  assert.ok(drawn.stars.some(({index}) => index === SIRIUS), "Sirius is drawn");
  const sight = lens(VIEW, SIZE.width, SIZE.height);
  const low = place(sight, 0, VIEW.azimuth);
  const high = place(sight, 90, VIEW.azimuth);
  const top = {x: low.x + (high.x - low.x) / REACH, y: low.y + (high.y - low.y) / REACH};
  const outlined = [];
  let dot = null;
  for (const [name, ...args] of log) {
    if (name === "arc") {
      dot = {x: args[0], y: args[1]};
    } else if (name === "set" && args[0] === "strokeStyle" && dot) {
      outlined.push({...dot, ink: rgb(args[1])});
      dot = null;
    }
  }
  assert.equal(outlined.length, drawn.stars.length, "every drawn star has an outline");
  for (const spot of outlined) {
    const ratio = contrast(spot.ink, skyBehind(look, top, low, spot));
    assert.ok(ratio >= DAY.contrast, `star at ${spot.x.toFixed(0)}/${spot.y.toFixed(0)}: ${ratio.toFixed(2)}`);
  }
});

test("at night stars by day changes nothing on the canvas", () => {
  assert.deepEqual(draw(NIGHT, {...OFF, daystars: true}).log, draw(NIGHT, OFF).log);
  assert.deepEqual(draw(NIGHT, OFF).log, draw(NIGHT).log);
});

test("with every layer off the sky draws exactly the calls it draws without layers, at noon and at night", () => {
  for (const ms of [NOON, NIGHT]) {
    assert.deepEqual(draw(ms, OFF).log, draw(ms).log);
    assert.deepEqual(draw(ms, OFF, true).log, draw(ms, undefined, true).log);
  }
});

test("planets are drawn only when asked for, at night like stars", () => {
  assert.deepEqual(draw(NIGHT, OFF, true).drawn.planets, []);
  const drawn = draw(NIGHT, {...OFF, planets: ["jupiter", "saturn"]}, true).drawn.planets;
  assert.ok(drawn.length > 0);
  assert.ok(drawn.every(({planet}) => ["jupiter", "saturn"].includes(planet)));
  assert.deepEqual(draw(NOON, {...OFF, planets: ["venus"]}, true).drawn.planets, [], "by day a planet hides like a star");
});
