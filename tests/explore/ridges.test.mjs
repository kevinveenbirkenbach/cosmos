import {test} from "node:test";
import assert from "node:assert/strict";
import {contrast, css, luminance, skyAt, textFor, tones} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {hillsOf, soil, terrain} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {COMPASS, DESK, EXPLORE, FLAT, Landscape, backdrop, horizon, lens, outline, paintGround, paintSky, place, ridge, sceneOf, unplace} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {RIDGES, SKYLINE, withRidges} from "../fixtures/ridges.mjs";
import {BERLIN, NIGHT, NOON, SIZE, VIEW, covers, fills, recorder, rgb} from "../fixtures/canvas.mjs";
import {until} from "../fixtures/stage.mjs";

withRidges();

const DUSK = Date.parse("2026-06-21T19:40:00Z");
const PALE = {top: "#ffe8d0", bottom: "#fffaf0"};
const DARK = {top: "#101820", bottom: "#283038"};
const LOOKS = {
  noon: tones(NOON, 52.5, 13.4), dusk: tones(DUSK, 52.5, 13.4), night: tones(NIGHT, 52.5, 13.4),
  "a light page": tones(NIGHT, 52.5, 13.4, PALE), "a dark page": tones(NOON, 52.5, 13.4, DARK),
};
const TALL = Array.from({length: 360}, (_, azimuth) => Math.round(100 * (22 + 9 * Math.sin(azimuth / 9) + 6 * Math.sin(azimuth / 4))) / 100);
const WALLED = Array.from({length: 360}, (_, azimuth) => (azimuth > 100 && azimuth < 260 ? 55 : 0));
const layered = (relief) => ({...terrain({profile: null, ridges: RIDGES}, relief), map: null});
const single = (profile, relief) => ({...terrain({profile, ridges: null}, relief), map: null});
const sum = (color) => color[0] + color[1] + color[2];
const apart = (first, second) => sum(first.map((value, index) => Math.abs(value - second[index])));

function painted(land, look, sight) {
  const {log, paint} = recorder();
  paintGround(paint, sight, place(sight, 0, sight.view.azimuth), look, land);
  return fills(log);
}

test("the library's ridges come far to near, and their highest edge is the skyline everything hides behind", async () => {
  const drawn = [];
  const landscape = new Landscape(() => drawn.push(true));
  const region = landscape.at("/tiles", BERLIN, ["skyline"]);
  assert.equal(region.profile, null, "flat until the library answers");
  await until(() => drawn.length);
  assert.deepEqual(region.ridges.map(({from, to}) => [from, to]), RIDGES.map(({from, to}) => [from, to]));
  assert.deepEqual(region.profile, SKYLINE);
  const [, , , , near] = region.ridges;
  assert.deepEqual(near.angles, RIDGES[4].angles, "nothing stands in front of the nearest ridge");
  landscape.close();
});

test("a retry whose hills fail keeps the hills that were drawn", async (t) => {
  t.mock.method(console, "warn", () => null);
  const tiles = {broken: false};
  const landscape = new Landscape(() => null);
  const first = landscape.at(tiles, BERLIN, ["skyline"], 2);
  await until(() => first.profile);
  const sight = lens(VIEW, SIZE.width, SIZE.height);
  painted(first, LOOKS.noon, sight);
  tiles.broken = true;
  first.retry = Date.now();
  const second = landscape.at(tiles, BERLIN, ["skyline"], 2);
  assert.notEqual(second, first);
  assert.equal(second.profile, first.profile, "taken over as they were drawn, not worked out anew");
  assert.equal(second.ridges, first.ridges);
  painted(second, LOOKS.noon, sight);
  assert.equal(second.traced, first.traced, "nor traced anew");
  await until(() => landscape.failed.length);
  assert.deepEqual(landscape.failed, ["skyline"]);
  assert.deepEqual(second.profile, first.profile);
  landscape.close();
});

test("an answer of the library that lacks a ridge, a distance or an angle is a failure, not flat ground", async () => {
  const [{from, to, angles}, ...others] = RIDGES;
  const answered = (answer) => hillsOf({ridges: () => Promise.resolve(answer)}, {});
  assert.deepEqual((await answered(RIDGES)).ridges, RIDGES);
  for (const broken of [{to, angles}, {from, angles}, {from, to}, {from, to, angles: angles.slice(1)}, {from, to, angles: angles.with(7, null)}]) {
    await assert.rejects(answered([broken, ...others]), TypeError);
  }
  for (const answer of [undefined, null, [], others]) {
    await assert.rejects(answered(answer), TypeError);
  }
});

