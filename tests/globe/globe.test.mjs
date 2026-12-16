import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {STAGES, daylight, globePoint, globeSpot, gridOf, gridShare, landAt, moon, subsolar, sun, zonePlace} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {LAND} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/land.js";
import {LIGHTS} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/lights.js";
import {GLOBE, globeAction, globeCentre, globeMarks, globeShare, globeSize, globeTable, paintMarks, repaintDelay, shade, sunView, turn} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/globe/model.js";
import {recorder} from "../fixtures/canvas.mjs";

const RAD = Math.PI / 180;
const at = (text) => Date.parse(text);
const near = (actual, expected, delta, label) => assert.ok(Math.abs(actual - expected) <= delta, `${label}: ${actual} is not within ${delta} of ${expected}`);
const bearing = (degrees) => ((degrees % 360) + 360) % 360;
const turned = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const vector = ({latitude, longitude}) => [Math.cos(latitude * RAD) * Math.cos(longitude * RAD), Math.cos(latitude * RAD) * Math.sin(longitude * RAD), Math.sin(latitude * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const between = (a, b) => {
  const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return Math.atan2(Math.hypot(...cross), dot(a, b));
};
const normalAt = (table, edge, row, column) => Array.from(table.subarray((row * edge + column) * 5, (row * edge + column) * 5 + 3));
const COARSE = gridOf(DATA.land, 180, 90, 1);
const FINE = gridOf(LAND.cells, LAND.width, LAND.height, LAND.depth);
const LIT = gridOf(LIGHTS.cells, LIGHTS.width, LIGHTS.height, LIGHTS.depth);
const level = (grid, latitude, longitude) => grid.cells[Math.floor(90 - latitude) * grid.width + Math.floor(longitude + 180)];
const PLACES = [[52.5, 13.4], [-0.2, -78.5], [69.6, 18.9], [-18.1, 178.4], [-77.8, 166.7]].map(([latitude, longitude]) => ({latitude, longitude}));
const BERLIN = {latitude: 52.5, longitude: 13.4, view: "place"};
const INSTANTS = ["2026-06-21T11:10:00Z", "2026-03-20T14:00:00Z", "2026-12-21T21:00:00Z"].map(at);
const MODEL = new URL("../../ansible/roles/web-app-cst-cosmos/files/javascript/globe/model.js", import.meta.url);

test("gridOf unpacks DATA.land to the cells landAt reads", () => {
  assert.equal(COARSE.cells.length, 180 * 90);
  for (let row = 0; row < 90; row += 1) {
    for (let column = 0; column < 180; column += 1) {
      assert.equal(COARSE.cells[row * 180 + column], Number(landAt(89 - 2 * row, -179 + 2 * column)), `cell ${row}/${column}`);
    }
  }
  const two = gridOf(btoa(String.fromCharCode(0b01101100)), 4, 1, 2);
  assert.deepEqual(Array.from(two.cells), [1, 2, 3, 0]);
});

test("gridShare mixes the four nearest cell centres, wraps across the date line and clamps at the poles", () => {
  const grid = {width: 4, height: 2, depth: 2, cells: Uint8Array.from([3, 0, 0, 0, 0, 0, 0, 0])};
  near(gridShare(45, -135, grid), 1, 1e-12, "cell centre");
  near(gridShare(45, -90, grid), 0.5, 1e-12, "half way to the east neighbour");
  near(gridShare(45, 180, grid), 0.5, 1e-12, "across the date line");
  near(gridShare(90, -135, grid), 1, 1e-12, "north pole clamps");
  near(gridShare(0, -135, grid), 0.5, 1e-12, "half way to the southern row");
});

test("the 360 x 180 land mask decodes to 8100 bytes and matches DATA.land", () => {
  assert.equal(atob(LAND.cells).length, 8100);
  assert.deepEqual([LAND.width, LAND.height, LAND.depth], [360, 180, 1]);
  const fraction = (grid) => grid.cells.reduce((sum, cell) => sum + cell, 0) / grid.cells.length;
  near(fraction(FINE), fraction(COARSE), 0.02, "land fraction");
  assert.equal(gridShare(52.5, 13.5, FINE), 1, "Berlin");
  assert.equal(gridShare(-25.5, 135.5, FINE), 1, "Australia");
  assert.equal(gridShare(0.5, -30.5, FINE), 0, "Atlantic");
  assert.equal(gridShare(30.5, -150.5, FINE), 0, "Pacific");
});

test("the 360 x 180 lights grid decodes to 16200 bytes, lights Tokyo, leaves the South Pacific dark and lights at most a fifth of the cells", () => {
  assert.equal(atob(LIGHTS.cells).length, 16200);
  assert.deepEqual([LIGHTS.width, LIGHTS.height, LIGHTS.depth], [360, 180, 2]);
  assert.ok(level(LIT, 35.5, 139.5) >= 2, `Tokyo holds ${level(LIT, 35.5, 139.5)}`);
  assert.equal(level(LIT, -40.5, -120.5), 0, "South Pacific");
  assert.ok(LIT.cells.filter((cell) => cell > 0).length <= 0.2 * LIT.cells.length);
});

test("a table pixel's light share is the mean of the lights cells one device pixel spans, gridShare below two cells", () => {
  let seed = 11;
  const cells = Uint8Array.from({length: 360 * 180}, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % 4;
  });
  const grid = {width: 360, height: 180, depth: 2, cells};
  const center = {latitude: 10.3, longitude: 20.7};
  const block = (latitude, longitude, span) => {
    const top = Math.round(90 - latitude) - span / 2;
    const left = Math.round(longitude + 180) - span / 2;
    let sum = 0;
    for (let row = top; row < top + span; row += 1) {
      for (let column = left; column < left + span; column += 1) {
        sum += cells[row * 360 + column];
      }
    }
    return sum / (span * span * 3);
  };
  for (const [edge, span] of [[32, 4], [64, 2], [96, 1]]) {
    const table = globeTable(edge, center, {land: COARSE, lights: grid});
    const slot = ((edge / 2 - 3) * edge + edge / 2 + 2) * 5;
    const latitude = Math.asin(table[slot + 2]) / RAD;
    const longitude = Math.atan2(table[slot + 1], table[slot]) / RAD;
    const expected = span > 1 ? block(latitude, longitude, span) : gridShare(latitude, longitude, grid);
    near(table[slot + 4], expected, 1e-4, `${edge} px`);
  }
  assert.ok(globeTable(32, center, {land: COARSE, lights: null}).every((value, index) => index % 5 !== 4 || value === 0), "no lights before the grid arrives");
});

test("globeSpot inverts globePoint over the near half for five centres", () => {
  let seed = 7;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return (seed / 2147483648) * 2 - 1;
  };
  for (const center of PLACES) {
    let count = 0;
    while (count < 1000) {
      const x = next();
      const y = next();
      if (x * x + y * y > 0.98) {
        continue;
      }
      const spot = globeSpot(globePoint(x, y, center), center);
      near(spot.x, x, 1e-9, `x at ${center.latitude}/${center.longitude}`);
      near(spot.y, y, 1e-9, `y at ${center.latitude}/${center.longitude}`);
      assert.ok(spot.visible);
      count += 1;
    }
    assert.equal(globeSpot({latitude: -center.latitude, longitude: center.longitude + 180}, center).visible, false);
  }
});

