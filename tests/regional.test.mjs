import {test} from "node:test";
import assert from "node:assert/strict";
import {Landscape, REGION_RETRY_MS, backdrop, behind, groundAt, horizon, lens, place, ridge, unplace} from "../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {TILE, destination, project, tilesAround, zoomFor} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js";

const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-6, `${label}: ${actual} is not ${expected}`);
const peak = (degrees, at) => Array.from({length: 360}, (_, azimuth) => (azimuth === at ? degrees : 0));
const LOOK = {fov: 90, anchor: 0.5, square: true};

test("the ridge interpolates the profile between whole degrees and wraps past north", () => {
  const profile = peak(5, 90);
  profile[359] = 4;
  near(ridge(profile, 90), 5, "on the peak");
  near(ridge(profile, 89.5), 2.5, "half a degree before it");
  near(ridge(profile, 450), 5, "a full turn later");
  near(ridge(profile, 359.5), 2, "between 359 and 0");
  near(ridge(null, 90), 0, "without a profile the horizon is flat");
});

test("a 5 degree peak at east raises the ground edge to the drawn position of altitude 5", () => {
  const sight = lens({...LOOK, azimuth: 90, altitude: 0}, 800, 800);
  const raised = horizon(sight, 360, peak(5, 90)).find((spot) => Math.abs(spot.x - sight.cx) < 1e-6);
  near(raised.y, place(sight, 5, 90).y, "edge at east");
  assert.ok(raised.y < place(sight, 0, 90).y, "the raised edge is drawn above the flat horizon");
});

test("a star at 3 degrees behind a 5 degree ridge is hidden, the same star over flat land is not", () => {
  const profile = peak(5, 90);
  assert.equal(behind(profile, 3, 90), true);
  assert.equal(behind(profile, 3, 270), false);
  assert.equal(behind(null, 0.4, 90), true);
});

test("the ground maps the nadir to the place and the ridge to the map's edge, north up in the image, sky to nothing", () => {
  const profile = peak(5, 90);
  const nadir = groundAt(profile, -90, 0, 512);
  near(nadir.u, 256, "nadir u");
  near(nadir.v, 256, "nadir v");
  const north = groundAt(profile, 0, 0, 512);
  near(north.u, 256, "north u");
  near(north.v, 1, "north v stays inside the drawn disc");
  const east = groundAt(profile, 5, 90, 512);
  near(east.u, 511, "east u at the ridge stays inside the drawn disc");
  near(east.v, 256, "east v at the ridge");
  const south = groundAt(null, -45, 180, 512);
  near(south.v, 383.5, "half way up is half way to the edge");
  assert.equal(groundAt(profile, 5.5, 90, 512), null);
  assert.equal(groundAt(profile, 0.5, 270, 512), null);
});

test("unplace turns a screen point back into the direction place drew there", () => {
  for (const view of [{...LOOK, azimuth: 30, altitude: 10}, {...LOOK, azimuth: 200, altitude: -70}, {altitude: 0, fov: 180, anchor: 0.86, azimuth: 180}]) {
    const sight = lens(view, 1280, 720);
    for (const [alt, az] of [[-40, view.azimuth + 20], [5, view.azimuth - 30], [-85, view.azimuth]]) {
      const spot = place(sight, alt, az);
      const back = unplace(sight, spot.x, spot.y);
      near(back.alt, alt, `alt of ${alt}/${az}`);
      near(((back.az - az) % 360 + 540) % 360 - 180, 0, `az of ${alt}/${az}`);
    }
  }
});

test("looking straight down while facing north puts the map's north ahead and its east to the right", () => {
  const sight = lens({...LOOK, azimuth: 0, altitude: -90}, 800, 800);
  const below = groundAt(null, unplace(sight, sight.cx, sight.cy).alt, 0, 512);
  near(below.u, 256, "the centre shows the place");
  near(below.v, 256, "the centre shows the place");
  const ahead = unplace(sight, sight.cx, sight.cy - 100);
  const right = unplace(sight, sight.cx + 100, sight.cy);
  near(ahead.az, 0, "ahead is north");
  near(right.az, 90, "right is east");
  const north = groundAt(null, ahead.alt, ahead.az, 512);
  assert.ok(Math.abs(north.u - 256) < 1e-6 && north.v < 256, "ahead samples the map above its centre");
});

