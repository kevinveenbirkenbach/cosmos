const { test, expect, devices } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { gotoOnion } = require("./personas");
const { appBaseUrl, secureBase, BERLIN, MOMENTS, sky, paintsOf, pin } = require("./_cosmos");

const SECURE_ONLY = "browsers expose motion sensors only to secure contexts; onion vhosts serve plain HTTP";
const SENSORS = ["accelerometer", "gyroscope", "magnetometer"];
const orientationOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.orientation);
const turnPhone = (page) =>
  page.evaluate(() => {
    const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.dispatchEvent(new DeviceOrientationEvent(type, { alpha: 0, beta: 120, gamma: 0, absolute: true }));
  });

test("on a phone whose motion sensors are allowed the sky follows the device orientation", async ({ browser }, testInfo) => {
  test.skip(!secureBase, SECURE_ONLY);
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, permissions: SENSORS });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await expect.poll(() => orientationOf(page)).toBe("on");
  const before = await paintsOf(page);
  await turnPhone(page);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  await page.screenshot({ path: testInfo.outputPath("cosmos-phone-north-up.png") });
  await context.close();
});

test("on a phone that gates motion behind a prompt the sky waits for a tap and asks nothing on load", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    window.__motionAsks = 0;
    const ask = DeviceOrientationEvent.requestPermission;
    DeviceOrientationEvent.requestPermission = (...args) => {
      window.__motionAsks += 1;
      return ask.apply(DeviceOrientationEvent, args);
    };
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (descriptor) =>
      ["accelerometer", "gyroscope", "magnetometer"].includes(descriptor.name)
        ? Promise.reject(new TypeError(`Safari knows no ${descriptor.name} permission`))
        : query(descriptor);
  });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await page.waitForTimeout(resolveTimeout(1000));
  expect(await orientationOf(page)).toBe("off");
  expect(await page.evaluate(() => window.__motionAsks), "no motion prompt on load").toBe(0);
  await context.close();
});

test("on a phone that prefers reduced motion the sky does not follow the orientation even with sensors allowed", async ({ browser }) => {
  test.skip(!secureBase, SECURE_ONLY);
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, reducedMotion: "reduce", permissions: SENSORS });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), "the context emulates reduced motion").toBe(true);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.waitForTimeout(resolveTimeout(1000));
  expect(await orientationOf(page)).toBe("off");
  const before = await paintsOf(page);
  await turnPhone(page);
  await page.waitForTimeout(resolveTimeout(500));
  expect(await paintsOf(page), "a turned phone repaints nothing under reduced motion").toBe(before);
  await context.close();
});

const safariMotion = (context, { sensors }) =>
  context.addInitScript((state) => {
    window.__motionAsks = 0;
    DeviceOrientationEvent.requestPermission = () => {
      window.__motionAsks += 1;
      return Promise.resolve("granted");
    };
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (descriptor) =>
      ["accelerometer", "gyroscope", "magnetometer"].includes(descriptor.name)
        ? state === "unknown"
          ? Promise.reject(new TypeError(`Safari knows no ${descriptor.name} permission`))
          : Promise.resolve({ state })
        : query(descriptor);
  }, sensors);

test("the motion permission is requested only by the tap on the panel's follow button", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true });
  await safariMotion(context, { sensors: "unknown" });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await page.waitForTimeout(resolveTimeout(1000));
  await page.evaluate(() => window.cosmos.open());
  await page.evaluate(() => window.cosmos.close());
  await page.evaluate(() => window.cosmos.open());
  expect(await page.evaluate(() => window.__motionAsks), "loading and opening the panel ask nothing").toBe(0);
  expect(await orientationOf(page)).toBe("off");
  await sky(page).locator('button[aria-label="Follow the phone: the sky turns with it"]').click();
  await expect.poll(() => page.evaluate(() => window.__motionAsks), { message: "the tap asks once" }).toBe(1);
  await expect.poll(() => orientationOf(page)).toBe("on");
  await context.close();
});

test("a phone whose motion sensors the Permissions API reports granted follows without a tap and asks nothing", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true });
  await safariMotion(context, { sensors: "granted" });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect.poll(() => orientationOf(page)).toBe("on");
  expect(await page.evaluate(() => window.__motionAsks), "a granted sensor needs no request").toBe(0);
  await context.close();
});

