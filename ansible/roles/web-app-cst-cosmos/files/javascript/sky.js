// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {css, tones, zonePlace} from "./astro.js?v=85c587b3bbc1";
import {Base, MARKS, SKY_CSS, element, emit, fadePage, icon, registerProps, rootSheet, sensorsGranted, sheet, surfacesCleared} from "./dom.js?v=be8951c69dd8";
import {MINUTE, finite, keysLabel, signed, wrap} from "./math.js?v=33cbc5942ad2";
import {EXPLORE_HOTKEY, HOTKEY, LABELS, MODES, PREFS, keepPlace, prefsCookie, readPrefs, storedPlace} from "./prefs.js?v=7648e992a355";
import {VIEW_ATTRIBUTES, paintSky, pose, skyView} from "./view.js?v=629d64873168";
import {Explorer} from "./explore.js?v=fa6b4780746b";
import {StarCard, language, nearest, paintLabels, reach} from "./card.js?v=8bd27a5c18de";

export const STAGE_LABELS = {night: "Night", astronomical: "Astronomical twilight", nautical: "Nautical twilight", civil: "Civil twilight", golden: "Golden hour", day: "Day"};
export const SOURCE_LABELS = {attribute: "set by the page", gps: "precise location", timezone: "from the timezone", default: "deployment default", none: "unknown place"};

export class CosmosSky extends Base {
  static observedAttributes = ["latitude", "longitude", "time", "mode", "hotkey", "explore-hotkey", "horizon", "labels", "wiki", "cookie-domain", "sky-top", "sky-bottom", ...VIEW_ATTRIBUTES];
  fallback = null;
  #explorer = null;
  #names = null;
  #namesLoad = null;
  #points = [];
  #card = null;
  #returnFocus = null;
  #leaveButton = null;
  #root;
  #canvas;
  #panel;
  #note;
  #hint;
  #buttons = {};
  #timer = 0;
  #frame = 0;
  #paints = 0;
  #gps = null;
  #view = null;
  #following = false;
  #opener = null;
  #lastStage = "";
  #noteText = "";

  constructor() {
    super();
    this.#root = this.attachShadow({mode: "open"});
    this.#root.adoptedStyleSheets = [sheet(SKY_CSS)];
  }

  get paints() {
    return this.#paints;
  }

  get hotkey() {
    return this.getAttribute("hotkey") || HOTKEY;
  }

  get exploreHotkey() {
    return this.getAttribute("explore-hotkey") || EXPLORE_HOTKEY;
  }

