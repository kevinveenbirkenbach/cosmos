const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { BERLIN, MOMENTS, FULL, servePage, probePath, pin, repaint, sky } = require("../_cosmos");

const TEXT = readFileSync(join(__dirname, "embedding.md"), "utf8");
const FENCE = /^( *)```(\w*)\n([\s\S]*?)^\1```$/gm;
const PUBLIC = "https://cosmos.infinito.nexus/js/";
const PLAIN = "html, body { background: rgb(255, 255, 255); color: rgb(34, 34, 34); }";

const blocks = [...TEXT.matchAll(FENCE)].map(({ 1: indent, 2: language, 3: code, index }) => ({
  language,
  code: code.replaceAll(new RegExp(`^${indent}`, "gm"), ""),
  line: TEXT.slice(0, index).split("\n").length,
}));
const spans = [...TEXT.replaceAll(FENCE, "").matchAll(/`([^`\n]+)`/g)].map(([, code]) => code);
const markup = spans.filter((code) => code.includes("</"));
const declarations = spans.filter((code) => /^[a-z-]+: .+; [a-z-]+: /.test(code));
const [ink] = spans.filter((code) => /^color: [^;]+$/.test(code));
const policies = spans.filter((code) => /^[a-z]+-src \S/.test(code));
const lists = spans.filter((code) => /^\{\w+(, \w+)*\}$/.test(code)).map((code) => code.slice(1, -1).split(", "));
const guards = spans.filter((code) => /^window\.cosmos.*\.explore$/.test(code));
const fences = TEXT.split("\n").filter((line) => /^ *(```|~~~)/.test(line)).length;
if (fences !== 2 * blocks.length || lists.length !== 3 || guards.length !== 1) {
  throw new Error(`docs/embedding.md: ${fences} fence lines for ${blocks.length} blocks, ${lists.length} lists of keys, ${guards.length} guards for explore; tests/e2e/guide/_guide.js reads blocks of the form \`\`\`js, three lists and one guard`);
}

const EXAMPLES = {
  app: ({ language, code }) => language === "html" && code.includes("data-cosmos="),
  page: ({ language, code }) => language === "html" && code.includes("<cosmos-sky>"),
  background: ({ language, code }) => language === "css" && code.includes("data-cosmos-mode"),
  layer: ({ language, code }) => language === "html" && code.includes("insertAdjacentHTML"),
  reserve: ({ language, code }) => language === "css" && code.includes(":not(:defined)"),
};
const example = (name) => {
  const [found, ...more] = blocks.filter(EXAMPLES[name]);
  if (!found || more.length) {
    throw new Error(`docs/embedding.md holds ${found ? "more than one example" : "no example"} of the kind ${name}; change EXAMPLES in tests/e2e/guide/_guide.js with it`);
  }
  return found.code;
};
const strays = blocks.filter((block) => Object.values(EXAMPLES).filter((holds) => holds(block)).length !== 1);

const publish = (page, base) =>
  page.context().route((url) => url.href.startsWith(base), async (route) => {
    const response = await route.fetch({ url: new URL(route.request().url().slice(base.length), FULL).href });
    await route.fulfill({ response });
  });
const styled = (css) => `<style>${css}</style>`;
const paper = (root, head, body) =>
  `<!doctype html><html ${root}><head><meta charset="utf-8"><title>Cosmos guide probe</title><link rel="icon" href="data:,">${head}</head><body>${body}</body></html>`;
const visitAs = async (page, root, head, body, headers) => {
  await publish(page, PUBLIC);
  return servePage(page, probePath(), paper(root, head, body), headers);
};
const visit = (page, head, body, headers) => visitAs(page, 'lang="en"', head, body, headers);
const drawn = (page) => expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky")?.paints > 0), { timeout: resolveTimeout(30_000) }).toBe(true);
const marks = (page) => page.evaluate(() => document.documentElement.getAttributeNames().filter((name) => name.startsWith("data-cosmos-")).sort());
const ALL_MARKS = ["data-cosmos-legible", "data-cosmos-mode", "data-cosmos-scheme", "data-cosmos-stage"];
const frozen = (page, moment) => repaint(page, () => pin(page, { ...BERLIN, time: MOMENTS[moment] }));
const covered = (page) => sky(page).evaluate((node) => node.hasAttribute("data-covered"));
const prop = (page, name) => page.evaluate((key) => getComputedStyle(document.documentElement).getPropertyValue(key).trim(), name);
const readable = (page, selector) =>
  page.evaluate(
    async ([library, target]) => {
      const { contrast } = await import(library);
      const numbers = (color) => color.match(/[\d.]+/g).slice(0, 3).map(Number);
      const { color, backgroundColor } = getComputedStyle(document.querySelector(target));
      const top = getComputedStyle(document.documentElement).getPropertyValue("--cosmos-sky-top");
      return contrast(numbers(color), numbers(backgroundColor === "rgba(0, 0, 0, 0)" ? top : backgroundColor));
    },
    [FULL, selector],
  );

module.exports = { PUBLIC, PLAIN, ALL_MARKS, blocks, markup, declarations, ink, policies, lists, guards, strays, example, publish, styled, paper, visitAs, visit, drawn, marks, frozen, covered, prop, readable };
