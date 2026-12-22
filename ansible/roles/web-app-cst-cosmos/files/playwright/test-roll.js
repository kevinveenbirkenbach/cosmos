const { test, expect } = require("@playwright/test");
const { appBaseUrl, BERLIN, MOMENTS, SELF_ONLY_CSP, sky, pin, gotoOnion, resolveTimeout, recordCspViolations, cspViolations, FULL, ONLY, probe, context } = require("./_cosmos");

const at = (source, bar) => source.lead + (bar - 1) * source.bar;
const ROLL_FILES = ["/panel/roll.js", "/panel/crawl.js", "/panel/pan.js", "/panel/fanfare.js", "/upstream/credits.js"];
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const GESTURES = ["KeyC", "KeyR", "KeyE", "KeyD", "KeyI", "KeyT", "KeyS"];

const roll = (page) => sky(page).locator("dialog.roll");
const header = (page) => sky(page).locator(".panel header cosmos-globe");
const start = (page) => page.evaluate(() => window.cosmos.credits());
const opened = (page) => expect(roll(page)).toHaveCount(1, { timeout: resolveTimeout(30_000) });
const modules = (page) =>
  page.evaluate(async () => {
    const base = document.querySelector("script[src*='cosmos']").src;
    const load = (path) => import(new URL(path, base).href.replace(/\?.*$/, ""));
    const [{ AUTHOR, CRAWL }, { ROLL }, { PAN }, { LEAD_MS, SCORE, barMs }] = await Promise.all(["upstream/credits.js", "panel/crawl.js", "panel/pan.js", "panel/fanfare.js"].map(load));
    return { author: AUTHOR, crawl: CRAWL, tilt: ROLL.tilt, portraitTilt: ROLL.portraitTilt, side: PAN.side, cap: PAN.cap, lead: LEAD_MS, bar: barMs(SCORE) };
  });
const night = async (page, hash = "") => {
  await gotoOnion(page, `${appBaseUrl}/${hash}`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, { ...BERLIN, time: MOMENTS.night });
};
const requested = (page) => {
  const urls = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
};
const rollLoads = (urls) => urls.filter((url) => ROLL_FILES.some((file) => new URL(url).pathname.endsWith(file)));
const spyAudio = (page) =>
  page.addInitScript(() => {
    window.__audio = [];
    window.__tones = [];
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args);
        window.__audio.push(this);
        this.__opened = this.currentTime;
      }
    };
    const begin = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when, ...rest) {
      window.__tones.push({ when, opened: this.context.__opened });
      return begin.call(this, when, ...rest);
    };
  });
const audio = (page) => page.evaluate(() => window.__audio.map((context) => context.state));
const seek = (page, ms) =>
  page.evaluate((time) => {
    const dialog = document.querySelector("cosmos-sky").shadowRoot.querySelector("dialog.roll");
    for (const animation of dialog.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = time;
    }
  }, ms);
const box = (page, selector) => roll(page).locator(selector).first().evaluate((node) => {
  const rect = node.getBoundingClientRect();
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height, layout: node.offsetWidth };
});
const opacity = (page, selector) => roll(page).locator(selector).first().evaluate((node) => Number(getComputedStyle(node).opacity));
const litPixels = (page) =>
  roll(page).locator("canvas.stars").evaluate((canvas) => {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    for (let index = 0; index < data.length; index += 4) {
      lit += data[index] > 40 ? 1 : 0;
    }
    return lit;
  });