test("at most 16 tiles hold everything within 25 km, at every latitude a map has and across the date line", () => {
  for (let latitude = -84; latitude <= 84; latitude += 7) {
    for (const longitude of [0, 13.4, 179.99]) {
      const zoom = zoomFor(latitude);
      const tiles = tilesAround(latitude, longitude, zoom);
      assert.ok(tiles.length <= 16, `${tiles.length} tiles at ${latitude}/${longitude}`);
      for (let bearing = 0; bearing < 360; bearing += 45) {
        const edge = destination(latitude, longitude, bearing, 25000);
        const {x, y} = project(edge.latitude, edge.longitude, zoom);
        assert.ok(tiles.some((tile) => tile.x === Math.floor(x / TILE) && tile.y === Math.floor(y / TILE)), `${bearing} degrees from ${latitude}/${longitude}`);
      }
    }
  }
});

const WHERE = {latitude: 52.5, longitude: 13.4};
const SEA_LEVEL = {width: 1, height: 1, data: new Uint8ClampedArray([128, 0, 0, 255])};

function warnings(t) {
  const waiting = [];
  t.mock.method(console, "warn", () => waiting.shift()?.());
  return () => new Promise((resolve) => waiting.push(resolve));
}

test("a failed regional load fetches its tiles again after the retry delay instead of staying blank for the session", async (t) => {
  const warned = warnings(t);
  let calls = 0;
  const offline = () => {
    calls += 1;
    return Promise.reject(new Error("tile service unreachable"));
  };
  const landscape = new Landscape(() => null);
  let failure = warned();
  const first = landscape.at(offline, WHERE, ["skyline"]);
  await failure;
  assert.ok(first.retry > Date.now() && first.retry <= Date.now() + REGION_RETRY_MS);
  assert.ok(Math.abs(first.retry - Date.now() - 60_000) < 1000, "the delay is a minute");
  assert.equal(landscape.at(offline, WHERE, ["skyline"]), first, "within the delay the failed region is kept, so no frame hammers the tile service");
  const before = calls;
  first.retry = Date.now();
  failure = warned();
  assert.notEqual(landscape.at(offline, WHERE, ["skyline"]), first, "after the delay the region loads again");
  await failure;
  assert.ok(calls > before, "the retry fetched the tiles again");
  landscape.at(offline, WHERE, []);
});

test("a failed map keeps the loaded skyline and asks for a redraw once the retry delay is over", async (t) => {
  const warned = warnings(t);
  const timers = t.mock.timers;
  timers.enable({apis: ["setTimeout"]});
  const mapDown = (name) => (name === "map" ? Promise.reject(new Error("map tiles answer 503")) : Promise.resolve(SEA_LEVEL));
  let draws = 0;
  const landscape = new Landscape(() => {
    draws += 1;
  });
  const failure = warned();
  const region = landscape.at(mapDown, WHERE, ["skyline", "map"]);
  await failure;
  assert.equal(region.profile.length, 360, "the skyline that loaded is drawn");
  assert.equal(region.map, null);
  const drawn = draws;
  timers.tick(REGION_RETRY_MS);
  assert.equal(draws, drawn + 1, "the retry delay ends in a redraw, so a page with a fixed time retries too");
  landscape.at(mapDown, WHERE, []);
});

