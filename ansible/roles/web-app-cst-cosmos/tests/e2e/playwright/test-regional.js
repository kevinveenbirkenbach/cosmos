const { test, expect } = require("@playwright/test");
const { gotoOnion, requireDotenvValue } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, BERLIN, MOMENTS, VIEWPORTS, SELF_ONLY_CSP, FULL, HOURS, sky, group, contrastsOf, tabWalk, pin, openSky, settle, probe, libraryName, recordCspViolations, cspViolations, refused, solid, tileOf, centreOf, edgeRow } = require("./_cosmos");

const libraryPath = requireDotenvValue(process.env.COSMOS_LIBRARY_PATH, "COSMOS_LIBRARY_PATH");
const TILES = `${appBaseUrl}/regional-fixture`;
const COLOURS = { flat: [128, 1, 244], range: [135, 208, 0], centre: [255, 0, 255], north: [0, 255, 255], other: [0, 255, 0] };
const TILE = /\/regional-fixture\/(elevation|map)\/(\d+)\/(\d+)\/(\d+)\.png$/;

const zoomFor = (latitude) => Math.min(15, Math.max(0, Math.floor(Math.log2((Math.cos((latitude * Math.PI) / 180) * 40075016.686) / 16700))));
const loaded = (page, pattern) => page.evaluate((source) => performance.getEntriesByType("resource").filter((entry) => new RegExp(source).test(entry.name)).map((entry) => entry.name), pattern.source);
const pixelAt = (page, alt, az) =>
  page.evaluate(
    async ([path, alt, az]) => {
      const cosmos = await import(path);
      const element = document.querySelector("cosmos-sky");
      const steer = { azimuth: element.getAttribute("azimuth"), altitude: element.getAttribute("altitude"), fov: element.getAttribute("fov") };
      const spot = cosmos.place(cosmos.lens(cosmos.skyView(steer, Number(element.getAttribute("latitude")), null), innerWidth, innerHeight), alt, az);
      const data = element.shadowRoot.querySelector("canvas").getContext("2d").getImageData(Math.round(spot.x), Math.round(spot.y), 1, 1).data;
      return [data[0], data[1], data[2]];
    },
    [libraryPath, alt, az],
  );
const near = (actual, expected) => actual.every((value, index) => Math.abs(value - expected[index]) <= 12);
const flatTiles = async (page) => {
  const flat = await solid(page, COLOURS.flat);
  await page.route(TILE, (route) => route.fulfill({ status: 200, contentType: "image/png", body: flat }));
};
const CREDITS_FILE = /\/upstream\/credits\.js(\?|$)/;
const credits = (page) => sky(page).locator(".panel details.credits");
const summary = (page) => credits(page).locator(":scope > summary");
const entries = (page) => credits(page).locator("li[data-credit]");
const openCredits = async (page) => {
  await page.evaluate(() => window.cosmos.open());
  await summary(page).click();
};
const creditData = (page) =>
  page.evaluate(async (path) => {
    const { AUTHOR, CREDITS, NOTICE_URL, THANKS } = await import(path);
    const always = CREDITS.filter(({ layers }) => layers.includes("always")).map(({ id }) => id);
    const [terrain, map] = ["terrain", "map"].map((name) => CREDITS.find(({ id }) => id === name));
    return { author: AUTHOR, notice: NOTICE_URL, thanks: THANKS.map(({ name }) => name), always, terrain, map };
  }, libraryPath.replace(/cosmos\.js$/, "upstream/credits.js"));
const outsidePanel = (page) =>
  page.evaluate(() => {
    const named = (node) => node.matches(".credits") || /OpenStreetMap|Terrain Tiles/.test(node.textContent);
    return [...document.querySelector("cosmos-sky").shadowRoot.querySelectorAll("*")].filter((node) => !node.closest(".panel") && named(node)).map((node) => node.className);
  });
const mapLine = (page) => sky(page).locator(".map-line");
const flatRegion = async (page) => {
  await openSky(page);
  await flatTiles(page);
  await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES });
};

