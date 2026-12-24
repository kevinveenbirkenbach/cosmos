const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");

const {
  expectHstsWhenTls,
  ownResponseHeaders,
  gotoOnion,
  requireDotenvValue,
  runAdminFlow,
  runBiberFlow,
  runGuestFlow,
} = require("./personas");
test.use({ ignoreHTTPSErrors: true });

const { appBaseUrl, secureBase, BERLIN, MOMENTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, settledSky, clockedSky, repaint, servePage, recordCspViolations, cspViolations, childFrame } = require("./_cosmos");

const canonicalDomain = requireDotenvValue(process.env.CANONICAL_DOMAIN, "CANONICAL_DOMAIN");
const libraryPath = requireDotenvValue(process.env.COSMOS_LIBRARY_PATH, "COSMOS_LIBRARY_PATH");

const watchProblems = (page) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(`console: ${message.text()}`);
    }
  });
  return problems;
};
const COSMOS_PROPS = ["--cosmos-scheme", "--cosmos-sky-bottom", "--cosmos-sky-top", "--cosmos-stage", "--cosmos-sun-altitude", "--cosmos-text"];

test.beforeEach(async ({ page }) => {
  expect(appBaseUrl, "APP_BASE_URL must be set").toBeTruthy();
  expect(canonicalDomain, "CANONICAL_DOMAIN must be set").toBeTruthy();
  await page.context().clearCookies();
});

test("Cosmos front page is served under canonical domain with TLS", async ({ page }) => {
  const response = await gotoOnion(page, `${appBaseUrl}/`);
  expect(response, "Expected Cosmos response").toBeTruthy();
  expect(response.status(), "Expected Cosmos front page status < 400").toBeLessThan(400);
  expect(response.url().includes(canonicalDomain), `Expected canonical domain "${canonicalDomain}" to back the Cosmos URL`).toBe(true);
  expectHstsWhenTls(await ownResponseHeaders(response), appBaseUrl, "Cosmos");
});

test("the library is served same-origin under the CDN path as JavaScript", async ({ request }) => {
  const response = await request.get(`${appBaseUrl}${libraryPath}`, { timeout: resolveTimeout(30_000) });
  expect(response.status(), "Expected the cosmos library to answer 200").toBe(200);
  expect(response.headers()["content-type"] || "", "Expected a JavaScript MIME type").toMatch(/javascript/);
});

test("other sites load the public library from /js/cosmos.js as a module", async ({ page, request }) => {
  const url = `${appBaseUrl}/js/cosmos.js`;
  const response = await request.get(url, { headers: { Origin: "https://example.org" }, timeout: resolveTimeout(30_000) });
  expect(response.status(), "Expected the public library to answer 200").toBe(200);
  expect(response.headers()["access-control-allow-origin"], "Expected the library to allow every origin").toBe("*");
  const requested = [];
  page.on("request", (entry) => requested.push(entry.url()));
  await page.setContent(`<script type="module" src="${url}"></script>`);
  await expect.poll(() => page.evaluate(() => Boolean(customElements.get("cosmos-sky"))), { timeout: resolveTimeout(30_000) }).toBe(true);
  expect(await page.evaluate(() => Boolean(customElements.get("cosmos-globe"))), "loading the library alone defines the globe too").toBe(true);
  expect(requested.filter((entry) => !entry.startsWith(`${appBaseUrl}/js/`) && !entry.startsWith("about:") && !entry.startsWith("data:")), "the library loads only its own modules").toEqual([]);
  expect(requested.some((entry) => entry.startsWith(`${appBaseUrl}/js/sky.js`)), "the sky module loads beside the entry").toBe(true);
});

