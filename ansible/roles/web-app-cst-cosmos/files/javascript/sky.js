// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {css, tones, zonePlace} from "./astro.js";
import {Base, MARKS, SKY_CSS, element, emit, fadePage, icon, registerProps, rootSheet, sensorsGranted, sheet, surfacesCleared} from "./dom.js";
import {MINUTE, finite, keysLabel, signed, wrap} from "./math.js";
import {EXPLORE_HOTKEY, HOTKEY, LABELS, LANDSCAPE, MODES, PREFS, keepPlace, prefsCookie, readPrefs, storedPlace} from "./prefs.js";
import {FLAT, Landscape, VIEW_ATTRIBUTES, paintSky, pose, skyView} from "./view.js";
import {Explorer} from "./explore.js";
import {Panel} from "./panel.js";
import {NAMES_CREDITS, StarCard, language, nearest, paintLabels, reach} from "./card.js";

export const STAGE_LABELS = {night: "Night", astronomical: "Astronomical twilight", nautical: "Nautical twilight", civil: "Civil twilight", golden: "Golden hour", day: "Day"};
export const WIKI_NOTE = "Wikipedia is on: a star card sends your IP address to Wikimedia in the USA.";
export const SOURCE_LABELS ={attribute: "set by the page", gps: "precise location", timezone: "from the timezone", default: "deployment default", none: "unknown place"};

function note(look, where, covered) {
  const latitude = `${Math.abs(where.latitude).toFixed(1)}° ${where.latitude >= 0 ? "N" : "S"}`;
  const longitude = `${Math.abs(where.longitude).toFixed(1)}° ${where.longitude >= 0 ? "E" : "W"}`;
  return `${STAGE_LABELS[look.stage]} · ${latitude} ${longitude} · ${SOURCE_LABELS[where.source]}${covered ? " · this page keeps its own background" : ""}`;
}

export class CosmosSky extends Base {
  static observedAttributes = ["latitude", "longitude", "time", "mode", "hotkey", "explore-hotkey", "horizon", "labels", "wiki", "tiles", ...LANDSCAPE, "cookie-domain", "sky-top", "sky-bottom", ...VIEW_ATTRIBUTES];
  fallback = null;
  #landscape = new Landscape(() => this.#paintSoon());
  #creditLines = [];
  #credits = null;
  #explorer = null;
  #names = null;
  #namesLoad = null;
  #points = [];
  #card = null;
  #returnFocus = null;
  #leaveButton = null;
  #root;
  #canvas;
  #panel = null;
  #timer = 0;
  #frame = 0;
  #paints = 0;
  #gps = null;
  #view = null;
  #following = false;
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

  get skyline() {
    return this.#pref("skyline", "off");
  }

  get map() {
    return this.#pref("map", "off");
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
    return {mode: this.mode, orientation: this.#following ? "on" : "off", horizon: this.horizon, labels: this.labels, wiki: this.wiki, skyline: this.skyline, map: this.map, place: this.#placeNow().source, open: this.#isOpen(), explore: this.exploring};
  }

  set settings(value) {
    const next = {...readPrefs(document.cookie)};
    for (const [name, allowed] of Object.entries(PREFS)) {
      if (allowed.includes(value?.[name])) {
        next[name] = value[name];
      }
    }
    document.cookie = prefsCookie(next, this.getAttribute("cookie-domain"), location.protocol === "https:");
    this.#explorer?.clamp(this.#floor());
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
    this.#landscape.close();
    window.clearTimeout(this.#timer);
    window.cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    document.removeEventListener("visibilitychange", this.#onVisibility);
    window.removeEventListener("resize", this.#onResize);
    this.#follow(false);
    const remaining = document.querySelector("cosmos-sky");
    if (remaining instanceof CosmosSky) {
      remaining.refresh();
      return;
    }
    rootSheet().replaceSync("");
    ["data-cosmos-mode", ...MARKS].forEach((name) => document.documentElement.removeAttribute(name));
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
      this.#panel = new Panel({
        set: (values) => (this.settings = values), flip: (name) => (this.settings = {[name]: this[name] === "on" ? "off" : "on"}),
        orientation: () => this.#toggleOrientation(), locate: () => this.#locate(), forget: () => this.#forget(), explore: () => this.explore(),
        focus: () => this.mode, opened: () => emit("open", this.settings), closed: () => emit("close", this.settings),
      });
      this.#root.append(this.#panel.node);
    }
    this.#syncPanel();
    this.#panel.show();
  }

  close() {
    this.#panel?.hide();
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
      horizon: () => this.#floor(), steer: () => this.#paintSoon(), leave: () => this.leave(),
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
    if (!this.isConnected) {
      return;
    }
    const mode = this.#drawMode();
    this.dataset.mode = mode;
    document.documentElement.setAttribute("data-cosmos-mode", mode);
    if (mode === "off") {
      this.#switchOff();
      return;
    }
    const ms = this.#now();
    const where = this.#placeNow();
    const look = tones(ms, where.latitude, where.longitude, this.#colors());
    this.#applyLook(look);
    const covered = mode === "full" && !this.#explorer && !surfacesCleared();
    this.toggleAttribute("data-covered", covered);
    this.#noteText = note(look, where, covered);
    this.#syncPanel();
    if (mode === "full" && !covered && document.visibilityState !== "hidden") {
      this.#draw(ms, where, look);
    }
    this.#announceStage(look.stage);
    this.#scheduleNext();
  }

  #switchOff() {
    rootSheet().replaceSync("");
    MARKS.forEach((name) => document.documentElement.removeAttribute(name));
    this.#noteText = "Cosmos is off.";
    this.#syncPanel();
  }

  #applyLook(look) {
    const root = document.documentElement;
    rootSheet().replaceSync(`:root { --cosmos-sky-top: ${css(look.top)}; --cosmos-sky-bottom: ${css(look.bottom)}; --cosmos-text: ${css(look.text)}; --cosmos-scheme: ${look.scheme}; --cosmos-stage: ${look.stage}; --cosmos-sun-altitude: ${look.altitude.toFixed(2)}; }`);
    root.setAttribute("data-cosmos-stage", look.stage);
    root.setAttribute("data-cosmos-scheme", look.scheme);
    root.setAttribute("data-cosmos-legible", look.legible);
    this.dataset.scheme = look.scheme;
  }

