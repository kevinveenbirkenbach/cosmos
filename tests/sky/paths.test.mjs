import {test} from "node:test";
import assert from "node:assert/strict";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {centuries, obliquity, star, sun} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {HOUR, STAR_PATHS, dayPath, longPath, skyPaths} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {LINE, Overlay, paintPaths, segments} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {DESK, FLAT, sceneOf, unplace} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {recorder} from "../fixtures/canvas.mjs";

const RAD = Math.PI / 180;
const DAY = 86400000;
const BERLIN = {latitude: 52.5, longitude: 13.4};
const NOON = Date.parse("2026-12-12T11:00:00Z");
const turn = (from, to) => ((to - from + 540) % 360) - 180;
const declination = (alt, az, lat) => Math.asin(Math.sin(lat * RAD) * Math.sin(alt * RAD) + Math.cos(lat * RAD) * Math.cos(alt * RAD) * Math.cos(az * RAD)) / RAD;
const eclipticLatitude = ({ra, dec, ms}) => {
  const eps = obliquity(centuries(ms)) * RAD;
  return Math.asin(Math.sin(dec * RAD) * Math.cos(eps) - Math.cos(dec * RAD) * Math.sin(eps) * Math.sin(ra * RAD)) / RAD;
};
const crossing = (from, rising) => {
  let at = from;
  const up = (moment) => sun(moment, BERLIN.latitude, BERLIN.longitude).alt > -0.833;
  while (up(at) !== rising) {
    at += 1000;
  }
  return at;
};
const plain = (bare) => ({bare, width: 1000, reach: 180, at: (alt, az) => ({x: az, y: -alt, lon: 0}), clearance: (alt) => alt, inside: ({x}, margin) => x >= -margin && x <= 1000 + margin});
const south = (bare) => sceneOf({view: {...DESK, azimuth: 180}, bare, width: 1200, height: 800, land: FLAT});

test("the sun's day path runs from today's sunrise azimuth to today's sunset azimuth with a mark on every whole hour", () => {
  const path = dayPath("sun", NOON, BERLIN, false);
  const rise = crossing(Date.parse("2026-12-12T04:00:00Z"), true);
  const set = crossing(rise + HOUR, false);
  assert.ok(Math.abs(turn(path.points[0].az, sun(rise, BERLIN.latitude, BERLIN.longitude).az)) <= 1, "starts at the sunrise azimuth");
  assert.ok(Math.abs(turn(path.points.at(-1).az, sun(set, BERLIN.latitude, BERLIN.longitude).az)) <= 1, "ends at the sunset azimuth");
  const offset = new Date(rise).getTimezoneOffset() * 60000;
  const hours = Math.floor((set - offset) / HOUR) - Math.ceil((rise - offset) / HOUR) + 1;
  assert.equal(path.marks.length, hours, "one mark per whole hour between rising and setting");
  path.marks.forEach((mark) => assert.equal((mark.ms - offset) % HOUR, 0, "a mark sits on a whole hour"));
  path.marks.slice(1).forEach((mark, index) => assert.equal(mark.ms - path.marks[index].ms, HOUR));
});

test("with the horizon off the day path covers the whole day, below the horizon too", () => {
  const path = dayPath("sun", NOON, BERLIN, true);
  assert.ok(path.points.at(-1).ms - path.points[0].ms >= DAY - 1);
  assert.ok(path.points.some((point) => point.alt < -10));
});

test("the long path of the sun is the ecliptic over a year, the moon's covers 27.3 days", () => {
  const sunPath = longPath("sun", NOON, BERLIN);
  assert.ok(sunPath.points.at(-1).ms - sunPath.points[0].ms >= 365 * DAY);
  sunPath.points.forEach((point) => assert.ok(Math.abs(eclipticLatitude(point)) < 0.01, `ecliptic latitude ${eclipticLatitude(point)}`));
  const moonPath = longPath("moon", NOON, BERLIN);
  assert.ok(moonPath.points.at(-1).ms - moonPath.points[0].ms >= 27.3 * DAY);
  assert.ok(moonPath.points.some((point) => point.ms < NOON) && moonPath.points.some((point) => point.ms > NOON), "the month lies around now");
  const drawn = (span) => skyPaths({paths: ["sun"], span, picked: null}, NOON, BERLIN, false);
  assert.deepEqual([drawn("long"), drawn("day")], [[sunPath], [dayPath("sun", NOON, BERLIN, false)]], "the switch chooses between the year and the day");
});