test("the place lies at the canvas centre within half a device pixel for every edge", () => {
  for (const place of PLACES) {
    const spot = globeSpot(place, place);
    near(spot.x, 0, 1e-12, "x");
    near(spot.y, 0, 1e-12, "y");
    for (const edge of [16, 32, 96, 512]) {
      const table = globeTable(edge, place, {land: COARSE});
      const half = edge / 2;
      for (const [row, column] of [[half - 1, half - 1], [half - 1, half], [half, half - 1], [half, half]]) {
        near(between(normalAt(table, edge, row, column), vector(place)), Math.asin(Math.SQRT2 / edge), 1e-6, `${edge} px at ${place.latitude}/${place.longitude}`);
      }
    }
  }
});

test("globeCentre takes the sun switch, then the element's place, then the sky's, then the timezone", () => {
  const ms = at("2026-06-21T11:10:00Z");
  const sunward = {...sunView(ms), view: "sun"};
  const berlin = zonePlace("Europe/Berlin", null);
  const sky = {latitude: 48.1, longitude: 11.6};
  const rows = [
    [{center: "sun", latitude: "10", longitude: "20"}, sky, berlin, sunward],
    [{center: "place", latitude: "10", longitude: "20"}, sky, berlin, {latitude: 10, longitude: 20, view: "place"}],
    [{center: "x", latitude: "10", longitude: null}, sky, berlin, {latitude: 48.1, longitude: 11.6, view: "place"}],
    [{center: null, latitude: null, longitude: null}, {latitude: null, longitude: null}, berlin, sunward],
    [{center: null, latitude: null, longitude: null}, null, berlin, {latitude: berlin.latitude, longitude: berlin.longitude, view: "place"}],
    [{center: null, latitude: null, longitude: null}, null, zonePlace("Etc/UTC", null), sunward],
  ];
  for (const [own, published, zoned, expected] of rows) {
    assert.deepEqual(globeCentre(own, published, zoned, ms), expected, JSON.stringify([own, published]));
  }
});

