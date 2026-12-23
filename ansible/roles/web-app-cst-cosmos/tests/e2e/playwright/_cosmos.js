const { expect } = require("@playwright/test");
const { gotoOnion, normalizeBaseUrl, requireDotenvValue } = require("./personas");
const { resolveTimeout } = require("./timeouts");

const appBaseUrl = normalizeBaseUrl(requireDotenvValue(process.env.APP_BASE_URL, "APP_BASE_URL"));
const secureBase = /^https:|^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(appBaseUrl);
const BERLIN = { latitude: "52.5", longitude: "13.4" };
const MOMENTS = { noon: "2026-06-21T11:10:00Z", dusk: "2026-06-21T19:40:00Z", night: "2026-12-21T21:00:00Z" };
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const SELF_ONLY_CSP = { "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'" };

const sky = (page) => page.locator("cosmos-sky");
const panelOpen = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.open);
const paintsOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").paints);
const pin = (page, attributes) =>
  page.evaluate((values) => {
    const element = document.querySelector("cosmos-sky");
    for (const [name, value] of Object.entries(values)) {
      element.setAttribute(name, value);
    }
  }, attributes);
const openSky = async (page) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
};
const settledSky = async (page) => {
  await openSky(page);
  await page.waitForTimeout(resolveTimeout(1000));
};
const clockedSky = async (page) => {
  await page.clock.install({ time: new Date("2026-06-21T19:30:30Z") });
  await openSky(page);
};
const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const repaint = async (page, change) => {
  const before = await paintsOf(page);
  await change();
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  await settle(page);
};
const recordTexts = (page) =>
  page.addInitScript(() => {
    window.__cosmosTexts = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      window.__cosmosTexts.push({ text: String(text), x, y });
      return fillText.call(this, text, x, y, ...rest);
    };
  });
const freshTexts = async (page) => {
  await page.evaluate(() => {
    window.__cosmosTexts = [];
    window.cosmos.refresh();
  });
  return page.evaluate(() => window.__cosmosTexts);
};
const servePage = async (page, path, body, headers = {}, navigation) => {
  const url = `${appBaseUrl}${path}`;
  await page.route(url, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers, body }));
  return gotoOnion(page, url, navigation);
};
const attr = (value) => JSON.stringify(value).replace(/[&'<]/g, (char) => `&#${char.charCodeAt(0)};`);
const stubGps = (page, coords) =>
  page.addInitScript((position) => {
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: () => Promise.resolve({ state: "granted" }) } });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (success) => success({ coords: position }) } });
  }, coords);
const recordCspViolations = (page) =>
  page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
const cspViolations = (page) => page.evaluate(() => window.__cspViolations);

const libraryPath = requireDotenvValue(process.env.COSMOS_LIBRARY_PATH, "COSMOS_LIBRARY_PATH");
const FULL = `${appBaseUrl}${libraryPath}`;
const ONLY = `${appBaseUrl}${libraryPath.replace(/cosmos\.js$/, "globe.js")}`;
const NOON = MOMENTS.noon;

let probes = 0;
const probePath = () => {
  probes += 1;
  return `/cosmos-probe/globe-${probes}.html`;
};
const html = (scripts, body, { style = "", config = null, bare = false } = {}) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos globe probe</title>${bare ? "" : '<link rel="icon" href="data:,">'}${style ? `<style>${style}</style>` : ""}${[scripts]
    .flat()
    .map((src) => `<script type="module" src="${src}"${config && src === FULL ? ` data-cosmos='${attr(config)}'` : ""}></script>`)
    .join("")}</head><body>${body}</body></html>`;
const probe = (page, scripts, body, options = {}) => servePage(page, probePath(), html(scripts, body, options), options.headers || {}, options.navigation);
const paints = (page, id) =>
  page.evaluate((name) => {
    const globe = document.getElementById(name);
    if (!globe || typeof globe.paints !== "number") {
      return 0;
    }
    return globe.paints;
  }, id);
const painted = (page, id) => expect.poll(() => paints(page, id), { timeout: resolveTimeout(30_000) }).toBeGreaterThan(0);
const canvasWidth = (page, id) => page.evaluate((name) => document.getElementById(name).shadowRoot.querySelector("canvas").width, id);
const centrePixel = (page, id) =>
  page.evaluate((name) => {
    const canvas = document.getElementById(name).shadowRoot.querySelector("canvas");
    return Array.from(canvas.getContext("2d").getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data);
  }, id);
const meanAround = (page, id, x, y, reach) =>
  page.evaluate(
    ([name, px, py, pr]) => {
      const canvas = document.getElementById(name).shadowRoot.querySelector("canvas");
      const data = canvas.getContext("2d").getImageData(px - pr, py - pr, 2 * pr + 1, 2 * pr + 1).data;
      let sum = 0;
      for (let index = 0; index < data.length; index += 4) {
        sum += data[index] + data[index + 1] + data[index + 2];
      }
      return sum / ((data.length / 4) * 3);
    },
    [id, x, y, reach]
  );
const evaluated = async (page, file) => {
  const response = await page.waitForResponse((answer) => new URL(answer.url()).pathname.endsWith(file));
  await page.evaluate(async (url) => {
    await import(url);
  }, response.url());
};
const lit = (page) => evaluated(page, "/upstream/lights.js");
const dataUrl = (page, id) => page.evaluate((name) => document.getElementById(name).shadowRoot.querySelector("canvas").toDataURL(), id);
const box = (page, selector) => page.locator(selector).boundingBox();
const styledGlobes = (page) => page.evaluate(() => Array.from(document.querySelectorAll("cosmos-globe")).filter((node) => node.hasAttribute("style")).length);
const libraryName = (url) => new URL(url).pathname.split("/js/").pop();
const IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)";|\bimport\("([^"]+)"\)/gm;
const importClosure = async (request, entry) => {
  const seen = new Set();
  const visit = async (url) => {
    if (seen.has(libraryName(url))) {
      return;
    }
    seen.add(libraryName(url));
    const text = await (await request.get(url, { timeout: resolveTimeout(30_000) })).text();
    for (const match of text.matchAll(IMPORT)) {
      await visit(new URL(match[1] ? match[1] : match[2], url).href);
    }
  };
  await visit(entry);
  return seen;
};
const watchProblems = (page) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
};
const hide = (page, hidden) =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden ? "hidden" : "visible");
const context = (browser, options = {}) => browser.newContext({ ignoreHTTPSErrors: true, reducedMotion: "reduce", ...options });
const childFrame = async (page) => {
  const element = await page.evaluateHandle(
    () =>
      new Promise((resolve) => {
        const frame = document.createElement("iframe");
        frame.src = location.href.split("#")[0];
        frame.addEventListener("load", () => resolve(frame));
        document.body.append(frame);
      })
  );
  return element.asElement().contentFrame();
};

const refused = async (page, pattern) => {
  const calls = [];
  await page.route(pattern, (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  return calls;
};

module.exports = { refused, appBaseUrl, secureBase, BERLIN, MOMENTS, VIEWPORTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, openSky, settledSky, clockedSky, settle, repaint, recordTexts, freshTexts, servePage, attr, stubGps, recordCspViolations, cspViolations, gotoOnion, FULL, ONLY, NOON, probePath, html, probe, paints, painted, canvasWidth, centrePixel, meanAround, evaluated, lit, dataUrl, box, styledGlobes, libraryName, importClosure, watchProblems, hide, context, childFrame };
