// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {css} from "./astro/astro.js";

export const PROPS = ["--cosmos-sky-top", "--cosmos-sky-bottom", "--cosmos-text", "--cosmos-scheme", "--cosmos-stage", "--cosmos-sun-altitude"];
export const MARKS = ["data-cosmos-stage", "data-cosmos-scheme", "data-cosmos-legible"];

export const ICONS = {
  full: ["M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6Z", "M13 1.5v2.6M11.7 2.8h2.6"],
  colors: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M2 8h12", "M3.6 11h8.8"],
  off: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M3.8 3.8l8.4 8.4"],
  orientation: ["M5 1.5h6a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z", "M7 12.5h2", "M8 4.2 9.5 7.8 8 9 6.5 7.8Z"],
  locate: ["M8 14.5S3.5 10.3 3.5 6.5a4.5 4.5 0 0 1 9 0c0 3.8-4.5 8-4.5 8Z", "M8 4.8a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 1 0 8 4.8Z"],
  forget: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M2 8h12", "M8 2c-2.2 2.2-2.2 9.8 0 12", "M8 2c2.2 2.2 2.2 9.8 0 12"],
  close: ["M4 4l8 8", "M12 4l-8 8"],
  explore: ["M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2Z", "M10.5 5.5 9 9 5.5 10.5 7 7Z"],
  horizon: ["M1.5 11h13", "M4.5 11a3.5 3.5 0 0 1 7 0", "M8 3.5v1.6M3.4 5.4l1.1 1.1M12.6 5.4l-1.1 1.1"],
  never: ["M8 2.5 9.3 6 13 6.2 10.1 8.5 11.1 12 8 10 4.9 12 5.9 8.5 3 6.2 6.7 6Z", "M2.5 13.5l11-11"],
  click: ["M6 1.5 7 4.1 9.8 4.2 7.6 5.9 8.4 8.5 6 7 3.6 8.5 4.4 5.9 2.2 4.2 5 4.1Z", "M9.5 9.5l5 1.8-2.1 1-1 2.1Z"],
  always: ["M5 2 5.9 4.3 8.3 4.4 6.4 5.9 7.1 8.2 5 6.9 2.9 8.2 3.6 5.9 1.7 4.4 4.1 4.3Z", "M10 4.5h4.5", "M10 7.5h3.5", "M2 12h12"],
  wiki: ["M1.5 4 4.2 12 8 5 11.8 12 14.5 4"],
  skyline: ["M1.5 12.5 5.5 5.5 8 9.5 10.5 6.5 14.5 12.5", "M1.5 12.5h13"],
  relief1: ["M1.5 13.5h13", "M3 13.5 8 11.5 13 13.5"],
  "relief1.5": ["M1.5 13.5h13", "M3 13.5 8 9.5 13 13.5"],
  relief2: ["M1.5 13.5h13", "M3 13.5 8 7.5 13 13.5"],
  "relief2.5": ["M1.5 13.5h13", "M3 13.5 8 5 13 13.5"],
  relief3: ["M1.5 13.5h13", "M3 13.5 8 2.5 13 13.5"],
  map: ["M1.5 3.5 5.5 2l5 1.5 4-1.5v10.5l-4 1.5-5-1.5-4 1.5Z", "M5.5 2v10.5", "M10.5 3.5V14"],
  planets: ["M8 4.6a3.4 3.4 0 1 0 0 6.8A3.4 3.4 0 1 0 8 4.6Z", "M4.7 7.1C2.2 8.3 1 9.5 1.4 10.3c.6 1.1 4.2.4 8-1.6s6.2-4.3 5.6-5.4c-.4-.8-2-.8-4.3-.1"],
  constellations: ["M2.5 12 6 8.5 9.5 10 13.5 4", "M2.5 10.9a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 1 0 2.5 10.9Z", "M6 7.4a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 1 0 6 7.4Z", "M9.5 8.9a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 1 0 9.5 8.9Z", "M13.5 2.9a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 1 0 13.5 2.9Z"],
  daystars: ["M5.5 8.3a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 1 0 5.5 8.3Z", "M5.5 5.4v1.2M5.5 14.4v1.1M1.5 10.5h1.2M8.3 10.5h1.2", "M11.5 1.8 12.3 3.9 14.5 4 12.8 5.3 13.4 7.4 11.5 6.2 9.6 7.4 10.2 5.3 8.5 4 10.7 3.9Z"],
  sunPath: ["M1.5 13.5h13", "M2.5 13.5C4 5.5 12 5.5 13.5 13.5", "M8 5.4a1.8 1.8 0 1 0 0 3.6A1.8 1.8 0 1 0 8 5.4Z"],
  moonPath: ["M1.5 13.5h13", "M2.5 13.5C4 5.5 12 5.5 13.5 13.5", "M8.6 4.9a2.1 2.1 0 1 0 0 4.2 1.7 1.7 0 0 1 0-4.2Z"],
  planetPaths: ["M1.5 13.5h13", "M2.5 13.5C4 5.5 12 5.5 13.5 13.5", "M8 5.7a1.5 1.5 0 1 0 0 3A1.5 1.5 0 1 0 8 5.7Z", "M5.6 8.2l4.8-1.5"],
  starPaths: ["M13.5 8A5.5 5.5 0 1 1 8 2.5", "M8 7.2a.8.8 0 1 0 0 1.6.8.8 0 1 0 0-1.6Z", "M8 2.5l1.6-1M8 2.5l1.6 1"],
  span: ["M1.5 11.5c2.5-4 4.5-6 6-5.5s1.2 2.8 0 3-1-2.5 1.5-4.5S13 3 14.5 3.5"],
};

