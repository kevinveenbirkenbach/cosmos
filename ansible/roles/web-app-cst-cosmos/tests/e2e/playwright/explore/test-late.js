const { test, expect } = require("@playwright/test");
const { PANEL, TILES, BERLIN, notice, loading, full, group, held, opener, openingSettings, missing, missingTwice, flatTiles, sky, panelOpen, pin, openSky, clockedSky, repaint } = require("../_cosmos");

const typingMeanwhile = async (page) => {
  const gate = await openingSettings(page);
  await page.evaluate(() => document.getElementById("opener").insertAdjacentHTML("afterend", '<input id="field">'));
  await page.keyboard.press("Tab");
  await page.keyboard.type("Dear");
  return gate;
};

test("a menu of the page that starts the first explore mode is open afterwards and has the focus again", async ({ page }) => {
  await openSky(page);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", '<div id="menu" popover><button id="start">Explore</button></div>');
    document.getElementById("start").addEventListener("click", () => window.cosmos.explore());
    document.getElementById("menu").showPopover();
  });
  await page.locator("#start").click();
  await expect(sky(page)).toHaveAttribute("role", "application");
  await page.evaluate(() => window.cosmos.leave());
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator("#start")).toBeFocused();
});

test("a panel that arrives late leaves the focus in the field the visitor went on to", async ({ page }) => {
  const gate = await typingMeanwhile(page);
  gate.open();
  await expect(loading(page)).toHaveCount(0);
  await page.keyboard.type(" Sir");
  await expect(page.locator("#field")).toHaveValue("Dear Sir");
  expect(await panelOpen(page)).toBe(false);
});

test("a panel that arrives late leaves the focus in the field the visitor was in all the time", async ({ page }) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await page.evaluate(() => document.body.insertAdjacentHTML("afterbegin", '<input id="field">'));
  await page.locator("#field").click();
  await page.evaluate(() => void (window.__opened = window.cosmos.open()));
  await page.keyboard.type("Dear");
  gate.open();
  await page.evaluate(() => window.__opened);
  await page.keyboard.type(" Sir");
  expect([await page.locator("#field").inputValue(), await panelOpen(page)]).toEqual(["Dear Sir", false]);
});

test("settings opened again after a visitor closed the first try and typed come on the second", async ({ page }) => {
  const gate = await typingMeanwhile(page);
  await page.evaluate(() => (window.cosmos.close(), void window.cosmos.open()));
  gate.open();
  await expect(full(page)).toBeFocused();
});

test("a click into the message about the loading settings leaves them coming in the explore mode", async ({ page }) => {
  await held(page, /\/explore\/explore\.js/);
  const settings = await held(page, PANEL);
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyX");
  await page.keyboard.press("Alt+Shift+KeyC");
  await loading(page).filter({ hasText: "settings" }).click();
  settings.open();
  await expect(full(page)).toBeFocused();
});

test("a page that puts the focus into its own field while the settings load still gets the panel", async ({ page }) => {
  const gate = await openingSettings(page);
  await page.evaluate(() => {
    document.getElementById("opener").insertAdjacentHTML("afterend", '<input id="field">');
    document.getElementById("field").focus();
  });
  gate.open();
  await expect(full(page)).toBeFocused();
});

test("a checkbox of the page that opens the settings gets them on the first click", async ({ page }) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", '<input id="switch" type="checkbox">');
    document.getElementById("switch").addEventListener("click", () => window.cosmos.open());
  });
  await page.locator("#switch").click();
  gate.open();
  await expect(full(page)).toBeFocused();
});

test("a panel of another release that does not fit is told like one that is missing", async ({ page }) => {
  await page.route(PANEL, (route) => route.fulfill({ contentType: "text/javascript", body: "export class Panel { node = document.createElement('div'); sync() { throw new TypeError('another release'); } }" }));
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(notice(page)).toHaveText("The Cosmos settings could not be loaded. Open them again, or reload the page.");
  await repaint(page, () => page.evaluate(() => window.cosmos.refresh()));
});

