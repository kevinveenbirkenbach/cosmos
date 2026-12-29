// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {DATA} from "../upstream/data.js";
import {AU, DAY_MS, EARTH, J2000, RAD, acos, asin, atan2, clamp, cos, finite, signed, sin, tan, wrap} from "./math.js";

export const COLOR = /^#[0-9a-f]{6}$/i;
export const LAND = {width: 180, height: 90};

export const WHITE = [255, 255, 255];
export const BLACK = [0, 0, 0];
export const SKY = [
  [-90, "#03050b", "#070a14"],
  [-18, "#04060e", "#0a0f1f"],
  [-12, "#080d1f", "#18203d"],
  [-6, "#111c3d", "#3b3763"],
  [-3, "#1c2b5a", "#8a5b6c"],
  [0, "#2b4377", "#de8a5e"],
  [3, "#44679f", "#efab6d"],
  [6, "#5884bf", "#f1c690"],
  [12, "#5d92d0", "#c8dbee"],
  [30, "#4e89d5", "#b4d2f1"],
  [90, "#3f7fd8", "#a9cbef"],
];
const DRIFT_PER_CENTURY = 2;
const MARGIN = 0.1;
export const STAGES = [[-18, "night"], [-12, "astronomical"], [-6, "nautical"], [0, "civil"], [6, "golden"], [Infinity, "day"]];

export function julian(ms) {
  return ms / DAY_MS + 2440587.5;
}

export function centuries(ms) {
  return (julian(ms) - J2000) / 36525;
}

export function sidereal(ms) {
  const days = julian(ms) - J2000;
  const t = days / 36525;
  return wrap(280.46061837 + 360.98564736629 * days + 0.000387933 * t * t - (t * t * t) / 38710000);
}

export function obliquity(t) {
  const omega = 125.04 - 1934.136 * t;
  return 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * cos(omega);
}

export function equatorial(lambda, beta, eps) {
  return {
    ra: wrap(atan2(sin(lambda) * cos(eps) - tan(beta) * sin(eps), cos(lambda))),
    dec: asin(sin(beta) * cos(eps) + cos(beta) * sin(eps) * sin(lambda)),
  };
}

function precession(t) {
  const zeta = (t * (2306.2181 + t * (0.30188 + t * 0.017998))) / 3600;
  const z = (t * (2306.2181 + t * (1.09468 + t * 0.018203))) / 3600;
  const theta = (t * (2004.3109 - t * (0.42665 + t * 0.041833))) / 3600;
  const sinTheta = sin(theta);
  const cosTheta = cos(theta);
  return (ra, dec) => {
    const sinDec = sin(dec);
    const cosDec = cos(dec);
    const along = cosDec * cos(ra + zeta);
    return {ra: wrap(z + atan2(cosDec * sin(ra + zeta), cosTheta * along - sinTheta * sinDec)), dec: asin(sinTheta * along + cosTheta * sinDec)};
  };
}

export function precess(ra, dec, t) {
  return precession(t)(ra, dec);
}

function horizonOf(lat) {
  const sinLat = sin(lat);
  const cosLat = cos(lat);
  return (ha, dec) => {
    const cosHa = cos(ha);
    return {alt: asin(sinLat * sin(dec) + cosLat * cos(dec) * cosHa), az: wrap(atan2(sin(ha), cosHa * sinLat - tan(dec) * cosLat) + 180)};
  };
}

export function horizontal(ha, dec, lat) {
  return horizonOf(lat)(ha, dec);
}

export function lowered(alt, distance) {
  return alt - asin(EARTH / distance) * cos(alt);
}

export function sun(ms, lat, lon) {
  const t = centuries(ms);
  const l0 = wrap(280.46646 + t * (36000.76983 + t * 0.0003032));
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const center = sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) + sin(2 * m) * (0.019993 - 0.000101 * t) + sin(3 * m) * 0.000289;
  const lambda = wrap(l0 + center - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t));
  const eps = obliquity(t);
  const place = equatorial(lambda, 0, eps);
  const y = tan(eps / 2) ** 2;
  const eot = (4 * (y * sin(2 * l0) - 2 * e * sin(m) + 4 * e * y * sin(m) * cos(2 * l0) - 0.5 * y * y * sin(4 * l0) - 1.25 * e * e * sin(2 * m))) / RAD;
  const distance = (1.000001018 * (1 - e * e)) / (1 + e * cos(m + center));
  const minutes = (((ms % DAY_MS) + DAY_MS) % DAY_MS) / 60000;
  const ha = (minutes + eot + 4 * lon) / 4 - 180;
  return {...place, lambda, eot, distance, ha, ...horizontal(ha, place.dec, lat)};
}

