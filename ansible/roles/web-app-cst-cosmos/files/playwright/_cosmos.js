const { normalizeBaseUrl, requireDotenvValue } = require("./personas");

const appBaseUrl = normalizeBaseUrl(requireDotenvValue(process.env.APP_BASE_URL, "APP_BASE_URL"));
const BERLIN = { latitude: "52.5", longitude: "13.4" };
const MOMENTS = { noon: "2026-06-21T11:10:00Z", dusk: "2026-06-21T19:40:00Z", night: "2026-12-21T21:00:00Z" };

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

module.exports = { appBaseUrl, BERLIN, MOMENTS, sky, panelOpen, paintsOf, pin };
