const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { appBaseUrl, BERLIN, MOMENTS, FULL, probe, sky, panelOpen, paintsOf, pin, settle, repaint, refused, stubGps } = require("../_cosmos");
const { ALL_MARKS, lists, drawn, marks, frozen, covered, prop } = require("./_guide");

const YEAR = 365 * 24 * 60 * 60;
const MINUTE = 60_000;
const [READS, TAKES, VIEW] = lists;
const OTHER = { mode: "colors", horizon: "off", labels: "always", wiki: "on", skyline: "on", map: "on", relief: "2", planets: "on", paths: ["moon"], span: "long", daystars: "on", constellations: "on" };

const settings = (page) => page.evaluate(() => window.cosmos.settings);
const change = (page, values) => page.evaluate((next) => (window.cosmos.settings = next), values);
const cookie = async (page) => (await page.context().cookies()).find(({ name }) => name === "cosmos");
const written = async (page) => (await expect.poll(() => cookie(page)).toBeDefined(), cookie(page));
const withSky = async (page, attributes, style) => {
  await probe(page, FULL, `<cosmos-sky ${attributes}></cosmos-sky><button data-cosmos-open>Sky</button>`, { style });
  await expect(sky(page)).toHaveAttribute("data-mode", /./, { timeout: resolveTimeout(30_000) });
};
const mounted = async (page, config) => {
  await probe(page, FULL, "", { config });
  await drawn(page);
};
const clocked = (page) => page.clock.install({ time: new Date(MOMENTS.dusk) });

