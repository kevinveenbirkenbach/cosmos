import {test} from "node:test";
import assert from "node:assert/strict";
import {browser} from "../fixtures/browser.mjs";
import {CreditList, showMapLine, shown} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/credits.js";

const ALWAYS = ["cosmos", "stars", "names", "figures", "wikidata", "planets", "land", "lights", "zones", "wikipedia"];
const LAYERED = {horizon: ["skyline", "map"], terrain: ["skyline"], map: ["map"]};
const NOTICES = ["First survey notice", "Second survey notice", "Third survey notice"];
const CREDITS = [...ALWAYS, ...Object.keys(LAYERED)].map((id) => ({
  id, role: `Role of ${id}`, name: `Name of ${id}`, people: `People of ${id}`, url: `https://example.org/${id}`,
  licence: `Licence of ${id}`, licenceUrl: id === "land" ? "" : `https://example.org/${id}/licence`,
  layers: id in LAYERED ? LAYERED[id] : ["always"], ...(id === "terrain" ? {notices: NOTICES} : {}),
}));
const THANKS = ["hipparcos", "meeus"].map((id) => ({id, name: `Work of ${id}`, people: `Author of ${id}`, for: `what ${id} gave`, url: `https://example.org/thanks/${id}`}));
const MODULE = {NOTICE_URL: "https://example.org/NOTICE.md", CREDITS, THANKS};
const FAILED = "The credits could not be loaded.";

const ids = (list) => list.map(({id}) => id);
const nodes = (node) => (typeof node === "string" ? [] : [node, ...node.children.flatMap(nodes)]);
const text = (node) => (typeof node === "string" ? node : node.children.map(text).join(""));
const items = (node) => nodes(node).filter((child) => child.localName === "li" && child.hasAttribute("data-credit"));
const fire = (node, type) => node.listeners.filter(([name]) => name === type).forEach(([, listener]) => listener({}));
const settle = () => new Promise((done) => setImmediate(done));

function page() {
  browser();
  globalThis.HTMLElement.prototype.replaceChildren = function (...children) {
    this.children = children;
  };
}

function opened(list) {
  list.open();
  fire(list.node, "toggle");
  return settle();
}

test("without tiles shown lists the ten always entries in their order, whatever the switches say", () => {
  for (const skyline of [false, true]) {
    for (const map of [false, true]) {
      assert.deepEqual(ids(shown(CREDITS, {landscape: false, skyline, map})), ALWAYS, `skyline ${skyline}, map ${map}`);
    }
  }
});

test("with tiles shown adds horizon and terrain for skyline, horizon and map for map, and all three for both", () => {
  const at = (skyline, map) => ids(shown(CREDITS, {landscape: true, skyline, map}));
  assert.deepEqual(at(false, false), ALWAYS);
  assert.deepEqual(at(true, false), [...ALWAYS, "horizon", "terrain"]);
  assert.deepEqual(at(false, true), [...ALWAYS, "horizon", "map"]);
  assert.deepEqual(at(true, true), [...ALWAYS, "horizon", "terrain", "map"]);
});

function skyRoot(popovers) {
  return {
    line: null, shown: 0,
    querySelector() {
      return this.line;
    },
    appendChild(node) {
      node.remove = () => {
        this.line = null;
      };
      if (popovers) {
        node.togglePopover = (on) => {
          this.shown += on ? 1 : 0;
        };
      }
      this.line = node;
      return node;
    },
  };
}

test("the map line comes with the map, stays one line and goes with it", () => {
  page();
  const root = skyRoot(true);
  showMapLine(root, false);
  assert.equal(root.line, null, "a sky without a map gets no line");
  showMapLine(root, true);
  const {line} = root;
  showMapLine(root, true);
  assert.equal(root.line, line, "one line, however often the sky refreshes");
  assert.equal(root.shown, 2, "a sky put back shows its line again");
  showMapLine(root, false);
  assert.equal(root.line, null);
});

test("a browser without popovers still gets the map line, and the sky goes on", () => {
  page();
  const root = skyRoot(false);
  showMapLine(root, true);
  assert.equal(text(root.line), "© OpenStreetMap contributors");
});

test("the credit list is a closed Credits section that loads nothing before its first opening", async () => {
  page();
  let calls = 0;
  const list = new CreditList(() => {
    calls += 1;
    return Promise.resolve(MODULE);
  });
  assert.equal(list.node.localName, "details");
  assert.equal(list.node.getAttribute("class"), "credits");
  assert.notEqual(list.node.open, true);
  const [summary] = list.node.children;
  assert.equal(summary.localName, "summary");
  assert.equal(text(summary), "Credits");
  list.sync({landscape: true, skyline: true, map: true});
  fire(list.node, "toggle");
  await settle();
  assert.equal(calls, 0);
  assert.deepEqual(items(list.node), []);
});