test("the sky sets only cosmos properties and attributes on the root, without errors or CSP violations", async ({ page }) => {
  const problems = watchProblems(page);
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  const root = await page.evaluate(() => ({
    style: document.documentElement.getAttribute("style"),
    icons: document.querySelector("cosmos-sky").shadowRoot.querySelectorAll("svg").length,
    props: document.adoptedStyleSheets
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule) => rule.selectorText === ":root")
      .flatMap((rule) => Array.from(rule.style))
      .sort(),
    marks: document.documentElement.getAttributeNames().filter((name) => name.startsWith("data-")).sort(),
    violations: window.__cspViolations,
    paints: document.querySelector("cosmos-sky").paints,
  }));
  expect(root.style, "cosmos leaves no style attribute on html").toBeNull();
  expect(root.icons, "the settings panel is built on first open only").toBe(0);
  expect(root.props).toEqual(["--cosmos-scheme", "--cosmos-sky-bottom", "--cosmos-sky-top", "--cosmos-stage", "--cosmos-sun-altitude", "--cosmos-text"]);
  expect(root.marks).toEqual(["data-cosmos-legible", "data-cosmos-mode", "data-cosmos-scheme", "data-cosmos-stage"]);
  expect(root.violations).toEqual([]);
  expect(root.paints).toBeGreaterThan(0);
  await page.waitForTimeout(resolveTimeout(3000));
  const later = await page.evaluate(() => document.querySelector("cosmos-sky").paints);
  expect(later - root.paints, "no repaint loop while nothing moves; one minute tick may fall into the wait").toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
});

test("a background on body keeps the stars hidden until the page clears it", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await expect(sky(page)).not.toHaveAttribute("data-covered", "");
  await page.evaluate(() => {
    document.body.style.background = "rgb(20, 30, 40)";
    window.cosmos.refresh();
  });
  await expect(sky(page)).toHaveAttribute("data-covered", "");
  const covered = await page.evaluate(() => {
    const element = document.querySelector("cosmos-sky");
    return { paints: element.paints, canvas: getComputedStyle(element.shadowRoot.querySelector("canvas")).display };
  });
  expect(covered.canvas, "a covered sky shows no canvas").toBe("none");
  await page.evaluate(() => {
    document.body.style.background = "";
    window.cosmos.refresh();
  });
  await expect(sky(page)).not.toHaveAttribute("data-covered", "");
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").paints), "a cleared page gets the stars back").toBeGreaterThan(covered.paints);
});

test("Alt+Shift+C toggles the panel, Esc closes it, and text fields keep the keys", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.keyboard.press("Alt+Shift+KeyC");
  expect(await panelOpen(page)).toBe(true);
  await page.keyboard.press("Escape");
  expect(await panelOpen(page)).toBe(false);
  await page.evaluate(() => {
    const field = document.createElement("input");
    field.id = "probe-field";
    document.body.append(field);
  });
  await page.locator("#probe-field").focus();
  await page.keyboard.press("Alt+Shift+KeyC");
  expect(await panelOpen(page)).toBe(false);
});

test("the panel lies above everything of the page, and a click beside it closes it", async ({ page }) => {
  await settledSky(page);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<div style="position: fixed; inset: 0; z-index: 2147483647"></div>');
    window.cosmos.open();
  });
  const { x, y, width, height } = await sky(page).locator(".panel").boundingBox();
  const inside = ([left, top]) => document.elementFromPoint(left, top)?.shadowRoot?.elementFromPoint(left, top)?.closest(".panel") instanceof HTMLElement;
  expect(await page.evaluate(inside, [x + width / 2, y + height / 2])).toBe(true);
  await page.mouse.click(x > 40 ? x - 20 : x + width + 20, y + height / 2);
  await expect.poll(() => panelOpen(page)).toBe(false);
});

test("hotkey=ctrl+alt+k replaces Alt+Shift+C", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await pin(page, { hotkey: "ctrl+alt+k" });
  await page.keyboard.press("Alt+Shift+KeyC");
  expect(await panelOpen(page), "the default hotkey no longer toggles the panel").toBe(false);
  await page.keyboard.press("Control+Alt+KeyK");
  expect(await panelOpen(page), "the configured hotkey opens the panel").toBe(true);
  await page.keyboard.press("Escape");
  expect(await panelOpen(page), "Esc still closes it").toBe(false);
});

