const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, BERLIN, MOMENTS, HOURS, sky, group, panelOpen, contrastsOf, glyphContrasts, pin, settle, recordTexts, freshTexts, gotoOnion, panelShown, missingTwice } = require("./_cosmos");

const JUPITER_HIGH = "2026-12-22T03:00:00Z";
const BODIES = ["sun", "moon", "stars", "mercury", "venus", "mars", "jupiter", "saturn"];
const ALL_ON = { planets: "on", daystars: "on", span: "long", paths: BODIES, constellations: "on" };
const DEFAULTS = { planets: "off", daystars: "off", span: "day", paths: [], constellations: "off" };
const FIGURE_FILE = "/upstream/constellations.js";
const LABELS = {
  planets: "Draw the planets Mercury, Venus, Mars, Jupiter and Saturn",
  constellations: "Draw the 88 constellations as stick figures with their Latin names, the zodiac highlighted along the ecliptic",
  daystars: "Keep stars, planets and constellation lines visible by day, dimmed with a dark outline",
  sunPath: "Draw the path of the sun",
  moonPath: "Draw the path of the moon",
  planetPaths: "Draw the paths of the five planets",
  starPaths: "Draw the daily circles of the brightest stars",
  span: "Draw the long paths: the sun over a year, the moon over a month, the planets over 13 months",
};
const toggle = (page, name) => sky(page).locator(`.panel button[aria-label="${LABELS[name]}"]`);
const fingerprint = async (page) => {
  await settle(page);
  return page.evaluate(() => {
    const canvas = document.querySelector("cosmos-sky").shadowRoot.querySelector("canvas");
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let index = 0; index < data.length; index += 1) {
      hash = Math.imul(hash ^ data[index], 16777619) >>> 0;
    }
    return `${canvas.width}x${canvas.height}:${hash}`;
  });
};
const settingsTo = (page, values) => page.evaluate((next) => (window.cosmos.settings = next), values);
const cosmosCookie = async (page) => (await page.context().cookies()).filter((entry) => entry.name === "cosmos").map((entry) => entry.value).join("");
const focusedLabel = (page) => page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.activeElement?.getAttribute("aria-label") ?? null);
const reach = async (page, label) => {
  for (let step = 0; step < 40 && (await focusedLabel(page)) !== label; step += 1) {
    await page.keyboard.press("Tab");
  }
  expect(await focusedLabel(page)).toBe(label);
};
const drawnBody = (page, name) => page.evaluate((wanted) => document.querySelector("cosmos-sky").bodies.find((point) => point.planet === wanted) || null, name);
const pinned = async (page, time) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, { ...BERLIN, time });
};
const writesOrion = async (page) => (await freshTexts(page)).some(({ text }) => text === "Orion");

