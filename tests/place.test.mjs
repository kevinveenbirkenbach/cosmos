import {mock, test} from "node:test";
import assert from "node:assert/strict";
import {stage, sun} from "../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {DATA} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {browser, load} from "./fixtures/browser.mjs";

const MUNICH = {latitude: 48.1374, longitude: 11.5755};
const BERLIN = {latitude: "52.5249", longitude: "13.4051"};
const SYDNEY = {latitude: -33.8688, longitude: 151.2093};
const NOON = "2026-06-21T11:00:00Z";
const FORGET = "Forget the precise location and use the timezone";
const LOCATE = "Use the precise location of this device";
const [ZONE_LATITUDE, ZONE_LONGITUDE] = DATA.zones["Europe/Berlin"];
let timeZone = "";
mock.method(Intl.DateTimeFormat.prototype, "resolvedOptions", () => ({timeZone}));

async function skyIn({zone, gps = null, config = {}, attributes = {}}) {
  timeZone = zone;
  const page = await load(browser({gps, config}));
  const [sky] = page.body.children;
  for (const [name, value] of Object.entries(attributes)) {
    set(sky, name, value);
  }
  page.events.length = 0;
  return {sky, root: page.root, events: page.events};
}

function set(sky, name, value) {
  sky.setAttribute(name, value);
  sky.attributeChangedCallback(name);
}

function where({place, latitude, longitude}) {
  return {place, latitude, longitude};
}

function changes(events) {
  return events.filter(({type}) => type === "cosmos:change").map(({detail}) => where(detail));
}

function nodes(node) {
  return [node, ...(node?.children ?? []).flatMap(nodes)];
}

function click(sky, label) {
  const button = nodes(sky.shadowRoot).find((node) => node.getAttribute?.("aria-label") === label);
  button.listeners.filter(([type]) => type === "click").forEach(([, run]) => run());
}

function store(text) {
  const kept = new Map(text ? [["cosmos-place", text]] : []);
  globalThis.localStorage = {getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key)};
  return kept;
}

function reconnect(sky) {
  detached(sky);
  sky.isConnected = true;
  sky.connectedCallback();
}

function questions() {
  const asked = [];
  navigator.geolocation.getCurrentPosition = (...answers) => asked.push(answers);
  return asked;
}

function says(sky, text) {
  return nodes(sky.shadowRoot).some((node) => node.getAttribute?.("role") === "status" && node.textContent?.includes(text));
}

function sunrise(latitude, longitude, from) {
  let [low, high] = [Date.parse(from), Date.parse(from) + 6 * 3600000];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    [low, high] = sun(middle, latitude, longitude).alt < 0 ? [middle, high] : [low, middle];
  }
  return high;
}

test("an attribute place publishes latitude and longitude at 0.1 beside the place label", async () => {
  const {sky} = await skyIn({zone: "Europe/Berlin", attributes: {latitude: "52.5200", longitude: "13.4050"}});
  assert.deepEqual(where(sky.settings), {place: "attribute", latitude: 52.5, longitude: 13.4});
});

test("a GPS position publishes at 0.1 while place stays the gps label", async () => {
  const {sky} = await skyIn({zone: "Europe/Berlin", gps: MUNICH});
  assert.deepEqual(where(sky.settings), {place: "gps", latitude: 48.1, longitude: 11.6});
});

test("an unknown place publishes null for both coordinates, never 0, 0", async () => {
  const {sky} = await skyIn({zone: "Etc/UTC"});
  assert.deepEqual(where(sky.settings), {place: "none", latitude: null, longitude: null});
});

test("without precision no published coordinate carries more than one decimal, for every source", async () => {
  const cases = [
    [{zone: "Europe/Berlin", attributes: BERLIN}, "attribute"],
    [{zone: "Europe/Berlin", gps: MUNICH}, "gps"],
    [{zone: "Europe/Berlin"}, "timezone"],
    [{zone: "Etc/UTC", config: MUNICH}, "default"],
  ];
  for (const [options, place] of cases) {
    const {sky} = await skyIn(options);
    const {latitude, longitude} = sky.settings;
    assert.equal(sky.settings.place, place);
    for (const value of [latitude, longitude]) {
      assert.equal(typeof value, "number", `${place} publishes a number`);
      assert.match(String(value), /^-?\d+(\.\d)?$/, `${place} publishes ${value}`);
    }
  }
});

