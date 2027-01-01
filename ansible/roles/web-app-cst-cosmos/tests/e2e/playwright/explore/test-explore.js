const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { gotoOnion } = require("../personas");
const { appBaseUrl, BERLIN, MOMENTS, HOURS, sky, panelOpen, paintsOf, pin, openSky, settingsSet, repaint, glyphContrasts, ringContrasts, ownContext } = require("../_cosmos");

const TRACKER = "_pk_";
const exploring = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.explore);
const plantProbe = (page) =>
  page.evaluate(() => {
    window.__probeClicks = 0;
    const probe = document.createElement("button");
    probe.id = "explore-probe";
    probe.textContent = "probe";
    probe.style.cssText = "position: fixed; left: 40%; top: 40%; z-index: 10;";
    probe.addEventListener("click", () => (window.__probeClicks += 1));
    document.body.append(probe);
  });
const hostStyle = (page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.querySelector("cosmos-sky"));
    return { pointer: style.pointerEvents, z: style.zIndex };
  });
const wholeState = async (page) => ({
  style: await hostStyle(page),
  ...(await page.evaluate((tracker) => {
    const element = document.querySelector("cosmos-sky");
    return {
      settings: element.settings,
      stars: element.stars.map(({ index, x, y }) => [index, Math.round(x), Math.round(y)]),
      marks: document.documentElement.getAttributeNames().sort(),
      sheets: document.adoptedStyleSheets.length,
      opacity: getComputedStyle(document.querySelector("#explore-probe")).opacity,
      focus: document.activeElement.id,
      host: element.getAttributeNames().sort(),
      cookie: document.cookie.split("; ").filter((pair) => pair && !pair.startsWith(tracker)),
      arrows: document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })),
    };
  }, TRACKER)),
});
const EXITS = {
  Esc: (page) => page.keyboard.press("Escape"),
  "the close button": (page) => sky(page).locator("button.leave").click(),
  "cosmos.leave()": (page) => page.evaluate(() => window.cosmos.leave()),
};

test("explore takes the pointer, hides the page and gives every click and the focus back on leave", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await plantProbe(page);
  expect(await hostStyle(page), "the background sky ignores the pointer").toEqual({ pointer: "none", z: "-1" });
  await page.locator("#explore-probe").focus();
  await page.evaluate(() => window.cosmos.explore());
  expect(await exploring(page)).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("data-cosmos-explore", "");
  expect((await hostStyle(page)).pointer).toBe("auto");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("#explore-probe")).opacity), { timeout: resolveTimeout(2_000) }).toBe("0");
  const box = await page.locator("#explore-probe").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.__probeClicks), "a press and drag while exploring never reaches the page").toBe(0);
  await page.keyboard.press("Escape");
  expect(await exploring(page)).toBe(false);
  expect(await hostStyle(page)).toEqual({ pointer: "none", z: "-1" });
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("explore-probe");
  await page.locator("#explore-probe").click();
  expect(await page.evaluate(() => window.__probeClicks), "the page takes clicks again").toBe(1);
});

for (const [exit, leave] of Object.entries(EXITS)) {
  test(`${exit} gives back the view, the page, the settings and the focus from before the explore mode`, async ({ page }) => {
    await openSky(page);
    await repaint(page, () => pin(page, { ...BERLIN, time: MOMENTS.night, azimuth: "90", altitude: "20", fov: "100" }));
    await plantProbe(page);
    await page.locator("#explore-probe").focus();
    const before = await wholeState(page);
    expect(before.stars.length).toBeGreaterThan(10);
    await page.evaluate(() => window.cosmos.explore());
    await repaint(page, () => page.keyboard.press("ArrowRight"));
    await repaint(page, () => page.keyboard.press("+"));
    const turned = await wholeState(page);
    for (const part of ["style", "settings", "stars", "marks", "sheets", "focus", "host", "arrows"]) {
      expect(turned[part], `the explore mode changes the ${part}`).not.toEqual(before[part]);
    }
    await leave(page);
    await expect.poll(() => wholeState(page)).toEqual(before);
  });
}

