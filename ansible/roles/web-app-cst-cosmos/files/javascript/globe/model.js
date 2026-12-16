// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {STAGES, css, globeSpot, gridShare, moon, subsolar, sun} from "../astro/astro.js";
import {DAY_MS, MINUTE, asin, atan2, clamp, cos, finite, signed, sin, wrap} from "../astro/math.js";
import {COLORS} from "../astro/paths.js";

export const GLOBE = {min: 8, max: 512, size: 32, backing: 512, fine: 96, marker: 16, turn: 600, tilt: 20, lead: 50};

const LAND_NIGHT = [24, 34, 30];
const LAND_DAY = [96, 140, 84];
const SEA_NIGHT = [8, 16, 34];
const SEA_DAY = [38, 98, 168];
const LIGHT = [255, 214, 138];
const SHARES = {night: 0, astronomical: 0.12, nautical: 0.3, civil: 0.55, golden: 1, day: 1};
const BLEND = 0.5;
const LIMITS = STAGES.slice(0, -1).map(([edge, name], index) => ({low: sin(edge - BLEND), high: sin(edge + BLEND), below: SHARES[name], above: SHARES[STAGES[index + 1][1]]}));
const ACTIONS = ["settings", "explore", "event", "none"];

function normal({latitude, longitude}) {
  return [cos(latitude) * cos(longitude), cos(latitude) * sin(longitude), sin(latitude)];
}

function smooth(value) {
  const share = clamp((value - 0.25) / 0.5, 0, 1);
  return share * share * (3 - 2 * share);
}

export function sunView(ms) {
  return {latitude: GLOBE.tilt, longitude: signed(subsolar(ms).longitude + GLOBE.lead)};
}

export function globeCentre(own, sky, zoned, ms) {
  const place = (latitude, longitude) => ({latitude: Number(latitude), longitude: Number(longitude), view: "place"});
  const sunward = () => ({...sunView(ms), view: "sun"});
  if (own.center === "sun") {
    return sunward();
  }
  if (finite(own.latitude) && finite(own.longitude)) {
    return place(own.latitude, own.longitude);
  }
  if (sky) {
    return finite(sky.latitude) && finite(sky.longitude) ? place(sky.latitude, sky.longitude) : sunward();
  }
  return zoned.source === "timezone" ? place(zoned.latitude, zoned.longitude) : sunward();
}

function lightShare(latitude, longitude, grid, edge) {
  const {width, height, depth, cells} = grid;
  const span = Math.round(width / (Math.PI * edge));
  if (span < 2) {
    return gridShare(latitude, longitude, grid);
  }
  const top = Math.round((90 - latitude) / (180 / height) - span / 2);
  const left = Math.round(wrap(longitude + 180) / (360 / width) - span / 2);
  let sum = 0;
  for (let row = top; row < top + span; row += 1) {
    const line = clamp(row, 0, height - 1) * width;
    for (let column = left; column < left + span; column += 1) {
      sum += cells[line + (((column % width) + width) % width)];
    }
  }
  return sum / (span * span * ((1 << depth) - 1));
}

export function globeTable(edge, center, grids) {
  const table = new Float32Array(edge * edge * 5);
  const up = normal(center);
  const east = [-sin(center.longitude), cos(center.longitude), 0];
  const north = [-sin(center.latitude) * cos(center.longitude), -sin(center.latitude) * sin(center.longitude), cos(center.latitude)];
  for (let row = 0; row < edge; row += 1) {
    const y = 1 - ((row + 0.5) / edge) * 2;
    for (let column = 0; column < edge; column += 1) {
      const x = ((column + 0.5) / edge) * 2 - 1;
      const depth = 1 - x * x - y * y;
      if (depth < 0) {
        continue;
      }
      const w = Math.sqrt(depth);
      const point = [0, 1, 2].map((axis) => w * up[axis] + x * east[axis] + y * north[axis]);
      const latitude = asin(point[2]);
      const longitude = atan2(point[1], point[0]);
      const land = smooth(gridShare(latitude, longitude, grids.land));
      const light = grids.lights ? lightShare(latitude, longitude, grids.lights, edge) : 0;
      table.set([...point, land, light], (row * edge + column) * 5);
    }
  }
  return table;
}

