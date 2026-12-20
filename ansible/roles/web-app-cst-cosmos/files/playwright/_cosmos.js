const { expect } = require("@playwright/test");
const { gotoOnion, normalizeBaseUrl, requireDotenvValue } = require("./personas");
const { resolveTimeout } = require("./timeouts");

const appBaseUrl = normalizeBaseUrl(requireDotenvValue(process.env.APP_BASE_URL, "APP_BASE_URL"));
const secureBase = /^https:|^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(appBaseUrl);
const BERLIN = { latitude: "52.5", longitude: "13.4" };
const MOMENTS = { noon: "2026-06-21T11:10:00Z", dusk: "2026-06-21T19:40:00Z", night: "2026-12-21T21:00:00Z" };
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
const repaint = async (page, change) => {
  const before = await paintsOf(page);
  await change();
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};
const servePage = async (page, path, body, headers = {}) => {
  const url = `${appBaseUrl}${path}`;
  await page.route(url, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers, body }));
  return gotoOnion(page, url);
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

module.exports = { appBaseUrl, secureBase, BERLIN, MOMENTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, openSky, settledSky, clockedSky, repaint, servePage, attr, stubGps, recordCspViolations, cspViolations, gotoOnion, resolveTimeout };
