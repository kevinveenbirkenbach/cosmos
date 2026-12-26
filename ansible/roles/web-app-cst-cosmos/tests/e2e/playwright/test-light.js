const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { PANEL, notice, loading, full, held, opener, openingSettings, fileAt, missing, requestsOf, appBaseUrl, BERLIN, MOMENTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, openSky, settledSky, settle, repaint, servePage, recordCspViolations, cspViolations, FULL, probePath, probe, watchProblems, hide } = require("./_cosmos");

const FIRST_SKY = [
  "astro/astro.js", "astro/math.js", "astro/paths.js", "astro/planets.js", "cosmos.js", "dom.js", "explore/phone.js", "globe/element.js",
  "globe/model.js", "globe/shared.js", "layers.js", "panel/credits.js", "prefs.js", "sky.js", "upstream/data.js", "view.js",
];
const ON_DEMAND = ["explore/card.js", "explore/explore.js", "panel/panel.js"];
const WAYS = {
  "its key": (page) => page.keyboard.press("Alt+Shift+KeyC"),
  "a click": (page) => page.locator("#opener").click(),
  "window.cosmos.open()": (page) => page.evaluate(() => void window.cosmos.open()),
};
const countLookups = (page) =>
  page.addInitScript(() => {
    window.__lookups = { reads: 0, parses: 0, zones: 0 };
    const { get, set } = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    Object.defineProperty(Document.prototype, "cookie", {
      configurable: true,
      get() {
        window.__lookups.reads += 1;
        return get.call(this);
      },
      set,
    });
    window.URLSearchParams = new Proxy(URLSearchParams, {
      construct: (made, values) => {
        window.__lookups.parses += 1;
        return new made(...values);
      },
    });
    Intl.DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
      apply: (made, _, values) => {
        window.__lookups.zones += 1;
        return new made(...values);
      },
    });
  });
const lookups = (page) => page.evaluate(() => ({ ...window.__lookups }));

test("a turn reads the settings cookie at most as it arrives and in its frame, parses nothing, and only a refresh asks for the timezone", async ({ page }) => {
  await page.clock.install({ time: new Date(MOMENTS.night) });
  await countLookups(page);
  await openSky(page);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => (window.cosmos.settings = { labels: "click" }));
  const before = await lookups(page);
  for (let azimuth = 10; azimuth <= 50; azimuth += 10) {
    await repaint(page, () => pin(page, { azimuth }));
  }
  const { reads, parses, zones } = await lookups(page);
  expect({ parses, zones }, "five frames of a turning sky").toEqual({ parses: before.parses, zones: before.zones });
  expect(reads - before.reads).toBeLessThanOrEqual(10);
  await page.evaluate(() => window.cosmos.refresh());
  expect(await lookups(page), "one refresh").toMatchObject({ parses, zones: zones + 1 });
});

test("a page whose visitor opens nothing loads exactly the modules of the first sky", async ({ page }) => {
  const names = requestsOf(page);
  await probe(page, FULL, "<main><h1>Calendar</h1></main>", { config: { zone: "Europe/Berlin" } });
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  expect([...names].sort()).toEqual(FIRST_SKY);
  await page.evaluate(() => window.cosmos.open());
  const opened = names.slice(FIRST_SKY.length).filter((name) => name !== "upstream/lights.js");
  expect(opened, "besides the lights of its small globe the first open brings the panel, once").toEqual(["panel/panel.js"]);
  await page.evaluate(() => window.cosmos.close());
  await page.evaluate(() => window.cosmos.open());
  await page.evaluate(() => window.cosmos.explore());
  await expect(sky(page)).toHaveAttribute("role", "application");
  expect(names.filter((name) => FIRST_SKY.includes(name) || ON_DEMAND.includes(name))).toHaveLength(FIRST_SKY.length + ON_DEMAND.length);
});

test("a slow line waits for cosmos.js and then once: every module of the first sky is asked for before one of them is answered", async ({ page }) => {
  const names = requestsOf(page);
  const gate = await held(page, /\/js\/(?!cosmos\.js)/);
  await probe(page, FULL, "<main><h1>Calendar</h1></main>", { config: { zone: "Europe/Berlin" }, navigation: { waitUntil: "commit" } });
  await expect.poll(() => [...names].sort()).toEqual(FIRST_SKY);
  gate.open();
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
});

