const { expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { appBaseUrl, BERLIN, MOMENTS, FULL, sky, pin, gotoOnion } = require("../_cosmos");

const ROLL_FILES = ["panel/roll.js", "panel/crawl.js", "panel/pan.js", "panel/fanfare.js", "upstream/credits.js"];
const at = (source, bar) => source.lead + (bar - 1) * source.bar;
const roll = (page) => sky(page).locator("dialog.roll");
const header = (page) => sky(page).locator(".panel header cosmos-globe");
const start = (page) => page.evaluate(() => window.cosmos.credits());
const opened = (page) => expect(roll(page)).toHaveCount(1, { timeout: resolveTimeout(30_000) });
const closed = (page) => expect(roll(page)).toHaveCount(0);
const modules = (page) =>
  page.evaluate(async (library) => {
    const load = (path) => import(new URL(path, library).href);
    const [{ AUTHOR, CRAWL, NOTICE_URL }, { ROLL }, { PAN }, { LEAD_MS, SCORE, barMs }] = await Promise.all(["upstream/credits.js", "panel/crawl.js", "panel/pan.js", "panel/fanfare.js"].map(load));
    return { author: AUTHOR, notice: NOTICE_URL, crawl: CRAWL, tilt: ROLL.tilt, portraitTilt: ROLL.portraitTilt, side: PAN.side, cap: PAN.cap, lead: LEAD_MS, bar: barMs(SCORE) };
  }, FULL);
const night = async (page, hash = "") => {
  await gotoOnion(page, `${appBaseUrl}/${hash}`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
  await pin(page, { ...BERLIN, time: MOMENTS.night });
};
const rolling = async (page, hash = "") => {
  await night(page, hash);
  if (!hash) {
    await start(page);
  }
  await opened(page);
};
const requested = (page) => {
  const urls = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
};
const spyAudio = (page) =>
  page.addInitScript(() => {
    window.__audio = [];
    window.__tones = [];
    window.__laid = [];
    window.__film = [];
    window.__silenced = new Set();
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args);
        window.__audio.push(this);
      }
    };
    const begin = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when, ...rest) {
      window.__tones.push(when);
      window.__laid.push(this.context.currentTime);
      const plane = document.querySelector("cosmos-sky").shadowRoot.querySelector("article.plane");
      window.__film.push(plane?.getAnimations()[0]?.currentTime ?? null);
      return begin.call(this, when, ...rest);
    };
    const end = OscillatorNode.prototype.stop;
    OscillatorNode.prototype.stop = function (...when) {
      if (when.length === 0) {
        window.__silenced.add(this);
      }
      return end.apply(this, when);
    };
  });
const audio = (page) => page.evaluate(() => window.__audio.map((context) => context.state));
const playing = (page) => page.evaluate(() => window.__tones.length - window.__silenced.size);
const seek = (page, ms) =>
  page.evaluate((time) => {
    const dialog = document.querySelector("cosmos-sky").shadowRoot.querySelector("dialog.roll");
    for (const animation of dialog.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = time;
    }
  }, ms);
const playFrom = (page, ms) =>
  roll(page).evaluate((dialog, time) => {
    for (const animation of dialog.getAnimations({ subtree: true })) {
      animation.play();
      animation.currentTime = Math.min(time, animation.effect.getComputedTiming().endTime);
    }
  }, ms);
const box = (page, selector) => roll(page).locator(selector).first().evaluate((node) => {
  const rect = node.getBoundingClientRect();
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height };
});
const opacity = (page, selector) => roll(page).locator(selector).first().evaluate((node) => Number(getComputedStyle(node).opacity));
const slip = (page) =>
  roll(page).evaluate(async (dialog, library) => {
    const { LEAD_MS, SCORE, events } = await import(new URL("panel/fanfare.js", library).href);
    const [context] = window.__audio;
    const heard = events(SCORE, 0).at(-1).start - (window.__tones.at(-1) - context.currentTime);
    const [crawl] = dialog.querySelector("article.plane").getAnimations();
    return Math.abs((crawl.currentTime - LEAD_MS) / 1000 - heard);
  }, FULL);
const starStretch = (page) => roll(page).locator("canvas.stars").evaluate((canvas) => (canvas.width / canvas.clientWidth) / (canvas.height / canvas.clientHeight));
const tapGlobe = async (page, times) => {
  await page.evaluate(() => window.cosmos.open());
  await header(page).click({ clickCount: times });
};
const tapped = async (page) => {
  await tapGlobe(page, 5);
  await opened(page);
};

module.exports = { ROLL_FILES, at, roll, header, start, opened, closed, modules, night, rolling, requested, spyAudio, audio, playing, seek, playFrom, box, opacity, slip, starStretch, tapGlobe, tapped };
