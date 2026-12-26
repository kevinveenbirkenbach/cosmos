import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {CONSTELLATIONS} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/constellations.js";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {NAMES} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";
import {contrast, css, mix, obliquity, skyAt, star} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";
import {COLORS} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/paths.js";
import {DAY, FIGURES, Overlay, figureSet, overlaps, paintFigureNames, tintInk} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/layers.js";
import {layerPrefs} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/prefs.js";
import {lens, place} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/view.js";
import {BERLIN, NIGHT, NOON, OFF, SIZE, VIEW, draw, rgb, skyAround, strokes} from "../fixtures/canvas.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FIXTURES = join(ROOT, "tests/fixtures/constellations");
const isVertex = (vertex) => vertex.length === 3 && vertex.every(Number.isFinite) && vertex[0] >= 0 && vertex[0] < 360 && Math.abs(vertex[1]) <= 90;
const SIGHT = lens(VIEW, SIZE.width, SIZE.height);
const FIGURE_COLORS = [FIGURES.zodiac, FIGURES.line].map(css);

const key = (...numbers) => numbers.map((value) => value.toFixed(3)).join("|");
const lined = (log) => strokes(log).filter(({parts}) => parts.length);

function at(vertex, ms) {
  const spot = star(vertex, ms, BERLIN.latitude, BERLIN.longitude);
  return {...spot, ...place(SIGHT, spot.alt, spot.az)};
}

async function figured(ms, cookie) {
  let ready = null;
  const loaded = new Promise((resolve) => (ready = resolve));
  const overlay = new Overlay(() => null, () => ready());
  const prefs = layerPrefs(`cosmos=${cookie}`);
  assert.equal(overlay.layers(prefs, null, ms, BERLIN, false).figures, null, "nothing to draw before the line file arrives");
  await loaded;
  assert.equal(overlay.failed, false, "a file that arrived is not reported as missing");
  return overlay.layers(prefs, null, ms, BERLIN, false);
}

function written(anchors, taken) {
  const texts = [];
  const paint = {measureText: (text) => ({width: text.length * 6}), fillText: (text, x, y) => texts.push({text, x, y, ink: paint.fillStyle})};
  paintFigureNames(paint, anchors, taken);
  return texts;
}

test("the line file holds the 88 IAU constellations, each named and drawn with at least one line", () => {
  assert.equal(CONSTELLATIONS.length, 88);
  assert.equal(new Set(CONSTELLATIONS.map(([abbreviation]) => abbreviation)).size, 88);
  for (const [abbreviation, name, zodiac, lines] of CONSTELLATIONS) {
    assert.match(abbreviation, /^[A-Z][A-Za-z]{2}$/);
    assert.ok(name.length > 2, abbreviation);
    assert.equal(typeof zodiac, "boolean");
    assert.ok(lines.length > 0, abbreviation);
    assert.ok(lines.every((line) => line.length > 1 && line.every(isVertex)), `${abbreviation} has a polyline of [ra, dec, magnitude] vertices`);
  }
});

test("exactly twelve constellations are flagged as zodiac, each with a figure star within 10° of the ecliptic", () => {
  const degree = Math.PI / 180;
  const tilt = obliquity(0) * degree;
  const eclipticLatitude = ([ra, dec]) => Math.asin(Math.sin(dec * degree) * Math.cos(tilt) - Math.cos(dec * degree) * Math.sin(tilt) * Math.sin(ra * degree)) / degree;
  const zodiac = CONSTELLATIONS.filter(([, , flag]) => flag);
  assert.equal(zodiac.length, 12);
  for (const [abbreviation, , , lines] of zodiac) {
    assert.ok(lines.flat().some((vertex) => Math.abs(eclipticLatitude(vertex)) <= 10), abbreviation);
  }
});

test("named bright stars lie on their own figure within 0.01° of their catalogue position", () => {
  for (const name of ["Betelgeuse", "Rigel", "Regulus", "Spica", "Antares"]) {
    const index = NAMES.findIndex(([proper]) => proper === name);
    const [ra, dec, mag] = DATA.stars[index];
    const figure = CONSTELLATIONS.find(([abbreviation]) => abbreviation === NAMES[index][2]);
    const near = figure[3].flat().filter(([x, y]) => Math.abs(x - ra) <= 0.01 && Math.abs(y - dec) <= 0.01);
    assert.ok(near.length > 0, `${name} is a vertex of ${figure[0]}`);
    assert.ok(near.every(([, , vmag]) => vmag === mag), `${name} carries its catalogue magnitude`);
  }
});

