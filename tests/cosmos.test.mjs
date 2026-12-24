import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {dirname, join, relative, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import * as cosmos from "../ansible/roles/web-app-cst-cosmos/files/javascript/cosmos.mjs";
import {GLOBE_CSS} from "../ansible/roles/web-app-cst-cosmos/files/javascript/dom.js";
import {at, near} from "./fixtures/measure.mjs";

const DAY = 86400000;
const SIDEREAL_RATE = 360.98564736629;
const BERLIN = [52.5, 13.4];
const LIBRARY = new URL("../ansible/roles/web-app-cst-cosmos/files/javascript/", import.meta.url);
const modules = readdirSync(LIBRARY, {recursive: true}).filter((name) => /\.m?js$/.test(name));
const source = modules.map((name) => readFileSync(new URL(name, LIBRARY), "utf8")).join("\n");
const angle = (actual, expected, delta, label) => near((((actual - expected + 540) % 360) + 360) % 360 - 180, 0, delta, label);
const brightest = (ra, dec) => cosmos.DATA.stars.find(([sra, sdec]) => Math.abs(sra - ra) < 0.3 && Math.abs(sdec - dec) < 0.3);
const culmination = (ra, longitude, from) => {
  const start = at(from);
  return start + ((((ra - longitude - cosmos.sidereal(start)) % 360) + 360) % 360) / SIDEREAL_RATE * DAY;
};

test("the sun matches Meeus and NOAA references", () => {
  const sun = cosmos.sun(at("1992-10-13T00:00:00Z"), 0, 0);
  near(sun.ra, 198.38083, 0.01, "ra");
  near(sun.dec, -7.78507, 0.01, "dec");
  near(sun.eot, 13.71, 0.1, "equation of time");
  near(cosmos.sun(at("2024-06-20T20:51:00Z"), 0, 0).dec, 23.438, 0.01, "June solstice");
  near(cosmos.sun(at("2024-03-20T03:06:00Z"), 0, 0).dec, 0, 0.05, "March equinox");
  near(cosmos.sun(at("2024-06-21T03:43:00Z"), 51.5074, -0.1278).alt, -0.833, 0.3, "London sunrise");
  near(cosmos.sidereal(at("1987-04-10T00:00:00Z")), 197.693195, 0.001, "sidereal 0h");
  near(cosmos.sidereal(at("1987-04-10T19:21:00Z")), 128.7378734, 0.001, "sidereal 19:21");
});

test("the moon matches Meeus within the low-precision series", () => {
  const moon = cosmos.moon(at("1992-04-12T00:00:00Z"), 0, 0);
  near(moon.lambda, 133.162655, 0.5, "longitude");
  near(moon.beta, -3.229126, 0.3, "latitude");
  near(moon.ra, 134.68847, 0.5, "ra");
  near(moon.dec, 13.768368, 0.3, "dec");
  near(moon.lit, 0.6786, 0.01, "lit");
  assert.ok(moon.waxing);
  assert.ok(cosmos.moon(at("2024-04-23T23:49:00Z"), ...BERLIN).lit > 0.99, "full moon");
  assert.ok(cosmos.moon(at("2024-04-08T18:21:00Z"), ...BERLIN).lit < 0.01, "new moon");
});

test("stages follow the sun altitude", () => {
  assert.deepEqual([-30, -15, -9, -3, 3, 20].map(cosmos.stage), ["night", "astronomical", "nautical", "civil", "golden", "day"]);
});

test("the text keeps 4.5:1 against the upper sky at every minute of a day and against both stops outside sunrise and sunset", () => {
  for (const [latitude, longitude] of [[0, 0], BERLIN, [69.6, 18.9]]) {
    for (const day of ["2026-03-20", "2026-06-21", "2026-12-21"]) {
      for (let minute = 0; minute < 1440; minute += 1) {
        const look = cosmos.tones(at(`${day}T00:00:00Z`) + minute * 60000, latitude, longitude);
        const label = `${latitude}/${longitude} ${day} minute ${minute}`;
        const ratio = cosmos.contrast(look.text, look.top);
        assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(2)}`);
        if (look.legible === "all") {
          assert.ok(cosmos.contrast(look.text, look.bottom) >= 4.5, `${label} bottom`);
        } else {
          assert.ok(look.altitude > -3 && look.altitude < 5, `${label}: top only at ${look.altitude.toFixed(2)}`);
        }
      }
    }
  }
  assert.equal(cosmos.tones(at("2026-06-21T11:00:00Z"), ...BERLIN).legible, "all");
  assert.equal(cosmos.tones(at("2026-06-21T23:00:00Z"), ...BERLIN).legible, "all");
  assert.equal(cosmos.tones(at("2026-06-21T11:00:00Z"), ...BERLIN).scheme, "light");
  assert.equal(cosmos.tones(at("2026-06-21T23:00:00Z"), ...BERLIN).scheme, "dark");
});

test("custom sky colors replace the palette with a legible text while the stage follows the sun", () => {
  const noon = at("2026-06-21T11:00:00Z");
  const custom = cosmos.tones(noon, ...BERLIN, {top: "#0b1020", bottom: "#2b3a67"});
  assert.deepEqual([custom.top, custom.bottom], [[11, 16, 32], [43, 58, 103]]);
  assert.equal(custom.scheme, "dark");
  assert.ok(cosmos.contrast(custom.text, custom.top) >= 4.5);
  assert.equal(custom.stage, "day");
  assert.deepEqual(cosmos.tones(noon, ...BERLIN, {top: "navy", bottom: "#2b3a67"}).top, cosmos.tones(noon, ...BERLIN).top);
  assert.deepEqual(cosmos.tones(noon, ...BERLIN, {top: null, bottom: null}).bottom, cosmos.tones(noon, ...BERLIN).bottom);
});

test("catalogue stars sit at their published places and culminate where geometry puts them over Berlin", () => {
  assert.ok(cosmos.DATA.stars.filter(([, , mag]) => mag <= 4.5).length >= 500, "at least 500 stars to magnitude 4.5");
  const vega = brightest(279.2347, 38.7837);
  const betelgeuse = brightest(88.7929, 7.4069);
  assert.ok(vega && betelgeuse, "Vega and Betelgeuse are in the catalogue");
  near(vega[0], 279.2347, 0.05, "Vega ra");
  near(vega[1], 38.7837, 0.05, "Vega dec");
  near(betelgeuse[0], 88.7929, 0.05, "Betelgeuse ra");
  near(betelgeuse[1], 7.4069, 0.05, "Betelgeuse dec");
  const upper = culmination(279.2347, BERLIN[1], "2026-01-15T00:00:00Z");
  const high = cosmos.star(vega, upper, ...BERLIN);
  near(high.alt, 90 - 52.5 + 38.7837, 1, "Vega upper culmination altitude");
  angle(high.az, 180, 1, "Vega upper culmination azimuth");
  const low = cosmos.star(vega, upper + DAY * 180 / SIDEREAL_RATE, ...BERLIN);
  near(low.alt, 38.7837 - (90 - 52.5), 1, "Vega lower culmination altitude");
  angle(low.az, 0, 1, "Vega lower culmination azimuth");
  const transit = culmination(88.7929, BERLIN[1], "2026-01-15T00:00:00Z");
  const orion = cosmos.star(betelgeuse, transit, ...BERLIN);
  near(orion.alt, 90 - 52.5 + 7.4069, 1, "Betelgeuse culmination altitude");
  angle(orion.az, 180, 1, "Betelgeuse culmination azimuth");
  const under = cosmos.star(betelgeuse, transit + DAY * 180 / SIDEREAL_RATE, ...BERLIN);
  near(under.alt, 7.4069 - (90 - 52.5), 1, "Betelgeuse lower culmination altitude");
  angle(under.az, 0, 1, "Betelgeuse lower culmination azimuth");
});

test("timezones resolve to their tzdata places and hidden ones to the deployment default", () => {
  const berlin = cosmos.zonePlace("Europe/Berlin");
  near(berlin.latitude, 52.5, 0.5, "Berlin latitude");
  near(berlin.longitude, 13.4, 0.5, "Berlin longitude");
  assert.equal(berlin.source, "timezone");
  assert.equal(cosmos.zonePlace("Asia/Calcutta").source, "timezone");
  assert.deepEqual(cosmos.zonePlace("UTC", {latitude: 48.1, longitude: 11.6}), {latitude: 48.1, longitude: 11.6, source: "default"});
  assert.deepEqual(cosmos.zonePlace("Etc/GMT", {latitude: "48.1", longitude: "11.6"}), {latitude: 48.1, longitude: 11.6, source: "default"});
  assert.deepEqual(cosmos.zonePlace("UTC"), {latitude: 0, longitude: 0, source: "none"});
  assert.equal(cosmos.zonePlace("constructor").source, "none");
});

test("the deployment default comes from explicit coordinates, else from the host timezone", () => {
  const berlin = cosmos.home({zone: "Europe/Berlin"});
  near(berlin.latitude, 52.5, 0.5, "host zone latitude");
  near(berlin.longitude, 13.4, 0.5, "host zone longitude");
  assert.deepEqual(cosmos.home({latitude: "48.1", longitude: 11.6, zone: "Europe/Berlin"}), {latitude: 48.1, longitude: 11.6});
  assert.equal(cosmos.home({zone: "UTC"}), null);
  assert.equal(cosmos.home({}), null);
});

test("only a fully transparent page surface lets the stars through", () => {
  ["transparent", "rgba(0, 0, 0, 0)", "rgba(12, 34, 56, 0)", "rgb(0 0 0 / 0)", "color(srgb 1 0 0 / 0)"].forEach((color) => assert.ok(cosmos.transparent(color), color));
  ["rgb(0, 0, 0)", "rgb(255, 255, 255)", "rgba(0, 0, 0, 0.5)", "rgb(0 0 0)", "rgb(0 0 0 / 0.5)", "color(srgb 1 0 0)"].forEach((color) => assert.ok(!cosmos.transparent(color), color));
});

test("phone poses map to the direction the back camera points at", () => {
  const cases = [
    [[0, 90, 0], 0, 0, "upright facing north"],
    [[90, 90, 0], 270, 0, "upright, turned left to the west"],
    [[180, 90, 0], 180, 0, "upright facing south"],
    [[0, 135, 0], 0, 45, "tilted up 45 degrees to the north"],
    [[0, 90, -90], 90, 0, "rolled into landscape"],
  ];
  for (const [[alpha, beta, gamma], azimuth, altitude, label] of cases) {
    const view = cosmos.pose(alpha, beta, gamma);
    angle(view.azimuth, azimuth, 0.01, `${label} azimuth`);
    near(view.altitude, altitude, 0.01, `${label} altitude`);
  }
  near(cosmos.pose(0, 0, 0).altitude, -90, 0.01, "flat on the table");
  angle(cosmos.pose(0, 90, 0, 90).azimuth, 90, 0.01, "iOS compass heading east");
});

test("the hotkey matches by physical key and ignores text fields", () => {
  const hotkey = cosmos.parseHotkey("alt+shift+c");
  const press = (extra) => ({code: "KeyC", key: "Ç", altKey: true, shiftKey: true, ctrlKey: false, metaKey: false, ...extra});
  assert.ok(cosmos.pressed(hotkey, press()));
  assert.ok(!cosmos.pressed(hotkey, press({shiftKey: false})));
  assert.ok(!cosmos.pressed(hotkey, press({ctrlKey: true})));
  assert.ok(!cosmos.pressed(hotkey, press({code: "KeyX"})));
  assert.ok(cosmos.pressed(cosmos.parseHotkey("ctrl+alt+k"), {code: "KeyK", altKey: true, ctrlKey: true, shiftKey: false, metaKey: false}));
  assert.deepEqual(cosmos.parseHotkey(""), hotkey);
  assert.deepEqual(cosmos.parseHotkey(null), hotkey);
  for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) {
    assert.ok(cosmos.typing({tagName}), tagName);
  }
  assert.ok(cosmos.typing({tagName: "DIV", isContentEditable: true}));
  assert.ok(!cosmos.typing({tagName: "BUTTON"}));
  assert.ok(!cosmos.typing(null));
});

test("the preference cookie holds mode and orientation and never a place", () => {
  const cookie = cosmos.prefsCookie({mode: "off", orientation: "on", latitude: 52.5, longitude: 13.4}, "example.org", true);
  assert.equal(cookie, "cosmos=mode=off&orientation=on; Path=/; Max-Age=31536000; SameSite=Lax; Domain=example.org; Secure");
  assert.equal(cosmos.prefsCookie({mode: "colors"}, "", false), "cosmos=mode=colors; Path=/; Max-Age=31536000; SameSite=Lax");
  assert.deepEqual(cosmos.readPrefs("a=1; cosmos=mode=off&orientation=on; b=2"), {mode: "off", orientation: "on"});
  assert.deepEqual(cosmos.readPrefs("cosmos=mode=evil&orientation=sideways&latitude=52.5"), {});
  assert.deepEqual(cosmos.readPrefs(""), {});
  assert.deepEqual(cosmos.readPrefs(undefined), {});
});

test("the embedding config carries the default mode onto the sky, and only a known one", () => {
  assert.deepEqual(
    cosmos.skyAttributes({zone: "Europe/Berlin", cookieDomain: "example.org", hotkey: "ctrl+alt+k", mode: "colors"}),
    {"cookie-domain": "example.org", hotkey: "ctrl+alt+k", mode: "colors"},
  );
  assert.deepEqual(cosmos.skyAttributes({mode: "full"}), {mode: "full"});
  assert.deepEqual(cosmos.skyAttributes({mode: "evil"}), {});
  assert.deepEqual(cosmos.skyAttributes({}), {});
});

test("the globe shows the sun where the almanac puts it and land where Natural Earth has it", () => {
  const solstice = cosmos.subsolar(at("2024-06-20T20:51:00Z"));
  near(solstice.latitude, 23.44, 0.05, "solstice sub-solar latitude");
  near(solstice.longitude, -132.3, 1, "solstice sub-solar longitude");
  const april = cosmos.subsolar(at("2024-04-15T12:00:00Z"));
  near(april.longitude, 0, 1, "equation of time near zero");
  const november = cosmos.subsolar(at("2024-11-03T12:00:00Z"));
  near(november.longitude, -4.1, 1, "equation of time +16.4 min");
  near(november.latitude, -15, 1, "November declination");
  assert.ok(cosmos.landAt(...BERLIN), "Berlin");
  assert.ok(cosmos.landAt(-25, 135), "Australia");
  assert.ok(!cosmos.landAt(0, -30), "Atlantic");
  assert.ok(!cosmos.landAt(30, -150), "Pacific");
  assert.deepEqual(cosmos.globePoint(0, 0, {latitude: 20, longitude: 40}), {latitude: 20, longitude: 40});
  assert.equal(cosmos.globePoint(0.8, 0.8, {latitude: 20, longitude: 40}), null);
  assert.ok(cosmos.daylight({latitude: 23.44, longitude: -132.3}, solstice) > 0.999);
});

test("the view lens puts the view direction at its anchor", () => {
  const phone = cosmos.lens({azimuth: 90, altitude: 30, fov: 60, anchor: 0.5, square: true}, 400, 800);
  const center = cosmos.place(phone, 30, 90);
  near(center.x, 200, 1e-6, "x");
  near(center.y, 400, 1e-6, "y");
  const desk = cosmos.lens({azimuth: 180, altitude: 0, fov: 180, anchor: 0.86}, 1000, 1000);
  near(cosmos.place(desk, 0, 180).y, 860, 1e-6, "horizon line");
});

test("a page steers the view by attributes, else it faces the equator or follows the phone", () => {
  const unsteered = {azimuth: null, altitude: null, fov: null};
  assert.deepEqual(cosmos.skyView(unsteered, 52.5, null), {altitude: 0, fov: 180, anchor: 0.86, azimuth: 180});
  assert.deepEqual(cosmos.skyView(unsteered, -33.9, null), {altitude: 0, fov: 180, anchor: 0.86, azimuth: 0});
  assert.equal(cosmos.skyView(unsteered, 52.5, {azimuth: 90, altitude: 20}).square, true);
  assert.deepEqual(cosmos.skyView({azimuth: "-90", altitude: "40", fov: "240"}, 52.5, {azimuth: 10, altitude: 5}), {altitude: 40, fov: 240, anchor: 0.86, azimuth: 270});
  assert.deepEqual(cosmos.skyView({azimuth: "45", altitude: "120", fov: "0"}, 52.5, null), {altitude: 90, fov: 1, anchor: 0.86, azimuth: 45});
  assert.deepEqual(cosmos.skyView({azimuth: "45", altitude: "", fov: "x"}, 52.5, null), {altitude: 0, fov: 180, anchor: 0.86, azimuth: 45});
});

const ROOT = fileURLToPath(LIBRARY);
const IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)";|\b(?:import|late)\("([^"]+)"\)/gm;
const importedFrom = (importer, target) => {
  if (!/^\.\.?\//.test(target) || !target.endsWith(".js")) {
    return null;
  }
  const resolved = resolve(dirname(resolve(ROOT, importer)), target);
  return resolved.startsWith(ROOT) ? relative(ROOT, resolved) : null;
};

test("the library is strict-CSP modules importing only relative paths inside their own directory, without audio outside the fanfare, agent graph or foreign theme writes", () => {
  let count = 0;
  for (const importer of modules) {
    const text = readFileSync(new URL(importer, LIBRARY), "utf8");
    for (const match of text.matchAll(IMPORT)) {
      const target = match[1] ? match[1] : match[2];
      const name = importedFrom(importer, target);
      assert.ok(name, `${importer} imports ${target}: not a relative .js path inside the library, which the role stamps with the release version`);
      assert.ok(modules.includes(name), `${importer} imports ${target}, which does not exist in the library`);
      count += 1;
    }
  }
  assert.ok(count > 0);
  assert.doesNotMatch(source, /^\s*import\s+["']/m);
  assert.doesNotMatch(source, /<audio|new Audio\(|\.mp3|\.ogg/);
  const sounding = modules.filter((name) => readFileSync(new URL(name, LIBRARY), "utf8").includes("AudioContext"));
  assert.deepEqual(sounding.map((name) => name.split("\\").join("/")), ["panel/fanfare.js"]);
  assert.doesNotMatch(source, /ForceGraph|3d-force-graph/);
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|setAttribute\("style"|<style/);
  assert.doesNotMatch(source, /--design-|data-design-theme|colorScheme|color-scheme/);
  assert.doesNotMatch(source, /(documentElement|root)\.style\b/);
});

test("the import guard accepts relative paths inside the library and rejects a bare package and a path that escapes it", () => {
  assert.equal(importedFrom("sky.js", "./astro/astro.js"), join("astro", "astro.js"));
  assert.equal(importedFrom(join("astro", "paths.js"), "../upstream/data.js"), join("upstream", "data.js"));
  assert.equal(importedFrom("sky.js", "lodash"), null);
  assert.equal(importedFrom("sky.js", "three/build/three.js"), null);
  assert.equal(importedFrom("sky.js", "../cosmos.test.js"), null);
  assert.equal(importedFrom(join("astro", "astro.js"), "../../../outside.js"), null);
});

const published = JSON.parse(readFileSync(new URL("../ansible/roles/web-app-cst-cosmos/files/modules.json", import.meta.url), "utf8"));
const closureOf = (entry) => {
  const closure = new Set();
  const visit = (name) => {
    if (closure.has(name)) {
      return;
    }
    closure.add(name);
    for (const match of readFileSync(new URL(name, LIBRARY), "utf8").matchAll(IMPORT)) {
      visit(importedFrom(name, match[1] ? match[1] : match[2]).split("\\").join("/"));
    }
  };
  visit(entry);
  return closure;
};

test("the role publishes every library module once, each .mjs as its .js entry, siblings under their own name, the first entry covering every other", () => {
  assert.deepEqual(published.map(({src}) => src).sort(), [...modules].sort());
  const entries = published.filter(({entry}) => entry === true);
  assert.deepEqual(entries.map(({src}) => src).sort(), modules.filter((name) => name.endsWith(".mjs")).sort());
  for (const {src, dest, entry} of published) {
    assert.equal(dest, entry ? src.replace(/\.mjs$/, ".js") : src, "a sibling import resolves only under its own name");
  }
  const first = closureOf(entries[0].src);
  for (const {src} of entries) {
    assert.deepEqual([...closureOf(src)].filter((name) => name !== src && !first.has(name)), [], `the default entry loads everything ${src} loads`);
  }
});

const STATIC_IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)";/gm;
const staticClosureOf = (entry) => {
  const closure = new Set();
  const visit = (name) => {
    if (!closure.has(name)) {
      closure.add(name);
      for (const match of readFileSync(new URL(name, LIBRARY), "utf8").matchAll(STATIC_IMPORT)) {
        visit(importedFrom(name, match[1]).split("\\").join("/"));
      }
    }
  };
  visit(entry);
  return closure;
};
const ROLL_MODULES = ["panel/roll.js", "panel/crawl.js", "panel/pan.js", "panel/fanfare.js", "upstream/credits.js"];

test("a page that never starts the credits roll loads none of its modules: they lie outside the static closure of cosmos.mjs and of globe.mjs", () => {
  const loaded = staticClosureOf("cosmos.mjs");
  assert.ok(loaded.has("sky.js"));
  assert.deepEqual(ROLL_MODULES.filter((name) => loaded.has(name)), []);
  assert.ok([...closureOf("cosmos.mjs")].includes("panel/roll.js"), "cosmos.mjs reaches the roll through its dynamic import");
  const globe = closureOf("globe.mjs");
  assert.deepEqual(ROLL_MODULES.filter((name) => globe.has(name)), []);
});

test("a file that loads late imports only files the page already holds, because WebKit keeps a module broken whose import failed once", () => {
  const held = staticClosureOf("cosmos.mjs");
  const late = [...closureOf("cosmos.mjs")].filter((name) => !held.has(name));
  assert.ok(ROLL_MODULES.every((name) => late.includes(name)));
  const tied = late.flatMap((name) => [...staticClosureOf(name)].filter((other) => other !== name && !held.has(other)).map((other) => `${name} imports ${other}`));
  assert.deepEqual(tied, []);
});

test("the modules marked globe are exactly the static and dynamic import closure of globe.mjs", () => {
  const closure = closureOf("globe.mjs");
  assert.ok(closure.has("upstream/land.js"), "the closure follows the dynamic import of the fine land mask");
  assert.deepEqual(published.filter(({globe}) => globe === true).map(({src}) => src).sort(), [...closure].sort());
  assert.deepEqual(published.filter(({globe}) => globe !== true && globe !== undefined), []);
});

test("the globe sources write only --cosmos-* properties, no style attribute, no WebGL, no markup and no stored place", () => {
  const globeFiles = modules.filter((name) => name.split("\\").join("/").startsWith("globe/") || name === "globe.mjs");
  assert.ok(globeFiles.length >= 4, globeFiles.join(", "));
  const texts = [GLOBE_CSS, ...globeFiles.map((name) => readFileSync(new URL(name, LIBRARY), "utf8"))];
  for (const text of texts) {
    for (const [property] of text.matchAll(/--[a-z][\w-]*/gi)) {
      assert.match(property, /^--cosmos-/);
    }
    assert.doesNotMatch(text, /webgl|innerHTML|setAttribute\("style"/i);
  }
  for (const name of globeFiles) {
    assert.doesNotMatch(readFileSync(new URL(name, LIBRARY), "utf8"), /geolocation|localStorage|document\.cookie/, name);
  }
  assert.doesNotMatch(readFileSync(new URL("globe/element.js", LIBRARY), "utf8"), /prefs\.js/);
});

test("the standalone page carries its icon inline, so no browser asks the vhost for /favicon.ico", () => {
  const page = readFileSync(new URL("../ansible/roles/web-app-cst-cosmos/files/index.html", import.meta.url), "utf8");
  const icon = page.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)">/);
  assert.ok(icon, "index.html names no inline icon, so every full browser requests /favicon.ico and the vhost answers 404");
  assert.match(decodeURIComponent(icon[1]), /^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg'[\s\S]*<\/svg>$/);
});
