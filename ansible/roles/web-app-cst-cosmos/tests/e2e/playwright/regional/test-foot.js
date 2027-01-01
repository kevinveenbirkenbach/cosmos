const { test, expect } = require("@playwright/test");
const { gotoOnion, requireDotenvValue } = require("../personas");
const { TILES, TILE, COLOURS, appBaseUrl, BERLIN, VIEWPORTS, HOURS, sky, pin, settle, solid, tileOf, centreOf, edgeRow } = require("../_cosmos");
const { zoomFor, credits, openCredits, mapLine, flatRegion } = require("./_regional");

const libraryPath = requireDotenvValue(process.env.COSMOS_LIBRARY_PATH, "COSMOS_LIBRARY_PATH");

test.describe("foot of the page and ground", () => {
  test("the map line stands above a bar whose height the page names as --consent-height, and in its corner without one", async ({ page }) => {
    await flatRegion(page);
    await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
    await expect(mapLine(page)).toBeVisible();
    const corner = await mapLine(page).boundingBox();
    const under = await page.evaluate(() => innerHeight);
    expect(corner.y + corner.height).toBeCloseTo(under);
    const named = (height) => page.evaluate((value) => document.documentElement.style.setProperty("--consent-height", value), height);
    await named("120px");
    const raised = await mapLine(page).boundingBox();
    expect(raised.y + raised.height).toBeCloseTo(under - 120);
    expect([raised.x, raised.width, raised.height]).toEqual([corner.x, corner.width, corner.height]);
    await mapLine(page).click({ trial: true });
    for (const nothing of ["0", "auto", "", null]) {
      await named("120px");
      await named(nothing);
      expect(await mapLine(page).boundingBox(), `with the value ${nothing}`).toEqual(corner);
    }
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`at ${name} size the full panel ends above the map line and the bar the page names`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await flatRegion(page);
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--consent-height", "120px");
        window.cosmos.settings = { map: "on", skyline: "on" };
      });
      await openCredits(page);
      await expect(credits(page).locator('li[data-credit="terrain"]')).toHaveCount(1);
      const [line, panel] = await Promise.all([mapLine(page), sky(page).locator(".panel")].map((part) => part.boundingBox()));
      expect(line.y + line.height).toBeCloseTo(viewport.height - 120);
      expect(panel.y + panel.height).toBeLessThanOrEqual(line.y);
    });
  }

  for (const [hour, time] of HOURS) {
    test(`at ${hour} the text colour of the page keeps 4.5:1 on every pixel of hills that stand 45 degrees high`, async ({ page }, testInfo) => {
      await gotoOnion(page, `${appBaseUrl}/`);
      const zoom = zoomFor(Number(BERLIN.latitude));
      const home = tileOf(Number(BERLIN.latitude), Number(BERLIN.longitude), zoom);
      const spot = centreOf(home.x, home.y, zoom);
      const [plain, wall] = [await solid(page, COLOURS.flat), await solid(page, COLOURS.wall)];
      await page.route(TILE, (route) => {
        const [, , , x, y] = route.request().url().match(TILE);
        return route.fulfill({ status: 200, contentType: "image/png", body: Number(x) === home.x && Number(y) === home.y ? plain : wall });
      });
      await pin(page, { latitude: String(spot.latitude), longitude: String(spot.longitude), time, tiles: TILES, azimuth: "90", altitude: "0", fov: "120" });
      await page.evaluate(() => (window.cosmos.settings = { skyline: "on" }));
      const { height } = page.viewportSize();
      await expect.poll(() => edgeRow(page), { message: "the hills stand high" }).toBeLessThan(height * 0.6);
      await settle(page);
      const seen = await page.evaluate(async (path) => {
        const { contrast, lens, place, skyView } = await import(path);
        const element = document.querySelector("cosmos-sky");
        const steer = Object.fromEntries(["azimuth", "altitude", "fov"].map((name) => [name, element.getAttribute(name)]));
        const sight = lens(skyView(steer, 0, null), innerWidth, innerHeight);
        const text = getComputedStyle(document.documentElement).getPropertyValue("--cosmos-text").match(/[\d.]+/g).slice(0, 3).map(Number);
        const between = place(sight, 44, 112);
        const [left, top, width] = [Math.round(between.x) - 20, Math.ceil(between.y), 40];
        const { data } = element.shadowRoot.querySelector("canvas").getContext("2d").getImageData(left, top, width, innerHeight - top);
        const ratios = Array.from({ length: data.length / 4 }, (_, index) => contrast([...data.subarray(index * 4, index * 4 + 3)], text));
        return { least: ratios.reduce((low, ratio) => Math.min(low, ratio)), ridge: place(sight, 45, 90).y, left, right: left + width };
      }, libraryPath);
      expect(await edgeRow(page), "the ground reaches up to 45 degrees").toBeLessThanOrEqual(seen.ridge + 3);
      expect([seen.left >= 0, seen.right <= page.viewportSize().width], "the strip lies in the window").toEqual([true, true]);
      expect(seen.least).toBeGreaterThanOrEqual(4.5);
      await testInfo.attach(`ground-${hour}`, { body: await page.screenshot(), contentType: "image/png" });
    });
  }
});