for (const [kind, markup] of [
  ["a textarea", "<textarea id=\"probe-field\"></textarea>"],
  ["a select", "<select id=\"probe-field\"><option>one</option></select>"],
  ["a contenteditable", "<div id=\"probe-field\" contenteditable=\"true\" tabindex=\"0\">edit</div>"],
]) {
  test(`the hotkey does nothing while the focus is in ${kind}`, async ({ page }) => {
    await gotoOnion(page, `${appBaseUrl}/`);
    await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), markup);
    await page.locator("#probe-field").focus();
    await page.keyboard.press("Alt+Shift+KeyC");
    expect(await panelOpen(page)).toBe(false);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Alt+Shift+KeyC");
    expect(await panelOpen(page), "outside the field the same key opens the panel").toBe(true);
  });
}

test("menu hooks open the panel and fire the cosmos events", async ({ page }) => {
  await page.addInitScript(() => {
    window.__cosmosEvents = [];
    for (const name of ["cosmos:open", "cosmos:close", "cosmos:change"]) {
      document.addEventListener(name, () => window.__cosmosEvents.push(name));
    }
  });
  await gotoOnion(page, `${appBaseUrl}/#cosmos`);
  expect(await panelOpen(page), "#cosmos opens the panel").toBe(true);
  await page.evaluate(() => window.cosmos.close());
  await page.locator("[data-cosmos-open]").click();
  expect(await panelOpen(page), "data-cosmos-open opens the panel").toBe(true);
  await page.evaluate(() => window.cosmos.toggle());
  await page.locator("main cosmos-globe").click();
  expect(await panelOpen(page), "the globe opens the panel").toBe(true);
  await page.evaluate(() => (window.cosmos.settings = { mode: "colors" }));
  await expect(sky(page)).toHaveAttribute("data-mode", "colors");
  const events = await page.evaluate(() => window.__cosmosEvents);
  expect(events).toEqual(expect.arrayContaining(["cosmos:open", "cosmos:close", "cosmos:change"]));
  const cookie = (await page.context().cookies()).find((entry) => entry.name === "cosmos");
  expect(cookie && cookie.value).toBe("mode=colors");
  expect(cookie.value).not.toMatch(/latitude|longitude|\d+\.\d+/);
});

test("switching the cosmos off sticks across reloads", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.evaluate(() => (window.cosmos.settings = { mode: "off" }));
  await page.reload();
  await expect(sky(page)).toHaveAttribute("data-mode", "off");
  const declared = await page.evaluate(() =>
    document.adoptedStyleSheets.some((sheet) => Array.from(sheet.cssRules).some((rule) => rule.cssText.includes("--cosmos-")))
  );
  expect(declared, "an off cosmos declares no --cosmos-* property").toBe(false);
});

test("the place comes from the timezone without any geolocation call", async ({ page }) => {
  await page.addInitScript(() => {
    window.__geolocationCalls = 0;
    const real = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    navigator.geolocation.getCurrentPosition = (...args) => {
      window.__geolocationCalls += 1;
      return real(...args);
    };
  });
  await gotoOnion(page, `${appBaseUrl}/`);
  await page.waitForTimeout(resolveTimeout(1000));
  expect(await page.evaluate(() => window.__geolocationCalls)).toBe(0);
  expect(await page.evaluate(() => document.querySelector("cosmos-sky").settings.place)).toMatch(/timezone|default|none/);
});

