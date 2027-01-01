const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { VIEWPORTS } = require("../_cosmos");
const { at, roll, start, opened, closed, modules, rolling, seek, playFrom, box } = require("./_roll");

const INK = 246;
const FADE = 0.35;
const LEGIBLE = 12;
const LONG = 6;
const EDGE = 0.1;
const BARS = [5, 8, 14, 22];
const WIDE = { width: VIEWPORTS.phone.height, height: VIEWPORTS.phone.width };
const TURNS = { "onto its side": [VIEWPORTS.phone, WIDE], upright: [WIDE, VIEWPORTS.phone] };

const composited = async (page) => {
  const frames = [];
  await page.screencast.start({ size: page.viewportSize(), quality: 100, onFrame: ({ data }) => frames.push(data) });
  try {
    await expect.poll(() => frames.length, { message: "the screencast shows a frame", timeout: resolveTimeout(5_000) }).toBeGreaterThan(0);
  } finally {
    await page.screencast.stop();
  }
  return frames[0];
};
const picture = (page) => (page.context().browser().browserType().name() === "webkit" ? composited(page) : page.screenshot());
const onlyTheCrawl = (page) =>
  roll(page).evaluate((dialog) => {
    for (const node of dialog.querySelectorAll("canvas.stars, .line, .title, .earth, .controls")) {
      node.style.visibility = "hidden";
    }
  });
const lines = (page) =>
  roll(page).locator("article.plane").evaluate((plane, legible) => {
    const walker = document.createTreeWalker(plane, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const found = [];
    while (walker.nextNode()) {
      for (const { index, 0: word } of walker.currentNode.data.matchAll(/\S+/g)) {
        range.setStart(walker.currentNode, index);
        range.setEnd(walker.currentNode, index + word.length);
        for (const { left, right, top, bottom } of range.getClientRects()) {
          const line = found.at(-1);
          if (line && Math.abs(line.bottom - bottom) < 1) {
            Object.assign(line, { left: Math.min(left, line.left), right: Math.max(right, line.right) });
          } else {
            found.push({ left, right, top, bottom });
          }
        }
      }
    }
    return found.filter(({ top, bottom }) => bottom - top >= legible && top >= 0 && bottom <= innerHeight);
  }, LEGIBLE);
const inked = async (page, bands) =>
  page.evaluate(
    async ([encoded, areas]) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))]));
      const paint = new OffscreenCanvas(image.width, image.height).getContext("2d");
      paint.drawImage(image, 0, 0);
      const { data } = paint.getImageData(0, 0, image.width, image.height);
      const across = image.width / innerWidth;
      const down = image.height / innerHeight;
      return areas.map(({ top, bottom }) => {
        const found = { peak: 0, left: Infinity, right: -Infinity, top: Infinity };
        for (let index = Math.round(top * down) * image.width; index < Math.round(bottom * down) * image.width; index += 1) {
          const red = data[4 * index];
          found.peak = Math.max(found.peak, red);
          if (red > 60) {
            const x = (index % image.width) / across;
            found.left = Math.min(found.left, x);
            found.right = Math.max(found.right, x);
            found.top = Math.min(found.top, Math.floor(index / image.width) / down);
          }
        }
        return found;
      });
    },
    [(await picture(page)).toString("base64"), bands]
  );
const middle = ({ top, bottom }) => ({ top: top + (bottom - top) * 0.35, bottom: bottom - (bottom - top) * 0.35 });
const paintedAsLaidOut = async (page, label) => {
  const standing = await lines(page);
  const seen = await inked(page, standing.map(middle));
  expect(standing.filter(({ left, right, top, bottom }) => right - left > LONG * (bottom - top)).length, `${label}: long lines on screen`).toBeGreaterThan(0);
  standing.forEach(({ left, right, top, bottom }, index) => {
    const width = right - left;
    const where = `${label}, the line at ${Math.round(top)}`;
    expect(seen[index].peak, `${where} has its full colour`).toBeGreaterThan(0.9 * INK);
    if (width > LONG * (bottom - top)) {
      expect(Math.abs(seen[index].left - left) / width, `${where} begins where it stands`).toBeLessThan(EDGE);
      expect(Math.abs(seen[index].right - right) / width, `${where} ends where it stands`).toBeLessThan(EDGE);
    }
  });
};
const nextFrame = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const everything = ({ height }) => [{ top: 0, bottom: height }];
const crawl = (page) => roll(page).locator("article.plane").evaluate((plane) => plane.getAnimations().map(({ currentTime, playState }) => ({ currentTime, playState }))[0]);
const firstLine = async (page, ms) => {
  await seek(page, ms);
  return roll(page).locator("article.plane h2 span").first().evaluate((node) => {
    const { top, bottom } = node.getBoundingClientRect();
    return { top, bottom };
  });
};

