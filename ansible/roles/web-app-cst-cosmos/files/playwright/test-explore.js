const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { gotoOnion } = require("./personas");
const { appBaseUrl, BERLIN, MOMENTS, sky, panelOpen, paintsOf, pin } = require("./_cosmos");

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

test("explore draws the sky from the colors mode without changing the stored mode", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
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
