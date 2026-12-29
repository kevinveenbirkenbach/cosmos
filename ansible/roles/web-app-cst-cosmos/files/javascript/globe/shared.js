// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {LAND as COARSE, gridOf, subsolar} from "../astro/astro.js";
import {MINUTE} from "../astro/math.js";
import {DATA} from "../upstream/data.js";
import {Later, lateFrom, watchSky} from "../dom.js";
import {GLOBE, globeMarks, globeTable, repaintDelay, shade, sunView, turn} from "./model.js";

const late = lateFrom(import.meta.url);
const TURN_EDGE = 128;
const renders = new Map();
const members = new Map();
const plans = new Map();
const hooks = new Map();
const pending = new Set();
const entered = new WeakSet();
let bound = null;
let watching = false;
let flushing = false;
let timer = 0;
let frame = 0;
let coarse = null;
const gridIn = ({cells, width, height, depth}) => gridOf(cells, width, height, depth);
const fineLand = new Later("the fine land of the globe", () => late("../upstream/land.js").then(({LAND}) => gridIn(LAND)), () => renders.forEach((render) => render.edge > GLOBE.fine && dirty(render)), schedule);
const cityLights = new Later("the city lights of the globe", () => late("../upstream/lights.js").then(({LIGHTS}) => gridIn(LIGHTS)), () => renders.forEach(dirty), schedule);

function still() {
  return Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function hidden() {
  return document.visibilityState === "hidden";
}

function bind() {
  if (bound === document) {
    return;
  }
  bound = document;
  [renders, members, plans, hooks, pending].forEach((store) => store.clear());
  timer = 0;
  frame = 0;
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("cosmos:change", refreshAll);
  if (!watching) {
    watching = true;
    watchSky(refreshAll);
  }
}

function refreshAll() {
  if (bound === document) {
    hooks.forEach(({refresh}) => refresh());
  }
}

function onVisibility() {
  if (hidden()) {
    stop();
    renders.forEach((render) => (render.turning = null));
    return;
  }
  renders.forEach(paint);
  schedule();
}

function landFor(edge) {
  if (!coarse) {
    coarse = gridOf(DATA.land, COARSE.width, COARSE.height, 1);
  }
  return edge > GLOBE.fine && fineLand.ask() ? fineLand.module : coarse;
}

function paint(render) {
  if (!render.globes.size || hidden()) {
    return;
  }
  const ms = render.time === null ? Date.now() : render.time;
  let edge = Math.max(...[...render.globes].map((globe) => plans.get(globe).edge));
  let center = render.view === "sun" ? sunView(ms) : render.center;
  if (render.turning) {
    const share = (performance.now() - render.turning.start) / GLOBE.turn;
    if (share >= 1) {
      render.turning = null;
    } else {
      center = turn(render.turning.from, center, share);
      edge = Math.min(edge, TURN_EDGE);
    }
  }
  const land = landFor(edge);
  const lights = cityLights.ask();
  const made = render.made;
  if (!made || made.edge !== edge || made.land !== land || made.lights !== lights || made.latitude !== center.latitude || made.longitude !== center.longitude) {
    render.table = globeTable(edge, center, {land, lights});
    render.made = {edge, land, lights, latitude: center.latitude, longitude: center.longitude};
  }
  if (!render.canvas) {
    render.canvas = document.createElement("canvas");
  }
  const canvas = render.canvas;
  if (canvas.width !== edge) {
    canvas.width = edge;
    canvas.height = edge;
  }
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const image = context.createImageData(edge, edge);
  shade(render.table, subsolar(ms), image.data);
  context.putImageData(image, 0, 0);
  render.painted = Date.now();
  render.edge = edge;
  const marks = globeMarks(ms, {...center, view: render.turning ? "sun" : render.view});
  render.globes.forEach((globe) => hooks.get(globe).show(canvas, marks));
}

function stop() {
  if (timer) {
    window.clearTimeout(timer);
    timer = 0;
  }
  if (frame) {
    window.cancelAnimationFrame(frame);
    frame = 0;
  }
}

function lacking({edge}) {
  return cityLights.failed || (edge > GLOBE.fine && fineLand.failed);
}

function dueAt(render) {
  if (render.painted > Date.now()) {
    return 0;
  }
  if (render.painted && lacking(render)) {
    return render.painted + MINUTE;
  }
  return render.painted && render.time === null ? render.painted + repaintDelay(render.edge) : Infinity;
}

function schedule() {
  stop();
  if (hidden()) {
    return;
  }
  const due = Math.min(...[...renders.values()].map(dueAt));
  if (due < Infinity) {
    timer = window.setTimeout(tick, Math.max(0, due - Date.now()));
  }
  if ([...renders.values()].some((render) => render.turning)) {
    frame = window.requestAnimationFrame(step);
  }
}

function tick() {
  timer = 0;
  const now = Date.now();
  renders.forEach((render) => {
    if (dueAt(render) <= now) {
      paint(render);
    }
  });
  schedule();
}

function step() {
  frame = 0;
  renders.forEach((render) => {
    if (render.turning) {
      paint(render);
    }
  });
  schedule();
}

function flush() {
  flushing = false;
  const due = [...pending];
  pending.clear();
  due.forEach(paint);
  schedule();
}

function dirty(render) {
  pending.add(render);
  if (!flushing) {
    flushing = true;
    queueMicrotask(flush);
  }
}

function leave(globe) {
  const render = members.get(globe);
  members.delete(globe);
  plans.delete(globe);
  if (!render) {
    return;
  }
  render.globes.delete(globe);
  if (!render.globes.size) {
    renders.delete(render.key);
    pending.delete(render);
    schedule();
  }
}

/**
 * Args:
 *   globe: the element that joins the stage.
 *   calls: {refresh} re-evaluates the element, {show(canvas, marks)} copies the shaded disc and draws its marks.
 */
export function connectGlobe(globe, calls) {
  bind();
  hooks.set(globe, calls);
}

export function disconnectGlobe(globe) {
  leave(globe);
  hooks.delete(globe);
}

function openRender(key, globe, plan, before) {
  const ms = plan.time === null ? Date.now() : plan.time;
  const entering = !entered.has(globe) && plan.view === "place" && !still() ? {start: performance.now(), from: sunView(ms)} : null;
  const render = {key, view: plan.view, center: {latitude: plan.latitude, longitude: plan.longitude}, time: plan.time, globes: new Set(), canvas: null, table: null, made: null, painted: 0, edge: 0, turning: before?.turning ? {...before.turning} : entering};
  renders.set(key, render);
  return render;
}

/**
 * Args:
 *   globe: a connected element.
 *   plan: {view, latitude, longitude, time, edge, size}, time a fixed instant in ms or null, edge the backing edge in device pixels; null leaves the stage.
 */
export function placeGlobe(globe, plan) {
  if (!plan || !hooks.has(globe)) {
    leave(globe);
    return;
  }
  const key = plan.view === "sun" ? `sun ${plan.time}` : `place ${plan.latitude} ${plan.longitude} ${plan.time}`;
  const before = members.get(globe);
  const was = plans.get(globe);
  const render = renders.has(key) ? renders.get(key) : openRender(key, globe, plan, before);
  if (before !== render) {
    leave(globe);
    render.globes.add(globe);
    members.set(globe, render);
  }
  plans.set(globe, plan);
  entered.add(globe);
  if (before !== render || was.edge !== plan.edge || was.size !== plan.size) {
    dirty(render);
  }
}