test("Esc closes the message about the missing controls for exploring", async ({ page }) => {
  await missing(page, "explore/explore.js");
  await page.keyboard.press("Alt+Shift+KeyX");
  await expect(notice(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(notice(page)).toHaveCount(0);
});

for (const state of ["open", "still loading"]) {
  test(`controls for exploring that never arrive leave the settings alone that are ${state}, and the settings say so`, async ({ page }) => {
    const controls = await held(page, /\/explore\/explore\.js/, { status: 404 });
    const settings = await held(page, PANEL);
    await openSky(page);
    await opener(page);
    if (state === "open") {
      settings.open();
      await page.evaluate(() => window.cosmos.open().then(() => window.cosmos.close()));
    }
    await page.keyboard.press("Alt+Shift+KeyX");
    await page.keyboard.press("Alt+Shift+KeyC");
    expect(await panelOpen(page)).toBe(true);
    controls.open();
    await expect.poll(() => page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
    settings.open();
    await expect(full(page)).toBeFocused();
    await expect(notice(page)).toHaveText("The controls for exploring the sky could not be loaded. Try again, or reload the page.");
    await page.keyboard.press("Escape");
    await expect(page.locator("#opener")).toBeFocused();
  });
}

test("controls for exploring that arrive on the second try take the word of the first with them", async ({ page }) => {
  const file = /\/explore\/explore\.js/;
  const [controls, settings] = [await held(page, file, { status: 404 }), await held(page, PANEL)];
  await openSky(page);
  await page.keyboard.press("Alt+Shift+KeyX");
  await page.keyboard.press("Alt+Shift+KeyC");
  controls.open();
  await expect.poll(() => page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
  await page.keyboard.press("Escape");
  settings.open();
  await page.unroute(file);
  await page.evaluate(() => window.cosmos.explore());
  expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(true);
  await page.keyboard.press("Alt+Shift+KeyC");
  await expect(full(page)).toBeFocused();
  await expect(notice(page)).toHaveCount(0);
});

test("controls for exploring of another release that do not fit are told like missing ones, each time", async ({ page }) => {
  await page.route(/\/explore\/explore\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "export class Explorer { constructor() { throw new TypeError('another release'); } }" }));
  await openSky(page);
  for (const round of [1, 2]) {
    await page.keyboard.press("Alt+Shift+KeyX");
    await expect(notice(page), `use ${round}`).toHaveText("The controls for exploring the sky could not be loaded. Try again, or reload the page.");
    expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
    await page.keyboard.press("Escape");
  }
});

test("settings opened while the controls for exploring load scroll with the wheel", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 300 });
  await openSky(page);
  await page.evaluate(() => window.cosmos.open().then(() => window.cosmos.close()));
  await held(page, /\/explore\/explore\.js/);
  await page.keyboard.press("Alt+Shift+KeyX");
  await page.keyboard.press("Alt+Shift+KeyC");
  await full(page).hover();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => full(page).evaluate((node) => node.closest(".panel").scrollTop)).toBeGreaterThan(0);
});

test("with horizon.js missing twice Cosmos tries again in a minute as the panel says, until the hills are there", async ({ page }) => {
  const { failed, arrived } = await missingTwice(page, "upstream/horizon.js");
  await clockedSky(page);
  await flatTiles(page);
  await pin(page, { ...BERLIN, tiles: TILES });
  await page.evaluate(() => (window.cosmos.settings = { skyline: "on" }));
  await page.evaluate(() => window.cosmos.open());
  const said = group(page, "Landscape").getByRole("status");
  for (const times of [1, 2]) {
    await failed(times);
    await expect(said).toHaveText(/hills could not be loaded.+again in a minute/);
    await page.clock.runFor(61_000);
  }
  await expect(said, "the hills are drawn").toBeEmpty();
  arrived();
});
