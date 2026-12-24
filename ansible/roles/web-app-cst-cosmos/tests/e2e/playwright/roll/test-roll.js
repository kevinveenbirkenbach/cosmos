const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { VIEWPORTS, FULL, ONLY, probe, context, childFrame, missingTwice } = require("../_cosmos");
const { ROLL_FILES, at, roll, header, start, opened, closed, modules, night, rolling, requested, spyAudio, audio, seek, playFrom, box, opacity, tapGlobe, tapped } = require("./_roll");

const GESTURES = ["KeyC", "KeyR", "KeyE", "KeyD", "KeyI", "KeyT", "KeyS"];
const SCREENS = { ...VIEWPORTS, "full HD": { width: 1920, height: 1080 } };
const WORDS_A_MINUTE = 300;

const rollLoads = (urls) => urls.filter((url) => ROLL_FILES.some((file) => new URL(url).pathname.endsWith(file)));
const litPixels = (page) =>
  roll(page).locator("canvas.stars").evaluate((canvas) => {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    for (let index = 0; index < data.length; index += 4) {
      lit += data[index] > 40 ? 1 : 0;
    }
    return lit;
  });
const stillToEnter = (plane) => plane.evaluate((node) => node.offsetHeight + new DOMMatrix(getComputedStyle(node).transform).m42);