test("a landscape without a ridge is flat", () => {
  assert.deepEqual(terrain(FLAT, 3), {profile: null, ridges: null});
});

test("the drawing covers exactly what the ridge hides, wherever the view looks, also straight up between high hills", () => {
  for (const angles of [SKYLINE, TALL, WALLED, Array(360).fill(0), Array(360).fill(-90)]) {
    for (const altitude of [-90, -80, -45, 0, 45, 60, 80, 90]) {
      for (const [azimuth, fov, width, height] of [[0, 90, 1280, 720], [137.3, 180, 1280, 720], [359.5, 90, 390, 844]]) {
        const sight = lens({...EXPLORE, azimuth, altitude, fov}, width, height);
        const shapes = outline(sight, angles);
        for (let step = 0; step < 600; step += 1) {
          const spot = {x: ((step % 30) + 0.5) * (width / 30), y: (Math.floor(step / 30) + 0.5) * (height / 20)};
          const {alt, az} = unplace(sight, spot.x, spot.y);
          const over = alt - ridge(angles, az);
          if (Math.abs(over) > 0.6) {
            assert.equal(covers(shapes, spot), over < 0, `${over.toFixed(1)}° over the ridge, view ${azimuth}/${altitude}/${fov}, ${width} wide`);
          }
        }
      }
    }
  }
});

test("a window that shows more than a full turn has its ground up to both sides", () => {
  const [width, height] = [3440, 1440];
  for (const azimuth of [0, 113.1, 205.5, 324.5]) {
    for (const altitude of [40, 79.5, 81.9, 88]) {
      const sight = lens({...EXPLORE, azimuth, altitude, fov: 180}, width, height);
      const shapes = outline(sight, SKYLINE);
      for (const x of [2, 40, width / 2, width - 40, width - 2]) {
        for (let y = 5; y < height; y += 50) {
          const {alt, az} = unplace(sight, x, y);
          const over = alt - ridge(SKYLINE, az);
          if (Math.abs(over) > 0.6) {
            assert.equal(covers(shapes, {x, y}), over < 0, `${over.toFixed(1)}° over the ridge at ${x}/${y}, view ${azimuth}/${altitude}`);
          }
        }
      }
    }
  }
});

test("each ridge is painted behind the nearer one, closer to the colour and the light of the sky the farther it is, at every hour and on light and dark pages", () => {
  const sight = lens(VIEW, SIZE.width, SIZE.height);
  for (const [name, look] of Object.entries(LOOKS)) {
    const layers = painted(layered(1), look, sight);
    assert.equal(layers.length, RIDGES.length);
    const away = layers.map(({ink}) => apart(look.bottom, rgb(ink[0])));
    const light = layers.map(({ink}) => Math.abs(luminance(rgb(ink[0])) - luminance(look.bottom)));
    for (let index = 1; index < layers.length; index += 1) {
      assert.ok(away[index] > away[index - 1], `${name}: ridge ${index} is ${away[index]} away from the sky, the one behind it ${away[index - 1]}`);
      assert.ok(light[index] > light[index - 1], `${name}: ridge ${index} stands out more than the one behind it`);
    }
    assert.ok(away[0] > 5, `${name}: the farthest ridge still stands out from the sky`);
  }
});

test("a ridge right before the visitor has the colour of the ground, and none ever dissolves in the sky", () => {
  const sight = lens(VIEW, SIZE.width, SIZE.height);
  const at = (from, to) => ({...terrain({profile: null, ridges: [{from, to, angles: SKYLINE}]}, 1), map: null});
  for (const look of Object.values(LOOKS)) {
    const [ground] = painted(single(SKYLINE, 1), look, sight);
    assert.deepEqual(painted(at(0, 0), look, sight)[0].ink, ground.ink);
    const [{ink}] = painted(at(1e6, Infinity), look, sight);
    assert.ok(apart(rgb(ink[0]), look.bottom) > 5);
  }
});

test("the hills are green, brighter by day than at night, and never sink into the sky, however high the sun stands", () => {
  const at = (altitude) => ({...skyAt(altitude), ...textFor(...Object.values(skyAt(altitude))), altitude, custom: false});
  for (let altitude = 60; altitude >= -30; altitude -= 0.5) {
    const look = at(altitude);
    const [red, green, blue] = soil(look, 0, 0);
    assert.ok(green > red && green > blue, `${altitude}°: ${css([red, green, blue])}`);
    assert.ok(apart([red, green, blue], look.bottom) > 30, `${altitude}°: ${css([red, green, blue])} before ${css(look.bottom)}`);
  }
  assert.ok(luminance(soil(at(30), 0, 0)) > 4 * luminance(soil(at(-20), 0, 0)));
});