test("explore puts the sky above the page and fades the page content out within 300 ms", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await plantProbe(page);
  const fade = await page.evaluate(() => {
    const probe = document.querySelector("#explore-probe");
    const shown = getComputedStyle(probe).opacity;
    window.cosmos.explore();
    const box = probe.getBoundingClientRect();
    const transitions = probe.getAnimations().filter((animation) => animation.transitionProperty === "opacity");
    return {
      shown,
      host: getComputedStyle(document.querySelector("cosmos-sky")).zIndex,
      page: getComputedStyle(probe).zIndex,
      top: document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.tagName,
      durations: transitions.map((animation) => animation.effect.getComputedTiming().endTime),
    };
  });
  expect(fade.shown, "the page content is there before").toBe("1");
  expect(Number(fade.host), "the sky sits above the page").toBeGreaterThan(Number(fade.page));
  expect(fade.top, "the sky is the topmost element at a page button's position").toBe("COSMOS-SKY");
  expect(fade.durations.length, "the page content fades by a transition").toBeGreaterThan(0);
  for (const duration of fade.durations) {
    expect(duration, "the fade takes at most 300 ms").toBeLessThanOrEqual(300);
  }
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("#explore-probe")).opacity), { timeout: resolveTimeout(2_000) }).toBe("0");
});

test("a plain click at the position of a page button never reaches the button while exploring", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await plantProbe(page);
  await page.locator("#explore-probe").click();
  expect(await page.evaluate(() => window.__probeClicks), "the probe takes clicks before exploring").toBe(1);
  const box = await page.locator("#explore-probe").boundingBox();
  await page.evaluate(() => window.cosmos.explore());
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("#explore-probe")).opacity), { timeout: resolveTimeout(2_000) }).toBe("0");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  expect(await page.evaluate(() => window.__probeClicks), "no click reaches the page button while exploring").toBe(1);
});

test("prefers-reduced-motion skips the fade transition of the explored page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoOnion(page, `${appBaseUrl}/`);
  await plantProbe(page);
  const fade = () =>
    page.evaluate(() => {
      window.cosmos.explore();
      const probe = document.querySelector("#explore-probe");
      const style = getComputedStyle(probe);
      const result = { duration: style.transitionDuration, opacity: style.opacity, running: probe.getAnimations().length };
      window.cosmos.leave();
      return result;
    });
  expect(await fade(), "with reduced motion the page is gone at once").toEqual({ duration: "0s", opacity: "0", running: 0 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const animated = await fade();
  expect(animated.duration, "without the preference the page fades over 300 ms").toBe("0.3s");
  expect(animated.running, "a fade transition is running").toBeGreaterThan(0);
});

test("a horizontal drag as long as the viewport height turns the azimuth by the field of view", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 500 });
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => window.cosmos.explore());
  const starsNow = async () => {
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.length)).toBeGreaterThan(20);
    return page.evaluate(() => document.querySelector("cosmos-sky").stars.map((star) => [star.index, star.x, star.y]));
  };
  const settle = (turns) => repaint(page, turns);
  const start = await starsNow();
  const fov = 90;
  await settle(async () => {
    await page.mouse.move(100, 250);
    await page.mouse.down();
    await page.mouse.move(100 + 500, 250, { steps: 5 });
    await page.mouse.up();
  });
  const dragged = await starsNow();
  expect(dragged, "the drag turned the sky").not.toEqual(start);
  await settle(async () => {
    for (let step = 0; step < fov / 5; step += 1) {
      await page.keyboard.press("ArrowRight");
    }
  });
  const back = await starsNow();
  expect(back.length).toBe(start.length);
  back.forEach(([index, x, y], position) => {
    expect(index).toBe(start[position][0]);
    expect(x).toBeCloseTo(start[position][1], 0);
    expect(y).toBeCloseTo(start[position][2], 0);
  });
});

