// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {css, mix, moon, star, starlight, sun} from "./astro/astro.js";
import {DATA} from "./upstream/data.js";
import {DAY, dayDot, dayInk, glow, nameInk, paintFigures, paintPaths, paintPlanets, skyBehind} from "./layers.js";
import {RAD, asin, atan2, clamp, cos, finite, sin, wrap} from "./astro/math.js";
import {sized} from "./dom.js";

export const REACH = 0.94;
export const DESK = {altitude: 0, fov: 180, anchor: 0.86};
export const PHONE = {fov: 60, anchor: 0.5, square: true};
export const EXPLORE = {fov: 90, anchor: 0.5, square: true, low: -20, below: 0.4, step: 5, zoom: 1.15};
export const FOV = {min: 20, max: 180};
export const VIEW_ATTRIBUTES = ["azimuth", "altitude", "fov"];
export const GROUND = {size: 512, scale: 2};
export const REGION_RETRY_MS = 60000;
export const FLAT = Object.freeze({profile: null, map: null});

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

export function lens(view, width, height) {
  const ky = view.square ? height / view.fov : ((REACH * view.anchor * height) / 90) * (180 / view.fov);
  return {matrix: rotation(-view.azimuth, -view.altitude), kx: view.square ? ky : width / view.fov, ky, cx: width / 2, cy: view.anchor * height, width, height, view};
}

export function place(sight, alt, az) {
  const flat = cos(alt);
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = sight.matrix;
  const point = {x: sin(az) * flat, y: -sin(alt), z: cos(az) * flat};
  const turned = {x: m0 * point.x + m1 * point.y + m2 * point.z, y: m3 * point.x + m4 * point.y + m5 * point.z, z: m6 * point.x + m7 * point.y + m8 * point.z};
  const lon = atan2(turned.x, turned.z);
  const lat = asin(-turned.y);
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
  return alt <= ridge(profile, az) + 0.5;
}

