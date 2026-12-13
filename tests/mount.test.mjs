import {test} from "node:test";
import assert from "node:assert/strict";
import {browser, load} from "./browser.mjs";

test("the stub reproduces webcomponents-lite 0.7: document.createElement resets a defined dashed tag to HTMLElement", async () => {
  const {create, library} = await load(browser({legacyPolyfill: true}));
  assert.ok(!(create("cosmos-globe") instanceof library.CosmosGlobe));
  assert.equal(typeof create("cosmos-globe").draw, "undefined");
});

test("under webcomponents-lite 0.7 the mounted sky keeps its class and refreshes on connect", async () => {
  const {body, root, reported, library} = await load(browser({legacyPolyfill: true}));
  assert.deepEqual(reported.map(String), []);
  assert.equal(body.children.length, 1);
  const [sky] = body.children;
  assert.ok(sky instanceof library.CosmosSky);
  assert.equal(sky.getAttribute("mode"), "off");
  assert.equal(root.getAttribute("data-cosmos-mode"), "off");
  sky.open();
  const globe = find(sky.shadowRoot, "cosmos-globe");
  assert.ok(globe, "the settings panel has a globe");
  assert.ok(globe instanceof library.CosmosGlobe);
});

test("without a polyfill the mounted sky is the same element", async () => {
  const {body, root, reported, library} = await load(browser());
  assert.deepEqual(reported.map(String), []);
  assert.equal(body.children.length, 1);
  assert.ok(body.children[0] instanceof library.CosmosSky);
  assert.equal(root.getAttribute("data-cosmos-mode"), "off");
});

test("the data-cosmos precision reaches the mounted sky as its precision attribute, like tiles", async () => {
  const {body} = await load(browser({config: {precision: "0.01", tiles: "/tiles"}}));
  const [sky] = body.children;
  assert.equal(sky.getAttribute("precision"), "0.01");
  assert.equal(sky.getAttribute("tiles"), "/tiles");
  const {body: plain} = await load(browser());
  assert.equal(plain.children[0].hasAttribute("precision"), false, "without the key the sky keeps the default");
});

test("a removed sky leaves neither its mode, its marks nor its colors on the document", async () => {
  const {body, root} = await load(browser());
  const [sky] = body.children;
  sky.setAttribute("mode", "colors");
  sky.refresh();
  assert.equal(root.getAttribute("data-cosmos-mode"), "colors");
  assert.ok(root.hasAttribute("data-cosmos-stage"));
  detach(body, sky);
  assert.deepEqual([...root.attributes.keys()].filter((name) => name.startsWith("data-cosmos-")), []);
  assert.deepEqual(document.adoptedStyleSheets.map(({text}) => text), [""]);
});

test("removing a replaced sky keeps the document state of the sky that remains", async () => {
  const {body, root, create} = await load(browser());
  const [old] = body.children;
  const replacement = create("cosmos-sky");
  replacement.setAttribute("mode", "colors");
  replacement.setAttribute("time", "2026-06-21T12:00:00Z");
  body.prepend(replacement);
  assert.equal(root.getAttribute("data-cosmos-mode"), "colors");
  detach(body, old);
  assert.equal(root.getAttribute("data-cosmos-mode"), "colors");
  assert.ok(root.hasAttribute("data-cosmos-stage"));
  assert.notEqual(document.adoptedStyleSheets[0].text, "");
});

function detach(body, sky) {
  body.children.splice(body.children.indexOf(sky), 1);
  sky.isConnected = false;
  sky.disconnectedCallback();
}

test("a page that already defined cosmos-sky keeps its own element and gets no second sky", async () => {
  const {body, reported} = await load(browser({predefined: true}));
  assert.deepEqual(reported.map(String), []);
  assert.equal(body.children.length, 0);
});

function find(node, localName) {
  if (node?.localName === localName) {
    return node;
  }
  for (const child of node?.children ?? []) {
    const found = find(child, localName);
    if (found) {
      return found;
    }
  }
  return null;
}
