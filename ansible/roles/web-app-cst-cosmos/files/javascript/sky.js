// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {describe, publicPlace, skyPlace, tones, zonePlace} from "./astro/astro.js";
import {Base, SKY_CSS, SLOTS, Slots, clearDocument, element, emit, fadePage, focused, icon, paintDocument, refocus, registerProps, sheet, skyChanged, surfacesCleared} from "./dom.js";
import {MINUTE, finite, keysLabel} from "./astro/math.js";
import {EXPLORE_HOTKEY, HOTKEY, LABELS, LANDSCAPE, MODES, PREFS, keepPlace, layerPrefs, layerPressed, mergePrefs, placeForgotten, prefsCookie, readPrefs, storedPlace, togglePaths} from "./prefs.js";
import {FLAT, Landscape, VIEW_ATTRIBUTES, outlook, paintSky, skyView} from "./view.js";
import {Explorer} from "./explore/explore.js";
import {Phone} from "./explore/phone.js";
import {Panel, SAID} from "./panel/panel.js";
import {showMapLine} from "./panel/credits.js";
import {Names, StarCard, language, nearest, paintLabels, reach} from "./explore/card.js";
import {Overlay, paintFigureNames, paintSymbols, planetFacts} from "./layers.js";

export class CosmosSky extends Base {
  static observedAttributes = ["latitude", "longitude", "time", "mode", "hotkey", "explore-hotkey", "horizon", "labels", "wiki", "tiles", "precision", ...LANDSCAPE, "cookie-domain", "sky-top", "sky-bottom", ...VIEW_ATTRIBUTES];
  fallback = null;
  #landscape = new Landscape(() => this.#paintSoon(), () => this.#syncPanel());
  #explorer = null;
  #names = new Names(() => this.#paintSoon(), () => this.#syncPanel());
  #points = [];
  #planetPoints = [];
  #overlay = new Overlay(() => this.#paintSoon(), () => this.#syncPanel());
  #card = null;
  #returnFocus = null;
  #leaveButton = null;
  #root;
  #slots;
  #panel = null;
  #timer = 0;
  #frame = 0;
  #paints = 0;
  #gps = null;
  #phone = new Phone(() => this.#paintSoon());
  #lastView = "";
  #lastStage = "";
  #lastCell = null;
  #placePending = false;
  #noteText = "";
  #trouble = "";

  constructor() {
    super();
    this.#root = this.attachShadow({mode: "open"});
    this.#root.adoptedStyleSheets = [sheet(SKY_CSS)];
    this.#slots = new Slots(this.#root, () => this.refresh());
  }

  get slots() {
    return [...SLOTS];
  }