const lookingAround = async (page) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => window.cosmos.explore());
  await expect.poll(async () => (await starsNow(page)).size).toBeGreaterThan(20);
};
const starsNow = async (page) => new Map(await page.evaluate(() => document.querySelector("cosmos-sky").stars.map(({ index, x, y }) => [index, { x, y }])));
const press = async (page, key, times) => {
  for (let step = 0; step < times; step += 1) {
    await page.keyboard.press(key);
  }
};
const thereAndBack = async (page, gesture, undo) => {
  const start = await starsNow(page);
  await repaint(page, gesture);
  const moved = await starsNow(page);
  await repaint(page, undo);
  const back = await starsNow(page);
  expect([...back.keys()]).toEqual([...start.keys()]);
  for (const [index, { x, y }] of back) {
    expect(x).toBeCloseTo(start.get(index).x, 0);
    expect(y).toBeCloseTo(start.get(index).y, 0);
  }
  return [...moved].filter(([index]) => start.has(index)).map(([index, now]) => ({ was: start.get(index), now }));
};
const nearer = (pairs) => {
  const reach = ({ x, y }) => Math.hypot(x - 450, y - 450);
  const sum = (key) => pairs.reduce((total, pair) => total + reach(pair[key]), 0);
  return sum("now") / sum("was");
};
const pointerPinch = (page, before, after) =>
  page.evaluate(
    ([from, to]) => {
      const target = document.querySelector("cosmos-sky");
      target.setPointerCapture = () => {};
      const send = (type, pointerId, clientX) => target.dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY: 450, pointerType: "touch", bubbles: true, composed: true, cancelable: true }));
      send("pointerdown", 101, 300);
      send("pointerdown", 102, 300 + from);
      send("pointermove", 102, 300 + to);
      send("pointerup", 101, 300);
      send("pointerup", 102, 300 + to);
    },
    [before, after]
  );
const fingers = async (page, before, after) => {
  const session = await page.context().newCDPSession(page);
  const touch = (type, spreads) => session.send("Input.dispatchTouchEvent", { type, touchPoints: spreads.map((x, id) => ({ x: 300 + x, y: 450, id })) });
  await touch("touchStart", [0, before]);
  await touch("touchMove", [0, after]);
  await touch("touchEnd", []);
};

test("the wheel and the keys + and - zoom the sky by the same step, and a vertical drag turns it as far as the arrow keys", async ({ page }) => {
  await lookingAround(page);
  await page.mouse.move(450, 450);
  expect(nearer(await thereAndBack(page, () => page.mouse.wheel(0, -100), () => press(page, "-", 1))), "the wheel up brings the stars nearer").toBeGreaterThan(1.05);
  expect(nearer(await thereAndBack(page, () => press(page, "-", 1), () => page.mouse.wheel(0, -100))), "minus takes them away").toBeLessThan(0.95);
  expect(nearer(await thereAndBack(page, () => press(page, "+", 1), () => page.mouse.wheel(0, 100))), "plus brings them nearer").toBeGreaterThan(1.05);
  const drag = async () => {
    await page.mouse.down();
    await page.mouse.move(450, 550, { steps: 5 });
    await page.mouse.up();
  };
  const sunk = await thereAndBack(page, drag, () => press(page, "ArrowDown", 2));
  expect(sunk.filter(({ was, now }) => now.y > was.y).length, "the stars follow the pointer down").toBe(sunk.length);
});

test("two fingers moving apart zoom the sky, and the browser leaves the gesture to it", async ({ page }) => {
  await lookingAround(page);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("cosmos-sky")).touchAction)).toBe("none");
  expect(nearer(await thereAndBack(page, () => pointerPinch(page, 300, 345), () => press(page, "-", 1)))).toBeGreaterThan(1.05);
  expect(nearer(await thereAndBack(page, () => pointerPinch(page, 345, 300), () => press(page, "+", 1)))).toBeLessThan(0.95);
});

