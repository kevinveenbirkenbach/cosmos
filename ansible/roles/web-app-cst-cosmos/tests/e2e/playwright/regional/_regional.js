const { expect } = require("@playwright/test");
const { TILES, flatTiles, BERLIN, MOMENTS, sky, pin, openSky } = require("../_cosmos");

const zoomFor = (latitude) => Math.min(15, Math.max(0, Math.floor(Math.log2((Math.cos((latitude * Math.PI) / 180) * 40075016.686) / 16700))));
const credits = (page) => sky(page).locator(".panel details.credits");
const summary = (page) => credits(page).locator(":scope > summary");
const openCredits = async (page) => {
  await page.evaluate(() => window.cosmos.open());
  await summary(page).click();
};
const mapLine = (page) => sky(page).locator(".map-line");
const flatRegion = async (page) => {
  await openSky(page);
  await flatTiles(page);
  await pin(page, { ...BERLIN, time: MOMENTS.noon, tiles: TILES });
};
const lineAndPanel = async (page) => {
  await openCredits(page);
  await expect(credits(page).locator('li[data-credit="terrain"]')).toHaveCount(1);
  return Promise.all([mapLine(page), sky(page).locator(".panel")].map((part) => part.boundingBox()));
};

module.exports = { zoomFor, credits, summary, openCredits, mapLine, flatRegion, lineAndPanel };
