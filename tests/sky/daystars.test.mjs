import {test} from "node:test";
import assert from "node:assert/strict";
import {NAMES} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";
import {WHITE, contrast, mix, skyAt} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {DAY, Overlay, dayDot, dayInk, nameInk} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {layerPrefs} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/prefs.js";
import {BERLIN, NIGHT, NOON, OFF, draw, recorder, rgb, skyAround} from "../fixtures/canvas.mjs";

const SIRIUS = NAMES.findIndex(([name]) => name === "Sirius");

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
  const behind = skyAround(look);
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
    const ratio = contrast(spot.ink, behind(spot));
    assert.ok(ratio >= DAY.contrast, `star at ${spot.x.toFixed(0)}/${spot.y.toFixed(0)}: ${ratio.toFixed(2)}`);
  }
});

test("at night stars by day changes nothing on the canvas", () => {
  assert.deepEqual(draw(NIGHT, {...OFF, daystars: true}).log, draw(NIGHT, OFF).log);
  assert.deepEqual(draw(NIGHT, OFF).log, draw(NIGHT).log);
});

test("with every layer off the sky draws exactly the calls it draws without layers, at noon and at night", () => {
  const overlay = new Overlay(() => assert.fail("no layer loads a file while every layer is off"));
  for (const ms of [NOON, NIGHT]) {
    assert.equal(overlay.layers(layerPrefs(""), null, ms, BERLIN, false), null, "a visitor without a cookie gets no layer");
    assert.equal(overlay.layers(layerPrefs("cosmos=constellations=off"), null, ms, BERLIN, true), null, "constellations off adds nothing");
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
  const outlines = (ms, layers) => draw(ms, {...OFF, ...layers}, true).log.filter(([name]) => name === "stroke").length;
  assert.equal(draw(NIGHT, {...OFF, planets: ["saturn"]}, true).drawn.planets.length, 1);
  assert.deepEqual([outlines(NIGHT, {planets: ["saturn"]}), outlines(NOON, {planets: ["venus"], daystars: true}) - outlines(NOON, {daystars: true})], [0, 1], "by day a planet has the outline of the stars, at night none");
});

test("a name in the sky holds 4.5:1 at every height of the sun, and stays a soft white at night", () => {
  for (const alpha of [0.6, 0.8]) {
    const soft = `rgb(255 255 255 / ${alpha})`;
    for (let alt = -20; alt <= 60; alt += 0.25) {
      const {top, bottom} = skyAt(alt);
      for (const share of [0, 0.5, 1]) {
        const back = mix(top, bottom, share);
        const ink = nameInk(back, alpha);
        const seen = ink === soft ? mix(back, WHITE, alpha) : rgb(ink);
        assert.ok(contrast(seen, back) >= 4.5, `sun at ${alt}, share ${share}: ${contrast(seen, back)}`);
        assert.ok(alt > -18 || ink === soft, "the night keeps its look");
      }
    }
  }
});

test("a dot by day is filled as strong as asked and outlined at full strength", () => {
  const {log, paint} = recorder();
  dayDot(paint, {x: 3, y: 4}, {radius: 2, fill: "#ffffff", alpha: 0.4}, [0, 0, 0]);
  const strength = (call) => log.slice(0, log.findIndex(([name]) => name === call)).findLast(([name, key]) => name === "set" && key === "globalAlpha")[2];
  assert.deepEqual([strength("fill"), strength("stroke")], [0.4, 1]);
  assert.deepEqual(log.find(([name]) => name === "arc").slice(1, 4), [3, 4, 2]);
});
