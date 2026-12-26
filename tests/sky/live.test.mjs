import {test} from "node:test";
import assert from "node:assert/strict";
import {speakers} from "../fixtures/sound.mjs";
import {moving, skyOn, touch, until} from "../fixtures/stage.mjs";

const NIGHT = {latitude: "52.5", longitude: "13.4", time: "2026-12-21T21:00:00Z", mode: "full"};
const KEYS = {altKey: true, shiftKey: true};
const write = (sky, values) => {
  Object.entries(values).forEach(([name, value]) => sky.setAttribute(name, value));
  sky.refresh();
};
const field = ({create, body}, tag) => {
  const node = Object.assign(create(tag), {isConnected: true, tagName: tag.toUpperCase()});
  body.append(node);
  node.focus();
  return node;
};
const OWN = ["visibilitychange", "resize", "storage", "deviceorientation"];
const hears = () => OWN.filter((name) => [document, window].some(({heard}) => heard.some(({type}) => type === name)));
const inWindow = ({x, y}) => x >= -4 && x <= window.innerWidth + 4 && y >= -4 && y <= window.innerHeight + 4;

const SWITCHES = {
  "Load a summary": ["wiki", "on", "off"], "Show the horizon": ["horizon", "on", "off"], "Draw the real hills": ["skyline", "on", "off"],
  "Lay the map": ["map", "on", "off"], "Draw the planets": ["planets", "on", "off"], "Draw the 88": ["constellations", "on", "off"],
  "Keep stars": ["daystars", "on", "off"], "Draw the path of the sun": ["paths", ["sun"], []], "Draw the path of the moon": ["paths", ["moon"], []],
  "Draw the paths of the five": ["paths", ["mercury", "venus", "mars", "jupiter", "saturn"], []], "Draw the daily circles": ["paths", ["stars"], []],
  "Draw the long paths": ["span", "long", "day"],
};
const CHOICES = {
  labels: {"Never write": "never", "Name a star when": "click", "Always write": "always"},
  mode: {"Show the full sky": "full", "Switch the cosmos off": "off", "Show the sky colors only": "colors"},
};

test("what the page writes on its sky holds until the visitor chooses, and the choice stays on a host without TLS too", async () => {
  const {sky} = await skyOn();
  const page = {horizon: "off", labels: "always", wiki: "on", skyline: "on", map: "on"};
  const choice = {horizon: "on", labels: "click", wiki: "off", skyline: "off", map: "off"};
  const holding = () => Object.fromEntries(Object.keys(page).map((name) => [name, sky[name]]));
  const untouched = holding();
  write(sky, Object.fromEntries(Object.keys(page).map((name) => [name, "sideways"])));
  assert.deepEqual(holding(), untouched, "a word no setting knows changes nothing");
  write(sky, page);
  assert.deepEqual(holding(), page);
  globalThis.cosmos.settings = choice;
  assert.deepEqual(holding(), choice);
  assert.ok(document.cookie.split("; ").includes("Secure"));
  location.protocol = "http:";
  sky.settings = page;
  assert.ok(!document.cookie.split("; ").includes("Secure"), "a browser drops a secure cookie from a page without TLS");
});

test("the night is painted with its stars, once for every change of the window and never behind a page with its own background", async () => {
  const {sky, body, backgrounds, frames, ink} = await skyOn();
  write(sky, NIGHT);
  const dots = new Set(ink.log.flatMap(([name, x, y], at) => (name === "arc" && ink.log[at + 1][0] === "fill" ? [`${x}|${y}`] : [])));
  const painted = sky.paints;
  assert.ok(painted > 0);
  assert.ok(sky.stars.length > 50 && sky.stars.every(inWindow));
  assert.ok(sky.stars.every(({x, y}) => dots.has(`${x}|${y}`)), "every star the sky names is a filled dot in the picture");
  const canvas = sky.shadowRoot.querySelector("canvas");
  for (const [name, value] of [["innerWidth", 1000], ["innerHeight", 500]]) {
    window[name] = value;
    touch(null, "resize");
    touch(null, "resize");
    frames();
    assert.deepEqual([canvas.width, canvas.height], [window.innerWidth, window.innerHeight], `the picture fits after a change of ${name}`);
  }
  assert.equal(sky.paints, painted + 2);
  backgrounds.set(body, "rgb(255, 255, 255)");
  sky.refresh();
  touch(null, "resize");
  frames();
  assert.equal(sky.paints, painted + 2, "nobody sees a sky behind a white page");
  backgrounds.clear();
  sky.refresh();
  assert.equal(sky.paints, painted + 3);
});