export function create(tag) {
  const Defined = globalThis.customElements?.get(tag);
  if (Defined) {
    return new Defined();
  }
  return tag === "svg" || tag === "path" ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
}

export function element(tag, attributes = {}, ...children) {
  const node = create(tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

export function icon(name) {
  return element("svg", {viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false"}, ...ICONS[name].map((d) => element("path", {d})));
}

export function keyed(button, word) {
  return element("label", {class: "key"}, button, element("span", {"aria-hidden": "true"}, word));
}

export function focused() {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) {
    node = node.shadowRoot.activeElement;
  }
  return node;
}

export function refocus(node) {
  if (node instanceof HTMLElement && node.isConnected) {
    node.focus({preventScroll: true});
  }
}

export function sheet(text) {
  const styles = new CSSStyleSheet();
  styles.replaceSync(text);
  return styles;
}

export function registerProps() {
  if (!globalThis.CSS || !CSS.registerProperty) {
    return;
  }
  const colors = PROPS.slice(0, 3).map((name) => ({name, syntax: "<color>", inherits: true, initialValue: "black"}));
  for (const property of [...colors, {name: "--cosmos-bar", syntax: "<length>", inherits: false, initialValue: "0px"}]) {
    try {
      CSS.registerProperty(property);
    } catch (error) {
      if (error.name !== "InvalidModificationError") {
        throw error;
      }
    }
  }
}

export function emit(name, detail) {
  document.dispatchEvent(new CustomEvent(`cosmos:${name}`, {detail}));
}

let cosmosSheet = null;

export function rootSheet() {
  cosmosSheet ??= new CSSStyleSheet();
  if (!document.adoptedStyleSheets.includes(cosmosSheet)) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, cosmosSheet];
  }
  return cosmosSheet;
}

export function clearDocument() {
  rootSheet().replaceSync("");
  MARKS.forEach((name) => document.documentElement.removeAttribute(name));
}

export function paintDocument(look) {
  const root = document.documentElement;
  rootSheet().replaceSync(`:root { --cosmos-sky-top: ${css(look.top)}; --cosmos-sky-bottom: ${css(look.bottom)}; --cosmos-text: ${css(look.text)}; --cosmos-scheme: ${look.scheme}; --cosmos-stage: ${look.stage}; --cosmos-sun-altitude: ${look.altitude.toFixed(2)}; }`);
  root.setAttribute("data-cosmos-stage", look.stage);
  root.setAttribute("data-cosmos-scheme", look.scheme);
  root.setAttribute("data-cosmos-legible", look.legible);
}

const FADED = "html[data-cosmos-explore] :is(body, body :has(cosmos-sky)) > :not(cosmos-sky, :has(cosmos-sky))";

export const FADE_CSS = `
${FADED} { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; transition: 300ms ease; transition-property: opacity, visibility; }
@media (prefers-reduced-motion: reduce) { ${FADED} { transition: none; } }
`;

let fadeSheet = null;
let stillSheet = null;

export function fadePage(on) {
  if (!fadeSheet) {
    fadeSheet = sheet(FADE_CSS);
    stillSheet = sheet("body, body :not(cosmos-sky *) { transition: none !important; }");
  }
  const others = document.adoptedStyleSheets.filter((styles) => styles !== fadeSheet);
  if (on) {
    document.adoptedStyleSheets = [...others, fadeSheet];
    document.documentElement.toggleAttribute("data-cosmos-explore", true);
    return;
  }
  document.adoptedStyleSheets = [...others, fadeSheet, stillSheet];
  document.documentElement.getBoundingClientRect();
  document.adoptedStyleSheets = [...others, stillSheet];
  document.documentElement.toggleAttribute("data-cosmos-explore", false);
  document.documentElement.getBoundingClientRect();
  document.adoptedStyleSheets = others;
}

export function sensorsGranted() {
  if (typeof DeviceOrientationEvent.requestPermission !== "function") {
    return Promise.resolve(true);
  }
  const names = "ondeviceorientationabsolute" in window ? ["accelerometer", "gyroscope", "magnetometer"] : ["accelerometer", "gyroscope"];
  return Promise.resolve()
    .then(() => Promise.all(names.map((name) => navigator.permissions.query({name}))))
    .then((statuses) => statuses.every((status) => status.state === "granted"), () => false);
}

export function transparent(color) {
  return /^transparent$|^rgba\(.*,\s*0\)$|\/\s*0\)$/.test(color);
}

