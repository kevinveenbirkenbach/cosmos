const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("./timeouts");
const { appBaseUrl, panelOpen } = require("./_cosmos");
const { FULL, ONLY, NOON, probePath, html, probe, paints, painted, box, watchProblems } = require("./_globe");

const GLOBE_FILES = ["globe.js", "globe/element.js", "globe/model.js", "globe/shared.js", "dom.js", "astro/astro.js", "astro/math.js", "astro/paths.js", "astro/planets.js", "upstream/data.js", "upstream/land.js", "upstream/lights.js"];
const SETTINGS_KEYS = ["mode", "orientation", "horizon", "labels", "wiki", "skyline", "map", "planets", "paths", "span", "daystars", "constellations", "place", "latitude", "longitude", "open", "explore"];
const RESERVE = "cosmos-globe:not(:defined) { display: inline-block; inline-size: 1em; block-size: 1em; overflow: hidden; vertical-align: -0.125em; }";

test.describe("globe embedding", () => {
  test.describe("action and accessibility", () => {
    test("with a sky a globe is a settings button for click, Enter and Space", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><cosmos-globe id="g"></cosmos-globe>`);
      const globe = page.locator("#g");
      await expect(globe).toHaveAttribute("role", "button");
      await expect(globe).toHaveAttribute("tabindex", "0");
      await expect(globe).toHaveAttribute("title", "Cosmos settings (Alt+Shift+C)");
      await expect(globe).toHaveAttribute("aria-label", "Cosmos settings (Alt+Shift+C)");
      for (const press of [() => globe.click(), () => globe.press("Enter"), () => globe.press(" ")]) {
        await page.evaluate(() => window.cosmos.close());
        expect(await panelOpen(page)).toBe(false);
        await press();
        expect(await panelOpen(page)).toBe(true);
      }
    });

    test("explore enters explore mode and names its hotkey", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><cosmos-globe id="g" action="explore"></cosmos-globe>`);
      await expect(page.locator("#g")).toHaveAttribute("aria-label", /\(Alt\+Shift\+X\)$/);
      await page.locator("#g").click();
      await expect.poll(() => page.evaluate(() => window.cosmos.settings.explore)).toBe(true);
      await page.evaluate(() => window.cosmos.leave());
    });

    test("event fires one composed cosmos:globe with the settings and opens nothing", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><div id="host"></div>`);
      await page.evaluate(() => {
        window.__globeEvents = [];
        document.addEventListener("cosmos:globe", (event) => window.__globeEvents.push({ first: event.composedPath()[0] === window.__globe, detail: event.detail }));
        const root = document.getElementById("host").attachShadow({ mode: "open" });
        window.__globe = document.createElement("cosmos-globe");
        window.__globe.id = "g";
        window.__globe.setAttribute("action", "event");
        root.append(window.__globe);
      });
      await page.locator("#host #g").click();
      const seen = await page.evaluate(() => ({ events: window.__globeEvents, settings: window.cosmos.settings }));
      expect(seen.events).toHaveLength(1);
      expect(seen.events[0].first).toBe(true);
      expect(seen.events[0].detail).toEqual(seen.settings);
      expect(await panelOpen(page)).toBe(false);
    });

    test("none is decorative: hidden from the accessibility tree, skipped by Tab, inert on click", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><button id="before">before</button><cosmos-globe id="g" action="none"></cosmos-globe><button id="after">after</button>`);
      const names = await page.evaluate(() => ["role", "tabindex", "title", "aria-label", "aria-hidden"].map((name) => document.getElementById("g").getAttribute(name)));
      expect(names).toEqual([null, null, null, null, "true"]);
      await page.locator("#before").focus();
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement.id)).toBe("after");
      await page.locator("#g").click();
      expect(await panelOpen(page)).toBe(false);
    });

    test("without a sky settings reads as none and event fires with a null detail", async ({ page }) => {
      await probe(page, ONLY, `<cosmos-globe id="a"></cosmos-globe><cosmos-globe id="b" action="settings"></cosmos-globe><cosmos-globe id="c" action="event"></cosmos-globe>`);
      await expect(page.locator("#c")).toHaveAttribute("role", "button");
      for (const id of ["a", "b"]) {
        expect(await page.evaluate((name) => ["role", "tabindex", "title", "aria-label", "aria-hidden"].map((key) => document.getElementById(name).getAttribute(key)), id)).toEqual([null, null, null, null, "true"]);
      }
      const detail = page.evaluate(() => new Promise((done) => document.addEventListener("cosmos:globe", (event) => done(event.detail), { once: true })));
      await page.locator("#c").click();
      expect(await detail).toBeNull();
    });

    test("a globe becomes a button when the sky mounts again and stops being one when it leaves", async ({ page }) => {
      await page.context().addCookies([{ name: "cosmos", value: "mode=off", url: appBaseUrl }]);
      await probe(page, FULL, `<main><cosmos-globe id="g"></cosmos-globe></main>`, { config: {} });
      await expect(page.locator("#g")).toHaveAttribute("role", "button");
      await page.evaluate(() => {
        const body = document.createElement("body");
        const globe = document.createElement("cosmos-globe");
        globe.id = "n";
        body.append(globe);
        document.body = body;
      });
      await expect(page.locator("#n")).toHaveAttribute("role", "button");
      const afterRemoval = await page.evaluate(() => {
        document.querySelector("cosmos-sky").remove();
        return document.getElementById("n").getAttribute("role");
      });
      expect(afterRemoval, "the globe stops being a button the moment the sky leaves, before the mount brings it back").toBeNull();
    });

    test("label names the globe and a page's own role and tabindex stay", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><cosmos-globe id="l" label="Himmel"></cosmos-globe><cosmos-globe id="r" role="img" tabindex="-1"></cosmos-globe>`);
      await expect(page.locator("#l")).toHaveAttribute("title", "Himmel");
      await expect(page.locator("#l")).toHaveAttribute("aria-label", "Himmel");
      const kept = () => page.evaluate(() => [document.getElementById("r").getAttribute("role"), document.getElementById("r").getAttribute("tabindex")]);
      expect(await kept()).toEqual(["img", "-1"]);
      await page.evaluate(() => {
        const skyNode = document.querySelector("cosmos-sky");
        skyNode.remove();
        document.body.prepend(skyNode);
      });
      expect(await kept()).toEqual(["img", "-1"]);
    });

    test("the panel's globe is decorative and stays 28 px whatever the page sets", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky>`, { style: ":root { --cosmos-globe-size: 64px; }" });
      await page.evaluate(() => window.cosmos.open());
      const globe = page.locator("cosmos-sky header cosmos-globe");
      await expect(globe).toHaveAttribute("action", "none");
      await expect(globe).toHaveAttribute("aria-hidden", "true");
      expect(await globe.boundingBox()).toMatchObject({ width: 28, height: 28 });
    });

    test("a decorative globe inside a data-cosmos-open button opens the panel and leaves one button named Sky", async ({ page }) => {
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><button data-cosmos-open><cosmos-globe id="g" action="none"></cosmos-globe> Sky</button>`);
      await page.locator("#g").click();
      expect(await panelOpen(page)).toBe(true);
      await page.evaluate(() => window.cosmos.close());
      await expect(page.getByRole("button", { name: "Sky", exact: true })).toHaveCount(1);
    });
  });

  test.describe("theming and fallback", () => {
    test("the ring follows --cosmos-globe-ring and --cosmos-globe-ring-width without a new paint", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await probe(page, ONLY, `<div id="frame"><cosmos-globe id="g" time="${NOON}"></cosmos-globe></div>`);
      await painted(page, "g");
      const ring = () =>
        page.evaluate(() => {
          const style = getComputedStyle(document.getElementById("g"), "::after");
          return { color: style.borderTopColor, width: style.borderTopWidth };
        });
      expect(await ring()).toEqual({ color: "rgba(150, 190, 255, 0.55)", width: "1px" });
      const before = await paints(page, "g");
      await page.evaluate(() => {
        const frame = document.getElementById("frame");
        frame.style.setProperty("--cosmos-globe-ring", "rgb(255 0 0)");
        frame.style.setProperty("--cosmos-globe-ring-width", "3px");
      });
      expect(await ring()).toEqual({ color: "rgb(255, 0, 0)", width: "3px" });
      expect(await paints(page, "g")).toBe(before);
    });

    test("the canvas is exposed as part canvas", async ({ page }) => {
      await probe(page, ONLY, `<cosmos-globe id="g"></cosmos-globe>`, { style: "cosmos-globe::part(canvas) { opacity: 0.5; }" });
      await painted(page, "g");
      expect(await page.evaluate(() => getComputedStyle(document.getElementById("g").shadowRoot.querySelector("canvas")).opacity)).toBe("0.5");
    });

    test("the fallback child shows until the upgrade, stays in the DOM and the reserved box does not shift", async ({ page }) => {
      let release;
      const held = new Promise((done) => (release = done));
      await page.route(ONLY, async (route) => {
        await held;
        await route.continue();
      });
      await page.addInitScript(() => {
        window.__shifts = [];
        new PerformanceObserver((list) => window.__shifts.push(...list.getEntries().map((entry) => entry.value))).observe({ type: "layout-shift", buffered: true });
      });
      const url = `${appBaseUrl}${probePath()}`;
      await page.route(url, (route) =>
        route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html(ONLY, `<p>Sky <cosmos-globe id="g" size="text">🌍</cosmos-globe><span id="next">next</span></p>`, { style: RESERVE }) })
      );
      await page.goto(url, { waitUntil: "commit" });
      await page.waitForSelector("#next");
      expect(await page.evaluate(() => document.getElementById("g").innerText)).toBe("🌍");
      const before = { globe: await box(page, "#g"), next: await box(page, "#next") };
      release();
      await expect.poll(() => page.evaluate(() => Boolean(customElements.get("cosmos-globe")))).toBe(true);
      await painted(page, "g");
      expect(await page.evaluate(() => document.getElementById("g").textContent)).toBe("🌍");
      const after = { globe: await box(page, "#g"), next: await box(page, "#next") };
      for (const name of ["globe", "next"]) {
        for (const key of ["x", "y", "width", "height"]) {
          expect(Math.abs(after[name][key] - before[name][key]), `${name} ${key}`).toBeLessThanOrEqual(0.01);
        }
      }
      expect(await page.evaluate(() => window.__shifts)).toEqual([]);
    });

    test("a page under a self-only CSP shows a sky and two globes without any violation", async ({ page }) => {
      await page.addInitScript(() => {
        window.__cspViolations = [];
        document.addEventListener("securitypolicyviolation", (event) => window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`));
      });
      await probe(page, FULL, `<cosmos-sky></cosmos-sky><cosmos-globe id="a"></cosmos-globe><cosmos-globe id="b" size="128"></cosmos-globe>`, {
        bare: true,
        headers: { "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'" },
      });
      await painted(page, "a");
      await painted(page, "b");
      await page.waitForTimeout(resolveTimeout(500));
      expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    });
  });

  test.describe("globe-only module", () => {
    test("js/globe.js is served to every origin as JavaScript", async ({ request }) => {
      const response = await request.get(`${appBaseUrl}/js/globe.js`, { headers: { Origin: "https://example.org" }, timeout: resolveTimeout(30_000) });
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"] || "").toMatch(/javascript/);
      expect(response.headers()["access-control-allow-origin"]).toBe("*");
    });

    test("globe.js alone defines the globe and nothing else, loads only globe files and touches no storage", async ({ page }) => {
      const requests = [];
      page.on("request", (request) => requests.push(request.url()));
      await page.addInitScript(() => {
        window.__touched = [];
        const count = (name) => () => window.__touched.push(name);
        for (const name of ["getCurrentPosition", "watchPosition"]) {
          if (navigator.geolocation) {
            navigator.geolocation[name] = count(name);
          }
        }
        for (const name of ["getItem", "setItem"]) {
          const real = Storage.prototype[name];
          Storage.prototype[name] = function (...args) {
            window.__touched.push(name);
            return real.apply(this, args);
          };
        }
      });
      await probe(page, ONLY, ["a", "b", "c"].map((id) => `<cosmos-globe id="${id}" size="128"></cosmos-globe>`).join(""));
      await Promise.all(["a", "b", "c"].map((id) => painted(page, id)));
      await page.waitForTimeout(resolveTimeout(1000));
      const state = await page.evaluate(() => ({
        globe: Boolean(customElements.get("cosmos-globe")),
        sky: customElements.get("cosmos-sky") === undefined,
        api: window.cosmos === undefined,
        cookie: document.cookie,
        skies: document.querySelectorAll("cosmos-sky").length,
        touched: window.__touched,
      }));
      expect(state).toEqual({ globe: true, sky: true, api: true, cookie: "", skies: 0, touched: [] });
      const library = requests.filter((url) => new URL(url).pathname.includes("/js/")).map((url) => new URL(url).pathname.split("/js/").pop());
      expect(library.length).toBeGreaterThan(0);
      expect(library.filter((name) => !GLOBE_FILES.includes(name))).toEqual([]);
    });

    test("globe.js and cosmos.js load in either order", async ({ page }) => {
      for (const order of [[ONLY, FULL], [FULL, ONLY]]) {
        const problems = watchProblems(page);
        await probe(page, order, `<cosmos-globe id="g"></cosmos-globe>`, { config: {} });
        await expect.poll(() => page.evaluate(() => Boolean(customElements.get("cosmos-sky") && customElements.get("cosmos-globe")))).toBe(true);
        await page.waitForTimeout(resolveTimeout(500));
        expect(problems).toEqual([]);
      }
    });
  });

  test.describe("privacy and traffic", () => {
    test("the settings keep their keys and two globes store nothing and load only the fine land mask and the city lights beyond the library", async ({ page }) => {
      const requests = [];
      page.on("request", (request) => requests.push(request.url()));
      await probe(page, FULL, `<cosmos-globe id="a" size="128"></cosmos-globe><cosmos-globe id="b"></cosmos-globe>`, { config: {} });
      await painted(page, "a");
      await painted(page, "b");
      await page.waitForTimeout(resolveTimeout(1000));
      expect(Object.keys(await page.evaluate(() => window.cosmos.settings)).sort()).toEqual([...SETTINGS_KEYS].sort());
      expect(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))).toEqual({ local: [], session: [] });
      expect((await page.context().cookies()).map((cookie) => cookie.name)).toEqual([]);
      expect(requests.filter((url) => !url.startsWith(appBaseUrl))).toEqual([]);
      const upstream = requests.filter((url) => url.includes("/upstream/")).map((url) => new URL(url).pathname.split("/upstream/").pop());
      expect(upstream.filter((name) => !["data.js", "land.js", "lights.js"].includes(name))).toEqual([]);
      expect(upstream.filter((name) => name === "land.js")).toHaveLength(1);
      expect(upstream.filter((name) => name === "lights.js")).toHaveLength(1);
    });
  });
});
