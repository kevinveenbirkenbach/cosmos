// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {css, mix, moon, starlight, starsAbove, starsAt, sun} from "./astro/astro.js";
import {DATA} from "./upstream/data.js";
import {DAY, around, dayDot, dayInk, draft, enclosed, glow, haze, hillsOf, nameInk, paintFigures, paintPaths, paintPlanets, skyBehind, soil, soilInk, terrain} from "./layers.js";
import {RAD, asin, atan2, clamp, cos, finite, signed, sin, wrap} from "./astro/math.js";
import {lateFrom, sized} from "./dom.js";

const late = lateFrom(import.meta.url);
export const REACH = 0.94;
export const DESK = {altitude: 0, fov: 180, anchor: 0.86};
export const PHONE = {fov: 60, anchor: 0.5, square: true};
export const EXPLORE = {fov: 90, anchor: 0.5, square: true, low: -20, below: 0.4, step: 5, zoom: 1.15};
export const FOV = {min: 20, max: 180};
export const VIEW_ATTRIBUTES = ["azimuth", "altitude", "fov"];
export const GROUND = {size: 512, scale: 2};
export const REGION_RETRY_MS = 60000;
const RIM = 0.5;
export const FLAT = Object.freeze({profile: null, ridges: null, map: null});

export const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function pose(alpha, beta, gamma, heading) {
  const a = Number.isFinite(heading) ? 360 - heading : alpha;
  const east = -cos(a) * sin(gamma) - sin(a) * sin(beta) * cos(gamma);
  const north = -sin(a) * sin(gamma) + cos(a) * sin(beta) * cos(gamma);
  const up = -cos(beta) * cos(gamma);
  return {azimuth: wrap(atan2(east, north)), altitude: asin(up)};
}