test("a sky out of the page hears nothing any more, and one put back hears of a place found in another tab", async (t) => {
  const {sky, root} = await skyOn();
  write(sky, {time: NIGHT.time, mode: "full"});
  const styles = document.adoptedStyleSheets.length;
  const kept = new Map();
  Object.assign(window, {DeviceOrientationEvent: {}, top: window});
  Object.assign(globalThis, {
    DeviceOrientationEvent: {}, matchMedia: (query) => ({matches: query.includes("coarse")}), localStorage: {getItem: (key) => (kept.has(key) ? kept.get(key) : null)},
  });
  t.after(() => ["DeviceOrientationEvent", "localStorage"].forEach((name) => delete globalThis[name]));
  const away = () => (sky.isConnected = false, sky.disconnectedCallback());
  const back = () => (sky.isConnected = true, sky.connectedCallback());
  away();
  assert.deepEqual(hears(), []);
  back();
  sky.settings = {orientation: "on"};
  await until(() => hears().length === OWN.length);
  assert.deepEqual(hears(), OWN);
  kept.set("cosmos-place", JSON.stringify({latitude: 48.14, longitude: 11.58}));
  touch(null, "storage", {key: "cosmos-place"});
  assert.equal(sky.settings.place, "gps");
  sky.explore();
  assert.ok(root.hasAttribute("data-cosmos-explore"));
  away();
  assert.deepEqual(hears(), []);
  assert.deepEqual([root.hasAttribute("data-cosmos-explore"), document.adoptedStyleSheets.length], [false, styles], "a sky that goes while somebody explores leaves the page unfaded");
});

test("a visitor who asks for planets and names gets the planets of the hour and the stars by their names", async () => {
  const {sky} = await skyOn();
  write(sky, NIGHT);
  assert.deepEqual(sky.bodies, []);
  sky.settings = {planets: "on", labels: "always"};
  assert.ok(sky.bodies.some(({planet}) => planet === "saturn") && sky.bodies.every(inWindow));
  await until(() => sky.stars.some(({name}) => name));
  assert.ok(sky.stars.some(({name}) => name === "Sirius"));
});

test("what a page hangs into the air lies between two pictures, and a ground of the page replaces the own one with its map line", async () => {
  const {sky, create, ink} = await skyOn();
  write(sky, {...NIGHT, mode: "colors", tiles: "/tiles/", map: "on"});
  const root = sky.shadowRoot;
  const slots = Object.fromEntries(root.querySelectorAll("slot").map((slot) => [slot.getAttribute("name"), slot]));
  assert.deepEqual(sky.slots, Object.keys(slots), "the sky names the slots it has");
  const fill = (name, ...nodes) => {
    slots[name].assignedElements = () => nodes;
    touch(root, "slotchange");
  };
  const lines = () => root.querySelectorAll(".map-line").length;
  assert.equal(lines(), 1);
  fill("ground", create("img"));
  assert.deepEqual([slots.ground.hidden, lines()], [false, 0]);
  fill("ground");
  assert.deepEqual([slots.ground.hidden, lines()], [true, 1]);
  write(sky, {mode: "full", map: "off"});
  const ownGround = (...nodes) => {
    ink.log.length = 0;
    fill("ground", ...nodes);
    return ink.log.some(([name]) => name === "lineTo");
  };
  assert.deepEqual([ownGround(create("img")), ownGround()], [false, true], "only one ground is painted");
  const order = () => root.children.map(({localName}) => localName).filter((name) => ["canvas", "slot"].includes(name));
  const alone = order();
  assert.equal(alone.filter((name) => name === "canvas").length, 1);
  fill("air", create("img"));
  assert.deepEqual(order().slice(0, 3), ["canvas", "slot", "canvas"], "the ground is painted in front of the air");
  fill("air");
  assert.deepEqual(order(), alone);
  fill("air", create("img"));
  assert.deepEqual(order().slice(0, 3), ["canvas", "slot", "canvas"], "the next layer gets its canvas too");
});

