import {test} from "node:test";
import assert from "node:assert/strict";
import {browser} from "../fixtures/browser.mjs";
import {stage, touch} from "../fixtures/stage.mjs";
import {Explorer} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/explore/explore.js";
import {Phone} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/explore/phone.js";
import {EXPLORE, Waiting} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import * as cosmos from "../../ansible/roles/web-app-cst-cosmos/files/javascript/cosmos.mjs";

const view = {azimuth: 180, altitude: 10, fov: 90};

test("a drag turns the view by its length in degrees and grabs the sky", () => {
  const scale = 800 / view.fov;
  const turned = cosmos.dragView(view, 800, 0, scale, "on");
  assert.equal(turned.azimuth, 90);
  assert.equal(cosmos.dragView(view, -800 * 2, 0, scale, "on").azimuth, 0);
  assert.equal(cosmos.dragView(view, 0, 20 * scale, scale, "on").altitude, 30);
});

test("the altitude stops near the ground with the horizon on and reaches the nadir with it off", () => {
  assert.equal(cosmos.dragView(view, 0, -500, 1, "on").altitude, -20);
  assert.equal(cosmos.dragView(view, 0, -500, 1, "off").altitude, -90);
  assert.equal(cosmos.dragView(view, 0, 500, 1, "off").altitude, 90);
});

test("zoom keeps the field of view between 20 and 180 degrees", () => {
  assert.equal(cosmos.zoomView(view, 0.5).fov, 45);
  assert.equal(cosmos.zoomView(view, 0.01).fov, 20);
  assert.equal(cosmos.zoomView(view, 100).fov, 180);
});

test("the explore hotkey parses like the panel hotkey", () => {
  const hotkey = cosmos.parseHotkey("alt+shift+x");
  assert.deepEqual(hotkey, {key: "x", alt: true, shift: true, ctrl: false, meta: false});
  assert.ok(cosmos.pressed(hotkey, {code: "KeyX", altKey: true, shiftKey: true, ctrlKey: false, metaKey: false}));
  assert.ok(cosmos.pressed(cosmos.parseHotkey("ctrl+alt+e"), {code: "KeyE", altKey: true, ctrlKey: true, shiftKey: false, metaKey: false}));
});

test("the horizon switch round-trips through the preference cookie", () => {
  const cookie = cosmos.prefsCookie({mode: "full", horizon: "off"}, "", false);
  assert.deepEqual(cosmos.readPrefs(cookie.split(";")[0]), {mode: "full", horizon: "off"});
  assert.deepEqual(cosmos.readPrefs("cosmos=horizon=sideways"), {});
});

test("while exploring the sky has a role and a name, and gives back what the page had set", () => {
  browser();
  for (const own of [{}, {"aria-label": "Night over Mia's garden"}]) {
    const host = document.createElement("div");
    Object.entries(own).forEach(([name, value]) => host.setAttribute(name, value));
    const explorer = new Explorer(host, view, {horizon: () => "on"});
    assert.equal(host.getAttribute("role"), "application");
    assert.ok(host.getAttribute("aria-label"));
    if (own["aria-label"]) {
      assert.equal(host.getAttribute("aria-label"), own["aria-label"], "the name the page gave stays");
    }
    explorer.stop();
    assert.deepEqual(Object.fromEntries(host.attributes), own);
  }
});

const FROM = {azimuth: 180, altitude: 30};

async function exploring() {
  const page = await stage();
  const host = page.create("div");
  const heard = {taps: [], left: 0, waits: 0, floor: "off"};
  const hooks = {
    horizon: () => heard.floor, steer: () => null, tap: (...tap) => heard.taps.push(tap), busy: () => false, leave: () => (heard.left += 1), wait: () => (heard.waits += 1),
  };
  return {page, host, heard, hooks, controls: new Explorer(host, FROM, hooks)};
}

const finger = (host, pointerId) => (type, clientX, clientY) => touch(host, `pointer${type}`, {pointerId, clientX, clientY, pointerType: "touch"});

