import {test} from "node:test";
import assert from "node:assert/strict";
import {PLANET_NAMES} from "../ansible/roles/web-app-cst-cosmos/files/javascript/astro/planets.js";
import {groupPressed, layerPrefs, layerPressed, mergePrefs, prefsCookie, readPrefs, togglePaths} from "../ansible/roles/web-app-cst-cosmos/files/javascript/prefs.js";

const LAYER_KEYS = ["planets", "paths", "span", "daystars", "constellations"];

class Node {
  constructor(tag) {
    this.tag = tag;
    this.attributes = new Map();
    this.children = [];
    this.listeners = {};
    this.hidden = false;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  append(...nodes) {
    this.children.push(...nodes);
  }

  addEventListener(name, listener) {
    this.listeners[name] = listener;
  }

  matches() {
    return false;
  }
}

function panel() {
  globalThis.document = {createElement: (tag) => new Node(tag), createElementNS: (namespace, tag) => new Node(tag)};
  const calls = [];
  const act = new Proxy({}, {get: (_, name) => (...args) => calls.push([name, ...args])});
  return import("../ansible/roles/web-app-cst-cosmos/files/javascript/panel/panel.js").then(({Panel}) => ({calls, live: new Panel(act)}));
}

const nodesOf = (node) => (node.children ?? []).flatMap((child) => [child, ...nodesOf(child)]);
const saidIn = (row) => nodesOf(row).find((child) => child.getAttribute?.("role") === "status");
const rowOf = (node, label) => node.children.find((child) => child.getAttribute("role") === "group" && child.getAttribute("aria-label") === label);
const buttonsOf = (node) => (node.children ?? []).flatMap((child) => (child.tag === "button" ? [child] : buttonsOf(child)));

test("a malformed or unknown layer value reads as its default and a path list keeps only known bodies", () => {
  assert.deepEqual(readPrefs("cosmos=planets=maybe&paths=sun.pluto&span=x"), {paths: ["sun"]});
  assert.deepEqual(readPrefs("cosmos=paths=pluto.&daystars=1"), {});
  assert.deepEqual(readPrefs("cosmos=paths=venus.sun.venus&planets=on&span=long&daystars=on"), {planets: "on", span: "long", daystars: "on", paths: ["sun", "venus"]});
});

test("a cookie of the release before reads with every layer at its default", () => {
  const old = readPrefs("cosmos=mode=full&orientation=off&horizon=off&labels=always&wiki=off&skyline=on&map=off");
  assert.deepEqual(Object.keys(old).filter((name) => LAYER_KEYS.includes(name)), []);
  assert.equal(old.horizon, "off");
});

test("the layers round-trip through the one cosmos cookie, the path set as dot-joined names", () => {
  const cookie = prefsCookie({mode: "full", planets: "on", paths: ["moon", "sun", "jupiter", "pluto"], span: "long", daystars: "off"}, "", true);
  assert.equal(cookie, "cosmos=mode=full&planets=on&span=long&daystars=off&paths=sun.moon.jupiter; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  assert.deepEqual(readPrefs(cookie.split(";")[0]), {mode: "full", planets: "on", span: "long", daystars: "off", paths: ["sun", "moon", "jupiter"]});
  assert.equal(prefsCookie({paths: []}, "", false), "cosmos=; Path=/; Max-Age=31536000; SameSite=Lax");
});

test("settings take a path list, drop unknown bodies, clear it with an empty list and ignore anything else", () => {
  const current = {mode: "full", paths: ["sun"]};
  assert.deepEqual(mergePrefs(current, {paths: ["mars", "pluto"]}), {mode: "full", paths: ["mars"]});
  assert.deepEqual(mergePrefs(current, {paths: []}), {mode: "full", paths: []});
  assert.deepEqual(mergePrefs(current, {paths: "mars"}), current);
  assert.deepEqual(mergePrefs(current, {planets: "on", span: "sideways"}), {mode: "full", paths: ["sun"], planets: "on"});
});

test("the constellations switch round-trips through the cosmos cookie, and a malformed value reads as no cookie at all", () => {
  const cookie = prefsCookie({mode: "full", constellations: "on"}, "", false).split(";")[0];
  assert.deepEqual(readPrefs(cookie), {mode: "full", constellations: "on"});
  assert.equal(layerPressed(layerPrefs(cookie)).constellations, true);
  assert.deepEqual(readPrefs("cosmos=constellations=maybe&planets=on"), {planets: "on"});
  assert.deepEqual(layerPrefs("cosmos=constellations=1"), layerPrefs(""));
  assert.equal(layerPressed(layerPrefs("")).constellations, false);
  assert.deepEqual(mergePrefs({mode: "full"}, {constellations: "maybe"}), {mode: "full"});
  assert.deepEqual(mergePrefs({mode: "full"}, {constellations: "on"}), {mode: "full", constellations: "on"});
});

test("the Planets toggle reads true with all five paths, mixed with some, false with none, and from mixed switches all five on", () => {
  assert.equal(groupPressed(PLANET_NAMES, PLANET_NAMES), "true");
  assert.equal(groupPressed(["sun", "mars"], PLANET_NAMES), "mixed");
  assert.equal(groupPressed(["sun"], PLANET_NAMES), "false");
  const all = togglePaths(["sun", "mars"], PLANET_NAMES);
  assert.equal(groupPressed(all, PLANET_NAMES), "true");
  assert.ok(all.includes("sun"));
  assert.deepEqual(togglePaths(all, PLANET_NAMES), ["sun"]);
  assert.deepEqual(togglePaths(["moon"], ["sun"]), ["moon", "sun"]);
});

test("the panel shows the Sky and Paths rows only in the full mode, with labelled toggles", async () => {
  const {calls, live} = await panel();
  const rows = [rowOf(live.node, "Sky"), rowOf(live.node, "Paths")];
  assert.deepEqual(rows.map((row) => buttonsOf(row).length), [3, 5]);
  for (const button of rows.flatMap(buttonsOf)) {
    assert.ok(button.getAttribute("title"), "a title");
    assert.equal(button.getAttribute("aria-label"), button.getAttribute("title"));
  }
  const sync = (layers, pressed) => live.sync({pressed, hidden: {}, landscape: false, layers, note: "", hint: "", said: {}});
  sync(false, {planetPaths: "mixed"});
  assert.ok(rows.every((row) => row.hidden), "hidden outside the full mode");
  sync(true, {planetPaths: "mixed"});
  assert.ok(rows.every((row) => !row.hidden), "shown in the full mode");
  const planets = buttonsOf(rows[1])[2];
  assert.equal(planets.getAttribute("aria-pressed"), "mixed");
  planets.listeners.click();
  assert.deepEqual(calls.at(-1), ["paths", PLANET_NAMES]);
  const flipped = buttonsOf(rows[0]).map((button) => {
    button.listeners.click();
    return calls.at(-1).join(" ");
  });
  const figures = buttonsOf(rows[0])[flipped.indexOf("flip constellations")];
  assert.ok(figures, "a Sky toggle flips the constellations");
  sync(true, {constellations: true});
  assert.equal(figures.getAttribute("aria-pressed"), "true");
});

test("the panel writes a message into the group it belongs to, only when it changes, and clears it", async () => {
  const {live} = await panel();
  const place = saidIn(rowOf(live.node, "Place and view"));
  let [text, writes] = ["", 0];
  Object.defineProperty(place, "textContent", {get: () => text, set: (value) => ([text, writes] = [value, writes + 1])});
  const sync = (said) => live.sync({pressed: {}, hidden: {}, landscape: false, layers: true, note: "", hint: "", said});
  sync({place: [""], names: ["wiki", false]});
  assert.equal(writes, 0, "nothing to say writes nothing");
  assert.ok(saidIn(rowOf(live.node, "Star names")).textContent, "each group has its own line");
  sync({place: ["blocked"]});
  sync({place: ["blocked"]});
  assert.equal(writes, 1, "the same message is announced once");
  assert.ok(text);
  sync({place: [""]});
  assert.equal(text, "");
});

test("Hills and Map show only with tiles and with the horizon on", async () => {
  const {live} = await panel();
  const [horizon, hills, map, ...heights] = buttonsOf(rowOf(live.node, "Landscape"));
  const tiled = [hills, map];
  const sync = (landscape, on) => live.sync({pressed: {horizon: on}, hidden: {}, landscape, layers: true, note: "", hint: "", said: {}});
  for (const [landscape, on] of [[false, true], [true, false], [true, true]]) {
    sync(landscape, on);
    assert.deepEqual(tiled.map((button) => button.hidden), [!(landscape && on), !(landscape && on)], `tiles ${landscape}, horizon ${on}`);
    assert.equal(horizon.hidden, false);
    assert.ok(heights.length > 1 && heights.every((button) => button.hidden), "no height without hills");
  }
});

test("one cookie text is parsed once, a new one is read at once, and no caller can change what the next one gets", (context) => {
  const made = {count: 0};
  const Params = globalThis.URLSearchParams;
  context.after(() => (globalThis.URLSearchParams = Params));
  globalThis.URLSearchParams = class extends Params {
    constructor(...values) {
      super(...values);
      made.count += 1;
    }
  };
  const cookie = "cosmos=mode=colors&paths=sun.moon";
  readPrefs(cookie).paths.push("mars");
  readPrefs(cookie).mode = "off";
  assert.deepEqual(readPrefs(cookie), {mode: "colors", paths: ["sun", "moon"]});
  assert.deepEqual(layerPrefs(cookie).paths, ["sun", "moon"]);
  assert.equal(made.count, 1);
  assert.deepEqual(readPrefs("cosmos=mode=full"), {mode: "full"});
  assert.equal(made.count, 2);
});
