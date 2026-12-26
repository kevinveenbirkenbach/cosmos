import {test} from "node:test";
import assert from "node:assert/strict";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {NAMES} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";
import {browser} from "../fixtures/browser.mjs";
import * as card from "../../ansible/roles/web-app-cst-cosmos/files/javascript/explore/card.js";
import {nameInk, overlaps, paintSymbols} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {prefsCookie, readPrefs} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/prefs.js";

test("names.js holds one row per catalogue star, in its order", () => {
  assert.equal(NAMES.length, DATA.stars.length);
  const sirius = NAMES.findIndex(([name]) => name === "Sirius");
  assert.equal(DATA.stars[sirius][2], Math.min(...DATA.stars.map(([, , mag]) => mag)));
});

test("IAU names come with Greek-letter Bayer designations, unnamed stars keep theirs", () => {
  const named = NAMES.filter(([name]) => name);
  assert.ok(named.some(([, designation]) => /^[α-ω]/.test(designation)));
  assert.ok(named.every(([, designation, con]) => (con ? designation.endsWith(` ${con}`) : /^HR \d+$/.test(designation))), "a designation ends with its constellation, or is the HR number");
  assert.ok(NAMES.every(([, , , , , item]) => /^Q\d+$/.test(item)), "every star has a Wikidata item");
  assert.ok(named.every(([name]) => !/\s{2}/.test(name)), "a name holds no column gap of the list it comes from");
  const unnamed = NAMES.filter(([name]) => !name);
  assert.ok(unnamed.length > 0);
  assert.ok(unnamed.some(([, label]) => /^[α-ω][¹²³⁴⁵⁶⁷⁸⁹]* [A-Z][A-Za-z]{2}$/.test(label)));
  assert.ok(unnamed.every(([, label]) => /^([α-ωA-Za-z][¹²³⁴⁵⁶⁷⁸⁹]*|\d+) [A-Z][A-Za-z]{2}$|^HR \d+$/.test(label)), "every unnamed star has a Bayer, Flamsteed or HR label");
});

test("a click picks the nearest drawn star within 16 px, a touch within 24, the keyboard any", () => {
  const points = [{index: 1, x: 100, y: 100}, {index: 2, x: 120, y: 100}];
  assert.equal(card.nearest(points, 104, 100, card.reach("mouse")).index, 1);
  assert.equal(card.nearest(points, 116, 100, card.reach("mouse")).index, 2);
  assert.equal(card.nearest(points, 100, 120, card.reach("mouse")), null);
  assert.equal(card.nearest(points, 100, 120, card.reach("touch")).index, 1);
  assert.equal(card.nearest(points, 100, 140, card.reach("touch")), null);
  assert.equal(card.nearest(points, 900, 900, card.reach("keyboard")).index, 2);
  assert.equal(card.reach(""), card.reach("mouse"));
  assert.equal(card.nearest([], 0, 0, card.reach("keyboard")), null);
});

test("distances round to two significant digits and need a parallax of 0.010 arcseconds", () => {
  assert.equal(card.lightYears(0.379), 8.6);
  assert.equal(card.lightYears(0.01), 330);
  assert.equal(card.lightYears(0.005), null);
  assert.equal(card.lightYears(null), null);
});

test("the colour patch follows the first spectral class in the type, and stays clear without one", () => {
  assert.equal(card.spectralColour("kA4hA5mA5V"), card.SPECTRAL.A);
  assert.equal(card.spectralColour("G8III+A7"), card.SPECTRAL.G);
  assert.equal(card.spectralColour("S6-9"), "transparent");
  assert.equal(card.spectralColour(""), "transparent");
});

test("the article link follows the page language and falls back to English", () => {
  assert.equal(card.language("de-DE"), "de");
  assert.equal(card.language("PT-br"), "pt");
  assert.equal(card.language(""), "en");
  assert.equal(card.language("x-pig-latin"), "en");
  assert.equal(card.articleLink("de", "Q12124"), "https://www.wikidata.org/wiki/Special:GoToLinkedPage/dewiki/Q12124");
});