test("a phone whose motion sensors the Permissions API reports as prompt waits for the tap", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true });
  await safariMotion(context, { sensors: "prompt" });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await page.waitForTimeout(resolveTimeout(1000));
  expect(await orientationOf(page)).toBe("off");
  expect(await page.evaluate(() => window.__motionAsks)).toBe(0);
  await context.close();
});

test("fixed reference poses of the phone map to the view azimuth and altitude", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  const poses = await page.evaluate(async () => {
    const { pose } = await import("/js/cosmos.js");
    const round = ({ azimuth, altitude }) => ({ azimuth: (Math.round(azimuth * 100) / 100) % 360 + 0, altitude: Math.round(altitude * 100) / 100 + 0 });
    return {
      north: round(pose(0, 90, 0, undefined)),
      raised: round(pose(0, 120, 0, undefined)),
      alpha: round(pose(90, 90, 0, undefined)),
      compass: round(pose(0, 90, 0, 90)),
      compassOverAlpha: round(pose(200, 90, 0, 270)),
    };
  });
  expect(poses.north, "upright, facing north").toEqual({ azimuth: 0, altitude: 0 });
  expect(poses.raised, "tilted 30 degrees up").toEqual({ azimuth: 0, altitude: 30 });
  expect(poses.alpha, "turned 90 degrees by alpha").toEqual({ azimuth: 270, altitude: 0 });
  expect(poses.compass, "the compass heading 90 faces east").toEqual({ azimuth: 90, altitude: 0 });
  expect(poses.compassOverAlpha, "the compass heading wins over alpha").toEqual({ azimuth: 270, altitude: 0 });
});

test("with azimuth set the sky keeps that direction while the phone turns", async ({ browser }) => {
  test.skip(!secureBase, SECURE_ONLY);
  const context = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, permissions: SENSORS });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { ...BERLIN, time: MOMENTS.night, azimuth: "180" });
  await expect.poll(() => orientationOf(page)).toBe("on");
  const stars = async (move) => {
    const before = await paintsOf(page);
    await move();
    await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.evaluate(() => document.querySelector("cosmos-sky").stars.map((star) => [star.index, Math.round(star.x), Math.round(star.y)]));
  };
  const faced = await stars(() => pin(page, { azimuth: "180" }));
  expect(faced.length).toBeGreaterThan(20);
  expect(await stars(() => turnPhone(page)), "the turned phone does not move the sky").toEqual(faced);
  const followed = await stars(() => page.evaluate(() => document.querySelector("cosmos-sky").removeAttribute("azimuth")));
  expect(followed, "without azimuth the phone's pose decides").not.toEqual(faced);
  await context.close();
});

test("with the panel closed and no orientation the sky repaints at most twice a minute", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-06-21T19:30:30Z") });
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").settings)).toMatchObject({ open: false, orientation: "off" });
  await page.clock.pauseAt(new Date("2026-06-21T19:31:30Z"));
  const before = await paintsOf(page);
  const minutes = 10;
  await page.clock.runFor(minutes * 60_000);
  const repaints = (await paintsOf(page)) - before;
  expect(repaints, "the clock moving on repaints the sky").toBeGreaterThan(0);
  expect(repaints, "never more than twice a minute").toBeLessThanOrEqual(2 * minutes);
});

test("with azimuth set the sky shows the compass labels of the side it faces", async ({ page }) => {
  await page.addInitScript(() => {
    window.__labels = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      window.__labels.push(String(text));
      return fillText.call(this, text, ...rest);
    };
  });
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  const compass = async (attributes) => {
    const before = await paintsOf(page);
    await page.evaluate(() => (window.__labels.length = 0));
    await pin(page, attributes);
    await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
    return page.evaluate(() => [...new Set(window.__labels.filter((text) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(text)))].sort());
  };
  expect(await compass({ latitude: "52.5" }), "a sky nobody turned shows no compass").toEqual([]);
  const south = await compass({ azimuth: "180" });
  expect(south, "facing south shows the south").toContain("S");
  expect(south, "facing south hides the north").not.toContain("N");
  const north = await compass({ azimuth: "0" });
  expect(north, "facing north shows the north").toContain("N");
  expect(north, "facing north hides the south").not.toContain("S");
});