test("precision 0.01 publishes the GPS place as cosmos keeps it", async () => {
  const {sky} = await skyIn({zone: "Europe/Berlin", gps: MUNICH, config: {precision: "0.01"}});
  assert.equal(sky.getAttribute("precision"), "0.01");
  assert.deepEqual(where(sky.settings), {place: "gps", latitude: 48.14, longitude: 11.58});
});

test("precision exact publishes an attribute place as set and the GPS place at 0.01", async () => {
  const pinned = await skyIn({zone: "Europe/Berlin", attributes: {...BERLIN, precision: "exact"}});
  assert.deepEqual(where(pinned.sky.settings), {place: "attribute", latitude: 52.5249, longitude: 13.4051});
  const located = await skyIn({zone: "Europe/Berlin", gps: MUNICH, attributes: {precision: "exact"}});
  assert.deepEqual(where(located.sky.settings), {place: "gps", latitude: 48.14, longitude: 11.58});
});

test("precision no-gps publishes a GPS place as the timezone place, else the default, and an attribute place at 0.1", async () => {
  const zoned = await skyIn({zone: "Europe/Berlin", gps: MUNICH, attributes: {precision: "no-gps"}});
  assert.deepEqual(where(zoned.sky.settings), {place: "gps", latitude: ZONE_LATITUDE, longitude: ZONE_LONGITUDE});
  const fallen = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: SYDNEY, attributes: {precision: "no-gps"}});
  assert.deepEqual(where(fallen.sky.settings), {place: "gps", latitude: -33.9, longitude: 151.2});
  const pinned = await skyIn({zone: "Europe/Berlin", gps: MUNICH, attributes: {...BERLIN, precision: "no-gps"}});
  assert.deepEqual(where(pinned.sky.settings), {place: "attribute", latitude: 52.5, longitude: 13.4});
});

test("precision no-gps with a GPS place, the UTC timezone and no default publishes null while place stays gps", async () => {
  const {sky} = await skyIn({zone: "Etc/UTC", gps: MUNICH, attributes: {precision: "no-gps"}});
  assert.deepEqual(where(sky.settings), {place: "gps", latitude: null, longitude: null});
});

test("an unknown precision publishes like 0.1", async () => {
  for (const precision of ["5", "", "0.001", "EXACT", "constructor", "toString"]) {
    const pinned = await skyIn({zone: "Europe/Berlin", attributes: {...BERLIN, precision}});
    assert.deepEqual(where(pinned.sky.settings), {place: "attribute", latitude: 52.5, longitude: 13.4}, `precision "${precision}"`);
    const located = await skyIn({zone: "Europe/Berlin", gps: MUNICH, attributes: {precision}});
    assert.deepEqual(where(located.sky.settings), {place: "gps", latitude: 48.1, longitude: 11.6}, `precision "${precision}"`);
  }
});

test("the precision is a page setting: the panel offers no control for it and the cookie never holds it", async () => {
  const {sky} = await skyIn({zone: "Europe/Berlin", attributes: {...BERLIN, precision: "exact"}});
  sky.settings = {precision: "0.1", mode: "colors"};
  assert.match(document.cookie, /^cosmos=mode=colors;/);
  assert.doesNotMatch(document.cookie, /precision|exact|no-gps|52\.|13\./);
  assert.deepEqual(where(sky.settings), {place: "attribute", latitude: 52.5249, longitude: 13.4051}, "the settings setter leaves the attribute in charge");
  await sky.open();
  const texts = nodes(sky.shadowRoot).flatMap((node) => (typeof node === "string" ? [node] : [...node.attributes.values()]));
  assert.ok(texts.some((text) => /precise location/.test(text)), "the panel was walked");
  assert.deepEqual(texts.filter((text) => /precision|exact|no-gps/i.test(text)), []);
});