test("the sun view stands at latitude 20 and 50 degrees east of the sub-solar point", () => {
  for (const text of ["2024-06-20T20:51:00Z", "2024-11-03T12:00:00Z"]) {
    const view = sunView(at(text));
    assert.equal(view.latitude, 20);
    near(view.longitude, subsolar(at(text)).longitude + 50, 1e-9, text);
  }
});

test("the terminator passes the canvas centre within half a device pixel", () => {
  for (const text of ["2024-03-20T03:06:00Z", "2024-06-20T20:51:00Z"]) {
    const light = subsolar(at(text));
    const center = {latitude: 0, longitude: light.longitude + 90};
    for (const edge of [32, 128, 512]) {
      const table = globeTable(edge, center, {land: COARSE});
      const half = edge / 2;
      assert.ok(dot(normalAt(table, edge, half, half - 1), vector(light)) > 0, `${text} ${edge} left`);
      assert.ok(dot(normalAt(table, edge, half, half), vector(light)) < 0, `${text} ${edge} right`);
    }
  }
});

test("every pixel of a table lies on the same side of the terminator as daylight puts its place", () => {
  const ms = at("2026-06-21T11:10:00Z");
  const light = subsolar(ms);
  const edge = 128;
  const table = globeTable(edge, BERLIN, {land: COARSE});
  let checked = 0;
  for (let row = 0; row < edge; row += 1) {
    for (let column = 0; column < edge; column += 1) {
      const point = globePoint(((column + 0.5) / edge) * 2 - 1, 1 - ((row + 0.5) / edge) * 2, BERLIN);
      if (!point) {
        continue;
      }
      const sine = daylight(point, light);
      if (Math.abs(Math.asin(sine) / RAD) <= 1) {
        continue;
      }
      assert.equal(Math.sign(dot(normalAt(table, edge, row, column), vector(light))), Math.sign(sine), `pixel ${row}/${column}`);
      checked += 1;
    }
  }
  assert.ok(checked > 10000, `${checked} pixels`);
});

test("the day share keeps one value per twilight band, blends at the limits and never rises as the sun sinks", () => {
  const band = (altitude) => globeShare(Math.sin(altitude * RAD));
  assert.equal(band(-1), band(-5));
  assert.equal(band(-7), band(-11));
  assert.equal(band(-13), band(-17));
  assert.equal(new Set([band(-3), band(-9), band(-15)]).size, 3);
  assert.ok(band(-3) < 1 && band(-15) > 0);
  assert.deepEqual([band(1), band(10), band(-19), band(-60)], [1, 1, 0, 0]);
  let last = Infinity;
  for (let altitude = 90; altitude >= -90; altitude -= 0.05) {
    const share = band(altitude);
    assert.ok(share <= last, `${altitude}`);
    last = share;
  }
});

test("the band limits come from STAGES and the model holds no second list of them", () => {
  const source = readFileSync(MODEL, "utf8");
  assert.match(source, /^import \{[^}]*\bSTAGES\b[^}]*\} from "\.\.\/astro\/astro\.js";$/m);
  assert.match(source, /STAGES\.slice/);
  assert.doesNotMatch(source, /(?<![\de.])-\s*(6|12|18)\b/);
  assert.ok(STAGES.length > 4);
});

test("the sun and moon marks stand at the azimuths the sky gives them, clockwise from north", () => {
  for (const ms of INSTANTS) {
    const marks = globeMarks(ms, BERLIN);
    near(marks.sun, sun(ms, BERLIN.latitude, BERLIN.longitude).az, 1e-9, "sun");
    near(marks.moon, moon(ms, BERLIN.latitude, BERLIN.longitude).az, 1e-9, "moon");
  }
});

