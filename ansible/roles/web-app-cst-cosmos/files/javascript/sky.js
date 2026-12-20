// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {describe, publicPlace, skyPlace, tones, zonePlace} from "./astro/astro.js";
import {Base, SKY_CSS, clearDocument, element, emit, fadePage, icon, paintDocument, registerProps, sensorsGranted, sheet, skyChanged, surfacesCleared} from "./dom.js";
import {MINUTE, finite, keysLabel, signed, wrap} from "./astro/math.js";
import {EXPLORE_HOTKEY, HOTKEY, LABELS, LANDSCAPE, MODES, PREFS, keepPlace, layerPrefs, layerPressed, mergePrefs, placeForgotten, prefsCookie, readPrefs, storedPlace, togglePaths} from "./prefs.js";
import {FLAT, Landscape, VIEW_ATTRIBUTES, paintSky, pose, skyView} from "./view.js";
import {Explorer} from "./explore/explore.js";
import {Panel} from "./panel.js";
import {Credits, NAMES_CREDITS, Names, StarCard, language, nearest, paintLabels, reach} from "./explore/card.js";
import {Overlay, paintFigureNames, paintSymbols, planetFacts} from "./layers.js";

export const WIKI_NOTE = "Wikipedia is on: a star card sends your IP address to Wikimedia in the USA.";

export class CosmosSky extends Base {
  static observedAttributes = ["latitude", "longitude", "time", "mode", "hotkey", "explore-hotkey", "horizon", "labels", "wiki", "tiles", "precision", ...LANDSCAPE, "cookie-domain", "sky-top", "sky-bottom", ...VIEW_ATTRIBUTES];
  fallback = null;
  #landscape = new Landscape(() => this.#paintSoon());
  #credits;
  #explorer = null;
  #names = new Names(() => this.#paintSoon());
  #points = [];
  #planetPoints = [];
  #overlay = new Overlay(() => this.#paintSoon());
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
  #lastCell = null;
  #placePending = false;
  #noteText = "";

  constructor() {
    super();
    this.#root = this.attachShadow({mode: "open"});
    this.#root.adoptedStyleSheets = [sheet(SKY_CSS)];
    this.#credits = new Credits(this.#root, () => this.#panel?.source);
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
    return this.#points.map((point) => ({...point, name: this.#names.list ? this.#names.list[point.index][0] : null}));
  }

  get bodies() {
    return this.#planetPoints.map((point) => ({...point}));
  }

  get framed() {
    return window.top !== window;
  }

  get mode() {
    const wanted = readPrefs(document.cookie).mode || (MODES.includes(this.getAttribute("mode")) ? this.getAttribute("mode") : "full");
    return this.framed && wanted === "full" ? "colors" : wanted;
  }

