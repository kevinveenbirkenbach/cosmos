import {tones} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {skyBehind} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {DESK, FLAT, REACH, lens, paintSky, place} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";

export const BERLIN = {latitude: 52.5, longitude: 13.4};
export const NOON = Date.parse("2026-06-21T11:10:00Z");
export const NIGHT = Date.parse("2026-12-21T21:00:00Z");
export const SIZE = {width: 1280, height: 720};
export const VIEW = {...DESK, azimuth: 180};
export const OFF = {paths: [], planets: [], daystars: false, figures: null};

export const rgb = (text) => text.match(/\d+/g).map(Number);

export function recorder() {
  const log = [];
  const gradient = {addColorStop: (...args) => log.push(["addColorStop", ...args])};
  const paint = new Proxy({}, {
    get(_, name) {
      if (name === "createLinearGradient" || name === "createRadialGradient") {
        return (...args) => {
          log.push([name, ...args]);
          return gradient;
        };
      }
      return (...args) => log.push([name, ...args]);
    },
    set(_, name, value) {
      log.push(["set", name, value === gradient ? "gradient" : value]);
      return true;
    },
  });
  return {log, paint};
}

export function draw(ms, layers, bare = false) {
  const {log, paint} = recorder();
  const look = tones(ms, BERLIN.latitude, BERLIN.longitude);
  const drawn = paintSky(paint, {ms, where: BERLIN, look, view: VIEW, turned: false, bare, ...SIZE, land: FLAT, front: paint, ...(layers ? {layers} : {})});
  return {log, look, drawn};
}

export function skyAround(look) {
  const sight = lens(VIEW, SIZE.width, SIZE.height);
  const low = place(sight, 0, VIEW.azimuth);
  const high = place(sight, 90, VIEW.azimuth);
  const top = {x: low.x + (high.x - low.x) / REACH, y: low.y + (high.y - low.y) / REACH};
  return (spot) => skyBehind(look, top, low, spot);
}

export function strokes(log) {
  const found = [];
  const state = {color: null, alpha: 1, parts: [], from: null};
  for (const [name, ...args] of log) {
    if (name === "set" && args[0] === "strokeStyle") {
      state.color = args[1];
    } else if (name === "set" && args[0] === "globalAlpha") {
      state.alpha = args[1];
    } else if (name === "beginPath") {
      state.parts = [];
    } else if (name === "moveTo") {
      state.from = args;
    } else if (name === "lineTo") {
      state.parts.push([...state.from, ...args]);
      state.from = args;
    } else if (name === "stroke") {
      found.push({color: state.color, alpha: state.alpha, parts: state.parts});
    }
  }
  return found;
}

export function fills(log) {
  const found = [];
  let [stops, ink, shapes] = [[], null, []];
  const steps = {
    createLinearGradient: () => (stops = []),
    createRadialGradient: () => (stops = []),
    addColorStop: (_, color) => stops.push(color),
    set: (name, value) => name === "fillStyle" && (ink = value === "gradient" ? stops : value),
    beginPath: () => (shapes = []),
    moveTo: (x, y) => shapes.push([{x, y}]),
    lineTo: (x, y) => shapes.at(-1).push({x, y}),
    fill: () => found.push({ink, shapes}),
  };
  log.forEach(([name, ...args]) => steps[name]?.(...args));
  return found;
}

export function covers(shapes, {x, y}) {
  const sides = shapes.flatMap((spots) => spots.map((spot, index) => [spot, spots[(index + 1) % spots.length]]));
  return sides.filter(([a, b]) => (a.x <= x) !== (b.x <= x) && a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) < y).length % 2 === 1;
}
