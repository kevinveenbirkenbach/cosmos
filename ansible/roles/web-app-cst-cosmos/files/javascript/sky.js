// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {describe, publicPlace, skyPlace, tones, zoneNow, zonePlace} from "./astro/astro.js";
import {Base, Later, SKY_CSS, SLOTS, Slots, clearDocument, emit, fadePage, focused, lateFrom, paintDocument, refocus, registerProps, sheet, skyChanged, surfacesCleared} from "./dom.js";
import {MINUTE, finite, keysLabel} from "./astro/math.js";
import {EXPLORE_HOTKEY, Gps, HOTKEY, LANDSCAPE, MODES, Notice, PREFS, RELIEF, TOLD, cookieNow, focusAnew, holdCookie, keepPrefs, layerPrefs, leaveButton, mergePrefs, prefsCookie, pressedKeys, readPrefs, togglePaths} from "./prefs.js";
import {FLAT, Landscape, VIEW_ATTRIBUTES, Waiting, outlook, paintSky, skyView} from "./view.js";
import {Phone} from "./explore/phone.js";
import {showMapLine} from "./panel/credits.js";
import {Overlay, paintFigureNames, paintSymbols, planetFacts} from "./layers.js";

const late = lateFrom(import.meta.url);

export class CosmosSky extends Base {
  static observedAttributes = ["latitude", "longitude", "time", "mode", "hotkey", "explore-hotkey", "horizon", "labels", "wiki", "tiles", "precision", ...LANDSCAPE, "relief", "cookie-domain", "sky-top", "sky-bottom", ...VIEW_ATTRIBUTES];
  fallback = null;
  #landscape = new Landscape(() => this.#paintSoon(), () => this.#syncPanel());
  #explorer = null;
  #board = new Later("the settings", () => late("./panel/panel.js").then(({Panel}) => this.#build(Panel)));
  #tools = new Later("the explore mode and the star names", () => Promise.all([late("./panel/panel.js"), late("./explore/explore.js"), late("./explore/card.js")]).then((modules) => Object.assign({}, ...modules)));
  #names = new Later("the star names", () => late("./upstream/names.js").then(({NAMES}) => NAMES), () => this.#paintSoon(), () => this.#syncPanel());
  #points = [];
  #planetPoints = [];
  #overlay = new Overlay(() => this.#paintSoon(), () => this.#syncPanel());
  #card = null;
  #returnFocus = null;
  #leaveButton = null;
  #root = this.attachShadow({mode: "open"});
  #notice = new Notice(this.#root);
  #slots;
  #timer = 0;
  #frame = 0;
  #paints = 0;
  #gps = new Gps((tell) => (tell(this.#placeNow().source === "gps" ? "" : "pinned"), this.#moved()), () => (this.#trouble = "", this.#moved()));
  #zone = zoneNow();
  #phone = new Phone(() => this.#paintSoon());
  #lastView = "";
  #lastStage = "";
  #lastCell = null;
  #placePending = false;
  #noteText = "";
  #trouble = "";

  constructor() {
    super();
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
    return this.#points.map((point) => ({...point, name: this.#names.module ? this.#names.module[point.index][0] : null}));
  }

  get bodies() {
    return this.#planetPoints.map((point) => ({...point}));
  }

  get framed() {
    return window.top !== window;
  }

  get mode() {
    const wanted = readPrefs(cookieNow()).mode || (MODES.includes(this.getAttribute("mode")) ? this.getAttribute("mode") : "full");
    return this.framed && wanted === "full" ? "colors" : wanted;
  }