test("a retry keeps the drawn skyline while it loads, and closing the landscape aborts it", async (t) => {
  const warned = warnings(t);
  const mapDown = (name) => (name === "map" ? Promise.reject(new Error("map tiles answer 503")) : Promise.resolve(SEA_LEVEL));
  const landscape = new Landscape(() => null);
  let failure = warned();
  const first = landscape.at(mapDown, WHERE, ["skyline", "map"]);
  await failure;
  first.retry = Date.now();
  failure = warned();
  const second = landscape.at(mapDown, WHERE, ["skyline", "map"]);
  assert.notEqual(second, first);
  assert.equal(second.profile, first.profile, "the hills stay drawn while the retry loads");
  await failure;
  assert.equal(second.profile.length, 360);
  landscape.close();
  assert.equal(second.abort.signal.aborted, true, "a removed sky stops retrying");
});

test("a load still in flight when the landscape closes neither redraws nor schedules a retry", async (t) => {
  t.mock.timers.enable({apis: ["setTimeout"]});
  let release;
  const pending = new Promise((resolve, reject) => {
    release = () => reject(new Error("tile service unreachable"));
  });
  pending.catch(() => null);
  const slow = () => pending;
  let draws = 0;
  const landscape = new Landscape(() => {
    draws += 1;
  });
  const region = landscape.at(slow, WHERE, ["skyline"]);
  await new Promise((resolve) => setImmediate(resolve));
  landscape.close();
  release();
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(REGION_RETRY_MS);
  assert.equal(draws, 0, "a removed sky is not repainted");
  assert.equal(region.retry, Infinity, "no retry is scheduled for a closed landscape");
});

test("a failed layer is reported by its name until it loads, changes or closes", async (t) => {
  t.mock.method(console, "warn", () => null);
  const waiting = [];
  const told = () => new Promise((resolve) => waiting.push(resolve));
  let broken = true;
  const tiles = (name) => (name === "map" && broken ? Promise.reject(new Error("map tiles answer 404")) : Promise.resolve(SEA_LEVEL));
  const landscape = new Landscape(() => null, () => waiting.shift()?.());
  assert.deepEqual(landscape.failed, []);
  let report = told();
  const region = landscape.at(tiles, WHERE, ["skyline", "map"]);
  await report;
  assert.deepEqual(landscape.failed, ["map"], "the hills arrived, the map did not");
  region.retry = Date.now();
  report = told();
  landscape.at(tiles, WHERE, ["skyline", "map"]);
  assert.deepEqual(landscape.failed, ["map"], "a retry on its way does not clear the report");
  await report;
  report = told();
  landscape.at(tiles, WHERE, ["map"]);
  assert.deepEqual(landscape.failed, [], "another set of layers starts without a report");
  await report;
  assert.deepEqual(landscape.failed, ["map"]);
  landscape.at(tiles, WHERE, []);
  assert.deepEqual(landscape.failed, [], "switched off, nothing is missing");
});

test("behind a label lies the sky above the ridge, the ground below it, and the map where one is drawn", () => {
  const sight = lens({azimuth: 180, altitude: 0, fov: 90, anchor: 0.5, square: true}, 1280, 720);
  const look = {top: [60, 130, 220], bottom: [175, 205, 240], text: [0, 0, 0], altitude: 30, custom: false};
  const [air, low] = [[1, 2, 3], place(sight, 0, 180)];
  const scene = {sight, profile: Array(360).fill(5), bare: false, air: () => air};
  const [above, below] = [place(sight, 6, 180), place(sight, 4, 180)];
  const plain = backdrop(scene, low, look, null);
  assert.deepEqual(plain(above), air);
  assert.ok(plain(below).every((value, at) => value < look.bottom[at]), "the ground is darker than the sky at its edge");
  assert.deepEqual(backdrop({...scene, bare: true}, low, look, null)(below), air, "without a horizon there is only sky");
  const map = {width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255)};
  assert.deepEqual(backdrop(scene, low, look, map)(below), [255, 255, 255]);
  const empty = {...map, data: new Uint8ClampedArray(64)};
  assert.deepEqual(backdrop(scene, low, look, empty)(below), plain(below), "a hole in the map shows the ground");
});
