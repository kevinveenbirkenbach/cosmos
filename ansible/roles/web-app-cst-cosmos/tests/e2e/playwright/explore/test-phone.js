const { test, expect, devices } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { gotoOnion } = require("../personas");
const { appBaseUrl, secureBase, BERLIN, MOMENTS, VIEWPORTS, sky, group, visibleTexts, paintsOf, pin, openSky, openStarCard, settledSky, clockedSky, repaint, recordTexts, freshTexts } = require("../_cosmos");

const SECURE_ONLY = "browsers expose motion sensors only to secure contexts; onion vhosts serve plain HTTP";
const SENSORS = ["accelerometer", "gyroscope", "magnetometer"];
const orientationOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.orientation);
const motionAsks = (page) => page.evaluate(() => window.__motionAsks);
const turnPhone = (page) =>
  page.evaluate(() => {
    const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    const built = document.createEvent("DeviceOrientationEvent");
    built.initDeviceOrientationEvent?.(type, false, false, 0, 120, 0, true);
    window.dispatchEvent(built.type === type ? built : new DeviceOrientationEvent(type, { alpha: 0, beta: 120, gamma: 0, absolute: true }));
  });
const sensorsAllowed = (browser) => (browser.browserType().name() === "chromium" ? { permissions: SENSORS } : {});
const phoneContext = (browser, options) => browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, ...options });
const sensorPhone = async (browser, options) => {
  const context = await phoneContext(browser, { ...options, ...sensorsAllowed(browser) });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  return { context, page };
};
const followingPhone = async (browser) => {
  const { context, page } = await sensorPhone(browser, {});
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await expect.poll(() => orientationOf(page)).toBe("on");
  return { context, page };
};
const touchPanel = async (browser, viewport, text) => {
  const context = await phoneContext(browser, { viewport });
  const page = await context.newPage();
  await openSky(page);
  await page.evaluate((size) => (document.documentElement.style.fontSize = size), text);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (success, failure) => failure({ code: 1 });
    return window.cosmos.open();
  });
  return { context, page };
};
const sizes = (page, scope) =>
  sky(page).locator(scope).evaluateAll((nodes) =>
    nodes.filter((node) => node.checkVisibility()).map((node) => {
      const { width, height } = node.getBoundingClientRect();
      return { name: node.hasAttribute("aria-label") ? node.getAttribute("aria-label") : node.textContent, side: Math.min(width, height) };
    })
  );
const FOLLOW = 'button[aria-label="Follow the phone: the sky turns with it"]';
const safariPhone = async (browser, sensors, answer) => {
  const context = await phoneContext(browser, {});
  await context.addInitScript(([state, answer]) => {
    window.__motionAsks = 0;
    DeviceOrientationEvent.requestPermission = () => {
      window.__motionAsks += 1;
      return Promise.resolve(answer);
    };
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (descriptor) =>
      ["accelerometer", "gyroscope", "magnetometer"].includes(descriptor.name)
        ? state === "unknown"
          ? Promise.reject(new TypeError(`Safari knows no ${descriptor.name} permission`))
          : Promise.resolve({ state })
        : query(descriptor);
  }, [sensors, answer]);
  return { context, page: await context.newPage() };
};

test("on a phone whose motion sensors are allowed the sky follows the device orientation", async ({ browser }, testInfo) => {
  test.skip(!secureBase, SECURE_ONLY);
  const { context, page } = await followingPhone(browser);
  const before = await paintsOf(page);
  await turnPhone(page);
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").view), "the sky says where the phone points").toMatchObject({ azimuth: 0, altitude: 30, fov: 60 });
  await page.screenshot({ path: testInfo.outputPath("cosmos-phone-north-up.png") });
  await page.evaluate(() => (window.cosmos.settings = { orientation: "off" }));
  await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").style.getPropertyValue("--cosmos-horizon")), { message: "without the phone the sky turns back at once" }).toBe("86.00%");
  await context.close();
});

test("on a phone that prefers reduced motion the sky does not follow the orientation even with sensors allowed", async ({ browser }) => {
  test.skip(!secureBase, SECURE_ONLY);
  const { context, page } = await sensorPhone(browser, { reducedMotion: "reduce" });
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), "the context emulates reduced motion").toBe(true);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.waitForTimeout(resolveTimeout(1000));
  expect(await orientationOf(page)).toBe("off");
  const view = () => page.evaluate(() => document.querySelector("cosmos-sky").view);
  const before = await view();
  await turnPhone(page);
  await page.waitForTimeout(resolveTimeout(500));
  expect(await view(), "a turned phone turns nothing under reduced motion").toEqual(before);
  await context.close();
});