export function surfacesCleared() {
  return [document.documentElement, document.body].every((node) => {
    const style = getComputedStyle(node);
    return style.backgroundImage === "none" && transparent(style.backgroundColor);
  });
}

export const SKY_CSS = `
:host { position: fixed; inset: 0; z-index: -1; display: block; pointer-events: none; contain: strict; }
.panel, .leave, .map-line { --plate: color-mix(in srgb, var(--cosmos-sky-top, Canvas) 20%, var(--base, Canvas)); --gap: min(1rem, 4vw); --key: min(2.4rem, 15vw);
  --edge-top: max(var(--gap), env(safe-area-inset-top)); --edge-right: max(var(--gap), env(safe-area-inset-right));
  --cosmos-bar: max(0px, var(--consent-height, 0px)); --foot: max(env(safe-area-inset-bottom, 0px), var(--cosmos-bar));
  --edge-bottom: max(var(--gap), 16px + var(--foot)); --edge-left: max(var(--gap), env(safe-area-inset-left)); }
@media (pointer: coarse) { .panel, .leave { --key: max(44px, min(2.75rem, 15vw)); } }
.layer { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
slot.layer { isolation: isolate; }
::slotted(*) { position: absolute !important; inset: 0 !important; margin: 0 !important; box-sizing: border-box !important; inline-size: 100% !important; block-size: 100% !important;
  min-inline-size: 0 !important; min-block-size: 0 !important; max-inline-size: none !important; max-block-size: none !important; object-fit: cover; }
.layer[hidden], :host(:is([data-mode="colors"], [data-mode="off"], [data-covered])) :is(.layer, .map-line) { display: none; }
.map-line { pointer-events: auto; position: fixed; inset: auto env(safe-area-inset-right, 0px) var(--foot) auto; margin: 0; padding: 0 0.5em; border: 0; font: 12px/16px system-ui, sans-serif;
  color: var(--cosmos-text, CanvasText); background: var(--plate); }
.map-line:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
:host([data-explore]) { z-index: 2147483647; pointer-events: auto; cursor: grab; touch-action: none; outline: none; }
:host([data-explore]:active) { cursor: grabbing; }
:host([data-explore]:focus-visible)::after { content: ""; position: fixed; inset: 0; pointer-events: none; border: 2px solid #ffffff; outline: 2px solid #000000; outline-offset: -4px; }
.leave { display: none; position: fixed; inset: var(--edge-top) var(--edge-right) auto auto; pointer-events: auto; color: var(--cosmos-text, CanvasText); }
:host([data-explore]) .leave { display: inline-grid; }
:host([data-scheme="light"]) { --base: #ffffff; }
:host([data-scheme="dark"]) { --base: #000000; }
.panel { pointer-events: auto; position: fixed; inset: var(--edge-top) var(--edge-right) auto auto; margin: 0; box-sizing: border-box;
  width: min(23rem, calc(100vw - var(--edge-left) - var(--edge-right))); container-type: inline-size;
  padding: 0 var(--pad) var(--pad); border: 1px solid color-mix(in srgb, var(--cosmos-text, CanvasText) 22%, transparent); border-radius: 1rem;
  color: var(--cosmos-text, CanvasText); background: var(--plate); --pad: min(0.9rem, 4vw);
  backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 18px 48px rgb(0 0 0 / 35%); font: max(14px, 0.875rem)/1.4 system-ui, sans-serif; overflow-wrap: anywhere;
  max-block-size: calc(100dvh - var(--edge-top) - var(--edge-bottom)); overflow-y: auto; overscroll-behavior: contain;
  scroll-padding-block: calc(var(--key) + 2 * var(--pad)) var(--pad); }
:host([data-mode="off"]) .panel { color: CanvasText; background: Canvas; border-color: color-mix(in srgb, CanvasText 22%, transparent); }
.panel::backdrop { background: transparent; }
header { position: sticky; inset-block-start: 0; z-index: 1; display: flex; align-items: center; gap: 0.6rem;
  margin-inline: calc(-1 * var(--pad)); padding: var(--pad) var(--pad) 0.5rem; background: inherit; }
header cosmos-globe { --cosmos-globe-size: 28px; flex: none; touch-action: manipulation; }
header strong { font-size: 1.15em; }
header .close { flex: none; margin-inline-start: auto; }
.note { margin: 0 0 0.7rem; font-size: 0.97em; opacity: 0.85; }
.row { display: grid; grid-template-columns: 5.3em 1fr; column-gap: 0.4rem; margin-block-end: 0.6rem; }
.row[hidden] { display: none; }
.key:has(button[hidden]) { display: none; }
.name { font-size: 0.9em; font-weight: 600; line-height: 1.2; overflow-wrap: normal; align-self: start; min-block-size: var(--key); display: grid; align-content: center; }
.keys { display: flex; flex-wrap: wrap; gap: 0.4rem 0.3rem; }
.key { display: inline-grid; justify-items: center; align-content: start; gap: 0.35rem; font-size: 0.83em; line-height: 1.2; cursor: pointer; }
.said { grid-column: 1 / -1; margin: 0; font-size: 0.92em; }
.said:not(:empty) { margin-block-start: 0.35rem; padding-inline-start: 0.6rem; border-inline-start: 3px solid currentColor; }
@container (inline-size < 22.9em) { .row { grid-template-columns: 1fr; } .name { min-block-size: 0; margin-block-end: 0.25rem; } }
.credits { margin: 0.6rem 0 0; font-size: 0.86em; }
.credits summary { cursor: pointer; font-weight: 600; padding-block: 0.4rem; min-block-size: 24px; box-sizing: border-box; }
.credits ul { margin: 0.3rem 0 0; padding-inline-start: 1.1rem; }
.credits li { margin-block-end: 0.3rem; }
.credits li ul { opacity: 0.8; }
.credits strong { display: block; font-weight: 600; }
.credits p { margin: 0.5rem 0 0; }
.credits p:empty { margin: 0; }
.credits a, .card a { color: inherit; }
.alone { display: inline-block; padding-block: 0.3rem; min-block-size: 24px; box-sizing: border-box; }
button { display: inline-grid; place-items: center; inline-size: var(--key); block-size: var(--key); padding: 0; border-radius: 0.7rem; cursor: pointer;
  color: inherit; background: color-mix(in srgb, currentColor 8%, transparent); border: 1px solid color-mix(in srgb, currentColor 60%, transparent); }
.leave { background: var(--plate); }
button[aria-pressed="true"], button[aria-pressed="mixed"] { background: color-mix(in srgb, currentColor 22%, transparent); border-color: currentColor; border-block-end-width: 5px; }
button[aria-pressed="mixed"] { border-block-end-style: dashed; }
button:focus-visible, .panel :is(a, summary):focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.leave:focus-visible { outline-offset: -5px; }
button[hidden] { display: none; }
svg { inline-size: 1.15rem; block-size: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.hint { margin: 0.3rem 0 0; font-size: 0.9em; opacity: 0.75; }
@media (hover: none) and (pointer: coarse) { .hint { display: none; } }
.card { --head: calc(var(--edge-top) + var(--key) + 0.5rem); inset: 0 auto auto 0; width: min(18rem, calc(100vw - var(--edge-left) - var(--edge-right))); max-block-size: calc(100dvh - var(--head) - var(--edge-bottom)); cursor: auto;
  translate: clamp(var(--edge-left), calc(var(--x) + 14px), calc(100vw - 100% - var(--edge-right))) clamp(var(--head), calc(var(--y) + 14px), calc(100dvh - 100% - var(--edge-bottom))); }
.card h2 { margin: 0; font-size: 1.2em; }
.card dl { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.7rem; margin: 0 0 0.5rem; font-size: 0.97em; }
.card dt { opacity: 0.75; }
.card dd { margin: 0; }
.card p { margin: 0.5rem 0 0; font-size: 0.94em; }
.card .summary .credit { font-size: 0.83em; opacity: 0.75; }
.card img { display: block; max-inline-size: 100%; max-block-size: 9rem; margin-block-start: 0.5rem; border-radius: 0.5rem; }
.swatch { display: inline-block; inline-size: 0.7rem; block-size: 0.7rem; margin-inline-end: 0.35rem; border-radius: 50%; vertical-align: -0.05rem; }
@media (prefers-reduced-transparency: reduce) { .panel { backdrop-filter: none; background: var(--base, Canvas); } }
`;