for (const [way, open] of Object.entries(WAYS)) {
  test(`the first open by ${way} counts as open at once and puts the focus on the current mode, also on a slow line`, async ({ page }) => {
    const gate = await held(page, PANEL);
    await openSky(page);
    await opener(page);
    await open(page);
    expect(await panelOpen(page), "open while the panel still loads").toBe(true);
    await expect(loading(page)).toHaveText("The Cosmos settings are loading.");
    await expect(page.locator("#opener"), "waiting takes no focus away").toBeFocused();
    gate.open();
    await expect(full(page)).toBeFocused();
    expect(await panelOpen(page)).toBe(true);
    await expect(loading(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("#opener"), "closing gives the focus back").toBeFocused();
    expect(await panelOpen(page)).toBe(false);
  });
}

test("Esc while the settings load cancels the open, and the late panel stays closed", async ({ page }) => {
  const gate = await openingSettings(page);
  await page.keyboard.press("Escape");
  expect(await panelOpen(page)).toBe(false);
  const arrived = page.waitForResponse(PANEL);
  gate.open();
  await arrived;
  await settle(page);
  expect(await panelOpen(page)).toBe(false);
  await expect(page.locator("#opener")).toBeFocused();
});

test("with the panel answered 404 the visitor reads it and reaches the sources, and the next use asks again", async ({ page }) => {
  const problems = watchProblems(page);
  const { back, asked } = await missing(page, "panel/panel.js");
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(notice(page)).toHaveText("The Cosmos settings could not be loaded. Open them again, or reload the page.");
  await expect(sky(page).getByRole("link", { name: "All sources and notices" })).toHaveAttribute("href", /NOTICE\.md$/);
  expect(await panelOpen(page)).toBe(false);
  const before = asked();
  await back();
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(full(page)).toBeFocused();
  await expect(notice(page)).toHaveCount(0);
  expect(asked()).toBeGreaterThan(before);
  expect(problems).toEqual([]);
});

test("a second failure in a row still shows one link to the sources, and none while the settings load again", async ({ page }) => {
  const answers = [];
  await page.route(PANEL, (route) => new Promise((done) => answers.push(() => done(route.fulfill({ status: 404 })))));
  const sources = sky(page).getByRole("link", { name: "All sources and notices" });
  await openSky(page);
  for (const round of [1, 2]) {
    await page.keyboard.press("Alt+Shift+KeyC");
    await expect.poll(() => answers.length).toBe(round);
    await expect(sources).toHaveCount(0);
    answers[round - 1]();
    await expect(notice(page)).toBeVisible();
    await expect(sources).toHaveCount(1);
  }
});

for (const name of ON_DEMAND) {
  test(`with ${name} answered 404 the explore mode says so and ends, and the next use asks again`, async ({ page }) => {
    const problems = watchProblems(page);
    const addresses = [];
    page.on("request", (request) => request.url().includes(name) && addresses.push(request.url()));
    const { back, asked } = await missing(page, name);
    await page.evaluate(() => window.cosmos.explore());
    await expect(notice(page)).toHaveText("The controls for exploring the sky could not be loaded. Try again, or reload the page.");
    expect(await page.evaluate(() => window.cosmos.settings.explore), "a sky without controls is left again").toBe(false);
    await expect(page.locator("#opener"), "leaving gives the focus back").toBeFocused();
    const before = asked();
    await back();
    await page.evaluate(() => window.cosmos.explore());
    await expect(sky(page)).toHaveAttribute("role", "application");
    await expect(notice(page)).toHaveCount(0);
    expect(asked()).toBeGreaterThan(before);
    expect(new Set(addresses).size, "WebKit never asks a failed address again").toBe(addresses.length);
    expect(problems).toEqual([]);
  });
}

test("without the controls for exploring the settings still open", async ({ page }) => {
  await missing(page, "explore/card.js");
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(full(page)).toBeFocused();
});

test("the sky turns to exploring before its controls arrive, and Esc leaves it then too", async ({ page }) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await opener(page);
  await page.keyboard.press("Alt+Shift+KeyX");
  const waiting = await page.evaluate(() => ({ ...window.cosmos.settings, ...document.querySelector("cosmos-sky").view, role: document.querySelector("cosmos-sky").getAttribute("role") }));
  expect(waiting).toMatchObject({ explore: true, open: false, fov: 90, role: null });
  await expect(sky(page).getByRole("button", { name: "Leave the sky (Esc)" })).toBeVisible();
  await expect(loading(page)).toHaveText("The controls for exploring the sky are loading.");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
  await expect(loading(page)).toHaveCount(0);
  await page.keyboard.press("Alt+Shift+KeyX");
  const paints = await paintsOf(page);
  gate.open();
  await expect(sky(page)).toHaveAttribute("role", "application");
  await expect(loading(page)).toHaveCount(0);
  const taken = await page.evaluate(() => document.querySelector("cosmos-sky").view);
  expect({ azimuth: taken.azimuth, altitude: taken.altitude, fov: taken.fov }, "the arriving controls take the view as it stands").toEqual({ azimuth: waiting.azimuth, altitude: waiting.altitude, fov: waiting.fov });
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(paints);
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").view.azimuth)).not.toBe(waiting.azimuth);
});

