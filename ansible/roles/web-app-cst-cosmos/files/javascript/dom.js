// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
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

export const FADE_CSS = `
html[data-cosmos-explore] body > :not(cosmos-sky) { opacity: 0 !important; pointer-events: none !important; transition: opacity 300ms ease; }
@media (prefers-reduced-motion: reduce) { html[data-cosmos-explore] body > :not(cosmos-sky) { transition: none; } }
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
canvas { display: block; width: 100%; height: 100%; }
:host([data-mode="colors"]) canvas, :host([data-mode="off"]) canvas, :host([data-covered]) canvas { display: none; }
:host([data-explore]) { z-index: 2147483647; pointer-events: auto; cursor: grab; touch-action: none; }
:host([data-explore]:active) { cursor: grabbing; }
.leave { display: none; position: fixed; inset: 1rem 1rem auto auto; pointer-events: auto; color: var(--cosmos-text, CanvasText); }
:host([data-explore]) .leave { display: inline-grid; }
:host([data-scheme="light"]) { --base: #ffffff; }
:host([data-scheme="dark"]) { --base: #000000; }
.panel { pointer-events: auto; position: fixed; inset: 1rem 1rem auto auto; margin: 0; width: min(22rem, calc(100vw - 2rem)); box-sizing: border-box;
  padding: 0.9rem; border: 1px solid color-mix(in srgb, var(--cosmos-text, CanvasText) 22%, transparent); border-radius: 1rem;
  color: var(--cosmos-text, CanvasText); background: color-mix(in srgb, var(--cosmos-sky-top, Canvas) 20%, var(--base, Canvas));
  backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 18px 48px rgb(0 0 0 / 35%); font: 14px/1.4 system-ui, sans-serif; }
.panel::backdrop { background: transparent; }
header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
header strong { font-size: 1rem; }
header .close { margin-inline-start: auto; }
.note { margin: 0 0 0.7rem; font-size: 0.85rem; opacity: 0.85; }
.row { display: flex; gap: 0.4rem; margin-bottom: 0.5rem; }
button { display: inline-grid; place-items: center; inline-size: 2.4rem; block-size: 2.4rem; padding: 0; border-radius: 0.7rem; cursor: pointer;
  color: inherit; background: color-mix(in srgb, currentColor 8%, transparent); border: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 22%, transparent); border-color: currentColor; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
button[hidden] { display: none; }
svg { inline-size: 1.15rem; block-size: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.hint { margin: 0.3rem 0 0; font-size: 0.78rem; opacity: 0.75; }
@media (prefers-reduced-transparency: reduce) { .panel { backdrop-filter: none; background: var(--base, Canvas); } }
`;

export const GLOBE_CSS = `
:host { display: inline-block; inline-size: var(--size); block-size: var(--size); border-radius: 50%; cursor: pointer; }
:host(:focus-visible) { outline: 2px solid currentColor; outline-offset: 2px; }
canvas { display: block; inline-size: 100%; block-size: 100%; }
`;

export const Base = "HTMLElement" in globalThis ? globalThis.HTMLElement : class {};

export function skyElement() {
  return document.querySelector("cosmos-sky");
}