test("a sky that follows the phone stops when the visitor turns on reduced motion", async ({ browser }) => {
  test.skip(!secureBase, SECURE_ONLY);
  const { context, page } = await followingPhone(browser);
  await turnPhone(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await turnPhone(page);
  expect(await orientationOf(page)).toBe("off");
  await context.close();
});

test("on a phone that gates motion behind a prompt only the tap on the panel's follow button asks", async ({ browser }) => {
  const { context, page } = await safariPhone(browser, "unknown", "granted");
  await settledSky(page);
  expect(await motionAsks(page), "a load asks nothing").toBe(0);
  await page.evaluate(() => window.cosmos.open());
  await page.evaluate(() => window.cosmos.close());
  await page.evaluate(() => window.cosmos.open());
  expect(await motionAsks(page), "opening the panel asks nothing").toBe(0);
  expect(await orientationOf(page)).toBe("off");
  await sky(page).locator(FOLLOW).click();
  await expect.poll(() => motionAsks(page), { message: "the tap asks once" }).toBe(1);
  await expect.poll(() => orientationOf(page)).toBe("on");
  await expect(sky(page).locator(FOLLOW), "the button shows what the sky does").toHaveAttribute("aria-pressed", "true");
  await sky(page).locator(FOLLOW).click();
  await expect.poll(() => orientationOf(page)).toBe("off");
  await expect(sky(page).locator(FOLLOW)).toHaveAttribute("aria-pressed", "false");
  await context.close();
});

test("a phone whose motion sensors the Permissions API reports granted follows without a tap and asks nothing", async ({ browser }) => {
  const { context, page } = await safariPhone(browser, "granted", "granted");
  await openSky(page);
  await expect.poll(() => orientationOf(page)).toBe("on");
  expect(await motionAsks(page), "a granted sensor needs no request").toBe(0);
  await context.close();
});

test("a phone whose motion sensors the Permissions API reports as prompt waits for the tap", async ({ browser }) => {
  const { context, page } = await safariPhone(browser, "prompt", "granted");
  await settledSky(page);
  expect(await orientationOf(page)).toBe("off");
  expect(await motionAsks(page)).toBe(0);
  await context.close();
});

test("a phone that refuses its motion sensors says so in an announced element", async ({ browser }) => {
  const { context, page } = await safariPhone(browser, "unknown", "denied");
  await openSky(page);
  await page.evaluate(() => window.cosmos.open());
  const said = group(page, "Place and view").getByRole("status");
  await expect(said).toBeEmpty();
  await sky(page).locator(FOLLOW).click();
  await expect(said).toHaveText(/\S/);
  expect(await orientationOf(page)).toBe("off");
  await context.close();
});

test("the panel offers to follow the phone only where that has an effect: in the full mode and without reduced motion", async ({ browser }) => {
  const { context, page } = await touchPanel(browser, VIEWPORTS.phone, "100%");
  const follow = sky(page).locator(FOLLOW);
  await expect(follow).toBeVisible();
  await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
  await expect(follow).toBeHidden();
  await page.evaluate(() => (window.cosmos.settings = { mode: "full" }));
  await expect(follow).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.cosmos.refresh());
  await expect(follow).toBeHidden();
  await context.close();
});

test("on a phone the opened panel shows Mode and Place and view whole, under their visible names, without scrolling", async ({ browser }) => {
  const { context, page } = await touchPanel(browser, VIEWPORTS.phone, "100%");
  for (const name of ["Mode", "Place and view"]) {
    await expect(group(page, name).getByText(name, { exact: true })).toBeInViewport({ ratio: 1 });
    for (const button of await group(page, name).locator("button:visible").all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
  expect(await sky(page).locator(".panel").evaluate((panel) => panel.scrollTop)).toBe(0);
  await context.close();
});

test("on a phone with rounded corners the map line stands inside the safe area", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only the DevTools protocol of Chromium gives a page a safe area");
  await page.setViewportSize(VIEWPORTS.phone);
  await openSky(page);
  await page.route(/\/phone-fixture\//, (route) => route.fulfill({ status: 404 }));
  await (await page.context().newCDPSession(page)).send("Emulation.setSafeAreaInsetsOverride", { insets: { right: 12, bottom: 34 } });
  await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: `${appBaseUrl}/phone-fixture` });
  await page.evaluate(() => (window.cosmos.settings = { map: "on" }));
  const { x, y, width, height } = await sky(page).locator(".map-line").boundingBox();
  expect(VIEWPORTS.phone.width - x - width).toBeCloseTo(12);
  expect(VIEWPORTS.phone.height - y - height).toBeCloseTo(34);
});