test("two real fingers on a touch screen zoom the sky and never the page", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Playwright sends more than one finger only through the DevTools protocol of Chromium; its own touchscreen can only tap");
  const own = await ownContext(browser, { hasTouch: true });
  const page = await own.newPage();
  await lookingAround(page);
  expect(nearer(await thereAndBack(page, () => fingers(page, 300, 345), () => press(page, "-", 1)))).toBeGreaterThan(1.05);
  expect(await page.evaluate(() => window.visualViewport.scale)).toBe(1);
  await own.close();
});

test("a sky placed inside a wrapper stays visible while the wrapper's other content fades", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.evaluate(() => {
    const wrap = document.createElement("main");
    wrap.id = "explore-wrap";
    const sibling = document.createElement("p");
    sibling.id = "explore-sibling";
    sibling.textContent = "sibling";
    wrap.append(document.querySelector("cosmos-sky"), sibling);
    document.body.append(wrap);
  });
  await page.evaluate(() => window.cosmos.explore());
  const opacity = (selector) => page.evaluate((target) => getComputedStyle(document.querySelector(target)).opacity, selector);
  await expect.poll(() => opacity("#explore-sibling"), { timeout: resolveTimeout(2_000) }).toBe("0");
  expect(await opacity("#explore-wrap"), "the sky's wrapper stays").toBe("1");
  expect(await opacity("cosmos-sky"), "the sky stays").toBe("1");
});

test("explore opens by the panel, the hotkey and the hash, and closes by the leave button and the API", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.keyboard.press("Alt+Shift+KeyX");
  expect(await exploring(page), "Alt+Shift+X explores").toBe(true);
  await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.querySelector(".leave").click());
  expect(await exploring(page), "the leave button leaves").toBe(false);
  await page.evaluate(() => window.cosmos.open());
  await page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.querySelector('button[aria-label^="Explore the sky"]').click());
  expect(await exploring(page), "the panel button explores").toBe(true);
  expect(await panelOpen(page), "exploring closes the panel").toBe(false);
  await page.evaluate(() => window.cosmos.leave());
  expect(await exploring(page)).toBe(false);
  await page.evaluate(() => (location.hash = "#cosmos-explore"));
  await expect.poll(() => exploring(page), { message: "#cosmos-explore explores" }).toBe(true);
  await page.evaluate(() => window.cosmos.leave());
  await pin(page, { "explore-hotkey": "ctrl+alt+e" });
  await page.keyboard.press("Alt+Shift+KeyX");
  expect(await exploring(page), "a replaced hotkey no longer explores").toBe(false);
  await page.keyboard.press("Control+Alt+KeyE");
  expect(await exploring(page), "the configured hotkey explores").toBe(true);
});

test("explore from the panel takes the focus, keeps Tab off the faded page and gives the focus back to the opener; each Esc closes one layer", async ({ page }) => {
  await openSky(page);
  await plantProbe(page);
  await page.locator("[data-cosmos-open]").focus();
  await page.keyboard.press("Enter");
  await expect(sky(page).locator('button[aria-label="Show the full sky"]'), "the opened panel has taken the focus").toBeFocused();
  await sky(page).locator('button[aria-label^="Explore the sky"]').focus();
  await page.keyboard.press("Enter");
  const focus = () => page.evaluate(() => document.activeElement.id || document.activeElement.localName);
  await expect.poll(() => panelOpen(page)).toBe(false);
  await expect(page.getByRole("application"), "the sky says what it is and has the focus").toBeFocused();
  await expect(page.locator("#explore-probe")).toBeHidden();
  const visited = [];
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press("Tab");
    visited.push(await focus());
  }
  expect(visited, "Tab reaches the sky").toContain("cosmos-sky");
  expect(visited.filter((name) => !["cosmos-sky", "body"].includes(name)), "Tab reaches nothing of the faded page").toEqual([]);
  await page.evaluate(() => window.cosmos.open());
  await page.keyboard.press("Escape");
  expect([await panelOpen(page), await exploring(page)], "the first Esc closes the panel").toEqual([false, true]);
  await page.keyboard.press("Escape");
  expect(await exploring(page), "the second Esc leaves the explore mode").toBe(false);
  await expect(page.locator("[data-cosmos-open]")).toBeFocused();
});

