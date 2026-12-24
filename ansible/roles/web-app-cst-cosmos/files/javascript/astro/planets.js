// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {centuries, equatorial, horizontal, precess, sidereal} from "./astro.js";
import {RAD, asin, atan2, cos, signed, sin} from "./math.js";

export const ECLIPTIC = 23.43928;
export const LIGHT_DAYS = 0.0057755183;

export const EARTH_ORBIT = [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]];

export const PLANETS = [
  {
    name: "mercury", label: "Mercury", symbol: "☿", color: [127, 209, 194],
    elements: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.2503235, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
    magnitude: [-0.613, 0.06328, -0.0016336, 0.000033644, -3.4265e-7, 1.6893e-9, -3.0334e-12],
  },
  {
    name: "venus", label: "Venus", symbol: "♀", color: [245, 233, 201],
    elements: [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
    magnitude: [-4.4, 0.0009, 0.000239, -0.00000065], crescent: {from: 163.7, magnitude: [236.05828, -2.81914, 0.00839034]},
  },
  {
    name: "mars", label: "Mars", symbol: "♂", color: [255, 122, 92],
    elements: [[1.52371034, 0.00001847], [0.0933941, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
    magnitude: [-1.52, 0.016, 0, 0],
  },
  {
    name: "jupiter", label: "Jupiter", symbol: "♃", color: [242, 179, 102],
    elements: [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
    magnitude: [-9.4, 0.005, 0, 0],
  },
  {
    name: "saturn", label: "Saturn", symbol: "♄", color: [216, 196, 122], rings: true,
    elements: [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
    magnitude: [-8.88, 0.044, 0, 0],
  },
];

export const PLANET_NAMES = PLANETS.map(({name}) => name);

export function anomaly(mean, eccentricity) {
  const degrees = eccentricity / RAD;
  let eccentric = mean + degrees * sin(mean);
  for (let step = 0; step < 8; step += 1) {
    eccentric += (mean - (eccentric - degrees * sin(eccentric))) / (1 - eccentricity * cos(eccentric));
  }
  return eccentric;
}

export function orbit(elements, t) {
  const [a, e, tilt, longitude, perihelion, node] = elements.map(([value, rate]) => value + rate * t);
  const eccentric = anomaly(signed(longitude - perihelion), e);
  const along = a * (cos(eccentric) - e);
  const across = a * Math.sqrt(1 - e * e) * sin(eccentric);
  const argument = perihelion - node;
  const [cw, sw, cn, sn, ci, si] = [cos(argument), sin(argument), cos(node), sin(node), cos(tilt), sin(tilt)];
  return {
    x: (cw * cn - sw * sn * ci) * along + (-sw * cn - cw * sn * ci) * across,
    y: (cw * sn + sw * cn * ci) * along + (-sw * sn + cw * cn * ci) * across,
    z: sw * si * along + cw * si * across,
  };
}

const length = ({x, y, z}) => Math.hypot(x, y, z);

export function magnitude(body, sunDistance, earthDistance, earthSun, ring) {
  const phase = Math.acos(Math.min(1, Math.max(-1, (sunDistance ** 2 + earthDistance ** 2 - earthSun ** 2) / (2 * sunDistance * earthDistance)))) / RAD;
  const curve = body.crescent && phase > body.crescent.from ? body.crescent.magnitude : body.magnitude;
  const rings = body.rings ? -2.6 * Math.abs(sin(ring)) + 1.25 * sin(ring) ** 2 : 0;
  return 5 * Math.log10(sunDistance * earthDistance) + curve.reduceRight((sum, factor) => sum * phase + factor, 0) + rings;
}

export function ringTilt(t, lambda, beta) {
  const tilt = 28.075216 - 0.012998 * t;
  const node = 169.50847 + 1.394681 * t;
  return asin(sin(tilt) * cos(beta) * sin(lambda - node) - cos(tilt) * sin(beta));
}

export function planet(body, ms, lat, lon) {
  const t = centuries(ms);
  const earth = orbit(EARTH_ORBIT, t);
  const seen = (delay) => {
    const there = orbit(body.elements, t - delay / 36525);
    return {there, way: {x: there.x - earth.x, y: there.y - earth.y, z: there.z - earth.z}};
  };
  const {there, way} = seen(length(seen(0).way) * LIGHT_DAYS);
  const distance = length(way);
  const lambda = atan2(way.y, way.x);
  const beta = asin(way.z / distance);
  const place = equatorial(lambda, beta, ECLIPTIC);
  const mag = magnitude(body, length(there), distance, length(earth), body.rings ? ringTilt(t, lambda, beta) : 0);
  const now = precess(place.ra, place.dec, t);
  return {...place, lambda, beta, distance, mag, ...horizontal(sidereal(ms) + lon - now.ra, now.dec, lat)};
}

export function planetNamed(name) {
  return PLANETS.find((body) => body.name === name);
}