test("a finger that trembles picks the star under it, one that travels turns the sky and picks nothing", async () => {
  const {host, heard, controls} = await exploring();
  const tip = finger(host, 1);
  tip("down", 400, 300);
  tip("move", 402, 301);
  tip("up", 402, 301);
  assert.deepEqual(heard.taps, [[402, 301, "touch"]]);
  const before = controls.view.azimuth;
  tip("down", 400, 300);
  tip("move", 500, 300);
  tip("move", 401, 300);
  assert.notEqual(controls.view.azimuth, before);
  tip("up", 400, 300);
  assert.equal(heard.taps.length, 1, "a way back to the start makes no tap of a drag");
});

test("each arrow key turns the sky its own way only, and plus and minus undo each other", async () => {
  const {host, controls} = await exploring();
  const change = (key) => {
    const {azimuth, altitude, fov} = controls.view;
    const {prevented} = touch(host, "keydown", {key});
    return [controls.view.azimuth - azimuth, controls.view.altitude - altitude, controls.view.fov - fov].map(Math.sign).concat(prevented);
  };
  assert.deepEqual(change("ArrowRight"), [1, 0, 0, true]);
  assert.deepEqual(change("ArrowLeft"), [-1, 0, 0, true]);
  assert.deepEqual(change("ArrowUp"), [0, 1, 0, true]);
  assert.deepEqual(change("ArrowDown"), [0, -1, 0, true]);
  assert.deepEqual(change("+"), [0, 0, -1, true]);
  assert.deepEqual(change("-"), [0, 0, 1, true]);
  assert.ok(Math.abs(controls.view.fov - EXPLORE.fov) < 1e-9);
  assert.deepEqual({...controls.view, fov: EXPLORE.fov}, {...EXPLORE, ...FROM});
  assert.deepEqual(change("a"), [0, 0, 0, false], "every other key belongs to the page");
});

test("two fingers zoom by as much as their distance grows, wherever they lie, and a finger the system takes away is gone", async () => {
  for (const [left, top, across, down] of [[300, 450, 100, 0], [300, 450, 0, 100], [20, 30, 60, 80]]) {
    const {host, heard, controls} = await exploring();
    const [first, second] = [finger(host, 1), finger(host, 2)];
    const {fov} = controls.view;
    first("down", left, top);
    second("down", left + across, top + down);
    second("move", left + 2 * across, top + 2 * down);
    assert.ok(Math.abs(controls.view.fov - fov / 2) < 1e-9, `twice as far apart shows half as much, not ${controls.view.fov} of ${fov}`);
    second("cancel", left, top);
    const {azimuth} = controls.view;
    first("move", left + 50, top);
    assert.equal(controls.view.fov, fov / 2);
    assert.notEqual(controls.view.azimuth, azimuth, "the finger that stays turns the sky");
    first("up", left + 50, top);
    assert.deepEqual(heard.taps, []);
  }
});

test("while exploring the wheel never scrolls the page behind, only a panel longer than its window", async () => {
  const {page, host, controls, hooks} = await exploring();
  const panel = Object.assign(page.create("div"), {clientHeight: 300});
  panel.setAttribute("class", "panel");
  host.append(panel);
  controls.stop();
  for (const start of [() => new Explorer(host, FROM, hooks), () => new Waiting(FROM, hooks)]) {
    const run = start();
    const {fov} = run.view;
    panel.scrollHeight = 900;
    assert.equal(touch(panel, "wheel", {deltaY: 100}).prevented, false, "the long panel scrolls");
    assert.equal(run.view.fov, fov);
    panel.scrollHeight = 300;
    assert.equal(touch(panel, "wheel", {deltaY: 100}).prevented, true, "a short one has nothing to scroll");
    assert.equal(touch(host, "wheel", {deltaY: -100}).prevented, true);
    run.stop();
  }
});