test("the text colour of the page keeps 4.5:1 on the ground at every height of it, also where the hills reach up to 45 degrees", () => {
  const steep = {...terrain({profile: null, ridges: RIDGES.map(({from, to}, band) => ({from, to, angles: Array(360).fill(45 - 9 * band)})).reverse().map((layer, band, all) => ({...layer, angles: all[all.length - 1 - band].angles}))}, 1), map: null};
  const sight = lens({...VIEW, fov: 120}, SIZE.width, SIZE.height);
  for (let minutes = 0; minutes < 1440; minutes += 10) {
    for (const colors of [undefined, PALE, DARK]) {
      const look = tones(NOON + minutes * 60000, 52.5, 13.4, colors);
      for (const land of [steep, layered(1), layered(3), single(Array(360).fill(45), 1)]) {
        for (const {ink} of painted(land, look, sight)) {
          const [crest, foot] = ink.map(rgb);
          for (let share = 0; share <= 1; share += 0.05) {
            const ground = crest.map((value, index) => value + (foot[index] - value) * share);
            assert.ok(contrast(ground, look.text) >= 4.5, `${minutes} minutes after noon, ${css(ground)} under ${css(look.text)}`);
          }
        }
      }
    }
  }
});

test("behind a compass letter lies the colour of the very ridge that is drawn there", () => {
  const sight = lens({...DESK, azimuth: 180, fov: 90}, SIZE.width, SIZE.height);
  const low = place(sight, 0, 180);
  for (const land of [layered(1), layered(3), single(TALL, 2)]) {
    const layers = painted(land, LOOKS.noon, sight);
    const back = backdrop({...sceneOf({view: sight.view, bare: false, ...SIZE, land}), air: () => [1, 2, 3]}, low, LOOKS.noon, null);
    const seen = new Set();
    for (let x = 7; x < SIZE.width; x += 13) {
      for (let y = 5; y < low.y - 1; y += 3) {
        const top = layers.findLast(({shapes}) => covers(shapes, {x, y}));
        const near = [-1.5, 1.5].some((step) => layers.findLast(({shapes}) => covers(shapes, {x, y: y + step})) !== top);
        if (!near) {
          assert.equal(css(back({x, y})), top ? top.ink[0] : css([1, 2, 3]), `at ${x}/${y}`);
          seen.add(top);
        }
      }
    }
    assert.ok(seen.size >= Math.min(layers.length, 3), `${seen.size} colours stood behind the letters`);
  }
});

test("without ridges and at the true height the ground is one shape along the horizon", () => {
  for (const profile of [null, SKYLINE]) {
    const land = single(profile, 1);
    assert.equal(land.profile, profile);
    for (const view of [VIEW, {...EXPLORE, azimuth: 30, altitude: 20}]) {
      const sight = lens(view, SIZE.width, SIZE.height);
      const drawn = painted(land, LOOKS.noon, sight);
      const edge = horizon(sight, 96, profile).map(({x, y}) => ({x, y}));
      assert.equal(drawn.length, 1);
      assert.deepEqual(drawn[0].shapes[0].slice(0, edge.length), edge);
      assert.equal(drawn[0].shapes[0].length, edge.length + 2);
    }
  }
});

test("a page with a sky of its own gets no green ground, but one darker than that sky and darker still downwards", () => {
  for (const look of [LOOKS["a light page"], LOOKS["a dark page"]]) {
    const [crest, foot] = [soil(look, 0, 0), soil(look, 1, 0)];
    assert.ok([crest, foot].every(([red, green, blue]) => green <= Math.max(red, blue)), `${css(crest)} and ${css(foot)}`);
    assert.ok(luminance(look.bottom) > luminance(crest) && luminance(crest) > luminance(foot));
  }
});

test("relief makes every hill that many times as high, never sinks one, keeps their order and never reaches the zenith", () => {
  const height = (angle) => Math.tan((angle * Math.PI) / 180);
  for (const relief of [1.5, 2, 3]) {
    const {profile} = single(TALL, relief);
    TALL.forEach((angle, azimuth) => assert.ok(Math.abs(height(profile[azimuth]) - relief * height(angle)) < 1e-9, `${angle}° at ${relief}`));
    const steps = [-40, -0.4, 0, 0.1, 5, 30, 60, 89];
    const raised = single(Array.from({length: 360}, (_, azimuth) => steps[azimuth % steps.length]), relief).profile.slice(0, steps.length);
    assert.deepEqual(raised.slice(0, 3), steps.slice(0, 3), "what lies below the eye stays there");
    assert.ok(raised.every((angle, index) => index === 0 || (angle > raised[index - 1] && angle < 90)), raised.join());
  }
});