export function unplace(sight, x, y) {
  const lon = (x - sight.cx) / sight.kx;
  const lat = (sight.cy - y) / sight.ky;
  const flat = cos(lat);
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = sight.matrix;
  const turned = {x: sin(lon) * flat, y: -sin(lat), z: cos(lon) * flat};
  const point = {x: m0 * turned.x + m3 * turned.y + m6 * turned.z, y: m1 * turned.x + m4 * turned.y + m7 * turned.z, z: m2 * turned.x + m5 * turned.y + m8 * turned.z};
  return {alt: asin(-point.y), az: wrap(atan2(point.x, point.z))};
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

  at(tiles, where, layers) {
    if (!layers.length) {
      this.close();
      return null;
    }
    const key = [tiles, where.latitude.toFixed(2), where.longitude.toFixed(2), ...layers].join("|");
    if (this.#region?.key !== key || this.#region.retry <= Date.now()) {
      const kept = this.#region?.key === key ? this.#region : null;
      this.#region?.abort.abort();
      this.failed = kept ? this.failed : [];
      this.#region = this.#load(key, {latitude: where.latitude, longitude: where.longitude, tiles}, layers, kept);
    }
    return this.#region;
  }

  close() {
    this.#region?.abort.abort();
    this.#region = null;
    this.failed = [];
  }

  #load(key, place, layers, kept) {
    const {profile = null, map = null} = kept ?? {};
    const region = {key, abort: new AbortController(), profile, map, retry: Infinity};
    const request = {...place, signal: region.abort.signal};
    import("./upstream/horizon.js")
      .then((module) => Promise.allSettled([
        layers.includes("skyline") ? module.skyline(request) : null,
        layers.includes("map") ? module.ground({...request, size: GROUND.size}) : null,
      ]).then(([skyline, ground]) => {
        if (region.abort.signal.aborted) {
          return;
        }
        const profile = skyline.status === "fulfilled" ? skyline.value : region.profile;
        const map = ground.status === "fulfilled" ? (ground.value ? ground.value.getContext("2d").getImageData(0, 0, ground.value.width, ground.value.height) : null) : region.map;
        Object.assign(region, {profile, map});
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

export function sceneOf({view, bare, width, height, land}) {
  const profile = land.profile;
  const sight = lens(view, width, height);
  return {
    sight, profile, bare, width,
    dim: (alt) => (bare && alt <= 0 ? EXPLORE.below : 1),
    at: (alt, az) => place(sight, alt, az),
    inside: (spot, margin) => spot.x >= -margin && spot.x <= width + margin && spot.y >= -margin && spot.y <= height + margin,
    reach: view.square ? (width / sight.kx) / 2 + 10 : view.fov / 2 + 10,
    clearance: (alt, az) => (bare ? alt : alt - ridge(profile, az) - 0.5),
  };
}

function lit(air, {x, y}, radius, color, alpha) {
  return (spot) => mix(air(spot), color, alpha * Math.max(0, 1 - Math.hypot(spot.x - x, spot.y - y) / radius));
}

function soil(look, share) {
  return mix(look.bottom, [4, 6, 10], 0.72 + 0.18 * share);
}

export function backdrop({sight, profile, bare, air}, low, look, map) {
  return (spot) => {
    const {alt, az} = unplace(sight, spot.x, spot.y);
    if (bare || alt > ridge(profile, az)) {
      return air(spot);
    }
    const ground = soil(look, clamp((spot.y - low.y) / Math.max(sight.height - sight.cy, 1), 0, 1));
    const tile = map ? groundAt(profile, alt, az, map.width) : null;
    if (!tile) {
      return ground;
    }
    const from = (Math.min(map.height - 1, Math.floor(tile.v)) * map.width + Math.min(map.width - 1, Math.floor(tile.u))) * 4;
    return mix(ground, map.data.subarray(from, from + 3), map.data[from + 3] / 255);
  };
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
  const points = [];
  if (shine > 0 || day) {
    paint.fillStyle = "#ffffff";
    for (const [index, entry] of DATA.stars.entries()) {
      const spot = star(entry, ms, where.latitude, where.longitude);
      if (!bare && behind(profile, spot.alt, spot.az)) {
        continue;
      }
      const point = at(spot.alt, spot.az);
      if (Math.abs(point.lon) <= reach && inside(point, 4)) {
        const {alpha, radius} = glow(spot.mag);
        if (day) {
          dayDot(paint, point, radius, "#ffffff", alpha * Math.max(shine, DAY.fill) * dim(spot.alt), dayInk(scene.sky(point)));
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
  }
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
  const {profile, map} = land;
  const edge = horizon(sight, 96, profile);
  const bottom = Math.max(sight.height, ...edge.map((spot) => spot.y)) + 2;
  const ground = paint.createLinearGradient(0, low.y, 0, low.y + Math.max(sight.height - sight.cy, 1));
  ground.addColorStop(0, css(soil(look, 0)));
  ground.addColorStop(1, css(soil(look, 1)));
  paint.fillStyle = ground;
  paint.beginPath();
  edge.forEach((spot, index) => (index ? paint.lineTo(spot.x, spot.y) : paint.moveTo(spot.x, spot.y)));
  paint.lineTo(edge[edge.length - 1].x, bottom);
  paint.lineTo(edge[0].x, bottom);
  paint.closePath();
  paint.fill();
  if (map) {
    paintMap(paint, sight, map, profile);
  }
}

export function paintMap(paint, sight, map, profile) {
  const [width, height] = [Math.ceil(sight.width / GROUND.scale), Math.ceil(sight.height / GROUND.scale)];
  const layer = scratch(width, height);
  const image = new ImageData(width, height);
  const highest = Math.min(...Array.from({length: 360}, (_, az) => place(sight, ridge(profile, az), az).y));
  for (let row = Math.max(0, Math.floor(highest / GROUND.scale) - 2); row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const {alt, az} = unplace(sight, (column + 0.5) * GROUND.scale, (row + 0.5) * GROUND.scale);
      const spot = groundAt(profile, alt, az, map.width);
      if (spot) {
        const from = (Math.min(map.height - 1, Math.floor(spot.v)) * map.width + Math.min(map.width - 1, Math.floor(spot.u))) * 4;
        image.data.set(map.data.subarray(from, from + 4), (row * width + column) * 4);
      }
    }
  }
  layer.getContext("2d").putImageData(image, 0, 0);
  paint.drawImage(layer, 0, 0, width, height, 0, 0, width * GROUND.scale, height * GROUND.scale);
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