test("a latitude change to another cell fires exactly one cosmos:change with the new coordinates, a change inside the cell none", async () => {
  const {sky, root, events} = await skyIn({zone: "Europe/Berlin", config: {mode: "colors"}, attributes: {time: NOON, latitude: "52.52", longitude: "13.405"}});
  assert.equal(root.getAttribute("data-cosmos-stage"), "day");
  set(sky, "latitude", "52.71");
  assert.equal(root.getAttribute("data-cosmos-stage"), "day");
  assert.deepEqual(changes(events), [{place: "attribute", latitude: 52.7, longitude: 13.4}]);
  set(sky, "latitude", "52.74");
  assert.deepEqual(changes(events), [{place: "attribute", latitude: 52.7, longitude: 13.4}], "a change inside the cell fires none");
});

function detached(sky) {
  sky.isConnected = false;
  sky.disconnectedCallback();
}

async function changeWhileDetached(name, value) {
  const {sky, events} = await skyIn({zone: "Europe/Berlin", config: {mode: "colors"}, attributes: {time: NOON, latitude: "52.52", longitude: "13.405"}});
  detached(sky);
  set(sky, name, value);
  assert.deepEqual(changes(events), [], "nothing fires while detached");
  sky.isConnected = true;
  sky.connectedCallback();
  return changes(events);
}

test("a latitude change while detached to another cell fires exactly one cosmos:change at reconnect with the new coordinates", async () => {
  assert.deepEqual(await changeWhileDetached("latitude", "52.71"), [{place: "attribute", latitude: 52.7, longitude: 13.4}]);
});

test("a precision change while detached fires no cosmos:change at reconnect", async () => {
  assert.deepEqual(await changeWhileDetached("precision", "0.01"), []);
});

test("an element upgraded with its attributes in place fires one change at connect, carrying what it publishes", async () => {
  const {sky, events} = await skyIn({zone: "Etc/UTC", config: {mode: "colors"}});
  const upgraded = new sky.constructor();
  upgraded.isConnected = true;
  for (const [name, value] of Object.entries({mode: "colors", time: NOON, latitude: "52.52", longitude: "13.405", precision: "exact"})) {
    set(upgraded, name, value);
  }
  assert.deepEqual(changes(events), [], "attribute callbacks before connectedCallback stay silent");
  upgraded.connectedCallback();
  assert.deepEqual(changes(events), [{place: "attribute", latitude: 52.52, longitude: 13.405}]);
});

test("a precision change fires no event yet keeps the next latitude change comparing against what is published now", async () => {
  const {sky, events} = await skyIn({zone: "Europe/Berlin", config: {mode: "colors"}, attributes: {time: NOON, latitude: "52.52", longitude: "13.4"}});
  assert.ok(sky.constructor.observedAttributes.includes("precision"), "the browser calls back on a precision change");
  set(sky, "precision", "0.01");
  assert.deepEqual(changes(events), [], "a precision change is no trigger of decision 4");
  set(sky, "latitude", "52.50");
  assert.deepEqual(changes(events), [{place: "attribute", latitude: 52.5, longitude: 13.4}]);
});

test("a change inside the cell that moves the sky into another stage fires only the stage event, with unchanged coordinates", async () => {
  const time = new Date(sunrise(52.52, 13.4, "2026-06-21T00:00:00Z")).toISOString();
  const {sky, root, events} = await skyIn({zone: "Europe/Berlin", config: {mode: "colors"}, attributes: {time, latitude: "52.52", longitude: "13.44"}});
  assert.equal(root.getAttribute("data-cosmos-stage"), "golden");
  set(sky, "longitude", "13.36");
  assert.equal(root.getAttribute("data-cosmos-stage"), stage(sun(Date.parse(time), 52.52, 13.36).alt));
  assert.equal(root.getAttribute("data-cosmos-stage"), "civil");
  assert.deepEqual(changes(events), [{place: "attribute", latitude: 52.5, longitude: 13.4}]);
});

test("forgetting a GPS place fires the stage event first and then its own change, both with the fallback place", async () => {
  const {sky, root, events} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", ...SYDNEY}, attributes: {time: NOON}});
  assert.equal(root.getAttribute("data-cosmos-stage"), "day");
  await sky.open();
  click(sky, FORGET);
  assert.equal(root.getAttribute("data-cosmos-stage"), "night");
  const fallback = {place: "default", latitude: -33.9, longitude: 151.2};
  assert.deepEqual(changes(events), [fallback, fallback]);
});

