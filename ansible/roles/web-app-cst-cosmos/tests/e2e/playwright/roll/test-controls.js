const { test, expect, devices } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { appBaseUrl, BERLIN, MOMENTS, VIEWPORTS, SELF_ONLY_CSP, sky, pin, recordCspViolations, cspViolations, FULL, probe, evaluated, watchProblems, hide, context } = require("../_cosmos");
const { ROLL_FILES, at, roll, start, opened, closed, modules, night, rolling, requested, spyAudio, audio, playing, seek, playFrom, box, slip, starStretch, tapped } = require("./_roll");

const sound = (page) => roll(page).locator("button.sound");
const animations = (page) => roll(page).evaluate((dialog) => dialog.getAnimations({ subtree: true }).map(({ playState, currentTime }) => ({ playState, currentTime })));
const states = async (page) => [...new Set((await animations(page)).map(({ playState }) => playState))].sort();
const signs = (page, name) => roll(page).locator(`button.${name} path`).evaluateAll((paths) => paths.filter((path) => getComputedStyle(path).display !== "none").map((path) => path.getAttribute("class")));
const activation = (page, value) => page.addInitScript((known) => Object.defineProperty(navigator, "userActivation", { configurable: true, value: known ? known : undefined }), value);
const silentStart = async (page) => {
  await activation(page, { isActive: false, hasBeenActive: false });
  await spyAudio(page);
  await rolling(page, "#cosmos-credits");
};
const onePressPlays = async (page) => {
  await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
  await expect(roll(page)).toHaveAttribute("data-sound", "off");
  await sound(page).click();
  await expect.poll(() => audio(page)).toEqual(["running"]);
  await expect(roll(page)).toHaveAttribute("data-sound", "on");
  await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
};
const clock = (page) => page.evaluate(() => window.__audio[0].currentTime);
const together = async (page, moment) => {
  const from = await clock(page);
  await expect.poll(() => clock(page), { message: `the music plays ${moment}`, timeout: resolveTimeout(10_000) }).toBeGreaterThan(from + 0.3);
  await expect.poll(() => slip(page), { message: `music and picture stand at the same place ${moment}`, timeout: resolveTimeout(5_000) }).toBeLessThan(0.3);
};
const soundOnlyInsideGestures = (page) =>
  page.addInitScript(() => {
    let gesture = false;
    const mark = () => {
      gesture = true;
      setTimeout(() => (gesture = false));
    };
    window.addEventListener("click", mark, true);
    window.addEventListener("keydown", mark, true);
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      #allowed = false;
      get state() {
        return this.#allowed ? super.state : "suspended";
      }
      resume() {
        this.#allowed = this.#allowed || gesture;
        return this.#allowed ? super.resume() : new Promise(() => {});
      }
    };
  });

