const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, sky, pin, servePage, attr, stubGps } = require("./_cosmos");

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

  test("with the timezone Etc/UTC and no data-cosmos default both coordinates are null", async ({ browser }) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, timezoneId: "Etc/UTC" });
    const page = await context.newPage();
    await probe(page, "/cosmos-probe/place-unknown.html", {});
    await expect.poll(() => published(page)).toEqual({ place: "none", latitude: null, longitude: null });
    await context.close();
  });

  for (const [label, { timezoneId, gps, config }] of Object.entries({
    attribute: { timezoneId: "Europe/Berlin", gps: false, config: {} },
    gps: { timezoneId: "Europe/Berlin", gps: true, config: {} },
    timezone: { timezoneId: "Europe/Berlin", gps: false, config: {} },
    default: { timezoneId: "Etc/UTC", gps: false, config: { latitude: "50.1", longitude: "8.7" } },
    none: { timezoneId: "Etc/UTC", gps: false, config: {} },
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
    const plainContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const plain = await traffic(await plainContext.newPage(), "/cosmos-probe/traffic.html");
    expect(plain.requests.filter((url) => !url.startsWith(library) && !url.endsWith("/cosmos-probe/traffic.html"))).toEqual([]);
    expect(plain.storage).toEqual({ local: [], session: [] });
    expect(plain.cookies).toEqual([]);
    await plainContext.close();
    const locatedContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await locatedContext.newPage();
    await stubGps(page, MUNICH);
    const located = await traffic(page, "/cosmos-probe/traffic-gps.html");
    expect(located.requests.filter((url) => !url.startsWith(library) && !url.endsWith("/cosmos-probe/traffic-gps.html"))).toEqual([]);
    expect(located.storage).toEqual({ local: ["cosmos-place"], session: [] });
    expect(located.cookies).toEqual([]);
    await locatedContext.close();
  });
});
