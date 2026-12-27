const { test, expect } = require("@playwright/test");
const { gotoOnion } = require("./personas");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, BERLIN, MOMENTS, FULL, sky, paintsOf, pin, settle, repaint, probe, childFrame, refused, recordTexts, freshTexts } = require("./_cosmos");

const TILES = `${appBaseUrl}/slots-fixture`;
const TILE = /\/slots-fixture\//;
const RED = [255, 0, 0];
const GREEN = [0, 128, 0];
const BLUE = [0, 0, 255];
const STARS = [900, 60];
const GROUND = [900, 740];
const LEFT_GROUND = [200, 740];
const STRIP = { x: 0, y: 600, width: 1280, height: 150 };
const SKY_BETWEEN_BARS = { x: 0, y: 120, width: 1280, height: 640 };

const put = async (page, slot, style) => {
  await page.evaluate(
    ([name, css]) => {
      const guest = document.createElement("div");
      guest.id = `guest-${name}`;
      guest.slot = name;
      guest.style.cssText = css;
      document.querySelector("cosmos-sky").append(guest);
    },
    [slot, style],
  );
  await settle(page);
};
const take = async (page, slot) => {
  await page.evaluate((name) => document.getElementById(`guest-${name}`).remove(), slot);
  await settle(page);
};
const decoded = (page, pictures, read) =>
  page.evaluate(
    async ([files, body]) => {
      const pixels = files.map(async (file) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(file), (char) => char.charCodeAt(0))], { type: "image/png" }));
        const paint = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
        paint.drawImage(picture, 0, 0);
        return paint.getImageData(0, 0, picture.width, picture.height).data;
      });
      const [first, second] = await Promise.all(pixels);
      return body === "difference" ? first.reduce((most, value, index) => Math.max(most, Math.abs(value - second[index])), 0) : [...first];
    },
    [pictures.map((picture) => picture.toString("base64")), read],
  );
const shot = async (page, clip) => decoded(page, [await page.screenshot({ clip })], "pixels");
const pixel = async (page, [x, y]) => (await shot(page, { x, y, width: 1, height: 1 })).slice(0, 3);
const shown = (page, slot) => page.evaluate((name) => document.getElementById(`guest-${name}`).checkVisibility(), slot);
const canvases = (page) => page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.querySelectorAll("canvas").length);
const viewOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").view);
const recordViews = (page) =>
  page.evaluate(() => {
    window.__cosmosViews = [];
    document.addEventListener("cosmos:view", (event) => window.__cosmosViews.push(event.detail));
  });
const views = (page) => page.evaluate(() => window.__cosmosViews);
const open = async (page, attributes = {}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoOnion(page, `${appBaseUrl}/`);
  await repaint(page, () => pin(page, { ...BERLIN, time: MOMENTS.noon, ...attributes }));
};