test.describe("sky layers", () => {
  test("every layer at its default, and a cookie of the release before, draw the pixels of a sky without a cookie", async ({ page }) => {
    let night = "";
    for (const time of [MOMENTS.noon, MOMENTS.night]) {
      await page.context().clearCookies({ name: "cosmos" });
      await pinned(page, time);
      night = await fingerprint(page);
      const fresh = await page.evaluate(() => document.querySelector("cosmos-sky").settings);
      await settingsTo(page, DEFAULTS);
      expect(await fingerprint(page), `layers at their defaults at ${time}`).toBe(night);
      await page.context().clearCookies({ name: "cosmos" });
      await page.context().addCookies([{ name: "cosmos", value: "mode=full&horizon=on&labels=never&wiki=off", url: appBaseUrl }]);
      await pinned(page, time);
      expect(await fingerprint(page), `an old cookie at ${time}`).toBe(night);
      expect(await page.evaluate(() => document.querySelector("cosmos-sky").settings)).toEqual(fresh);
    }
    await settingsTo(page, { planets: "on" });
    expect(await fingerprint(page), "the planets change the night sky, so the comparison above can tell").not.toBe(night);
  });

  test("each layer switch in the panel sticks in the cosmos cookie across a reload", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await page.evaluate(() => window.cosmos.open());
    for (const name of Object.keys(LABELS)) {
      await expect(toggle(page, name)).toHaveAttribute("aria-pressed", "false");
      await toggle(page, name).click();
      await expect(toggle(page, name)).toHaveAttribute("aria-pressed", "true");
    }
    await page.reload();
    await page.evaluate(() => window.cosmos.open());
    for (const name of Object.keys(LABELS)) {
      await expect(toggle(page, name), `${name} after the reload`).toHaveAttribute("aria-pressed", "true");
    }
    const value = new URLSearchParams(await cosmosCookie(page));
    expect(Object.fromEntries(["planets", "daystars", "span", "constellations"].map((name) => [name, value.get(name)]))).toEqual({ planets: "on", daystars: "on", span: "long", constellations: "on" });
    expect(value.get("paths").split(".").sort()).toEqual([...BODIES].sort());
  });

  test("the layer toggles are reachable by Tab and switch with Enter and Space", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await page.keyboard.press("Alt+Shift+KeyC");
    await expect.poll(() => focusedLabel(page)).toBe("Show the full sky");
    const order = await page.evaluate(
      (labels) =>
        Array.from(document.querySelector("cosmos-sky").shadowRoot.querySelectorAll(".panel button"))
          .map((button) => button.getAttribute("aria-label"))
          .filter((label) => labels.includes(label)),
      Object.values(LABELS)
    );
    expect([...order].sort(), "every new button is in the panel").toEqual(Object.values(LABELS).sort());
    for (const label of order) {
      const name = Object.keys(LABELS).find((key) => LABELS[key] === label);
      await reach(page, label);
      await page.keyboard.press("Enter");
      await expect(toggle(page, name), `Enter switches ${name} on`).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Space");
      await expect(toggle(page, name), `Space switches ${name} off`).toHaveAttribute("aria-pressed", "false");
    }
    for (const name of Object.keys(LABELS)) {
      const node = toggle(page, name);
      await expect(node).toHaveAttribute("title", await node.getAttribute("aria-label"));
      await expect(node).toHaveAttribute("aria-pressed", /^(true|false|mixed)$/);
    }
  });

  test("the Planets toggle reads mixed while some planet paths are on, and the next press switches all five on", async ({ page }) => {
    const planets = toggle(page, "planetPaths");
    const paths = () => page.evaluate(() => [...window.cosmos.settings.paths].sort());
    await pinned(page, MOMENTS.night);
    await settingsTo(page, { paths: ["sun", "mars"] });
    await page.evaluate(() => window.cosmos.open());
    await expect(planets).toHaveAttribute("aria-pressed", "mixed");
    await planets.click();
    await expect(planets).toHaveAttribute("aria-pressed", "true");
    expect(await paths(), "all five planets, and the sun stays").toEqual(["jupiter", "mars", "mercury", "saturn", "sun", "venus"]);
    await planets.click();
    await expect(planets).toHaveAttribute("aria-pressed", "false");
    expect(await paths(), "no planet, and the sun stays").toEqual(["sun"]);
  });

  test("off, mixed and on differ by more than their colour", async ({ page }) => {
    await pinned(page, MOMENTS.night);
    await page.evaluate(() => window.cosmos.open());
    const shape = () =>
      toggle(page, "planetPaths").evaluate((node) => {
        const style = getComputedStyle(node);
        const names = [...style].filter((name) => !/color|background|size|origin/.test(name));
        return JSON.stringify(names.map((name) => [name, style.getPropertyValue(name)]).filter(([, value]) => !/rgb|color/.test(value)));
      });
    const seen = [];
    for (const [paths, state] of [[[], "false"], [["mars"], "mixed"], [["mercury", "venus", "mars", "jupiter", "saturn"], "true"]]) {
      await settingsTo(page, { paths });
      await expect(toggle(page, "planetPaths")).toHaveAttribute("aria-pressed", state);
      seen.push(await shape());
    }
    expect(new Set(seen).size).toBe(3);
  });

  test("every group of the panel shows the name it has for a screen reader, and every button a word of its own label", async ({ page }) => {
    await pinned(page, MOMENTS.night);
    await pin(page, { tiles: `${appBaseUrl}/no-tiles` });
    await page.evaluate(() => window.cosmos.open());
    const groups = await sky(page).locator('.panel [role="group"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
    expect(groups.length).toBeGreaterThan(4);
    for (const name of groups) {
      await expect(group(page, name).getByText(name, { exact: true }).first()).toBeVisible();
    }
    const words = await sky(page).locator('.panel [role="group"] button').evaluateAll((nodes) => nodes.filter((node) => node.checkVisibility()).map((node) => [node.getAttribute("aria-label").toLowerCase(), node.parentElement.innerText.trim().toLowerCase()]));
    expect(words.length).toBeGreaterThan(15);
    expect(words.filter(([label, word]) => !word || !label.includes(word))).toEqual([]);
  });

  test("text, signs and focus rings of the panel hold their contrast at noon, dusk and night, and switched off", async ({ page }) => {
    test.slow();
    await pinned(page, MOMENTS.noon);
    const check = async (moment) => {
      await page.evaluate(() => window.cosmos.open());
      const { texts, rings, weak } = await contrastsOf(page, ".panel", sky(page).locator(".panel :is(button, summary):visible"));
      expect(texts).toBeGreaterThan(15);
      expect(rings).toBeGreaterThan(40);
      expect(weak, `text and rings, ${moment}`).toEqual([]);
      expect((await glyphContrasts(page, ".panel button")).filter(({ ratio }) => ratio < 3), `signs, ${moment}`).toEqual([]);
    };
    for (const [moment, time] of HOURS) {
      await pin(page, { time });
      await check(moment);
    }
    await settingsTo(page, { mode: "off" });
    await check("off");
  });

  test("constellations that cannot be loaded are named in an announced element beside their switch, and switched on again they are asked for under a new address", async ({ page }) => {
    const { failed, arrived } = await missingTwice(page, "upstream/constellations.js");
    await recordTexts(page);
    await pinned(page, MOMENTS.night);
    await page.evaluate(() => window.cosmos.open());
    const said = group(page, "Sky").getByRole("status");
    await expect(said).toBeEmpty();
    await toggle(page, "constellations").click();
    for (const times of [1, 2]) {
      await failed(times);
      await expect(said).toHaveText(/constellations could not be loaded.+tries again by itself/);
      await toggle(page, "constellations").click();
      await expect(said, "the message goes with its layer").toBeEmpty();
      await toggle(page, "constellations").click();
    }
    await expect.poll(() => writesOrion(page), { message: "the third try draws the figures" }).toBe(true);
    await expect(said).toBeEmpty();
    arrived();
  });

  test("the Sky and Paths rows show in the full mode only", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await page.evaluate(() => window.cosmos.open());
    const rows = [sky(page).locator('.panel [role="group"][aria-label="Sky"]'), sky(page).locator('.panel [role="group"][aria-label="Paths"]')];
    for (const row of rows) {
      await expect(row).toBeVisible();
    }
    for (const mode of ["colors", "off"]) {
      await settingsTo(page, { mode });
      await page.evaluate(() => window.cosmos.open());
      for (const row of rows) {
        await expect(row, `hidden in ${mode}`).toBeHidden();
      }
    }
  });

  test("with every layer on the panel fits a 360 px wide phone without horizontal scrolling", async ({ browser }, testInfo) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 360, height: 740 } });
    const page = await context.newPage();
    await pinned(page, MOMENTS.night);
    await settingsTo(page, ALL_ON);
    await page.evaluate(() => window.cosmos.open());
    const fit = await page.evaluate(() => {
      const panel = document.querySelector("cosmos-sky").shadowRoot.querySelector(".panel");
      const box = panel.getBoundingClientRect();
      return { right: box.right, scroll: panel.scrollWidth - panel.clientWidth, page: document.documentElement.scrollWidth };
    });
    expect(fit.right).toBeLessThanOrEqual(360);
    expect(fit.scroll).toBeLessThanOrEqual(0);
    expect(fit.page).toBeLessThanOrEqual(360);
    await testInfo.attach("layers-panel-phone", { body: await page.screenshot(), contentType: "image/png" });
    await context.close();
  });

  test("a click near Jupiter in explore opens its card with magnitude, rising, setting and its own path toggle", async ({ page }, testInfo) => {
    await pinned(page, JUPITER_HIGH);
    await pin(page, { azimuth: "180", altitude: "45" });
    await settingsTo(page, { planets: "off" });
    await settle(page);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").bodies), "planets off draws no planet").toEqual([]);
    await settingsTo(page, { planets: "on" });
    await page.evaluate(() => window.cosmos.explore());
    await expect.poll(() => drawnBody(page, "jupiter"), { message: "Jupiter is drawn", timeout: resolveTimeout(10_000) }).toBeTruthy();
    const jupiter = await drawnBody(page, "jupiter");
    await page.mouse.click(jupiter.x + 6, jupiter.y + 5);
    const card = sky(page).locator(".card");
    await expect(card).toHaveAttribute("aria-label", "Jupiter");
    for (const fact of ["Magnitude", "Rises", "Sets"]) {
      await expect(card).toContainText(fact);
    }
    const track = card.locator('button[aria-label="Draw the path of Jupiter"]');
    await expect(track).toHaveAttribute("aria-pressed", "false");
    await reach(page, "Draw the path of Jupiter");
    await page.keyboard.press("Enter");
    await expect(track, "Enter switches it on").toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(track, "Space switches it off").toHaveAttribute("aria-pressed", "false");
    await track.click();
    await expect(track).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").settings.paths)).toEqual(["jupiter"]);
    await testInfo.attach("planet-card-jupiter", { body: await page.screenshot(), contentType: "image/png" });
    await page.evaluate(() => window.cosmos.leave());
    await page.evaluate(() => window.cosmos.open());
    await expect(toggle(page, "planetPaths")).toHaveAttribute("aria-pressed", "mixed");
    await toggle(page, "planetPaths").click();
    await expect(toggle(page, "planetPaths")).toHaveAttribute("aria-pressed", "true");
  });

  test("a planet with its path on is drawn with the planets off, and the planets carry their symbol while labels are always", async ({ page }) => {
    await recordTexts(page);
    await pinned(page, JUPITER_HIGH);
    await pin(page, { azimuth: "180", altitude: "45" });
    const texts = async () => (await freshTexts(page)).map(({ text }) => text.replace(/\ufe0e/g, ""));
    const symbols = async () => (await texts()).filter((text) => /^[☿♀♂♃♄]$/.test(text));
    await settingsTo(page, { planets: "off", paths: ["jupiter"] });
    await settle(page);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").bodies.map(({ planet }) => planet))).toEqual(["jupiter"]);
    expect(await symbols()).toEqual([]);
    await settingsTo(page, { planets: "on", labels: "always" });
    await expect.poll(texts, "the star names are there and take their places first").toContain("Regulus");
    expect(await symbols()).toContain("♂");
    await settingsTo(page, { labels: "never" });
    expect(await symbols()).toEqual([]);
  });

  test("paths, planets and stars by day each change the sky and leave screenshots for review", async ({ page }, testInfo) => {
    const shots = [
      ["paths-day-noon", MOMENTS.noon, { paths: ["sun", "moon"], span: "day" }],
      ["paths-long-night", MOMENTS.night, { paths: BODIES, span: "long" }],
      ["planets-night", MOMENTS.night, { planets: "on" }],
      ["daystars-noon", MOMENTS.noon, { daystars: "on", planets: "on" }],
    ];
    for (const [name, time, values] of shots) {
      await page.context().clearCookies({ name: "cosmos" });
      await pinned(page, time);
      const before = await fingerprint(page);
      await settingsTo(page, values);
      expect(await fingerprint(page), `${name} changes the canvas`).not.toBe(before);
      await testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
    }
  });

  test("stars by day shows Sirius at noon, hides every star without it, and leaves the night sky unchanged", async ({ page }) => {
    await pinned(page, MOMENTS.noon);
    await settingsTo(page, { labels: "always" });
    await settle(page);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").stars.length), "no star by day without the switch").toBe(0);
    await settingsTo(page, { daystars: "on" });
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.some((point) => point.name === "Sirius")), { message: "Sirius is drawn at noon", timeout: resolveTimeout(10_000) }).toBe(true);
    await settingsTo(page, { labels: "never", daystars: "off" });
    await pin(page, { time: MOMENTS.night });
    const night = await fingerprint(page);
    await settingsTo(page, { daystars: "on" });
    expect(await fingerprint(page), "stars by day leaves the night alone").toBe(night);
  });

  test("with stars by day off no star is drawn at any moment of a day while the sun is above -6 degrees", async ({ page }) => {
    await pinned(page, MOMENTS.noon);
    const days = ["2026-03-20", "2026-06-21", "2026-12-21"];
    const sampled = await page.evaluate((dates) => {
      const element = document.querySelector("cosmos-sky");
      const samples = [];
      for (const date of dates) {
        for (let minute = 0; minute < 1440; minute += 10) {
          element.setAttribute("time", new Date(Date.parse(`${date}T00:00:00Z`) + minute * 60000).toISOString());
          const altitude = Number(getComputedStyle(document.documentElement).getPropertyValue("--cosmos-sun-altitude"));
          samples.push({ date, minute, altitude, stars: element.stars.length });
        }
      }
      return samples;
    }, days);
    const lit = sampled.filter(({ altitude }) => altitude > -6);
    const dark = sampled.filter(({ altitude }) => altitude < -12);
    expect(lit.length, "the sampled days hold many moments with the sun above -6 degrees").toBeGreaterThan(100);
    expect(dark.some(({ stars }) => stars > 0), "stars are drawn once the sun is well below -6 degrees").toBe(true);
    expect(lit.filter(({ stars }) => stars > 0), "no star is drawn while the sun is above -6 degrees").toEqual([]);
  });

  test("the constellations write Orion near its figure while on, nothing while off, are credited in the panel either way, and stay on across a reload", async ({ page }, testInfo) => {
    await recordTexts(page);
    await pinned(page, MOMENTS.night);
    await settingsTo(page, { labels: "always" });
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.some((point) => point.name === "Betelgeuse")), { message: "the star names are loaded", timeout: resolveTimeout(10_000) }).toBe(true);
    expect(await writesOrion(page), "no constellation name with the layer off").toBe(false);
    await page.evaluate(() => window.cosmos.open());
    const credit = sky(page).locator('.panel details.credits li[data-credit="figures"]');
    await sky(page).locator(".panel details.credits > summary").click();
    await expect(credit, "the figures are credited with the layer off").toHaveCount(1);
    await toggle(page, "constellations").click();
    await expect(toggle(page, "constellations")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => writesOrion(page), { message: "Orion is written", timeout: resolveTimeout(10_000) }).toBe(true);
    const orion = (await freshTexts(page)).find(({ text }) => text === "Orion");
    const figure = await page.evaluate(() => document.querySelector("cosmos-sky").stars.filter((point) => ["Betelgeuse", "Rigel", "Bellatrix", "Saiph"].includes(point.name)));
    expect(figure.length, "the four corner stars of Orion are drawn").toBe(4);
    const [xs, ys] = [figure.map(({ x }) => x), figure.map(({ y }) => y)];
    expect(orion.x, "Orion's name within its figure, across").toBeGreaterThanOrEqual(Math.min(...xs) - 40);
    expect(orion.x).toBeLessThanOrEqual(Math.max(...xs) + 40);
    expect(orion.y, "Orion's name within its figure, up and down").toBeGreaterThanOrEqual(Math.min(...ys) - 40);
    expect(orion.y).toBeLessThanOrEqual(Math.max(...ys) + 40);
    await expect(credit, "the figures are credited with the layer on").toHaveCount(1);
    await page.evaluate(() => window.cosmos.close());
    await testInfo.attach("constellations-night", { body: await page.screenshot(), contentType: "image/png" });
    await page.reload();
    await pin(page, { ...BERLIN, time: MOMENTS.night });
    await page.evaluate(() => window.cosmos.open());
    await expect(toggle(page, "constellations"), "constellations after the reload").toHaveAttribute("aria-pressed", "true");
    expect(new URLSearchParams(await cosmosCookie(page)).get("constellations")).toBe("on");
    await expect.poll(() => writesOrion(page), { message: "Orion is written after the reload", timeout: resolveTimeout(10_000) }).toBe(true);
    await toggle(page, "constellations").click();
    await expect(toggle(page, "constellations")).toHaveAttribute("aria-pressed", "false");
    expect(await writesOrion(page), "no constellation name once switched off").toBe(false);
    await sky(page).locator(".panel details.credits > summary").click();
    await expect(credit, "the figures stay credited after switching the layer off").toHaveCount(1);
  });

  test("with every layer on cosmos makes no request, stores nothing and sets no other cookie", async ({ page }) => {
    await pinned(page, MOMENTS.night);
    await page.waitForTimeout(resolveTimeout(500));
    const storage = () => page.evaluate(() => Object.keys(localStorage).sort());
    const stored = await storage();
    const names = async () => (await page.context().cookies()).map((entry) => entry.name).filter((name) => name !== "cosmos").sort();
    const cookies = await names();
    await page.evaluate(() => window.cosmos.open());
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    await settingsTo(page, { ...ALL_ON, constellations: "off" });
    await pin(page, { time: MOMENTS.noon });
    await page.waitForTimeout(resolveTimeout(1000));
    expect(requests, "planets, stars by day and paths make no request at all").toEqual([]);
    await settingsTo(page, { constellations: "on" });
    await expect.poll(() => requests.length, { message: "the figures load their own line file", timeout: resolveTimeout(10_000) }).toBeGreaterThan(0);
    await page.waitForTimeout(resolveTimeout(1000));
    expect(requests, "the figures load one request, no more").toHaveLength(1);
    expect(new URL(requests[0]).origin, "the line file comes from cosmos's own origin").toBe(new URL(appBaseUrl).origin);
    expect(new URL(requests[0]).pathname.endsWith(FIGURE_FILE), "and it is the constellation line file").toBe(true);
    expect(await storage(), "no new storage entry").toEqual(stored);
    expect(await names(), "no cookie beyond the cosmos cookie").toEqual(cookies);
    expect(await cosmosCookie(page)).toContain("planets=on");
  });
});

test("a click into a field of the page closes the panel and leaves the focus in that field", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<input id="probe-field">'));
  await page.locator("[data-cosmos-open]").click();
  await panelShown(page);
  await page.locator("#probe-field").click();
  await expect.poll(() => panelOpen(page)).toBe(false);
  await page.keyboard.type("hello");
  await expect(page.locator("#probe-field")).toHaveValue("hello");
});