test.describe("credits roll controls", () => {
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
    await closed(page);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.adoptedStyleSheets.length)).toBe(sheets);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("opener");
    const before = await page.evaluate(() => document.querySelector("cosmos-sky").paints);
    await page.evaluate(() => window.cosmos.refresh());
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").paints)).toBeGreaterThan(before);
  });

  test("Pause and a hidden tab hold what still runs; the next press and a visible tab go on from there, the opening does not play again", async ({ page }) => {
    await rolling(page);
    await playFrom(page, at(await modules(page), 10));
    const before = await animations(page);
    const pause = roll(page).locator("button.pause");
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(await states(page)).toEqual(["finished", "paused"]);
    await pause.click();
    expect(await states(page)).toEqual(["finished", "running"]);
    await hide(page, true);
    expect(await states(page)).toEqual(["finished", "paused"]);
    await hide(page, false);
    expect(await states(page)).toEqual(["finished", "running"]);
    expect((await animations(page)).every(({ currentTime }, index) => currentTime >= before[index].currentTime)).toBe(true);
  });

  test("a roll that starts in a background tab waits there and plays once somebody looks", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }));
    await rolling(page, "#cosmos-credits");
    expect(await states(page)).toEqual(["paused"]);
    await hide(page, false);
    expect(await states(page)).not.toContain("paused");
  });

  test("a phone turned during the roll keeps round stars, a text that fades in time and the whole ending on screen", async ({ page }) => {
    const { width: short, height: long } = VIEWPORTS.phone;
    await page.setViewportSize({ width: short, height: long });
    await rolling(page);
    const source = await modules(page);
    await page.setViewportSize({ width: long, height: short });
    await expect.poll(() => starStretch(page)).toBeCloseTo(1, 1);
    await seek(page, at(source, 37) - 1);
    expect((await box(page, "article.plane")).bottom).toBeLessThan(0.35 * short);
    await seek(page, at(source, 43));
    expect((await box(page, ".author")).top).toBeGreaterThanOrEqual(0);
    expect((await box(page, ".earth")).bottom).toBeLessThanOrEqual(short);
  });

  test("a page that takes the sky away ends the roll and its sound", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect.poll(() => audio(page)).toEqual(["running"]);
    const dialog = await roll(page).elementHandle();
    await page.evaluate(() => document.querySelector("cosmos-sky").remove());
    await expect.poll(() => audio(page)).toEqual(["closed"]);
    expect(await dialog.evaluate(({ open, parentNode }) => ({ open, parentNode }))).toEqual({ open: false, parentNode: null });
  });

  test("a sky taken away while the roll still loads opens nothing, and once it is back the roll opens", async ({ page }) => {
    await night(page);
    const problems = watchProblems(page);
    const loaded = Promise.all(ROLL_FILES.map((file) => evaluated(page, file)));
    await page.evaluate(() => {
      window.__sky = document.querySelector("cosmos-sky");
      window.cosmos.credits();
      window.__sky.remove();
    });
    await loaded;
    await page.evaluate(() => document.body.append(window.__sky));
    await start(page);
    await opened(page);
    expect(await roll(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true);
    expect(problems).toEqual([]);
  });

  test("where the canvas for the stars gets no context the roll runs without them, and Close ends it", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...args) {
        return this.matches("canvas.stars") ? null : original.apply(this, args);
      };
    });
    const problems = watchProblems(page);
    await rolling(page);
    const pause = roll(page).locator("button.pause");
    await pause.click();
    await expect(pause, "everything after the stars is wired").toHaveAttribute("aria-pressed", "true");
    expect(problems).toEqual([]);
    await roll(page).locator("button.close").click();
    await closed(page);
  });

  test("reduced motion shows one still column to scroll, without animation, its buttons always in reach", async ({ browser }) => {
    const still = await context(browser);
    const page = await still.newPage();
    await rolling(page);
    expect(await animations(page)).toEqual([]);
    expect(await roll(page).evaluate((dialog) => dialog.scrollTop), "it opens at its beginning").toBe(0);
    expect(await starStretch(page)).toBeCloseTo(1, 1);
    const earth = await box(page, ".earth cosmos-globe");
    expect(earth.width / earth.height, "the Earth is round").toBeCloseTo(1, 1);
    const column = roll(page).locator("div.column");
    for (const selector of ["p.line", "article.plane h2", "article.plane p", ".earth", ".author"]) {
      await expect(column.locator(selector).first()).toBeVisible();
    }
    expect(await column.locator("article.plane p").count()).toBe((await modules(page)).crawl.paragraphs.length);
    expect(await roll(page).evaluate((dialog) => dialog.scrollHeight > dialog.clientHeight)).toBe(true);
    await roll(page).evaluate((dialog) => dialog.scrollTo(0, dialog.scrollHeight));
    await expect(column.getByRole("link", { name: "Read the full notice" })).toBeInViewport();
    await expect(roll(page).locator("button.close")).toBeInViewport();
    await roll(page).locator("button.close").click();
    await closed(page);
    await still.close();
  });

  test("on a touch screen every button of the roll is at least 44 by 44 and covers no words of the still column, also where the page shrinks its root font", async ({ browser }) => {
    const phone = await context(browser, devices["Pixel 7"]);
    const page = await phone.newPage();
    await rolling(page);
    for (const root of ["100%", "62.5%"]) {
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), root);
      const buttons = await roll(page).locator("button").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()).map(({ width, height }) => ({ width, height })));
      expect(buttons.length, `a root font of ${root}`).toBe(3);
      expect(buttons.filter(({ width, height }) => Math.min(width, height) < 44), `a root font of ${root}`).toEqual([]);
      expect((await box(page, "p.line")).top, `a root font of ${root}`).toBeGreaterThanOrEqual((await box(page, "div.controls")).bottom);
    }
    await phone.close();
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
    await tapped(page);
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await seek(page, at(await modules(page), 3));
    expect(await cspViolations(page)).toEqual([]);
    const origin = new URL(appBaseUrl).origin;
    expect(urls.filter((url) => !url.startsWith(origin) && !url.startsWith("data:"))).toEqual([]);
    await page.keyboard.press("Escape");
    expect(await snapshot()).toEqual(before);
  });

  test("the roll keeps the keyboard to itself: M works after a click on the black, no shortcut of the page or the panel fires", async ({ page }) => {
    await night(page);
    await page.evaluate(() => {
      window.__keys = [];
      for (const type of ["keydown", "keypress"]) {
        document.addEventListener(type, ({ key }) => window.__keys.push(`${type} ${key}`));
      }
    });
    await tapped(page);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    const { width, height } = page.viewportSize();
    await page.mouse.click(width / 2, height - 10);
    await page.keyboard.press("KeyM");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await page.keyboard.press("Alt+Shift+KeyC");
    await page.keyboard.press("KeyG");
    expect(await page.evaluate(() => window.cosmos.settings.open)).toBe(false);
    expect(await page.evaluate(() => window.__keys)).toEqual([]);
    await page.keyboard.press("Escape");
    await closed(page);
    await page.keyboard.press("KeyG");
    expect(await page.evaluate(() => window.__keys)).toEqual(["keydown g", "keypress g"]);
  });

  test("a dialog the page opens over the roll gets its own keys, M included, and the roll has them back afterwards", async ({ page }) => {
    await silentStart(page);
    await page.evaluate(() => {
      const dialog = document.createElement("dialog");
      const field = document.createElement("input");
      dialog.id = "over";
      window.__keys = [];
      field.addEventListener("keydown", ({ key }) => window.__keys.push(key));
      dialog.append(field);
      document.body.append(dialog);
      dialog.showModal();
    });
    await page.keyboard.press("KeyM");
    await expect(page.locator("#over input")).toHaveValue("m");
    expect(await page.evaluate(() => window.__keys)).toEqual(["m"]);
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await page.evaluate(() => document.querySelector("#over").close());
    await page.keyboard.press("KeyM");
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
  });

  test("Sound and Pause change their sign with their state, not only their colour", async ({ page }) => {
    await silentStart(page);
    for (const name of ["sound", "pause"]) {
      const button = roll(page).locator(`button.${name}`);
      for (const [pressed, shown, hidden] of [["false", "off", "on"], ["true", "on", "off"]]) {
        await expect(button).toHaveAttribute("aria-pressed", pressed);
        expect(await signs(page, name)).toContain(shown);
        expect(await signs(page, name)).not.toContain(hidden);
        await button.click();
      }
    }
  });
});