export const GLOBE_CSS = `
:host { display: inline-block; position: relative; aspect-ratio: 1 / 1; border-radius: 50%; }
:host::after { content: ""; position: absolute; inset: 0; border: var(--cosmos-globe-ring-width, 1px) solid var(--cosmos-globe-ring, rgb(150 190 255 / 0.55)); border-radius: 50%; pointer-events: none; }
:host(:not([aria-hidden="true"])) { cursor: pointer; }
:host(:focus-visible) { outline: 2px solid currentColor; outline-offset: 2px; }
canvas { position: absolute; inset: 0; display: block; inline-size: 100%; block-size: 100%; border-radius: 50%; }
`;

export const Base = "HTMLElement" in globalThis ? globalThis.HTMLElement : class {};

export function skyElement() {
  return document.querySelector("cosmos-sky");
}

const skyWatchers = new Set();

export function watchSky(listener) {
  skyWatchers.add(listener);
}

export function skyChanged() {
  skyWatchers.forEach((listener) => listener());
}

export function sized(canvas, width, height) {
  if (canvas.width !== width || canvas.height !== height) {
    Object.assign(canvas, {width, height});
  }
  return canvas;
}

export const SLOTS = ["air", "ground", "near"];

export class Slots {
  #root;
  #nodes;
  #sky = null;
  #front = null;