test("on a touch screen every button is at least 44 by 44, and every other control on its own line at least 24 high", async ({ browser }) => {
  const { context, page } = await touchPanel(browser, VIEWPORTS.phone, "100%");
  await sky(page).locator("details.credits summary").click();
  await expect(sky(page).locator("details.credits a").first()).toBeVisible();
  const buttons = await sizes(page, "button");
  const others = await sizes(page, "summary, .credits p > a:only-child");
  await openStarCard(page);
  buttons.push(...(await sizes(page, "button.leave, .card button")));
  others.push(...(await sizes(page, ".card a")));
  expect(buttons.length).toBeGreaterThan(15);
  expect(buttons.filter(({ side }) => side < 44)).toEqual([]);
  expect(others.length).toBe(3);
  expect(others.filter(({ side }) => side < 24)).toEqual([]);
  await context.close();
});

for (const root of ["100%", "62.5%"]) {
  test(`with a mouse and a root font of ${root} every control is at least 24 by 24, but for the links inside a credit sentence and the map line`, async ({ page }) => {
    const small = async (scope) => (await sizes(page, scope)).filter(({ side }) => side < 24).map(({ name }) => name);
    await page.setViewportSize(VIEWPORTS.desktop);
    await openSky(page);
    await page.route(/\/phone-fixture\//, (route) => route.fulfill({ status: 404 }));
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), root);
    await pin(page, { ...BERLIN, time: MOMENTS.night, tiles: `${appBaseUrl}/phone-fixture` });
    await page.evaluate(() => (window.cosmos.settings = { map: "on", skyline: "on" }));
    await page.evaluate(() => window.cosmos.open());
    await sky(page).locator("details.credits summary").click();
    await expect(sky(page).locator("details.credits a").first()).toBeVisible();
    expect((await sizes(page, ".panel button, .panel summary, .panel a:only-child")).length).toBeGreaterThan(20);
    expect(await small(":is(button, summary, a, input, select, [tabindex]):not(.credits li a, .map-line)")).toEqual([]);
    await page.evaluate(() => window.cosmos.close());
    await openStarCard(page);
    expect((await sizes(page, "button.leave, .card button, .card a")).length).toBe(3);
    expect(await small(":is(button, a):not(.credits li a, .map-line)")).toEqual([]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => window.cosmos.credits());
    await expect(sky(page).locator("dialog.roll button").first()).toBeVisible();
    await expect(sky(page).locator("dialog.roll .author a")).toBeVisible();
    expect(await small("dialog.roll :is(button, a)")).toEqual([]);
  });
}

const fits = async (page) => {
  const panel = await sky(page).locator(".panel").evaluate((node) => {
    node.scrollTop = 0;
    const { left, right } = node.getBoundingClientRect();
    const buttons = [...node.querySelectorAll("button")].filter((button) => button.checkVisibility()).map((button) => button.getBoundingClientRect());
    return { content: node.scrollWidth, shown: node.clientWidth, left, right, screen: document.documentElement.clientWidth, outside: buttons.filter((box) => box.left < left || box.right > right).length };
  });
  expect(panel.content, "nothing to scroll sideways").toBeLessThanOrEqual(panel.shown);
  expect(panel.outside, "no button is cut off").toBe(0);
  expect(panel.left).toBeGreaterThanOrEqual(0);
  expect(panel.right).toBeLessThanOrEqual(panel.screen);
  const texts = await visibleTexts(page, ".panel");
  const clash = (a, b) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;
  expect(texts.flatMap((a, index) => texts.slice(index + 1).filter((b) => clash(a, b)).map((b) => `${a.text} / ${b.text}`))).toEqual([]);
  return texts.length;
};

for (const [width, height, text] of [[320, 568, "100%"], [320, 568, "200%"], [390, 844, "200%"]]) {
  test(`at ${width} by ${height} with ${text} text the panel scrolls only downwards and no two of its texts overlap, with a message too`, async ({ browser }) => {
    const { context, page } = await touchPanel(browser, { width, height }, text);
    const before = await fits(page);
    await sky(page).locator('button[aria-label="Use the precise location of this device"]').click();
    await expect(group(page, "Place and view").getByRole("status")).toHaveText(/\S/);
    expect(await fits(page), "the message is one more text").toBe(before + 1);
    await context.close();
  });
}

