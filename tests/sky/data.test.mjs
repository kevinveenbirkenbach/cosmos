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
const star = (hr, name, ra, dec, vmag, type, bv, parallax) => ({
  HR: String(hr), Name: name, Vmag: vmag, SpType: type, "B-V": bv, Parallax: parallax,
  RAh: ra[0], RAm: ra[1], RAs: ra[2], "DE-": dec[0], DEd: dec[1], DEm: dec[2], DEs: dec[3],
});

function seed(directory) {
  const sources = join(directory, "sources");
  const library = join(directory, "library");
  const zoneinfo = join(directory, "zoneinfo");
  [sources, library, zoneinfo].forEach((path) => mkdirSync(path));
  const files = {
    "land.geojson": {type: "FeatureCollection", features: [{type: "Feature", geometry: {type: "Polygon", coordinates: [[[-60, -30], [60, -30], [60, 40], [-60, 40], [-60, -30]]]}}]},
    "stars.json": [
      star(2061, "58Alp Ori", ["05", "55", "10.3"], ["+", "07", "24", "25"], "0.42", "M1-2Ia-Iab", "+1.85", "+.005"),
      star(3981, "", ["10", "08", "36.0"], ["-", "00", "22", "00"], "4.5", "A0", "+0.00", "+.010"),
      star(3982, "32Alp Leo", ["10", "08", "22.3"], ["+", "11", "58", "02"], "1.35", "B8IVn", "-0.11", "+.042"),
      star(4057, "41Gam Leo", ["10", "19", "58.4"], ["+", "19", "50", "30"], "2.61", "K1III", "+1.13", "+.026"),
      star(4357, "68Del Leo", ["11", "14", "06.5"], ["+", "20", "31", "25"], "2.56", "A4V", "+0.13", "+.054"),
    ],
    "culture.json": {id: "western_SnT", constellations: [{common_name: {english: "Leo"}, iau: "Leo", id: "CON western_SnT Leo", lines: [[49669, 50583], [50583, 54872]]}]},
  };
  Object.entries(files).forEach(([name, content]) => writeFileSync(join(sources, name), JSON.stringify(content)));
  writeFileSync(join(sources, "iau.txt"), "# IAU Catalog of Star Names\n-   Betelgeuse   HR 2061   Ori   M1-2Ia-Iab\n-   Regulus   HR 3982   Leo   B8IVn\n");
  writeFileSync(join(library, "data.js"), `${HEADER}\nexport const DATA = {};\nexport const KEPT = 1;\n`);
  writeFileSync(join(zoneinfo, "zone1970.tab"), "DE\t+5230+01322\tEurope/Berlin\n");
  writeFileSync(join(zoneinfo, "zone.tab"), "DE\t+5230+01322\tEurope/Berlin\n");
  writeFileSync(join(zoneinfo, "tzdata.zi"), "Z Europe/Berlin 0:53:28 - LMT 1893 Ap\nL Europe/Berlin Europe/Busingen\n");
  return {sources, library, zoneinfo};
}

function run({sources, library, zoneinfo}) {
  const result = spawnSync("python3", [join(ROOT, "tests/fixtures/data_offline.py"), sources, "--zoneinfo", zoneinfo, library, join(ROOT, "tools/wikidata-hr.json")], {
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

test("the HR 2061 row carries Betelgeuse, Ori, an M spectral type and its Wikidata item", () => {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-data-"));
  try {
    const paths = seed(directory);
    run(paths);
    const NAMES = JSON.parse(readFileSync(join(paths.library, "names.js"), "utf8").match(/^export const NAMES = (.*);$/m)[1]);
    const rows = NAMES.filter(([, designation]) => designation === "α Ori");
    assert.equal(rows.length, 1);
    const [name, , constellation, type, , , item] = rows[0];
    assert.equal(name, "Betelgeuse");
    assert.equal(constellation, "Ori");
    assert.match(type, /^M/);
    assert.match(item, /^Q\d+$/);
    assert.equal(item, JSON.parse(readFileSync(join(ROOT, "tools/wikidata-hr.json"), "utf8"))["2061"]);
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});
