// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {daylight, globePoint, landAt, mix, subsolar} from "./astro.js?v=463dc178c751";
import {DATA} from "./upstream/data.js?v=ba39b1a4bccc";
import {Base, GLOBE_CSS, element, sheet, skyElement} from "./dom.js?v=cde8637f2714";
import {MINUTE, clamp, keysLabel, signed} from "./math.js?v=33cbc5942ad2";
import {HOTKEY} from "./prefs.js?v=c2ec8a5cf33c";

export const GLOBE = {max: 48, size: 32, tilt: 20, lead: 50};

export class CosmosGlobe extends Base {
  static observedAttributes = ["size", "time"];
  #canvas;
  #timer = 0;

  constructor() {
    super();
    const root = this.attachShadow({mode: "open"});
    root.adoptedStyleSheets = [sheet(GLOBE_CSS)];
    this.#canvas = element("canvas", {"aria-hidden": "true"});
    root.append(this.#canvas);
    this.addEventListener("click", () => globalThis.cosmos?.open());
    this.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        globalThis.cosmos?.open();
      }
    });
  }

  connectedCallback() {
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "button");
    }
    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
    }
    const label = `Cosmos settings (${keysLabel(skyElement()?.hotkey ?? HOTKEY)})`;
    this.setAttribute("title", label);
    this.setAttribute("aria-label", label);
    this.draw();
  }

  disconnectedCallback() {
    window.clearTimeout(this.#timer);
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.draw();
    }
  }

  get size() {
    const wanted = Number(this.getAttribute("size"));
    return clamp(Number.isFinite(wanted) && wanted > 0 ? Math.round(wanted) : GLOBE.size, 8, GLOBE.max);
  }

  draw() {
    window.clearTimeout(this.#timer);
    const size = this.size;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = Math.round(size * scale);
    this.style.setProperty("--size", `${size}px`);
    const canvas = this.#canvas;
    canvas.width = pixels;
    canvas.height = pixels;
    const paint = canvas.getContext("2d");
    if (!paint || !DATA.land) {
      return;
    }
    const fixed = Date.parse(this.getAttribute("time") || "");
    const ms = Number.isFinite(fixed) ? fixed : Date.now();
    const light = subsolar(ms);
    const center = {latitude: GLOBE.tilt, longitude: signed(light.longitude + GLOBE.lead)};
    const image = paint.createImageData(pixels, pixels);
    for (let y = 0; y < pixels; y += 1) {
      for (let x = 0; x < pixels; x += 1) {
        const point = globePoint(((x + 0.5) / pixels) * 2 - 1, 1 - ((y + 0.5) / pixels) * 2, center);
        if (!point) {
          continue;
        }
        const day = clamp((daylight(point, light) + 0.1) / 0.2, 0, 1);
        const land = landAt(point.latitude, point.longitude);
        const color = mix(land ? [24, 34, 30] : [8, 16, 34], land ? [96, 140, 84] : [38, 98, 168], day);
        const offset = (y * pixels + x) * 4;
        image.data.set([...color.map(Math.round), 255], offset);
      }
    }
    paint.putImageData(image, 0, 0);
    paint.strokeStyle = "rgb(150 190 255 / 0.55)";
    paint.lineWidth = Math.max(1, scale);
    paint.beginPath();
    paint.arc(pixels / 2, pixels / 2, pixels / 2 - paint.lineWidth / 2, 0, Math.PI * 2);
    paint.stroke();
    if (!this.hasAttribute("time")) {
      this.#timer = window.setTimeout(() => this.draw(), MINUTE - (Date.now() % MINUTE) + 50);
    }
  }
}
