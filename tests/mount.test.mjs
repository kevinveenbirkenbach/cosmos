import {test} from "node:test";
import assert from "node:assert/strict";
import {browser, load, loadEntries} from "./fixtures/browser.mjs";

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
  await sky.open();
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

test("globe.mjs alone defines cosmos-globe and nothing else: no sky, no window.cosmos, no cookie", async () => {
  const {body, reported} = await loadEntries(browser(), ["globe.mjs"]);
  assert.deepEqual(reported.map(String), []);
  assert.equal(typeof customElements.get("cosmos-globe"), "function");
  assert.equal(customElements.get("cosmos-sky"), undefined);
  assert.equal(globalThis.cosmos, undefined);
  assert.equal(document.cookie, "");
  assert.equal(body.children.length, 0);
});

test("globe.mjs and cosmos.mjs in either order define both elements once and mount one sky", async () => {
  for (const order of [["globe.mjs", "cosmos.mjs"], ["cosmos.mjs", "globe.mjs"]]) {
    const {body, reported, library} = await loadEntries(browser(), order);
    assert.deepEqual(reported.map(String), [], order.join(" then "));
    assert.equal(customElements.get("cosmos-globe"), library.CosmosGlobe, order.join(" then "));
    assert.equal(customElements.get("cosmos-sky"), library.CosmosSky, order.join(" then "));
    assert.equal(body.children.filter((node) => node.localName === "cosmos-sky").length, 1, order.join(" then "));
  }
});

test("a globe is a settings button while a sky exists and decorative once the sky is gone", async () => {
  const {body, create} = await load(browser());
  const [sky] = body.children;
  const globe = create("cosmos-globe");
  body.prepend(globe);
  assert.equal(globe.getAttribute("role"), "button");
  assert.equal(globe.getAttribute("tabindex"), "0");
  assert.equal(globe.getAttribute("aria-label"), "Cosmos settings (Alt+Shift+C)");
  assert.equal(globe.getAttribute("title"), "Cosmos settings (Alt+Shift+C)");
  assert.equal(globe.hasAttribute("aria-hidden"), false);
  detach(body, sky);
  assert.deepEqual(["role", "tabindex", "title", "aria-label"].map((name) => globe.hasAttribute(name)), [false, false, false, false]);
  assert.equal(globe.getAttribute("aria-hidden"), "true");
});

test("the name of a globe follows the hotkey the page sets later", async () => {
  const {body, create} = await load(browser());
  const [sky] = body.children;
  const names = {settings: create("cosmos-globe"), explore: create("cosmos-globe")};
  for (const [action, globe] of Object.entries(names)) {
    globe.setAttribute("action", action);
    body.prepend(globe);
  }
  for (const [attribute, keys] of [["hotkey", "ctrl+alt+k"], ["explore-hotkey", "ctrl+alt+l"]]) {
    sky.setAttribute(attribute, keys);
    sky.attributeChangedCallback(attribute);
  }
  assert.match(names.settings.getAttribute("aria-label"), /\(Ctrl\+Alt\+K\)$/);
  assert.match(names.explore.getAttribute("aria-label"), /\(Ctrl\+Alt\+L\)$/);
});

test("with a fixed time the sky still looks at its page again within a minute", async () => {
  const {body, root} = await load(browser());
  const [sky] = body.children;
  const asked = [];
  window.setTimeout = (again, delay) => asked.push({again, delay});
  sky.setAttribute("mode", "colors");
  sky.setAttribute("time", "2026-06-21T12:00:00Z");
  sky.refresh();
  const [{again, delay}] = asked;
  assert.ok(delay > 0 && delay <= 60_050, `${delay} ms`);
  const noon = root.getAttribute("data-cosmos-stage");
  root.removeAttribute("data-cosmos-stage");
  again();
  assert.equal(root.getAttribute("data-cosmos-stage"), noon);
  assert.equal(asked.length, 2, "and again a minute later");
});

test("in a frame that may not touch cookies the sky mounts and keeps a choice while the page lives", async () => {
  const page = browser();
  const refuse = () => {
    throw new Error("SecurityError: The document is sandboxed and lacks the 'allow-same-origin' flag.");
  };
  Object.defineProperty(document, "cookie", {get: refuse, set: refuse});
  const {body, root, reported} = await load(page);
  assert.deepEqual(reported.map(String), []);
  const [sky] = body.children;
  assert.equal(root.getAttribute("data-cosmos-mode"), "off");
  sky.settings = {mode: "colors"};
  assert.equal(root.getAttribute("data-cosmos-mode"), "colors");
  assert.ok(root.hasAttribute("data-cosmos-stage"));
});

test("a globe keeps the role and tabindex its page gave it", async () => {
  const {body, create} = await load(browser());
  const globe = create("cosmos-globe");
  globe.setAttribute("role", "img");
  globe.setAttribute("tabindex", "-1");
  body.prepend(globe);
  const [, sky] = body.children;
  detach(body, sky);
  assert.deepEqual([globe.getAttribute("role"), globe.getAttribute("tabindex")], ["img", "-1"]);
});

test("on a page with globe.mjs alone a globe without action is decorative", async () => {
  const {body, create} = await loadEntries(browser(), ["globe.mjs"]);
  const globe = create("cosmos-globe");
  body.prepend(globe);
  assert.equal(globe.getAttribute("aria-hidden"), "true");
  assert.equal(globe.hasAttribute("role"), false);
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