test("a picture credit links the Commons file page; a local upload, possibly non-free, is not shown", () => {
  assert.equal(card.filePage("https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), "https://commons.wikimedia.org/wiki/File:Star.jpg");
  assert.equal(card.filePage("https://upload.wikimedia.org/wikipedia/de/a/ab/Star.png"), null);
  assert.equal(card.filePage("https://upload.wikimedia.org/math/render/svg/x"), null);
});

const wikimedia = (thumbnail) => async (url) => {
  const {hostname, searchParams} = new URL(url);
  const body = hostname === "www.wikidata.org"
    ? {entities: {Q3409: {sitelinks: {enwiki: {title: "Sirius"}}}}}
    : searchParams.get("prop") === "imageinfo"
      ? {query: {pages: {"-1": {imageinfo: [{extmetadata: {LicenseShortName: {value: "CC BY 3.0"}}}]}}}}
      : {extract: "Sirius.", thumbnail: {source: thumbnail}};
  return {ok: true, json: async () => body};
};

test("a thumb.wikimedia.org thumbnail of a Commons file is shown without its tracking query and credited; a local one is not", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", wikimedia("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Canis_Major_constellation_map.svg/330px-Canis_Major_constellation_map.svg.png?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"));
  const found = await card.summary("en", "Q3409");
  assert.equal(found.imagePage, "https://commons.wikimedia.org/wiki/File:Canis_Major_constellation_map.svg");
  assert.equal(found.image, "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Canis_Major_constellation_map.svg/330px-Canis_Major_constellation_map.svg.png");
  assert.deepEqual(found.picture, {author: "", licence: "CC BY 3.0"});
  fetch.mock.mockImplementation(wikimedia("https://thumb.wikimedia.org/wikipedia/en/thumb/a/ab/Star.png/320px-Star.png"));
  fetch.mock.resetCalls();
  const local = await card.summary("en", "Q3409");
  assert.equal(local.image, null);
  assert.equal(local.imagePage, null);
  assert.equal(fetch.mock.callCount(), 2, "no licence lookup for a local upload");
});

test("a picture over plain http is not shown, from either Wikimedia host", () => {
  assert.equal(card.filePage("http://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), null);
  assert.equal(card.filePage("http://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), null);
});

test("a picture from a host that only looks like a Wikimedia host is not shown", () => {
  assert.equal(card.filePage("https://thumb.wikimedia.org.evil.example/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), null);
  assert.equal(card.filePage("https://upload.wikimedia.org.evil.example/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), null);
  assert.equal(card.filePage("https://evil.example/wikipedia/commons/thumb/b/b9/Star.jpg/320px-Star.jpg"), null);
});

test("the picture credit query asks for exactly the Commons file, whatever its name holds", () => {
  const titles = (page) => new URL(card.pictureQuery("de", page)).searchParams.getAll("titles");
  assert.deepEqual(titles("https://commons.wikimedia.org/wiki/File:Star.jpg"), ["File:Star.jpg"]);
  assert.deepEqual(titles("https://commons.wikimedia.org/wiki/File:Caf%C3%A9.jpg"), ["File:Café.jpg"]);
  assert.deepEqual(titles("https://commons.wikimedia.org/wiki/File:A&titles=B+C.jpg"), ["File:A&titles=B+C.jpg"]);
  assert.deepEqual(titles("https://commons.wikimedia.org/wiki/File:100%.jpg"), ["File:100%.jpg"]);
  assert.equal(new URL(card.pictureQuery("de", "https://commons.wikimedia.org/wiki/File:A&action=edit.jpg")).searchParams.get("action"), "query");
});

test("a picture is credited with the author and licence Commons names, and without a licence it is not shown", () => {
  const answer = (extmetadata) => ({query: {pages: {"-1": {imageinfo: [{extmetadata}]}}}});
  assert.deepEqual(card.pictureCredit(answer({Artist: {value: "<a href=\"x\">Ann</a>"}, LicenseShortName: {value: "CC BY 3.0"}})), {author: "<a href=\"x\">Ann</a>", licence: "CC BY 3.0"});
  assert.deepEqual(card.pictureCredit(answer({Artist: {value: "Ann"}, Attribution: {value: "ESO/L. Calçada"}, LicenseShortName: {value: "CC BY 4.0"}})), {author: "ESO/L. Calçada", licence: "CC BY 4.0"});
  assert.deepEqual(card.pictureCredit(answer({LicenseShortName: {value: "Public domain"}})), {author: "", licence: "Public domain"});
  assert.equal(card.pictureCredit(answer({Artist: {value: "Ann"}})), null);
  assert.equal(card.pictureCredit({query: {pages: {"-1": {missing: ""}}}}), null);
  assert.equal(card.pictureCredit({}), null);
});

test("label mode and live summary round-trip through the preference cookie, unknown values drop", () => {
  const cookie = prefsCookie({labels: "always", wiki: "on"}, "", false).split(";")[0];
  assert.deepEqual(readPrefs(cookie), {labels: "always", wiki: "on"});
  assert.deepEqual(readPrefs(prefsCookie({labels: "sometimes", wiki: "yes"}, "", false).split(";")[0]), {});
  assert.deepEqual(readPrefs("cosmos=labels=click&wiki=off&mode=full"), {mode: "full", labels: "click", wiki: "off"});
});

test("always names only named stars of magnitude 2.5 or brighter; a pick is always named", () => {
  const names = [["Sirius", "α CMa"], ["", "β Ori"], ["Faint", "γ X"]];
  const bright = {index: 0, mag: -1.5};
  const unnamed = {index: 1, mag: 0.2};
  const faint = {index: 2, mag: 3.0};
  assert.equal(card.labelled(bright, names, true, null), true);
  assert.equal(card.labelled(unnamed, names, true, null), false);
  assert.equal(card.labelled(faint, names, true, null), false);
  assert.equal(card.labelled(bright, names, false, null), false);
  assert.equal(card.labelled(faint, names, false, 2), true);
});

function labels(points, names, options) {
  const texts = [];
  const paint = {measureText: (text) => ({width: text.length * 7}), fillText: (text, x, y) => texts.push({text, x, y, ink: paint.fillStyle})};
  const boxes = card.paintLabels(paint, points, names, {back: () => [0, 0, 0], ...options});
  return {texts, boxes};
}

test("crowded star names step aside instead of covering each other, the brightest keeps its place", () => {
  const names = [["Mintaka", "δ Ori"], ["Alnilam", "ε Ori"], ["Alnitak", "ζ Ori"]];
  const belt = [{index: 0, x: 430, y: 395, mag: 2.2}, {index: 1, x: 425, y: 402, mag: 1.7}, {index: 2, x: 418, y: 409, mag: 1.8}];
  const {texts, boxes} = labels(belt, names, {always: true, picked: null});
  assert.deepEqual(texts.map(({text}) => text).sort(), ["Alnilam", "Alnitak", "Mintaka"]);
  boxes.forEach((box, at) => assert.ok(!overlaps(box, boxes.filter((_, other) => other !== at)), `${texts[at].text} overlaps another name`));
  const alnilam = texts.find(({text}) => text === "Alnilam");
  assert.ok(alnilam.x > belt[1].x && alnilam.y < belt[1].y, "the brightest name stays up and to the right");
});

test("a picked star is named even where every spot around it is taken", () => {
  const names = [["Sirius", "α CMa"], ["Mirzam", "β CMa"]];
  const stack = [{index: 0, x: 100, y: 100, mag: -1.5}, {index: 1, x: 100, y: 100, mag: 2.0}];
  assert.deepEqual(labels(stack, names, {always: true, picked: null}).texts.map(({text}) => text), ["Sirius", "Mirzam"]);
  const crowd = [0, 1, 2, 3, 4].map((index) => ({index, x: 100, y: 100, mag: index / 2}));
  const many = [["A", ""], ["B", ""], ["C", ""], ["D", ""], ["E", ""]];
  assert.deepEqual(labels(crowd, many, {always: true, picked: 4}).texts.map(({text}) => text).slice(0, 1), ["E"]);
  const {texts} = labels(crowd, many, {always: true, picked: null});
  assert.deepEqual(texts.map(({text}) => text), ["A", "B", "C", "D"], "an unpicked fifth name finds no free spot and stays off");
  const signs = [{planet: "mars", symbol: "♂", x: 100, y: 100}];
  const signed = (taken) => {
    const written = [];
    const all = paintSymbols({measureText: () => ({width: 7}), fillText: (symbol) => written.push(symbol)}, signs, taken);
    return {written, own: all.slice(taken.length)};
  };
  const {written, own: [first]} = signed([]);
  assert.deepEqual(written, ["♂"]);
  const moved = signed([first]);
  assert.deepEqual([moved.written, overlaps(moved.own[0], [first])], [["♂"], false], "a sign goes beside the name that stands in its first place");
  assert.deepEqual(signed([{x: 40, y: 40, width: 120, height: 120}]).written, [], "no free place, no sign");
});

test("each star name takes the ink that suits the place it stands on", () => {
  const names = [["Left", ""], ["Right", ""]];
  const points = [{index: 0, x: 100, y: 100, mag: 1}, {index: 1, x: 500, y: 100, mag: 1}];
  const {texts} = labels(points, names, {always: true, picked: null, back: ({x}) => (x < 300 ? [10, 12, 30] : [170, 205, 240])});
  const [left, right] = ["Left", "Right"].map((name) => texts.find(({text}) => text === name).ink);
  assert.equal(left, nameInk([10, 12, 30], 0.8));
  assert.equal(right, nameInk([170, 205, 240], 0.8));
  assert.notEqual(left, right);
});

const nodesOf = (node) => (typeof node === "string" ? [] : [node, ...node.children.flatMap(nodesOf)]);
const textOf = (node) => (typeof node === "string" ? node : node.children.map(textOf).join(" "));

function cardOn() {
  browser();
  const styles = new WeakMap();
  Object.defineProperty(globalThis.HTMLElement.prototype, "style", {
    get() {
      const spots = styles.has(this) ? styles.get(this) : new Map();
      styles.set(this, spots);
      return {spots, setProperty: (name, value) => spots.set(name, value), set background(value) {
        spots.set("background", value);
      }};
    },
  });
  globalThis.HTMLElement.prototype.remove = function () {
    root.children = root.children.filter((child) => child !== this);
  };
  const root = document.createElement("div");
  let closed = 0;
  return {root, closes: () => closed, live: new card.StarCard(root, () => (closed += 1))};
}

test("each card is a named dialog that reads its own facts, and only one is open at a time", () => {
  const {root, closes, live} = cardOn();
  const sirius = NAMES.findIndex(([name]) => name === "Sirius");
  const jupiter = {label: "Jupiter", color: [1, 2, 3], mag: -2, rise: null, set: null, path: false, lang: "en"};
  const kinds = [
    ["Sirius", () => live.open({index: sirius, x: 10, y: 20}, NAMES, {lang: "en", wiki: false})],
    ["Jupiter", () => live.openPlanet({index: "jupiter", planet: "jupiter", x: 10, y: 20}, jupiter, () => true)],
    ["Star", () => live.openFailed({index: sirius, x: 10, y: 20}, "no names today")],
  ];
  for (const [label, open] of kinds) {
    open();
    assert.equal(root.children.length, 1, `${label} replaces the card before`);
    const [node] = root.children;
    assert.equal(node.getAttribute("role"), "dialog");
    assert.equal(node.getAttribute("aria-label"), label);
    const facts = nodesOf(node).filter((child) => child.getAttribute("id") === node.getAttribute("aria-describedby"));
    assert.equal(facts.length, 1);
    assert.ok(textOf(facts[0]).trim(), "the facts are text");
  }
  assert.equal(textOf(root.children[0]).includes("no names today"), true);
  live.openPlanet({index: "jupiter", planet: "jupiter", x: 10, y: 20}, jupiter, () => true);
  const [patch] = nodesOf(root.children[0]).filter((child) => child.getAttribute("class") === "swatch");
  assert.equal(patch.style.spots.get("background"), "rgb(1 2 3)", "the patch has the colour of the planet");
  const [track] = nodesOf(root.children[0]).filter((child) => child.getAttribute("class") === "path");
  track.listeners.filter(([type]) => type === "click").forEach(([, press]) => press());
  assert.equal(track.getAttribute("aria-pressed"), "true", "the switch of the path shows what it did");
  assert.equal(live.close(), true);
  assert.equal(live.close(), false, "a closed card closes once");
  assert.equal(closes(), 1);
});

test("a card follows its own star and stays where it was when that star leaves the screen", () => {
  const {root, live} = cardOn();
  live.openFailed({index: 7, x: 10, y: 20}, "no names today");
  const spot = () => [...root.children[0].style.spots.values()].map(parseFloat);
  assert.deepEqual(spot(), [10, 20]);
  live.follow([{index: 8, x: 1, y: 1}, {index: 7, x: 30, y: 40}]);
  assert.deepEqual(spot(), [30, 40]);
  live.follow([{index: 8, x: 1, y: 1}]);
  assert.deepEqual(spot(), [30, 40]);
});
