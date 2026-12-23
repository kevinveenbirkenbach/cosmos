import {test} from "node:test";
import assert from "node:assert/strict";
import {RISING, passage} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {DAYS, MOVING, PLACES, PROMISE, apart, finder, limitOf, worst} from "../fixtures/truth/truth.mjs";

const MINUTE = 60000;
const ASKED = [-655 * MINUTE, 5 * MINUTE, 655 * MINUTE];
const level = (name) => (name in RISING ? RISING[name] : RISING.planet);

const KINDS = ["rise", "transit", "set"];
const RAD = Math.PI / 180;

const passagesOf = (name) => DAYS.flatMap(({day, events, places}) => places.flatMap((place, row) => {
  const noon = Date.parse(`${day}T12:00:00Z`);
  const [rise, transit, set] = events[row][MOVING.indexOf(name)].slice(0, 3).map((seconds) => (seconds === null ? null : noon + seconds * 1000));
  return ASKED.map((offset) => ({day, place, truth: {rise, transit, set}, found: passage(finder(name), transit + offset, place, level(name))}));
}));

const PASSAGES = Object.fromEntries(MOVING.map((name) => [name, passagesOf(name)]));

const speed = (name, kind, ms, {latitude, longitude}) => {
  const [from, to] = [ms - MINUTE / 2, ms + MINUTE / 2].map((at) => finder(name)(at, latitude, longitude));
  return kind === "transit" ? apart(from, to) : Math.abs(to.alt - from.alt);
};

const beside = (name, kind, ms, {latitude, longitude}) => {
  const {alt, az} = finder(name)(ms, latitude, longitude);
  return kind === "transit" ? Math.abs(Math.asin(Math.cos(alt * RAD) * Math.sin(az * RAD))) / RAD : Math.abs(alt - level(name));
};

const checked = (name, kind) => PASSAGES[name].filter(({truth}) => truth[kind] !== null).map(({day, place, truth, found}) => {
  const minutes = Math.abs(found[kind] - truth[kind]) / MINUTE;
  return {day, place, minutes, way: minutes * speed(name, kind, truth[kind], place), own: beside(name, kind, found[kind], place)};
});

const largest = (cases, key) => worst(cases.map((one) => ({...one, gap: one[key]})));

for (const name of MOVING) {
  test(`${name} rises, culminates and sets when it does, and never on a day it stays up or down, from pole to pole`, () => {
    for (const kind of KINDS) {
      const lost = PASSAGES[name].find(({truth, found}) => (truth[kind] === null) !== (found[kind] === null));
      assert.equal(lost, undefined, `${name}, ${kind} on ${lost?.day} over ${lost?.place.name}: ${lost?.found[kind]} instead of ${lost?.truth[kind]}`);
      const cases = checked(name, kind);
      const late = largest(cases, "way");
      assert.ok(late.gap <= limitOf(name), `${name}, ${kind} on ${late.day} over ${late.place.name} is ${late.minutes.toFixed(1)} minutes off, ${late.gap.toFixed(2)} degrees of its way`);
      const own = largest(cases, "own");
      assert.ok(own.gap <= PROMISE.own, `${name}, ${kind} on ${own.day} over ${own.place.name}: at that moment the sky shows it ${own.gap.toFixed(3)} degrees beside`);
    }
  });
}

test("sunrise and sunset are right within a minute up to 72 degrees of latitude", () => {
  for (const kind of ["rise", "set"]) {
    const late = largest(checked("sun", kind).filter(({place}) => Math.abs(place.latitude) <= PROMISE.sunrise.latitude), "minutes");
    assert.ok(late.gap <= PROMISE.sunrise.minutes, `${kind} on ${late.day} over ${late.place.name} is ${late.gap.toFixed(1)} minutes off`);
  }
});

test("at every hour of a month with the longest wait between two transits the moon has one, it is the nearest, and its day holds the hour", () => {
  const start = Date.parse("1951-06-05T00:00:00Z");
  for (const place of [PLACES[0], PLACES.at(-1)]) {
    let last = null;
    for (let hour = 0; hour < 30 * 24; hour += 1) {
      const ms = start + hour * 60 * MINUTE;
      const {transit, rise, set, from, to} = passage(finder("moon"), ms, place, level("moon"));
      assert.ok(Math.abs(transit - ms) <= 12.6 * 60 * MINUTE, `the transit lies ${((transit - ms) / 60 / MINUTE).toFixed(1)} hours away`);
      assert.ok(from <= ms && ms <= to, "the day around the transit holds the asked moment");
      assert.ok(last === null || transit > last - MINUTE, "the transits run forwards");
      assert.ok((rise === null || rise < transit) && (set === null || set > transit), "the moon rises before its transit and sets after it");
      last = transit;
    }
  }
});
