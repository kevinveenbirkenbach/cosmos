import {test} from "node:test";
import assert from "node:assert/strict";
import {ROLL, crawlWords, rollStars, rollTiming} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/crawl.js";
import {CRAWL} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/credits.js";
import {DATA} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js";
import {BLACK, contrast, hex} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/astro/astro.js";

const LEAD = 9000;
const BAR = 2400;
const PHASES = {title: [1, 2], crawl: [3, 36], pan: [37, 41], final: [42, 42]};
const NIGHT = Date.parse("2026-12-21T21:00:00Z");
const BERLIN = {latitude: 52.5, longitude: 13.4};

test("the crawl stays within the word budget that lets a line enter about every two seconds", () => {
  assert.ok(crawlWords(CRAWL) <= ROLL.words, `${crawlWords(CRAWL)}`);
  assert.equal(crawlWords({episode: "a b", heading: "c", paragraphs: ["d  e\nf", " g "]}), 7);
});

test("the timing fades the dialog, then the stars, holds the title line to the lead, then follows the bars", () => {
  const timing = rollTiming(LEAD, PHASES, BAR);
  const end = ({delay, duration}) => delay + duration;
  assert.equal(timing.dialog.delay, 0);
  assert.ok(timing.dialog.duration > 0 && timing.stars.duration > 0);
  assert.equal(timing.stars.delay, end(timing.dialog));
  assert.equal(timing.line.delay, end(timing.stars));
  assert.equal(end(timing.line), LEAD);
  assert.deepEqual(timing.title, {delay: LEAD, duration: 2 * BAR});
  assert.deepEqual(timing.crawl, {delay: end(timing.title), duration: 34 * BAR});
  assert.deepEqual(timing.pan, {delay: end(timing.crawl), duration: 5 * BAR});
  assert.deepEqual(timing.final, {delay: end(timing.pan), duration: BAR});
});

test("the backdrop holds only dots inside the canvas, and none without a place", () => {
  const [width, height] = [1280, 1280];
  const dots = rollStars(DATA.stars, NIGHT, BERLIN, width, height);
  assert.ok(dots.length > 100, `${dots.length}`);
  assert.ok(dots.every(({x, y, radius, alpha}) => x >= 0 && x <= width && y >= 0 && y <= height && radius > 0 && alpha > 0));
  assert.deepEqual(rollStars(DATA.stars, NIGHT, null, width, height), []);
});

test("the crawl's yellow reads on black at the contrast of small text and more", () => {
  assert.ok(contrast(hex(ROLL.ink), BLACK) >= 7);
});
