import {test} from "node:test";
import assert from "node:assert/strict";
import {taps, typed} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/panel.js";

const CODES = ["KeyC", "KeyR", "KeyE", "KeyD", "KeyI", "KeyT", "KeyS"];
const tapAll = (times) => times.reduce((state, now) => taps(state.times, now), {times: [], done: false});
const typeAll = (codes) => codes.reduce((state, code) => typed(state.word, code), {word: "", done: false});

test("five taps within three seconds start the roll, four do not", () => {
  assert.equal(tapAll([0, 500, 1000, 2000, 3000]).done, true);
  assert.equal(tapAll([0, 500, 1000, 3000]).done, false);
});

test("five taps whose first and last lie 3001 ms apart do not start the roll", () => {
  assert.equal(tapAll([0, 500, 1000, 2000, 3001]).done, false);
});

test("a late tap drops the taps that lie more than three seconds back", () => {
  const {times} = tapAll([0, 100, 200, 5000]);
  assert.deepEqual(times, [5000]);
  assert.equal(tapAll([0, 100, 200, 5000, 5100, 5200, 5300, 5400]).done, true);
});

test("the keys C, R, E, D, I, T, S in a row complete the word and leave it empty", () => {
  const steps = CODES.map((code, index) => typeAll(CODES.slice(0, index + 1)));
  assert.ok(steps.slice(0, -1).every(({done, word}) => !done && word.length > 0));
  assert.deepEqual(steps.at(-1), {word: "", done: true});
});

test("any other code empties the word", () => {
  for (const other of ["KeyX", "Digit1", "Space", "ShiftLeft"]) {
    const state = typeAll([...CODES.slice(0, 3), other]);
    assert.equal(state.done, false, other);
    assert.equal(state.word, "", other);
  }
  assert.equal(typeAll([...CODES.slice(0, 3), "KeyX", ...CODES]).done, true);
});

test("a first letter that breaks the word starts it again", () => {
  assert.deepEqual(typeAll([...CODES.slice(0, 3), CODES[0]]), {word: CODES[0].slice(3).toLowerCase(), done: false});
  assert.equal(typeAll([CODES[0], ...CODES]).done, true);
});
