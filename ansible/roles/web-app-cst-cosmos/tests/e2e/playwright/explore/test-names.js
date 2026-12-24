const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("../personas");
const { resolveTimeout } = require("../timeouts");
const { appBaseUrl, BERLIN, MOMENTS, HOURS, sky, group, pin, openStarCard, contrastsOf, missingTwice } = require("../_cosmos");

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
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(sky(page).locator(".panel:not(.card)")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page).locator("button.close"), "the panel gives the focus back to the card").toBeFocused();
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

test("without the star names a pick says so in a card, the panel says it too, and the next explore mode asks again under a new address", async ({ page }) => {
  const { failed, arrived } = await missingTwice(page, "upstream/names.js");
  await nightSky(page, { labels: "click", wiki: "off" });
  await page.evaluate(() => window.cosmos.explore());
  await failed(1);
  await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.length)).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await expect(card(page), "the reason is read when the card takes the focus").toHaveAccessibleDescription(/star names could not be loaded.+asks for them again/);
  await expect(card(page).locator("button.close")).toBeFocused();
  await failed(2);
  await page.evaluate(() => window.cosmos.leave());
  await page.evaluate(() => window.cosmos.open());
  await expect(group(page, "Star names").getByRole("status")).toHaveText(/star names could not be loaded.+asks for them again/);
  const sirius = await exploreTo(page, "Sirius");
  await page.mouse.click(sirius.x, sirius.y);
  await expect(card(page)).toHaveAttribute("aria-label", "Sirius");
  arrived();
});

test("star names switched on again are asked for at once, although a try failed a moment ago", async ({ page }) => {
  const { failed, arrived } = await missingTwice(page, "upstream/names.js");
  await nightSky(page, { labels: "always", wiki: "off" });
  for (const times of [1, 2]) {
    await failed(times);
    await page.evaluate(() => ["never", "always"].forEach((labels) => (window.cosmos.settings = { labels })));
  }
  await expect.poll(() => drawn(page, "Sirius"), { message: "the third try brings the names" }).toBeTruthy();
  arrived();
});

test("the text of the star card holds 4.5:1 and its focus rings 3:1 at noon, dusk and night", async ({ page }) => {
  await nightSky(page, { labels: "click", wiki: "off", daystars: "on" });
  for (const [moment, time] of HOURS) {
    await pin(page, { time });
    await openStarCard(page);
    const { texts, rings, weak } = await contrastsOf(page, ".card", card(page).locator("button, a"));
    expect(texts).toBeGreaterThan(5);
    expect(rings, "four sides of Close and of the link").toBe(8);
    expect(weak, moment).toEqual([]);
    await page.evaluate(() => window.cosmos.leave());
  }
});

// Exception: on a sky of middle brightness black and white both reach only 4.58:1, and browsers round a colour by up to two steps.
const READABLE = 4.4;

const drawnContrasts = (page) =>
  page.evaluate(async () => {
    const { contrast } = await import("/js/cosmos.js");
    const seen = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    const dot = new OffscreenCanvas(1, 1).getContext("2d");
    const over = (back, ink) => {
      dot.fillStyle = `rgb(${back.join(" ")})`;
      dot.fillRect(0, 0, 1, 1);
      dot.fillStyle = ink;
      dot.fillRect(0, 0, 1, 1);
      return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      const width = this.measureText(text).width;
      const left = this.textAlign === "center" ? x - width / 2 : x;
      const { data } = this.getImageData(Math.round(left), Math.round(y - 9), Math.ceil(width), 10);
      const pixels = Array.from({ length: data.length / 4 }, (_, at) => [...data.subarray(at * 4, at * 4 + 3)]);
      const back = pixels.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])[Math.floor(pixels.length / 2)];
      if (left >= 0 && left + width <= innerWidth && y >= 9 && y <= innerHeight) {
        seen.push({ text, ratio: contrast(over(back, this.fillStyle), back) });
      }
      return fillText.call(this, text, x, y, ...rest);
    };
    const { paints } = document.querySelector("cosmos-sky");
    window.cosmos.refresh();
    await new Promise((done) => {
      const look = () => (document.querySelector("cosmos-sky").paints > paints ? done() : requestAnimationFrame(look));
      look();
    });
    CanvasRenderingContext2D.prototype.fillText = fillText;
    return seen;
  });

test("star names and compass letters stay readable against the drawn sky at noon, dusk and night, with and without the ground", async ({ page }) => {
  await nightSky(page, { labels: "always", daystars: "on" });
  await page.evaluate(() => window.cosmos.explore());
  for (const [moment, time] of HOURS) {
    for (const horizon of ["on", "off"]) {
      await pin(page, { ...BERLIN, time });
      await page.evaluate((value) => (window.cosmos.settings = { horizon: value }), horizon);
      await expect.poll(async () => (await drawnContrasts(page)).length, { message: "names and letters are drawn" }).toBeGreaterThan(5);
      expect((await drawnContrasts(page)).filter(({ ratio }) => ratio < READABLE), `${moment}, horizon ${horizon}`).toEqual([]);
    }
  }
});

test.describe("live summary", () => {
  test.use({ bypassCSP: true });

  const WIKIMEDIA = /^https:\/\/(www\.wikidata\.org|[a-z]+\.wikipedia\.org)\/.*/;
  const lowest = (page) =>
    page.evaluate(() => {
      const inside = ({ x, y, name }) => name && x > 20 && x < innerWidth - 20 && y > innerHeight / 3 && y < innerHeight - 10;
      return document.querySelector("cosmos-sky").stars.filter(inside).sort((a, b) => b.y - a.y)[0];
    });

  for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
    test(`at ${width} by ${height} the card stays on the screen when its summary arrives, and off the Leave button`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.route(WIKIMEDIA, (route) => {
        const item = new URL(route.request().url()).searchParams.get("ids");
        return route.fulfill({ json: item ? { entities: { [item]: { sitelinks: { enwiki: { title: "Star" } } } } } : { extract: "A long sentence about this star. ".repeat(20) } });
      });
      await nightSky(page, { labels: "click", wiki: "on", horizon: "off" });
      await page.evaluate(() => window.cosmos.explore());
      await expect.poll(() => lowest(page)).toBeTruthy();
      const star = await lowest(page);
      await page.mouse.click(star.x, star.y);
      await expect(card(page).locator(".summary p").first()).toHaveText(/\S/);
      const spot = await card(page).evaluate((node) => {
        const { left, top, right, bottom } = node.getBoundingClientRect();
        return { inside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight, clear: top >= node.getRootNode().querySelector(".leave").getBoundingClientRect().bottom };
      });
      expect(spot).toEqual({ inside: true, clear: true });
      await expect(card(page).locator(".summary"), "the late text is announced").toHaveAttribute("aria-live", "polite");
      const rest = await card(page).evaluate((node) => node.scrollHeight - node.clientHeight);
      await card(page).locator("h2").hover();
      await page.mouse.wheel(0, 100);
      await expect.poll(() => card(page).evaluate((node) => node.scrollTop > 0), { message: "the wheel scrolls a card that is longer than the screen" }).toBe(rest > 0);
    });
  }

  test("a Wikipedia that does not answer is named in the card", async ({ page }) => {
    await page.route(WIKIMEDIA, (route) => route.abort());
    await nightSky(page, { labels: "click", wiki: "on" });
    const sirius = await exploreTo(page, "Sirius");
    await page.mouse.click(sirius.x, sirius.y);
    await expect(card(page).locator(".summary")).toHaveText(/\S/);
  });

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