  get exploring() {
    return Boolean(this.#explorer);
  }

  get horizon() {
    return this.#pref("horizon", "on");
  }

  get labels() {
    return this.#pref("labels", "never");
  }

  get wiki() {
    return this.#pref("wiki", "off");
  }

  get stars() {
    return this.#points.map((point) => ({...point, name: this.#names ? this.#names[point.index][0] : null}));
  }

  get framed() {
    return window.top !== window;
  }

  get mode() {
    const wanted = readPrefs(document.cookie).mode || (MODES.includes(this.getAttribute("mode")) ? this.getAttribute("mode") : "full");
    return this.framed && wanted === "full" ? "colors" : wanted;
  }

  get settings() {
    return {mode: this.mode, orientation: this.#following ? "on" : "off", horizon: this.horizon, labels: this.labels, wiki: this.wiki, place: this.#placeNow().source, open: this.#isOpen(), explore: this.exploring};
  }

  set settings(value) {
    const next = {...readPrefs(document.cookie)};
    for (const [name, allowed] of Object.entries(PREFS)) {
      if (allowed.includes(value?.[name])) {
        next[name] = value[name];
      }
    }
    if (next.horizon === "on") {
      this.#explorer?.clamp("on");
    }
    document.cookie = prefsCookie(next, this.getAttribute("cookie-domain"), location.protocol === "https:");
    const synced = this.#syncOrientation();
    this.refresh();
    synced.then(() => emit("change", this.settings));
  }

  connectedCallback() {
    registerProps();
    this.#gps = storedPlace();
    document.addEventListener("visibilitychange", this.#onVisibility);
    window.addEventListener("resize", this.#onResize);
    this.#syncOrientation();
    this.refresh();
    this.#askPermissionlessGps();
  }

  disconnectedCallback() {
    this.leave();
    window.clearTimeout(this.#timer);
    window.cancelAnimationFrame(this.#frame);
    document.removeEventListener("visibilitychange", this.#onVisibility);
    window.removeEventListener("resize", this.#onResize);
    this.#follow(false);
  }

  attributeChangedCallback(name) {
    if (!this.isConnected) {
      return;
    }
    if (VIEW_ATTRIBUTES.includes(name)) {
      this.#paintSoon();
      return;
    }
    this.refresh();
  }

  open() {
    if (!this.#panel) {
      this.#root.append(this.#buildPanel());
    }
    this.#syncPanel();
    if (!this.#isOpen()) {
      this.#opener = document.activeElement;
      this.#panel.showPopover();
    }
  }

  close() {
    if (this.#isOpen()) {
      this.#panel.hidePopover();
    }
  }

  toggle() {
    if (this.#isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  explore() {
    if (this.#explorer) {
      return;
    }
    this.close();
    const steer = Object.fromEntries(VIEW_ATTRIBUTES.map((name) => [name, this.getAttribute(name)]));
    const start = skyView(steer, this.#placeNow().latitude, this.#following && this.#view);
    this.#explorer = new Explorer(this, start, {
      horizon: () => this.horizon, steer: () => this.#paintSoon(), leave: () => this.leave(),
      busy: () => this.#isOpen() || Boolean(this.#card?.close()), tap: (x, y, kind) => this.#pick(x, y, kind),
    });
    this.#loadNames();
    this.#returnFocus = document.activeElement;
    if (!this.#leaveButton) {
      this.#leaveButton = this.#root.appendChild(element("button", {type: "button", class: "leave", title: "Leave the sky (Esc)", "aria-label": "Leave the sky (Esc)"}, icon("close")));
      this.#leaveButton.addEventListener("click", () => this.leave());
    }
    this.setAttribute("data-explore", "");
    this.tabIndex = 0;
    fadePage(true);
    this.refresh();
    this.focus({preventScroll: true});
    emit("change", this.settings);
  }

  leave() {
    if (!this.#explorer) {
      return;
    }
    this.#explorer.stop();
    this.#explorer = null;
    this.#card?.close();
    this.removeAttribute("data-explore");
    this.removeAttribute("tabindex");
    fadePage(false);
    this.refresh();
    if (this.#returnFocus instanceof HTMLElement && this.#returnFocus.isConnected) {
      this.#returnFocus.focus({preventScroll: true});
    }
    this.#returnFocus = null;
    emit("change", this.settings);
  }

  refresh() {
    window.clearTimeout(this.#timer);
    const mode = this.#drawMode();
    this.dataset.mode = mode;
    const root = document.documentElement;
    root.setAttribute("data-cosmos-mode", mode);
    if (mode === "off") {
      rootSheet().replaceSync("");
      MARKS.forEach((name) => root.removeAttribute(name));
      this.#noteText = "Cosmos is off.";
      this.#syncPanel();
      return;
    }
    const ms = this.#now();
    const where = this.#placeNow();
    const look = tones(ms, where.latitude, where.longitude, this.#colors());
    rootSheet().replaceSync(`:root { --cosmos-sky-top: ${css(look.top)}; --cosmos-sky-bottom: ${css(look.bottom)}; --cosmos-text: ${css(look.text)}; --cosmos-scheme: ${look.scheme}; --cosmos-stage: ${look.stage}; --cosmos-sun-altitude: ${look.altitude.toFixed(2)}; }`);
    root.setAttribute("data-cosmos-stage", look.stage);
    root.setAttribute("data-cosmos-scheme", look.scheme);
    root.setAttribute("data-cosmos-legible", look.legible);
    this.dataset.scheme = look.scheme;
    const covered = mode === "full" && !this.#explorer && !surfacesCleared();
    this.toggleAttribute("data-covered", covered);
    this.#noteText = `${STAGE_LABELS[look.stage]} · ${Math.abs(where.latitude).toFixed(1)}° ${where.latitude >= 0 ? "N" : "S"} ${Math.abs(where.longitude).toFixed(1)}° ${where.longitude >= 0 ? "E" : "W"} · ${SOURCE_LABELS[where.source]}${covered ? " · this page keeps its own background" : ""}`;
    this.#syncPanel();
    if (mode === "full" && !covered && document.visibilityState !== "hidden") {
      this.#draw(ms, where, look);
    }
    if (look.stage !== this.#lastStage) {
      this.#lastStage = look.stage;
      emit("change", this.settings);
    }
    if (!this.hasAttribute("time") && document.visibilityState !== "hidden") {
      this.#timer = window.setTimeout(() => this.refresh(), MINUTE - (Date.now() % MINUTE) + 50);
    }
  }

  #drawMode() {
    return this.#explorer ? "full" : this.mode;
  }

  #colors() {
    return {top: this.getAttribute("sky-top"), bottom: this.getAttribute("sky-bottom")};
  }

  #now() {
    const fixed = Date.parse(this.getAttribute("time") || "");
    return Number.isFinite(fixed) ? fixed : Date.now();
  }

  #placeNow() {
    if (finite(this.getAttribute("latitude")) && finite(this.getAttribute("longitude"))) {
      return {latitude: Number(this.getAttribute("latitude")), longitude: Number(this.getAttribute("longitude")), source: "attribute"};
    }
    if (this.#gps) {
      return {...this.#gps, source: "gps"};
    }
    return zonePlace(Intl.DateTimeFormat().resolvedOptions().timeZone, this.fallback);
  }

  #isOpen() {
    return Boolean(this.#panel?.matches(":popover-open"));
  }

  #pref(name, fallback) {
    const attribute = this.getAttribute(name);
    return readPrefs(document.cookie)[name] || (PREFS[name].includes(attribute) ? attribute : fallback);
  }

  #loadNames() {
    if (!this.#namesLoad) {
      this.#namesLoad = import("./names.js?v=bd0cfb5ae9e8").then((module) => {
        this.#names = module.NAMES;
        this.#paintSoon();
        return module.NAMES;
      });
    }
    return this.#namesLoad;
  }

  async #pick(x, y, kind) {
    const names = await this.#loadNames();
    const point = nearest(this.#points, x, y, reach(kind));
    if (!point) {
      this.#card?.close();
      return;
    }
    if (!this.#card) {
      this.#card = new StarCard(this.#root, () => {
        this.#paintSoon();
        if (this.exploring) {
          this.focus({preventScroll: true});
        }
      });
    }
    this.#card.open(point, names, {lang: language(document.documentElement.lang), wiki: this.wiki === "on"});
    this.#paintSoon();
  }

  #buildPanel() {
    const button = (name, label, run) => {
      const node = element("button", {type: "button", title: label, "aria-label": label}, icon(name));
      node.addEventListener("click", run);
      this.#buttons[name] = node;
      return node;
    };
    this.#note = element("p", {class: "note", "aria-live": "polite"});
    this.#hint = element("p", {class: "hint"});
    this.#panel = element("div", {class: "panel", popover: "auto", role: "dialog", "aria-label": "Cosmos settings"},
      element("header", {}, element("cosmos-globe", {size: "28", tabindex: "-1"}), element("strong", {}, "Cosmos"),
        button("close", "Close the cosmos settings (Esc)", () => this.close())),
      this.#note,
      element("div", {class: "row", role: "group", "aria-label": "Mode"},
        button("full", "Show the full sky", () => (this.settings = {mode: "full"})),
        button("colors", "Show the sky colors only", () => (this.settings = {mode: "colors"})),
        button("off", "Switch the cosmos off", () => (this.settings = {mode: "off"}))),
      element("div", {class: "row", role: "group", "aria-label": "Place and view"},
        button("orientation", "Follow the phone: the sky turns with it", () => this.#toggleOrientation()),
        button("locate", "Use the precise location of this device", () => this.#locate()),
        button("forget", "Forget the precise location and use the timezone", () => this.#forget())),
      element("div", {class: "row", role: "group", "aria-label": "Explore"},
        button("explore", "Explore the sky: look around in every direction", () => this.explore()),
        button("horizon", "Show the horizon and the ground", () => (this.settings = {horizon: this.horizon === "on" ? "off" : "on"}))),
      element("div", {class: "row", role: "group", "aria-label": "Star names"},
        button("never", "Never write star names", () => (this.settings = {labels: "never"})),
        button("click", "Name a star when I click it while exploring", () => (this.settings = {labels: "click"})),
        button("always", "Write the names of the brightest stars", () => (this.settings = {labels: "always"})),
        button("wiki", "Load a summary and a picture from Wikipedia when a star card opens", () => (this.settings = {wiki: this.wiki === "on" ? "off" : "on"}))),
      this.#hint);
    this.#panel.addEventListener("toggle", (event) => {
      if (event.newState === "open") {
        this.#buttons[this.mode]?.focus();
        emit("open", this.settings);
        return;
      }
      if (this.#opener instanceof HTMLElement && this.#opener.isConnected) {
        this.#opener.focus();
      }
      this.#opener = null;
      emit("close", this.settings);
    });
    return this.#panel;
  }

  #syncPanel() {
    if (!this.#panel) {
      return;
    }
    const mode = this.mode;
    for (const name of MODES) {
      this.#buttons[name].setAttribute("aria-pressed", String(name === mode));
    }
    this.#buttons.orientation.hidden = !this.#canFollow();
    this.#buttons.orientation.setAttribute("aria-pressed", String(this.#following));
    this.#buttons.forget.hidden = !this.#gps;
    this.#buttons.horizon.setAttribute("aria-pressed", String(this.horizon === "on"));
    for (const name of LABELS) {
      this.#buttons[name].setAttribute("aria-pressed", String(name === this.labels));
    }
    this.#buttons.wiki.setAttribute("aria-pressed", String(this.wiki === "on"));
    this.#note.textContent = this.#noteText;
    this.#hint.textContent = `${keysLabel(this.hotkey)} opens and closes this panel, ${keysLabel(this.exploreHotkey)} explores the sky.`;
  }

  #canFollow() {
    return "DeviceOrientationEvent" in window && matchMedia("(pointer: coarse)").matches && !this.framed;
  }