test("Esc cancels the settings asked for while the controls for exploring load, and Esc once more leaves the sky", async ({ page }) => {
  await held(page, PANEL);
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyX");
  await expect(loading(page)).toHaveText("The controls for exploring the sky are loading.");
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(loading(page)).toHaveText("The Cosmos settings are loading.");
  await page.keyboard.press("Escape");
  await expect(loading(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.cosmos.settings)).toMatchObject({ open: false, explore: true });
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
});

test("one changed setting is one repaint, and a hidden tab none", async ({ page }) => {
  await page.clock.install({ time: new Date(MOMENTS.night) });
  await settledSky(page);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => window.cosmos.open());
  await settle(page);
  for (const [name, value] of [["horizon", "off"], ["planets", "on"], ["daystars", "on"], ["paths", ["sun"]], ["span", "long"]]) {
    const before = await paintsOf(page);
    await page.evaluate(([key, next]) => (window.cosmos.settings = { [key]: next }), [name, value]);
    await settle(page);
    expect((await paintsOf(page)) - before, `${name} changed`).toBe(1);
  }
  await hide(page, true);
  const hidden = await paintsOf(page);
  await page.evaluate(() => (window.cosmos.settings = { planets: "off" }));
  await page.evaluate(() => window.cosmos.refresh());
  await page.waitForTimeout(resolveTimeout(500));
  expect(await paintsOf(page)).toBe(hidden);
});

test("twenty rounds of panel and explore mode leave the elements and style sheets of the first", async ({ page }) => {
  await openSky(page);
  const round = async () => {
    await page.evaluate(async () => {
      const { cosmos } = window;
      await cosmos.open();
      cosmos.close();
      await cosmos.explore();
      cosmos.leave();
    });
    await settle(page);
    return page.evaluate(() => {
      const { shadowRoot } = document.querySelector("cosmos-sky");
      const nodes = [...shadowRoot.querySelectorAll("*")].map((node) => `${node.localName}.${node.getAttribute("class")}`);
      return { nodes, sheets: shadowRoot.adoptedStyleSheets.length, outside: document.adoptedStyleSheets.length };
    });
  };
  const first = await round();
  expect(first.nodes.length).toBeGreaterThan(50);
  for (let index = 1; index < 19; index += 1) {
    await round();
  }
  expect(await round()).toEqual(first);
});

test("the sky names itself and its keys to a screen reader when the first controls arrive", async ({ page }) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await page.evaluate(() => {
    window.__heard = [];
    document.querySelector("cosmos-sky").addEventListener("focus", ({ target }) => window.__heard.push(`${target.getAttribute("role")}: ${target.getAttribute("aria-label")}`));
  });
  await page.keyboard.press("Alt+Shift+KeyX");
  await expect(loading(page)).toHaveCount(1);
  gate.open();
  await expect(sky(page)).toHaveAttribute("role", "application");
  expect((await page.evaluate(() => window.__heard)).at(-1)).toMatch(/^application: Sky: the arrow keys turn it/);
  await expect(sky(page)).toBeFocused();
});