  get view() {
    return outlook(this.#look(this.#placeNow()), window.innerWidth, window.innerHeight);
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
    return {mode: this.mode, orientation: this.#phone.on ? "on" : "off", horizon: this.horizon, labels: this.labels, wiki: this.wiki, skyline: this.skyline, map: this.map, ...layerPrefs(document.cookie), place: this.#placeNow().source, ...this.#published(), open: this.#isOpen(), explore: this.exploring};
  }

  set settings(value) {
    const next = mergePrefs(readPrefs(document.cookie), value);
    document.cookie = prefsCookie(next, this.getAttribute("cookie-domain"), location.protocol === "https:");
    this.#explorer?.clamp(this.#floor());
    const synced = this.#syncOrientation();
    this.refresh();
    synced.then(() => (this.#syncPanel(), emit("change", this.settings)));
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
    this.#root.querySelector("dialog.roll")?.close();
    this.#landscape.close();
    this.#trouble = "";
    window.clearTimeout(this.#timer);
    window.cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    document.removeEventListener("visibilitychange", this.#onVisibility);
    window.removeEventListener("resize", this.#onResize);
    this.#phone.follow(false);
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
        orientation: () => this.#toggleOrientation(), locate: () => this.#locate((word) => this.#tell(word)), forget: () => this.#forget(), explore: () => this.explore(),
        paths: (names) => (this.settings = {paths: togglePaths(this.#layered.paths, names)}), span: () => (this.settings = {span: this.#layered.span === "long" ? "day" : "long"}),
        focus: () => this.mode, opened: () => emit("open", this.settings), closed: () => (this.#trouble = "", emit("close", this.settings)),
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
    this.#explorer = new Explorer(this, this.#look(this.#placeNow()), {
      horizon: () => this.#floor(), steer: () => this.#paintSoon(), leave: () => this.leave(),
      busy: () => this.#isOpen() || Boolean(this.#card?.close()), tap: (x, y, kind) => this.#pick(x, y, kind),
    });
    this.#names.load();
    this.#returnFocus = focused();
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
    refocus(this.#returnFocus);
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
    const wanted = this.#arrange();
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
      this.#draw(ms, where, look, wanted);
    }
    this.#announceStage(look.stage);
    this.#scheduleNext();
  }

  #arrange() {
    this.#slots.show("ground", this.#guest() && this.horizon === "on");
    const wanted = this.#layers();
    showMapLine(this.#root, wanted.includes("map"));
    if (!wanted.length) {
      this.#landscape.close();
    }
    return wanted;
  }

  #announceStage(stage) {
    if (stage !== this.#lastStage) {
      this.#lastStage = stage;
      emit("change", this.settings);
    }
  }

  #announceView(view) {
    const next = JSON.stringify(view);
    if (next !== this.#lastView) {
      this.#lastView = next;
      this.style.setProperty("--cosmos-horizon", `${(view.horizon * 100).toFixed(2)}%`);
      emit("view", view);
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
    if (!this.#explorer) {
      return;
    }
    const point = nearest([...this.#points, ...this.#planetPoints], x, y, reach(kind));
    if (!point) {
      return this.#card?.close();
    }
    this.#card = this.#card ? this.#card : new StarCard(this.#root, () => {
      this.#paintSoon();
      if (this.exploring) {
        this.focus({preventScroll: true});
      }
    });
    const lang = language(document.documentElement.lang);
    if (point.planet) {
      const facts = {...planetFacts(point.planet, this.#now(), this.#placeNow()), path: this.#layered.paths.includes(point.planet), lang};
      this.#card.openPlanet(point, facts, () => {
        this.settings = {paths: togglePaths(this.#layered.paths, [point.planet])};
        return this.#layered.paths.includes(point.planet);
      });
    } else if (names) {
      this.#card.open(point, names, {lang, wiki: this.wiki === "on"});
    } else {
      this.#card.openFailed(point, SAID.names);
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
      ["orientation", this.#phone.on],
      ...Object.entries(layerPressed(this.#layered)),
    ]);
    const hint = `${keysLabel(this.hotkey)} opens and closes this panel, ${keysLabel(this.exploreHotkey)} explores the sky.`;
    const said = {
      place: [this.#trouble], landscape: this.#layers().filter((name) => this.#drawMode() === "full" && this.#landscape.failed.includes(name)),
      names: [this.wiki === "on" && "wiki", this.#names.failed && "names"], sky: [this.#overlay.failed && this.#layered.constellations === "on" && "figures"],
    };
    this.#panel.sync({pressed, hidden: {orientation: !(this.#phone.able && this.mode === "full"), forget: !this.#gps}, landscape: this.hasAttribute("tiles") && !this.#guest(), layers: this.mode === "full", note: this.#noteText, hint, said});
  }

  #tell(word) {
    this.#trouble = word;
    this.#syncPanel();
  }

  #look(where) {
    const steer = Object.fromEntries(VIEW_ATTRIBUTES.map((name) => [name, this.getAttribute(name)]));
    return this.#explorer ? this.#explorer.view : skyView(steer, where.latitude, this.#phone.view);
  }

  #guest() {
    return this.#slots.filled("ground") && !this.#explorer;
  }

  #layers() {
    return this.hasAttribute("tiles") && this.horizon === "on" && !this.#guest() ? LANDSCAPE.filter((name) => this[name] === "on") : [];
  }

  #floor() {
    return this.horizon === "off" || this.#layers().includes("map") ? "off" : "on";
  }

  #syncOrientation() {
    return this.#phone.sync(readPrefs(document.cookie).orientation, this.mode === "full", () => this.isConnected);
  }

  async #toggleOrientation() {
    this.#tell("");
    if (!(await this.#phone.permitted())) {
      return this.#tell("motion");
    }
    this.settings = {orientation: this.#phone.on ? "off" : "on"};
  }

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
    const wanted = this.#arrange();
    const where = this.#placeNow();
    const ms = this.#now();
    this.#draw(ms, where, tones(ms, where.latitude, where.longitude, this.#colors()), wanted);
  }

  async #askPermissionlessGps() {
    if (this.#gps || placeForgotten() || !navigator.permissions || !navigator.geolocation) {
      return;
    }
    const state = await navigator.permissions.query({name: "geolocation"}).then((status) => status.state, () => "unknown");
    if (state === "granted") {
      this.#locate(() => null);
    }
  }

  #locate(tell) {
    tell(navigator.geolocation ? "asking" : "lost");
    navigator.geolocation?.getCurrentPosition((position) => {
      this.#gps = {latitude: Math.round(position.coords.latitude * 100) / 100, longitude: Math.round(position.coords.longitude * 100) / 100};
      keepPlace(this.#gps);
      tell(this.#placeNow().source === "gps" ? "" : "pinned");
      this.refresh();
      emit("change", this.settings);
    }, (error) => tell(error.code !== 1 ? "lost" : isSecureContext ? "blocked" : "insecure"), {maximumAge: 3600000, timeout: 15000});
  }

  #forget() {
    [this.#gps, this.#trouble] = [null, ""];
    keepPlace(null);
    this.refresh();
    emit("change", this.settings);
  }

  #draw(ms, where, look, wanted) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const {paint, front} = this.#slots.paints(width, height);
    if (!paint) {
      return;
    }
    this.#paints += 1;
    const turned = Boolean(this.#explorer || finite(this.getAttribute("azimuth")) || this.#phone.view);
    const view = this.#look(where);
    const region = this.#landscape.at(this.getAttribute("tiles"), where, wanted);
    const bare = this.horizon === "off";
    const layers = this.#overlay.layers(this.#layered, typeof this.#card?.index === "number" ? this.#card.index : null, ms, where, bare);
    const drawn = paintSky(paint, {ms, where, look, view, turned, bare, guest: this.#guest(), width, height, land: region ? region : FLAT, layers, front});
    ({stars: this.#points, planets: this.#planetPoints} = drawn);
    if (this.labels === "always") {
      this.#names.load();
    }
    const taken = this.#names.list ? paintLabels(front, this.#points, this.#names.list, {always: this.labels === "always", picked: this.labels === "never" ? null : this.#card?.index, back: drawn.back}) : [];
    const boxes = this.labels === "always" && this.#planetPoints.length ? paintSymbols(front, this.#planetPoints, taken) : taken;
    if (drawn.figures.length) {
      paintFigureNames(front, drawn.figures, boxes);
    }
    this.#card?.follow([...this.#points, ...this.#planetPoints]);
    this.#announceView(outlook(view, width, height));
  }
}