export function globeShare(sine) {
  for (const {low, high, below, above} of LIMITS) {
    if (sine <= low) {
      return below;
    }
    if (sine < high) {
      return below + ((above - below) * (sine - low)) / (high - low);
    }
  }
  return LIMITS[LIMITS.length - 1].above;
}

export function shade(table, light, pixels) {
  const [sx, sy, sz] = normal(light);
  for (let at = 0, index = 0; at < table.length; at += 5, index += 4) {
    const x = table[at];
    const y = table[at + 1];
    const z = table[at + 2];
    if (x === 0 && y === 0 && z === 0) {
      pixels[index + 3] = 0;
      continue;
    }
    const land = table[at + 3];
    const day = globeShare(x * sx + y * sy + z * sz);
    const glow = table[at + 4] * (1 - day);
    for (let channel = 0; channel < 3; channel += 1) {
      const night = SEA_NIGHT[channel] + (LAND_NIGHT[channel] - SEA_NIGHT[channel]) * land;
      const bright = SEA_DAY[channel] + (LAND_DAY[channel] - SEA_DAY[channel]) * land;
      const base = night + (bright - night) * day;
      pixels[index + channel] = Math.round(base + (LIGHT[channel] - base) * glow);
    }
    pixels[index + 3] = 255;
  }
  return pixels;
}

export function globeMarks(ms, center) {
  const spot = globeSpot(subsolar(ms), center);
  return {
    sun: sun(ms, center.latitude, center.longitude).az,
    moon: moon(ms, center.latitude, center.longitude).az,
    subsolar: spot.visible ? {x: spot.x, y: spot.y} : null,
    place: center.view === "place",
  };
}

export function paintMarks(paint, marks, edge, size) {
  const middle = edge / 2;
  const disc = (x, y, radius, color) => {
    paint.fillStyle = css(color);
    paint.beginPath();
    paint.arc(x, y, radius, 0, Math.PI * 2);
    paint.fill();
  };
  const rim = (azimuth, share, least, color) => {
    const radius = Math.max(share * edge, least) / 2;
    const reach = middle - radius;
    disc(middle + reach * sin(azimuth), middle - reach * cos(azimuth), radius, color);
  };
  if (marks.subsolar) {
    disc(middle + marks.subsolar.x * middle, middle - marks.subsolar.y * middle, Math.max(0.06 * edge, 2) / 2, COLORS.sun);
  }
  rim(marks.moon, 0.09, 2, COLORS.moon);
  rim(marks.sun, 0.14, 3, COLORS.sun);
  if (marks.place && size > GLOBE.marker) {
    const width = Math.max(0.03 * edge, 1);
    paint.beginPath();
    paint.arc(middle, middle, 0.09 * edge, 0, Math.PI * 2);
    paint.strokeStyle = "rgb(0 0 0 / 0.65)";
    paint.lineWidth = width + 2;
    paint.stroke();
    paint.strokeStyle = "rgb(255 255 255)";
    paint.lineWidth = width;
    paint.stroke();
  }
}

export function turn(from, to, share) {
  if (share <= 0) {
    return {latitude: from.latitude, longitude: from.longitude};
  }
  if (share >= 1) {
    return {latitude: to.latitude, longitude: to.longitude};
  }
  const a = normal(from);
  const b = normal(to);
  const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const angle = Math.atan2(Math.hypot(...cross), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
  if (angle < 1e-12) {
    return {latitude: to.latitude, longitude: to.longitude};
  }
  const first = Math.sin((1 - share) * angle) / Math.sin(angle);
  const second = Math.sin(share * angle) / Math.sin(angle);
  const [x, y, z] = [0, 1, 2].map((axis) => first * a[axis] + second * b[axis]);
  return {latitude: asin(z / Math.hypot(x, y, z)), longitude: atan2(y, x)};
}

export function repaintDelay(edge) {
  return Math.max(DAY_MS / (Math.PI * edge), MINUTE);
}

export function globeSize(value) {
  if (value === "text") {
    return "1em";
  }
  if (value === "fill") {
    return "100%";
  }
  const wanted = Number(value);
  return finite(value) && wanted > 0 ? `${clamp(Math.round(wanted), GLOBE.min, GLOBE.max)}px` : `${GLOBE.size}px`;
}

export function globeAction(value, sky) {
  const action = ACTIONS.includes(value) ? value : "settings";
  return sky || action === "event" ? action : "none";
}
