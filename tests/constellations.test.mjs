import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {CONSTELLATIONS} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/constellations.js";
import {DATA} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {NAMES} from "../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/names.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FIXTURES = join(ROOT, "tests/fixtures/constellations");
const isVertex = (vertex) => vertex.length === 3 && vertex.every(Number.isFinite) && vertex[0] >= 0 && vertex[0] < 360 && Math.abs(vertex[1]) <= 90;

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

test("exactly the twelve constellations of the ecliptic are flagged as zodiac", () => {
  const zodiac = CONSTELLATIONS.filter(([, , flag]) => flag).map(([abbreviation]) => abbreviation);
  assert.deepEqual(zodiac.sort(), ["Aqr", "Ari", "Cap", "Cnc", "Gem", "Leo", "Lib", "Psc", "Sco", "Sgr", "Tau", "Vir"]);
});

test("named bright stars lie on their own figure within 0.01° of their Yale catalogue position", () => {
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
