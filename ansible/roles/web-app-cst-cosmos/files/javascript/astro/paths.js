// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {horizontal, moon, sidereal, star, sun} from "./astro.js";
import {DATA} from "../upstream/data.js";
import {DAY_MS, MINUTE} from "./math.js";
import {PLANETS, planet, planetNamed} from "./planets.js";

export const HOUR = 3600000;
export const SIDEREAL_DAY = 86164091;
export const STEP = 10 * MINUTE;
export const STAR_PATHS = 2.0;
export const RISING = {sun: -0.833, moon: -0.833, planet: -0.5667};
export const LONG = {sun: {days: 365.25, steps: 146}, moon: {days: 27.32, steps: 110}, planet: {days: 396, steps: 198}};
export const CIRCLE = 96;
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

function refine(locate, where, low, high, rising, level) {
  let [from, to] = [low, high];
  for (let step = 0; step < 14; step += 1) {
    const middle = (from + to) / 2;
    const above = locate(middle, where.latitude, where.longitude).alt > level;
    if (above === rising) {
      to = middle;
    } else {
      from = middle;
    }
  }
  return (from + to) / 2;
}

export function passage(locate, ms, where, level) {
  const sample = (start, count) => Array.from({length: count + 1}, (_, index) => {
    const at = start + index * STEP;
    return {ms: at, alt: locate(at, where.latitude, where.longitude).alt};
  });
  const around = sample(ms - DAY_MS / 2, DAY_MS / STEP);
  const transit = around.reduce((best, spot) => (spot.alt > best.alt ? spot : best)).ms;
  const day = sample(transit - DAY_MS / 2, DAY_MS / STEP);
  const middle = day.length / 2;
  let rise = null;
  let set = null;
  for (let index = Math.floor(middle); index > 0 && rise === null; index -= 1) {
    if (day[index - 1].alt <= level && day[index].alt > level) {
      rise = refine(locate, where, day[index - 1].ms, day[index].ms, true, level);
    }
  }
  for (let index = Math.floor(middle); index < day.length - 1 && set === null; index += 1) {
    if (day[index].alt > level && day[index + 1].alt <= level) {
      set = refine(locate, where, day[index].ms, day[index + 1].ms, false, level);
    }
  }
  return {transit, rise, set, from: day[0].ms, to: day[day.length - 1].ms};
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
    const {ra, dec} = locate(at, where.latitude, where.longitude);
    return {ms: at, ra, dec, ...horizontal(turn - ra, dec, where.latitude)};
  });
  return {name, kind: "long", points, marks: []};
}

export function starCircle(index, ms, where) {
  const entry = DATA.stars[index];
  const points = Array.from({length: CIRCLE + 1}, (_, step) => {
    const at = ms + (step / CIRCLE - 0.5) * SIDEREAL_DAY;
    return {ms: at, ra: entry[0], dec: entry[1], ...star(entry, at, where.latitude, where.longitude)};
  });
  return {name: "stars", kind: "day", index, points, marks: []};
}

export function pathStars(picked) {
  return DATA.stars.flatMap(([, , mag], index) => (mag <= STAR_PATHS || index === picked ? [index] : []));
}

export function skyPaths({paths, span, picked}, ms, where, full) {
  return paths.flatMap((name) => {
    if (name === "stars") {
      return pathStars(picked).map((index) => starCircle(index, ms, where));
    }
    return [span === "long" ? longPath(name, ms, where) : dayPath(name, ms, where, full)];
  });
}