test("the generator writes identical bytes twice from the same inputs, resolving HR numbers and Wikidata positions", async () => {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-constellations-"));
  try {
    const run = (target) => {
      const inputs = ["culture.json", "mapping.json", "points.json"].map((file) => join(FIXTURES, file));
      const result = spawnSync("python3", ["-m", "tools.constellations", ...inputs, target], {cwd: ROOT, encoding: "utf8", env: {...process.env, PYTHONDONTWRITEBYTECODE: "1"}});
      assert.equal(result.status, 0, result.stderr);
      return readFileSync(target);
    };
    const first = run(join(directory, "first.mjs"));
    assert.deepEqual(run(join(directory, "second.mjs")), first);
    const {CONSTELLATIONS: built} = await import(pathToFileURL(join(directory, "first.mjs")).href);
    const points = JSON.parse(readFileSync(join(FIXTURES, "points.json"), "utf8"));
    assert.deepEqual(built, [
      ["Leo", "Leo", true, [[points["3982"], points["4057"]], [points["4057"], points["4357"]]]],
      ["Sex", "Sextans", false, [[points["3981"], [157.57, -0.64, 4.8]]]],
    ]);
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});

test("the line-only stars are exactly the figure vertices missing from the catalogue, bright ones included", () => {
  const catalogue = new Set(DATA.stars.map((entry) => entry.join("|")));
  const vertices = new Set(CONSTELLATIONS.flatMap(([, , , lines]) => lines.flat().map((vertex) => vertex.join("|"))));
  const {figures, lonely} = figureSet(CONSTELLATIONS);
  assert.equal(figures.length, CONSTELLATIONS.length);
  assert.deepEqual(new Set(lonely.map((vertex) => vertex.join("|"))), new Set([...vertices].filter((vertex) => !catalogue.has(vertex))));
  assert.ok(lonely.some(([, , mag]) => mag <= 4.5), "membership, not brightness, makes a star line-only");
});

test("with the constellations on the zodiac figures are stroked in the highlight colour and every other figure in the line colour", async () => {
  assert.notEqual(FIGURE_COLORS[0], FIGURE_COLORS[1]);
  const {log} = draw(NIGHT, await figured(NIGHT, "constellations=on"));
  const expected = new Map();
  for (const [, , zodiac, lines] of CONSTELLATIONS) {
    for (const line of lines) {
      for (let index = 1; index < line.length; index += 1) {
        const [from, to] = [at(line[index - 1], NIGHT), at(line[index], NIGHT)];
        const part = key(from.x, from.y, to.x, to.y);
        expected.set(part, expected.has(part) && expected.get(part) !== zodiac ? null : zodiac);
      }
    }
  }
  const judged = lined(log).flatMap(({color, parts}) => parts.map((part) => ({color, zodiac: expected.get(key(...part))}))).filter(({zodiac}) => typeof zodiac === "boolean");
  assert.ok(judged.some(({zodiac}) => zodiac) && judged.some(({zodiac}) => !zodiac), "zodiac and other figures are above the horizon");
  for (const {color, zodiac} of judged) {
    assert.equal(color, FIGURE_COLORS[zodiac ? 0 : 1]);
  }
});

test("Orion's name is written inside its figure and moves aside, or stays unwritten, rather than cover a star label", async () => {
  const {drawn} = draw(NIGHT, await figured(NIGHT, "constellations=on"));
  const orion = drawn.figures.find(({name}) => name === "Orion");
  assert.ok(orion, "Orion is above the horizon");
  const figure = CONSTELLATIONS.find(([abbreviation]) => abbreviation === "Ori")[3].flat().map((vertex) => at(vertex, NIGHT));
  const [xs, ys] = [figure.map(({x}) => x), figure.map(({y}) => y)];
  const free = written(drawn.figures, []).find(({text}) => text === "Orion");
  assert.ok(free.x >= Math.min(...xs) && free.x <= Math.max(...xs) && free.y >= Math.min(...ys) && free.y <= Math.max(...ys), "the name sits within the figure");
  assert.equal(free.ink, FIGURE_COLORS[1], "the name has the colour of its figure");
  const label = {x: orion.x - 5, y: orion.y - 4, width: 10, height: 8};
  const moved = written(drawn.figures, [label]).find(({text}) => text === "Orion");
  assert.ok(moved && moved.y !== free.y, "the name moves off the label");
  assert.ok(!overlaps({x: moved.x - 15, y: moved.y - FIGURES.height + 3, width: 30, height: FIGURES.height}, [label]));
  const belt = {x: orion.x - 5, y: orion.y - 1.2 * FIGURES.height, width: 10, height: 2.4 * FIGURES.height};
  const aside = written(drawn.figures, [belt]).find(({text}) => text === "Orion");
  assert.ok(aside, "labels above and below the centre, like the belt stars, push the name further aside instead of dropping it");
  assert.ok(!overlaps({x: aside.x - 15, y: aside.y - FIGURES.height + 3, width: 30, height: FIGURES.height}, [belt]));
  const covered = {x: orion.x - 60, y: orion.y - 60, width: 120, height: 120};
  assert.equal(written(drawn.figures, [covered]).find(({text}) => text === "Orion"), undefined, "no free place, no name");
});

test("line-only stars and figure lines are drawn while the layer is on and never with it off", async () => {
  const catalogue = new Set(DATA.stars.map(([ra, dec]) => `${ra}|${dec}`));
  const shown = figureSet(CONSTELLATIONS).lonely
    .filter(([ra, dec]) => !catalogue.has(`${ra}|${dec}`))
    .map((vertex) => at(vertex, NIGHT))
    .filter(({alt, lon, x, y}) => alt > 1 && Math.abs(lon) <= 90 && x >= 0 && x <= SIZE.width && y >= 0 && y <= SIZE.height);
  assert.ok(shown.length > 0);
  const arcs = (log) => new Set(log.filter(([name]) => name === "arc").map(([, x, y]) => key(x, y)));
  const on = arcs(draw(NIGHT, await figured(NIGHT, "constellations=on")).log);
  assert.ok(shown.every(({x, y}) => on.has(key(x, y))), "every line-only star above the horizon is drawn");
  const off = draw(NIGHT, OFF).log;
  assert.ok(shown.every(({x, y}) => !arcs(off).has(key(x, y))), "no line-only star with the layer off");
  assert.deepEqual(lined(off).filter(({color}) => FIGURE_COLORS.includes(color)), [], "no figure line with the layer off");
});

test("the day inks of the figure lines, the zodiac and the ecliptic keep 3:1 against every sky colour from twilight to noon", () => {
  for (let alt = -16; alt <= 90; alt += 1) {
    const {top, bottom} = skyAt(alt);
    for (let share = 0; share <= 1; share += 0.1) {
      const sky = mix(top, bottom, share);
      for (const base of [FIGURES.line, FIGURES.zodiac, COLORS.sun]) {
        const ink = tintInk(sky, base);
        assert.ok(contrast(ink, sky) >= DAY.contrast, `${base} at ${alt}, share ${share.toFixed(1)}`);
        assert.ok(contrast(base, sky) < DAY.contrast || ink.every((value, channel) => Math.abs(value - base[channel]) <= 1), `${base} is readable at ${alt} and keeps its colour`);
      }
    }
  }
});

test("by day the lines follow the day ink at 3:1 with stars by day, and fade with the stars without it", async () => {
  const {log, look, drawn} = draw(NOON, await figured(NOON, "constellations=on&daystars=on"));
  const behind = skyAround(look);
  const lines = lined(log);
  assert.ok(lines.length > 0 && drawn.figures.length > 0, "figures are drawn at noon with stars by day");
  for (const {color, alpha, parts} of lines) {
    assert.equal(alpha, 1);
    for (const [x1, y1, x2, y2] of parts) {
      assert.ok(contrast(rgb(color), behind({x: (x1 + x2) / 2, y: (y1 + y2) / 2})) >= DAY.contrast, `${color} at ${x1.toFixed(0)}/${y1.toFixed(0)}`);
    }
  }
  const faded = draw(NOON, await figured(NOON, "constellations=on"));
  assert.deepEqual(lined(faded.log), []);
  assert.deepEqual(faded.drawn.figures, []);
});
