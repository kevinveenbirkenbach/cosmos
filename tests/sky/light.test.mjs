import {mock, test} from "node:test";
import assert from "node:assert/strict";
import {centuries, horizontal, precess, sidereal, star, starsAbove, starsAt, tones} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {wrap} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/math.js";
import {skyPaths} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {segments, terrain} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {behind, groundAt, lens, paintMap, paintSky, sceneOf, unplace} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {recorder} from "../fixtures/canvas.mjs";

const NIGHT = Date.parse("2026-12-21T21:00:00Z");
const MOMENTS = [NIGHT, Date.parse("1911-03-02T05:06:07Z"), Date.parse("2350-07-01T12:00:00Z")];
const PLACES = [{latitude: 52.5, longitude: 13.4}, {latitude: -33.9, longitude: 151.2}, {latitude: 90, longitude: 0}, {latitude: 0, longitude: -179.9}];
const TRIGONOMETRY = ["sin", "cos", "tan", "asin", "atan2"];
const HILLS = Float64Array.from({length: 360}, (_, azimuth) => 4 + 3 * Math.sin(azimuth / 9));

function counted(run) {
  const spies = TRIGONOMETRY.map((name) => mock.method(Math, name));
  try {
    run();
    return spies.reduce((sum, spy) => sum + spy.mock.callCount(), 0);
  } finally {
    spies.forEach((spy) => spy.mock.restore());
  }
}

function plainStar(entry, ms, {latitude, longitude}) {
  const now = precess(entry[0], entry[1], centuries(ms));
  return {...horizontal(sidereal(ms) + longitude - now.ra, now.dec, latitude), mag: entry[2]};
}

test("wrap gives bit for bit what two remainders give, on both sides of every turn", () => {
  const plain = (deg) => ((deg % 360) + 360) % 360;
  const steps = [0, 5e-324, 1e-20, 5e-14, 1e-9, 0.1, 89.9, 180];
  const turns = [-1080, -720, -360, 0, 360, 720, 1080].flatMap((turn) => steps.flatMap((step) => [turn + step, turn - step]));
  const edges = [-0, 359.99999999999994, -359.99999999999994, 1e9, -1e9, NaN, Infinity];
  [...turns, ...edges].forEach((deg) => assert.ok(Object.is(wrap(deg), plain(deg)), `${deg}: ${wrap(deg)} is not ${plain(deg)}`));
});

test("every star stands bit for bit where turning it alone puts it, at any moment and place", () => {
  for (const ms of MOMENTS) {
    for (const {latitude, longitude} of PLACES) {
      const locate = starsAt(ms, latitude, longitude);
      DATA.stars.forEach((entry) => assert.deepEqual(locate(entry), plainStar(entry, ms, {latitude, longitude})));
    }
  }
  assert.deepEqual(star(DATA.stars[0], NIGHT, 52.5, 13.4), plainStar(DATA.stars[0], NIGHT, PLACES[0]));
});

test("the stars left out below the horizon are all hidden, behind hills too, and no other star is missing", () => {
  for (const [profile, lowest] of [[null, 0.5], [HILLS, Math.min(...HILLS) + 0.5]]) {
    for (const ms of MOMENTS) {
      for (const {latitude, longitude} of PLACES) {
        const above = starsAbove(lowest, ms, {latitude, longitude});
        for (const entry of DATA.stars) {
          const {alt, az} = plainStar(entry, ms, {latitude, longitude});
          assert.ok(above(entry) || behind(profile, alt, az), `the star at ${alt}° is missing`);
        }
      }
    }
  }
});

test("a picture holds every star above its ridge, over flat land, behind hills and without a horizon", () => {
  const [size, view] = [{width: 1280, height: 800}, {azimuth: 200, altitude: 5, fov: 100, anchor: 0.5, square: true}];
  for (const [profile, bare] of [[null, false], [HILLS, false], [null, true]]) {
    const land = {profile, map: null};
    const {at, dim, inside, reach} = sceneOf({view, bare, ...size, land});
    const wanted = DATA.stars.flatMap((entry, index) => {
      const {alt, az} = plainStar(entry, NIGHT, PLACES[0]);
      const point = at(alt, az);
      return (bare || !behind(profile, alt, az)) && Math.abs(point.lon) <= reach && inside(point, 4) ? [index] : [];
    });
    const {log, paint} = recorder();
    const drawn = paintSky(paint, {ms: NIGHT, where: PLACES[0], look: tones(NIGHT, 52.5, 13.4), view, turned: true, bare, guest: false, ...size, land, front: paint});
    assert.ok(wanted.length > 50, "the view holds stars");
    assert.deepEqual(drawn.stars.map(({index}) => index), wanted);
    const [, , upper] = log.find(([name]) => name === "createLinearGradient");
    assert.ok(upper <= at(90, view.azimuth).y, "the sky changes its colour all the way up to the zenith");
    assert.deepEqual([dim(5), dim(-5) < 1], [1, bare], "without a horizon what stands below it is fainter");
  }
});