  get settings() {
    this.#zone = zoneNow();
    return {mode: this.mode, orientation: this.#phone.on ? "on" : "off", horizon: this.horizon, labels: this.labels, wiki: this.wiki, skyline: this.skyline, map: this.map, relief: this.#pref("relief", RELIEF), ...layerPrefs(cookieNow()), place: this.#placeNow().source, ...this.#published(), open: this.#isOpen(), explore: this.exploring};
  }

  set settings(value) {
    const next = mergePrefs(readPrefs(cookieNow()), value);
    keepPrefs(prefsCookie(next, this.getAttribute("cookie-domain"), location.protocol === "https:"));
    (value?.labels || value?.constellations) && [this.#tools, this.#names, this.#overlay].forEach((file) => file.forget());
    this.#explorer?.clamp(this.#floor());
    const synced = this.#syncOrientation();
    this.refresh();
    synced.then(() => (this.#syncPanel(), emit("change", this.settings)));
  }

  connectedCallback() {
    registerProps();
    this.#gps.follow(true);
    document.addEventListener("visibilitychange", this.#onVisibility);
    window.addEventListener("resize", this.#onResize);
    this.#syncOrientation();
    const before = this.#lastCell;
    this.refresh();
    if (this.#placePending && before !== null && this.#lastCell !== before) {
      emit("change", this.settings);
    }
    this.#placePending = false;
    this.#gps.locateIfGranted();
    skyChanged();
  }

  disconnectedCallback() {
    this.leave();
    this.#notice.hide();
    this.#root.querySelector("dialog.roll")?.close();
    this.#landscape.close();
    this.#trouble = "";
    window.clearTimeout(this.#timer);
    window.cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    document.removeEventListener("visibilitychange", this.#onVisibility);
    window.removeEventListener("resize", this.#onResize);
    this.#phone.follow(false);
    this.#gps.follow(false);
    skyChanged();
    const remaining = document.querySelector("cosmos-sky");
    if (remaining instanceof CosmosSky) {
      return remaining.refresh();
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
      return this.#paintSoon();
    }
    const before = this.#lastCell;
    this.refresh();
    if (name.endsWith("hotkey")) {
      skyChanged();
    }
    if (name !== "precision" && this.#lastCell !== before) {
      emit("change", this.settings);
    }
  }

  async open() {
    if (this.#board.module || await this.#notice.until(this.#board, TOLD.settings)) {
      this.#syncPanel();
      this.#board.module.show();
    }
  }

  #build(Panel) {
    const panel = new Panel({
      set: (values) => (this.settings = values), flip: (name) => (this.settings = {[name]: this.settings[name] === "on" ? "off" : "on"}),
      orientation: () => this.#toggleOrientation(), locate: () => this.#gps.locate((word) => this.#tell(word)), forget: () => this.#gps.forget(), explore: () => this.explore(),
      paths: (names) => (this.settings = {paths: togglePaths(this.#layered.paths, names)}), span: () => (this.settings = {span: this.#layered.span === "long" ? "day" : "long"}),
      focus: () => this.mode, opened: () => emit("open", this.settings), closed: () => (this.#trouble = "", emit("close", this.settings)),
    });
    panel.sync(this.#told());
    this.#root.append(panel.node);
    return panel;
  }

  close() {
    this.#notice.hide();
    this.#board.module?.hide();
  }

  async toggle() {
    return this.#isOpen() ? this.close() : this.open();
  }

  async explore() {
    if (this.#explorer) {
      return;
    }
    this.close();
    this.#trouble = this.#trouble === "explore" ? "" : this.#trouble;
    const waiting = new Waiting(this.#look(this.#placeNow()), {
      horizon: () => holdCookie(() => this.#floor()), steer: () => this.#paintSoon(), leave: () => this.leave(),
      busy: () => this.#isOpen() || Boolean(this.#card?.close()), tap: (x, y, kind) => this.#pick(x, y, kind), wait: () => this.#isOpen() || this.#notice.say(TOLD.explore.loading),
    });
    this.#explorer = waiting;
    this.#returnFocus = focused();
    this.#leaveButton = this.#leaveButton ? this.#leaveButton : this.#root.appendChild(leaveButton(() => this.leave()));
    this.setAttribute("data-explore", "");
    this.tabIndex = 0;
    fadePage(true);
    this.refresh();
    this.focus({preventScroll: true});
    emit("change", this.settings);
    if (this.#explorer === waiting && !this.#tools.module) {
      await this.#notice.until(this.#tools, {loading: TOLD.explore.loading});
    }
    this.#handOver(waiting);
  }

  #handOver(waiting) {
    if (this.#explorer !== waiting) {
      return;
    }
    const explorer = this.#tools.module && waiting.grow(this, this.#tools.module.Explorer);
    if (!explorer) {
      const open = this.#isOpen();
      this.#returnFocus = this.#board.module?.open ? this.#board.module.handBack(this.#returnFocus) : this.#returnFocus;
      this.leave();
      return open ? this.#tell("explore") : this.#notice.say(TOLD.explore.failed);
    }
    this.#explorer = explorer;
    focusAnew(this);
    this.#loadNames();
  }

  leave() {
    if (!this.#explorer) {
      return;
    }
    this.#explorer.stop();
    this.#explorer = null;
    this.#notice.text === TOLD.explore.loading && this.#notice.hide();
    this.#card?.close();
    ["data-explore", "tabindex"].forEach((name) => this.removeAttribute(name));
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
    this.#zone = zoneNow();
    const where = this.#placeNow();
    this.#lastCell = JSON.stringify(this.#published());
    const mode = this.#drawMode();
    this.dataset.mode = mode;
    document.documentElement.setAttribute("data-cosmos-mode", mode);
    const wanted = this.#arrange();
    if (mode === "off") {
      clearDocument();
      this.#noteText = "Cosmos is off.";
      return this.#syncPanel();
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
      this.#announceView(this.#draw(ms, where, look, wanted));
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
    if (view && next !== this.#lastView) {
      this.#lastView = next;
      this.style.setProperty("--cosmos-horizon", `${(view.horizon * 100).toFixed(2)}%`);
      emit("view", view);
    }
  }

  #scheduleNext() {
    if (document.visibilityState !== "hidden") {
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
    return skyPlace(this.getAttribute("latitude"), this.getAttribute("longitude"), withoutGps ? null : this.#gps.place, zonePlace(this.#zone, this.fallback));
  }

  #published() {
    return publicPlace(this.#placeNow(), this.getAttribute("precision"), this.#placeNow(true));
  }

  #isOpen() {
    return Boolean(this.#board.module?.open) || this.#notice.text === TOLD.settings.loading;
  }

  #pref(name, fallback) {
    const attribute = this.getAttribute(name);
    return readPrefs(cookieNow())[name] || (PREFS[name].includes(attribute) ? attribute : fallback);
  }

  async #loadNames() {
    const tools = await this.#tools.get();
    tools || this.#syncPanel();
    return tools && this.#names.get();
  }

  async #pick(x, y, kind) {
    const names = await this.#loadNames();
    if (!this.#explorer) {
      return;
    }
    const {SAID, StarCard, language, nearest, reach} = this.#tools.module;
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
    return layerPrefs(cookieNow());
  }

  #syncPanel() {
    this.#board.module?.sync(this.#told());
  }

  #told() {
    const hint = `${keysLabel(this.hotkey)} opens and closes this panel, ${keysLabel(this.exploreHotkey)} explores the sky.`;
    const said = {
      place: [this.#trouble], landscape: this.#layers().filter((name) => this.#drawMode() === "full" && this.#landscape.failed.includes(name)),
      names: [this.wiki === "on" && "wiki", (this.#names.failed || (this.#tools.failed && this.labels === "always")) && "names"], sky: [this.#overlay.failed && this.#layered.constellations === "on" && "figures"],
    };
    return {pressed: pressedKeys(this.settings), hidden: {orientation: !(this.#phone.able && this.mode === "full"), forget: !this.#gps.place}, landscape: this.hasAttribute("tiles") && !this.#guest(), layers: this.mode === "full", note: this.#noteText, hint, said};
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
    return this.#phone.sync(readPrefs(cookieNow()).orientation, this.mode === "full", () => this.isConnected);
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
        this.#announceView(holdCookie(() => this.#repaint()));
      });
    }
  }

  #repaint() {
    if (this.hasAttribute("data-covered")) {
      return null;
    }
    const wanted = this.#arrange();
    const [where, ms] = [this.#placeNow(), this.#now()];
    return this.#draw(ms, where, tones(ms, where.latitude, where.longitude, this.#colors()), wanted);
  }

  #moved() {
    this.refresh();
    emit("change", this.settings);
  }

  #draw(ms, where, look, wanted) {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const {paint, front} = this.#slots.paints(width, height);
    if (!paint) {
      return null;
    }
    this.#paints += 1;
    const turned = Boolean(this.#explorer || finite(this.getAttribute("azimuth")) || this.#phone.view);
    const view = this.#look(where);
    const region = this.#landscape.at(this.getAttribute("tiles"), where, wanted, Number(this.#pref("relief", RELIEF)));
    const bare = this.horizon === "off";
    const layers = this.#overlay.layers(this.#layered, typeof this.#card?.index === "number" ? this.#card.index : null, ms, where, bare);
    const drawn = paintSky(paint, {ms, where, look, view, turned, bare, guest: this.#guest(), width, height, land: region ? region : FLAT, layers, front});
    ({stars: this.#points, planets: this.#planetPoints} = drawn);
    this.labels === "always" && this.#tools.rested && this.#names.rested && this.#loadNames();
    const taken = this.#names.module ? this.#tools.module.paintLabels(front, this.#points, this.#names.module, {always: this.labels === "always", picked: this.labels === "never" ? null : this.#card?.index, back: drawn.back}) : [];
    const boxes = this.labels === "always" && this.#planetPoints.length ? paintSymbols(front, this.#planetPoints, taken) : taken;
    if (drawn.figures.length) {
      paintFigureNames(front, drawn.figures, boxes);
    }
    this.#card?.follow([...this.#points, ...this.#planetPoints]);
    return outlook(view, width, height);
  }
}