test("on a page that animates every property leaving still gives the focus back", async ({ page }) => {
  await openSky(page);
  await plantProbe(page);
  await page.evaluate(() => {
    const styles = new CSSStyleSheet();
    styles.replaceSync("*, * * { transition: all 0.3s; }");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
  });
  await page.locator("#explore-probe").focus();
  await page.evaluate(() => window.cosmos.explore());
  await expect(page.locator("#explore-probe")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#explore-probe")).toBeFocused();
  await expect(page.locator("#explore-probe")).toHaveCSS("transition-property", "all");
});

test("the credits roll started while the panel is open gives the focus back to the opener of the panel", async ({ page }) => {
  await openSky(page);
  await page.locator("[data-cosmos-open]").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => panelOpen(page)).toBe(true);
  await page.evaluate(() => window.cosmos.credits());
  await expect(sky(page).locator("dialog.roll")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sky(page).locator("dialog.roll")).toHaveCount(0);
  expect(await panelOpen(page)).toBe(false);
  await expect(page.locator("[data-cosmos-open]")).toBeFocused();
});

test("over sky and ground the Leave button holds 3:1, and so does each focus ring of the explore mode, at noon, dusk and night", async ({ page }) => {
  test.slow();
  await openSky(page);
  await pin(page, BERLIN);
  for (const [moment, time] of HOURS) {
    await pin(page, { time });
    await page.evaluate(() => window.cosmos.explore());
    for (const [side, key] of [["sky", "ArrowUp"], ["ground", "ArrowDown"]]) {
      await repaint(page, async () => {
        for (let step = 0; step < 24; step += 1) {
          await page.keyboard.press(key);
        }
      });
      const [icon] = await glyphContrasts(page, "button.leave");
      expect(icon.ratio, `the sign of the button over the ${side} at ${moment}`).toBeGreaterThanOrEqual(3);
      expect((await ringContrasts(page, sky(page))).filter(({ ratio }) => ratio < 3), `the sky's own ring over the ${side} at ${moment}`).toEqual([]);
      expect((await ringContrasts(page, sky(page).locator("button.leave"))).filter(({ ratio }) => ratio < 3), `the ring of Leave over the ${side} at ${moment}`).toEqual([]);
    }
    await page.evaluate(() => window.cosmos.leave());
  }
});

test("explore draws the sky from the colors mode without changing the stored mode", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await settingsSet(page);
  await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
  await expect(sky(page)).toHaveAttribute("data-mode", "colors");
  const before = await paintsOf(page);
  await page.evaluate(() => window.cosmos.explore());
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  expect(await page.evaluate(() => document.cookie)).toContain("mode=colors");
  await page.evaluate(() => window.cosmos.leave());
  await expect(sky(page)).toHaveAttribute("data-mode", "colors");
});

test("with the horizon off the explored sky turns to the nadir, and the switch sticks", async ({ page }, testInfo) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => (window.cosmos.settings = { horizon: "off" }));
  expect(await page.evaluate(() => document.cookie)).toContain("horizon=off");
  await page.evaluate(() => window.cosmos.open());
  await expect(page.locator("cosmos-sky").locator('button[aria-label="Show the horizon and the ground"]')).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => window.cosmos.explore());
  const before = await paintsOf(page);
  for (let step = 0; step < 24; step += 1) {
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("-");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  await testInfo.attach("explore-nadir-horizon-off", { body: await page.screenshot(), contentType: "image/png" });
  await page.reload();
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").settings.horizon)).toBe("off");
});