export function moon(ms, lat, lon) {
  const t = centuries(ms);
  const anomaly = 134.9 + 477198.85 * t;
  const lambda = wrap(218.32 + 481267.881 * t + 6.29 * sin(anomaly) - 1.27 * sin(259.2 - 413335.38 * t) + 0.66 * sin(235.7 + 890534.23 * t)
    + 0.21 * sin(269.9 + 954397.7 * t) - 0.19 * sin(357.5 + 35999.05 * t) - 0.11 * sin(186.6 + 966404.05 * t));
  const beta = 5.13 * sin(93.3 + 483202.03 * t) + 0.28 * sin(228.2 + 960400.87 * t) - 0.28 * sin(318.3 + 6003.18 * t) - 0.17 * sin(217.6 - 407332.2 * t);
  const parallax = 0.9508 + 0.0518 * cos(anomaly) + 0.0095 * cos(259.2 - 413335.38 * t) + 0.0078 * cos(235.7 + 890534.23 * t) + 0.0028 * cos(269.9 + 954397.7 * t);
  const place = equatorial(lambda, beta, obliquity(t));
  const distance = EARTH / sin(parallax);
  const ha = sidereal(ms) + lon - place.ra;
  const seen = horizontal(ha, place.dec, lat);
  const light = sun(ms, lat, lon);
  const dra = light.ra - place.ra;
  const elongation = acos(sin(light.dec) * sin(place.dec) + cos(light.dec) * cos(place.dec) * cos(dra));
  const phase = atan2(light.distance * AU * sin(elongation), distance - light.distance * AU * cos(elongation));
  const limb = wrap(atan2(cos(light.dec) * sin(dra), sin(light.dec) * cos(place.dec) - cos(light.dec) * sin(place.dec) * cos(dra)));
  const parallactic = atan2(sin(ha), tan(lat) * cos(place.dec) - sin(place.dec) * cos(ha));
  return {
    ...place, lambda, beta, distance, phase, limb,
    alt: lowered(seen.alt, distance),
    az: seen.az,
    lit: (1 + cos(phase)) / 2,
    tilt: wrap(limb - parallactic),
    waxing: wrap(lambda - light.lambda) < 180,
  };
}

export function starsAt(ms, lat, lon) {
  const current = precession(centuries(ms));
  const seen = horizonOf(lat);
  const turn = sidereal(ms) + lon;
  return ([ra, dec, mag]) => {
    const now = current(ra, dec);
    const {alt, az} = seen(turn - now.ra, now.dec);
    return {alt, az, mag};
  };
}

export function starsAbove(lowest, ms, {latitude, longitude}) {
  const edge = lowest - MARGIN - DRIFT_PER_CENTURY * Math.abs(centuries(ms));
  const least = edge > -90 ? sin(edge) : -Infinity;
  const turn = sidereal(ms) + longitude;
  const [sinLat, cosLat] = [sin(latitude), cos(latitude)];
  return ([ra, dec]) => sinLat * sin(dec) + cosLat * cos(dec) * cos(turn - ra) >= least;
}

export function star(entry, ms, lat, lon) {
  return starsAt(ms, lat, lon)(entry);
}

export function subsolar(ms) {
  const light = sun(ms, 0, 0);
  return {latitude: light.dec, longitude: signed(light.ra - sidereal(ms))};
}

export function hex(text) {
  return [1, 3, 5].map((index) => parseInt(text.slice(index, index + 2), 16));
}

export function mix(from, to, share) {
  return from.map((value, index) => value + (to[index] - value) * share);
}

export function css(rgb) {
  return `rgb(${rgb.map((value) => Math.round(value)).join(" ")})`;
}

