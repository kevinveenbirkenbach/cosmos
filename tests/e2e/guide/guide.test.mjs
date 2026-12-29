import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { EXAMPLES, read } = createRequire(import.meta.url)("./_blocks.js");
const GUIDE = readFileSync(new URL("../../../docs/embedding.md", import.meta.url), "utf8");
const LAST = GUIDE.trimEnd().split("\n").length + 2;
const withBlock = (block) => `${GUIDE.trimEnd()}\n\n${block}\n`;

test("every code block of docs/embedding.md is of one kind the browser tests run", () => {
  const { strays, blocks } = read(GUIDE);
  assert.deepEqual(strays, []);
  assert.deepEqual(Object.entries(EXAMPLES).map(([name, holds]) => [name, blocks.filter(holds).length]), Object.keys(EXAMPLES).map((name) => [name, 1]));
});

for (const [name, block] of Object.entries({
  "of a language no test runs": "```python\nimport cosmos\n```",
  "without a language": "```\nnpm install cosmos\n```",
  "of a known language and an unknown kind": "```html\n<cosmos-moon></cosmos-moon>\n```",
  "that is only indented": "    <cosmos-sky></cosmos-sky>\n\n    <cosmos-globe></cosmos-globe>",
  "that is indented by a tab": "\t<cosmos-sky></cosmos-sky>",
  "of two kinds at once": '```html\n<cosmos-sky></cosmos-sky><script data-cosmos="{}"></script>\n```',
})) {
  test(`a code block ${name} is named with its line, so the test of the examples turns red`, () => {
    assert.deepEqual(read(withBlock(block)).strays.map(({ line }) => line), [LAST]);
  });
}

test("an indented block is found inside a list item, right after a heading and after a fence that ends a list, and its marks are no words of the guide", () => {
  const strays = (text) => read(withBlock(text)).strays.map(({ line, code }) => [line - LAST, code]);
  assert.deepEqual(strays("- one\n\n      npm install\n\n  two"), [[2, "npm install\n"]]);
  assert.deepEqual(strays("1. one\n   - two\n\n         npm install\n           cosmos"), [[3, "npm install\n  cosmos\n"]]);
  assert.deepEqual(strays("-     npm install"), [[0, "npm install\n"]]);
  assert.deepEqual(strays("-\tone\n\n\t\tnpm install"), [[2, "npm install\n"]]);
  assert.deepEqual(strays("## Install\n    npm install"), [[1, "npm install\n"]]);
  assert.deepEqual(strays("- one\n```python\nimport cosmos\n```\n\n    npm install"), [[1, "import cosmos\n"], [5, "npm install\n"]]);
  assert.deepEqual(strays("    `{one, two}`"), [[0, "`{one, two}`\n"]]);
});

test("words that are indented without being code are no block", () => {
  for (const text of ["- one\n\n    two", "- one\n  - two\n\n    three", "- one\ntwo\n\n    three", "one\n    two", "1. one\n\n   two\n   - three\n     four", "-\tone\n\n    two", "1.\tone\n\n\ttwo", "one\n    # two\n    three", "one\n    - two\n    three"]) {
    assert.deepEqual(read(withBlock(text)).strays, [], text);
  }
});

test("a block the reader cannot take apart stops it", () => {
  for (const block of ["~~~js\nwindow.cosmos.open();\n~~~", "```js {1}\nwindow.cosmos.open();\n```", "```js\nwindow.cosmos.open();"]) {
    assert.throws(() => read(withBlock(block)), /fence lines/, block);
  }
});

test("a second example of a kind, or none, stops the test that runs it", () => {
  const page = read(GUIDE).example("page");
  assert.throws(() => read(withBlock(`\`\`\`html\n${page}\`\`\``)).example("page"), /more than one example of the kind page/);
  assert.throws(() => read(GUIDE.replaceAll("<cosmos-sky>", "<cosmos-moon>")).example("page"), /no example of the kind page/);
});
