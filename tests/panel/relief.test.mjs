import {test} from "node:test";
import assert from "node:assert/strict";
import {withRidges} from "../fixtures/ridges.mjs";
import {skyOn, touch, until} from "../fixtures/stage.mjs";

withRidges();

const HILLY = {latitude: "52.5", longitude: "13.4", time: "2026-06-21T11:10:00Z", mode: "full", tiles: "/tiles", skyline: "on"};
const STEPS = Object.fromEntries(["1", "1.5", "2", "2.5", "3"].map((step) => [step, `Draw the hills ${step}×`]));

async function hilly() {
  const page = await skyOn();
  const {sky, ink} = page;
  const {fills} = await import("../fixtures/canvas.mjs");
  const crest = () => {
    ink.log.length = 0;
    sky.refresh();
    const [far] = fills(ink.log).filter(({shapes}) => shapes.some((spots) => spots.length > 300));
    return far ? sky.view.horizon * window.innerHeight - Math.min(...far.shapes[0].map(({y}) => y)) : 0;
  };
  Object.entries(HILLY).forEach(([name, value]) => sky.setAttribute(name, value));
  await until(crest);
  return {...page, crest};
}

test("the setting relief raises the drawn hills, as an attribute of the page and as the choice of the visitor", async () => {
  const {sky, crest} = await hilly();
  const plain = crest();
  assert.ok(plain > 0);
  assert.equal(sky.settings.relief, "1", "the true height until somebody chooses");
  const {paints} = sky;
  sky.setAttribute("relief", "2");
  sky.constructor.observedAttributes.filter((name) => name === "relief").forEach((name) => sky.attributeChangedCallback(name));
  assert.ok(sky.paints > paints, "the browser calls back on a new height, and it is drawn at once");
  assert.equal(sky.settings.relief, "2");
  assert.ok(Math.abs(crest() / plain - 2) < 0.05, "twice as high");
  globalThis.cosmos.settings = {relief: 3};
  assert.equal(sky.settings.relief, "3", "the visitor wins, with a number too");
  assert.ok(Math.abs(crest() / plain - 3) < 0.1);
  for (const wrong of ["0.5", "4", 4, "high", ["2"], Object.create(null), null]) {
    sky.settings = {relief: wrong};
    assert.equal(sky.settings.relief, "3", "no height, so the last one stays");
  }
  sky.settings = {relief: "1"};
  assert.equal(crest(), plain);
});

test("the settings offer the heights only while hills are drawn, and each key sets its own", async () => {
  const {sky, button} = await hilly();
  await globalThis.cosmos.open();
  const offered = () => Object.values(STEPS).filter((name) => !button(name).hidden).length;
  for (const [step, label] of Object.entries(STEPS)) {
    touch(button(label), "click");
    assert.equal(sky.settings.relief, step);
    assert.deepEqual(Object.values(STEPS).filter((name) => button(name).getAttribute("aria-pressed") === "true"), [label]);
  }
  for (const [name, off] of [["skyline", "off"], ["horizon", "off"]]) {
    sky.settings = {skyline: "on", horizon: "on"};
    assert.equal(offered(), 5);
    sky.settings = {[name]: off};
    assert.equal(offered(), 0, `no hills with ${name} ${off}`);
  }
  sky.settings = {skyline: "on", horizon: "on"};
  sky.removeAttribute("tiles");
  sky.refresh();
  assert.equal(offered(), 0, "no hills without a tile service");
});