export function luminance(rgb) {
  const [r, g, b] = rgb.map((value) => {
    const channel = Math.round(value) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first, second) {
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

export function skyAt(alt) {
  const level = clamp(alt, SKY[0][0], SKY[SKY.length - 1][0]);
  const index = Math.max(SKY.findIndex(([edge]) => edge >= level), 1);
  const [low, lowTop, lowBottom] = SKY[index - 1];
  const [high, highTop, highBottom] = SKY[index];
  const share = (level - low) / (high - low);
  return {top: mix(hex(lowTop), hex(highTop), share), bottom: mix(hex(lowBottom), hex(highBottom), share)};
}

export function stage(alt) {
  return STAGES.find(([edge]) => alt < edge)[1];
}

export function starlight(alt) {
  return clamp((-alt - 6) / 10, 0, 1);
}

export function textFor(top, bottom) {
  const both = (text) => Math.min(contrast(text, top), contrast(text, bottom));
  const light = both(BLACK) >= 4.5 || (both(WHITE) < 4.5 && contrast(BLACK, top) >= contrast(WHITE, top));
  const text = light ? BLACK : WHITE;
  return {text, scheme: light ? "light" : "dark", legible: both(text) >= 4.5 ? "all" : "top"};
}

export function tones(ms, latitude, longitude, colors) {
  const light = sun(ms, latitude, longitude);
  const custom = Boolean(colors) && COLOR.test(colors.top || "") && COLOR.test(colors.bottom || "");
  const {top, bottom} = custom ? {top: hex(colors.top), bottom: hex(colors.bottom)} : skyAt(light.alt);
  return {top, bottom, custom, ...textFor(top, bottom), stage: stage(light.alt), altitude: light.alt};
}

export function zoneNow() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function zonePlace(zone, fallback) {
  if (Object.hasOwn(DATA.zones, zone)) {
    const spot = DATA.zones[zone];
    return {latitude: spot[0], longitude: spot[1], source: "timezone"};
  }
  if (fallback && finite(fallback.latitude) && finite(fallback.longitude)) {
    return {latitude: Number(fallback.latitude), longitude: Number(fallback.longitude), source: "default"};
  }
  return {latitude: 0, longitude: 0, source: "none"};
}

export function skyPlace(latitude, longitude, gps, zoned) {
  if (finite(latitude) && finite(longitude)) {
    return {latitude: Number(latitude), longitude: Number(longitude), source: "attribute"};
  }
  return gps ? {...gps, source: "gps"} : zoned;
}

const SCALES = {"0.1": 10, "0.01": 100, exact: 0, "no-gps": 10};

export function publicPlace(where, precision, withoutGps) {
  const shown = precision === "no-gps" ? withoutGps : where;
  if (shown.source === "none") {
    return {latitude: null, longitude: null};
  }
  const scale = Object.hasOwn(SCALES, precision) ? SCALES[precision] : SCALES["0.1"];
  const round = (value) => (scale ? Math.round(value * scale) / scale : value);
  return {latitude: round(shown.latitude), longitude: round(shown.longitude)};
}

export const STAGE_LABELS = {night: "Night", astronomical: "Astronomical twilight", nautical: "Nautical twilight", civil: "Civil twilight", golden: "Golden hour", day: "Day"};
export const SOURCE_LABELS = {attribute: "set by the page", gps: "precise location", timezone: "from the timezone", default: "deployment default", none: "unknown place"};

export function describe(look, where, covered) {
  const latitude = `${Math.abs(where.latitude).toFixed(1)}° ${where.latitude >= 0 ? "N" : "S"}`;
  const longitude = `${Math.abs(where.longitude).toFixed(1)}° ${where.longitude >= 0 ? "E" : "W"}`;
  return `${STAGE_LABELS[look.stage]} · ${latitude} ${longitude} · ${SOURCE_LABELS[where.source]}${covered ? " · this page keeps its own background" : ""}`;
}

export function home(config) {
  if (finite(config.latitude) && finite(config.longitude)) {
    return {latitude: Number(config.latitude), longitude: Number(config.longitude)};
  }
  const zoned = zonePlace(config.zone, null);
  return zoned.source === "timezone" ? {latitude: zoned.latitude, longitude: zoned.longitude} : null;
}

let landBits = null;

export function landAt(latitude, longitude) {
  landBits ??= Uint8Array.from(atob(DATA.land), (char) => char.charCodeAt(0));
  const row = clamp(Math.floor((90 - latitude) / (180 / LAND.height)), 0, LAND.height - 1);
  const column = clamp(Math.floor(wrap(longitude + 180) / (360 / LAND.width)), 0, LAND.width - 1);
  const index = row * LAND.width + column;
  return Boolean((landBits[index >> 3] >> (7 - (index & 7))) & 1);
}

export function globePoint(x, y, center) {
  const rho = Math.hypot(x, y);
  if (rho > 1) {
    return null;
  }
  const c = Math.asin(rho) / RAD;
  const latitude = rho === 0 ? center.latitude : asin(cos(c) * sin(center.latitude) + (y * sin(c) * cos(center.latitude)) / rho);
  const longitude = signed(center.longitude + atan2(x * sin(c), rho * cos(c) * cos(center.latitude) - y * sin(c) * sin(center.latitude)));
  return {latitude, longitude};
}

export function daylight(point, light) {
  return sin(point.latitude) * sin(light.latitude) + cos(point.latitude) * cos(light.latitude) * cos(point.longitude - light.longitude);
}

export function globeSpot(point, center) {
  const turned = point.longitude - center.longitude;
  return {
    x: cos(point.latitude) * sin(turned),
    y: cos(center.latitude) * sin(point.latitude) - sin(center.latitude) * cos(point.latitude) * cos(turned),
    visible: daylight(point, center) >= 0,
  };
}

export function gridOf(text, width, height, depth) {
  const bytes = Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  const cells = new Uint8Array(width * height);
  for (let index = 0; index < cells.length; index += 1) {
    let value = 0;
    for (let bit = index * depth; bit < (index + 1) * depth; bit += 1) {
      value = (value << 1) | ((bytes[bit >> 3] >> (7 - (bit & 7))) & 1);
    }
    cells[index] = value;
  }
  return {width, height, depth, cells};
}

export function gridShare(latitude, longitude, grid) {
  const {width, height, depth, cells} = grid;
  const row = clamp((90 - latitude) / (180 / height) - 0.5, 0, height - 1);
  const column = wrap(longitude + 180) / (360 / width) - 0.5;
  const top = Math.floor(row);
  const left = Math.floor(column);
  const at = (y, x) => cells[Math.min(y, height - 1) * width + (((x % width) + width) % width)];
  const across = column - left;
  const upper = at(top, left) + (at(top, left + 1) - at(top, left)) * across;
  const lower = at(top + 1, left) + (at(top + 1, left + 1) - at(top + 1, left)) * across;
  return (upper + (lower - upper) * (row - top)) / ((1 << depth) - 1);
}