  #announceStage(stage) {
    if (stage !== this.#lastStage) {
      this.#lastStage = stage;
      emit("change", this.settings);
    }
  }

  #scheduleNext() {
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
    return Boolean(this.#panel?.open);
  }

  #pref(name, fallback) {
    const attribute = this.getAttribute(name);
    return readPrefs(document.cookie)[name] || (PREFS[name].includes(attribute) ? attribute : fallback);
  }

  #loadNames() {
    if (!this.#namesLoad) {
      this.#namesLoad = import("./upstream/names.js").then((module) => {
        this.#names = module.NAMES;
        this.#paintSoon();
        return module.NAMES;
      }, (error) => {
        this.#namesLoad = null;
        console.warn("cosmos: star names failed to load", error);
        return null;
      });
    }
    return this.#namesLoad;
  }

  async #pick(x, y, kind) {
    const names = await this.#loadNames();
    if (!names || !this.#explorer) {
      return;
    }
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

  #syncPanel() {
    if (!this.#panel) {
      return;
    }
    const pressed = Object.fromEntries([
      ...MODES.map((name) => [name, name === this.mode]),
      ...LABELS.map((name) => [name, name === this.labels]),
      ...["horizon", "wiki", ...LANDSCAPE].map((name) => [name, this[name] === "on"]),
      ["orientation", this.#following],
    ]);
    const hint = `${keysLabel(this.hotkey)} opens and closes this panel, ${keysLabel(this.exploreHotkey)} explores the sky.${this.wiki === "on" ? ` ${WIKI_NOTE}` : ""}`;
    this.#panel.sync({pressed, hidden: {orientation: !this.#canFollow(), forget: !this.#gps}, landscape: this.hasAttribute("tiles"), note: this.#noteText, hint});
    this.#renderCredits();
  }

  #layers() {
    return this.hasAttribute("tiles") && this.horizon === "on" ? LANDSCAPE.filter((name) => this[name] === "on") : [];
  }

  #floor() {
    return this.horizon === "off" || this.#layers().includes("map") ? "off" : "on";
  }

  #renderCredits() {
    for (const node of [this.#credits, this.#panel?.source]) {
      if (node) {
        node.textContent = "";
        node.append(...this.#creditLines.flatMap(([text, href], index) => [...(index ? [" · "] : []), element("a", {href, target: "_blank", rel: "noopener noreferrer"}, text)]));
        node.hidden = !this.#creditLines.length;
      }
    }
  }

  #credit(region) {
    const lines = [...(region ? region.credits : []), ...(this.#names ? NAMES_CREDITS : [])];
    if (lines.length && !this.#credits) {
      this.#credits = this.#root.appendChild(element("p", {class: "credits"}));
    }
    if (lines.join() !== this.#creditLines.join()) {
      this.#creditLines = lines;
      this.#renderCredits();
    }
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
    if (!this.#frame && this.isConnected && this.#drawMode() === "full") {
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
    const region = this.#landscape.at(this.getAttribute("tiles"), where, this.#layers());
    this.#points = paintSky(paint, {ms, where, look, view, turned, bare: this.horizon === "off", width, height, land: region ? region : FLAT});
    this.#credit(region);
    if (this.labels === "always") {
      this.#loadNames();
    }
    if (this.#names) {
      paintLabels(paint, this.#points, this.#names, {always: this.labels === "always", picked: this.labels === "never" ? null : this.#card?.index});
    }
    this.#card?.follow(this.#points);
  }
}
