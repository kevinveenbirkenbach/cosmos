// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element, focused, icon, keyed, lateFrom} from "../dom.js";
import {PLANET_NAMES} from "../astro/planets.js";
import {CreditList} from "./credits.js";
import {RELIEFS, TOLD, typing} from "../prefs.js";

const late = lateFrom(import.meta.url);
const TAPS = 5;
const TAP_SPAN_MS = 3000;
const WORD = "credits";
export const SAID = {
  asking: "Asking this device for its location.",
  blocked: "The browser did not share your location. Allow it for this site in the browser settings, then press Location again.",
  insecure: "This page came without HTTPS, so the browser shares no location with it. Open it over HTTPS if you can; until then the sky stays where it is.",
  lost: "This device could not find its location. Press Location to try again.",
  pinned: "This page sets the place itself, so its sky stays there.",
  motion: "The browser did not share the motion sensors. Allow them for this site in the browser settings or reload the page, then press Follow again.",
  names: "The star names could not be loaded. Cosmos asks for them again when it needs them.",
  wiki: "Wikipedia is on: a star card sends your IP address to Wikimedia in the USA.",
  skyline: "The hills could not be loaded. Cosmos tries again in a minute; to try at once, switch Hills off and on.",
  map: "The map could not be loaded. Cosmos tries again in a minute; to try at once, switch Map off and on.",
  figures: "The constellations could not be loaded. Cosmos tries again by itself; to try at once, switch Constellations off and on.",
  explore: TOLD.explore.failed,
};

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

function shown(node) {
  return node.getClientRects().length > 0;
}

function say(node, text) {
  if (node.textContent !== text) {
    node.textContent = text;
  }
}

function rows(act, reveal) {
  const set = (values) => () => act.set(values);
  const flip = (name) => () => act.flip(name);
  const path = (...names) => () => act.paths(names);
  return {
    mode: ["Mode",
      ["full", "Full", "Show the full sky", set({mode: "full"})],
      ["colors", "Colors", "Show the sky colors only", set({mode: "colors"})],
      ["off", "Off", "Switch the cosmos off", set({mode: "off"})]],
    place: ["Place and view",
      ["explore", "Explore", "Explore the sky: look around in every direction", act.explore],
      ["orientation", "Follow", "Follow the phone: the sky turns with it", act.orientation],
      ["locate", "Location", "Use the precise location of this device", act.locate],
      ["forget", "Forget", "Forget the precise location and use the timezone", act.forget]],
    names: ["Star names",
      ["never", "Never", "Never write star names", set({labels: "never"})],
      ["click", "Click", "Name a star when I click it while exploring", set({labels: "click"})],
      ["always", "Always", "Always write the names of the brightest stars", set({labels: "always"})],
      ["wiki", "Wikipedia", "Load a summary and a picture from Wikipedia when a star card opens; this sends your IP address to Wikimedia in the USA", flip("wiki")]],
    landscape: ["Landscape",
      ["horizon", "Horizon", "Show the horizon and the ground", flip("horizon")],
      ["skyline", "Hills", "Draw the real hills and mountains around this place on the horizon", reveal("skyline")],
      ["map", "Map", "Lay the map of this region on the ground below the horizon", reveal("map")],
      ...RELIEFS.map((step) => [`relief${step}`, `Hills ${step}×`, `Draw the hills ${step}× as high as they are`, set({relief: step})])],
    sky: ["Sky",
      ["planets", "Planets", "Draw the planets Mercury, Venus, Mars, Jupiter and Saturn", flip("planets")],
      ["constellations", "Constellations", "Draw the 88 constellations as stick figures with their Latin names, the zodiac highlighted along the ecliptic", flip("constellations")],
      ["daystars", "By day", "Keep stars, planets and constellation lines visible by day, dimmed with a dark outline", flip("daystars")]],
    paths: ["Paths",
      ["sunPath", "Sun", "Draw the path of the sun", path("sun")],
      ["moonPath", "Moon", "Draw the path of the moon", path("moon")],
      ["planetPaths", "Planets", "Draw the paths of the five planets", path(...PLANET_NAMES)],
      ["starPaths", "Stars", "Draw the daily circles of the brightest stars", path("stars")],
      ["span", "Long", "Draw the long paths: the sun over a year, the moon over a month, the planets over 13 months", act.span]],
  };
}