test("the words of the start page grow with the text size of the visitor, and the page does not scroll sideways", async ({ browser }) => {
  const words = (page) => page.locator("main p").evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  const { context, page } = await touchPanel(browser, { width: 320, height: 568 }, "100%");
  const plain = await words(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(await words(page)).toBeCloseTo(plain * 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await context.close();
});

test("on a page that shrinks its root font the words of the panel keep their size", async ({ browser }) => {
  const wordSizes = async (text) => {
    const { context, page } = await touchPanel(browser, VIEWPORTS.phone, text);
    const found = await sky(page).locator(".panel *:visible").evaluateAll((nodes) =>
      nodes.filter((node) => [...node.childNodes].some(({ nodeType, data }) => nodeType === Node.TEXT_NODE && data.trim())).map((node) => parseFloat(getComputedStyle(node).fontSize))
    );
    await context.close();
    expect(found.length).toBeGreaterThan(0);
    return Math.min(...found);
  };
  expect(await wordSizes("62.5%")).toBeGreaterThanOrEqual(await wordSizes("100%"));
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
  const { context, page } = await sensorPhone(browser, {});
  await pin(page, { ...BERLIN, time: MOMENTS.night, azimuth: "180" });
  await expect.poll(() => orientationOf(page)).toBe("on");
  const stars = async (move) => {
    await repaint(page, move);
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
  await clockedSky(page);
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

test("with azimuth set the sky shows the compass labels of the side it faces, as wide apart as fov says", async ({ page }) => {
  await recordTexts(page);
  await openSky(page);
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  const compass = async (attributes) => {
    await pin(page, attributes);
    const labels = (await freshTexts(page)).filter(({ text }) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(text));
    return Object.fromEntries(labels.map(({ text, x }) => [text, x]));
  };
  expect(await compass({}), "a sky nobody turned shows no compass").toEqual({});
  const south = await compass({ azimuth: "180" });
  expect(south, "facing south shows the south").toHaveProperty("S");
  expect(south, "facing south hides the north").not.toHaveProperty("N");
  const north = await compass({ azimuth: "0" });
  expect(north, "facing north shows the north").toHaveProperty("N");
  expect(north, "facing north hides the south").not.toHaveProperty("S");
  const { SE, SW } = await compass({ azimuth: "180", fov: "120" });
  expect((SW - SE) / page.viewportSize().width, "the 90 degrees between them take three quarters of a 120 degree view").toBeCloseTo(0.75, 2);
});

test("azimuth and altitude aim the sky at a star, and half the fov doubles every distance from it", async ({ page }) => {
  await openSky(page);
  const moment = { ...BERLIN, time: MOMENTS.night };
  const [low, high] = await page.evaluate(async ({ latitude, longitude, time }) => {
    const { DATA, star } = await import("/js/cosmos.js");
    const bright = DATA.stars
      .map((entry, index) => ({ index, ...star(entry, Date.parse(time), Number(latitude), Number(longitude)) }))
      .filter(({ alt, mag }) => alt > 10 && mag < 1.5)
      .sort((first, second) => first.alt - second.alt);
    return [bright.at(0), bright.at(-1)];
  }, moment);
  expect(high.alt - low.alt, "the two stars stand far apart in height").toBeGreaterThan(20);
  const aim = async ({ az, alt }, fov) => {
    await repaint(page, () => pin(page, { ...moment, azimuth: String(az), altitude: String(alt), fov: String(fov) }));
    return page.evaluate(async (steer) => {
      const { lens, skyView } = await import("/js/cosmos.js");
      const { cx, cy } = lens(skyView(steer, 0, null), innerWidth, innerHeight);
      return Object.fromEntries(document.querySelector("cosmos-sky").stars.map(({ index, x, y }) => [index, { x: x - cx, y: y - cy }]));
    }, { azimuth: az, altitude: alt, fov });
  };
  for (const target of [low, high]) {
    const { x, y } = (await aim(target, 60))[target.index];
    expect(x, `the star ${target.alt} degrees high, across`).toBeCloseTo(0, 1);
    expect(y, `the star ${target.alt} degrees high, up and down`).toBeCloseTo(0, 1);
  }
  const wide = await aim(low, 120);
  const near = Object.entries(await aim(low, 60));
  expect(near.length).toBeGreaterThan(10);
  for (const [index, { x, y }] of near) {
    expect(x, `star ${index} across`).toBeCloseTo(2 * wide[index].x, 1);
    expect(y, `star ${index} up and down`).toBeCloseTo(2 * wide[index].y, 1);
  }
});
