import {readFileSync} from "node:fs";
import {star} from "../../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {locator} from "../../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {DATA} from "../../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {NAMES} from "../../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";

const RAD = Math.PI / 180;
const read = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, import.meta.url), "utf8"));

export const SKIES = [read("positions"), read("edges")];
export const PLACES = SKIES[0].places;
const EVENTS = read("events");
export const DAYS = [...EVENTS.days.map((row) => ({...row, places: PLACES})), ...EVENTS.far.map((row) => ({...row, places: SKIES[1].places}))];
export const MOVING = EVENTS.bodies;
export const PLANETS = MOVING.slice(2);
export const PROMISE = {body: 1, planet: 0.1, lit: Math.sin(Math.hypot(0.3, 0.2) * RAD) / 2, magnitude: 0.3, own: 0.01, sunrise: {minutes: 1, latitude: 72}};
export const COARSE = ["jupiter", "saturn"];
export const limitOf = (name) => (PLANETS.includes(name) && !COARSE.includes(name) ? PROMISE.planet : PROMISE.body);

export const apart = (a, b) => {
  const across = Math.cos(a.alt * RAD) * Math.cos(b.alt * RAD) * Math.sin(((a.az - b.az) * RAD) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(Math.sin(((a.alt - b.alt) * RAD) / 2) ** 2 + across)))) / RAD;
};

export const finder = (name) => {
  if (MOVING.includes(name)) {
    return locator(name);
  }
  const entry = DATA.stars[NAMES.findIndex(([label]) => label === name)];
  return (ms, latitude, longitude) => star(entry, ms, latitude, longitude);
};

export const sights = (name) => SKIES.flatMap(({bodies, places, moments}) => {
  const column = 2 * bodies.indexOf(name);
  return moments.flatMap(({at, sky}) => places.map((place, row) => (
    {at, ms: Date.parse(`${at}Z`), place, alt: sky[row][column] / 1000, az: sky[row][column + 1] / 1000}
  )));
});

const size = ({gap}) => (Number.isFinite(gap) ? gap : Infinity);
export const worst = (found) => found.reduce((most, one) => (size(one) > size(most) ? one : most));