test("every star of magnitude 2.0 or brighter and the picked star get a daily circle at their own declination", () => {
  const picked = DATA.stars.findIndex(([, , mag]) => mag > 4);
  const circles = skyPaths({paths: ["stars"], span: "long", picked}, NOON, BERLIN, true);
  const expected = DATA.stars.flatMap(([, , mag], index) => (mag <= STAR_PATHS || index === picked ? [index] : []));
  assert.deepEqual(circles.map(({index}) => index), expected);
  assert.ok(expected.length > 20);
  for (const circle of circles) {
    const {alt, az} = star(DATA.stars[circle.index], NOON, BERLIN.latitude, BERLIN.longitude);
    const now = circle.points.find(({ms}) => ms === NOON);
    assert.deepEqual([now.alt, now.az], [alt, az], `the circle of star ${circle.index} runs through the star`);
    const dec = declination(alt, az, BERLIN.latitude);
    circle.points.forEach((point) => assert.ok(Math.abs(declination(point.alt, point.az, BERLIN.latitude) - dec) <= 0.01, `star ${circle.index}`));
  }
  assert.deepEqual(skyPaths({paths: ["stars"], span: "day", picked: null}, NOON, BERLIN, true).map(({index}) => index), expected.filter((index) => index !== picked));
});

test("with the horizon on no drawn path point lies below the horizon; with it off those parts are drawn dashed", () => {
  const path = dayPath("sun", NOON, BERLIN, true);
  const on = segments(path, south(false), NOON);
  assert.ok(on.length > 0);
  assert.ok(on.every((part) => part.style !== "below"));
  for (const part of on) {
    for (const end of [part.from, part.to]) {
      assert.ok(unplace(south(false).sight, end.x, end.y).alt > -0.05, "a drawn point stays on or above the horizon");
    }
  }
  const off = segments(path, south(true), NOON);
  const below = off.filter((part) => part.style === "below");
  assert.ok(below.length > 0, "the part below the horizon is drawn");
  below.forEach((part) => assert.ok(unplace(south(true).sight, part.to.x, part.to.y).alt < 0.05));
  const dashes = [];
  const paint = {setLineDash: (dash) => dashes.push(dash), beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {}};
  paintPaths(paint, south(true), [path], NOON);
  assert.ok(dashes.some((dash) => dash.join() === LINE.below.join()), "below the horizon the path is dashed");
});

test("a day path is solid before now and dashed after now", () => {
  const parts = segments(dayPath("sun", NOON, BERLIN, false), south(false), NOON);
  assert.ok(parts.some((part) => part.style === "past") && parts.some((part) => part.style === "future"));
  assert.ok(parts.filter((part) => part.style === "past").every((part) => part.from.x <= south(false).width / 2 + 1), "the morning half lies east of south");
});

test("a path is cut where it meets the edge of the ground, and what lies below is drawn only without a horizon", () => {
  const points = [[10, 100], [-30, 140], [-20, 180], [20, 220]].map(([alt, az], index) => ({alt, az, ms: NOON + index}));
  const parts = (bare) => segments({points}, plain(bare), NOON + 1).map(({style, from, to}) => [style, from.x, from.y, to.x, to.y]);
  const [morning, evening] = [["past", 100, -10, 110, 0], ["future", 200, 0, 220, -20]];
  assert.deepEqual(parts(false), [morning, evening]);
  assert.deepEqual(parts(true), [morning, ["below", 110, 0, 140, 30], ["below", 140, 30, 180, 20], evening, ["below", 180, 20, 200, 0]]);
});

test("a path marks the hours in the sky, those below the ground only without a horizon, and none outside the window", () => {
  const path = {name: "sun", points: [], marks: [{alt: 10, az: 50}, {alt: -10, az: 80}, {alt: 10, az: 1200}]};
  const marked = (bare) => {
    const {log, paint} = recorder();
    paintPaths(paint, plain(bare), [path], NOON);
    return log.filter(([name]) => name === "arc").map(([, x, y]) => [x, y]);
  };
  assert.deepEqual(marked(false), [[50, -10]]);
  assert.deepEqual(marked(true), [[50, -10], [80, 10]]);
});

test("the paths are worked out once a second, and anew for another second, place, choice, star or horizon", () => {
  const overlay = new Overlay(() => null, () => null);
  const shown = {planets: "off", daystars: "off", paths: ["sun"], span: "day", constellations: "off"};
  const usual = [shown, null, NOON, BERLIN, false];
  let last = overlay.layers(...usual).paths;
  assert.equal(overlay.layers(shown, null, NOON + 999, BERLIN, false).paths, last);
  for (const [place, other] of [[2, NOON + 1000], [3, {latitude: 0, longitude: 0}], [0, {...shown, paths: ["moon"]}], [0, {...shown, span: "long"}], [1, 7], [4, true]]) {
    const {paths: anew} = overlay.layers(...usual.with(place, other));
    assert.notEqual(anew, last, `argument ${place}`);
    last = anew;
  }
  assert.equal(overlay.layers({...shown, paths: []}, null, NOON, BERLIN, false), null);
});
