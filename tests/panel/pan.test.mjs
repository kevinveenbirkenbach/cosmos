import {test} from "node:test";
import assert from "node:assert/strict";
import {PAN, panFrames} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/pan.js";

const VIEWPORTS = [[1280, 800], [390, 844], [2560, 1440], [320, 320], [1024, 300]];
const shift = (frame) => frame.transform.match(/-?\d+(?:\.\d+)?/g).map(Number);

test("the starfield slides up by the rise of the pan, a share of the height", () => {
  for (const [width, height] of VIEWPORTS) {
    const {stars} = panFrames(width, height);
    assert.deepEqual(shift(stars[0]), [0]);
    assert.ok(Math.abs(shift(stars[1])[0] + PAN.rise * height) < 1e-9, `${width}x${height}`);
  }
});

test("the Earth rises from fully below the bottom edge to rest inside the lower half, its whole disc on screen", () => {
  for (const [width, height] of VIEWPORTS) {
    const {earth, side} = panFrames(width, height);
    const [, startTop] = shift(earth[0]);
    const [left, top] = shift(earth[1]);
    assert.ok(startTop >= height, `${width}x${height} start`);
    assert.ok(top + side / 2 > height / 2, `${width}x${height} centre`);
    assert.ok(top >= 0 && top + side <= height, `${width}x${height} disc`);
    assert.ok(Math.abs(left + side / 2 - width / 2) < 1e-9, `${width}x${height} centred`);
    assert.equal(shift(earth[0])[0], left);
  }
});

test("the Earth takes at most its share of the shorter side and never more than the cap", () => {
  for (const [width, height] of VIEWPORTS) {
    const {side} = panFrames(width, height);
    assert.ok(side <= PAN.side * Math.min(width, height) + 1e-9, `${width}x${height}`);
    assert.ok(side <= PAN.cap, `${width}x${height}`);
  }
  assert.ok(PAN.cap <= 512 && PAN.side > 0 && PAN.side <= 0.6 && PAN.rise > 0 && PAN.rise < 1);
});