test.describe("regional horizon", () => {
  test("the copy of horizon.js is served under cosmos.js with the same headers", async ({ request }) => {
    const [library, horizon] = await Promise.all([libraryPath, libraryPath.replace(/cosmos\.js$/, "upstream/horizon.js")].map((path) => request.get(`${appBaseUrl}${path}`, { timeout: resolveTimeout(30_000) })));
    expect(horizon.status()).toBe(200);
    for (const name of ["content-type", "cache-control", "access-control-allow-origin"]) {
      expect(horizon.headers()[name], name).toBe(library.headers()[name]);
    }
  });

  test("with both switches off and without tiles nothing regional loads and the toggles stay hidden", async ({ page }) => {
    const calls = await refused(page, TILE);
    await gotoOnion(page, `${appBaseUrl}/`);
    await pin(page, { ...BERLIN, time: MOMENTS.noon });
    await page.evaluate(() => window.cosmos.open());
    await expect(sky(page).locator('button[aria-label^="Draw the real hills"]')).toBeHidden();
    await pin(page, { tiles: TILES });
    await expect(sky(page).locator('button[aria-label^="Draw the real hills"]')).toBeVisible();
    await expect(sky(page).locator('button[aria-label^="Lay the map"]')).toHaveAttribute("aria-pressed", "false");
    await page.waitForTimeout(resolveTimeout(500));
    expect(await loaded(page, /\/horizon\.js(\?|$)/), "no horizon.js while both switches are off").toEqual([]);
    expect(calls, "no tile while both switches are off").toEqual([]);
  });

  test("the skyline loads horizon.js once and asks only the tiles base for tiles", async ({ page }, testInfo) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    const flat = await solid(page, COLOURS.flat);
    const calls = [];
    await page.route(TILE, (route) => {
      calls.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "image/png", body: flat });
    });
    const urls = [];
    page.on("request", (request) => urls.push(request.url()));
    await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES, azimuth: "90", altitude: "0", fov: "90" });
    await page.evaluate(() => (window.cosmos.settings = { skyline: "on" }));
    await expect.poll(() => calls.length, { message: "the skyline asks for elevation tiles" }).toBeGreaterThan(0);
    await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
    await expect.poll(() => calls.some((url) => url.includes("/map/")), { message: "the map asks for map tiles" }).toBe(true);
    expect((await loaded(page, /\/horizon\.js(\?|$)/)).length, "horizon.js is loaded once").toBe(1);
    expect(urls.filter((url) => /\/\d+\/\d+\/\d+\.png/.test(url)).every((url) => url.startsWith(`${TILES}/`)), "every tile comes from the tiles base").toBe(true);
    await testInfo.attach("skyline-flat", { body: await page.screenshot(), contentType: "image/png" });
  });

  test("stubbed 2000 m elevation tiles east of the place raise the ground edge there", async ({ page }, testInfo) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    const flat = await solid(page, COLOURS.flat);
    const range = await solid(page, COLOURS.range);
    const zoom = zoomFor(Number(BERLIN.latitude));
    const home = tileOf(Number(BERLIN.latitude), Number(BERLIN.longitude), zoom);
    await page.route(TILE, (route) => {
      const [, layer, z, x] = route.request().url().match(TILE);
      return route.fulfill({ status: 200, contentType: "image/png", body: layer === "elevation" && Number(z) === zoom && Number(x) > home.x ? range : flat });
    });
    await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES, azimuth: "90", altitude: "0", fov: "60" });
    await settle(page);
    const flatRow = await edgeRow(page);
    await page.evaluate(() => (window.cosmos.settings = { skyline: "on" }));
    await expect.poll(() => edgeRow(page), { message: "the edge at east rises" }).toBeLessThan(flatRow - 20);
    await testInfo.attach("skyline-ridge", { body: await page.screenshot(), contentType: "image/png" });
    await openCredits(page);
    await expect(sky(page).locator('.panel details.credits li[data-credit="terrain"]')).toContainText("Terrain Tiles");
  });

  test("looking straight down shows the tile of the place at the centre, north ahead, and the map credits", async ({ page }, testInfo) => {
    const zoom = zoomFor(Number(BERLIN.latitude));
    const home = tileOf(Number(BERLIN.latitude), Number(BERLIN.longitude), zoom);
    const place = centreOf(home.x, home.y, zoom);
    await gotoOnion(page, `${appBaseUrl}/`);
    const tiles = Object.fromEntries(await Promise.all(Object.entries(COLOURS).map(async ([name, rgb]) => [name, await solid(page, rgb)])));
    await page.route(TILE, (route) => {
      const [, layer, , x, y] = route.request().url().match(TILE).map((part, index) => (index > 1 ? Number(part) : part));
      const name = layer === "elevation" ? "flat" : x === home.x && y === home.y ? "centre" : x === home.x && y === home.y - 1 ? "north" : "other";
      return route.fulfill({ status: 200, contentType: "image/png", body: tiles[name] });
    });
    await pin(page, { latitude: String(place.latitude), longitude: String(place.longitude), time: MOMENTS.noon, tiles: TILES, azimuth: "0", altitude: "-90", fov: "120" });
    await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
    await expect.poll(async () => near(await pixelAt(page, -90, 0), COLOURS.centre), { message: "the tile of the place sits at the centre" }).toBe(true);
    expect(near(await pixelAt(page, -30, 0), COLOURS.north), "the tile north of the place lies straight ahead").toBe(true);
    await testInfo.attach("map-ground", { body: await page.screenshot(), contentType: "image/png" });
    await openCredits(page);
    const map = sky(page).locator('.panel details.credits li[data-credit="map"]');
    await expect(map).toContainText("OpenStreetMap contributors");
    await expect(map.locator('a[translate="no"]')).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  });

  test("the map line is the only credit over the sky; the panel loads the credits when the skyline button opens its section", async ({ page }, testInfo) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await flatTiles(page);
    await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES });
    await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
    await page.evaluate(() => window.cosmos.open());
    await expect(credits(page), "a switch set by script opens nothing").not.toHaveAttribute("open", "");
    expect(await loaded(page, CREDITS_FILE), "no credits module before the section opens").toEqual([]);
    await sky(page).locator('button[aria-label^="Draw the real hills"]').click();
    await expect(credits(page), "the skyline button opens the section").toHaveAttribute("open", "");
    await expect.poll(async () => (await loaded(page, CREDITS_FILE)).length, { message: "the credits module is loaded once" }).toBe(1);
    await expect(credits(page).locator('li[data-credit="terrain"]')).toHaveCount(1);
    await expect(credits(page).locator('li[data-credit="map"]')).toHaveCount(1);
    await page.evaluate(() => window.cosmos.close());
    expect(await outsidePanel(page), "outside the panel nothing but the map line, by element or by name").toEqual(["map-line"]);
    await testInfo.attach("credits-sky-map-desktop", { body: await page.screenshot(), contentType: "image/png" });
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`at ${name} size the map line stands in the lower right corner, in front of the page and clear of the panel, and links to OpenStreetMap`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await flatRegion(page);
      await expect(mapLine(page), "no line before a map is on").toHaveCount(0);
      await page.evaluate(() => {
        document.body.insertAdjacentHTML("beforeend", '<div id="page-content" style="position: fixed; inset: 0; z-index: 2147483647"></div>');
        window.cosmos.settings = { map: "on" };
      });
      await expect(mapLine(page)).toHaveText(/^\S OpenStreetMap contributors$/);
      await expect(mapLine(page)).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
      await expect(mapLine(page)).toHaveAttribute("target", "_blank");
      await expect(mapLine(page)).toHaveAttribute("rel", "noopener noreferrer");
      await mapLine(page).click({ trial: true });
      await testInfo.attach(`map-line-${name}`, { body: await page.screenshot(), contentType: "image/png" });
      await page.keyboard.press("Tab");
      expect(await sky(page).evaluate((node) => node.shadowRoot.activeElement === null), "the line is no Tab stop before the page's own").toBe(true);
      await page.evaluate(() => (window.cosmos.settings = { skyline: "on" }));
      await openCredits(page);
      await expect(credits(page).locator('li[data-credit="terrain"]')).toHaveCount(1);
      const [line, panel] = await Promise.all([mapLine(page), sky(page).locator(".panel")].map((part) => part.boundingBox()));
      expect(line.x + line.width).toBeCloseTo(viewport.width);
      expect(line.y + line.height).toBeCloseTo(viewport.height);
      expect(panel.y + panel.height, "the full panel ends above the line").toBeLessThanOrEqual(line.y);
      await page.evaluate(() => window.cosmos.close());
      await page.evaluate(() => window.cosmos.explore());
      await mapLine(page).click({ trial: true });
    });
  }

  test("the map line takes 16 px of its corner, behind a modal dialog and a popover of the page and in front of any other dialog", async ({ page }) => {
    await flatRegion(page);
    await page.evaluate(() => {
      document.body.insertAdjacentHTML("beforeend", "<style>.over { position: fixed; inset: 0; inline-size: 100vw; block-size: 100vh; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; }</style><dialog id=plain class=over></dialog><dialog id=modal class=over></dialog><div id=bubble class=over popover></div>");
      window.cosmos.settings = { map: "on" };
    });
    await expect(mapLine(page)).toBeVisible();
    const { x, y, width, height } = await mapLine(page).boundingBox();
    expect(height).toBeCloseTo(16);
    const front = (act) => page.evaluate(([name, left, top]) => (document.getElementById(name[0])[name[1]](), document.elementFromPoint(left, top).localName), [act, x + width / 2, y + height / 2]);
    expect(await front(["plain", "show"])).toBe("cosmos-sky");
    expect(await front(["modal", "showModal"])).toBe("dialog");
    await front(["modal", "close"]);
    expect(await front(["bubble", "showPopover"])).toBe("div");
  });

  test("with the map on the explored view turns to the nadir, over at most 16 tiles a layer and with nothing kept on the device", async ({ page }) => {
    await flatRegion(page);
    const kept = () => page.evaluate(async () => [{ ...localStorage }, { ...sessionStorage }, await globalThis.caches?.keys(), (await indexedDB.databases()).length]);
    const before = await kept();
    const altitude = () => page.evaluate(() => document.querySelector("cosmos-sky").view.altitude);
    const down = async () => {
      await page.evaluate(() => window.cosmos.explore());
      for (let step = 0; step < 24; step += 1) {
        await page.keyboard.press("ArrowDown");
      }
      await settle(page);
    };
    await down();
    expect(await altitude(), "over the bare ground the view stops early").toBeGreaterThan(-80);
    await page.evaluate(() => (window.cosmos.leave(), (window.cosmos.settings = { skyline: "on", map: "on" })));
    await expect(mapLine(page)).toBeVisible();
    await down();
    expect(await altitude()).toBe(-90);
    for (const layer of ["elevation", "map"]) {
      const count = async () => new Set(await loaded(page, new RegExp(`/regional-fixture/${layer}/`))).size;
      await expect.poll(count).toBeGreaterThan(0);
      expect(await count(), layer).toBeLessThanOrEqual(16);
    }
    expect(await kept()).toEqual(before);
  });

  test("tiles of another origin arrive once the connect-src of the page names it", async ({ page }) => {
    const elsewhere = "https://tiles.example";
    const calls = [];
    const flat = await solid(page, COLOURS.flat);
    await page.route(`${elsewhere}/**`, (route) => {
      calls.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "image/png", headers: { "Access-Control-Allow-Origin": "*" }, body: flat });
    });
    const policy = SELF_ONLY_CSP["Content-Security-Policy"];
    for (const [sources, there] of [["'self'", false], [`'self' ${elsewhere}`, true]]) {
      calls.length = 0;
      await probe(page, [FULL], "", { config: { tiles: elsewhere, latitude: 52.5, longitude: 13.4 }, headers: { "Content-Security-Policy": `${policy}; connect-src ${sources}` }, bare: true });
      await expect(sky(page)).toHaveCount(1);
      await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
      await page.evaluate(() => window.cosmos.open());
      if (there) {
        await pin(page, { time: MOMENTS.noon, azimuth: "0", altitude: "-90", fov: "120" });
        await expect.poll(async () => near(await pixelAt(page, -90, 0), COLOURS.flat), "the map is drawn").toBe(true);
      }
      await expect(group(page, "Landscape").getByRole("status")).toHaveText(there ? /^$/ : /\S/);
      expect(calls.length > 0, sources).toBe(there);
    }
  });

  test("on a right-to-left page with a small root font the map line keeps its order and stays clear of the full panel", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openSky(page);
    await flatTiles(page);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
      document.documentElement.style.fontSize = "62.5%";
    });
    await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES });
    await page.evaluate(() => (window.cosmos.settings = { map: "on", skyline: "on" }));
    await openCredits(page);
    await expect(credits(page).locator('li[data-credit="terrain"]')).toHaveCount(1);
    const [first, last] = await mapLine(page).evaluate(({ firstChild: text }) =>
      [0, text.length - 1].map((index) => {
        const letter = document.createRange();
        letter.setStart(text, index);
        letter.setEnd(text, index + 1);
        return letter.getBoundingClientRect().x;
      }),
    );
    expect(first, "the sign stands in front of the name").toBeLessThan(last);
    const [line, panel] = await Promise.all([mapLine(page), sky(page).locator(".panel")].map((part) => part.boundingBox()));
    expect(panel.y + panel.height, "the panel is as high as it gets").toBeGreaterThan(line.y - 2);
    expect(panel.y + panel.height).toBeLessThanOrEqual(line.y);
  });

  test("a map that another window switched on or off brings or takes its line with the next picture", async ({ page }) => {
    await flatRegion(page);
    const elsewhere = (map) =>
      page.evaluate(
        async ([path, value]) => {
          const { prefsCookie, readPrefs } = await import(path);
          document.cookie = prefsCookie({ ...readPrefs(document.cookie), map: value }, null, location.protocol === "https:");
        },
        [libraryPath, map],
      );
    await elsewhere("on");
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect(mapLine(page)).toBeVisible();
    await elsewhere("off");
    await page.setViewportSize({ width: 1100, height: 700 });
    await expect(mapLine(page)).toHaveCount(0);
  });

  test("the map line shows while the map does: not with the map or the horizon off, in colors or off mode, or on a covered sky", async ({ page }) => {
    await flatRegion(page);
    const set = (values) => page.evaluate((next) => (window.cosmos.settings = next), values);
    await set({ map: "on" });
    await expect(mapLine(page)).toBeVisible();
    for (const [away, back] of [[{ map: "off" }, { map: "on" }], [{ horizon: "off" }, { horizon: "on" }], [{ mode: "colors" }, { mode: "full" }], [{ mode: "off" }, { mode: "full" }]]) {
      await set(away);
      await expect(mapLine(page), JSON.stringify(away)).toBeHidden();
      await set(back);
      await expect(mapLine(page), JSON.stringify(back)).toBeVisible();
    }
    const cover = (colour) =>
      page.evaluate((background) => {
        document.body.style.background = background;
        document.querySelector("cosmos-sky").refresh();
      }, colour);
    await cover("rgb(20 20 20)");
    await expect(mapLine(page), "a covered sky shows no map").toBeHidden();
    await cover("");
    await expect(mapLine(page)).toBeVisible();
    await page.evaluate(() => {
      const element = document.querySelector("cosmos-sky");
      element.remove();
      document.body.prepend(element);
    });
    await expect(mapLine(page), "a sky put back shows it again").toBeVisible();
    await expect(mapLine(page)).toHaveCount(1);
  });
});

