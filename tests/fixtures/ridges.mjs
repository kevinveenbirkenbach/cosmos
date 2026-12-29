import {registerHooks} from "node:module";

const RINGS = [
  {from: 18000, to: 25000, base: 3.4, waves: [[3, 1.1, 40], [7, 0.8, 200], [17, 0.45, 80], [41, 0.18, 10]]},
  {from: 12000, to: 18000, base: 2.5, waves: [[2, 0.9, 120], [9, 0.7, 30], [19, 0.35, 260], [47, 0.12, 70]]},
  {from: 6000, to: 12000, base: 1.6, waves: [[4, 0.8, 300], [11, 0.5, 150], [23, 0.2, 20]]},
  {from: 2000, to: 6000, base: 0.7, waves: [[3, 0.6, 220], [8, 0.35, 90], [29, 0.1, 5]]},
  {from: 0, to: 2000, base: -0.3, waves: [[2, 0.5, 10], [5, 0.25, 170]]},
];
const RAD = Math.PI / 180;

export const RIDGES = RINGS.map(({from, to, base, waves}) => ({
  from, to,
  angles: Array.from({length: 360}, (_, azimuth) => Math.round(100 * waves.reduce((sum, [turns, height, phase]) => sum + height * Math.sin((turns * azimuth + phase) * RAD), base)) / 100),
}));

const highest = (rings) => Array.from({length: 360}, (_, azimuth) => Math.max(-90, ...rings.map(({angles}) => angles[azimuth])));

export const SKYLINE = highest(RIDGES);

export async function ridges({tiles, bands}) {
  if (tiles.broken) {
    throw new Error("the tiles answer 503");
  }
  if (!bands?.length || !bands.every((to, band) => to > (band ? bands[band - 1] : 0))) {
    throw new RangeError("horizon: `bands` must be a list of rising distances in metres");
  }
  return bands.map((to, band) => {
    const from = band ? bands[band - 1] : 0;
    return {from, to, angles: highest(RIDGES.filter((ring) => ring.from >= from && ring.to <= to))};
  });
}

export function withRidges() {
  registerHooks({resolve: (name, context, next) => (name.includes("/upstream/horizon.js") ? {url: import.meta.url, shortCircuit: true} : next(name, context))});
}