  get settings() {
    return {mode: this.mode, orientation: this.#following ? "on" : "off", horizon: this.horizon, labels: this.labels, wiki: this.wiki, skyline: this.skyline, map: this.map, ...layerPrefs(document.cookie), place: this.#placeNow().source, ...this.#published(), open: this.#isOpen(), explore: this.exploring};
  }

  set settings(value) {
    const next = mergePrefs(readPrefs(document.cookie), value);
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
    const before = this.#lastCell;
    this.refresh();
    if (this.#placePending && before !== null && this.#lastCell !== before) {
      emit("change", this.settings);
    }
    this.#placePending = false;
    this.#askPermissionlessGps();
    skyChanged();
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
    skyChanged();
    const remaining = document.querySelector("cosmos-sky");
    if (remaining instanceof CosmosSky) {
      remaining.refresh();
      return;
    }
    clearDocument();
    document.documentElement.removeAttribute("data-cosmos-mode");
  }

  attributeChangedCallback(name) {
    if (!this.isConnected) {
      this.#placePending ||= this.#lastCell !== null && name !== "precision" && !VIEW_ATTRIBUTES.includes(name);
      return;
    }
    if (this.#lastCell === null) {
      return;
    }
    if (VIEW_ATTRIBUTES.includes(name)) {
      this.#paintSoon();
      return;
    }
    const before = this.#lastCell;
    this.refresh();
    if (name !== "precision" && this.#lastCell !== before) {
      emit("change", this.settings);
    }
  }

  open() {
    if (!this.#panel) {
      this.#panel = new Panel({
        set: (values) => (this.settings = values), flip: (name) => (this.settings = {[name]: this.settings[name] === "on" ? "off" : "on"}),
        orientation: () => this.#toggleOrientation(), locate: () => this.#locate(), forget: () => this.#forget(), explore: () => this.explore(),
        paths: (names) => (this.settings = {paths: togglePaths(this.#layered.paths, names)}), span: () => (this.settings = {span: this.#layered.span === "long" ? "day" : "long"}),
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
    this.#names.load();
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
    const where = this.#placeNow();
    this.#lastCell = JSON.stringify(this.#published());
    const mode = this.#drawMode();
    this.dataset.mode = mode;
    document.documentElement.setAttribute("data-cosmos-mode", mode);
    if (mode === "off") {
      clearDocument();
      this.#noteText = "Cosmos is off.";
      this.#syncPanel();
      return;
    }
    const ms = this.#now();
    const look = tones(ms, where.latitude, where.longitude, this.#colors());
    paintDocument(look);
    this.dataset.scheme = look.scheme;
    const covered = mode === "full" && !this.#explorer && !surfacesCleared();
    this.toggleAttribute("data-covered", covered);
    this.#noteText = describe(look, where, covered);
    this.#syncPanel();
    if (mode === "full" && !covered && document.visibilityState !== "hidden") {
      this.#draw(ms, where, look);
    }
    this.#announceStage(look.stage);
    this.#scheduleNext();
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

  #placeNow(withoutGps) {
    return skyPlace(this.getAttribute("latitude"), this.getAttribute("longitude"), withoutGps ? null : this.#gps, zonePlace(Intl.DateTimeFormat().resolvedOptions().timeZone, this.fallback));
  }

  #published() {
    return publicPlace(this.#placeNow(), this.getAttribute("precision"), this.#placeNow(true));
  }

  #isOpen() {
    return Boolean(this.#panel?.open);
  }

  #pref(name, fallback) {
    const attribute = this.getAttribute(name);
    return readPrefs(document.cookie)[name] || (PREFS[name].includes(attribute) ? attribute : fallback);
  }

  async #pick(x, y, kind) {
    const names = await this.#names.load();
    if (!names || !this.#explorer) {
      return;
    }
    const point = nearest([...this.#points, ...this.#planetPoints], x, y, reach(kind));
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
    const lang = language(document.documentElement.lang);
    if (point.planet) {
      const facts = {...planetFacts(point.planet, this.#now(), this.#placeNow()), path: this.#layered.paths.includes(point.planet), lang};
      this.#card.openPlanet(point, facts, () => {
        this.settings = {paths: togglePaths(this.#layered.paths, [point.planet])};
        return this.#layered.paths.includes(point.planet);
      });
    } else {
      this.#card.open(point, names, {lang, wiki: this.wiki === "on"});
    }
    this.#paintSoon();
  }

  get #layered() {
    return layerPrefs(document.cookie);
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
      ...Object.entries(layerPressed(this.#layered)),
    ]);
    const hint = `${keysLabel(this.hotkey)} opens and closes this panel, ${keysLabel(this.exploreHotkey)} explores the sky.${this.wiki === "on" ? ` ${WIKI_NOTE}` : ""}`;
    this.#panel.sync({pressed, hidden: {orientation: !this.#canFollow(), forget: !this.#gps}, landscape: this.hasAttribute("tiles"), layers: this.mode === "full", note: this.#noteText, hint});
    this.#credits.render();
  }

  #layers() {
    return this.hasAttribute("tiles") && this.horizon === "on" ? LANDSCAPE.filter((name) => this[name] === "on") : [];
  }

  #floor() {
    return this.horizon === "off" || this.#layers().includes("map") ? "off" : "on";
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
    if (this.#gps || placeForgotten() || !navigator.permissions || !navigator.geolocation) {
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
    const bare = this.horizon === "off";
    const layers = this.#overlay.layers(this.#layered, typeof this.#card?.index === "number" ? this.#card.index : null, ms, where, bare);
    const drawn = paintSky(paint, {ms, where, look, view, turned, bare, width, height, land: region ? region : FLAT, layers});
    ({stars: this.#points, planets: this.#planetPoints} = drawn);
    this.#credits.update([...(region ? region.credits : []), ...(this.#names.list ? NAMES_CREDITS : []), ...(layers && layers.figures ? layers.figures.credits : [])]);
    if (this.labels === "always") {
      this.#names.load();
    }
    const taken = this.#names.list ? paintLabels(paint, this.#points, this.#names.list, {always: this.labels === "always", picked: this.labels === "never" ? null : this.#card?.index}) : [];
    const boxes = this.labels === "always" && this.#planetPoints.length ? paintSymbols(paint, this.#planetPoints, taken) : taken;
    if (drawn.figures.length) {
      paintFigureNames(paint, drawn.figures, boxes);
    }
    this.#card?.follow([...this.#points, ...this.#planetPoints]);
  }
}
