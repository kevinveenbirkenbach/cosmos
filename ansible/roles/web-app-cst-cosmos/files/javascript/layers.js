// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {BLACK, WHITE, contrast, css, mix, starsAt} from "./astro/astro.js";
import {DATA} from "./upstream/data.js";
import {atan2, clamp, cos, sin, wrap} from "./astro/math.js";
import {COLORS, RISING, locator, longPath, passage, skyPaths} from "./astro/paths.js";
import {PLANET_NAMES, planet, planetNamed} from "./astro/planets.js";

export const LINE = {alpha: 0.4, width: 1, dash: [5, 4], below: [1, 3], dim: 0.4, mark: 1.4};
export const DAY = {contrast: 3, fill: 0.55, outline: 1, soft: 5};
export const SYMBOL = {font: "500 12px system-ui, sans-serif", gap: 6, height: 14};
export const FIGURES = {line: [138, 160, 204], zodiac: [200, 152, 255], alpha: 0.55, ecliptic: 0.3, width: 1.2, label: 0.6, font: "italic 500 11px system-ui, sans-serif", height: 13};
export const SPELLED = {Bootes: "Boötes"};

export function glow(mag) {
  return {alpha: clamp(1.15 - mag * 0.17, 0.25, 1), radius: clamp(1.9 - 0.32 * mag, 0.45, 2.6)};
}

export function tintInk(sky, base) {
  const toward = contrast(BLACK, sky) >= contrast(WHITE, sky) ? BLACK : WHITE;
  let [low, high] = [0, 1];
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (contrast(mix(base, toward, middle), sky) >= DAY.contrast) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return mix(base, toward, high).map((value) => (toward === BLACK ? Math.floor(value) : Math.ceil(value)));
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
  failed = false;
  #cache = null;
  #figures = null;
  #loading = null;
  #loaded;
  #told;

  constructor(loaded, told = null) {
    this.#loaded = loaded;
    this.#told = told;
  }

  layers({planets, daystars, paths, span, constellations}, picked, ms, where, bare) {
    const figured = constellations === "on";
    if (!paths.length && planets !== "on" && daystars !== "on" && !figured) {
      this.#cache = null;
      return null;
    }
    const second = Math.floor(ms / 1000) * 1000;
    const key = [second, where.latitude, where.longitude, paths.join("."), span, bare, picked, figured].join("|");
    if (!this.#cache || this.#cache.key !== key) {
      this.#cache = {key, paths: skyPaths({paths, span, picked}, second, where, bare), ecliptic: figured ? longPath("sun", second, where) : null};
    }
    const figures = figured ? this.#load() : null;
    return {
      paths: this.#cache.paths, planets: PLANET_NAMES.filter((name) => planets === "on" || paths.includes(name)), daystars: daystars === "on",
      figures: figures ? {...figures, ecliptic: this.#cache.ecliptic} : null,
    };
  }

  #load() {
    if (!this.#loading) {
      this.#loading = import("./upstream/constellations.js").then((module) => {
        this.#figures = figureSet(module.CONSTELLATIONS);
        this.failed = false;
        this.#loaded();
        this.#told?.();
      }, (error) => {
        this.#loading = null;
        this.failed = true;
        this.#told?.();
        console.warn("cosmos: the constellation figures failed to load", error);
      });
    }
    return this.#figures;
  }
}

export function planetFacts(name, ms, where) {
  const body = planetNamed(name);
  const pass = passage(locator(name), ms, where, RISING.planet);
  return {label: body.label, color: body.color, mag: planet(body, ms, where.latitude, where.longitude).mag, rise: pass.rise, set: pass.set};
}

function fillDot(paint, spot, radius, fill, alpha) {
  paint.globalAlpha = alpha;
  paint.fillStyle = fill;
  paint.beginPath();
  paint.arc(spot.x, spot.y, radius, 0, Math.PI * 2);
  paint.fill();
}

export function dayDot(paint, spot, radius, fill, alpha, ink) {
  fillDot(paint, spot, radius, fill, alpha);
  paint.globalAlpha = 1;
  paint.strokeStyle = css(ink);
  paint.lineWidth = DAY.outline;
  paint.stroke();
}

function shineDot(paint, scene, point, spot, {fill, shine, day}) {
  const {alpha, radius} = glow(spot.mag);
  if (day) {
    dayDot(paint, point, radius, fill, alpha * Math.max(shine, DAY.fill) * scene.dim(spot.alt), dayInk(scene.sky(point)));
  } else {
    fillDot(paint, point, radius, fill, shine * alpha * scene.dim(spot.alt));
  }
}

function visible(scene, point) {
  return Math.abs(point.lon) <= scene.reach;
}

function onSky(scene, spot, margin) {
  const point = scene.at(spot.alt, spot.az);
  return (scene.bare || scene.clearance(spot.alt, spot.az) > 0) && visible(scene, point) && scene.inside(point, margin) ? point : null;
}

export function segments(path, scene, now) {
  const found = [];
  const add = (style, from, to) => found.push({style, from, to});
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
    const [a, b] = [path.points[index - 1], path.points[index]];
    const {spot: from, over: high} = first;
    const {spot: to, over: low} = second;
    if (high > 0 && low > 0) {
      add(timed(a, b), from, to);
    } else if (high <= 0 && low <= 0) {
      if (scene.bare) {
        add("below", from, to);
      }
    } else {
      const share = high / (high - low);
      const cut = {x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share};
      const [up, down] = high > 0 ? [[from, cut], [cut, to]] : [[cut, to], [from, cut]];
      add(timed(a, b), ...up);
      if (scene.bare) {
        add("below", ...down);
      }
    }
  }
  return found;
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
    for (const mark of path.marks) {
      const spot = scene.at(mark.alt, mark.az);
      if (visible(scene, spot) && scene.inside(spot, 4) && (scene.bare || scene.clearance(mark.alt, mark.az) > 0)) {
        paint.beginPath();
        paint.arc(spot.x, spot.y, LINE.mark, 0, Math.PI * 2);
        paint.fill();
      }
    }
  }
  paint.setLineDash([]);
  paint.globalAlpha = 1;
}

export function paintPlanets(paint, scene, names, {ms, where, shine, day}) {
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

export function paintFigures(paint, scene, {figures, lonely, ecliptic}, {ms, where, shine, day}) {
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