test.describe("credits roll", () => {
  test("credits() opens one modal roll named Credits over the whole viewport, once per open roll, after one cancelable event", async ({ page }) => {
    await night(page);
    await page.evaluate(() => {
      window.__events = [];
      document.addEventListener("cosmos:credits", (event) => window.__events.push(event.cancelable));
    });
    expect(await page.evaluate(() => typeof window.cosmos.credits)).toBe("function");
    await start(page);
    await opened(page);
    await start(page);
    await expect(roll(page)).toHaveCount(1);
    expect(await roll(page).evaluate((dialog) => dialog.matches(":modal") && dialog.getRootNode() === document.querySelector("cosmos-sky").shadowRoot)).toBe(true);
    expect(await page.evaluate(() => window.__events)).toEqual([true]);
    await expect(roll(page)).toHaveAttribute("aria-label", "Credits");
    const size = await box(page, ":scope");
    expect(size.width).toBeCloseTo(page.viewportSize().width, 0);
    expect(size.height).toBeCloseTo(page.viewportSize().height, 0);
    const corner = await page.evaluate(() => {
      const root = document.querySelector("cosmos-sky").shadowRoot;
      return root.elementFromPoint(innerWidth - 2, 2)?.closest("button")?.className ?? null;
    });
    expect(corner).toBe("close");
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.activeElement?.className)).toBe("sound");
  });

  test("the hash opens the roll on load and every time a link to it is used, and leaves the address", async ({ page }) => {
    await rolling(page, "#cosmos-credits");
    await page.evaluate(() => {
      const link = document.createElement("a");
      link.id = "again";
      link.href = "#cosmos-credits";
      document.body.append(link);
    });
    for (let use = 0; use < 2; use += 1) {
      await page.keyboard.press("Escape");
      await closed(page);
      expect(new URL(page.url()).hash).toBe("");
      await page.evaluate(() => document.getElementById("again").click());
      await opened(page);
    }
  });

  test("a vetoing listener, the mode off and a frame keep the roll and its modules away", async ({ page }) => {
    await night(page);
    const urls = requested(page);
    await page.evaluate(() => document.addEventListener("cosmos:credits", (event) => event.preventDefault()));
    await start(page);
    await page.waitForTimeout(resolveTimeout(500));
    await closed(page);
    expect(urls.filter((url) => /\/panel\/(?!panel\.js)/.test(new URL(url).pathname) || url.includes("/upstream/credits.js"))).toEqual([]);
    await night(page);
    await page.evaluate(() => {
      window.__events = 0;
      document.addEventListener("cosmos:credits", () => (window.__events += 1));
      window.cosmos.settings = { mode: "off" };
    });
    await start(page);
    await page.waitForTimeout(resolveTimeout(500));
    expect(await page.evaluate(() => window.__events)).toBe(0);
    await closed(page);
    expect(rollLoads(urls)).toEqual([]);
    await page.evaluate(() => (window.cosmos.settings = { mode: "full" }));
    const frame = await childFrame(page);
    const framed = await frame.evaluate(
      () =>
        new Promise((resolve) => {
          let events = 0;
          document.addEventListener("cosmos:credits", () => (events += 1));
          window.cosmos.credits();
          setTimeout(() => resolve({ events, dialogs: document.querySelector("cosmos-sky").shadowRoot.querySelectorAll("dialog.roll").length }), 500);
        })
    );
    expect(framed).toEqual({ events: 0, dialogs: 0 });
    expect(rollLoads(urls)).toEqual([]);
  });

  for (const file of ROLL_FILES) {
    test(`with ${file} missing twice the roll stays away, and the third start opens it`, async ({ page }) => {
      const { failed, arrived } = await missingTwice(page, file);
      await night(page);
      for (const times of [1, 2]) {
        await start(page);
        await failed(times);
        await closed(page);
      }
      await start(page);
      await opened(page);
      arrived();
    });
  }

  test("a page that loads only the globe has no cosmos API and ignores the hash", async ({ page }) => {
    await probe(page, [ONLY], '<cosmos-globe id="g"></cosmos-globe>');
    await page.evaluate(() => (location.hash = "#cosmos-credits"));
    await page.waitForTimeout(resolveTimeout(300));
    expect(await page.evaluate(() => typeof window.cosmos)).toBe("undefined");
  });

  test("five taps on the panel globe open the roll and close the panel; four taps load nothing and make no sound", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    const urls = requested(page);
    await tapGlobe(page, 4);
    expect(await header(page).evaluate((globe) => [globe.getAttribute("aria-hidden"), globe.getAttribute("role"), globe.getAttribute("tabindex"), globe.getAttribute("title")])).toEqual(["true", null, null, null]);
    await page.waitForTimeout(resolveTimeout(500));
    await closed(page);
    expect(rollLoads(urls)).toEqual([]);
    expect(await audio(page)).toEqual([]);
    await page.waitForTimeout(resolveTimeout(3100));
    await tapped(page);
    expect(await page.evaluate(() => window.cosmos.settings.open)).toBe(false);
  });

  test("typing the word with the panel open opens the roll; closed, or with Shift held, it does not", async ({ page }) => {
    await night(page);
    for (const code of GESTURES) {
      await page.keyboard.press(code);
    }
    await page.evaluate(() => window.cosmos.open());
    await page.keyboard.down("Shift");
    for (const code of GESTURES) {
      await page.keyboard.press(code);
    }
    await page.keyboard.up("Shift");
    await page.waitForTimeout(resolveTimeout(500));
    await closed(page);
    for (const code of GESTURES) {
      await page.keyboard.press(code);
    }
    await opened(page);
  });

  test("the sequence: black and stars, the still line, the title on the first chord, its timing from the score", async ({ page }) => {
    await rolling(page);
    await seek(page, 2000);
    expect(await roll(page).evaluate((dialog) => getComputedStyle(dialog).backgroundColor)).toBe("rgb(0, 0, 0)");
    expect(await litPixels(page)).toBeGreaterThan(0);
    expect(await opacity(page, "p.line")).toBe(0);
    await seek(page, 6000);
    expect(await opacity(page, "p.line")).toBe(1);
    await expect(roll(page).locator("p.line")).toHaveText((await modules(page)).crawl.line);
    await seek(page, 10000);
    expect(await opacity(page, "p.line")).toBe(0);
    await seek(page, 9500);
    await expect(roll(page).locator("div.title cosmos-globe")).toHaveCount(1);
    await expect(roll(page).locator("div.title")).toContainText("COSMOS");
    expect(await opacity(page, "div.title")).toBeGreaterThan(0.9);
    const early = (await box(page, "div.title")).width;
    await seek(page, 13000);
    expect(early).toBeGreaterThanOrEqual(4 * (await box(page, "div.title")).width);
    const timings = await page.evaluate(async (library) => {
      const root = document.querySelector("cosmos-sky").shadowRoot;
      const { rollTiming } = await import(new URL("panel/crawl.js", library).href);
      const { LEAD_MS, PHASES, SCORE, barMs } = await import(new URL("panel/fanfare.js", library).href);
      const expected = rollTiming(LEAD_MS, PHASES, barMs(SCORE));
      const named = (animation) => {
        const target = animation.effect.target;
        const moves = animation.effect.getKeyframes().some((frame) => frame.transform);
        return target.matches("dialog") ? "dialog" : target.matches("canvas") ? (moves ? "pan" : "stars") : target.matches("p.line") ? "line" : target.matches("div.title") ? "title" : target.matches("article") ? "crawl" : target.matches(".earth") ? "pan" : "final";
      };
      return root.querySelector("dialog.roll").getAnimations({ subtree: true }).map((animation) => {
        const { delay, duration } = animation.effect.getTiming();
        const want = expected[named(animation)];
        return Math.max(Math.abs(delay - want.delay), Math.abs(duration - want.duration));
      });
    }, FULL);
    expect(timings.length).toBe(8);
    expect(Math.max(...timings)).toBeLessThanOrEqual(1);
  });

  test("without a published place the backdrop stays black", async ({ page }) => {
    await night(page);
    await page.evaluate(() => {
      const settings = Object.getOwnPropertyDescriptor(window.cosmos, "settings").get;
      Object.defineProperty(window.cosmos, "settings", { configurable: true, get: () => ({ ...settings(), latitude: null, longitude: null }) });
    });
    await start(page);
    await opened(page);
    expect(await litPixels(page)).toBe(0);
  });

  test("in the mode colors, where the sky itself is hidden, the roll still shows its stars", async ({ page }) => {
    await night(page);
    await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
    await start(page);
    await opened(page);
    await expect(roll(page).locator("canvas.stars")).toBeVisible();
    expect(await litPixels(page)).toBeGreaterThan(0);
  });

  for (const [name, viewport] of Object.entries(SCREENS)) {
    test(`the crawl at ${name} size: the text of the source, slow enough to read, big first and small later, nothing on screen magnified, gone by bar 36`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await rolling(page);
      const plane = roll(page).locator("article.plane");
      await expect(plane).toHaveAttribute("lang", "en");
      expect(await plane.evaluate((node) => getComputedStyle(node).textAlign)).toBe("justify");
      const source = await modules(page);
      expect(await plane.evaluate((node) => getComputedStyle(node).rotate)).toBe(`x ${name === "phone" ? source.portraitTilt : source.tilt}deg`);
      const written = (await plane.innerText()).replace(/\s+/g, " ").trim();
      const { crawl } = source;
      expect(written).toBe([crawl.episode, crawl.heading, ...crawl.paragraphs].join(" ").replace(/\s+/g, " ").trim());
      await seek(page, at(source, 3) + (written.split(" ").length / WORDS_A_MINUTE) * 60_000);
      expect(await stillToEnter(plane)).toBeGreaterThan(0);
      await seek(page, at(source, 4));
      const big = (await box(page, "article.plane h2")).width;
      await seek(page, at(source, 14));
      expect(big).toBeGreaterThanOrEqual((name === "phone" ? 2 : 3) * (await box(page, "article.plane h2")).width);
      for (let bar = 3; bar <= 36; bar += 3) {
        await seek(page, at(source, bar) + source.bar / 2);
        const blown = await plane.evaluate((node) =>
          [...node.children].filter((child) => {
            const rect = child.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= innerHeight && rect.width > child.offsetWidth + 1;
          }).length
        );
        expect(blown, `bar ${bar}`).toBe(0);
      }
      await seek(page, at(source, 37) - 1);
      expect((await box(page, "article.plane")).bottom).toBeLessThan(0.35 * viewport.height);
    });
  }

  test("the pan raises the Earth into the lower half; only the ending shows the author and the link to the notice, and it stays", async ({ page }) => {
    await page.clock.install();
    await rolling(page);
    const globe = roll(page).locator(".earth cosmos-globe");
    await expect(globe).toHaveAttribute("action", "none");
    const { width, height } = page.viewportSize();
    const source = await modules(page);
    const ending = roll(page).locator(".author");
    const notice = ending.getByRole("link", { name: "Read the full notice" });
    await seek(page, at(source, 37));
    const below = await box(page, ".earth");
    expect(below.top).toBeGreaterThanOrEqual(height);
    await expect(notice).toHaveCount(0);
    await seek(page, at(source, 42));
    const rest = await box(page, ".earth");
    expect(rest.width).toBeLessThanOrEqual(Math.min(source.side * Math.min(width, height), source.cap) + 1);
    expect((rest.top + rest.bottom) / 2).toBeGreaterThan(height / 2);
    expect(rest.top).toBeGreaterThanOrEqual(0);
    expect(rest.bottom).toBeLessThanOrEqual(height);
    await playFrom(page, at(source, 43));
    await expect(ending).toContainText("cosmos");
    await expect(ending).toContainText(`by ${source.author}`);
    await expect(notice).toHaveAttribute("href", source.notice);
    expect(await opacity(page, ".author")).toBe(1);
    expect(await roll(page).evaluate((dialog) => dialog.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running").length)).toBe(0);
    await page.clock.runFor(30_000);
    await expect(roll(page)).toHaveCount(1);
  });

  test("on a page written from right to left the ending stands in the middle too", async ({ page }) => {
    await night(page);
    await page.evaluate(() => (document.documentElement.dir = "rtl"));
    await start(page);
    await opened(page);
    await seek(page, at(await modules(page), 43));
    const { left, right } = await box(page, ".earth");
    expect((left + right) / 2).toBeCloseTo(page.viewportSize().width / 2, 0);
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`screenshots of the roll at ${name} size`, async ({ browser }, testInfo) => {
      const moving = await browser.newContext({ ignoreHTTPSErrors: true, viewport });
      const page = await moving.newPage();
      await rolling(page);
      const source = await modules(page);
      const moments = { stars: 2000, line: 6000, title: at(source, 2), "crawl-early": at(source, 6), "crawl-late": at(source, 30), pan: at(source, 39), end: at(source, 42) + source.bar };
      for (const [moment, ms] of Object.entries(moments)) {
        await seek(page, ms);
        await testInfo.attach(`roll-${moment}-${name}`, { body: await page.screenshot(), contentType: "image/png" });
      }
      await moving.close();
      const still = await context(browser, { viewport });
      const quiet = await still.newPage();
      await rolling(quiet);
      await testInfo.attach(`roll-still-${name}`, { body: await quiet.screenshot(), contentType: "image/png" });
      await still.close();
    });
  }
});
