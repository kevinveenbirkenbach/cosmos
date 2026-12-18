// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element, icon} from "../dom.js";
import {PLANET_NAMES} from "../astro/planets.js";
import {CreditList} from "./credits.js";
import {typing} from "../prefs.js";

const TAPS = 5;
const TAP_SPAN_MS = 3000;
const WORD = "credits";

export function taps(times, now) {
  const kept = [...times, now].filter((time) => now - time <= TAP_SPAN_MS).slice(-TAPS);
  return {times: kept, done: kept.length === TAPS};
}

export function typed(word, code) {
  const letter = code.replace(/^Key/, "").toLowerCase();
  const next = word + letter;
  if (!code.startsWith("Key") || !WORD.startsWith(next)) {
    return {word: code.startsWith("Key") && WORD.startsWith(letter) ? letter : "", done: false};
  }
  return next === WORD ? {word: "", done: true} : {word: next, done: false};
}

export class Panel {
  node;
  #buttons = {};
  #note;
  #hint;
  #landscape;
  #layers;
  #credits = new CreditList(() => import("../upstream/credits.js"));
  #opener = null;
  #taps = [];
  #word = "";

  constructor(act) {
    const button = (name, label, run) => {
      const node = element("button", {type: "button", title: label, "aria-label": label}, icon(name));
      node.addEventListener("click", run);
      this.#buttons[name] = node;
      return node;
    };
    const row = (label, ...buttons) => element("div", {class: "row", role: "group", "aria-label": label}, ...buttons);
    const set = (values) => () => act.set(values);
    const flip = (name) => () => act.flip(name);
    const reveal = (name) => () => {
      act.flip(name);
      if (this.#buttons[name].getAttribute("aria-pressed") === "true") {
        this.#credits.open();
      }
    };
    this.#note = element("p", {class: "note", "aria-live": "polite"});
    this.#hint = element("p", {class: "hint"});
    this.#landscape = row("Landscape",
      button("skyline", "Draw the real hills and mountains around this place on the horizon", reveal("skyline")),
      button("map", "Lay the map of this region on the ground below the horizon", reveal("map")));
    this.#layers = [
      row("Sky",
        button("planets", "Draw the planets Mercury, Venus, Mars, Jupiter and Saturn", flip("planets")),
        button("constellations", "Draw the 88 constellations as stick figures with their Latin names, the zodiac highlighted along the ecliptic", flip("constellations")),
        button("daystars", "Keep stars, planets and constellation lines visible by day, dimmed with a dark outline", flip("daystars"))),
      row("Paths",
        button("sunPath", "Draw the path of the sun", () => act.paths(["sun"])),
        button("moonPath", "Draw the path of the moon", () => act.paths(["moon"])),
        button("planetPaths", "Draw the paths of the five planets", () => act.paths(PLANET_NAMES)),
        button("starPaths", "Draw the daily circles of the brightest stars", () => act.paths(["stars"])),
        button("span", "Draw the long paths: the sun over a year, the moon over a month, the planets over 13 months", act.span)),
    ];
    this.node = element("div", {class: "panel", popover: "auto", role: "dialog", "aria-label": "Cosmos settings"},
      element("header", {}, this.#globe(), element("strong", {}, "Cosmos"),
        button("close", "Close the cosmos settings (Esc)", () => this.hide())),
      this.#note,
      row("Mode",
        button("full", "Show the full sky", set({mode: "full"})),
        button("colors", "Show the sky colors only", set({mode: "colors"})),
        button("off", "Switch the cosmos off", set({mode: "off"}))),
      row("Place and view",
        button("orientation", "Follow the phone: the sky turns with it", act.orientation),
        button("locate", "Use the precise location of this device", act.locate),
        button("forget", "Forget the precise location and use the timezone", act.forget)),
      row("Explore",
        button("explore", "Explore the sky: look around in every direction", act.explore),
        button("horizon", "Show the horizon and the ground", flip("horizon"))),
      row("Star names",
        button("never", "Never write star names", set({labels: "never"})),
        button("click", "Name a star when I click it while exploring", set({labels: "click"})),
        button("always", "Write the names of the brightest stars", set({labels: "always"})),
        button("wiki", "Load a summary and a picture from Wikipedia when a star card opens; this sends your IP address to Wikimedia in the USA", flip("wiki"))),
      this.#landscape,
      ...this.#layers,
      this.#hint,
      this.#credits.node);
    this.node.addEventListener("toggle", (event) => {
      if (event.newState === "open") {
        this.#buttons[act.focus()]?.focus();
        act.opened();
        return;
      }
      if (this.#opener instanceof HTMLElement && this.#opener.isConnected) {
        this.#opener.focus();
      }
      this.#opener = null;
      this.#word = "";
      act.closed();
    });
    this.node.addEventListener("keydown", (event) => this.#type(event));
  }

  #globe() {
    const globe = element("cosmos-globe", {size: "28", action: "none"});
    globe.addEventListener("click", (event) => {
      const {times, done} = taps(this.#taps, event.timeStamp);
      this.#taps = done ? [] : times;
      if (done) {
        globalThis.cosmos.credits();
      }
    });
    return globe;
  }

  #type(event) {
    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || typing(event.composedPath()[0])) {
      this.#word = "";
      return;
    }
    const {word, done} = typed(this.#word, event.code);
    this.#word = word;
    if (done) {
      globalThis.cosmos.credits();
    }
  }

  get open() {
    return this.node.matches(":popover-open");
  }

  show() {
    if (!this.open) {
      this.#opener = document.activeElement;
      this.node.showPopover();
    }
  }

  hide() {
    if (this.open) {
      this.node.hidePopover();
    }
  }

  sync({pressed, hidden, landscape, layers, note, hint}) {
    for (const [name, on] of Object.entries(pressed)) {
      this.#buttons[name].setAttribute("aria-pressed", String(on));
    }
    for (const [name, gone] of Object.entries(hidden)) {
      this.#buttons[name].hidden = gone;
    }
    this.#landscape.hidden = !landscape;
    this.#layers.forEach((node) => (node.hidden = !layers));
    this.#note.textContent = note;
    this.#hint.textContent = hint;
    this.#credits.sync({landscape, skyline: pressed.skyline === true, map: pressed.map === true});
  }
}
