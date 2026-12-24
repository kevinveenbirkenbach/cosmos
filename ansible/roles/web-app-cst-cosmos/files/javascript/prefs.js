// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {finite} from "./astro/math.js";
import {PLANET_NAMES} from "./astro/planets.js";
import {element, focused, icon} from "./dom.js";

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
const PATIENCE_MS = 300;
const PAUSE_MS = 60000;
export const TOLD = {
  settings: {loading: "The Cosmos settings are loading.", failed: "The Cosmos settings could not be loaded. Open them again, or reload the page.", source: {text: "All sources and licence texts", href: "https://github.com/kevinveenbirkenbach/cosmos/blob/main/NOTICE.md"}},
  explore: {loading: "The controls for exploring the sky are loading.", failed: "The controls for exploring the sky could not be loaded. Try again, or reload the page."},
};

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

export function pressedKeys(settings) {
  return {
    ...Object.fromEntries([...MODES.map((name) => [name, name === settings.mode]), ...LABELS.map((name) => [name, name === settings.labels])]),
    ...Object.fromEntries(["horizon", "wiki", "orientation", ...LANDSCAPE].map((name) => [name, settings[name] === "on"])),
    ...layerPressed(settings),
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

let held = null;
let parsed = null;
let unsaved = "";

export function cookieNow() {
  try {
    return held === null ? document.cookie : held;
  } catch {
    return unsaved;
  }
}

export function holdCookie(run) {
  const outer = held;
  held = cookieNow();
  try {
    return run();
  } finally {
    held = outer;
  }
}

export function readPrefs(cookie) {
  const own = String(cookie || "").split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`)) || "";
  if (parsed?.own !== own) {
    parsed = {own, prefs: parsePrefs(own)};
  }
  return Object.fromEntries(Object.entries(parsed.prefs).map(([name, value]) => [name, Array.isArray(value) ? [...value] : value]));
}

function parsePrefs(own) {
  const params = new URLSearchParams(own.slice(COOKIE.length + 1));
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

export function keepPrefs(cookie) {
  try {
    document.cookie = cookie;
  } catch {
    [unsaved] = cookie.split(";");
  }
}

function placeText() {
  try {
    return localStorage.getItem(PLACE_KEY);
  } catch {
    return null;
  }
}

function storedPlace() {
  try {
    const value = JSON.parse(placeText());
    return value && finite(value.latitude) && finite(value.longitude) && Math.abs(value.latitude) <= 90 && Math.abs(value.longitude) <= 180 ? value : null;
  } catch {
    return null;
  }
}

function keepPlace(value) {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify(value));
  } catch {
    return;
  }
}

export class Gps {
  place = null;
  #found;
  #replaced;
  #turn = 0;

  constructor(found, replaced) {
    this.#found = found;
    this.#replaced = replaced;
  }

  follow(on) {
    window[on ? "addEventListener" : "removeEventListener"]("storage", this.#onStorage);
    if (on) {
      this.place = storedPlace();
    }
  }

  forget() {
    keepPlace(null);
    this.#replace(null);
  }

  #onStorage = ({key}) => {
    if (key === PLACE_KEY || key === null) {
      this.#replace(storedPlace());
    }
  };

  #replace(place) {
    this.#turn += 1;
    this.place = place;
    this.#replaced();
  }

  async locateIfGranted() {
    if (this.place || !navigator.permissions || !navigator.geolocation) {
      return;
    }
    const turn = this.#turn;
    const state = await navigator.permissions.query({name: "geolocation"}).then((status) => status.state, () => "unknown");
    if (turn === this.#turn && state === "granted" && placeText() !== "null") {
      this.locate(() => null);
    }
  }

  locate(tell) {
    this.#turn += 1;
    const turn = this.#turn;
    const stored = placeText();
    const unlessReplaced = (answer) => (value) => turn === this.#turn && (stored === placeText() ? answer(value) : this.#replace(storedPlace()));
    tell(navigator.geolocation ? "asking" : "lost");
    navigator.geolocation?.getCurrentPosition(unlessReplaced((position) => {
      this.place = {latitude: Math.round(position.coords.latitude * 100) / 100, longitude: Math.round(position.coords.longitude * 100) / 100};
      keepPlace(this.place);
      this.#found(tell);
    }), unlessReplaced((error) => tell(error.code !== 1 ? "lost" : isSecureContext ? "blocked" : "insecure")), {maximumAge: 3600000, timeout: 15000});
  }
}

const missed = new Map();

export async function late(path) {
  const address = new URL(path, import.meta.url);
  const again = missed.has(path) ? missed.get(path) : 0;
  if (again) {
    address.searchParams.set("again", again);
  }
  try {
    return await import(address.href);
  } catch (error) {
    missed.set(path, again + 1);
    throw error;
  }
}

export class Later {
  module = null;
  #load;
  #loading = null;
  #name;
  #failedAt = -Infinity;

  constructor(name, load) {
    this.#name = name;
    this.#load = load;
  }

  get failed() {
    return !this.module && Number.isFinite(this.#failedAt);
  }

  get rested() {
    return Date.now() - this.#failedAt >= PAUSE_MS;
  }

  get() {
    if (!this.#loading) {
      this.#loading = this.#load().then((module) => (this.module = module), (error) => {
        this.#loading = null;
        this.#failedAt = Date.now();
        console.warn(`cosmos: ${this.#name} could not be loaded`, error);
        return null;
      });
    }
    return this.#loading;
  }
}