export function rotation(yaw, pitch) {
  const [cy, sy, cp, sp] = [cos(yaw), sin(yaw), cos(pitch), sin(pitch)];
  return [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
}

export function skyView(steer, latitude, phone) {
  if (finite(steer.azimuth)) {
    return {
      ...DESK,
      azimuth: wrap(Number(steer.azimuth)),
      altitude: finite(steer.altitude) ? clamp(Number(steer.altitude), -90, 90) : DESK.altitude,
      fov: finite(steer.fov) ? clamp(Number(steer.fov), 1, 360) : DESK.fov,
    };
  }
  return phone ? {...PHONE, ...phone} : {...DESK, azimuth: latitude >= 0 ? 180 : 0};
}

export function dragView(view, dx, dy, scale, horizon) {
  return {...view, azimuth: wrap(view.azimuth - dx / scale), altitude: clamp(view.altitude + dy / scale, horizon === "off" ? -90 : EXPLORE.low, 90)};
}

export function zoomView(view, factor) {
  return {...view, fov: clamp(view.fov * factor, FOV.min, FOV.max)};
}

export function inPanel(event) {
  const over = event.composedPath()[0]?.closest?.(".panel");
  return Boolean(over) && over.scrollHeight > over.clientHeight;
}

export class Waiting {
  view;
  hooks;

  constructor(start, hooks) {
    this.hooks = hooks;
    this.view = dragView({...EXPLORE, azimuth: start.azimuth, altitude: Math.max(start.altitude, 10)}, 0, 0, 1, hooks.horizon());
    document.addEventListener("keydown", this.#key);
    document.addEventListener("click", hooks.wait);
    document.addEventListener("wheel", this.#wheel, {passive: false});
  }

  stop() {
    document.removeEventListener("keydown", this.#key);
    document.removeEventListener("click", this.hooks.wait);
    document.removeEventListener("wheel", this.#wheel);
  }

  grow(sky, Explorer) {
    try {
      const explorer = new Explorer(sky, this.view, this.hooks);
      this.stop();
      return explorer;
    } catch (error) {
      console.warn("cosmos: the controls for exploring do not fit this page", error);
      return null;
    }
  }

  clamp(horizon) {
    this.view = dragView(this.view, 0, 0, 1, horizon);
  }

  #wheel = (event) => inPanel(event) || event.preventDefault();

  #key = (event) => {
    if (event.key?.startsWith("Arrow")) {
      event.preventDefault();
    } else if (event.key === "Escape" && !this.hooks.busy()) {
      event.preventDefault();
      this.hooks.leave();
    }
  };
}

export function lens(view, width, height) {
  const ky = view.square ? height / view.fov : ((REACH * view.anchor * height) / 90) * (180 / view.fov);
  return {matrix: rotation(-view.azimuth, -view.altitude), kx: view.square ? ky : width / view.fov, ky, cx: width / 2, cy: view.anchor * height, width, height, view};
}

export function place(sight, alt, az) {
  const flat = cos(alt);
  return seen(sight, {x: sin(az) * flat, y: -sin(alt), z: cos(az) * flat});
}

function seen(sight, {x, y, z}) {
  const m = sight.matrix;
  const lon = atan2(m[0] * x + m[1] * y + m[2] * z, m[6] * x + m[7] * y + m[8] * z);
  const lat = asin(-(m[3] * x + m[4] * y + m[5] * z));
  return {x: sight.cx + sight.kx * lon, y: sight.cy - sight.ky * lat, lon, lat};
}

export function outlook(view, width, height) {
  const round = (value, digits) => Number(value.toFixed(digits));
  const line = place(lens(view, width, height), 0, view.azimuth).y / height;
  return {azimuth: wrap(round(view.azimuth, 2)), altitude: round(view.altitude, 2), fov: round(view.fov, 2), horizon: round(line, 4)};
}

export function ridge(profile, azimuth) {
  if (!profile) {
    return 0;
  }
  const turned = wrap(azimuth);
  const index = Math.floor(turned);
  const share = turned - index;
  return profile[index % 360] * (1 - share) + profile[(index + 1) % 360] * share;
}

export function behind(profile, alt, az) {
  return alt <= ridge(profile, az) + RIM;
}

function lowest(profile) {
  return (profile ? Math.min(...profile) : 0) + RIM;
}

export function unplace(sight, x, y) {
  const lon = (x - sight.cx) / sight.kx;
  const lat = (sight.cy - y) / sight.ky;
  const flat = cos(lat);
  return turnedBack(sight.matrix, sin(lon) * flat, -sin(lat), cos(lon) * flat);
}

function turnedBack(m, x, y, z) {
  return {alt: asin(-(m[1] * x + m[4] * y + m[7] * z)), az: wrap(atan2(m[0] * x + m[3] * y + m[6] * z, m[2] * x + m[5] * y + m[8] * z))};
}

export function groundAt(profile, alt, az, size) {
  const share = (alt + 90) / (90 + ridge(profile, az));
  if (share > 1) {
    return null;
  }
  const radius = size / 2 - 1;
  return {u: size / 2 + radius * sin(az) * share, v: size / 2 - radius * cos(az) * share};
}

export class Landscape {
  failed = [];
  #region = null;
  #drawn;
  #told;

  constructor(drawn, told = null) {
    this.#drawn = drawn;
    this.#told = told;
  }

  at(tiles, where, layers, relief) {
    if (!layers.length) {
      this.close();
      return null;
    }
    const key = [tiles, where.latitude.toFixed(2), where.longitude.toFixed(2), ...layers].join("|");
    if (this.#region?.key !== key || this.#region.retry <= Date.now()) {
      const kept = this.#region?.key === key ? this.#region : null;
      this.#region?.abort.abort();
      this.failed = kept ? this.failed : [];
      this.#region = this.#load(key, {latitude: where.latitude, longitude: where.longitude, tiles}, layers, kept ? kept : {...FLAT, measured: FLAT, relief: null});
    }
    return this.#lift(this.#region, relief);
  }

  #lift(region, relief) {
    return region.relief === relief ? region : Object.assign(region, {relief, ...terrain(region.measured, relief)});
  }

  close() {
    this.#region?.abort.abort();
    this.#region = null;
    this.failed = [];
  }

  #load(key, place, layers, kept) {
    const region = {...kept, key, abort: new AbortController(), retry: Infinity};
    const request = {...place, signal: region.abort.signal};
    late("./upstream/horizon.js")
      .then((module) => Promise.allSettled([
        layers.includes("skyline") ? hillsOf(module, request) : FLAT,
        layers.includes("map") ? module.ground({...request, size: GROUND.size}) : null,
      ]).then(([skyline, ground]) => {
        if (region.abort.signal.aborted) {
          return;
        }
        const measured = skyline.status === "fulfilled" ? skyline.value : region.measured;
        const map = ground.status === "fulfilled" ? (ground.value ? ground.value.getContext("2d").getImageData(0, 0, ground.value.width, ground.value.height) : null) : region.map;
        Object.assign(region, {measured, map, ...terrain(measured, region.relief)});
        this.#drawn();
        const failures = Object.entries({skyline, map: ground}).filter(([, result]) => result.status === "rejected");
        this.#tell(failures.map(([name]) => name));
        if (failures.length) {
          this.#failed(region, failures[0][1].reason);
        }
      }))
      .catch((error) => {
        this.#failed(region, error);
        this.#tell(region.abort.signal.aborted ? this.failed : layers);
      });
    return region;
  }

  #tell(failed) {
    this.failed = failed;
    this.#told?.();
  }

  #failed(region, error) {
    if (region.abort.signal.aborted) {
      return;
    }
    region.retry = Date.now() + REGION_RETRY_MS;
    const wake = setTimeout(() => this.#drawn(), REGION_RETRY_MS);
    region.abort.signal.addEventListener("abort", () => clearTimeout(wake), {once: true});
    console.warn("cosmos: the regional horizon could not be loaded", error);
  }
}

export function horizon(sight, steps, profile) {
  return Array.from({length: steps + 1}, (_, index) => {
    const az = sight.view.azimuth - 180 + (360 * index) / steps;
    return place(sight, ridge(profile, az), az);
  }).sort((a, b) => a.x - b.x);
}

export function outline(sight, angles) {
  const back = sight.view.azimuth - 180;
  const end = place(sight, ridge(angles, back), back);
  let turn = 0;
  const line = [end, ...around(angles, wrap(back)).map((spot) => seen(sight, spot)), end].map(({lon, y}) => {
    turn += signed(lon - turn);
    return {x: sight.cx + sight.kx * turn, y};
  });
  const side = sight.view.azimuth + 90;
  return enclosed(sight, line, place(sight, (ridge(angles, side) + 90) / 2, side));
}

export function sceneOf({view, bare, width, height, land}) {
  const {profile, ridges} = land;
  const sight = lens(view, width, height);
  return {
    sight, profile, ridges, bare, width,
    dim: (alt) => (bare && alt <= 0 ? EXPLORE.below : 1),
    at: (alt, az) => place(sight, alt, az),
    inside: (spot, margin) => spot.x >= -margin && spot.x <= width + margin && spot.y >= -margin && spot.y <= height + margin,
    reach: view.square ? (width / sight.kx) / 2 + 10 : view.fov / 2 + 10,
    clearance: (alt, az) => (bare ? alt : alt - ridge(profile, az) - RIM),
  };
}

function lit(air, {x, y}, radius, color, alpha) {
  return (spot) => mix(air(spot), color, alpha * Math.max(0, 1 - Math.hypot(spot.x - x, spot.y - y) / radius));
}

export function backdrop({sight, profile, ridges, bare, air}, low, look, map) {
  return (spot) => {
    const {alt, az} = unplace(sight, spot.x, spot.y);
    if (bare || alt > ridge(profile, az)) {
      return air(spot);
    }
    const near = ridges ? haze(ridges.findLast(({angles}) => alt <= ridge(angles, az))) : 0;
    const ground = soil(look, clamp((spot.y - low.y) / Math.max(sight.height - sight.cy, 1), 0, 1), near);
    const tile = map ? groundAt(profile, alt, az, map.width) : null;
    if (!tile) {
      return ground;
    }
    const from = (Math.min(map.height - 1, Math.floor(tile.v)) * map.width + Math.min(map.width - 1, Math.floor(tile.u))) * 4;
    return mix(ground, map.data.subarray(from, from + 3), map.data[from + 3] / 255);
  };
}

function paintStars(paint, scene, {ms, where, shine, day}) {
  const {profile, bare, dim, at, inside, reach} = scene;
  const locate = starsAt(ms, where.latitude, where.longitude);
  const above = starsAbove(bare ? -90 : lowest(profile), ms, where);
  const points = [];
  paint.fillStyle = "#ffffff";
  for (const [index, entry] of DATA.stars.entries()) {
    const spot = above(entry) && locate(entry);
    if (!spot || (!bare && behind(profile, spot.alt, spot.az))) {
      continue;
    }
    const point = at(spot.alt, spot.az);
    if (Math.abs(point.lon) <= reach && inside(point, 4)) {
      const {alpha, radius} = glow(spot.mag);
      if (day) {
        dayDot(paint, point, {radius, fill: "#ffffff", alpha: alpha * Math.max(shine, DAY.fill) * dim(spot.alt)}, dayInk(scene.sky(point)));
      } else {
        paint.globalAlpha = shine * alpha * dim(spot.alt);
        paint.beginPath();
        paint.arc(point.x, point.y, radius, 0, Math.PI * 2);
        paint.fill();
      }
      points.push({index, x: point.x, y: point.y, mag: spot.mag});
    }
  }
  paint.globalAlpha = 1;
  return points;
}

export function paintSky(paint, {ms, where, look, view, turned, bare, guest, width, height, land, layers, front}) {
  const scene = sceneOf({view, bare, width, height, land});
  const {profile, sight, dim, at, inside, reach} = scene;
  const light = sun(ms, where.latitude, where.longitude);
  const night = moon(ms, where.latitude, where.longitude);
  const low = at(0, view.azimuth);
  const high = at(90, view.azimuth);
  const top = {x: low.x + (high.x - low.x) / REACH, y: low.y + (high.y - low.y) / REACH};
  scene.sky = (spot) => skyBehind(look, top, low, spot);
  scene.air = scene.sky;
  const air = paint.createLinearGradient(top.x, top.y, low.x, low.y);
  air.addColorStop(0, css(look.top));
  air.addColorStop(1, css(look.bottom));
  paint.fillStyle = air;
  paint.fillRect(0, 0, width, height);
  const dusk = Math.max(0, 1 - Math.abs(light.alt) / 14);
  const glowAt = at(Math.max(light.alt, -3), light.az);
  if (dusk > 0 && Math.abs(glowAt.lon) <= 135) {
    const x = clamp(glowAt.x, sight.cx - sight.kx * 100, sight.cx + sight.kx * 100);
    const glow = paint.createRadialGradient(x, glowAt.y, 0, x, glowAt.y, width * 0.5);
    glow.addColorStop(0, `rgb(255 186 128 / ${(0.45 * dusk).toFixed(3)})`);
    glow.addColorStop(1, "rgb(255 186 128 / 0)");
    paint.fillStyle = glow;
    paint.fillRect(0, 0, width, height);
    scene.air = lit(scene.sky, {x, y: glowAt.y}, width * 0.5, [255, 186, 128], 0.45 * dusk);
  }
  const shine = starlight(light.alt);
  const day = Boolean(layers && layers.daystars) && shine < 1;
  if (layers && layers.paths.length) {
    paintPaths(paint, scene, layers.paths, ms);
  }
  const figures = layers && layers.figures && (shine > 0 || day) ? paintFigures(paint, scene, layers.figures, {ms, where, shine, day}) : [];
  const points = shine > 0 || day ? paintStars(paint, scene, {ms, where, shine, day}) : [];
  const planets = layers && layers.planets.length ? paintPlanets(paint, scene, layers.planets, {ms, where, shine, day}) : [];
  const sunAt = at(light.alt, light.az);
  paint.globalAlpha = dim(light.alt);
  if ((bare || light.alt > -2) && Math.abs(sunAt.lon) <= reach && inside(sunAt, 100)) {
    const halo = paint.createRadialGradient(sunAt.x, sunAt.y, 0, sunAt.x, sunAt.y, 90);
    halo.addColorStop(0, "rgb(255 236 200 / 0.55)");
    halo.addColorStop(1, "rgb(255 236 200 / 0)");
    paint.fillStyle = halo;
    paint.fillRect(sunAt.x - 90, sunAt.y - 90, 180, 180);
    scene.air = lit(scene.air, sunAt, 90, [255, 236, 200], 0.55 * dim(light.alt));
    paint.fillStyle = css(mix([255, 170, 90], [255, 246, 220], clamp(light.alt / 20, 0, 1)));
    paint.beginPath();
    paint.arc(sunAt.x, sunAt.y, 15, 0, Math.PI * 2);
    paint.fill();
  }
  const moonAt = at(night.alt, night.az);
  paint.globalAlpha = dim(night.alt);
  if ((bare || night.alt > -2) && Math.abs(moonAt.lon) <= reach && inside(moonAt, 100)) {
    drawMoon(paint, moonAt, 12, night);
  }
  paint.globalAlpha = 1;
  if (!bare && !guest) {
    paintGround(front, sight, low, look, land);
  }
  const back = backdrop(scene, low, look, land.map);
  if (turned) {
    front.font = "600 12px system-ui, sans-serif";
    front.textAlign = "center";
    COMPASS.forEach((label, index) => {
      const spot = at(ridge(profile, index * 45), index * 45);
      if (Math.abs(spot.lon) <= reach && inside(spot, 0)) {
        front.fillStyle = nameInk(back({x: spot.x, y: spot.y + 12}), 0.6);
        front.fillText(label, spot.x, spot.y + 16);
      }
    });
  }
  return {stars: points, planets, figures, back};
}

export function paintGround(paint, sight, low, look, land) {
  const {profile, ridges, map} = land;
  if (ridges) {
    paintRidges(paint, sight, low, look, land);
  } else {
    const edge = horizon(sight, 96, profile);
    const bottom = Math.max(sight.height, ...edge.map((spot) => spot.y)) + 2;
    paint.fillStyle = soilInk(paint, sight, low, look, 0);
    draft(paint, [[...edge, {x: edge.at(-1).x, y: bottom}, {x: edge[0].x, y: bottom}]]);
    paint.fill();
  }
  if (map) {
    paintMap(paint, sight, land);
  }
}

function paintRidges(paint, sight, low, look, land) {
  const {ridges, traced} = land;
  const key = keyOf(sight);
  if (traced?.key !== key || traced.ridges !== ridges) {
    land.traced = {key, ridges, outlines: ridges.map(({angles}) => outline(sight, angles))};
  }
  for (const [index, layer] of ridges.entries()) {
    paint.fillStyle = soilInk(paint, sight, low, look, haze(layer));
    draft(paint, land.traced.outlines[index]);
    paint.fill("evenodd");
  }
}

function keyOf(sight) {
  return [...sight.matrix, sight.kx, sight.ky, sight.cx, sight.cy, sight.width, sight.height].join("|");
}

export function paintMap(paint, sight, land) {
  const [width, height] = [Math.ceil(sight.width / GROUND.scale), Math.ceil(sight.height / GROUND.scale)];
  const key = keyOf(sight);
  const {map, profile, laid} = land;
  if (laid?.key !== key || laid.map !== map || laid.profile !== profile) {
    land.laid = {key, map, profile, image: layMap(sight, land, new ImageData(width, height))};
  }
  const layer = scratch(width, height);
  layer.getContext("2d").putImageData(land.laid.image, 0, 0);
  paint.drawImage(layer, 0, 0, width, height, 0, 0, width * GROUND.scale, height * GROUND.scale);
}

function layMap(sight, {map, profile, ridges}, image) {
  const {width, height} = image;
  const [drawn, source] = [new Uint32Array(image.data.buffer), new Uint32Array(map.data.buffer)];
  const across = Float64Array.from({length: width}, (_, column) => ((column + 0.5) * GROUND.scale - sight.cx) / sight.kx);
  const [sines, cosines] = [across.map(sin), across.map(cos)];
  const pole = unplace(sight, sight.cx, sight.cy - 90 * sight.ky);
  const highest = ridges && pole.alt <= ridge(profile, pole.az) ? 0 : Math.min(...Array.from({length: 360}, (_, az) => place(sight, ridge(profile, az), az).y));
  for (let row = Math.max(0, Math.floor(highest / GROUND.scale) - 2); row < height; row += 1) {
    const lat = (sight.cy - (row + 0.5) * GROUND.scale) / sight.ky;
    const [flat, down] = [cos(lat), -sin(lat)];
    for (let column = 0; column < width; column += 1) {
      const {alt, az} = turnedBack(sight.matrix, sines[column] * flat, down, cosines[column] * flat);
      const spot = groundAt(profile, alt, az, map.width);
      if (spot) {
        drawn[row * width + column] = source[Math.min(map.height - 1, Math.floor(spot.v)) * map.width + Math.min(map.width - 1, Math.floor(spot.u))];
      }
    }
  }
  return image;
}

let layerCanvas = null;

function scratch(width, height) {
  if (!layerCanvas) {
    layerCanvas = "OffscreenCanvas" in globalThis ? new OffscreenCanvas(width, height) : document.createElement("canvas");
  }
  return sized(layerCanvas, width, height);
}

export function drawMoon(paint, at, radius, body) {
  const tilt = body.tilt * RAD;
  paint.save();
  paint.translate(at.x, at.y);
  paint.rotate(Math.atan2(-Math.cos(tilt), -Math.sin(tilt)));
  const halo = paint.createRadialGradient(0, 0, radius, 0, 0, radius * 4);
  halo.addColorStop(0, `rgb(235 240 255 / ${(0.28 * body.lit).toFixed(3)})`);
  halo.addColorStop(1, "rgb(235 240 255 / 0)");
  paint.fillStyle = halo;
  paint.fillRect(-radius * 4, -radius * 4, radius * 8, radius * 8);
  paint.fillStyle = "rgb(60 68 92 / 0.55)";
  paint.beginPath();
  paint.arc(0, 0, radius, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = "#f3f0e4";
  paint.beginPath();
  paint.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  paint.ellipse(0, 0, Math.abs(2 * body.lit - 1) * radius, radius, 0, Math.PI / 2, -Math.PI / 2, body.lit < 0.5);
  paint.closePath();
  paint.fill();
  paint.restore();
}