export class Panel {
  node;
  #act;
  #buttons = {};
  #rows = {};
  #said = {};
  #note = element("p", {class: "note", "aria-live": "polite"});
  #hint = element("p", {class: "hint"});
  #credits = new CreditList(() => late("../upstream/credits.js"));
  #opener = null;
  #taps = [];
  #word = "";

  constructor(act) {
    this.#act = act;
    const reveal = (name) => () => {
      act.flip(name);
      if (this.#buttons[name].getAttribute("aria-pressed") === "true") {
        this.#credits.open();
      }
    };
    const groups = Object.entries(rows(act, reveal)).map(([id, [label, ...keys]]) => this.#row(id, label, keys));
    const close = this.#button("close", "Close the cosmos settings (Esc)", () => this.hide());
    close.setAttribute("class", "close");
    this.node = element("div", {class: "panel", popover: "auto", role: "dialog", "aria-label": "Cosmos settings"},
      element("header", {}, this.#globe(), element("strong", {}, "Cosmos"), close),
      this.#note, ...groups, this.#hint, this.#credits.node);
    this.node.addEventListener("toggle", (event) => this.#toggled(event.newState === "open"));
    this.node.addEventListener("keydown", (event) => this.#type(event));
  }

  #button(name, label, run) {
    const node = element("button", {type: "button", title: label, "aria-label": label}, icon(name));
    node.addEventListener("click", run);
    this.#buttons[name] = node;
    return node;
  }

  #row(id, label, keys) {
    this.#said[id] = element("p", {class: "said", role: "status"});
    this.#rows[id] = element("div", {class: "row", role: "group", "aria-label": label},
      element("span", {class: "name", "aria-hidden": "true"}, label),
      element("div", {class: "keys"}, ...keys.map(([name, word, title, run]) => keyed(this.#button(name, title, run), word))),
      this.#said[id]);
    return this.#rows[id];
  }

  #toggled(open) {
    if (open) {
      this.#buttons[this.#act.focus()]?.focus();
      this.#act.opened();
      return;
    }
    this.#giveBack();
    this.#word = "";
    this.#act.closed();
  }

  #giveBack() {
    const lost = [null, document.body].includes(document.activeElement) || this.node.contains(this.node.getRootNode().activeElement);
    if (lost && this.#opener instanceof HTMLElement && this.#opener.isConnected) {
      this.#opener.focus();
    }
    this.#opener = null;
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
      this.#opener = focused();
      this.node.showPopover();
    }
  }

  handBack(node) {
    this.#opener = node;
    return focused();
  }

  hide() {
    if (this.open) {
      this.node.hidePopover();
      this.#giveBack();
    }
  }

  sync({pressed, hidden, landscape, layers, note, hint, said}) {
    const held = this.open && this.node.getRootNode().activeElement;
    for (const [name, on] of Object.entries(pressed)) {
      this.#buttons[name].setAttribute("aria-pressed", String(on));
    }
    const flat = !landscape || pressed.horizon !== true;
    const heights = Object.fromEntries(RELIEFS.map((step) => [`relief${step}`, flat || pressed.skyline !== true]));
    for (const [name, gone] of Object.entries({...hidden, skyline: flat, map: flat, ...heights})) {
      this.#buttons[name].hidden = gone;
    }
    this.#rows.sky.hidden = !layers;
    this.#rows.paths.hidden = !layers;
    if (held && !shown(held)) {
      this.#stepBack(held);
    }
    say(this.#note, note);
    say(this.#hint, hint);
    for (const [id, names] of Object.entries(said)) {
      say(this.#said[id], names.filter(Boolean).map((name) => SAID[name]).join(" "));
    }
    this.#credits.sync({landscape, skyline: pressed.skyline === true, map: pressed.map === true});
  }

  #stepBack(gone) {
    const all = [...this.node.querySelectorAll("button")];
    all.slice(0, all.indexOf(gone)).findLast(shown)?.focus();
  }
}
