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

module.exports = { appBaseUrl, secureBase, BERLIN, MOMENTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, servePage, attr, stubGps, recordCspViolations, cspViolations, gotoOnion, resolveTimeout };