test("while the controls load the page behind stays where it was, and a tap on the sky says again what is missing", async ({ page }) => {
  await held(page, PANEL);
  await openSky(page);
  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<div style="block-size: 400vh"></div>'));
  await page.keyboard.press("Alt+Shift+KeyX");
  await expect(loading(page)).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 400);
  await settle(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.mouse.click(200, 400);
  await expect(loading(page)).toHaveText("The controls for exploring the sky are loading.");
});

test("a page translated while the settings load still gets its panel", async ({ page }) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyC");
  await loading(page).evaluate((node) => (node.textContent = "Die Einstellungen werden geladen."));
  gate.open();
  await expect(full(page)).toBeFocused();
});

for (const width of [320, 390, 768]) {
  test(`at ${width} pixels the failure leaves the link of the start page free, and one click on it asks again`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route(PANEL, (route) => route.fulfill({ status: 404 }));
    await openSky(page);
    const link = page.locator("a[data-cosmos-open]");
    await link.click();
    await expect(notice(page)).toBeVisible();
    await page.unroute(PANEL);
    await link.click();
    await expect(full(page)).toBeFocused();
  });
}

test("under a policy of script-src 'self' the first use of the panel and of the explore mode works", async ({ page }) => {
  await recordCspViolations(page);
  await servePage(page, probePath(), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos policy</title><script type="module" src="${FULL}"></script></head><body><cosmos-sky></cosmos-sky></body></html>`, SELF_ONLY_CSP);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await page.evaluate(() => document.querySelector("cosmos-sky").open());
  await expect(full(page)).toBeFocused();
  await page.evaluate(() => document.querySelector("cosmos-sky").explore());
  await expect(sky(page)).toHaveAttribute("role", "application");
  expect(await cspViolations(page)).toEqual([]);
});

for (const [file, value] of [["panel/panel.js", "labels=always"], ["upstream/names.js", "labels=always"], ["upstream/constellations.js", "constellations=on"]]) {
  test(`a sky with ${value} asks for a missing ${file} at most once a minute, however often it turns`, async ({ page }) => {
    await page.context().addCookies([{ name: "cosmos", value, url: appBaseUrl }]);
    await page.route(fileAt(file), (route) => route.fulfill({ status: 404 }));
    const names = requestsOf(page);
    const asked = () => names.filter((name) => name === file).length;
    await openSky(page);
    await expect.poll(asked).toBeGreaterThan(0);
    await settle(page);
    const before = asked();
    for (let azimuth = 10; azimuth <= 50; azimuth += 10) {
      await repaint(page, () => pin(page, { azimuth }));
    }
    expect(asked()).toBe(before);
  });
}

test("star names whose files are missing are told in the settings", async ({ page }) => {
  await page.context().addCookies([{ name: "cosmos", value: "labels=always", url: appBaseUrl }]);
  await page.route(/\/explore\/card\.js/, (route) => route.fulfill({ status: 404 }));
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(notice(page)).toHaveText("The star names could not be loaded. Cosmos asks for them again when it needs them.");
});

test("a browser without popovers still explores the sky and leaves it", async ({ page }) => {
  await page.addInitScript(() => ["showPopover", "hidePopover", "togglePopover", "popover"].forEach((name) => delete HTMLElement.prototype[name]));
  const problems = watchProblems(page);
  await openSky(page);
  await opener(page);
  await page.keyboard.press("Alt+Shift+KeyX");
  await expect(sky(page)).toHaveAttribute("role", "application");
  const before = await page.evaluate(() => document.querySelector("cosmos-sky").view.azimuth);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").view.azimuth)).not.toBe(before);
  await page.keyboard.press("Escape");
  await expect(page.locator("#opener")).toBeFocused();
  expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
  expect(problems).toEqual([]);
});