test.describe("credits section", () => {
  test("it ends the panel closed; opening it loads one own file, lists the sources in use and the thanks, and changes no setting", async ({ page }) => {
    const urls = [];
    page.on("request", (request) => urls.push(request.url()));
    const kept = () => page.evaluate(() => ({ keys: Object.keys(window.cosmos.settings).sort(), cookie: document.cookie }));
    await probe(page, [FULL], "", { config: {} });
    await expect(sky(page)).toHaveAttribute("data-mode", "full");
    await page.evaluate(() => window.cosmos.open());
    await page.waitForTimeout(resolveTimeout(500));
    expect(urls.filter((url) => CREDITS_FILE.test(url)), "neither the page nor the open panel loads the credits").toEqual([]);
    await expect(credits(page)).not.toHaveAttribute("open", "");
    await expect(summary(page)).toHaveText("Credits");
    expect(await credits(page).evaluate((node) => node.matches(".panel > :last-child")), "the section ends the panel").toBe(true);
    const [before, asked] = [await kept(), urls.length];
    await summary(page).click();
    await expect(entries(page)).not.toHaveCount(0);
    expect(urls.slice(asked).map((url) => [new URL(url).origin, libraryName(url)]), "opening asks its own origin for the credits and nothing else").toEqual([[new URL(appBaseUrl).origin, "upstream/credits.js"]]);
    expect(await kept(), "opening changes no setting and no cookie").toEqual(before);
    const { author, notice, thanks, always } = await creditData(page);
    expect(await entries(page).evaluateAll((nodes) => nodes.map((node) => node.dataset.credit)), "without tiles every source in use, no landscape source").toEqual(always);
    await expect(entries(page).first()).toContainText(author);
    await expect(credits(page).locator("ul").last().locator(":scope > li")).toContainText(thanks);
    await expect(credits(page).getByRole("link").last()).toHaveAttribute("href", notice);
  });

  test("switching the skyline or the map on by button opens it with their credits, switching off leaves it as it is", async ({ page }) => {
    await flatRegion(page);
    await page.evaluate(() => window.cosmos.open());
    const skyline = sky(page).locator('button[aria-label^="Draw the real hills"]');
    const terrain = credits(page).locator('li[data-credit="terrain"]');
    await skyline.click();
    await expect(credits(page)).toHaveAttribute("open", "");
    await expect(terrain).toHaveCount(1);
    const { terrain: hills, map } = await creditData(page);
    await expect(terrain).toContainText(hills.name);
    await expect(terrain.locator('ul[lang="en"] > li')).toHaveText(hills.notices);
    await skyline.click();
    await expect(terrain, "a layer that is off is not credited").toHaveCount(0);
    await expect(credits(page), "switching off leaves the open section open").toHaveAttribute("open", "");
    await summary(page).click();
    await sky(page).locator('button[aria-label^="Lay the map"]').click();
    await expect(credits(page), "the map button opens it too").toHaveAttribute("open", "");
    const link = credits(page).locator('li[data-credit="map"]').getByRole("link").first();
    await expect(link).toHaveText(map.name);
    await expect(link).toHaveAttribute("href", map.url);
    await skyline.click();
    await expect(terrain).toHaveCount(1);
    await summary(page).click();
    await expect(credits(page)).not.toHaveAttribute("open", "");
    await skyline.click();
    await expect(skyline).toHaveAttribute("aria-pressed", "false");
    await expect(credits(page), "switching off leaves the closed section closed").not.toHaveAttribute("open", "");
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`at ${name} size the panel stays inside the screen with every credit shown and scrolls to the last link; every link opens a new tab without a way back`, async ({ page }, testInfo) => {
      const shoot = async (state) => testInfo.attach(`credits-${state}-${name}`, { body: await page.screenshot(), contentType: "image/png" });
      await page.setViewportSize(viewport);
      await openSky(page);
      await flatTiles(page);
      await pin(page, { ...BERLIN, time: MOMENTS.noon });
      await page.evaluate(() => window.cosmos.open());
      await summary(page).scrollIntoViewIfNeeded();
      await shoot("closed");
      await summary(page).click();
      await expect(entries(page)).not.toHaveCount(0);
      await shoot("open");
      await pin(page, { tiles: TILES });
      await page.evaluate(() => (window.cosmos.settings = { skyline: "on", map: "on" }));
      await expect(credits(page).locator('li[data-credit="terrain"], li[data-credit="map"]')).toHaveCount(2);
      const panel = await sky(page).locator(".panel").evaluate((node) => ({ bottom: node.getBoundingClientRect().bottom, screen: innerHeight, content: node.scrollHeight, shown: node.clientHeight }));
      expect(panel.bottom).toBeLessThanOrEqual(panel.screen);
      expect(panel.content).toBeGreaterThan(panel.shown);
      const links = credits(page).getByRole("link");
      const targets = await links.evaluateAll((nodes) => nodes.map((node) => `${node.target} ${node.rel}`));
      expect([...new Set(targets)]).toEqual(["_blank noopener noreferrer"]);
      await links.last().scrollIntoViewIfNeeded();
      await expect(links.last()).toBeInViewport();
      await shoot("landscape");
    });
  }

  test("a failed load says so, and opening the section again asks again", async ({ page }) => {
    await openSky(page);
    let [asked, broken] = [0, true];
    await page.route(CREDITS_FILE, (route) => {
      asked += 1;
      return broken ? route.fulfill({ status: 404 }) : route.continue();
    });
    await openCredits(page);
    await expect(credits(page).getByRole("status"), "the failure and the next step are announced").toHaveText(/could not be loaded.+open it again/);
    await expect(entries(page)).toHaveCount(0);
    broken = false;
    await summary(page).click();
    await expect(credits(page)).not.toHaveAttribute("open", "");
    await summary(page).click();
    await expect(entries(page)).not.toHaveCount(0);
    await expect(credits(page).getByRole("status")).toBeEmpty();
    expect(asked).toBe(2);
  });

  test("tiles that answer 404 are named in an announced element beside their switches until these are off", async ({ page }) => {
    await page.route(TILE, (route) => route.fulfill({ status: 404 }));
    await openSky(page);
    await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES });
    await page.evaluate(() => window.cosmos.open());
    const said = group(page, "Landscape").getByRole("status");
    const [skyline, map] = ["Draw the real hills", "Lay the map"].map((label) => sky(page).locator(`button[aria-label^="${label}"]`));
    await expect(said).toBeEmpty();
    await skyline.click();
    await expect(said).toHaveText(/^The hills could not be loaded.+switch Hills off and on\.$/);
    await map.click();
    await expect(said, "the second layer is named too").toHaveText(/switch Hills off and on.+map could not be loaded.+switch Map off and on/);
    await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
    await expect(said, "without a drawn sky nothing is tried").toBeEmpty();
    await page.evaluate(() => (window.cosmos.explore(), window.cosmos.open()));
    await expect(said, "exploring draws the hills and the map in every mode").toHaveText(/\S/);
    await page.evaluate(() => (window.cosmos.leave(), window.cosmos.open()));
    await expect(said).toBeEmpty();
    await page.evaluate(() => (window.cosmos.settings = { mode: "full" }));
    await expect(said).toHaveText(/\S/);
    await skyline.click();
    await map.click();
    await expect(said).toBeEmpty();
  });

  const wholeSection = async (page) => {
    await page.setViewportSize({ width: 1280, height: 2400 });
    await openSky(page);
    await flatTiles(page);
    await pin(page, { ...BERLIN, tiles: TILES });
    await page.evaluate(() => (window.cosmos.settings = { skyline: "on", map: "on" }));
    await page.evaluate(() => window.cosmos.open());
    await summary(page).press("Enter");
    await expect(entries(page).locator("ul"), "a source that asks for notices shows them").not.toHaveCount(0);
    expect(await sky(page).locator(".panel").evaluate((panel) => panel.scrollHeight - panel.clientHeight), "the whole panel is on the screen").toBe(0);
  };

  test("the text of the opened section holds 4.5:1 and the focus rings of its links 3:1 at noon, dusk and night", async ({ page }) => {
    test.slow();
    await wholeSection(page);
    for (const [moment, time] of HOURS) {
      await pin(page, { time });
      const { texts, rings, weak } = await contrastsOf(page, "details.credits", credits(page).getByRole("link"));
      expect(texts).toBeGreaterThan(20);
      expect(rings).toBeGreaterThan(20);
      expect(weak, moment).toEqual([]);
    }
  });

  test("Tab walks every control of the panel, those of the opened section included, from top to bottom and from left to right", async ({ page }) => {
    await wholeSection(page);
    const { visited, seen } = await tabWalk(page, sky(page).locator(".panel :is(button, summary, a):visible"));
    expect(seen.length).toBeGreaterThan(40);
    expect(visited).toEqual(seen);
  });

  test("under a self-only CSP the open section reports no violation", async ({ page }) => {
    await recordCspViolations(page);
    await probe(page, [FULL], "", { config: {}, headers: SELF_ONLY_CSP, bare: true });
    await expect(sky(page)).toHaveCount(1);
    await openCredits(page);
    await expect(entries(page)).not.toHaveCount(0);
    expect(await cspViolations(page)).toEqual([]);
  });
});
