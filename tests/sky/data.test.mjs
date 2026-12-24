import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const HEADER = "// generated header";
const DATA_LINE = /^export const DATA = .*;$/m;
const STARS = {
  2061: [88.79294, 7.40706, 0.42, "M1-2Ia-Iab", 0.00655, "α Ori", "Ori", "Q12124"],
  3981: [152.15, -0.36667, 4.5, "A0", null, "HR 3981", "Sex", "Q3981"],
  3982: [152.09296, 11.96721, 1.35, "B8IVn", 0.0411, "α Leo", "Leo", "Q8921"],
  4057: [154.99313, 19.84149, 1.98, "K1III", 0.026, "γ¹ Leo", "Leo", "Q14203"],
  4357: [168.52709, 20.52372, 2.56, "A4V", 0.0558, "δ Leo", "Leo", "Q13096"],
  6879: [276.04299, -34.38462, 1.81, "A0V", 0.02276, "ε Sgr", "Sgr", "Q14034"],
};
const LISTED = [["Betelgeuse", 2061], ["Regulus", 3982], ["Kaus Australis", 6879]];

function seed(directory) {
  const sources = join(directory, "sources");
  const library = join(directory, "library");
  const zoneinfo = join(directory, "zoneinfo");
  [sources, library, zoneinfo].forEach((path) => mkdirSync(path));
  const files = {
    "land.geojson": {type: "FeatureCollection", features: [{type: "Feature", geometry: {type: "Polygon", coordinates: [[[-60, -30], [60, -30], [60, 40], [-60, 40], [-60, -30]]]}}]},
    "stars.json": STARS,
    "culture.json": {id: "western_SnT", constellations: [{common_name: {english: "Leo"}, iau: "Leo", id: "CON western_SnT Leo", lines: [[49669, 50583], [50583, 54872]]}]},
  };
  Object.entries(files).forEach(([name, content]) => writeFileSync(join(sources, name), JSON.stringify(content)));
  writeFileSync(join(sources, "iau.txt"), ["# IAU Catalog of Star Names", ...LISTED.map(([name, hr]) => `${name.padEnd(18)}${name.padEnd(18)}HR ${hr}      alf`), ""].join("\n"));
  writeFileSync(join(library, "data.js"), `${HEADER}\nexport const DATA = {};\nexport const KEPT = 1;\n`);
  writeFileSync(join(zoneinfo, "zone1970.tab"), "DE\t+5230+01322\tEurope/Berlin\n");
  writeFileSync(join(zoneinfo, "zone.tab"), "DE\t+5230+01322\tEurope/Berlin\n");
  writeFileSync(join(zoneinfo, "tzdata.zi"), "Z Europe/Berlin 0:53:28 - LMT 1893 Ap\nL Europe/Berlin Europe/Busingen\n");
  return {sources, library, zoneinfo};
}

function run({sources, library, zoneinfo}) {
  const result = spawnSync("python3", [join(ROOT, "tests/fixtures/data_offline.py"), sources, "--zoneinfo", zoneinfo, library, join(sources, "stars.json")], {
    cwd: ROOT,
    encoding: "utf8",
    env: {...process.env, PYTHONPATH: ROOT, PYTHONDONTWRITEBYTECODE: "1"},
  });
  assert.equal(result.status, 0, result.stderr);
  return Object.fromEntries(readdirSync(library).map((name) => [name, readFileSync(join(library, name))]));
}

test("two runs of tools.data leave the DATA line and every generated module byte-identical", () => {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-data-"));
  try {
    const paths = seed(directory);
    const first = run(paths);
    const line = first["data.js"].toString("utf8").match(DATA_LINE)[0];
    assert.ok(line.length > "export const DATA = {};".length, "the DATA line was rewritten");
    assert.match(first["data.js"].toString("utf8"), /export const KEPT = 1;/);
    assert.deepEqual(Object.keys(first).sort(), ["constellations.js", "data.js", "land.js", "lights.js", "names.js"]);
    const second = run(paths);
    assert.deepEqual(second["data.js"].toString("utf8").match(DATA_LINE)[0], line);
    Object.keys(first).forEach((name) => assert.ok(second[name].equals(first[name]), `${name} differs between runs`));
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});

test("a star keeps its facts, gets its IAU name and is drawn brightest first, with rounded place and magnitude", () => {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-data-"));
  try {
    const paths = seed(directory);
    run(paths);
    const NAMES = JSON.parse(readFileSync(join(paths.library, "names.js"), "utf8").match(/^export const NAMES = (.*);$/m)[1]);
    assert.deepEqual(NAMES[0], ["Betelgeuse", "α Ori", "Ori", "M1-2Ia-Iab", 0.0066, "Q12124"]);
    assert.equal(NAMES[2][0], "Kaus Australis");
    assert.deepEqual(NAMES.at(-1), ["", "HR 3981", "Sex", "A0", null, "Q3981"]);
    const {stars} = JSON.parse(readFileSync(join(paths.library, "data.js"), "utf8").match(DATA_LINE)[0].slice("export const DATA = ".length, -1));
    assert.deepEqual(stars[0], [88.79, 7.41, 0.4]);
    assert.deepEqual(stars.map(([, , mag]) => mag), [0.4, 1.4, 1.8, 2, 2.6, 4.5]);
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});