test.describe("layers of the page in the sky", () => {
  test("air lies between the stars and the ground, near in front of the ground, and cosmos names its slots", async ({ page }, testInfo) => {
    await open(page);
    expect(await page.evaluate(() => document.querySelector("cosmos-sky").slots)).toEqual(["air", "ground", "near"]);
    const ground = await pixel(page, GROUND);
    expect(await canvases(page), "one canvas while no page asks for more").toBe(1);
    await put(page, "air", "background: rgb(255 0 0)");
    expect(await pixel(page, STARS), "air covers the sky").toEqual(RED);
    expect(await pixel(page, GROUND), "the ground covers the air").toEqual(ground);
    await put(page, "near", "background: linear-gradient(90deg, rgb(0 0 255) 50%, transparent 50%)");
    expect(await pixel(page, LEFT_GROUND), "near covers the ground").toEqual(BLUE);
    expect(await pixel(page, GROUND)).toEqual(ground);
    await testInfo.attach("slots", { body: await page.screenshot(), contentType: "image/png" });
    await take(page, "air");
    expect(await canvases(page), "the second canvas goes with the air").toBe(1);
    expect(await pixel(page, GROUND)).toEqual(ground);
  });

  test("a see-through layer in the air leaves the picture as it is", async ({ page }) => {
    await open(page, { azimuth: "200", altitude: "10", fov: "120", time: MOMENTS.dusk });
    const before = await page.screenshot({ clip: SKY_BETWEEN_BARS });
    await put(page, "air", "");
    expect(await canvases(page)).toBe(2);
    expect(await decoded(page, [before, await page.screenshot({ clip: SKY_BETWEEN_BARS })], "difference"), "largest difference of a colour").toBeLessThanOrEqual(2);
  });

  test("a ground of the page replaces the own one, stops the tiles and hides their switches until it goes", async ({ page }) => {
    const calls = await refused(page, TILE);
    await open(page, { tiles: TILES });
    const own = await pixel(page, GROUND);
    await put(page, "ground", "background: linear-gradient(transparent 80%, rgb(0 128 0) 80%)");
    await page.evaluate(() => (window.cosmos.settings = { skyline: "on", map: "on" }));
    expect(await pixel(page, GROUND)).toEqual(GREEN);
    await page.waitForTimeout(resolveTimeout(500));
    expect(calls, "no tile under a ground of the page").toEqual([]);
    await page.evaluate(() => window.cosmos.open());
    await expect(sky(page).locator('button[aria-label^="Draw the real hills"]')).toBeHidden();
    await page.evaluate(() => window.cosmos.close());
    await page.evaluate(() => window.cosmos.explore());
    expect(await shown(page, "ground"), "a still picture does not turn with the sky").toBe(false);
    await expect.poll(() => calls.length, { message: "explore paints the own ground with its tiles" }).toBeGreaterThan(0);
    await page.evaluate(() => window.cosmos.leave());
    await settle(page);
    expect(await shown(page, "ground")).toBe(true);
    await page.evaluate(() => (window.cosmos.settings = { horizon: "off" }));
    expect(await shown(page, "ground"), "without a horizon there is no ground at all").toBe(false);
    await page.evaluate(() => window.cosmos.open());
    await expect(sky(page).locator('button[aria-label^="Draw the real hills"]'), "the ground of the page keeps the switches away").toBeHidden();
    await page.evaluate(() => window.cosmos.close());
    await page.evaluate(() => (window.cosmos.settings = { horizon: "on", skyline: "off", map: "off" }));
    await take(page, "ground");
    expect(await pixel(page, GROUND), "the own ground is back").toEqual(own);
  });

  test("a ground of the page calls off the tiles on their way and the map line, also while the sky is not drawn", async ({ page }) => {
    await open(page, { tiles: TILES });
    await page.evaluate(() => {
      window.__cosmosTiles = [];
      window.fetch = (_url, { signal }) => new Promise(() => window.__cosmosTiles.push(signal));
      window.cosmos.settings = { skyline: "on", map: "on" };
    });
    const mapLine = sky(page).locator(".map-line");
    const running = () => page.evaluate(() => window.__cosmosTiles.filter((signal) => !signal.aborted).length);
    await expect.poll(running).toBeGreaterThan(0);
    await expect(mapLine).toHaveCount(1);
    await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
    await put(page, "ground", "background: rgb(0 128 0)");
    await expect.poll(running).toBe(0);
    await expect(mapLine).toHaveCount(0);
  });

  test("in the explore mode air and near stay, and the own ground turns with the sky in place of the still picture", async ({ page }) => {
    await open(page);
    await put(page, "air", "background: rgb(255 0 0)");
    await put(page, "ground", "background: rgb(0 128 0)");
    await put(page, "near", "background: linear-gradient(90deg, rgb(0 0 255) 50%, transparent 50%)");
    expect(await pixel(page, GROUND)).toEqual(GREEN);
    await page.evaluate(() => window.cosmos.explore());
    await settle(page);
    expect([await shown(page, "air"), await shown(page, "ground"), await shown(page, "near")]).toEqual([true, false, true]);
    expect(await pixel(page, LEFT_GROUND)).toEqual(BLUE);
    expect(await pixel(page, STARS)).toEqual(RED);
    const own = await pixel(page, GROUND);
    expect([RED, GREEN], "the own ground covers the air").not.toContainEqual(own);
    await repaint(page, async () => {
      for (let step = 0; step < 10; step += 1) {
        await page.keyboard.press("ArrowUp");
      }
    });
    expect(await pixel(page, GROUND), "looking up, the own ground leaves the window").toEqual(RED);
    await page.evaluate(() => window.cosmos.leave());
    await settle(page);
    expect(await pixel(page, GROUND), "the picture of the page is back").toEqual(GREEN);
  });

  test("no layer shows in the modes colors and off, on a covered sky or in a frame", async ({ page }) => {
    await open(page);
    await put(page, "air", "background: rgb(255 0 0)");
    await put(page, "near", "background: rgb(0 0 255)");
    for (const mode of ["colors", "off"]) {
      await page.evaluate((value) => (window.cosmos.settings = { mode: value }), mode);
      expect([await shown(page, "air"), await shown(page, "near")], mode).toEqual([false, false]);
    }
    await page.evaluate(() => window.cosmos.explore());
    expect([await shown(page, "air"), await shown(page, "near")], "exploring draws the sky in every mode").toEqual([true, true]);
    await page.evaluate(() => window.cosmos.leave());
    expect([await shown(page, "air"), await shown(page, "near")], "back in the mode off").toEqual([false, false]);
    await page.evaluate(() => (window.cosmos.settings = { mode: "full" }));
    expect(await shown(page, "near")).toBe(true);
    await page.evaluate(() => {
      document.body.style.background = "white";
      window.cosmos.refresh();
    });
    expect([await shown(page, "air"), await shown(page, "near")], "covered").toEqual([false, false]);
    const frame = await childFrame(page);
    await put(frame, "near", "background: rgb(0 0 255)");
    expect(await shown(frame, "near"), "in a frame").toBe(false);
  });

  test("a picture is cut to fit unless the page fits it otherwise, transform moves it, and nothing blends out of its slot", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const picture = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="#00f" d="M0 0h100v100H0z"/><path fill="red" d="M0 0h100v10H0z"/></svg>');
      document.head.insertAdjacentHTML("beforeend", "<style>.whole { object-fit: contain; } .aside { transform: translateX(50%); } .mixed { mix-blend-mode: multiply; z-index: 9; }</style>");
      document.querySelector("cosmos-sky").insertAdjacentHTML("beforeend", `<img id="picture" slot="near" alt="" src="data:image/svg+xml,${picture}">`);
      return document.getElementById("picture").decode();
    });
    const styled = async (name) => {
      await page.evaluate((value) => (document.getElementById("picture").className = value), name);
      await settle(page);
      return [await pixel(page, LEFT_GROUND), await pixel(page, GROUND)];
    };
    expect(await styled(""), "it fills the window").toEqual([BLUE, BLUE]);
    expect(await pixel(page, STARS), "its red top is cut, not squeezed in").toEqual(BLUE);
    const [beside, inside] = await styled("whole");
    expect(inside, "whole in the middle").toEqual(BLUE);
    expect(beside, "with the ground beside it").not.toEqual(BLUE);
    expect(await styled("aside"), "half a window to the right").toEqual([beside, BLUE]);
    expect(await styled("mixed"), "blended with nothing behind the slot").toEqual([BLUE, BLUE]);
    await put(page, "ground", "background: rgb(255 0 0); z-index: 99");
    expect(await styled(""), "no z-index leaves its slot").toEqual([BLUE, BLUE]);
  });

  test("a ground hidden by the page leaves none, and one without its slot attribute gives the own ground back", async ({ page }) => {
    await open(page);
    const own = await pixel(page, GROUND);
    await put(page, "ground", "background: rgb(0 128 0)");
    await page.evaluate(() => (document.getElementById("guest-ground").style.display = "none"));
    await settle(page);
    const empty = await pixel(page, GROUND);
    expect([own, GREEN]).not.toContainEqual(empty);
    await page.evaluate(() => {
      document.getElementById("guest-ground").style.display = "";
      document.getElementById("guest-ground").removeAttribute("slot");
    });
    await expect.poll(() => pixel(page, GROUND)).toEqual(own);
  });

  test("a ground of the page also covers the compass letters and star names behind it", async ({ page }) => {
    await recordTexts(page);
    await open(page, { time: MOMENTS.night, labels: "always", azimuth: "180" });
    await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.some(({ name }) => name)), { message: "the star names are loaded", timeout: resolveTimeout(10_000) }).toBe(true);
    const low = (await freshTexts(page)).filter(({ y }) => y > STRIP.y && y < STRIP.y + STRIP.height);
    const letters = low.filter(({ text }) => /^[NESW]{1,2}$/.test(text));
    expect(letters.length, "compass letters stand there").toBeGreaterThan(0);
    expect(low.length - letters.length, "star names stand there").toBeGreaterThan(0);
    await put(page, "ground", "background: rgb(0 128 0)");
    const painted = await shot(page, STRIP);
    expect(painted.filter((value, index) => index % 4 < 3 && value !== GREEN[index % 4]).length).toBe(0);
  });

  test("the second canvas goes with the child in the air, also while the sky is not drawn", async ({ page }) => {
    await open(page);
    for (const mode of ["full", "colors"]) {
      await put(page, "air", "background: rgb(255 0 0)");
      await expect.poll(() => canvases(page), mode).toBe(2);
      await page.evaluate((value) => (window.cosmos.settings = { mode: value }), mode);
      await page.evaluate(() => document.getElementById("guest-air").remove());
      await expect.poll(() => canvases(page), mode).toBe(1);
    }
  });

  test("a layer takes no click, no focus and no place above the close button of the explore mode", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await probe(page, [FULL], '<button id="page" style="position: fixed; inset: 40px auto auto 40px">page</button>', { config: {}, style: "div { position: static; height: auto; min-height: 999px; max-width: 50%; margin: 9px; padding: 9px; }" });
    await expect(sky(page)).toHaveAttribute("data-mode", "full");
    await put(page, "near", "background: rgb(0 0 255); pointer-events: auto; z-index: 99");
    expect(await page.locator("#guest-near").boundingBox(), "a layer fills the window whatever the page styles say").toEqual({ x: 0, y: 0, width: 1280, height: 800 });
    await page.evaluate(() => {
      const inner = document.createElement("button");
      inner.id = "inner";
      inner.style.cssText = "position: fixed; inset: 0; pointer-events: auto";
      document.getElementById("guest-near").append(inner);
      window.__clicks = [];
      document.addEventListener("click", (event) => window.__clicks.push(event.target.id));
    });
    await page.locator("#page").click();
    await page.mouse.click(700, 500);
    expect((await page.evaluate(() => window.__clicks)).filter((id) => id !== "")).toEqual(["page"]);
    await page.evaluate(() => document.activeElement.blur());
    await page.evaluate(() => document.getElementById("inner").focus());
    expect(await page.evaluate(() => document.activeElement.id)).not.toBe("inner");
    await page.evaluate(() => window.cosmos.explore());
    const leave = sky(page).getByRole("button", { name: "Leave the sky (Esc)" });
    const box = await leave.boundingBox();
    expect(await pixel(page, [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)]), "the cross of the button lies over the layer").not.toEqual(BLUE);
    await leave.click();
    expect(await page.evaluate(() => window.cosmos.settings.explore)).toBe(false);
  });

  test("the sky says where it looks, once for every change and never while nothing moves", async ({ page }) => {
    await open(page);
    await recordViews(page);
    expect(await viewOf(page)).toEqual({ azimuth: 180, altitude: 0, fov: 180, horizon: 0.86 });
    const line = () => page.evaluate(() => getComputedStyle(document.querySelector("cosmos-sky")).getPropertyValue("--cosmos-horizon"));
    expect(await line()).toBe("86.00%");
    await page.evaluate(() => {
      window.cosmos.refresh();
      window.cosmos.refresh();
    });
    await settle(page);
    expect(await views(page), "nothing moved").toEqual([]);
    await repaint(page, () => pin(page, { azimuth: "90", altitude: "30", fov: "120" }));
    const steered = await viewOf(page);
    expect(steered).toMatchObject({ azimuth: 90, altitude: 30, fov: 120 });
    expect((await views(page)).at(-1)).toEqual(steered);
    expect(await line()).toBe(`${(steered.horizon * 100).toFixed(2)}%`);
    await page.evaluate(() => window.cosmos.explore());
    await settle(page);
    const [before, painted] = [(await views(page)).length, await paintsOf(page)];
    await page.mouse.move(600, 400);
    await page.mouse.down();
    await page.mouse.move(700, 350, { steps: 10 });
    await page.mouse.up();
    await settle(page);
    const fired = (await views(page)).length - before;
    expect(fired).toBeGreaterThan(0);
    expect(fired, "at most one per painted frame").toBeLessThanOrEqual((await paintsOf(page)) - painted);
    expect((await views(page)).at(-1)).toEqual(await viewOf(page));
  });

  test("the horizon of the view is the painted line within one pixel", async ({ page }) => {
    await open(page, { azimuth: "190", altitude: "2", fov: "100" });
    const { horizon } = await viewOf(page);
    const column = await shot(page, { x: 640, y: 0, width: 1, height: 800 });
    const step = (row) => [0, 1, 2].reduce((sum, part) => sum + Math.abs(column[row * 4 + part] - column[(row - 1) * 4 + part]), 0);
    const rows = Array.from({ length: 650 }, (_, index) => index + 100);
    const painted = rows.reduce((best, row) => (step(row) > step(best) ? row : best), rows[0]);
    expect(Math.abs(painted - horizon * 800)).toBeLessThanOrEqual(1);
  });
});
