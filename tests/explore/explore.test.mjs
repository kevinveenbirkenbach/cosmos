import {test} from "node:test";
import assert from "node:assert/strict";
import {browser} from "../fixtures/browser.mjs";
import {Explorer} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/explore/explore.js";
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