test("opening the section loads the credits once and lists the shown entries, the thanks and the notice link", async () => {
  page();
  let calls = 0;
  const list = new CreditList(() => {
    calls += 1;
    return Promise.resolve(MODULE);
  });
  list.sync({landscape: false, skyline: true, map: true});
  await opened(list);
  assert.equal(list.node.open, true);
  assert.equal(calls, 1);
  assert.deepEqual(items(list.node).map((item) => item.getAttribute("data-credit")), ALWAYS);
  const [first] = items(list.node);
  for (const part of ["Role of cosmos", "Name of cosmos", "People of cosmos", "Licence of cosmos"]) {
    assert.match(text(first), new RegExp(part));
  }
  assert.deepEqual(nodes(first).filter((node) => node.getAttribute("translate") === "no").map(text), ["Name of cosmos", "People of cosmos"]);
  const links = nodes(list.node).filter((node) => node.localName === "a");
  for (const link of links) {
    assert.equal(link.getAttribute("target"), "_blank");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
  }
  assert.equal(links.at(-1).getAttribute("href"), MODULE.NOTICE_URL);
  assert.ok(links.some((link) => link.getAttribute("href") === "https://example.org/stars/licence" && text(link) === "Licence of stars"));
  const land = items(list.node).find((item) => item.getAttribute("data-credit") === "land");
  assert.match(text(land), /Licence of land/);
  assert.deepEqual(nodes(land).filter((node) => node.localName === "a").map((link) => link.getAttribute("href")), ["https://example.org/land"]);
  for (const thanks of THANKS) {
    assert.ok(links.some((link) => link.getAttribute("href") === thanks.url && text(link) === thanks.name));
    assert.match(text(list.node), new RegExp(thanks.people));
  }
  assert.match(text(list.node), /With thanks/);
  list.sync({landscape: true, skyline: true, map: false});
  assert.deepEqual(items(list.node).map((item) => item.getAttribute("data-credit")), [...ALWAYS, "horizon", "terrain"]);
  const terrain = items(list.node).at(-1);
  const notices = nodes(terrain).filter((node) => node.localName === "ul");
  assert.equal(notices.length, 1);
  assert.equal(notices[0].getAttribute("lang"), "en");
  assert.equal(notices[0].getAttribute("translate"), "no");
  assert.deepEqual(notices[0].children.map(text), NOTICES);
  list.node.open = false;
  fire(list.node, "toggle");
  await opened(list);
  assert.equal(calls, 1);
});

test("the source of the weather on the page stands in the list once it is known, and follows a new source", async (t) => {
  page();
  t.after(() => delete globalThis.weather);
  const source = (name) => ({state: {credit: name, creditUrl: `https://example.org/${name}`, licence: `Licence of ${name}`, licenceUrl: `https://example.org/${name}/licence`}});
  const weather = (list) => items(list.node).filter((item) => item.getAttribute("data-credit") === "weather");
  const hrefs = (item) => nodes(item).filter((node) => node.localName === "a").map((link) => link.getAttribute("href"));
  const list = new CreditList(() => Promise.resolve(MODULE));
  globalThis.weather = {state: {credit: null, creditUrl: null, licence: null, licenceUrl: null}};
  await opened(list);
  assert.deepEqual(weather(list), []);
  for (const name of ["first", "second"]) {
    globalThis.weather = source(name);
    await opened(list);
    const [item, ...more] = weather(list);
    assert.equal(more.length, 0);
    assert.match(text(item), /adapted/);
    assert.deepEqual(hrefs(item), [`https://example.org/${name}`, `https://example.org/${name}/licence`]);
    const remark = nodes(item).filter((node) => node.localName === "span" && text(node) === "adapted");
    assert.deepEqual(remark.map((node) => node.getAttribute("translate")), [null], "the remark can be translated, the name cannot");
  }
});

test("a frame of another site that is named weather leaves the list and its page as they are", async (t) => {
  page();
  t.after(() => delete globalThis.weather);
  globalThis.weather = {
    get window() {
      return this;
    },
    get state() {
      throw new DOMException("Blocked a frame from accessing a cross-origin frame.", "SecurityError");
    },
  };
  const list = new CreditList(() => Promise.resolve(MODULE));
  await opened(list);
  assert.ok(items(list.node).length > 0);
  assert.deepEqual(items(list.node).filter((item) => item.getAttribute("data-credit") === "weather"), []);
});

test("a rejected loader shows the failure text, warns and is tried again on the next opening", async (t) => {
  page();
  const warn = t.mock.method(console, "warn", () => null);
  let calls = 0;
  const list = new CreditList(() => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error("HTTP 404")) : Promise.resolve(MODULE);
  });
  await opened(list);
  assert.match(text(list.node), new RegExp(FAILED));
  assert.deepEqual(items(list.node), []);
  assert.equal(warn.mock.callCount(), 1);
  list.node.open = false;
  fire(list.node, "toggle");
  await settle();
  assert.equal(calls, 1);
  await opened(list);
  assert.equal(calls, 2);
  assert.doesNotMatch(text(list.node), new RegExp(FAILED));
  assert.deepEqual(items(list.node).map((item) => item.getAttribute("data-credit")), ALWAYS);
});
