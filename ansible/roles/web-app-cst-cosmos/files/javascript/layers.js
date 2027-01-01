// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {BLACK, WHITE, contrast, css, mix, starsAt} from "./astro/astro.js";
import {DATA} from "./upstream/data.js";
import {atan2, clamp, cos, sin, wrap} from "./astro/math.js";
import {COLORS, RISING, locator, longPath, passage, skyPaths} from "./astro/paths.js";
import {PLANET_NAMES, planet, planetNamed} from "./astro/planets.js";
import {Later, lateFrom} from "./dom.js";

const late = lateFrom(import.meta.url);
export const LINE = {alpha: 0.4, width: 1, dash: [5, 4], below: [1, 3], dim: 0.4, mark: 1.4};
export const DAY = {contrast: 3, fill: 0.55, outline: 1, soft: 5};
export const SYMBOL = {font: "500 12px system-ui, sans-serif", gap: 6, height: 14};
export const FIGURES = {line: [138, 160, 204], zodiac: [200, 152, 255], alpha: 0.55, ecliptic: 0.3, width: 1.2, label: 0.6, font: "italic 500 11px system-ui, sans-serif", height: 13};
export const SPELLED = {Bootes: "Boötes"};
const BANDS = [2000, 6000, 12000, 18000, 25000];
const HAZE = {most: 0.8, depth: 15000};
const MEADOW = {crest: [92, 130, 88], foot: [50, 84, 60], night: [26, 50, 44], air: 0.12, dark: -8, bright: 12};
const LEGIBLE = {crest: 5.2, foot: 4.6};
const BEND = 2;
const courses = new WeakMap();

export function glow(mag) {
  return {alpha: clamp(1.15 - mag * 0.17, 0.25, 1), radius: clamp(1.9 - 0.32 * mag, 0.45, 2.6)};
}

function farthest(color) {
  return contrast(BLACK, color) >= contrast(WHITE, color) ? BLACK : WHITE;
}

function toned(base, toward, against, least) {
  let [low, high] = [0, 1];
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (contrast(mix(base, toward, middle), against) >= least) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return mix(base, toward, high).map((value) => (farthest(against) === BLACK ? Math.floor(value) : Math.ceil(value)));
}

export function tintInk(sky, base) {
  return toned(base, farthest(sky), sky, DAY.contrast);
}

export function dayInk(sky) {
  return tintInk(sky, sky);
}

export function nameInk(back, alpha) {
  if (contrast(mix(back, WHITE, alpha), back) >= DAY.soft) {
    return `rgb(255 255 255 / ${alpha})`;
  }
  return css(contrast(BLACK, back) >= contrast(WHITE, back) ? BLACK : WHITE);
}

function centroid(vertices) {
  const [x, y, z] = vertices.reduce((sum, [ra, dec]) => [sum[0] + cos(dec) * cos(ra), sum[1] + cos(dec) * sin(ra), sum[2] + sin(dec)], [0, 0, 0]);
  return [wrap(atan2(y, x)), atan2(z, Math.hypot(x, y)), 0];
}

export function figureSet(constellations) {
  const known = new Set(DATA.stars.map((entry) => entry.join("|")));
  const lonely = new Map();
  const figures = constellations.map(([, name, zodiac, lines]) => {
    const vertices = new Map(lines.flat().map((vertex) => [vertex.join("|"), vertex]));
    for (const [key, vertex] of vertices) {
      if (!known.has(key)) {
        lonely.set(key, vertex);
      }
    }
    return {name: name in SPELLED ? SPELLED[name] : name, zodiac, lines, center: centroid([...vertices.values()])};
  });
  return {figures, lonely: [...lonely.values()]};
}

