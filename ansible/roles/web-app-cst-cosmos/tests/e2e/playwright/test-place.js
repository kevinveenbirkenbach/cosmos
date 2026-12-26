const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, sky, group, pin, servePage, attr, stubGps } = require("./_cosmos");

const MUNICH = { latitude: 48.1374, longitude: 11.5755 };
const NOON = "2026-06-21T11:00:00Z";

const published = (page) =>
  page.evaluate(() => {
    const { place, latitude, longitude } = document.querySelector("cosmos-sky").settings;
    return { place, latitude, longitude };
  });
const probe = (page, path, config) =>
  servePage(
    page,
    path,
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos place probe</title><link rel="icon" href="data:,"><script type="module" src="${appBaseUrl}/js/cosmos.js" data-cosmos='${attr(config)}'></script></head><body><main>probe</main></body></html>`
  );
const locationButton = (page) => sky(page).locator('button[aria-label="Use the precise location of this device"]');
const holdLocation = (page) =>
  page.evaluate((coords) => {
    navigator.geolocation.getCurrentPosition = (success, failure) => {
      window.__answerLocation = (fault) => (fault ? failure({ code: fault }) : success({ coords }));
    };
  }, MUNICH);
const answerLocation = (page, code) => page.evaluate((fault) => window.__answerLocation(fault), code);
const traffic = async (page, path) => {
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await probe(page, path, {});
  await expect(sky(page)).toHaveAttribute("data-mode", /full|colors/);
  await page.waitForTimeout(resolveTimeout(1000));
  const storage = await page.evaluate(() => ({ local: Object.keys(localStorage).sort(), session: Object.keys(sessionStorage) }));
  return { requests, storage, cookies: (await page.context().cookies()).map((cookie) => cookie.name) };
};

test.describe("public coordinates", () => {
  test("a pinned place publishes latitude and longitude at 0.1 beside the place label", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await pin(page, { latitude: "52.5200", longitude: "13.4050" });
    expect(await published(page)).toEqual({ place: "attribute", latitude: 52.5, longitude: 13.4 });
  });

  test("a stubbed GPS position publishes at 0.1 by default and at 0.01 with the data-cosmos precision 0.01", async ({ page }) => {
    await stubGps(page, MUNICH);
    await probe(page, "/cosmos-probe/place-default.html", {});
    await expect.poll(() => published(page)).toEqual({ place: "gps", latitude: 48.1, longitude: 11.6 });
    await probe(page, "/cosmos-probe/place-fine.html", { precision: "0.01" });
    await expect(sky(page)).toHaveAttribute("precision", "0.01");
    await expect.poll(() => published(page)).toEqual({ place: "gps", latitude: 48.14, longitude: 11.58 });
  });

  test("with the timezone UTC and no data-cosmos default both coordinates are null", async ({ browser }) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, timezoneId: "UTC" });
    const page = await context.newPage();
    await probe(page, "/cosmos-probe/place-unknown.html", {});
    await expect.poll(() => published(page)).toEqual({ place: "none", latitude: null, longitude: null });
    await context.close();
  });

  for (const [label, { timezoneId, gps, config }] of Object.entries({
    attribute: { timezoneId: "Europe/Berlin", gps: false, config: {} },
    gps: { timezoneId: "Europe/Berlin", gps: true, config: {} },
    timezone: { timezoneId: "Europe/Berlin", gps: false, config: {} },
    default: { timezoneId: "UTC", gps: false, config: { latitude: "50.1", longitude: "8.7" } },
    none: { timezoneId: "UTC", gps: false, config: {} },
  })) {
    test(`settings.place keeps returning the label ${label} for its source`, async ({ browser }) => {
      const context = await browser.newContext({ ignoreHTTPSErrors: true, timezoneId });
      const page = await context.newPage();
      if (gps) {
        await stubGps(page, MUNICH);
      }
      await probe(page, `/cosmos-probe/label-${label}.html`, config);
      if (label === "attribute") {
        await pin(page, { latitude: "50.1", longitude: "8.7" });
      }
      await expect.poll(async () => (await published(page)).place).toBe(label);
      await context.close();
    });
  }

  test("a latitude change to another cell fires one cosmos:change with the new coordinates, a change inside the cell none", async ({ page }) => {
    await page.addInitScript(() => {
      window.__placeChanges = [];
      document.addEventListener("cosmos:change", ({ detail }) => window.__placeChanges.push({ place: detail.place, latitude: detail.latitude, longitude: detail.longitude }));
    });
    await gotoOnion(page, `${appBaseUrl}/`);
    await pin(page, { time: NOON, latitude: "52.52", longitude: "13.405" });
    await expect(page.locator("html")).toHaveAttribute("data-cosmos-stage", "day");
    await page.evaluate(() => (window.__placeChanges = []));
    await pin(page, { latitude: "52.71" });
    await expect(page.locator("html")).toHaveAttribute("data-cosmos-stage", "day");
    expect(await page.evaluate(() => window.__placeChanges)).toEqual([{ place: "attribute", latitude: 52.7, longitude: 13.4 }]);
    await pin(page, { latitude: "52.74" });
    await page.waitForTimeout(resolveTimeout(500));
    expect(await page.evaluate(() => window.__placeChanges), "a change inside the cell fires none").toHaveLength(1);
  });

  test("a page load with cosmos alone requests only the library and keeps nothing but the GPS place", async ({ browser }) => {
    const library = `${appBaseUrl}/js/`;
    const plainContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: { cookies: [], origins: [] } });
    const plain = await traffic(await plainContext.newPage(), "/cosmos-probe/traffic.html");
    expect(plain.requests.filter((url) => !url.startsWith(library) && !url.endsWith("/cosmos-probe/traffic.html"))).toEqual([]);
    expect(plain.storage).toEqual({ local: [], session: [] });
    expect(plain.cookies).toEqual([]);
    await plainContext.close();
    const locatedContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: { cookies: [], origins: [] } });
    const page = await locatedContext.newPage();
    await stubGps(page, MUNICH);
    const located = await traffic(page, "/cosmos-probe/traffic-gps.html");
    expect(located.requests.filter((url) => !url.startsWith(library) && !url.endsWith("/cosmos-probe/traffic-gps.html"))).toEqual([]);
    expect(located.storage).toEqual({ local: ["cosmos-place"], session: [] });
    expect(located.cookies).toEqual([]);
    await locatedContext.close();
  });
});

test.describe("location button", () => {
  test("a denied and a failed location each say so in an announced element, and a location that works clears it", async ({ page }) => {
    await probe(page, "/cosmos-probe/place-denied.html", {});
    await page.evaluate(() => window.cosmos.open());
    const said = group(page, "Place and view").getByRole("status");
    await expect(said, "nothing is said before the first press").toBeEmpty();
    await holdLocation(page);
    const texts = [];
    for (const [code, secure, words] of [[1, true, /not share your location.+press Location/], [2, true, /not find its location.+Press Location/], [1, false, /without HTTPS.+Open it over HTTPS/]]) {
      await page.evaluate((value) => Object.defineProperty(window, "isSecureContext", { configurable: true, value }), secure);
      await locationButton(page).click();
      const waiting = await said.textContent();
      expect(waiting, "the press is answered at once").toMatch(/\S/);
      await answerLocation(page, code);
      await expect(said).not.toHaveText(waiting);
      await expect(said, "what happened, then what to do").toHaveText(words);
      await expect(said).toBeInViewport();
      texts.push(await said.textContent());
    }
    expect(new Set(texts).size, "a refusal, a device without a fix and a page without HTTPS need different next steps").toBe(3);
    await locationButton(page).click();
    await answerLocation(page, 0);
    await expect(said).toBeEmpty();
    expect((await published(page)).place).toBe("gps");
  });

  test("on a page that sets the place itself the button says why the sky stays", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await pin(page, { latitude: "52.5", longitude: "13.4" });
    await holdLocation(page);
    await page.evaluate(() => window.cosmos.open());
    await locationButton(page).click();
    await answerLocation(page, 0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("cosmos-place"))).not.toBeNull();
    await expect(group(page, "Place and view").getByRole("status")).toHaveText(/\S/);
  });

  test("a sky taken away and put back has forgotten the last refusal", async ({ page }) => {
    await probe(page, "/cosmos-probe/place-removed.html", {});
    await page.evaluate(() => window.cosmos.open());
    await holdLocation(page);
    await locationButton(page).click();
    await answerLocation(page, 1);
    const said = group(page, "Place and view").getByRole("status");
    await expect(said).toHaveText(/\S/);
    await page.evaluate(() => {
      const element = document.querySelector("cosmos-sky");
      element.remove();
      document.body.prepend(element);
      window.cosmos.open();
    });
    await expect(sky(page).locator(".panel")).toBeVisible();
    await expect(said).toBeEmpty();
  });

  test("Forget hides itself and hands the focus to a neighbour in the panel", async ({ page }) => {
    await stubGps(page, MUNICH);
    await probe(page, "/cosmos-probe/place-forget.html", {});
    await expect.poll(async () => (await published(page)).place).toBe("gps");
    await page.evaluate(() => window.cosmos.open());
    const forget = sky(page).locator('button[aria-label^="Forget the precise location"]');
    await forget.focus();
    await page.keyboard.press("Enter");
    await expect(forget).toBeHidden();
    await expect(sky(page).locator(".panel button:focus")).toBeVisible();
  });

  test("a place forgotten or found in one tab is so in every open tab", async ({ context }) => {
    const tabs = [await context.newPage(), await context.newPage()];
    const located = () => Promise.all(tabs.map(async (tab) => (await published(tab)).place === "gps"));
    for (const tab of tabs) {
      await stubGps(tab, MUNICH);
      await probe(tab, "/cosmos-probe/place-tabs.html", {});
    }
    await expect.poll(located).toEqual([true, true]);
    const [here] = tabs;
    await here.evaluate(() => window.cosmos.open());
    await sky(here).locator('button[aria-label^="Forget the precise location"]').click();
    await expect.poll(located).toEqual([false, false]);
    await sky(here).locator('button[aria-label^="Use the precise location"]').click();
    await expect.poll(located).toEqual([true, true]);
  });

  test("a refresh that changes nothing rewrites no announced text", async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await pin(page, { time: NOON, latitude: "52.5", longitude: "13.4" });
    await page.evaluate(() => window.cosmos.open());
    const writes = await page.evaluate(async () => {
      const seen = [];
      const watch = new MutationObserver((records) => seen.push(...records));
      watch.observe(document.querySelector("cosmos-sky").shadowRoot.querySelector(".panel"), { childList: true, characterData: true, subtree: true });
      window.cosmos.refresh();
      window.cosmos.refresh();
      await new Promise((done) => setTimeout(done));
      return seen.length;
    });
    expect(writes).toBe(0);
  });
});
