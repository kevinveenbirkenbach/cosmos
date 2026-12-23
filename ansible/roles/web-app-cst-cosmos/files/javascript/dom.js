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

export function sheet(text) {
  const styles = new CSSStyleSheet();
  styles.replaceSync(text);
  return styles;
}

export function registerProps() {
  if (!globalThis.CSS || !CSS.registerProperty) {
    return;
  }
  for (const name of PROPS.slice(0, 3)) {
    try {
      CSS.registerProperty({name, syntax: "<color>", inherits: true, initialValue: "black"});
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
${FADED} { opacity: 0 !important; pointer-events: none !important; transition: opacity 300ms ease; }
@media (prefers-reduced-motion: reduce) { ${FADED} { transition: none; } }
`;

let fadeSheet = null;

export function fadePage(on) {
  if (!fadeSheet) {
    fadeSheet = sheet(FADE_CSS);
  }
  const others = document.adoptedStyleSheets.filter((styles) => styles !== fadeSheet);
  document.adoptedStyleSheets = on ? [...others, fadeSheet] : others;
  document.documentElement.toggleAttribute("data-cosmos-explore", on);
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
.layer { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
slot.layer { isolation: isolate; }
::slotted(*) { position: absolute !important; inset: 0 !important; margin: 0 !important; box-sizing: border-box !important; inline-size: 100% !important; block-size: 100% !important;
  min-inline-size: 0 !important; min-block-size: 0 !important; max-inline-size: none !important; max-block-size: none !important; object-fit: cover; }
.layer[hidden], :host(:is([data-mode="colors"], [data-mode="off"], [data-covered])) :is(.layer, .map-line) { display: none; }
.map-line { pointer-events: auto; position: fixed; inset: auto env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) auto; margin: 0; padding: 0 0.5em; border: 0; font: 12px/16px system-ui, sans-serif;
  color: var(--cosmos-text, CanvasText); background: color-mix(in srgb, var(--cosmos-sky-top, Canvas) 20%, var(--base, Canvas)); }
.map-line:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
:host([data-explore]) { z-index: 2147483647; pointer-events: auto; cursor: grab; touch-action: none; }
:host([data-explore]:active) { cursor: grabbing; }
.leave { display: none; position: fixed; inset: 1rem 1rem auto auto; pointer-events: auto; color: var(--cosmos-text, CanvasText); }
:host([data-explore]) .leave { display: inline-grid; }
:host([data-scheme="light"]) { --base: #ffffff; }
:host([data-scheme="dark"]) { --base: #000000; }
.panel { pointer-events: auto; position: fixed; inset: 1rem 1rem auto auto; margin: 0; width: min(22rem, calc(100vw - 2rem)); box-sizing: border-box;
  padding: 0.9rem; border: 1px solid color-mix(in srgb, var(--cosmos-text, CanvasText) 22%, transparent); border-radius: 1rem;
  color: var(--cosmos-text, CanvasText); background: color-mix(in srgb, var(--cosmos-sky-top, Canvas) 20%, var(--base, Canvas));
  backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 18px 48px rgb(0 0 0 / 35%); font: 14px/1.4 system-ui, sans-serif;
  max-block-size: calc(100dvh - 1rem - max(1rem, 16px + env(safe-area-inset-bottom, 0px))); overflow-y: auto; overscroll-behavior: contain; }
.panel::backdrop { background: transparent; }
header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
header cosmos-globe { --cosmos-globe-size: 28px; touch-action: manipulation; }
header strong { font-size: 1rem; }
header .close { margin-inline-start: auto; }
.note { margin: 0 0 0.7rem; font-size: 0.85rem; opacity: 0.85; }
.row { display: flex; gap: 0.4rem; margin-bottom: 0.5rem; }
.row[hidden] { display: none; }
.credits { margin: 0.6rem 0 0; font-size: 0.75rem; }
.credits summary { cursor: pointer; font-weight: 600; }
.credits ul { margin: 0.3rem 0 0; padding-inline-start: 1.1rem; }
.credits li { margin-block-end: 0.3rem; }
.credits li ul { opacity: 0.8; }
.credits strong { display: block; font-weight: 600; }
.credits p { margin: 0.5rem 0 0; }
.credits a { color: inherit; }
button { display: inline-grid; place-items: center; inline-size: 2.4rem; block-size: 2.4rem; padding: 0; border-radius: 0.7rem; cursor: pointer;
  color: inherit; background: color-mix(in srgb, currentColor 8%, transparent); border: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 22%, transparent); border-color: currentColor; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
button[hidden] { display: none; }
svg { inline-size: 1.15rem; block-size: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.hint { margin: 0.3rem 0 0; font-size: 0.78rem; opacity: 0.75; }
.card { inset: 0 auto auto 0; width: min(18rem, calc(100vw - 1rem)); cursor: auto; }
.card h2 { margin: 0; font-size: 1.05rem; }
.card dl { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.7rem; margin: 0 0 0.5rem; font-size: 0.85rem; }
.card dt { opacity: 0.75; }
.card dd { margin: 0; }
.card a { color: inherit; }
.card .summary p { margin: 0.5rem 0 0; font-size: 0.82rem; }
.card .summary .credit { font-size: 0.7rem; opacity: 0.75; }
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