const recordStarArcs = (page) =>
  page.addInitScript(() => {
    window.__starArcs = [];
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...rest) {
      if (this.fillStyle === "#ffffff") {
        window.__starArcs.push({ radius: radius.toFixed(4), alpha: this.globalAlpha });
      }
      return arc.call(this, x, y, radius, ...rest);
    };
  });
const exploreDown = async (page, horizon) => {
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate((value) => (window.cosmos.settings = { horizon: value }), horizon);
  await page.evaluate(() => window.cosmos.explore());
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press("ArrowDown");
  }
  const before = await page.evaluate(() => {
    window.__starArcs.length = 0;
    return document.querySelector("cosmos-sky").paints;
  });
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  return page.evaluate(() => {
    const groups = {};
    for (const { radius, alpha } of window.__starArcs) {
      groups[radius] = [...new Set([...(groups[radius] ?? []), alpha])].sort((a, b) => a - b);
    }
    return Object.values(groups);
  });
};

test("with the horizon off a star below the horizon is drawn at 40 percent of its alpha, with it on every star keeps its alpha", async ({ page }) => {
  await recordStarArcs(page);
  await gotoOnion(page, `${appBaseUrl}/`);
  const bare = await exploreDown(page, "off");
  expect(bare.some((alphas) => alphas.length === 2), "stars below the horizon are dimmed").toBe(true);
  for (const alphas of bare.filter((entry) => entry.length === 2)) {
    expect(alphas[0] / alphas[1], "a star below the horizon keeps 40 % of its alpha").toBeCloseTo(0.4, 6);
  }
  expect(bare.every((alphas) => alphas.length <= 2)).toBe(true);
  await page.evaluate(() => window.cosmos.leave());
  const grounded = await exploreDown(page, "on");
  expect(grounded.length, "stars are drawn with the horizon on").toBeGreaterThan(0);
  expect(grounded.filter((alphas) => alphas.length > 1), "with the horizon on no star is dimmed").toEqual([]);
});

test("with the horizon off no ground polygon is painted", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.noon });
  const groundPixel = async (horizon) => {
    await page.evaluate((value) => (window.cosmos.settings = { horizon: value }), horizon);
    await page.evaluate(() => window.cosmos.explore());
    const before = await paintsOf(page);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
    const rgb = await page.evaluate(() => {
      const canvas = document.querySelector("cosmos-sky").shadowRoot.querySelector("canvas");
      return Array.from(canvas.getContext("2d").getImageData(Math.round(canvas.width * 0.1), canvas.height - 6, 1, 1).data.slice(0, 3));
    });
    await page.evaluate(() => window.cosmos.leave());
    return { light: rgb.reduce((sum, channel) => sum + channel, 0) / 3, green: rgb[1] > rgb[0] && rgb[1] > rgb[2] };
  };
  const covered = await groundPixel("on");
  const open = await groundPixel("off");
  expect(open.light, "no ground polygon covers the bottom of the sky").toBeGreaterThan(120);
  expect(covered.light, "the ground polygon darkens the bottom of the sky").toBeLessThan(open.light - 60);
  expect([covered.green, open.green], "the ground is green, the open sky is not").toEqual([true, false]);
});

test("the horizon attribute applies while the cookie has no horizon, and the cookie wins once it has one", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  const horizon = () => page.evaluate(() => document.querySelector("cosmos-sky").settings.horizon);
  expect(await horizon(), "the default is on").toBe("on");
  await pin(page, { horizon: "off" });
  expect(await page.evaluate(() => document.cookie), "the cookie holds no horizon").not.toContain("horizon");
  expect(await horizon(), "the attribute switches the horizon off").toBe("off");
  await page.evaluate(() => (window.cosmos.settings = { horizon: "on" }));
  expect(await horizon(), "the cookie outranks the attribute").toBe("on");
});
