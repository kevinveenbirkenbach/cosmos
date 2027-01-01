const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { BERLIN, MOMENTS, FULL, servePage, probePath, pin, repaint, sky } = require("../_cosmos");
const { whileOpen } = require("../_library");
const { read } = require("./_blocks");

const { blocks, markup, declarations, ink, policies, lists, guards, example, strays } = read(readFileSync(join(__dirname, "embedding.md"), "utf8"));
const PUBLIC = "https://cosmos.infinito.nexus/js/";
const PLAIN = "html, body { background: rgb(255, 255, 255); color: rgb(34, 34, 34); }";

const publish = (page, base) =>
  page.context().route((url) => url.href.startsWith(base), (route) =>
    whileOpen(async () => {
      const response = await route.fetch({ url: new URL(route.request().url().slice(base.length), FULL).href });
      await route.fulfill({ response });
    }),
  );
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