test.describe("what the guide says about attributes, properties, settings and events", () => {
  test("the attributes set the start, and what the visitor chose wins over each of them from then on", async ({ page }) => {
    await refused(page, /\/guide-tiles\//);
    const start = { mode: "colors", horizon: "off", labels: "always", wiki: "on", skyline: "on", map: "on", relief: "1.5" };
    const choice = { mode: "full", horizon: "on", labels: "click", wiki: "off", skyline: "off", map: "off", relief: "3" };
    const markup = Object.entries({ ...start, tiles: `${appBaseUrl}/guide-tiles` }).map(([name, value]) => `${name}="${value}"`).join(" ");
    await withSky(page, markup, "");
    expect(await settings(page)).toMatchObject(start);
    await change(page, choice);
    await page.reload();
    await drawn(page);
    expect(await settings(page)).toMatchObject(choice);
    for (const [name, value] of Object.entries(start)) {
      await expect(sky(page), "the attribute itself stays").toHaveAttribute(name, value);
    }
  });

  test("time freezes the sky, and without it the sky goes on", async ({ page }) => {
    await clocked(page);
    await withSky(page, `latitude="52.5" longitude="13.4" time="${MOMENTS.noon}"`, "");
    await drawn(page);
    const altitude = async () => Number(await prop(page, "--cosmos-sun-altitude"));
    const still = await altitude();
    expect(still, "the sun of noon at dusk").toBeGreaterThan(55);
    await page.clock.runFor(30 * MINUTE);
    await page.evaluate(() => window.cosmos.refresh());
    expect(await altitude()).toBe(still);
    await sky(page).evaluate((element) => element.removeAttribute("time"));
    const dusk = await altitude();
    expect(dusk).toBeLessThan(5);
    await page.clock.runFor(30 * MINUTE);
    expect(await altitude()).toBeLessThan(dusk - 1);
  });

  test("sky-top and sky-bottom colour the sky only together and only as #rrggbb, and the stage still follows the sun", async ({ page }) => {
    await withSky(page, "", "");
    await drawn(page);
    await frozen(page, "night");
    const colours = async () => [await prop(page, "--cosmos-sky-top"), await prop(page, "--cosmos-sky-bottom")];
    const own = await colours();
    await pin(page, { "sky-top": "#fff0e0" });
    expect(await colours(), "one of the two").toEqual(own);
    await pin(page, { "sky-bottom": "white" });
    expect(await colours(), "a colour of another form").toEqual(own);
    await pin(page, { "sky-bottom": "#ffffff" });
    expect(await colours()).toEqual(["rgb(255, 240, 224)", "rgb(255, 255, 255)"]);
    expect([await prop(page, "--cosmos-stage"), await prop(page, "--cosmos-scheme")]).toEqual(["night", "light"]);
  });

  test("every key of data-cosmos reaches the sky it mounts, and coordinates win over the zone", async ({ browser }) => {
    const context = await browser.newContext({ timezoneId: "UTC", ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await mounted(page, { zone: "Europe/Berlin" });
    expect(await settings(page)).toMatchObject({ place: "default", latitude: 52.5, longitude: 13.4 });
    await mounted(page, { zone: "Europe/Berlin", latitude: -33.86, longitude: 151.21, hotkey: "ctrl+alt+k", precision: "exact", tiles: `${appBaseUrl}/guide-tiles` });
    expect(await settings(page)).toMatchObject({ place: "default", latitude: -33.86, longitude: 151.21, mode: "full" });
    await page.keyboard.press("Control+Alt+KeyK");
    expect(await panelOpen(page)).toBe(true);
    await expect(sky(page).locator('button[aria-label^="Draw the real hills"]')).toBeVisible();
    await probe(page, FULL, "", { config: { mode: "colors" } });
    await expect(sky(page)).toHaveAttribute("data-mode", "colors", { timeout: resolveTimeout(30_000) });
    await context.close();
  });

  test("a sky the page holds itself stays the only one, and data-cosmos is ignored", async ({ page }) => {
    await probe(page, FULL, "<cosmos-sky></cosmos-sky>", { config: { mode: "off", hotkey: "ctrl+alt+k" } });
    await drawn(page);
    await expect(sky(page)).toHaveCount(1);
    expect((await settings(page)).mode).toBe("full");
    await page.keyboard.press("Control+Alt+KeyK");
    expect(await panelOpen(page)).toBe(false);
  });

  test("a page that replaces its body gets a new sky without the old layers, and adds them again", async ({ page }) => {
    await mounted(page, {});
    const add = () => page.evaluate(() => document.querySelector("cosmos-sky").insertAdjacentHTML("beforeend", '<div id="guest" slot="near"></div>'));
    await add();
    await page.evaluate(() => (document.body = document.createElement("body")));
    await drawn(page);
    await expect(page.locator("#guest")).toHaveCount(0);
    await add();
    expect(await page.evaluate(() => document.getElementById("guest").checkVisibility())).toBe(true);
  });

  test("settings reads the keys the guide lists, takes those it lists, and view answers with its own", async ({ page }) => {
    await withSky(page, "", "");
    await drawn(page);
    expect(Object.keys(await settings(page)).sort()).toEqual([...READS].sort());
    expect(["orientation", ...Object.keys(OTHER)].sort()).toEqual([...TAKES].sort());
    await change(page, { orientation: "on" });
    for (const [key, value] of Object.entries(OTHER)) {
      expect((await settings(page))[key], `${key} starts with something else`).not.toEqual(value);
      await change(page, { [key]: value });
      expect((await settings(page))[key], key).toEqual(value);
    }
    await expect.poll(async () => Object.fromEntries(new URLSearchParams((await written(page)).value)), "a desktop only keeps the wish to follow the phone").toEqual({ ...OTHER, orientation: "on", paths: "moon" });
    expect(Object.keys(await page.evaluate(() => document.querySelector("cosmos-sky").view)).sort()).toEqual([...VIEW].sort());
  });

  test("open, close and change fire on the document with the settings as detail, change also around explore", async ({ page }) => {
    await withSky(page, "", "");
    await drawn(page);
    await page.evaluate(() => {
      window.__heard = [];
      for (const name of ["cosmos:open", "cosmos:close", "cosmos:change"]) {
        document.addEventListener(name, ({ type, detail }) => window.__heard.push([type, JSON.stringify(detail) === JSON.stringify(window.cosmos.settings)]));
      }
    });
    const raises = async (name, act) => {
      await page.evaluate(() => (window.__heard = []));
      await page.evaluate(act);
      await expect.poll(() => page.evaluate(() => window.__heard), { timeout: resolveTimeout(5_000) }).toEqual([[name, true]]);
    };
    await raises("cosmos:open", () => window.cosmos.open());
    await raises("cosmos:close", () => window.cosmos.toggle());
    await raises("cosmos:change", () => (window.cosmos.settings = { labels: "always" }));
    await raises("cosmos:change", () => window.cosmos.explore());
    await raises("cosmos:change", () => window.cosmos.leave());
  });

  test("locating the visitor fires change with the GPS place", async ({ page }) => {
    await stubGps(page, { latitude: 48.14, longitude: 11.58 });
    await page.addInitScript(() => (navigator.permissions.query = () => Promise.resolve({ state: "prompt" })));
    await withSky(page, "", "");
    await drawn(page);
    await page.evaluate(() => {
      window.__places = [];
      document.addEventListener("cosmos:change", ({ detail }) => window.__places.push([detail.place, detail.latitude, detail.longitude]));
      window.cosmos.open();
    });
    await sky(page).getByRole("button", { name: /location/i }).click();
    await expect.poll(() => page.evaluate(() => window.__places.at(-1))).toEqual(["gps", 48.1, 11.6]);
  });

  test("each kind of page background covers the sky, the panel says so, and within a minute the sky sees it gone", async ({ page }) => {
    await clocked(page);
    await withSky(page, "", "");
    await drawn(page);
    for (const [selector, background] of [["html", "rgb(255, 255, 255)"], ["html", "linear-gradient(red, blue)"], ["body", "rgb(255 255 255 / 0.5)"], ["body", "linear-gradient(red, blue)"]]) {
      await page.evaluate(([target, value]) => (document.querySelector(target).style.background = value), [selector, background]);
      await page.evaluate(() => window.cosmos.refresh());
      expect(await covered(page), `${selector} ${background}`).toBe(true);
      expect(await prop(page, "--cosmos-sky-top"), "the colours stay").toMatch(/^rgb/);
      await page.evaluate(() => window.cosmos.open());
      await expect(sky(page).locator(".panel")).toContainText(/background/i);
      await page.evaluate((target) => (window.cosmos.close(), document.querySelector(target).style.removeProperty("background")), selector);
      expect(await covered(page), "until the next check").toBe(true);
      await page.clock.runFor(MINUTE);
      expect(await covered(page)).toBe(false);
    }
  });

  test("the three colours run through a transition of the page", async ({ page }) => {
    await withSky(page, "", "html { transition: --cosmos-sky-top 60s, --cosmos-sky-bottom 60s, --cosmos-text 60s; }");
    await drawn(page);
    await frozen(page, "noon");
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()));
    await frozen(page, "night");
    const running = () => page.evaluate(() => document.getAnimations().map(({ transitionProperty }) => transitionProperty).filter((name) => name?.startsWith("--cosmos-")).sort());
    await expect.poll(running).toEqual(["--cosmos-sky-bottom", "--cosmos-sky-top", "--cosmos-text"]);
  });

  test("the mode off takes the marks and the colours away, and colors brings them back without a drawn sky", async ({ page }) => {
    await withSky(page, "", "");
    await drawn(page);
    await change(page, { mode: "off" });
    expect(await marks(page)).toEqual(["data-cosmos-mode"]);
    for (const name of ["--cosmos-sky-top", "--cosmos-sky-bottom", "--cosmos-text"]) {
      expect(await prop(page, name)).toBe("rgb(0, 0, 0)");
    }
    await change(page, { mode: "colors" });
    expect(await marks(page)).toEqual(ALL_MARKS);
    const painted = await paintsOf(page);
    for (const moment of ["noon", "night"]) {
      await pin(page, { ...BERLIN, time: MOMENTS[moment] });
      expect(await prop(page, "--cosmos-stage")).toBe(moment === "noon" ? "day" : "night");
    }
    await settle(page);
    expect(await paintsOf(page)).toBe(painted);
  });

  test("the cookie cosmos comes with the first change, stays a year and holds no place", async ({ page }) => {
    await withSky(page, `latitude="${BERLIN.latitude}" longitude="${BERLIN.longitude}"`, "");
    await drawn(page);
    await page.evaluate(() => (window.cosmos.open(), window.cosmos.close(), window.cosmos.explore(), window.cosmos.leave()));
    await settle(page);
    expect(await cookie(page)).toBeUndefined();
    await change(page, { labels: "click" });
    const kept = await written(page);
    expect(Math.abs(kept.expires - Date.now() / 1000 - YEAR)).toBeLessThan(60 * 60);
    expect(decodeURIComponent(kept.value)).toContain("labels=click");
    expect(decodeURIComponent(kept.value)).not.toMatch(/52|13|lat|lon/i);
  });
});