const tapGlobe = async (page, times) => {
  await page.evaluate(() => window.cosmos.open());
  for (let count = 0; count < times; count += 1) {
    await header(page).click();
  }
};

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

  test("the hash opens the roll on load and on a change", async ({ page }) => {
    await night(page, "#cosmos-credits");
    await opened(page);
    await page.keyboard.press("Escape");
    await expect(roll(page)).toHaveCount(0);
    await page.evaluate(() => (location.hash = "#x"));
    await page.evaluate(() => (location.hash = "#cosmos-credits"));
    await opened(page);
  });

  test("a vetoing listener, the mode off and a frame keep the roll and its modules away", async ({ page }) => {
    await night(page);
    const urls = requested(page);
    await page.evaluate(() => document.addEventListener("cosmos:credits", (event) => event.preventDefault()));
    await start(page);
    await page.waitForTimeout(500);
    await expect(roll(page)).toHaveCount(0);
    expect(urls.filter((url) => /\/panel\/(?!panel\.js)/.test(new URL(url).pathname) || url.includes("/upstream/credits.js"))).toEqual([]);
    await night(page);
    await page.evaluate(() => {
      window.__events = 0;
      document.addEventListener("cosmos:credits", () => (window.__events += 1));
      window.cosmos.settings = { mode: "off" };
    });
    await start(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__events)).toBe(0);
    await expect(roll(page)).toHaveCount(0);
    expect(rollLoads(urls)).toEqual([]);
    await page.evaluate(() => (window.cosmos.settings = { mode: "full" }));
    const framed = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const frame = document.createElement("iframe");
          frame.src = location.href.split("#")[0];
          frame.addEventListener("load", () => {
            let events = 0;
            frame.contentDocument.addEventListener("cosmos:credits", () => (events += 1));
            frame.contentWindow.cosmos.credits();
            setTimeout(() => resolve({ events, dialogs: frame.contentDocument.querySelector("cosmos-sky").shadowRoot.querySelectorAll("dialog.roll").length }), 500);
          });
          document.body.append(frame);
        })
    );
    expect(framed).toEqual({ events: 0, dialogs: 0 });
    expect(rollLoads(urls)).toEqual([]);
  });

  test("a page that loads only the globe has no cosmos API and ignores the hash", async ({ page }) => {
    await probe(page, [ONLY], '<cosmos-globe id="g"></cosmos-globe>');
    await page.evaluate(() => (location.hash = "#cosmos-credits"));
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => typeof window.cosmos)).toBe("undefined");
  });

  test("five taps on the panel globe open the roll and close the panel; four taps load nothing and make no sound", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    const urls = requested(page);
    await tapGlobe(page, 4);
    expect(await header(page).evaluate((globe) => [globe.getAttribute("aria-hidden"), globe.getAttribute("role"), globe.getAttribute("tabindex"), globe.getAttribute("title")])).toEqual(["true", null, null, null]);
    await page.waitForTimeout(500);
    await expect(roll(page)).toHaveCount(0);
    expect(rollLoads(urls)).toEqual([]);
    expect(await audio(page)).toEqual([]);
    await page.waitForTimeout(3100);
    await header(page).click();
    await header(page).click();
    await header(page).click();
    await header(page).click();
    await header(page).click();
    await opened(page);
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
    await page.waitForTimeout(500);
    await expect(roll(page)).toHaveCount(0);
    for (const code of GESTURES) {
      await page.keyboard.press(code);
    }
    await opened(page);
  });

  test("the sequence: black and stars, the still line, the title on the first chord, its timing from the score", async ({ page }) => {
    await night(page);
    await start(page);
    await opened(page);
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
    const early = (await box(page, "div.title")).width;
    await seek(page, 13000);
    expect(early).toBeGreaterThanOrEqual(4 * (await box(page, "div.title")).width);
    const timings = await page.evaluate(async () => {
      const root = document.querySelector("cosmos-sky").shadowRoot;
      const base = document.querySelector("script[src*='cosmos']").src;
      const { rollTiming } = await import(new URL("panel/crawl.js", base).href.replace(/\?.*$/, ""));
      const { LEAD_MS, PHASES, SCORE, barMs } = await import(new URL("panel/fanfare.js", base).href.replace(/\?.*$/, ""));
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
    });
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

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`the crawl at ${name} size: the text of the source, big first and small later, nothing on screen magnified, gone by bar 36`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await night(page);
      await start(page);
      await opened(page);
      const plane = roll(page).locator("article.plane");
      await expect(plane).toHaveAttribute("lang", "en");
      expect(await plane.evaluate((node) => getComputedStyle(node).textAlign)).toBe("justify");
      const source = await modules(page);
      expect(await plane.evaluate((node) => getComputedStyle(node).rotate)).toBe(`x ${name === "phone" ? source.portraitTilt : source.tilt}deg`);
      const written = (await plane.innerText()).replace(/\s+/g, " ").trim();
      const { crawl } = source;
      expect(written).toBe([crawl.episode, crawl.heading, ...crawl.paragraphs].join(" ").replace(/\s+/g, " ").trim());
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

  test("the pan raises the Earth into the lower half, the ending holds the author and the notice and stays", async ({ page }) => {
    await page.clock.install();
    await night(page);
    await start(page);
    await opened(page);
    const globe = roll(page).locator(".earth cosmos-globe");
    await expect(globe).toHaveAttribute("action", "none");
    const { width, height } = page.viewportSize();
    const source = await modules(page);
    await seek(page, at(source, 37));
    const below = await box(page, ".earth");
    expect(below.top).toBeGreaterThanOrEqual(height);
    await seek(page, at(source, 42));
    const rest = await box(page, ".earth");
    expect(rest.width).toBeLessThanOrEqual(Math.min(source.side * Math.min(width, height), source.cap) + 1);
    expect((rest.top + rest.bottom) / 2).toBeGreaterThan(height / 2);
    expect(rest.top).toBeGreaterThanOrEqual(0);
    expect(rest.bottom).toBeLessThanOrEqual(height);
    await page.evaluate(() => {
      for (const animation of document.querySelector("cosmos-sky").shadowRoot.querySelector("dialog.roll").getAnimations({ subtree: true })) {
        animation.finish();
      }
    });
    await expect(roll(page).locator(".author")).toContainText("cosmos");
    await expect(roll(page).locator(".author")).toContainText(source.author);
    await expect(roll(page).locator(".author a")).toHaveText(/\S/);
    expect(await roll(page).locator(".author a").getAttribute("href")).toMatch(/NOTICE\.md$/);
    expect(await roll(page).evaluate((dialog) => dialog.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running").length)).toBe(0);
    await page.clock.runFor(30_000);
    await expect(roll(page)).toHaveCount(1);
  });

  test("Esc closes the roll, removes it and its stylesheet, gives the focus back, and the sky paints on", async ({ page }) => {
    await night(page);
    const sheets = await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.adoptedStyleSheets.length);
    await page.evaluate(() => {
      const button = document.createElement("button");
      button.id = "opener";
      button.textContent = "opener";
      document.body.append(button);
      button.focus();
    });
    await start(page);
    await opened(page);
    await page.keyboard.press("Escape");
    await expect(roll(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.adoptedStyleSheets.length)).toBe(sheets);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("opener");
    const before = await page.evaluate(() => document.querySelector("cosmos-sky").paints);
    await page.evaluate(() => window.cosmos.refresh());
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").paints)).toBeGreaterThan(before);
  });

  test("Pause and a hidden tab hold every animation; the next press and a visible tab run them", async ({ page }) => {
    await night(page);
    await start(page);
    await opened(page);
    const states = () => roll(page).evaluate((dialog) => [...new Set(dialog.getAnimations({ subtree: true }).map((animation) => animation.playState))]);
    const pause = roll(page).locator("button.pause");
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(await states()).toEqual(["paused"]);
    await pause.click();
    expect(await states()).toEqual(["running"]);
    const hide = (state) =>
      page.evaluate((value) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
        document.dispatchEvent(new Event("visibilitychange"));
      }, state);
    await hide("hidden");
    expect(await states()).toEqual(["paused"]);
    await hide("visible");
    expect(await states()).toEqual(["running"]);
  });

  test("reduced motion shows one still column to scroll, without animation", async ({ browser }) => {
    const still = await context(browser);
    const page = await still.newPage();
    await night(page);
    await start(page);
    await opened(page);
    expect(await roll(page).evaluate((dialog) => dialog.getAnimations({ subtree: true }).length)).toBe(0);
    const column = roll(page).locator("div.column");
    for (const selector of ["p.line", "article.plane h2", "article.plane p", ".earth", ".author"]) {
      await expect(column.locator(selector).first()).toBeVisible();
    }
    expect(await column.locator("article.plane p").count()).toBe((await modules(page)).crawl.paragraphs.length);
    expect(await roll(page).evaluate((dialog) => dialog.scrollHeight > dialog.clientHeight)).toBe(true);
    await still.close();
  });

  test("under a self-only CSP the roll with sound reports no violation, asks only its own origin and leaves settings, cookie and storage as they were", async ({ page }) => {
    await recordCspViolations(page);
    await spyAudio(page);
    await probe(page, [FULL], "", { config: {}, headers: SELF_ONLY_CSP, bare: true });
    await expect(sky(page)).toHaveCount(1);
    await pin(page, { ...BERLIN, time: MOMENTS.night });
    const snapshot = () => page.evaluate(() => ({ keys: Object.keys(window.cosmos.settings).sort(), cookie: document.cookie, local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
    const before = await snapshot();
    const urls = requested(page);
    await tapGlobe(page, 5);
    await opened(page);
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await seek(page, at(await modules(page), 3));
    expect(await cspViolations(page)).toEqual([]);
    const origin = new URL(appBaseUrl).origin;
    expect(urls.filter((url) => !url.startsWith(origin) && !url.startsWith("data:"))).toEqual([]);
    await page.keyboard.press("Escape");
    expect(await snapshot()).toEqual(before);
  });

  test("sound: one context per click start, on exactly while it runs and Sound is pressed, the first chord after the lead, closed with the roll", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapGlobe(page, 5);
    await opened(page);
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    const { lead } = await modules(page);
    expect(await roll(page).evaluate((dialog) => dialog.getAnimations({ subtree: true }).find((animation) => animation.effect.target.matches("article")).currentTime)).toBeLessThan(lead);
    const first = await page.evaluate(() => Math.min(...window.__tones.map(({ when, opened }) => when - opened)));
    expect(first).toBeGreaterThan(lead / 1000 - 0.5);
    expect(first).toBeLessThan(lead / 1000 + 0.5);
    const sound = roll(page).locator("button.sound");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    expect(await audio(page)).toEqual(["running"]);
    await page.keyboard.press("KeyM");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    await roll(page).locator("button.pause").click();
    await expect.poll(() => audio(page)).toEqual(["suspended"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await page.keyboard.press("KeyM");
    await page.keyboard.press("KeyM");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    expect(await audio(page)).toEqual(["suspended"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await roll(page).locator("button.pause").click();
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await roll(page).locator("button.close").click();
    await expect.poll(() => audio(page)).toEqual(["closed"]);
  });

  test("a start without a user gesture, by the hash on load, runs silent with Sound off until Sound is pressed", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "userActivation", { configurable: true, value: { isActive: false, hasBeenActive: false } }));
    await spyAudio(page);
    await night(page, "#cosmos-credits");
    await opened(page);
    const sound = roll(page).locator("button.sound");
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await sound.click();
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
  });

  test("a browser without user activation runs the roll silent and Esc still removes it", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "userActivation", { configurable: true, value: undefined }));
    await night(page, "#cosmos-credits");
    await opened(page);
    await expect(roll(page).locator("button.sound")).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await expect(roll(page)).toHaveCount(0);
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`screenshots of the roll at ${name} size`, async ({ browser }, testInfo) => {
      const moving = await browser.newContext({ ignoreHTTPSErrors: true, viewport });
      const page = await moving.newPage();
      await night(page);
      await start(page);
      await opened(page);
      const source = await modules(page);
      const moments = { stars: 2000, line: 6000, title: at(source, 2), "crawl-early": at(source, 6), "crawl-late": at(source, 30), pan: at(source, 39), end: at(source, 42) + source.bar };
      for (const [moment, ms] of Object.entries(moments)) {
        await seek(page, ms);
        await testInfo.attach(`roll-${moment}-${name}`, { body: await page.screenshot(), contentType: "image/png" });
      }
      await moving.close();
      const still = await context(browser, { viewport });
      const quiet = await still.newPage();
      await night(quiet);
      await start(quiet);
      await opened(quiet);
      await testInfo.attach(`roll-still-${name}`, { body: await quiet.screenshot(), contentType: "image/png" });
      await still.close();
    });
  }
});