test("raised hills hide what they cover: no star or planet shines through, none over them is missing, and each compass letter stands on the raised edge", () => {
  const view = {azimuth: 200, altitude: 10, fov: 100, anchor: 0.5, square: true};
  const layers = {paths: [], planets: ["saturn", "jupiter", "mars", "venus", "mercury"], daystars: false, figures: null};
  const scene = (land, bare) => {
    const {log, paint} = recorder();
    const drawn = paintSky(paint, {ms: NIGHT, where: BERLIN, look: LOOKS.night, view, turned: true, bare, guest: false, ...SIZE, land, layers, front: paint});
    return {bodies: [...drawn.stars, ...drawn.planets], letters: log.filter(([name]) => name === "fillText"), ground: fills(log).filter(({ink}) => Array.isArray(ink)).at(-1)};
  };
  const all = scene({...FLAT}, true).bodies;
  const sight = lens(view, SIZE.width, SIZE.height);
  const over = (land) => all.filter(({x, y}) => {
    const {alt, az} = unplace(sight, x, y);
    return alt > ridge(land.profile, az) + 0.5;
  }).map(({index}) => index);
  const seen = [1, 2, 3].map((relief) => {
    const land = single(TALL, relief);
    const {bodies, letters, ground} = scene(land, false);
    assert.deepEqual(bodies.map(({index}) => index), over(land));
    if (relief > 1) {
      assert.ok(bodies.every((body) => !covers(ground.shapes, body)));
    }
    for (const [, label, x, y] of letters) {
      const azimuth = COMPASS.indexOf(label) * 45;
      const spot = place(sight, ridge(land.profile, azimuth), azimuth);
      assert.deepEqual([x, y], [spot.x, spot.y + 16]);
    }
    return bodies.length;
  });
  assert.ok(seen[0] > seen[1] && seen[1] > seen[2] && seen[2] > 0, seen.join());
});

function watched() {
  let reads = 0;
  const watch = (angles) => new Proxy(angles, {get: (target, name) => ((reads += 1), target[name])});
  const land = layered(1);
  land.ridges = land.ridges.map((layer) => ({...layer, angles: watch(layer.angles)}));
  const cost = (view, width) => {
    reads = 0;
    painted(land, LOOKS.noon, lens(view, width, SIZE.height));
    return reads;
  };
  return {land, cost};
}

test("a view that turns looks at all angles of its ridges for the first picture only", () => {
  const {land, cost} = watched();
  assert.ok(cost(VIEW, 1280) >= 360 * land.ridges.length);
  for (const azimuth of [180.4, 181, 250, -20]) {
    const reads = cost({...VIEW, azimuth}, 1280);
    assert.ok(reads < 10 * land.ridges.length, `${reads} looks at ${land.ridges.length} ridges on the way to ${azimuth}°`);
  }
});

test("a standing view traces its ridges once, and a turn, a new size or other hills trace them anew", () => {
  const {land, cost} = watched();
  assert.ok(cost(VIEW, 1280) > 0);
  assert.equal(cost(VIEW, 1280), 0, "the second frame looks at no angle");
  assert.ok(cost({...VIEW, azimuth: 181}, 1280) > 0);
  assert.ok(cost({...VIEW, azimuth: 181}, 1000) > 0);
  land.ridges = land.ridges.slice(1);
  assert.ok(cost({...VIEW, azimuth: 181}, 1000) > 0);
});

test("another height asks the library for nothing and is worked out once, not for every picture", async () => {
  const drawn = [];
  const landscape = new Landscape(() => drawn.push(true));
  const at = (relief) => landscape.at("/tiles", BERLIN, ["skyline"], relief);
  const region = at(1);
  await until(() => drawn.length);
  const {profile} = region;
  assert.equal(at(2), region, "the same region, so no tile is loaded again");
  const raised = region.profile;
  assert.ok(raised.every((angle, azimuth) => (profile[azimuth] > 0 ? angle > profile[azimuth] : angle === profile[azimuth])));
  at(2);
  assert.equal(region.profile, raised);
  assert.deepEqual(at(1).profile, profile, "back at the true height");
  assert.equal(drawn.length, 1);
  landscape.close();
  const early = landscape.at("/tiles", BERLIN, ["skyline"], 2);
  assert.equal(early.profile, null, "chosen before the hills are there");
  await until(() => early.profile);
  assert.deepEqual(early.profile, raised);
  landscape.close();
});
