const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { MOMENTS, panelOpen, stubGps, FULL, ONLY, NOON, probe, paints, painted, canvasWidth, centrePixel, meanAround, evaluated, lit, dataUrl, box, styledGlobes, hide, context, missingTwice } = require("./_cosmos");

test.describe("globe", () => {
  test.describe("centre and projection", () => {
    test("the globe centres on the sky's published place and turns with it", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await probe(page, FULL, `<cosmos-sky latitude="52.5200" longitude="13.4050"></cosmos-sky><cosmos-globe id="g" size="128" time="${NOON}"></cosmos-globe>`);
      await painted(page, "g");
      await expect.poll(async () => (await centrePixel(page, "g"))[1], { message: "day land under Berlin" }).toBeGreaterThanOrEqual(100);
      const before = await paints(page, "g");
      await page.evaluate(() => {
        const skyNode = document.querySelector("cosmos-sky");
        skyNode.setAttribute("latitude", "0");
        skyNode.setAttribute("longitude", "-150");
      });
      await expect.poll(() => paints(page, "g")).toBeGreaterThan(before);
      await expect.poll(async () => (await centrePixel(page, "g"))[1], { message: "night sea at 0/-150" }).toBeLessThanOrEqual(40);
    });

    test("no-gps centres on the timezone place, 0.1 on the GPS place", async ({ browser }) => {
      for (const [precision, day] of [["no-gps", true], ["0.1", false]]) {
        const own = await context(browser, { timezoneId: "Europe/Berlin" });
        const page = await own.newPage();
        await stubGps(page, { latitude: 0, longitude: -150 });
        await probe(page, FULL, `<cosmos-globe id="g" size="128" time="${NOON}"></cosmos-globe>`, { config: { precision } });
        await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky")?.settings.place)).toBe("gps");
        await painted(page, "g");
        if (day) {
          await expect.poll(async () => (await centrePixel(page, "g"))[1], { message: precision }).toBeGreaterThanOrEqual(100);
        } else {
          await expect.poll(async () => (await centrePixel(page, "g"))[1], { message: precision }).toBeLessThanOrEqual(40);
        }
        await own.close();
      }
    });

    test("an unknown place shows the sun-following view", async ({ browser }) => {
      const own = await context(browser, { timezoneId: "UTC" });
      const page = await own.newPage();
      await probe(page, FULL, `<cosmos-globe id="a" size="64" time="${NOON}"></cosmos-globe><cosmos-globe id="b" size="64" time="${NOON}" center="sun"></cosmos-globe>`, { config: {} });
      await painted(page, "a");
      await painted(page, "b");
      await expect.poll(async () => (await dataUrl(page, "a")) === (await dataUrl(page, "b"))).toBe(true);
      await own.close();
    });

    test("the globe-only module centres on the element's place, else on the timezone", async ({ browser }) => {
      const own = await context(browser, { timezoneId: "Europe/Berlin" });
      const page = await own.newPage();
      await probe(page, ONLY, `<cosmos-globe id="a" size="128" latitude="0" longitude="-150" time="${NOON}"></cosmos-globe><cosmos-globe id="b" size="128" time="${NOON}"></cosmos-globe>`);
      await painted(page, "a");
      await painted(page, "b");
      expect((await centrePixel(page, "a"))[1], "night sea at 0/-150").toBeLessThanOrEqual(40);
      expect((await centrePixel(page, "b"))[1], "day land under Berlin").toBeGreaterThanOrEqual(100);
      await own.close();
    });
  });

  test.describe("light, twilight and marks", () => {
    test("a settled globe with a fixed time does not pulse", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const land = evaluated(page, "/upstream/land.js");
      const lights = lit(page);
      await probe(page, ONLY, `<cosmos-globe id="g" size="128" latitude="52.5" longitude="13.4" time="${NOON}"></cosmos-globe>`);
      await land;
      await lights;
      await painted(page, "g");
      await page.waitForTimeout(resolveTimeout(500));
      const first = await dataUrl(page, "g");
      await page.waitForTimeout(resolveTimeout(2000));
      expect(await dataUrl(page, "g")).toBe(first);
    });

    test("the terminator lies where the sub-solar point puts it", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await probe(page, ONLY, `<cosmos-globe id="g" size="128" latitude="0" longitude="-140" time="2024-03-20T04:00:00Z"></cosmos-globe>`);
      await painted(page, "g");
      const daySea = await meanAround(page, "g", 32, 64, 4);
      const nightSea = await meanAround(page, "g", 96, 64, 4);
      expect(daySea).toBeGreaterThanOrEqual(2 * nightSea);
    });
  });

  test.describe("motion and repaint", () => {
    test("the entrance turn paints continuously, reduced motion paints the place at once", async ({ browser }) => {
      for (const [reducedMotion, check] of [["no-preference", (count) => expect(count).toBeGreaterThanOrEqual(10)], ["reduce", (count) => expect(count).toBeLessThanOrEqual(2)]]) {
        const own = await context(browser, { reducedMotion });
        const page = await own.newPage();
        await page.clock.install({ time: new Date(NOON) });
        await probe(page, ONLY, `<cosmos-globe id="g" size="32" latitude="52.5" longitude="13.4"></cosmos-globe>`);
        await painted(page, "g");
        await page.clock.runFor(1000);
        check(await paints(page, "g"));
        await own.close();
      }
    });

    test("the entrance turn starts at the sun-following view and is over after 600 ms", async ({ page }) => {
      await page.clock.install({ time: new Date(NOON) });
      await page.clock.pauseAt(new Date(Date.parse(NOON) + 1000));
      const lights = lit(page);
      await probe(page, ONLY, `<cosmos-globe id="g" size="64" latitude="52.5" longitude="13.4" time="${NOON}"></cosmos-globe><cosmos-globe id="sun" size="64" center="sun" time="${NOON}"></cosmos-globe>`);
      await lights;
      await painted(page, "g");
      await painted(page, "sun");
      expect(await dataUrl(page, "g")).toBe(await dataUrl(page, "sun"));
      await page.clock.runFor(300);
      const turning = await dataUrl(page, "g");
      await page.clock.runFor(350);
      const there = await dataUrl(page, "g");
      expect(there).not.toBe(turning);
      expect(there).not.toBe(await dataUrl(page, "sun"));
      await page.clock.runFor(5000);
      expect(await dataUrl(page, "g")).toBe(there);
    });

    test("a settled 128 px globe repaints once the terminator moved one device pixel", async ({ browser }) => {
      const own = await context(browser);
      const page = await own.newPage();
      await page.clock.install({ time: new Date(NOON) });
      const land = evaluated(page, "/upstream/land.js");
      const lights = lit(page);
      await probe(page, ONLY, `<cosmos-globe id="g" size="128" latitude="52.5" longitude="13.4"></cosmos-globe>`);
      await land;
      await lights;
      await painted(page, "g");
      await page.clock.runFor(1000);
      const settled = await paints(page, "g");
      await page.clock.runFor(213_000);
      expect(await paints(page, "g"), "213 s add no paint").toBe(settled);
      await page.clock.runFor(3000);
      expect(await paints(page, "g"), "the next 3 s add exactly one").toBe(settled + 1);
      await own.close();
    });

    test("a hidden document gets no paint and one on its return", async ({ browser }) => {
      const own = await context(browser);
      const page = await own.newPage();
      await page.clock.install({ time: new Date(NOON) });
      const lights = lit(page);
      await probe(page, ONLY, `<cosmos-globe id="g" size="32" latitude="52.5" longitude="13.4"></cosmos-globe>`);
      await lights;
      await painted(page, "g");
      await hide(page, true);
      const before = await paints(page, "g");
      await page.clock.runFor(30 * 60_000);
      expect(await paints(page, "g")).toBe(before);
      await hide(page, false);
      expect(await paints(page, "g")).toBe(before + 1);
      await own.close();
    });

    test("three globes share one pending timeout", async ({ browser }) => {
      const own = await context(browser);
      const page = await own.newPage();
      await page.addInitScript(() => {
        window.__pending = new Set();
        const set = window.setTimeout.bind(window);
        const clear = window.clearTimeout.bind(window);
        window.setTimeout = (callback, delay, ...rest) => {
          const id = set((...args) => {
            window.__pending.delete(id);
            callback(...args);
          }, delay, ...rest);
          window.__pending.add(id);
          return id;
        };
        window.clearTimeout = (id) => {
          window.__pending.delete(id);
          clear(id);
        };
      });
      await probe(page, ONLY, ["a", "b", "c"].map((id) => `<cosmos-globe id="${id}" size="32" latitude="52.5" longitude="13.4"></cosmos-globe>`).join(""));
      await Promise.all(["a", "b", "c"].map((id) => painted(page, id)));
      expect(await page.evaluate(() => window.__pending.size)).toBe(1);
      await own.close();
    });

    test("one repaint shades each centre once and copies it into every globe", async ({ browser }) => {
      for (const [centres, puts] of [[["52.5", "52.5", "52.5"], 1], [["52.5", "52.5", "10"], 2]]) {
        const own = await context(browser);
        const page = await own.newPage();
        await page.addInitScript(() => {
          window.__calls = { put: 0, draw: 0 };
          const proto = CanvasRenderingContext2D.prototype;
          const put = proto.putImageData;
          const draw = proto.drawImage;
          proto.putImageData = function (...args) {
            window.__calls.put += 1;
            return put.apply(this, args);
          };
          proto.drawImage = function (...args) {
            window.__calls.draw += 1;
            return draw.apply(this, args);
          };
        });
        const lights = lit(page);
        await probe(page, ONLY, centres.map((latitude, index) => `<cosmos-globe id="g${index}" size="${32 + 16 * index}" latitude="${latitude}" longitude="13.4" time="${NOON}"></cosmos-globe>`).join(""));
        await lights;
        await Promise.all(centres.map((_, index) => painted(page, `g${index}`)));
        await page.evaluate(() => (window.__calls = { put: 0, draw: 0 }));
        await hide(page, true);
        await hide(page, false);
        expect(await page.evaluate(() => window.__calls)).toEqual({ put: puts, draw: 3 });
        await own.close();
      }
    });
  });

  test.describe("size", () => {
    test("size takes 8 to 512 px, 32 px by default, and writes no style attribute", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const sizes = { a: "200", b: "600", c: "4", d: null, e: "48" };
      await probe(page, ONLY, Object.entries(sizes).map(([id, size]) => `<div><cosmos-globe id="${id}"${size ? ` size="${size}"` : ""}></cosmos-globe></div>`).join(""));
      await Promise.all(Object.keys(sizes).map((id) => painted(page, id)));
      const measured = {};
      for (const id of Object.keys(sizes)) {
        const { width, height } = await box(page, `#${id}`);
        measured[id] = [Math.round(width), Math.round(height)];
      }
      expect(measured).toEqual({ a: [200, 200], b: [512, 512], c: [8, 8], d: [32, 32], e: [48, 48] });
      expect(await styledGlobes(page)).toBe(0);
    });

    test("text follows the font size, fill the inline size, and --cosmos-globe-size wins over the attribute", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await probe(
        page,
        ONLY,
        `<p id="line" style="font-size: 20px">x <cosmos-globe id="t" size="text"></cosmos-globe></p><div style="inline-size: 300px"><cosmos-globe id="f" size="fill"></cosmos-globe></div><div style="--cosmos-globe-size: 64px"><cosmos-globe id="v" size="200"></cosmos-globe></div>`
      );
      await Promise.all(["t", "f", "v"].map((id) => painted(page, id)));
      const square = (side) => ({ width: expect.closeTo(side, 3), height: expect.closeTo(side, 3) });
      expect(await box(page, "#t")).toMatchObject(square(20));
      await page.evaluate(() => (document.getElementById("line").style.fontSize = "40px"));
      await expect.poll(() => box(page, "#t")).toMatchObject(square(40));
      expect(await box(page, "#f")).toMatchObject(square(300));
      expect(await box(page, "#v")).toMatchObject(square(64));
      expect(await styledGlobes(page)).toBe(0);
    });

    test("the backing store is the rendered size times the pixel ratio, at most 2, capped at 512", async ({ browser }) => {
      const widths = async (scale, body) => {
        const own = await context(browser, { deviceScaleFactor: scale });
        const page = await own.newPage();
        await probe(page, ONLY, body);
        const ids = await page.evaluate(() => Array.from(document.querySelectorAll("cosmos-globe"), (node) => node.id));
        await Promise.all(ids.map((id) => painted(page, id)));
        const result = {};
        for (const id of ids) {
          result[id] = { canvas: await canvasWidth(page, id), box: Math.round((await box(page, `#${id}`)).width) };
        }
        await own.close();
        return result;
      };
      expect(await widths(2, `<cosmos-globe id="a" size="512"></cosmos-globe><cosmos-globe id="b" size="48"></cosmos-globe><div style="--cosmos-globe-size: 800px"><cosmos-globe id="c"></cosmos-globe></div>`)).toEqual({
        a: { canvas: 512, box: 512 },
        b: { canvas: 96, box: 48 },
        c: { canvas: 512, box: 800 },
      });
      expect(await widths(3, `<cosmos-globe id="d" size="32"></cosmos-globe>`)).toEqual({ d: { canvas: 64, box: 32 } });
    });

    test("the fine land mask loads only above 96 device pixels, once", async ({ browser }) => {
      for (const [size, count] of [["48", 0], ["128", 1]]) {
        const own = await context(browser, { deviceScaleFactor: 2 });
        const page = await own.newPage();
        const requests = [];
        page.on("request", (request) => requests.push(request.url()));
        await probe(page, ONLY, `<cosmos-globe id="g" size="${size}" latitude="52.5" longitude="13.4"></cosmos-globe>`);
        await painted(page, "g");
        await page.waitForTimeout(resolveTimeout(1000));
        expect(requests.filter((url) => url.includes("/upstream/land.js")), `size ${size}`).toHaveLength(count);
        await own.close();
      }
    });
  });

  for (const [name, other] of [["lights", "land"], ["land", "lights"]]) {
    test(`with ${name}.js missing twice a globe is drawn without it, and one of its later repaints brings it into every globe`, async ({ browser }) => {
      const own = await context(browser);
      const page = await own.newPage();
      const { failed, failures, arrived } = await missingTwice(page, `upstream/${name}.js`);
      await page.clock.install({ time: new Date(NOON) });
      const loaded = evaluated(page, `/upstream/${other}.js`);
      const berlin = 'latitude="52.5" longitude="13.4"';
      await probe(page, ONLY, `<cosmos-globe id="live" size="512" ${berlin}></cosmos-globe><cosmos-globe id="still" size="128" ${berlin} time="${MOMENTS.night}"></cosmos-globe>`);
      await loaded;
      await painted(page, "still");
      const later = (look) => page.clock.runFor(30_000).then(look);
      await failed(1);
      await expect.poll(() => later(failures), { timeout: resolveTimeout(30_000) }).toBe(2);
      const without = await dataUrl(page, "still");
      await expect.poll(() => later(() => dataUrl(page, "still")), { message: `the globe of one fixed moment changes with ${name}.js alone`, timeout: resolveTimeout(30_000) }).not.toBe(without);
      arrived();
      await own.close();
    });
  }

  for (const [name, other] of [["lights", "land"], ["land", "lights"]]) {
    test(`a globe of one fixed moment, alone on its page, asks for ${name}.js again within a minute and rests once it is there`, async ({ browser }) => {
      const own = await context(browser);
      const page = await own.newPage();
      const { failed, arrived } = await missingTwice(page, `upstream/${name}.js`);
      await page.clock.install({ time: new Date(NOON) });
      const loaded = evaluated(page, `/upstream/${other}.js`);
      await probe(page, ONLY, `<cosmos-globe id="still" size="128" latitude="52.5" longitude="13.4" time="${MOMENTS.night}"></cosmos-globe>`);
      await loaded;
      await painted(page, "still");
      const without = await dataUrl(page, "still");
      for (const times of [1, 2]) {
        await failed(times);
        await page.clock.runFor(61_000);
      }
      await expect.poll(() => dataUrl(page, "still"), { message: `${name}.js reaches the globe` }).not.toBe(without);
      arrived();
      const whole = await paints(page, "still");
      await page.clock.runFor(5 * 60_000);
      expect(await paints(page, "still"), "a whole globe of one fixed moment paints nothing more").toEqual(whole);
      await own.close();
    });
  }

  test.describe("city lights", () => {
    test("the city lights load once with a globe and not at all without one", async ({ browser }) => {
      for (const [label, body, count] of [["no globe", "", 0], ["one globe", `<cosmos-globe id="g" size="32"></cosmos-globe>`, 1]]) {
        const own = await context(browser);
        const page = await own.newPage();
        const requests = [];
        page.on("request", (request) => requests.push(request.url()));
        await probe(page, FULL, body, { config: {} });
        await expect.poll(() => page.evaluate(() => Boolean(customElements.get("cosmos-sky") && customElements.get("cosmos-globe")))).toBe(true);
        if (count) {
          await painted(page, "g");
        }
        await page.waitForTimeout(resolveTimeout(1000));
        expect(await panelOpen(page), "the panel stays closed").toBe(false);
        expect(requests.filter((url) => url.includes("/upstream/lights.js")), label).toHaveLength(count);
        await own.close();
      }
    });

    test("Tokyo by night outshines the South Pacific by night", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const centre = async (latitude, longitude, time) => {
        await probe(page, ONLY, `<cosmos-globe id="g" size="128" latitude="${latitude}" longitude="${longitude}" time="${time}"></cosmos-globe>`);
        await painted(page, "g");
        return meanAround(page, "g", 64, 64, 1);
      };
      const ocean = await centre("-40.5", "-120.5", "2026-12-21T09:00:00Z");
      await centre("35.5", "139.5", "2026-12-21T15:00:00Z");
      await expect.poll(() => meanAround(page, "g", 64, 64, 1), { message: `South Pacific ${ocean}` }).toBeGreaterThanOrEqual(ocean + 15);
    });

    test("the first paint does not wait for the city lights", async ({ page }) => {
      let release = null;
      let asked = false;
      const held = new Promise((resolve) => (release = resolve));
      await page.route(/\/upstream\/lights\.js(\?|$)/, async (route) => {
        asked = true;
        await held;
        await route.continue();
      });
      await probe(page, ONLY, `<cosmos-globe id="g" size="64" latitude="35.5" longitude="139.5" time="2026-12-21T15:00:00Z"></cosmos-globe>`, { navigation: { waitUntil: "domcontentloaded" } });
      await expect.poll(() => asked).toBe(true);
      await painted(page, "g");
      const before = await paints(page, "g");
      release();
      await expect.poll(() => paints(page, "g")).toBeGreaterThan(before);
    });
  });

  test("screenshots of the globe at 32, 128 and 512 px by day and night, with a place and without, and in a menu", async ({ browser }, testInfo) => {
    const own = await context(browser, { timezoneId: "UTC" });
    const page = await own.newPage();
    for (const size of [32, 128, 512]) {
      for (const moment of ["noon", "night"]) {
        for (const [centre, where] of [["berlin", ' latitude="52.5" longitude="13.4"'], ["sun", ""]]) {
          const lights = lit(page);
          await probe(page, ONLY, `<cosmos-globe id="g" size="${size}" time="${MOMENTS[moment]}"${where}></cosmos-globe>`);
          await lights;
          await painted(page, "g");
          await page.waitForTimeout(resolveTimeout(300));
          await page.locator("#g").screenshot({ path: testInfo.outputPath(`globe-${size}-${moment}-${centre}.png`) });
        }
      }
    }
    await probe(page, FULL, `<cosmos-sky></cosmos-sky><nav><button data-cosmos-open><cosmos-globe size="text" action="none">🌍</cosmos-globe> Sky</button></nav>`);
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-globe").paints)).toBeGreaterThan(0);
    await page.locator("nav").screenshot({ path: testInfo.outputPath("globe-menu.png") });
    await own.close();
  });
});