  constructor(root, changed) {
    this.#root = root;
    this.#nodes = Object.fromEntries(SLOTS.map((name) => [name, element("slot", {name, class: "layer", inert: ""})]));
    root.append(...Object.values(this.#nodes));
    root.addEventListener("slotchange", () => {
      if (!this.filled("air")) {
        this.#dropFront();
      }
      changed();
    });
  }

  filled(name) {
    return this.#nodes[name].assignedElements().length > 0;
  }

  show(name, on) {
    this.#nodes[name].hidden = !on;
  }

  paints(width, height) {
    if (!this.#sky) {
      this.#sky = this.#canvasUnder("air");
    }
    const paint = sized(this.#sky, width, height).getContext("2d");
    if (!this.filled("air")) {
      this.#dropFront();
      return {paint, front: paint};
    }
    if (!this.#front) {
      this.#front = this.#canvasUnder("ground");
    }
    const front = sized(this.#front, width, height).getContext("2d");
    front?.clearRect(0, 0, width, height);
    return {paint, front: front ? front : paint};
  }

  #dropFront() {
    this.#front?.remove();
    this.#front = null;
  }

  #canvasUnder(name) {
    return this.#root.insertBefore(element("canvas", {class: "layer", "aria-hidden": "true"}), this.#nodes[name]);
  }
}

const PAUSE_MS = 60000;
const SECOND_MS = 1000;
const missed = new Map();

export function lateFrom(base) {
  return async (path) => {
    const address = new URL(path, base);
    const file = address.href;
    const again = missed.has(file) ? missed.get(file) : 0;
    if (again) {
      address.searchParams.set("again", again);
    }
    try {
      return await import(address.href);
    } catch (error) {
      missed.set(file, again + 1);
      throw error;
    }
  };
}

export class Later {
  failed = false;
  module = null;
  #load;
  #loaded;
  #loading = null;
  #name;
  #restedAt = 0;
  #told;

  constructor(name, load, loaded = null, told = null) {
    this.#name = name;
    this.#load = load;
    this.#loaded = loaded;
    this.#told = told;
  }

  get rested() {
    return Date.now() >= this.#restedAt;
  }

  get() {
    if (!this.#loading) {
      const asked = Date.now();
      this.#loading = this.#load().then((module) => {
        this.module = module;
        this.failed = false;
        this.#loaded?.();
        this.#told?.();
        return module;
      }, (error) => {
        this.#loading = null;
        this.failed = true;
        this.#restedAt = asked - (asked % SECOND_MS) + PAUSE_MS;
        console.warn(`cosmos: ${this.#name} could not be loaded`, error);
        this.#told?.();
        return null;
      });
    }
    return this.#loading;
  }

  ask() {
    if (this.rested) {
      this.get();
    }
    return this.module;
  }

  forget() {
    this.#restedAt = 0;
  }
}
