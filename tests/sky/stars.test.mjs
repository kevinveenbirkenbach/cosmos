import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const [BAYER, FLAMSTEED] = ["Q105616", "Q111116"];
const [ARCSECOND, MILLIARCSECOND] = ["Q829073", "Q21500224"];
const EXCEPTIONS = {left_out: {}, measured: {}, named: {}, typed: {}};
const uri = (item) => `http://www.wikidata.org/entity/${item}`;
const bright = (hr, item, mag) => ({code: `HR ${hr}`, star: uri(item), mag: String(mag)});

function facts(hr, item, {links, place, con, type, parallaxes, names, system}) {
  const row = (cells) => ({code: `HR ${hr}`, star: uri(item), links: links ? String(links) : "0", ...cells});
  const [ra, dec] = place ? place : ["10.0", "20.0"];
  return [
    ...(ra ? [row({ra, dec})] : []),
    ...(con ? [row({con})] : []),
    ...(type ? [row({type})] : []),
    ...(parallaxes ? parallaxes.map(([field, value, unit]) => row({[field]: value, unit: uri(unit)})) : []),
    ...(names ? names.map(([catalogue, name]) => row({catalogue: uri(catalogue), name})) : []),
    ...(system ? [row({system: uri(system.item), systemLinks: String(system.links), systemCatalogue: uri(BAYER), systemName: system.name})] : []),
  ];
}

function build(chosen, rows, exceptions) {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-stars-"));
  try {
    const [answers, table, target] = ["answers.json", "exceptions.json", "stars.json"].map((name) => join(directory, name));
    writeFileSync(answers, JSON.stringify({"bright.rq": chosen, "stars.rq": rows.flat()}));
    writeFileSync(table, JSON.stringify({...EXCEPTIONS, ...exceptions}));
    const {status, stderr} = spawnSync("python3", [join(ROOT, "tests/fixtures/stars_offline.py"), answers, table, target], {
      cwd: ROOT,
      encoding: "utf8",
      env: {...process.env, PYTHONPATH: ROOT, PYTHONDONTWRITEBYTECODE: "1"},
    });
    return {status, stderr, stars: status === 0 ? JSON.parse(readFileSync(target, "utf8")) : null};
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
}

test("of two items with one HR number the brighter one gives the place, the other may give the name and the article", () => {
  const {stars, stderr} = build(
    [bright(5193, "Q900", 3.4), bright(5193, "Q100", 4.1)],
    [facts(5193, "Q900", {place: ["1.123456", "-2.5"], con: "Cen", type: "B2V"}), facts(5193, "Q100", {place: ["5", "6"], links: 30, names: [[BAYER, "μ Cen"]]})],
  );
  assert.deepEqual(stars, {5193: [1.12346, -2.5, 3.4, "B2V", null, "μ Cen", "Cen", "Q100"]}, stderr);
});

test("a system lends its name and its article, never its place", () => {
  const {stars} = build([bright(1, "Q1", 2)], [facts(1, "Q1", {links: 3, con: "Vir", system: {item: "Q2", links: 40, name: "γ Vir"}})]);
  assert.deepEqual(stars[1], [10, 20, 2, "", null, "γ Vir", "Vir", "Q2"]);
});

test("a name of the star's own constellation goes first, then Bayer before Flamsteed, then the HR number", () => {
  const {stars} = build(
    [1, 2, 3, 4].map((hr) => bright(hr, `Q${hr}`, 2)),
    [
      facts(1, "Q1", {con: "And", names: [[BAYER, "υ Per"], [FLAMSTEED, "51 And"]]}),
      facts(2, "Q2", {con: "Leo", names: [[FLAMSTEED, "41 Leo"], [BAYER, "γ1 Leo"]]}),
      facts(3, "Q3", {con: "Lyn", names: [[FLAMSTEED, "10 UMa"]]}),
      facts(4, "Q4", {con: "Mon"}),
    ],
  );
  assert.deepEqual(Object.values(stars).map((row) => row[5]), ["51 And", "γ¹ Leo", "10 UMa", "HR 4"]);
});

test("a star without a constellation takes the one its name ends with, or none", () => {
  const {stars} = build([bright(1, "Q1", 2), bright(2, "Q2", 2)], [facts(1, "Q1", {names: [[BAYER, "ξ Sco"]]}), facts(2, "Q2", {})]);
  assert.deepEqual(Object.values(stars).map((row) => row.slice(5, 7)), [["ξ Sco", "Sco"], ["HR 2", ""]]);
});

test("a parallax comes out in arcseconds, from the Hipparcos reduction before the system and the star's own best value", () => {
  const all = [["parallax", "33.1", MILLIARCSECOND], ["systemParallax", "0.0195", ARCSECOND], ["hipparcos", "9.07", MILLIARCSECOND]];
  const {stars} = build([1, 2, 3, 4].map((hr) => bright(hr, `Q${hr}`, 2)), [1, 2, 3, 4].map((hr) => facts(hr, `Q${hr}`, {con: "Her", parallaxes: all.slice(0, 4 - hr)})));
  assert.deepEqual(Object.values(stars).map((row) => row[4]), [0.00907, 0.0195, 0.0331, null]);
});

test("the exceptions leave an entry out, add a star Wikidata has no magnitude for and correct a name and a type", () => {
  const {stars} = build(
    [bright(92, "Q92", -4), bright(7949, "Q79", 2.5)],
    [facts(92, "Q92", {}), facts(7949, "Q79", {con: "Cyg", type: "M4"}), facts(3485, "Q34", {con: "Vel"}), facts(6116, "Q61", {})],
    {left_out: {92: "a nova"}, measured: {3485: {vmag: "1.95"}, 6116: {vmag: "4.95"}}, named: {7949: "ε Cyg"}, typed: {7949: "K0III"}},
  );
  assert.deepEqual(stars, {3485: [10, 20, 1.95, "", null, "HR 3485", "Vel", "Q34"], 7949: [10, 20, 2.5, "K0III", null, "ε Cyg", "Cyg", "Q79"]});
});

test("a magnitude entered by hand keeps the place of the brightest item, or of the lowest one where no magnitude is known", () => {
  const two = (hr, first, second) => [facts(hr, first, {place: ["1", "2"], con: "Vel"}), facts(hr, second, {place: ["3", "4"], con: "Vel"})];
  const {stars} = build(
    [bright(3485, "Q900", 2.2)],
    [...two(3485, "Q900", "Q100"), ...two(9072, "Q200", "Q800")],
    {measured: {3485: {vmag: "1.95"}, 9072: {vmag: "4.01"}}},
  );
  assert.deepEqual(Object.values(stars).map((row) => row.slice(0, 3)), [[1, 2, 1.95], [1, 2, 4.01]]);
});

test("a star of the exceptions that Wikidata does not know stops the build with its number", () => {
  const {status, stderr} = build([], [], {measured: {8494: {vmag: "4.18"}}});
  assert.equal(status, 1);
  assert.match(stderr, /HR 8494: no position/);
});

test("a star without a position stops the build with its number", () => {
  const {status, stderr} = build([bright(7, "Q7", 1)], [facts(7, "Q7", {place: [null, null], con: "Ori"})]);
  assert.equal(status, 1);
  assert.match(stderr, /HR 7: no position/);
});