test("exploring takes the page away and gives everything back, and each Esc closes one thing", async () => {
  const page = await skyOn();
  const {sky, root} = page;
  write(sky, NIGHT);
  const opener = field(page, "button");
  const styles = document.adoptedStyleSheets.length;
  assert.equal(touch(null, "keydown", {code: "KeyX", ...KEYS}).prevented, true);
  assert.ok(sky.exploring && root.hasAttribute("data-cosmos-explore"));
  assert.equal(document.activeElement, sky);
  await until(() => sky.hasAttribute("role"));
  const {azimuth} = sky.view;
  touch(sky, "keydown", {key: "ArrowRight"});
  page.frames();
  assert.notEqual(sky.view.azimuth, azimuth);
  const [star] = sky.stars;
  ["pointerdown", "pointerup"].forEach((type) => touch(sky, type, {pointerId: 1, clientX: star.x, clientY: star.y}));
  const card = () => sky.shadowRoot.querySelector("section.card");
  await until(card);
  assert.ok(card(), "a tap on a star opens its card");
  touch(sky, "keydown", {key: "Escape"});
  assert.deepEqual([card(), sky.exploring], [null, true], "the first Esc closes the card");
  touch(sky, "keydown", {key: "Escape"});
  assert.equal(sky.exploring, false);
  assert.ok(!root.hasAttribute("data-cosmos-explore") && !sky.hasAttribute("data-explore"));
  assert.equal(document.adoptedStyleSheets.length, styles, "the page is not faded any more");
  assert.equal(document.activeElement, opener);
  assert.equal(sky.view.azimuth, 180, "the sky looks where it looked before");
  assert.equal(touch(null, "keydown", {key: "ArrowDown"}).prevented, false, "the arrow keys scroll the page again");
});

test("the settings open on the mode that holds, each switch turns its setting there and back, and the focus returns", async () => {
  const page = await skyOn();
  const {sky, button} = page;
  write(sky, {...NIGHT, mode: "colors", tiles: "/tiles/"});
  const opener = field(page, "button");
  await globalThis.cosmos.open();
  assert.equal(sky.settings.open, true);
  const signs = ["svg", "path"].flatMap((tag) => sky.shadowRoot.querySelectorAll(tag));
  assert.ok(signs.length > 0 && signs.every(({namespaceURI}) => namespaceURI === "http://www.w3.org/2000/svg"), "a browser draws a sign only as SVG");
  const pressed = (name) => button(name).getAttribute("aria-pressed");
  assert.equal(sky.shadowRoot.activeElement, button("Show the sky colors only"));
  assert.deepEqual(["Show the sky colors only", "Show the full sky", "Switch the cosmos off"].map(pressed), ["true", "false", "false"]);
  const sources = sky.shadowRoot.querySelector("details");
  touch(button("Lay the map"), "click");
  assert.equal(sources.open, true, "whoever lays the map reads whose it is");
  sky.settings = Object.fromEntries(Object.values(SWITCHES).map(([setting, , off]) => [setting, off]));
  for (const [name, [setting, on, off]] of Object.entries(SWITCHES)) {
    const {settings} = sky;
    touch(button(name), "click");
    assert.deepEqual([sky.settings, pressed(name)], [{...settings, [setting]: on}, "true"], name);
    touch(button(name), "click");
    assert.deepEqual([sky.settings, pressed(name)], [{...settings, [setting]: off}, "false"], name);
  }
  for (const [setting, choices] of Object.entries(CHOICES)) {
    for (const [name, value] of Object.entries(choices)) {
      const {settings} = sky;
      touch(button(name), "click");
      assert.deepEqual(sky.settings, {...settings, [setting]: value}, name);
      assert.deepEqual(Object.keys(choices).filter((other) => pressed(other) === "true"), [name], "one choice at a time");
    }
  }
  touch(null, "keydown", {code: "KeyC", ...KEYS});
  assert.equal(sky.settings.open, false);
  assert.equal(document.activeElement, opener);
});

