const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, BERLIN, MOMENTS, sky, pin } = require("./_cosmos");

const PICTURE_HOSTS = ["upload.wikimedia.org", "thumb.wikimedia.org"];
const THUMBNAIL = "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Canis_Major_constellation_map.svg/330px-Canis_Major_constellation_map.svg.png";
const card = (page) => sky(page).locator(".card");
const drawn = (page, name) => page.evaluate((wanted) => document.querySelector("cosmos-sky").stars.find((point) => point.name === wanted), name);
const namesRequests = (page) => page.evaluate(() => performance.getEntriesByType("resource").filter((entry) => /\/names\.js(\?|$)/.test(entry.name)).length);
const nightSky = async (page, settings) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate((values) => (window.cosmos.settings = values), settings);
};
const exploreTo = async (page, name) => {
  await page.evaluate(() => window.cosmos.explore());
  await expect.poll(() => drawn(page, name), { message: `${name} is drawn and named` }).toBeTruthy();
  return drawn(page, name);
};
const emptySpot = (page) =>
  page.evaluate(() => {
    const stars = document.querySelector("cosmos-sky").stars;
    for (let y = 40; y < innerHeight; y += 20) {
      for (let x = 40; x < innerWidth; x += 20) {
        if (stars.every((point) => Math.hypot(point.x - x, point.y - y) > 40)) {
          return { x, y };
        }
      }
    }
    return null;
  });

test("labels: never loads no names, always names the bright stars, click names none before a pick", async ({ page }, testInfo) => {
  await nightSky(page, { labels: "never", wiki: "off" });
  await page.waitForTimeout(resolveTimeout(500));
  expect(await namesRequests(page), "labels never and no explore load no names.js").toBe(0);
  await page.evaluate(() => (window.cosmos.settings = { labels: "always" }));
  await expect.poll(() => drawn(page, "Sirius"), { message: "always loads the names" }).toBeTruthy();
  expect((await drawn(page, "Sirius")).mag).toBeLessThanOrEqual(2.5);
  await testInfo.attach("labels-always", { body: await page.screenshot(), contentType: "image/png" });
  await page.evaluate(() => (window.cosmos.settings = { labels: "click" }));
  await page.evaluate(() => window.cosmos.open());
  await expect(sky(page).locator('button[aria-label^="Name a star when I click it"]')).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.cosmos.close());
  await exploreTo(page, "Sirius");
  await expect(card(page)).toHaveCount(0);
});

test("a click on a star opens its card, a click on empty sky opens none, Esc closes the card before leaving", async ({ page }, testInfo) => {
  await nightSky(page, { labels: "click", wiki: "off" });
  const sirius = await exploreTo(page, "Sirius");
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  const spot = await emptySpot(page);
  await page.mouse.click(spot.x, spot.y);
  await expect(card(page), "no star within 40 px").toHaveCount(0);
  await page.mouse.click(sirius.x + 6, sirius.y + 4);
  await expect(card(page)).toHaveAttribute("aria-label", "Sirius");
  await expect(card(page)).toContainText(/about 8\.\d light years/);
  await expect(card(page).locator("a")).toHaveAttribute("href", /\/Special:GoToLinkedPage\/enwiki\/Q\d+$/);
  await testInfo.attach("star-card", { body: await page.screenshot(), contentType: "image/png" });
  await page.waitForTimeout(resolveTimeout(1000));
  expect(requests, "opening a card with wiki off issues no network request at all").toEqual([]);
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.cosmos.settings.explore), "the first Esc only closes the card").toBe(true);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
});

test("the card opens and closes by keyboard and links the article in the page language", async ({ page }) => {
  await nightSky(page, { labels: "never", wiki: "off" });
  await page.evaluate(() => (document.documentElement.lang = "de"));
  await exploreTo(page, "Betelgeuse");
  await page.keyboard.press("Enter");
  await expect(card(page)).toHaveAttribute("role", "dialog");
  await expect(card(page).locator("a")).toHaveAttribute("href", /\/Special:GoToLinkedPage\/dewiki\/Q\d+$/);
  await expect(card(page).locator("button.close")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(card(page).locator("a")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(card(page)).toHaveCount(0);
  const betelgeuse = await drawn(page, "Betelgeuse");
  await page.mouse.click(betelgeuse.x, betelgeuse.y);
  await expect(card(page)).toHaveAttribute("aria-label", "Betelgeuse");
  await expect(card(page)).not.toContainText("light years");
});

test.describe("live summary", () => {
  test.use({ bypassCSP: true });

  for (const lang of ["en", "de"]) {
    test(`wiki on in a page of the language ${lang} asks only Wikidata and that Wikipedia for the summary, without the place`, async ({ page }) => {
      const issued = [];
      page.on("request", (request) => issued.push({ url: request.url(), body: request.postData() ?? "" }));
      await page.route(/^https:\/\/(www\.wikidata\.org|[a-z]+\.wikipedia\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org)\/.*/, (route) => {
        const url = route.request().url();
        const host = new URL(url).hostname;
        if (host === "www.wikidata.org") {
          const item = new URL(url).searchParams.get("ids");
          return route.fulfill({ json: { entities: { [item]: { sitelinks: { [`${lang}wiki`]: { title: "Sirius" } } } } } });
        }
        if (PICTURE_HOSTS.includes(host)) {
          return route.fulfill({ status: 404, body: "" });
        }
        if (url.includes("prop=imageinfo")) {
          return route.fulfill({ json: { query: { pages: { "-1": { imageinfo: [{ extmetadata: { Artist: { value: "<a href=\"https://example.org/wiki/User:Ann\">Ann</a>" }, LicenseShortName: { value: "CC BY 3.0" } } }] } } } } });
        }
        return route.fulfill({ json: { extract: "Sirius is the brightest star <b>in</b> the night sky.", thumbnail: { source: `${THUMBNAIL}?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail` } } });
      });
      await nightSky(page, { labels: "click", wiki: "on" });
      await page.evaluate((value) => (document.documentElement.lang = value), lang);
      const sirius = await exploreTo(page, "Sirius");
      issued.length = 0;
      await page.mouse.click(sirius.x + 3, sirius.y + 2);
      await expect(card(page).locator(".summary p:not(.credit)")).toHaveText("Sirius is the brightest star <b>in</b> the night sky.");
      await expect(card(page).locator(".summary img")).toHaveAttribute("referrerpolicy", "no-referrer");
      await expect(card(page).locator(".summary img"), "the tracking query is dropped").toHaveAttribute("src", THUMBNAIL);
      await expect(card(page).locator(".summary .credit a").last()).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Canis_Major_constellation_map.svg");
      await expect(card(page).locator(".summary .credit a").last()).toHaveText("Picture: Ann, CC BY 3.0");
      await page.waitForTimeout(resolveTimeout(500));
      const hosts = new Set(issued.map(({ url }) => new URL(url).hostname));
      expect([...hosts].sort(), "no request leaves for another host").toEqual([`${lang}.wikipedia.org`, "thumb.wikimedia.org", "www.wikidata.org"]);
      for (const { url, body } of issued) {
        expect(`${url} ${body}`, "no request carries the place").not.toMatch(/52\.5|13\.4|latitude|longitude/i);
      }
    });
  }
});
