// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {finite} from "./math.js";

export const HOTKEY = "alt+shift+c";
export const EXPLORE_HOTKEY = "alt+shift+x";
export const COOKIE = "cosmos";
export const PLACE_KEY = "cosmos-place";
export const MODES = ["full", "colors", "off"];
export const SWITCHES = ["on", "off"];
export const LABELS = ["never", "click", "always"];
export const PREFS = {mode: MODES, orientation: SWITCHES, horizon: SWITCHES, labels: LABELS, wiki: SWITCHES, skyline: SWITCHES, map: SWITCHES};
export const LANDSCAPE = ["skyline", "map"];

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
  return prefs;
}

export function prefsCookie(prefs, domain, secure) {
  const params = new URLSearchParams();
  for (const [name, allowed] of Object.entries(PREFS)) {
    if (allowed.includes(prefs[name])) {
      params.set(name, prefs[name]);
    }
  }
  return [`${COOKIE}=${params}`, "Path=/", "Max-Age=31536000", "SameSite=Lax", ...(domain ? [`Domain=${domain}`] : []), ...(secure ? ["Secure"] : [])].join("; ");
}

export function storedPlace() {
  try {
    const value = JSON.parse(localStorage.getItem(PLACE_KEY));
    return value && finite(value.latitude) && finite(value.longitude) && Math.abs(value.latitude) <= 90 && Math.abs(value.longitude) <= 180 ? value : null;
  } catch {
    return null;
  }
}

export function keepPlace(value) {
  try {
    if (value) {
      localStorage.setItem(PLACE_KEY, JSON.stringify(value));
    } else {
      localStorage.removeItem(PLACE_KEY);
    }
  } catch {
    return;
  }
}
