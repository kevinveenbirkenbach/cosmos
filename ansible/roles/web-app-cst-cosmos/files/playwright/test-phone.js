const { test, expect, devices } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { gotoOnion } = require("./personas");
const { appBaseUrl, BERLIN, MOMENTS, sky, paintsOf, pin } = require("./_cosmos");

const SECURE_ONLY = "browsers expose motion sensors only to secure contexts; onion vhosts serve plain HTTP";
const SENSORS = ["accelerometer", "gyroscope", "magnetometer"];
const orientationOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.orientation);
const turnPhone = (page) =>
  page.evaluate(() => {
    const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.dispatchEvent(new DeviceOrientationEvent(type, { alpha: 0, beta: 120, gamma: 0, absolute: true }));
  });

test("on a phone whose motion sensors are allowed the sky follows the device orientation", async ({ browser }, testInfo) => {
  test.skip(!appBaseUrl.startsWith("https://"), SECURE_ONLY);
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
  test.skip(!appBaseUrl.startsWith("https://"), SECURE_ONLY);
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