test("a granted location is used silently and stays in the browser", async ({ browser }) => {
  test.skip(!secureBase, "browsers grant geolocation only to secure contexts; onion vhosts serve plain HTTP");
  const context = await browser.newContext({ ignoreHTTPSErrors: true, permissions: ["geolocation"], geolocation: { latitude: 48.137, longitude: 11.576 } });
  const page = await context.newPage();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").settings.place)).toBe("gps");
  expect(await page.evaluate(() => localStorage.getItem("cosmos-place"))).toBe(JSON.stringify({ latitude: 48.14, longitude: 11.58 }));
  expect((await context.cookies()).map((entry) => entry.value).join(" ")).not.toMatch(/48\.1|11\.5/);
  await context.close();
});

for (const [state, calls] of [["prompt", 0], ["granted", 1]]) {
  test(`under the geolocation permission state ${state} a page load calls navigator.geolocation ${calls} times`, async ({ page }) => {
    await page.addInitScript((permission) => {
      window.__geolocationCalls = 0;
      Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: () => Promise.resolve({ state: permission }) } });
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (success) => {
            window.__geolocationCalls += 1;
            success({ coords: { latitude: 48.137, longitude: 11.576 } });
          },
        },
      });
    }, state);
    await settledSky(page);
    expect(await page.evaluate(() => window.__geolocationCalls)).toBe(calls);
    const place = await page.evaluate(() => document.querySelector("cosmos-sky").settings.place);
    if (state === "granted") {
      expect(place).toBe("gps");
    } else {
      expect(place).not.toBe("gps");
    }
  });
}

test("inside a frame the sky runs colors only and draws no canvas", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  const frame = await childFrame(page);
  const mode = await frame.evaluate(() => {
    const inner = document.querySelector("cosmos-sky");
    return { mode: inner.dataset.mode, canvas: Boolean(inner.shadowRoot.querySelector("canvas")), paints: inner.paints };
  });
  expect(mode).toEqual({ mode: "colors", canvas: false, paints: 0 });
});

test("screenshots at noon, dusk and night with the panel closed and open", async ({ page }, testInfo) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  for (const [moment, time] of Object.entries(MOMENTS)) {
    await pin(page, { ...BERLIN, time });
    await page.evaluate(() => window.cosmos.close());
    await page.screenshot({ path: testInfo.outputPath(`cosmos-${moment}.png`) });
    await page.evaluate(() => window.cosmos.open());
    await page.screenshot({ path: testInfo.outputPath(`cosmos-${moment}-panel.png`) });
  }
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--cosmos-stage").trim())).toBe("night");
});

require("./test-phone");

test("the panel's location button asks for the position exactly once while a plain load never asks", async ({ page }) => {
  await page.addInitScript(() => {
    window.__geolocationCalls = 0;
    navigator.geolocation.getCurrentPosition = () => {
      window.__geolocationCalls += 1;
    };
  });
  await settledSky(page);
  expect(await page.evaluate(() => window.__geolocationCalls), "a plain load asks nothing").toBe(0);
  await page.evaluate(() => window.cosmos.open());
  await sky(page).locator('button[aria-label="Use the precise location of this device"]').click();
  await expect.poll(() => page.evaluate(() => window.__geolocationCalls)).toBe(1);
  await page.waitForTimeout(resolveTimeout(500));
  expect(await page.evaluate(() => window.__geolocationCalls), "one tap asks once").toBe(1);
});