test("placing a star costs at most thirteen angles and leaving one out three, the moment and the place none", () => {
  const {latitude, longitude} = PLACES[0];
  const [locate, above] = [starsAt(NIGHT, latitude, longitude), starsAbove(0.5, NIGHT, PLACES[0])];
  assert.ok(counted(() => locate(DATA.stars[0])) <= 13);
  assert.ok(counted(() => above(DATA.stars[0])) <= 3);
});

test("a drawn path projects each of its points once and asks for its height once", () => {
  const view = {azimuth: 200, altitude: 20, fov: 90, anchor: 0.5, square: true};
  const scene = sceneOf({view, bare: true, width: 1280, height: 800, land: {profile: HILLS, map: null}});
  const [path] = skyPaths({paths: ["moon"], span: "day", picked: null}, NIGHT, PLACES[0], true);
  const [at, clearance] = [mock.fn(scene.at), mock.fn(scene.clearance)];
  assert.ok(segments(path, {...scene, at, clearance}, NIGHT).length > 0);
  assert.equal(at.mock.callCount(), path.points.length);
  assert.ok(clearance.mock.callCount() <= path.points.length);
});

class Picture {
  constructor(width, height) {
    Object.assign(this, {width, height, data: new Uint8ClampedArray(width * height * 4)});
  }
}

const MAP = new Picture(64, 64);
MAP.data.forEach((_, index) => (MAP.data[index] = (index * 37) % 251));

let shown = null;

function laidMap(sight, land) {
  globalThis.ImageData = Picture;
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      Object.assign(this, {width, height});
    }

    getContext() {
      return {putImageData: (image) => (shown = image)};
    }
  };
  paintMap({drawImage: () => null}, sight, land);
  return shown;
}

function plainMap(sight, map, profile) {
  const image = new Picture(Math.ceil(sight.width / 2), Math.ceil(sight.height / 2));
  for (let row = 0; row < image.height; row += 1) {
    for (let column = 0; column < image.width; column += 1) {
      const {alt, az} = unplace(sight, (column + 0.5) * 2, (row + 0.5) * 2);
      const spot = groundAt(profile, alt, az, map.width);
      const from = spot ? (Math.min(map.height - 1, Math.floor(spot.v)) * map.width + Math.min(map.width - 1, Math.floor(spot.u))) * 4 : 0;
      image.data.set(spot ? map.data.subarray(from, from + 4) : [0, 0, 0, 0], (row * image.width + column) * 4);
    }
  }
  return image;
}

test("the laid map holds the same pixels as one looked up point by point, flat or behind hills", () => {
  const views = [{azimuth: 10, altitude: -40, fov: 90, anchor: 0.5, square: true}, {azimuth: 180, altitude: 0, fov: 180, anchor: 0.86}, {azimuth: 300, altitude: -90, fov: 60, anchor: 0.5, square: true}];
  for (const view of views) {
    for (const profile of [null, HILLS]) {
      const sight = lens(view, 121, 87);
      assert.deepEqual(laidMap(sight, {map: MAP, profile}).data, plainMap(sight, MAP, profile).data);
    }
  }
});

test("looking up between raised hills, the laid map covers the hills up to their edge on every side", () => {
  for (const [altitude, fov] of [[70, 180], [90, 140], [90, 180]]) {
    const land = {...terrain({profile: HILLS, ridges: null}, 3), map: MAP};
    const sight = lens({azimuth: 0, altitude, fov, anchor: 0.5, square: true}, 160, 90);
    const [laid, plain] = [laidMap(sight, land).data, plainMap(sight, MAP, land.profile).data];
    assert.ok(plain.some((value) => value > 0));
    assert.deepEqual(laid, plain, `view ${altitude}/${fov}`);
  }
});

test("a standing view lays its map once, and a turn, other hills or another map lay it anew", () => {
  const view = {azimuth: 10, altitude: -40, fov: 90, anchor: 0.5, square: true};
  const [standing, turned] = [lens(view, 120, 80), lens({...view, azimuth: 11}, 120, 80)];
  const land = {map: MAP, profile: HILLS};
  const lay = (sight) => counted(() => laidMap(sight, land));
  assert.ok(lay(standing) > 1000);
  assert.equal(lay(lens(view, 120, 80)), 0);
  assert.ok(lay(turned) > 1000);
  land.profile = null;
  assert.ok(lay(turned) > 1000);
  land.map = new Picture(64, 64);
  assert.ok(lay(turned) > 1000);
  assert.equal(lay(turned), 0);
});