export function leaveButton(leave) {
  const button = element("button", {type: "button", class: "leave", title: "Leave the sky (Esc)", "aria-label": "Leave the sky (Esc)"}, icon("close"));
  button.addEventListener("click", leave);
  return button;
}

export function focusAnew(node) {
  if (focused() === node) {
    node.blur();
    node.focus({preventScroll: true});
  }
}

export class Notice {
  #root;
  #node = null;
  #line = null;
  #hidden = null;
  #text = "";
  #asked = new Map();

  constructor(root) {
    this.#root = root;
  }

  get text() {
    return this.#node ? this.#text : "";
  }

  say(text) {
    if (this.text === text) {
      return;
    }
    if (!this.#node) {
      this.#node = this.#build(text === TOLD.explore.loading ? "manual" : "auto");
      this.#root.append(this.#node);
      this.#node.showPopover?.();
    } else if (text !== TOLD.explore.loading) {
      this.#lighten();
    }
    this.#line.nextElementSibling?.remove();
    this.#hidden?.cancel();
    this.#text = text;
    this.#line.textContent = text;
  }

  async until(later, {loading, failed, source}) {
    const first = !this.#node;
    const request = Symbol(loading);
    this.#asked.set(loading, request);
    this.say(loading);
    if (first) {
      const line = this.#line;
      line.textContent = "";
      this.#hidden = this.#node.animate({opacity: [0, 0]}, PATIENCE_MS);
      this.#hidden.onfinish = () => (line.textContent = loading);
    }
    let typed = false;
    const listen = (event) => (typed ||= !["checkbox", "radio"].includes(event.composedPath()[0].type));
    document.addEventListener("input", listen, true);
    const module = await later.get();
    document.removeEventListener("input", listen, true);
    if (this.text !== loading || this.#asked.get(loading) !== request) {
      return null;
    }
    if (module || !failed) {
      this.hide();
      return typed && typing(focused()) ? null : module;
    }
    this.say(failed);
    if (source) {
      this.#node.append(element("p", {}, element("a", {class: "alone", href: source.href, target: "_blank", rel: "noopener noreferrer"}, source.text)));
    }
    return null;
  }

  hide() {
    const node = this.#node;
    if (node) {
      this.#node = null;
      node.hidePopover?.();
      node.remove();
    }
  }

  #lighten() {
    const node = this.#node;
    if (node.popover === "manual") {
      node.popover = "auto";
      this.#node = node;
      node.showPopover();
    }
  }

  #build(popover) {
    this.#line = element("p", {class: "said", role: "status"});
    const node = element("div", {class: "panel card", popover}, element("header", {role: "presentation"}, element("strong", {}, "Cosmos")), this.#line);
    Object.entries({"--x": "100vw", "--y": "100vh"}).forEach(([name, value]) => node.style.setProperty(name, value));
    node.addEventListener("beforetoggle", (event) => {
      if (event.newState === "closed" && this.#node === node) {
        this.#node = null;
      }
    });
    node.addEventListener("toggle", (event) => event.newState === "closed" && node.remove());
    return node;
  }
}