test.describe("credits roll sound", () => {
  test("one context per click start, on exactly while it runs and Sound is pressed, the first chord after the lead, closed with the roll", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    const { lead } = await modules(page);
    await tapped(page);
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    const chord = await roll(page).evaluate((dialog) => {
      const [crawl] = dialog.querySelector("article.plane").getAnimations();
      return crawl.currentTime + (Math.min(...window.__tones) - window.__audio[0].currentTime) * 1000;
    });
    expect(Math.abs(chord - lead), "the first chord sounds when the title appears").toBeLessThan(300);
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
    await sound(page).click();
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    expect(await audio(page)).toEqual(["running"]);
    await page.keyboard.press("KeyM");
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    await roll(page).locator("button.pause").click();
    await expect.poll(() => audio(page)).toEqual(["suspended"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await page.keyboard.press("KeyM");
    await page.keyboard.press("KeyM");
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
    expect(await audio(page)).toEqual(["suspended"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await roll(page).locator("button.pause").click();
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await roll(page).locator("button.close").click();
    await expect.poll(() => audio(page)).toEqual(["closed"]);
  });

  test("a start without a user gesture, by the hash on load, runs silent with Sound off until Sound is pressed", async ({ page }) => {
    await silentStart(page);
    await onePressPlays(page);
  });

  test("a click start still plays when its gesture has expired, as it has once slow modules arrive", async ({ page }) => {
    await activation(page, { isActive: false, hasBeenActive: true });
    await night(page);
    await tapped(page);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
  });

  test("where the browser starts sound only inside a gesture, Sound shows off, Pause leaves it off and the first press of Sound plays", async ({ page }) => {
    await soundOnlyInsideGestures(page);
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await roll(page).locator("button.pause").click({ clickCount: 2 });
    await expect.poll(() => audio(page)).toEqual(["running"]);
    await onePressPlays(page);
  });

  test("after five taps in a browser that keeps the sound back, one press of Sound starts the fanfare in the middle of the bar the film has reached", async ({ page }) => {
    await soundOnlyInsideGestures(page);
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await playFrom(page, at(await modules(page), 12));
    await onePressPlays(page);
    await together(page, "after the first press");
    const first = await page.evaluate(() => Math.min(...window.__tones.map((when, index) => when - window.__laid[index])));
    expect(first, "no note is laid into the past").toBeGreaterThan(-0.1);
    expect(first, "the music goes on at once, not with the next bar").toBeLessThan(0.2);
  });

  test("the music stands where the film is from the start and after every Pause", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    await together(page, "after the start");
    const score = await playing(page);
    const pause = roll(page).locator("button.pause");
    for (const time of ["first", "second", "third"]) {
      await pause.click();
      await expect.poll(() => audio(page)).toEqual(["suspended"]);
      await pause.click();
      await expect(roll(page)).toHaveAttribute("data-sound", "on");
      await together(page, `after the ${time} Pause`);
      await expect.poll(() => playing(page), { message: "the fanfare plays once, not twice", timeout: resolveTimeout(5_000) }).toBeLessThanOrEqual(score);
    }
  });

  test("whoever comes back to the tab and presses Pause twice at once still has the sound", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
    await hide(page, true);
    await expect.poll(() => audio(page)).toEqual(["suspended"]);
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await expect(sound(page), "a hidden tab is no wish for silence").toHaveAttribute("aria-pressed", "true");
    await hide(page, false);
    await roll(page).locator("button.pause").click({ clickCount: 2 });
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
  });

  test("when the sound does not come back with the tab, Sound shows off after a moment and one press brings it back", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    await page.evaluate(() => (window.__audio[0].resume = () => new Promise(() => {})));
    await hide(page, true);
    await expect.poll(() => audio(page)).toEqual(["suspended"]);
    await hide(page, false);
    await expect(sound(page), "nothing plays, so the button says so").toHaveAttribute("aria-pressed", "false");
    await page.evaluate(() => delete window.__audio[0].resume);
    await onePressPlays(page);
  });

  test("when the browser takes the sound away, as a phone does for a call, Sound shows off and one press brings it back where the film is", async ({ page }) => {
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
    const score = await playing(page);
    await page.evaluate(() => window.__audio[0].suspend());
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
    await playFrom(page, at(await modules(page), 5));
    await onePressPlays(page);
    await together(page, "after the call");
    await expect.poll(() => playing(page), { message: "only the rest of the fanfare plays, and once", timeout: resolveTimeout(5_000) }).toBeLessThan(score);
  });

  test("in the still view Sound turned off and on again goes on with the same fanfare", async ({ browser }) => {
    const still = await context(browser);
    const page = await still.newPage();
    await spyAudio(page);
    await night(page);
    await tapped(page);
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    const laid = await page.evaluate(() => window.__tones.length);
    expect(laid).toBeGreaterThan(0);
    for (const state of ["off", "on"]) {
      await page.keyboard.press("KeyM");
      await expect(roll(page)).toHaveAttribute("data-sound", state);
    }
    expect(await page.evaluate(() => window.__tones.length)).toBe(laid);
    await still.close();
  });

  test("in a browser that can play no sound the button never claims any, also when it was pressed during Pause", async ({ page }) => {
    await page.addInitScript(() => {
      window.AudioContext = undefined;
    });
    await rolling(page);
    const pause = roll(page).locator("button.pause");
    await pause.click();
    await sound(page).click();
    await pause.click();
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await sound(page).click();
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await expect(roll(page)).toHaveAttribute("data-sound", "off");
  });

  test("Sound turned on after the text joins the music where the film is, so the last chord comes before the film ends", async ({ page }) => {
    await silentStart(page);
    await playFrom(page, at(await modules(page), 39));
    await sound(page).click();
    await expect(roll(page)).toHaveAttribute("data-sound", "on");
    const { film, music } = await roll(page).evaluate((dialog) => ({
      film: Math.max(...dialog.getAnimations({ subtree: true }).map(({ effect, currentTime }) => effect.getComputedTiming().endTime - currentTime)),
      music: (Math.max(...window.__tones) - window.__audio[0].currentTime) * 1000,
    }));
    expect(music).toBeGreaterThan(0);
    expect(music).toBeLessThan(film);
  });

  test("a browser without user activation runs the roll silent and Esc still removes it", async ({ page }) => {
    await activation(page, null);
    await rolling(page, "#cosmos-credits");
    await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await closed(page);
  });
});