test("a data-cosmos-open opener gets a panel of labelled icon buttons in Tab order and the focus back on close", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await page.locator("[data-cosmos-open]").click();
  expect(await panelOpen(page)).toBe(true);
  const buttons = await page.evaluate(() =>
    Array.from(document.querySelector("cosmos-sky").shadowRoot.querySelectorAll(".panel button")).map((button) => ({
      title: button.getAttribute("title") || "",
      label: button.getAttribute("aria-label") || "",
      icon: Boolean(button.querySelector("svg")) && button.textContent.trim() === "",
      hidden: !button.checkVisibility(),
      top: Math.round(button.getBoundingClientRect().top),
      left: button.getBoundingClientRect().left,
    }))
  );
  expect(buttons.length, "the panel holds buttons").toBeGreaterThan(0);
  for (const button of buttons) {
    expect(button.title, "every button has a title").not.toBe("");
    expect(button.label, "every button has an aria-label").not.toBe("");
    expect(button.icon, `"${button.label}" is an icon button`).toBe(true);
  }
  const reachable = buttons.filter((button) => !button.hidden).sort((a, b) => a.top - b.top || a.left - b.left).map((button) => button.label);
  const focused = () => page.evaluate(() => document.querySelector("cosmos-sky").shadowRoot.activeElement?.getAttribute("aria-label") ?? null);
  await expect.poll(focused, { message: "opening focuses the current mode" }).toBe("Show the full sky");
  await page.keyboard.press("Shift+Tab");
  const visited = [await focused()];
  for (let step = 1; step < reachable.length; step += 1) {
    await page.keyboard.press("Tab");
    visited.push(await focused());
  }
  expect(visited, "Tab walks every visible button from top to bottom and from left to right").toEqual(reachable);
  await page.keyboard.press("Escape");
  expect(await panelOpen(page)).toBe(false);
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.hasAttribute("data-cosmos-open"))), { message: "closing returns the focus to the opener" }).toBe(true);
});

test("the sky registers its colors and repaints with a new sun altitude once a minute", async ({ page }) => {
  await clockedSky(page);
  await page.clock.pauseAt(new Date("2026-06-21T19:45:30Z"));
  await pin(page, BERLIN);
  const altitude = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--cosmos-sun-altitude").trim());
  const before = { paints: await paintsOf(page), altitude: await altitude() };
  await page.clock.runFor(60_000);
  expect(await paintsOf(page), "a minute adds a paint").toBeGreaterThan(before.paints);
  expect(await altitude(), "a minute moves the sun").not.toBe(before.altitude);
  const registered = await page.evaluate(() =>
    ["--cosmos-sky-top", "--cosmos-sky-bottom", "--cosmos-text"].map((name) => {
      try {
        CSS.registerProperty({ name, syntax: "<color>", inherits: true, initialValue: "black" });
        return `${name} was free`;
      } catch (error) {
        return error.name;
      }
    })
  );
  expect(registered, "the colors are already registered").toEqual(["InvalidModificationError", "InvalidModificationError", "InvalidModificationError"]);
});

test("the sky paints at device pixel ratio 1 and never while the document is hidden", async ({ browser }) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.clock.install();
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  const canvas = await page.evaluate(() => {
    const node = document.querySelector("cosmos-sky").shadowRoot.querySelector("canvas");
    return { ratio: devicePixelRatio, width: node.width, height: node.height, innerWidth, innerHeight };
  });
  expect(canvas.ratio, "the context emulates a dense screen").toBe(2);
  expect(canvas.width).toBe(canvas.innerWidth);
  expect(canvas.height).toBe(canvas.innerHeight);
  const hidden = await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    return document.querySelector("cosmos-sky").paints;
  });
  await page.clock.runFor(180_000);
  expect(await paintsOf(page), "a hidden document gets no paint").toBe(hidden);
  await context.close();
});

test("setting azimuth, altitude or fov repaints the sky without replacing its stylesheets", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, { ...BERLIN, time: MOMENTS.night });
  await page.evaluate(() => {
    const { shadowRoot } = document.querySelector("cosmos-sky");
    window.__sheets = { document: [...document.adoptedStyleSheets], shadow: [...shadowRoot.adoptedStyleSheets] };
  });
  for (const change of [{ azimuth: "90" }, { altitude: "30" }, { fov: "60" }]) {
    await repaint(page, () => pin(page, change));
  }
  const kept = await page.evaluate(() => {
    const same = (was, now) => was.length === now.length && was.every((entry, index) => entry === now[index]);
    return {
      document: same(window.__sheets.document, document.adoptedStyleSheets),
      shadow: same(window.__sheets.shadow, document.querySelector("cosmos-sky").shadowRoot.adoptedStyleSheets),
    };
  });
  expect(kept).toEqual({ document: true, shadow: true });
});


