// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {centuries, horizontal, lowered, moon, precess, sidereal, starsAt, sun} from "./astro.js";
import {DATA} from "../upstream/data.js";
import {DAY_MS, MINUTE, sin} from "./math.js";
import {PLANETS, planet, planetNamed} from "./planets.js";

export const HOUR = 3600000;
export const SIDEREAL_DAY = 86164091;
export const STEP = 10 * MINUTE;
export const STAR_PATHS = 2.0;
export const RISING = {sun: -0.833, moon: -0.833, planet: -0.5667};
export const LONG = {sun: {days: 365.25, steps: 146}, moon: {days: 27.32, steps: 110}, planet: {days: 396, steps: 198}};
export const CIRCLE = 96;
const HALF_TURN = 78 * STEP;
export const COLORS = {sun: [255, 201, 77], moon: [201, 209, 220], stars: [214, 224, 255], ...Object.fromEntries(PLANETS.map(({name, color}) => [name, color]))};

export function locator(name) {
  if (name === "sun") {
    return sun;
  }
  if (name === "moon") {
    return moon;
  }
  const body = planetNamed(name);
  return (ms, lat, lon) => planet(body, ms, lat, lon);
}

function refine(holds, low, high, begins) {
  let [from, to] = [low, high];
  for (let step = 0; step < 14; step += 1) {
    const middle = (from + to) / 2;
    if (holds(middle) === begins) {
      to = middle;
    } else {
      from = middle;
    }
  }
  return (from + to) / 2;
}

function samples(probe, from, to) {
  return Array.from({length: Math.round((to - from) / STEP) + 1}, (_, index) => {
    const at = from + index * STEP;
    return {at, value: probe(at)};
  });
}

function changes(holds, from, to, begins) {
  const spots = samples(holds, from, to);
  return spots.slice(1).flatMap(({at, value}, index) => (value === begins && spots[index].value !== begins ? [refine(holds, spots[index].at, at, begins)] : []));
}

export function passage(locate, ms, where, level) {
  const seen = (at) => locate(at, where.latitude, where.longitude);
  const eastern = (at) => sin(seen(at).az) > 0;
  const height = (at) => seen(at).alt;
  const risen = (at) => height(at) > level;
  const transit = changes(eastern, ms - HALF_TURN, ms + HALF_TURN, false).reduce((best, at) => (Math.abs(at - ms) < Math.abs(best - ms) ? at : best));
  const [from, to] = [transit - DAY_MS / 2, transit + DAY_MS / 2];
  const top = risen(transit) ? transit : samples(height, from, to).reduce((best, spot) => (spot.value > best.value ? spot : best)).at;
  const [rise = null] = changes(risen, top - HALF_TURN, top, true).slice(-1);
  const [set = null] = changes(risen, top, top + HALF_TURN, false);
  return {transit, rise, set, from: Math.min(from, ms), to: Math.max(to, ms)};
}

export function hourMarks(from, to) {
  const offset = new Date(from).getTimezoneOffset() * MINUTE;
  const first = Math.ceil((from - offset) / HOUR) * HOUR + offset;
  return Array.from({length: Math.max(0, Math.floor((to - first) / HOUR) + 1)}, (_, index) => first + index * HOUR);
}

export function dayPath(name, ms, where, full) {
  const locate = locator(name);
  const level = name in RISING ? RISING[name] : RISING.planet;
  const pass = passage(locate, ms, where, level);
  const clipped = !full && pass.rise !== null && pass.set !== null;
  const [from, to] = clipped ? [pass.rise, pass.set] : [pass.from, pass.to];
  const times = [from, ...Array.from({length: Math.max(0, Math.ceil((to - from) / STEP) - 1)}, (_, index) => from + (index + 1) * STEP), to];
  const spot = (at) => ({ms: at, ...locate(at, where.latitude, where.longitude)});
  return {name, kind: "day", rise: pass.rise, set: pass.set, points: times.map(spot), marks: hourMarks(from, to).map(spot)};
}

export function longPath(name, ms, where) {
  const locate = locator(name);
  const {days, steps} = name in LONG ? LONG[name] : LONG.planet;
  const turn = sidereal(ms) + where.longitude;
  const points = Array.from({length: steps + 1}, (_, index) => {
    const at = ms + (index / steps - 0.5) * days * DAY_MS;
    const {ra, dec, distance} = locate(at, where.latitude, where.longitude);
    const now = name in LONG ? {ra, dec} : precess(ra, dec, centuries(ms));
    const {alt, az} = horizontal(turn - now.ra, now.dec, where.latitude);
    return {ms: at, ra, dec, alt: name === "moon" ? lowered(alt, distance) : alt, az};
  });
  return {name, kind: "long", points, marks: []};
}

function circleMoments(ms, where) {
  return Array.from({length: CIRCLE + 1}, (_, step) => {
    const at = ms + (step / CIRCLE - 0.5) * SIDEREAL_DAY;
    return {at, locate: starsAt(at, where.latitude, where.longitude)};
  });
}

export function starCircle(index, moments) {
  const entry = DATA.stars[index];
  const points = moments.map(({at, locate}) => ({ms: at, ra: entry[0], dec: entry[1], ...locate(entry)}));
  return {name: "stars", kind: "day", index, points, marks: []};
}

export function pathStars(picked) {
  return DATA.stars.flatMap(([, , mag], index) => (mag <= STAR_PATHS || index === picked ? [index] : []));
}

export function skyPaths({paths, span, picked}, ms, where, full) {
  return paths.flatMap((name) => {
    if (name === "stars") {
      const moments = circleMoments(ms, where);
      return pathStars(picked).map((index) => starCircle(index, moments));
    }
    return [span === "long" ? longPath(name, ms, where) : dayPath(name, ms, where, full)];
  });
}