export function skyBehind(look, top, bottom, spot) {
  const [dx, dy] = [bottom.x - top.x, bottom.y - top.y];
  const share = clamp(((spot.x - top.x) * dx + (spot.y - top.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return mix(look.top, look.bottom, share);
}

export class Overlay {
  #cache = null;
  #figures;

  constructor(loaded, told) {
    this.#figures = new Later("the constellation figures", () => late("./upstream/constellations.js").then(({CONSTELLATIONS}) => figureSet(CONSTELLATIONS)), loaded, told);
  }

  get failed() {
    return this.#figures.failed;
  }

  layers(shown, picked, ms, where, bare) {
    const {planets, daystars, paths, span, constellations} = shown;
    const figured = constellations === "on";
    if (!paths.length && planets !== "on" && daystars !== "on" && !figured) {
      this.#cache = null;
      return null;
    }
    const drawn = this.#drawn({paths, span, picked}, Math.floor(ms / 1000) * 1000, where, bare, figured);
    const figures = figured ? this.#figures.ask() : null;
    return {
      paths: drawn.paths, planets: PLANET_NAMES.filter((name) => planets === "on" || paths.includes(name)), daystars: daystars === "on",
      figures: figures ? {...figures, ecliptic: drawn.ecliptic} : null,
    };
  }

  forget() {
    this.#figures.forget();
  }

  #drawn(chosen, second, where, bare, figured) {
    const key = [second, where.latitude, where.longitude, chosen.paths.join("."), chosen.span, bare, chosen.picked, figured].join("|");
    if (this.#cache?.key !== key) {
      this.#cache = {key, paths: skyPaths(chosen, second, where, bare), ecliptic: figured ? longPath("sun", second, where) : null};
    }
    return this.#cache;
  }
}

export function planetFacts(name, ms, where) {
  const body = planetNamed(name);
  const pass = passage(locator(name), ms, where, RISING.planet);
  return {label: body.label, color: body.color, mag: planet(body, ms, where.latitude, where.longitude).mag, rise: pass.rise, set: pass.set};
}

function fillDot(paint, spot, {radius, fill, alpha}) {
  paint.globalAlpha = alpha;
  paint.fillStyle = fill;
  paint.beginPath();
  paint.arc(spot.x, spot.y, radius, 0, Math.PI * 2);
  paint.fill();
}

export function dayDot(paint, spot, dot, ink) {
  fillDot(paint, spot, dot);
  paint.globalAlpha = 1;
  paint.strokeStyle = css(ink);
  paint.lineWidth = DAY.outline;
  paint.stroke();
}

function shineDot(paint, scene, point, spot, look) {
  const {fill, shine, day} = look;
  const {alpha, radius} = glow(spot.mag);
  if (day) {
    dayDot(paint, point, {radius, fill, alpha: alpha * Math.max(shine, DAY.fill) * scene.dim(spot.alt)}, dayInk(scene.sky(point)));
  } else {
    fillDot(paint, point, {radius, fill, alpha: shine * alpha * scene.dim(spot.alt)});
  }
}

function visible(scene, point) {
  return Math.abs(point.lon) <= scene.reach;
}

function onSky(scene, spot, margin) {
  const point = scene.at(spot.alt, spot.az);
  return (scene.bare || scene.clearance(spot.alt, spot.az) > 0) && visible(scene, point) && scene.inside(point, margin) ? point : null;
}

function parted(first, second, time, bare) {
  const {spot: from, over: high} = first;
  const {spot: to, over: low} = second;
  if (high > 0 && low > 0) {
    return [{style: time, from, to}];
  }
  if (high <= 0 && low <= 0) {
    return bare ? [{style: "below", from, to}] : [];
  }
  const share = high / (high - low);
  const cut = {x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share};
  const [up, down] = high > 0 ? [[from, cut], [cut, to]] : [[cut, to], [from, cut]];
  const above = {style: time, from: up[0], to: up[1]};
  return bare ? [above, {style: "below", from: down[0], to: down[1]}] : [above];
}

export function segments(path, scene, now) {
  const found = [];
  const timed = (a, b) => ((a.ms + b.ms) / 2 <= now ? "past" : "future");
  const seen = path.points.map((point) => {
    const spot = scene.at(point.alt, point.az);
    return visible(scene, spot) ? {spot, over: scene.clearance(point.alt, point.az)} : null;
  });
  for (let index = 1; index < seen.length; index += 1) {
    const [first, second] = [seen[index - 1], seen[index]];
    if (!first || !second || Math.abs(first.spot.x - second.spot.x) > scene.width / 2) {
      continue;
    }
    found.push(...parted(first, second, timed(path.points[index - 1], path.points[index]), scene.bare));
  }
  return found;
}

function paintMarks(paint, scene, marks) {
  for (const mark of marks) {
    const spot = onSky(scene, mark, 4);
    if (spot) {
      paint.beginPath();
      paint.arc(spot.x, spot.y, LINE.mark, 0, Math.PI * 2);
      paint.fill();
    }
  }
}

export function paintPaths(paint, scene, paths, now) {
  const styles = {past: [[], 1], future: [LINE.dash, 1], below: [LINE.below, LINE.dim]};
  paint.lineWidth = LINE.width;
  for (const path of paths) {
    const color = css(COLORS[path.name]);
    const parts = segments(path, scene, now);
    for (const [style, [dash, dim]] of Object.entries(styles)) {
      const chosen = parts.filter((part) => part.style === style);
      if (chosen.length) {
        paint.globalAlpha = LINE.alpha * dim;
        paint.strokeStyle = color;
        paint.setLineDash(dash);
        paint.beginPath();
        chosen.forEach(({from, to}) => {
          paint.moveTo(from.x, from.y);
          paint.lineTo(to.x, to.y);
        });
        paint.stroke();
      }
    }
    paint.fillStyle = color;
    paint.globalAlpha = LINE.alpha;
    paintMarks(paint, scene, path.marks);
  }
  paint.setLineDash([]);
  paint.globalAlpha = 1;
}

export function paintPlanets(paint, scene, names, moment) {
  const {ms, where, shine, day} = moment;
  const drawn = [];
  for (const name of names) {
    const body = planetNamed(name);
    const spot = planet(body, ms, where.latitude, where.longitude);
    const point = onSky(scene, spot, 4);
    if (!point || !(shine > 0 || day)) {
      continue;
    }
    shineDot(paint, scene, point, spot, {fill: css(body.color), shine, day});
    drawn.push({index: name, planet: name, label: body.label, symbol: body.symbol, x: point.x, y: point.y, mag: spot.mag});
  }
  paint.globalAlpha = 1;
  return drawn;
}

export function overlaps(box, others) {
  return others.some((other) => box.x < other.x + other.width && other.x < box.x + box.width && box.y < other.y + other.height && other.y < box.y + box.height);
}

export function paintSymbols(paint, planets, taken) {
  paint.font = SYMBOL.font;
  paint.textAlign = "left";
  const boxes = [...taken];
  for (const point of planets) {
    const width = paint.measureText(point.symbol).width;
    const spots = [
      {x: point.x - SYMBOL.gap - width, y: point.y - SYMBOL.height / 2},
      {x: point.x - width / 2, y: point.y + SYMBOL.gap},
      {x: point.x - width / 2, y: point.y - SYMBOL.gap - SYMBOL.height},
      {x: point.x + SYMBOL.gap, y: point.y + SYMBOL.gap},
    ].map((spot) => ({...spot, width, height: SYMBOL.height}));
    const free = spots.find((box) => !overlaps(box, boxes));
    if (free) {
      boxes.push(free);
      paint.fillStyle = css(COLORS[point.planet]);
      paint.fillText(point.symbol, free.x, free.y + SYMBOL.height - 3);
    }
  }
  return boxes;
}

export function paintFigures(paint, scene, layer, moment) {
  const {figures, lonely, ecliptic} = layer;
  const {ms, where, shine, day} = moment;
  const strokes = new Map();
  const ink = (base, spot) => css(day ? tintInk(scene.sky(spot), base) : base);
  const locate = starsAt(ms, where.latitude, where.longitude);
  const sight = (vertex) => ({ms: 0, ...locate(vertex)});
  const trace = (base, alpha, path) => {
    for (const {style, from, to} of segments(path, scene, Infinity)) {
      const color = ink(base, {x: (from.x + to.x) / 2, y: (from.y + to.y) / 2});
      const key = [color, alpha, style].join("|");
      if (!strokes.has(key)) {
        strokes.set(key, {color, alpha: (day ? 1 : alpha * shine) * (style === "below" ? LINE.dim : 1), dash: style === "below" ? LINE.below : [], parts: []});
      }
      strokes.get(key).parts.push([from, to]);
    }
  };
  trace(COLORS.sun, FIGURES.ecliptic, ecliptic);
  const anchors = [];
  for (const {name, zodiac, lines, center} of figures) {
    const base = zodiac ? FIGURES.zodiac : FIGURES.line;
    lines.forEach((line) => trace(base, FIGURES.alpha, {points: line.map(sight)}));
    const spot = sight(center);
    const point = onSky(scene, spot, 0);
    if (point) {
      anchors.push({name, x: point.x, y: point.y, color: ink(base, point), alpha: day ? 1 : FIGURES.label * shine * scene.dim(spot.alt)});
    }
  }
  paint.lineWidth = FIGURES.width;
  for (const {color, alpha, dash, parts} of strokes.values()) {
    paint.globalAlpha = alpha;
    paint.strokeStyle = color;
    paint.setLineDash(dash);
    paint.beginPath();
    parts.forEach(([from, to]) => {
      paint.moveTo(from.x, from.y);
      paint.lineTo(to.x, to.y);
    });
    paint.stroke();
  }
  paint.setLineDash([]);
  for (const vertex of lonely) {
    const spot = sight(vertex);
    const point = onSky(scene, spot, 4);
    if (!point) {
      continue;
    }
    shineDot(paint, scene, point, spot, {fill: "#ffffff", shine, day});
  }
  paint.globalAlpha = 1;
  return anchors;
}

export function paintFigureNames(paint, anchors, taken) {
  paint.font = FIGURES.font;
  paint.textAlign = "center";
  const boxes = [...taken];
  for (const {name, x, y, color, alpha} of anchors) {
    const width = paint.measureText(name).width;
    const free = [0, 1, -1, 2, -2, 3, -3]
      .map((lines) => ({x: x - width / 2, y: y + lines * FIGURES.height - FIGURES.height / 2, width, height: FIGURES.height}))
      .find((box) => !overlaps(box, boxes));
    if (free) {
      boxes.push(free);
      paint.globalAlpha = alpha;
      paint.fillStyle = color;
      paint.fillText(name, x, free.y + FIGURES.height - 3);
    }
  }
  paint.globalAlpha = 1;
}

export async function hillsOf(module, request) {
  if (!module.ridges) {
    return {profile: await module.skyline(request), ridges: null};
  }
  const ridges = await module.ridges({...request, bands: BANDS});
  if (ridges.length !== BANDS.length || !ridges.every(({from, to, angles}) => angles.length === 360 && [from, to, ...angles].every(Number.isFinite))) {
    throw new TypeError("the horizon library left out a ridge, its distance or one of its 360 angles");
  }
  return {profile: null, ridges: [...ridges].sort((near, far) => far.from - near.from)};
}

export function haze({from, to}) {
  return HAZE.most * (1 - Math.exp(-(from + to) / 2 / HAZE.depth));
}

function raised(angle, relief) {
  return relief > 1 && angle > 0 ? atan2(relief * sin(angle), cos(angle)) : angle;
}

export function terrain({profile, ridges}, relief) {
  const measured = profile && relief > 1 ? [{from: 0, to: 0, angles: profile}] : ridges;
  if (!measured) {
    return {profile, ridges: null};
  }
  const covered = Array(360).fill(-90);
  const drawn = [...measured].reverse().map(({from, to, angles}) => {
    angles.forEach((angle, azimuth) => (covered[azimuth] = Math.max(covered[azimuth], raised(angle, relief))));
    return {from, to, angles: [...covered]};
  }).reverse();
  return {profile: drawn[0].angles, ridges: drawn};
}

function bare(look, share) {
  const daylight = clamp((look.altitude - MEADOW.dark) / (MEADOW.bright - MEADOW.dark), 0, 1);
  return look.custom
    ? mix(look.bottom, [4, 6, 10], 0.72 + 0.18 * share)
    : mix(mix(MEADOW.night, mix(MEADOW.crest, MEADOW.foot, share), daylight), look.bottom, MEADOW.air);
}

function behindText(color, text, toward, least) {
  return contrast(color, text) >= least ? color : toned(color, toward, text, least);
}

export function soil(look, share, far) {
  const {text, bottom} = look;
  const away = farthest(text);
  const crest = behindText(bare(look, 0), text, away, LEGIBLE.crest);
  const foot = behindText(bare(look, 1), text, crest, LEGIBLE.foot);
  const air = behindText(bottom, text, away, LEGIBLE.foot);
  const high = behindText(mix(crest, air, far), text, away, LEGIBLE.foot);
  return mix(high, behindText(mix(foot, air, far), text, high, LEGIBLE.foot), share);
}

export function soilInk(paint, sight, low, look, far) {
  const ink = paint.createLinearGradient(0, low.y, 0, low.y + Math.max(sight.height - sight.cy, 1));
  ink.addColorStop(0, css(soil(look, 0, far)));
  ink.addColorStop(1, css(soil(look, 1, far)));
  return ink;
}

function bends(angles) {
  return angles.flatMap((angle, azimuth) => {
    const next = angles[(azimuth + 1) % 360];
    const parts = Math.max(1, Math.ceil(Math.abs(next - angle) / BEND));
    return Array.from({length: parts}, (_, part) => {
      const [az, alt] = [azimuth + part / parts, angle * (1 - part / parts) + (next * part) / parts];
      return {az, x: sin(az) * cos(alt), y: -sin(alt), z: cos(az) * cos(alt)};
    });
  });
}

export function around(angles, back) {
  if (!courses.has(angles)) {
    courses.set(angles, bends(angles));
  }
  const course = courses.get(angles);
  return [...course.filter(({az}) => az > back), ...course.filter(({az}) => az < back)];
}

function under(from, to, spot) {
  return (from.x <= spot.x) !== (to.x <= spot.x) && from.y + ((to.y - from.y) * (spot.x - from.x)) / (to.x - from.x) < spot.y;
}

export function enclosed({width, height, kx}, line, sky) {
  const turns = [-720, -360, 0, 360, 720].map((turn) => kx * turn);
  const across = line.map(({x}) => x);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  const bottom = Math.max(height, ...line.map(({y}) => y)) + 2;
  const shapes = turns
    .filter((turn) => right + turn >= 0 && left + turn <= width)
    .map((turn) => [...line, {x: line.at(-1).x, y: bottom}, {x: line[0].x, y: bottom}].map(({x, y}) => ({x: x + turn, y})));
  const crossed = turns.map((turn) => ({x: sky.x - turn, y: sky.y})).flatMap((spot) => line.slice(1).filter((to, index) => under(line[index], to, spot)));
  return crossed.length % 2 ? [[{x: -2, y: -2}, {x: width + 2, y: -2}, {x: width + 2, y: bottom}, {x: -2, y: bottom}], ...shapes] : shapes;
}

export function draft(paint, shapes) {
  paint.beginPath();
  for (const spots of shapes) {
    spots.forEach((spot, index) => (index ? paint.lineTo(spot.x, spot.y) : paint.moveTo(spot.x, spot.y)));
    paint.closePath();
  }
}
