import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import * as module from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/credits.js";
import {credits} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js";
import {LICENCE} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/constellations.js";
import {MAP_LINE, shown} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/credits.js";
import {LANDSCAPE, TOLD} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/prefs.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FILES = "ansible/roles/web-app-cst-cosmos/files";
const UPSTREAM = `${FILES}/javascript/upstream`;
const filled = (value) => typeof value === "string" && value.trim().length > 0;

function sandbox() {
  const directory = mkdtempSync(join(tmpdir(), "cosmos-credits-"));
  cpSync(join(ROOT, "tools"), join(directory, "tools"), {recursive: true, filter: (path) => !path.includes("__pycache__")});
  cpSync(join(ROOT, "NOTICE.md"), join(directory, "NOTICE.md"));
  cpSync(join(ROOT, FILES, "modules.json"), join(directory, FILES, "modules.json"));
  cpSync(join(ROOT, UPSTREAM), join(directory, UPSTREAM), {recursive: true});
  return directory;
}

function credit(directory, ...args) {
  return spawnSync("python3", ["-m", "tools.credits", ...args], {cwd: directory, encoding: "utf8", env: {...process.env, PYTHONDONTWRITEBYTECODE: "1"}});
}

function editSource(directory, change) {
  const path = join(directory, "tools/credits/sources.json");
  const source = JSON.parse(readFileSync(path, "utf8"));
  change(source);
  writeFileSync(path, JSON.stringify(source, null, 2));
}

test("credits.js exports an https notice URL, the author, a filled crawl, credits and thanks", () => {
  assert.match(module.NOTICE_URL, /^https:\/\//);
  assert.ok(filled(module.AUTHOR));
  assert.deepEqual(Object.keys(module.CRAWL), ["line", "episode", "heading", "paragraphs"]);
  assert.ok([module.CRAWL.line, module.CRAWL.episode, module.CRAWL.heading].every(filled));
  assert.ok(module.CRAWL.paragraphs.length > 0 && module.CRAWL.paragraphs.every(filled));
  assert.ok(module.CREDITS.length > 0 && module.THANKS.length > 0);
  for (const item of module.THANKS) {
    assert.deepEqual(Object.keys(item).sort(), ["for", "id", "name", "people", "url"]);
    assert.ok([item.id, item.name, item.people, item.for].every(filled), item.id);
    assert.match(item.url, /^https:\/\//);
  }
  assert.doesNotMatch(JSON.stringify([module.CREDITS, module.THANKS]), /hyg/i);
});

test("every credit has a role, a name, people, a licence, an https URL and its layers; no id repeats", () => {
  const ids = [...module.CREDITS, ...module.THANKS].map(({id}) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const entry of module.CREDITS) {
    assert.ok([entry.role, entry.name, entry.people, entry.licence].every(filled), entry.id);
    assert.match(entry.url, /^https:\/\//, entry.id);
    if ("licenceUrl" in entry) {
      assert.match(entry.licenceUrl, /^https:\/\//, entry.id);
    }
    assert.ok(Array.isArray(entry.layers) && entry.layers.length > 0, entry.id);
    assert.doesNotMatch(JSON.stringify(entry), /\{[A-Za-z_.]+\}|[0-9a-f]{64}/, `${entry.id} carries no placeholder and no SHA-256`);
  }
});

test("the terrain notices, the map credit and the author come from the pinned horizon module", () => {
  const byId = Object.fromEntries(module.CREDITS.map((entry) => [entry.id, entry]));
  assert.deepEqual(byId.terrain.notices, credits.elevationNotices);
  assert.equal(byId.terrain.notices.length, 11);
  assert.ok(module.CREDITS.filter(({id}) => id !== "terrain").every((entry) => !("notices" in entry)));
  assert.equal(byId.map.name, credits.map);
  assert.equal(byId.map.url, credits.mapUrl);
  assert.deepEqual(MAP_LINE, {text: credits.map, href: credits.mapUrl}, "the line over the sky says the same");
  assert.equal(TOLD.settings.source.href, module.NOTICE_URL, "the message in place of the panel names the same sources");
  assert.equal(module.AUTHOR, credits.author);
  assert.equal(byId.cosmos.people, module.AUTHOR);
  assert.equal(byId.horizon.people, module.AUTHOR);
});

test("every single layer of a credit shows it in the panel once every landscape switch is on", () => {
  const on = {landscape: true, ...Object.fromEntries(LANDSCAPE.map((name) => [name, true]))};
  for (const {id, layers} of module.CREDITS) {
    assert.ok(layers.every((layer) => shown([{layers: [layer]}], on).length === 1), id);
  }
});

test("the figure licence of the constellation module follows the figures credit", () => {
  const figures = module.CREDITS.find(({id}) => id === "figures");
  const [[, sentenceUrl], [licence, licenceUrl]] = LICENCE;
  assert.equal(sentenceUrl, figures.url);
  assert.equal(licence, figures.licence);
  assert.equal(licenceUrl, figures.licenceUrl);
});

test("the generator's check passes on the tree, fails on a stale file or an uncredited pin or module, and writes nothing", () => {
  const directory = sandbox();
  try {
    const fresh = credit(directory, "--check");
    assert.equal(fresh.status, 0, fresh.stderr);
    const notice = join(directory, "NOTICE.md");
    const original = readFileSync(notice, "utf8");
    writeFileSync(notice, original.replace("Notice", "Notise"));
    const stale = credit(directory, "--check");
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /NOTICE\.md/);
    assert.equal(readFileSync(notice, "utf8"), original.replace("Notice", "Notise"));
    const written = credit(directory);
    assert.equal(written.status, 0, written.stderr);
    assert.equal(readFileSync(notice, "utf8"), original);
    const sourcePath = join(directory, "tools/credits/sources.json");
    const source = readFileSync(sourcePath, "utf8");
    editSource(directory, (data) => delete data.entries.find(({id}) => id === "land").pin);
    const unpinned = credit(directory, "--check");
    assert.equal(unpinned.status, 1);
    assert.match(unpinned.stderr, /LAND/);
    writeFileSync(sourcePath, source);
    editSource(directory, (data) => {
      const lights = data.entries.find(({id}) => id === "lights");
      lights.files = lights.files.filter((file) => file !== "upstream/lights.js");
    });
    const uncredited = credit(directory, "--check");
    assert.equal(uncredited.status, 1);
    assert.match(uncredited.stderr, /upstream\/lights\.js/);
    writeFileSync(sourcePath, source);
    editSource(directory, (data) => data.entries.find(({id}) => id === "names").pin = "NOPE");
    const unknown = credit(directory, "--check");
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /NOPE/);
    assert.equal(readFileSync(notice, "utf8"), original);
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});