  #still() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  #syncOrientation() {
    const wanted = readPrefs(document.cookie).orientation;
    const able = this.#canFollow() && !this.#still() && this.mode === "full" && wanted !== "off";
    const allowed = able && wanted !== "on" ? sensorsGranted() : Promise.resolve(able);
    return allowed.then((on) => this.#follow(on && this.isConnected));
  }

  async #toggleOrientation() {
    if (!this.#following && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      const state = await DeviceOrientationEvent.requestPermission().catch(() => "denied");
      if (state !== "granted") {
        return;
      }
    }
    this.settings = {orientation: this.#following ? "off" : "on"};
  }

  #follow(on) {
    const name = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.removeEventListener(name, this.#onTurn);
    this.#following = on;
    this.#view = null;
    if (on) {
      window.addEventListener(name, this.#onTurn);
    }
  }

  #onTurn = (event) => {
    if (event.alpha === null || event.beta === null || event.gamma === null) {
      return;
    }
    const next = pose(event.alpha, event.beta, event.gamma, event.webkitCompassHeading);
    this.#view = this.#view ? {azimuth: wrap(this.#view.azimuth + signed(next.azimuth - this.#view.azimuth) * 0.25), altitude: this.#view.altitude + (next.altitude - this.#view.altitude) * 0.25} : next;
    this.#paintSoon();
  };

