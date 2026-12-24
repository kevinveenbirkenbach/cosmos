// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {finite} from "./astro/math.js";
import {PLANET_NAMES} from "./astro/planets.js";

export const HOTKEY = "alt+shift+c";
export const EXPLORE_HOTKEY = "alt+shift+x";
export const COOKIE = "cosmos";
export const PLACE_KEY = "cosmos-place";
export const MODES = ["full", "colors", "off"];
export const SWITCHES = ["on", "off"];
export const LABELS = ["never", "click", "always"];
export const SPANS = ["day", "long"];
export const PATHS = ["sun", "moon", "stars", ...PLANET_NAMES];
export const PREFS = {mode: MODES, orientation: SWITCHES, horizon: SWITCHES, labels: LABELS, wiki: SWITCHES, skyline: SWITCHES, map: SWITCHES, planets: SWITCHES, span: SPANS, daystars: SWITCHES, constellations: SWITCHES};
export const SETS = {paths: PATHS};
export const LAYERS = Object.freeze({planets: "off", paths: Object.freeze([]), span: "day", daystars: "off", constellations: "off"});
export const LANDSCAPE = ["skyline", "map"];

export function setOf(value, allowed) {
  const parts = Array.isArray(value) ? value : typeof value === "string" ? value.split(".") : null;
  return parts ? allowed.filter((name) => parts.includes(name)) : null;
}

export function mergePrefs(current, value) {
  const next = {...current};
  for (const [name, allowed] of Object.entries(PREFS)) {
    if (allowed.includes(value?.[name])) {
      next[name] = value[name];
    }
  }
  for (const [name, allowed] of Object.entries(SETS)) {
    if (Array.isArray(value?.[name])) {
      next[name] = setOf(value[name], allowed);
    }
  }
  return next;
}

export function togglePaths(current, names) {
  const all = names.every((name) => current.includes(name));
  return all ? current.filter((name) => !names.includes(name)) : [...current, ...names];
}

export function groupPressed(current, names) {
  const on = names.filter((name) => current.includes(name)).length;
  return on === names.length ? "true" : on ? "mixed" : "false";
}

export function layerPrefs(cookie) {
  return {...LAYERS, ...Object.fromEntries(Object.entries(readPrefs(cookie)).filter(([name]) => name in LAYERS))};
}

export function layerPressed({planets, daystars, paths, span, constellations}) {
  return {
    planets: planets === "on", daystars: daystars === "on", span: span === "long", constellations: constellations === "on",
    sunPath: groupPressed(paths, ["sun"]), moonPath: groupPressed(paths, ["moon"]), planetPaths: groupPressed(paths, PLANET_NAMES), starPaths: groupPressed(paths, ["stars"]),
  };
}

export function skyAttributes(config) {
  const attributes = {};
  if (config.cookieDomain) {
    attributes["cookie-domain"] = config.cookieDomain;
  }
  if (config.hotkey) {
    attributes.hotkey = config.hotkey;
  }
  if (MODES.includes(config.mode)) {
    attributes.mode = config.mode;
  }
  if (config.tiles) {
    attributes.tiles = config.tiles;
  }
  if (config.precision) {
    attributes.precision = config.precision;
  }
  return attributes;
}

export function parseHotkey(text) {
  const parts = String(text || HOTKEY).toLowerCase().split("+").map((part) => part.trim()).filter(Boolean);
  const key = parts.pop() || "c";
  return {key, alt: parts.includes("alt"), shift: parts.includes("shift"), ctrl: parts.includes("ctrl"), meta: parts.includes("meta")};
}

export function pressed(hotkey, event) {
  const code = event.code || "";
  const key = code.startsWith("Key") ? code.slice(3).toLowerCase() : code.startsWith("Digit") ? code.slice(5) : String(event.key || "").toLowerCase();
  return key === hotkey.key && event.altKey === hotkey.alt && event.shiftKey === hotkey.shift && event.ctrlKey === hotkey.ctrl && event.metaKey === hotkey.meta;
}

export function typing(target) {
  return Boolean(target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)));
}

export function readPrefs(cookie) {
  const raw = String(cookie || "").split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  const params = new URLSearchParams(raw ? raw.slice(COOKIE.length + 1) : "");
  const prefs = {};
  for (const [name, allowed] of Object.entries(PREFS)) {
    if (allowed.includes(params.get(name))) {
      prefs[name] = params.get(name);
    }
  }
  for (const [name, allowed] of Object.entries(SETS)) {
    const set = setOf(params.get(name), allowed);
    if (set && set.length) {
      prefs[name] = set;
    }
  }
  return prefs;
}

export function prefsCookie(prefs, domain, secure) {
  const params = new URLSearchParams();
  for (const [name, allowed] of Object.entries(PREFS)) {
    if (allowed.includes(prefs[name])) {
      params.set(name, prefs[name]);
    }
  }
  for (const [name, allowed] of Object.entries(SETS)) {
    const set = setOf(prefs[name], allowed);
    if (set && set.length) {
      params.set(name, set.join("."));
    }
  }
  return [`${COOKIE}=${params}`, "Path=/", "Max-Age=31536000", "SameSite=Lax", ...(domain ? [`Domain=${domain}`] : []), ...(secure ? ["Secure"] : [])].join("; ");
}

let unsaved = "";

export function keptPrefs() {
  try {
    return document.cookie;
  } catch {
    return unsaved;
  }
}

export function keepPrefs(cookie) {
  try {
    document.cookie = cookie;
  } catch {
    [unsaved] = cookie.split(";");
  }
}

export function storedPlace() {
  try {
    const value = JSON.parse(localStorage.getItem(PLACE_KEY));
    return value && finite(value.latitude) && finite(value.longitude) && Math.abs(value.latitude) <= 90 && Math.abs(value.longitude) <= 180 ? value : null;
  } catch {
    return null;
  }
}

export function placeForgotten() {
  try {
    return localStorage.getItem(PLACE_KEY) === "null";
  } catch {
    return false;
  }
}

export function keepPlace(value) {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify(value));
  } catch {
    return;
  }
}