test("before and after the controls for exploring arrive Esc leaves, the arrow keys keep the page still, and afterwards it has all its keys back", async ({mock}) => {
  mock.method(console, "warn", () => null);
  const {host, heard, hooks, controls} = await exploring();
  controls.stop();
  const free = () => ["ArrowDown", "+", "Escape"].map((key) => touch(host, "keydown", {key}).prevented);
  assert.deepEqual([free(), heard.left], [[false, false, false], 0]);
  const waiting = new Waiting(FROM, hooks);
  assert.deepEqual([free(), heard.left], [[true, false, true], 1]);
  touch(host, "click");
  assert.equal(heard.waits, 1);
  const unfit = class {
    constructor() {
      throw new TypeError("another release");
    }
  };
  assert.equal(waiting.grow(host, unfit), null);
  assert.equal(touch(host, "keydown", {key: "ArrowDown"}).prevented, true, "without controls the first ones stay");
  const grown = waiting.grow(host, Explorer);
  assert.deepEqual(grown.view, waiting.view);
  touch(host, "keydown", {key: "ArrowRight"});
  assert.notDeepEqual(grown.view, waiting.view);
  touch(host, "click");
  assert.equal(heard.waits, 1, "nobody waits any more");
  grown.stop();
  assert.deepEqual([free(), heard.left], [[false, false, false], 1]);
});

test("a ground switched on under a view that looks below it lifts the view, before and after the controls arrive", async () => {
  const {hooks, controls} = await exploring();
  for (const run of [controls, new Waiting(FROM, hooks)]) {
    run.view = cosmos.dragView(run.view, 0, -500, 1, "off");
    assert.equal(run.view.altitude, -90);
    run.clamp("on");
    assert.equal(run.view.altitude, cosmos.dragView(run.view, 0, -500, 1, "on").altitude);
  }
  assert.ok(new Waiting({azimuth: 0, altitude: -60}, hooks).view.altitude > 0, "a new view starts above the ground");
});

async function phone(answer) {
  await stage();
  Object.assign(window, {DeviceOrientationEvent: {}});
  globalThis.matchMedia = () => ({matches: true});
  globalThis.DeviceOrientationEvent = answer ? {requestPermission: () => (answer === "granted" ? Promise.resolve(answer) : Promise.reject(new Error(answer)))} : {};
  let pictures = 0;
  const held = new Phone(() => (pictures += 1));
  return {held, pictures: () => pictures, lift: (alpha, beta) => touch(null, "deviceorientation", {alpha, beta, gamma: 0})};
}

test("the sky goes after the phone the short way round, a little with each picture, and stands again once nobody follows", async () => {
  const {held, pictures, lift} = await phone();
  assert.deepEqual([held.on, held.view], [false, null]);
  lift(10, 90);
  assert.equal(held.view, null, "a phone nobody follows moves nothing");
  held.follow(true);
  lift(10, 90);
  assert.deepEqual([held.on, pictures()], [true, 1]);
  const goal = cosmos.pose(350, 100, 0);
  const gap = () => Math.abs(((held.view.azimuth - goal.azimuth + 540) % 360) - 180) + Math.abs(held.view.altitude - goal.altitude);
  const gaps = [gap()];
  assert.ok(gaps[0] > 29 && gaps[0] < 31, "north lies between the two directions");
  for (let step = 0; step < 40; step += 1) {
    lift(350, 100);
    gaps.push(gap());
  }
  assert.ok(gaps.slice(1).every((left, index) => left < gaps[index]), "each picture comes nearer");
  assert.ok(gaps[1] > 1 && gaps.at(-1) < 0.01, "not at once, but it arrives");
  held.follow(false);
  assert.deepEqual([held.on, held.view, pictures()], [false, null, 42]);
});

test("a phone is followed only where the visitor allows it and the sky still hangs in the page", async () => {
  for (const [answer, allowed] of [["granted", true], ["denied", false]]) {
    const {held} = await phone(answer);
    assert.equal(await held.permitted(), allowed, answer);
  }
  const {held} = await phone();
  const states = [];
  for (const [wanted, shown, there] of [["on", true, true], ["on", true, false], ["on", false, true], ["off", true, true], ["on", true, true]]) {
    await held.sync(wanted, shown, () => there);
    states.push(held.on);
  }
  assert.deepEqual(states, [true, false, false, false, true]);
  const unasked = [];
  for (const answer of ["denied", null]) {
    const {held: quiet} = await phone(answer);
    await quiet.sync(null, true, () => true);
    unasked.push(quiet.on);
  }
  assert.deepEqual(unasked, [false, true], "before the visitor chose, a phone that has to ask is not followed");
});
