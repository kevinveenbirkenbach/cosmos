// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {BLACK, WHITE, contrast, css, mix} from "./astro/astro.js";
import {clamp} from "./astro/math.js";
import {COLORS, RISING, locator, passage, skyPaths} from "./astro/paths.js";
import {PLANET_NAMES, planet, planetNamed} from "./astro/planets.js";

export const LINE = {alpha: 0.4, width: 1, dash: [5, 4], below: [1, 3], dim: 0.4, mark: 1.4};
export const DAY = {contrast: 3, fill: 0.55, outline: 1};
export const SYMBOL = {font: "500 12px system-ui, sans-serif", gap: 6, height: 14};

export function dayInk(sky) {
  const toward = contrast(BLACK, sky) >= contrast(WHITE, sky) ? BLACK : WHITE;
  let [low, high] = [0, 1];
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (contrast(mix(sky, toward, middle), sky) >= DAY.contrast) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return mix(sky, toward, high).map((value) => (toward === BLACK ? Math.floor(value) : Math.ceil(value)));
}

export function skyBehind(look, top, bottom, spot) {
  const [dx, dy] = [bottom.x - top.x, bottom.y - top.y];
  const share = clamp(((spot.x - top.x) * dx + (spot.y - top.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return mix(look.top, look.bottom, share);
}

export class Overlay {
  #cache = null;

  layers({planets, daystars, paths, span}, picked, ms, where, bare) {
    if (!paths.length && planets !== "on" && daystars !== "on") {
      this.#cache = null;
      return null;
    }
    const second = Math.floor(ms / 1000) * 1000;
    const key = [second, where.latitude, where.longitude, paths.join("."), span, bare, picked].join("|");
    if (!this.#cache || this.#cache.key !== key) {
      this.#cache = {key, paths: skyPaths({paths, span, picked}, second, where, bare)};
    }
    return {paths: this.#cache.paths, planets: PLANET_NAMES.filter((name) => planets === "on" || paths.includes(name)), daystars: daystars === "on"};
  }
}

export function planetFacts(name, ms, where) {
  const body = planetNamed(name);
  const pass = passage(locator(name), ms, where, RISING.planet);
  return {label: body.label, color: body.color, mag: planet(body, ms, where.latitude, where.longitude).mag, rise: pass.rise, set: pass.set};
}

export function dayDot(paint, spot, radius, fill, alpha, ink) {
  paint.globalAlpha = alpha;
  paint.fillStyle = fill;
  paint.beginPath();
  paint.arc(spot.x, spot.y, radius, 0, Math.PI * 2);
  paint.fill();
  paint.globalAlpha = 1;
  paint.strokeStyle = css(ink);
  paint.lineWidth = DAY.outline;
  paint.stroke();
}

function visible(scene, point) {
  return Math.abs(point.lon) <= scene.reach;
}

export function segments(path, scene, now) {
  const found = [];
  const add = (style, from, to) => found.push({style, from, to});
  const timed = (a, b) => ((a.ms + b.ms) / 2 <= now ? "past" : "future");
  for (let index = 1; index < path.points.length; index += 1) {
    const [a, b] = [path.points[index - 1], path.points[index]];
    const [from, to] = [scene.at(a.alt, a.az), scene.at(b.alt, b.az)];
    if (!visible(scene, from) || !visible(scene, to) || Math.abs(from.x - to.x) > scene.width / 2) {
      continue;
    }
    const [high, low] = [scene.clearance(a.alt, a.az), scene.clearance(b.alt, b.az)];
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
    if (!scene.bare && scene.clearance(spot.alt, spot.az) <= 0) {
      continue;
    }
    const point = scene.at(spot.alt, spot.az);
    if (!visible(scene, point) || !scene.inside(point, 4) || !(shine > 0 || day)) {
      continue;
    }
    const alpha = clamp(1.15 - spot.mag * 0.17, 0.25, 1);
    const radius = clamp(1.9 - 0.32 * spot.mag, 0.45, 2.6);
    if (day) {
      dayDot(paint, point, radius, css(body.color), alpha * Math.max(shine, DAY.fill) * scene.dim(spot.alt), dayInk(scene.sky(point)));
    } else {
      paint.globalAlpha = shine * alpha * scene.dim(spot.alt);
      paint.fillStyle = css(body.color);
      paint.beginPath();
      paint.arc(point.x, point.y, radius, 0, Math.PI * 2);
      paint.fill();
    }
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
}