  #onVisibility = () => this.refresh();

  #onResize = () => this.#paintSoon();

  #paintSoon() {
    if (!this.#frame && this.#drawMode() === "full") {
      this.#frame = window.requestAnimationFrame(() => {
        this.#frame = 0;
        this.#repaint();
      });
    }
  }

  #repaint() {
    if (this.hasAttribute("data-covered")) {
      return;
    }
    const where = this.#placeNow();
    const ms = this.#now();
    this.#draw(ms, where, tones(ms, where.latitude, where.longitude, this.#colors()));
  }

  async #askPermissionlessGps() {
    if (this.#gps || !navigator.permissions || !navigator.geolocation) {
      return;
    }
    const state = await navigator.permissions.query({name: "geolocation"}).then((status) => status.state, () => "unknown");
    if (state === "granted") {
      this.#locate();
    }
  }

  #locate() {
    navigator.geolocation?.getCurrentPosition((position) => {
      this.#gps = {latitude: Math.round(position.coords.latitude * 100) / 100, longitude: Math.round(position.coords.longitude * 100) / 100};
      keepPlace(this.#gps);
      this.refresh();
      emit("change", this.settings);
    }, () => null, {maximumAge: 3600000, timeout: 15000});
  }

  #forget() {
    this.#gps = null;
    keepPlace(null);
    this.refresh();
    emit("change", this.settings);
  }

  #draw(ms, where, look) {
    const canvas = this.#canvas ??= this.#root.appendChild(element("canvas", {"aria-hidden": "true"}));
    const paint = canvas.getContext("2d");
    if (!paint) {
      return;
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    this.#paints += 1;
    const steer = Object.fromEntries(VIEW_ATTRIBUTES.map((name) => [name, this.getAttribute(name)]));
    const phone = this.#following && this.#view;
    const explored = this.#explorer?.view;
    const turned = Boolean(explored) || finite(steer.azimuth) || Boolean(phone);
    const view = explored ? explored : skyView(steer, where.latitude, phone);
    this.#points = paintSky(paint, {ms, where, look, view, turned, bare: this.horizon === "off", width, height});
    if (this.labels === "always") {
      this.#loadNames();
    }
    if (this.#names) {
      paintLabels(paint, this.#points, this.#names, {always: this.labels === "always", picked: this.labels === "never" ? null : this.#card?.index});
    }
    this.#card?.follow(this.#points);
  }
}