test("a forgotten GPS place stays forgotten at the next connect while the browser permission stays granted", async () => {
  const {sky} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", ...SYDNEY}});
  const kept = store();
  await sky.open();
  click(sky, FORGET);
  reconnect(sky);
  await new Promise((settle) => setImmediate(settle));
  assert.equal(sky.settings.place, "default");
  assert.deepEqual([...kept], [["cosmos-place", "null"]]);
});

test("an answer of the browser that comes after Forget changes nothing", async () => {
  const {sky, events} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", ...SYDNEY}});
  const asked = questions();
  await sky.open();
  click(sky, LOCATE);
  click(sky, FORGET);
  const before = events.length;
  const [[found, failed]] = asked;
  found({coords: MUNICH});
  failed({code: 3});
  assert.equal(sky.settings.place, "default");
  assert.equal(events.length, before);
  click(sky, LOCATE);
  asked[1][0]({coords: MUNICH});
  assert.equal(sky.settings.place, "gps", "the next question counts again");
});

for (const first of ["answer", "news"]) {
  test(`an answer of the browser that comes after Forget in another tab changes nothing when the ${first} is here first`, async () => {
    const {sky} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", ...SYDNEY}});
    const kept = store(JSON.stringify(MUNICH));
    const heard = [];
    window.addEventListener = (type, run) => type === "storage" && heard.push(run);
    reconnect(sky);
    const asked = questions();
    await sky.open();
    click(sky, LOCATE);
    assert.ok(says(sky, "Asking this device"));
    kept.set("cosmos-place", "null");
    const steps = {answer: () => asked[0][0]({coords: MUNICH}), news: () => heard.forEach((run) => run({key: "cosmos-place"}))};
    steps[first]();
    assert.deepEqual([sky.settings.place, says(sky, "Asking this device")], ["default", false]);
    Object.values(steps).forEach((step) => step());
    assert.deepEqual([sky.settings.place, kept.get("cosmos-place")], ["default", "null"]);
    click(sky, LOCATE);
    asked[1][0]({coords: MUNICH});
    assert.equal(sky.settings.place, "gps", "the next question counts again");
  });
}

test("a press on Location counts although the browser tells of the granted permission later", async () => {
  const {sky} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", ...SYDNEY}});
  store();
  const asked = questions();
  const permission = {};
  navigator.permissions.query = () => new Promise((settle) => (permission.tell = settle));
  reconnect(sky);
  await sky.open();
  click(sky, LOCATE);
  permission.tell({state: "granted"});
  await new Promise((settle) => setImmediate(settle));
  asked[0][0]({coords: MUNICH});
  assert.deepEqual([asked.length, sky.settings.place, says(sky, "Asking this device")], [1, "gps", false]);
});

test("two presses on Location keep the word that the page sets the place itself", async () => {
  const {sky} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors"}, attributes: BERLIN});
  store();
  const asked = questions();
  await sky.open();
  click(sky, LOCATE);
  click(sky, LOCATE);
  asked.forEach(([found]) => found({coords: MUNICH}));
  assert.ok(says(sky, "This page sets the place"));
});

test("forgetting a GPS place under no-gps fires its change with the fallback place while the published coordinates stay the same", async () => {
  const {sky, events} = await skyIn({zone: "Etc/UTC", gps: MUNICH, config: {mode: "colors", latitude: 52.52, longitude: 13.405}, attributes: {time: NOON, precision: "no-gps"}});
  assert.deepEqual(where(sky.settings), {place: "gps", latitude: 52.5, longitude: 13.4});
  await sky.open();
  click(sky, FORGET);
  assert.deepEqual(changes(events), [{place: "default", latitude: 52.5, longitude: 13.4}]);
});

test("a refresh asks for the timezone once and follows a new one", async () => {
  const {sky} = await skyIn({zone: "Europe/Berlin", attributes: {mode: "colors"}});
  const {mock: lookups} = Intl.DateTimeFormat.prototype.resolvedOptions;
  const before = lookups.callCount();
  sky.refresh();
  assert.equal(lookups.callCount() - before, 1);
  assert.equal(sky.settings.latitude, 52.5);
  timeZone = "Australia/Sydney";
  sky.refresh();
  assert.equal(sky.settings.latitude, -33.9);
  timeZone = "Europe/Berlin";
  assert.equal(sky.settings.latitude, 52.5, "whoever asks gets the timezone of now, without a refresh");
});