test("a data-cosmos script tag mounts exactly one sky and mounts it again after the page replaces its body", async ({ page }) => {
  await servePage(
    page,
    "/cosmos-probe/mount.html",
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos mount probe</title><script type="module" src="${appBaseUrl}/js/cosmos.js" data-cosmos='{}'></script></head><body><main>probe</main></body></html>`
  );
  const skies = () => page.evaluate(() => document.querySelectorAll("cosmos-sky").length);
  await expect.poll(skies, { timeout: resolveTimeout(30_000) }).toBe(1);
  await page.evaluate(() => {
    const body = document.createElement("body");
    body.append(document.createElement("main"));
    document.body = body;
  });
  await expect.poll(() => page.evaluate(() => Boolean(document.body.querySelector(":scope > cosmos-sky")))).toBe(true);
  await page.waitForTimeout(resolveTimeout(500));
  expect(await skies(), "the new body holds exactly one sky").toBe(1);
});

test("a simulated day changes only data-cosmos attributes and --cosmos properties on the root", async ({ page }) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, BERLIN);
  const day = await page.evaluate(() => {
    const root = document.documentElement;
    const element = document.querySelector("cosmos-sky");
    const before = root.getAttributeNames();
    const watch = new MutationObserver(() => null);
    watch.observe(root, { attributes: true });
    const props = new Set();
    const start = Date.parse("2026-06-21T00:00:00Z");
    for (let step = 0; step <= 96; step += 1) {
      element.setAttribute("time", new Date(start + step * 900000).toISOString());
      document.adoptedStyleSheets
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .filter((rule) => rule.selectorText === ":root")
        .flatMap((rule) => Array.from(rule.style))
        .forEach((name) => props.add(name));
    }
    const changed = [...new Set(watch.takeRecords().map((record) => record.attributeName))].sort();
    watch.disconnect();
    return {
      changed,
      added: root.getAttributeNames().filter((name) => !before.includes(name)),
      style: root.getAttribute("style"),
      inline: root.style.length,
      props: [...props].sort(),
    };
  });
  expect(day.changed, "the day moved the stage mark").toContain("data-cosmos-stage");
  expect(day.changed.filter((name) => !name.startsWith("data-cosmos-")), "only data-cosmos-* attributes change").toEqual([]);
  expect(day.added.filter((name) => !name.startsWith("data-cosmos-")), "only data-cosmos-* attributes appear").toEqual([]);
  expect(day.style, "cosmos leaves no style attribute on html").toBeNull();
  expect(day.inline).toBe(0);
  expect(day.props).toEqual(COSMOS_PROPS);
});

test("a page under a self-only CSP draws the sky without any violation", async ({ page }) => {
  await recordCspViolations(page);
  await servePage(
    page,
    "/cosmos-probe/csp.html",
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos CSP probe</title><script type="module" src="${appBaseUrl}/js/cosmos.js"></script></head><body><cosmos-sky></cosmos-sky></body></html>`,
    SELF_ONLY_CSP
  );
  await expect(sky(page)).toHaveAttribute("data-mode", "full", { timeout: resolveTimeout(30_000) });
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(0);
  await page.waitForTimeout(resolveTimeout(500));
  expect(await cspViolations(page)).toEqual([]);
});

require("./test-explore");
require("./test-names");
require("./test-regional");
require("./test-layers");
require("./test-slots");
require("./test-place");
require("./test-globe");
require("./test-globe-embed");
require("./roll/test-roll");
require("./roll/test-controls");
require("./roll/test-crawl");

test("guest: public-landing → auth chain → never authenticated", async ({ page }) => {
  await runGuestFlow(page);
});

test("biber: app → universal logout", async ({ page }) => {
  await runBiberFlow(page);
});

test("administrator: app → universal logout", async ({ page }) => {
  await runAdminFlow(page);
});