test("the sub-solar dot shows exactly while the sub-solar point is on the near half, in the sun mark's direction", () => {
  const seen = [];
  for (const ms of INSTANTS) {
    const marks = globeMarks(ms, BERLIN);
    const visible = globeSpot(subsolar(ms), BERLIN).visible;
    assert.equal(Boolean(marks.subsolar), visible);
    seen.push(visible);
    if (marks.subsolar) {
      assert.ok(turned(bearing(Math.atan2(marks.subsolar.x, marks.subsolar.y) / RAD), marks.sun) <= 0.5);
    }
  }
  assert.deepEqual(seen, [true, true, false]);
});

test("the marker ring circles the canvas centre above 16 px in the place view only", () => {
  const ringAt = (marks, size) => {
    const {log, paint} = recorder();
    paintMarks(paint, marks, size, size);
    return log.some(([name, x, y]) => name === "arc" && x === size / 2 && y === size / 2);
  };
  const marks = {sun: 100, moon: 250, subsolar: {x: 0.4, y: -0.3}, place: true};
  assert.equal(ringAt(marks, 32), true);
  assert.equal(ringAt(marks, 17), true);
  assert.equal(ringAt(marks, 16), false);
  assert.equal(ringAt(marks, 8), false);
  assert.equal(ringAt({...marks, place: false}, 32), false);
});

test("turn runs along the great circle from one centre to the other", () => {
  const pairs = [[{latitude: 52.5, longitude: 13.4}, {latitude: -33.9, longitude: 151.2}], [{latitude: 10, longitude: 170}, {latitude: -20, longitude: -160}], [{latitude: 60, longitude: -175}, {latitude: 55, longitude: 178}]];
  for (const [from, to] of pairs) {
    assert.deepEqual(turn(from, to, 0), from);
    assert.deepEqual(turn(from, to, 1), to);
    const middle = turn(from, to, 0.5);
    const [first, second, whole] = [between(vector(from), vector(middle)), between(vector(middle), vector(to)), between(vector(from), vector(to))].map((radians) => radians / RAD);
    near(first, second, 1e-6, "equal distance");
    near(first + second, whole, 1e-6, "on the great circle");
  }
});

test("the disc repaints once the terminator can have moved one device pixel, at most once a minute", () => {
  near(repaintDelay(32), 859437, 1, "32");
  near(repaintDelay(128), 214859, 1, "128");
  near(repaintDelay(512), 60000, 1, "512");
});

test("globeSize maps the size attribute to a CSS length", () => {
  const rows = [["200", "200px"], ["600", "512px"], ["4", "8px"], ["47.6", "48px"], ["text", "1em"], ["fill", "100%"], [null, "32px"], ["0", "32px"], ["x", "32px"]];
  for (const [value, length] of rows) {
    assert.equal(globeSize(value), length, String(value));
  }
  assert.deepEqual([GLOBE.min, GLOBE.max, GLOBE.size, GLOBE.backing, GLOBE.fine, GLOBE.marker, GLOBE.turn], [8, 512, 32, 512, 96, 16, 600]);
});

test("globeAction picks the action, and without a sky only event stays", () => {
  const sky = {mode: "full"};
  const rows = [[null, sky, "settings"], ["settings", sky, "settings"], ["bogus", sky, "settings"], ["explore", sky, "explore"], ["event", sky, "event"], ["none", sky, "none"],
    [null, null, "none"], ["settings", null, "none"], ["bogus", null, "none"], ["explore", null, "none"], ["event", null, "event"], ["none", null, "none"]];
  for (const [value, published, action] of rows) {
    assert.equal(globeAction(value, published), action, `${value} ${published ? "with" : "without"} a sky`);
  }
});

test("shade lights no city while the day colour is full and leaves the corners transparent", () => {
  const light = {latitude: 10, longitude: 20};
  const table = new Float32Array([...vector(light), 0.5, 0, ...vector(light), 0.5, 1, 0, 0, 0, 0, 0]);
  const pixels = shade(table, light, new Uint8ClampedArray(12));
  assert.deepEqual(Array.from(pixels.slice(0, 4)), Array.from(pixels.slice(4, 8)));
  assert.equal(pixels[3], 255);
  assert.equal(pixels[11], 0);
});