test.describe("credits crawl as painted", () => {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`at ${name} size every line on screen is painted where it stands, as wide as its distance makes it`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await rolling(page);
      await onlyTheCrawl(page);
      const source = await modules(page);
      for (const bar of BARS) {
        await seek(page, at(source, bar));
        await expect(() => paintedAsLaidOut(page, `bar ${bar}`)).toPass({ timeout: resolveTimeout(10_000) });
      }
    });

    test(`at ${name} size the far end of the text fades into the black`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await rolling(page);
      await onlyTheCrawl(page);
      await seek(page, at(await modules(page), 26));
      const clear = FADE * viewport.height;
      const { top: end } = await box(page, "article.plane");
      const bands = [0, 1, 2].map((third) => end + (third * (clear - end)) / 3).map((top) => ({ top, bottom: top + 0.01 * viewport.height }));
      await expect(async () => {
        const seen = await inked(page, bands);
        seen.forEach(({ peak }, index) => {
          const { top, bottom } = bands[index];
          const left = bottom / clear;
          expect(peak, `the text at ${Math.round(top)} is dimmed`).toBeLessThan(INK * left + 8);
          expect(peak, `the text at ${Math.round(top)} still shows`).toBeGreaterThan(0.5 * INK * left);
        });
      }).toPass({ timeout: resolveTimeout(10_000) });
    });
  }

  for (const [way, [before, after]] of Object.entries(TURNS)) {
    test(`a window turned ${way} while the text runs paints it at once where a roll opened in that window has it`, async ({ page }) => {
      await page.setViewportSize(before);
      await rolling(page);
      await onlyTheCrawl(page);
      const moment = at(await modules(page), 6);
      await expect(async () => {
        await page.setViewportSize(before);
        await playFrom(page, moment);
        await nextFrame(page);
        await page.setViewportSize(after);
        await nextFrame(page);
        const from = await crawl(page);
        const [seen] = await inked(page, everything(after));
        const to = await crawl(page);
        expect([from.playState, to.playState]).toEqual(["running", "running"]);
        expect(seen.top, "not yet further than the film").toBeGreaterThan((await firstLine(page, to.currentTime)).top);
        expect(seen.top, "not behind the film").toBeLessThan((await firstLine(page, from.currentTime)).bottom);
      }).toPass({ timeout: resolveTimeout(15_000) });
      const turned = await firstLine(page, moment);
      await page.keyboard.press("Escape");
      await closed(page);
      await start(page);
      await opened(page);
      expect(turned.top).toBeCloseTo((await firstLine(page, moment)).top, 0);
    });

    test(`a window turned ${way} in the last bar of the text still sees it end in time, with nothing left on screen`, async ({ page }) => {
      await page.setViewportSize(before);
      await rolling(page);
      await onlyTheCrawl(page);
      const source = await modules(page);
      await playFrom(page, at(source, 37) - source.bar);
      await page.setViewportSize(after);
      await expect.poll(async () => (await crawl(page)).playState, { timeout: resolveTimeout(10_000) }).toBe("finished");
      await nextFrame(page);
      expect((await crawl(page)).currentTime, "the first picture after the end holds the text there").toBeCloseTo(at(source, 37), 0);
      await expect.poll(async () => (await inked(page, everything(after)))[0].peak, { timeout: resolveTimeout(5_000) }).toBeLessThan(10);
      expect((await box(page, "article.plane")).bottom).toBeLessThan(FADE * after.height);
    });
  }
});