test("settings on their way count as open, come only to a visitor who still waits, and never into a field somebody types in", async () => {
  const page = await skyOn();
  const {sky} = page;
  const first = globalThis.cosmos.open();
  assert.equal(sky.settings.open, true);
  globalThis.cosmos.close();
  await first;
  assert.equal(sky.settings.open, false, "closed again before they came");
  const second = await skyOn();
  const typed = field(second, "input");
  const opening = globalThis.cosmos.open();
  touch(typed, "input");
  await opening;
  assert.deepEqual([second.sky.settings.open, document.activeElement], [false, typed]);
});

function filming({sky, button}) {
  const [sound, moves] = [speakers(), moving()];
  Object.assign(globalThis, {devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720});
  navigator.userActivation = {hasBeenActive: true};
  const film = () => sky.shadowRoot.querySelector("dialog.roll");
  const pressed = (name) => button(name).getAttribute("aria-pressed");
  return {
    sound, moves, film,
    state: () => [...new Set(moves.map(({playState}) => playState)), sound.state, film().dataset.sound, pressed("Sound"), pressed("Pause")],
    frames: () => moves.map((move) => JSON.stringify(move.frames)),
    async played() {
      await null;
      sound.pass(1);
    },
    look(visibilityState) {
      document.visibilityState = visibilityState;
      touch(null, "visibilitychange");
    },
    end: () => ["AudioContext", "devicePixelRatio", "innerWidth", "innerHeight"].forEach((name) => delete globalThis[name]),
  };
}

test("five taps on the globe of the settings start the film with its music, Pause and a hidden tab hold both, M silences it, and Close ends it", async (t) => {
  const page = await skyOn();
  const {sky, button} = page;
  write(sky, NIGHT);
  const opener = field(page, "button");
  const styles = sky.shadowRoot.adoptedStyleSheets.length;
  await globalThis.cosmos.open();
  const {sound, moves, film, state, frames, played, look, end} = filming(page);
  t.after(end);
  const globe = sky.shadowRoot.querySelector("cosmos-globe");
  [100, 200, 300, 400].forEach((timeStamp) => touch(globe, "click", {timeStamp}));
  assert.equal(film(), null);
  touch(globe, "click", {timeStamp: 500});
  await until(film);
  await played();
  const [plays, paused] = [["running", "running", "on", "true", "false"], ["paused", "suspended", "off", "true", "true"]];
  assert.deepEqual([sky.settings.open, ...state()], [false, ...plays]);
  assert.ok(sound.waiting().length > 0);
  touch(button("Pause"), "click");
  assert.deepEqual(state(), paused);
  ["hidden", "visible"].forEach(look);
  assert.deepEqual(state(), paused, "whoever paused finds the film paused");
  touch(button("Pause"), "click");
  await played();
  assert.deepEqual(state(), plays);
  look("hidden");
  assert.deepEqual(state(), ["paused", "suspended", "off", "true", "false"]);
  look("visible");
  await played();
  assert.deepEqual(state(), plays);
  touch(null, "keydown", {code: "KeyM"});
  assert.deepEqual(state(), ["running", "running", "off", "false", "false"]);
  touch(null, "keydown", {code: "KeyM"});
  await played();
  touch(opener, "keydown", {code: "KeyM"});
  assert.deepEqual(state(), plays, "a key in the page over the film is not for the film");
  const before = frames();
  globalThis.innerHeight = 500;
  touch(null, "resize");
  const crawl = moves.findIndex(({node}) => node.localName === "article");
  const turned = frames().map((way, index) => way !== before[index] && !/null|NaN/.test(way));
  assert.deepEqual([turned[crawl], turned.filter(Boolean).length], [true, 3], "a turned window gets the text, the stars and the earth anew");
  touch(button("Close ("), "click");
  assert.deepEqual([film(), sound.state, sky.shadowRoot.adoptedStyleSheets.length, document.activeElement], [null, "closed", styles, opener]);
  assert.ok(moves.every(({playState}) => playState === "idle"));
});
