// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {zonePlace} from "../astro/astro.js";
import {clamp, keysLabel} from "../astro/math.js";
import {Base, GLOBE_CSS, element, sheet, skyElement} from "../dom.js";
import {GLOBE, globeAction, globeCentre, globeSize, paintMarks} from "./model.js";
import {connectGlobe, disconnectGlobe, placeGlobe} from "./shared.js";

const CSS_PIXEL = 1;
const MAX_RATIO = 2;
const LABELS = {
  settings: (sky) => `Cosmos settings (${keysLabel(sky.hotkey)})`,
  explore: (sky) => `Explore the sky: look around in every direction (${keysLabel(sky.exploreHotkey)})`,
  event: () => "Cosmos",
};

function sizing(value) {
  return `:host { inline-size: var(--cosmos-globe-size, ${globeSize(value)});${value === "text" ? " vertical-align: -0.125em;" : ""} }`;
}

function pixelRatio() {
  const reported = window.devicePixelRatio;
  const unreported = !(Number.isFinite(reported) && reported > 0);
  return unreported ? CSS_PIXEL : Math.min(reported, MAX_RATIO);
}

function skySettings() {
  return skyElement()?.settings ?? null;
}

export class CosmosGlobe extends Base {
  static observedAttributes = ["size", "time", "center", "latitude", "longitude", "action", "label"];
  #canvas;
  #sizing;
  #watch = null;
  #size = 0;
  #edge = 0;
  #paints = 0;
  #action = "none";
  #wrote = new Map();

  constructor() {
    super();
    const root = this.attachShadow({mode: "open"});
    this.#sizing = sheet(sizing(null));
    root.adoptedStyleSheets = [sheet(GLOBE_CSS), this.#sizing];
    this.#canvas = element("canvas", {part: "canvas", "aria-hidden": "true"});
    root.append(this.#canvas);
    this.addEventListener("click", () => this.#act());
    this.addEventListener("keydown", (event) => {
      if (this.#action !== "none" && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        this.#act();
      }
    });
  }

  get paints() {
    return this.#paints;
  }

  connectedCallback() {
    connectGlobe(this, {refresh: () => this.#refresh(), show: (shared, marks) => this.#show(shared, marks)});
    this.#refresh();
    if (globalThis.ResizeObserver) {
      if (!this.#watch) {
        this.#watch = new ResizeObserver((entries) => this.#measure(entries[entries.length - 1]));
      }
      this.#watch.observe(this);
    }
  }

  disconnectedCallback() {
    this.#watch?.disconnect();
    disconnectGlobe(this);
  }

  attributeChangedCallback(name) {
    if (name === "size") {
      this.#sizing.replaceSync(sizing(this.getAttribute("size")));
    }
    if (this.isConnected) {
      this.#refresh();
    }
  }

  #refresh() {
    const settings = skySettings();
    this.#action = globeAction(this.getAttribute("action"), settings);
    const interactive = this.#action !== "none";
    const text = interactive ? this.getAttribute("label") || LABELS[this.#action](skyElement()) : null;
    this.#write("role", interactive ? "button" : null);
    this.#write("tabindex", interactive ? "0" : null);
    this.#write("title", text);
    this.#write("aria-label", text);
    this.#write("aria-hidden", interactive ? null : "true");
    this.#place(settings);
  }

  #write(name, value) {
    const current = this.getAttribute(name);
    const ours = this.#wrote.get(name) === current;
    if (value === null) {
      if (ours && current !== null) {
        this.removeAttribute(name);
      }
      this.#wrote.delete(name);
    } else if (current === null || ours) {
      this.setAttribute(name, value);
      this.#wrote.set(name, value);
    }
  }

  #place(settings) {
    if (!this.#edge) {
      placeGlobe(this, null);
      return;
    }
    const fixed = Date.parse(this.getAttribute("time") || "");
    const time = Number.isFinite(fixed) ? fixed : null;
    const own = {center: this.getAttribute("center"), latitude: this.getAttribute("latitude"), longitude: this.getAttribute("longitude")};
    const centre = globeCentre(own, settings, zonePlace(Intl.DateTimeFormat().resolvedOptions().timeZone, null), time === null ? Date.now() : time);
    placeGlobe(this, {view: centre.view, latitude: centre.latitude, longitude: centre.longitude, time, edge: this.#edge, size: this.#size});
  }

  #measure(entry) {
    const size = entry.contentBoxSize && entry.contentBoxSize[0] ? entry.contentBoxSize[0].inlineSize : entry.contentRect.width;
    this.#size = size;
    this.#edge = size > 0 ? clamp(Math.round(size * pixelRatio()), 1, GLOBE.backing) : 0;
    this.#place(skySettings());
  }

  #show(shared, marks) {
    const canvas = this.#canvas;
    const edge = this.#edge;
    if (canvas.width !== edge) {
      canvas.width = edge;
      canvas.height = edge;
    }
    const paint = canvas.getContext("2d");
    if (!paint) {
      return;
    }
    paint.clearRect(0, 0, edge, edge);
    paint.drawImage(shared, 0, 0, edge, edge);
    paintMarks(paint, marks, edge, this.#size);
    this.#paints += 1;
  }

  #act() {
    const settings = skySettings();
    const action = globeAction(this.getAttribute("action"), settings);
    if (action === "settings") {
      skyElement().open();
    } else if (action === "explore") {
      skyElement().explore();
    } else if (action === "event") {
      this.dispatchEvent(new CustomEvent("cosmos:globe", {bubbles: true, composed: true, detail: settings}));
    }
  }
}
