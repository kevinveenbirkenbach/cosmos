import assert from "node:assert/strict";

export const at = (text) => Date.parse(text);
export const near = (actual, expected, delta, label) => assert.ok(Math.abs(actual - expected) <= delta, `${label}: ${actual} is not within ${delta} of ${expected}`);
