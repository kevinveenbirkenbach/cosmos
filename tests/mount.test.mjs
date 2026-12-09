import {test} from "node:test";
import assert from "node:assert/strict";

const LIBRARY = new URL("../ansible/roles/web-app-cst-cosmos/files/javascript/cosmos.mjs", import.meta.url).href;
let loads = 0;

function browser({legacyPolyfill = false, predefined = false} = {}) {
  const registry = new Map();
  const reported = [];

  class HTMLElement {
    constructor() {
      this.localName = [...registry].find(([, entry]) => entry.ctor === new.target)?.[0] ?? "";
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.isConnected = false;
    }

    setAttribute(name, value) {
      this.attributes.set(name, String(value));
    }

    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    }

    hasAttribute(name) {
      return this.attributes.has(name);
    }

    removeAttribute(name) {
      this.attributes.delete(name);
    }

    toggleAttribute(name, force) {
      if (force) {
        this.setAttribute(name, "");
      } else {
        this.removeAttribute(name);
      }
    }

    attachShadow() {
      this.shadowRoot = new HTMLElement();
      return this.shadowRoot;
    }

    append(...nodes) {
      this.children.push(...nodes);
    }

    prepend(node) {
      this.children.unshift(node);
      node.isConnected = true;
      try {
        registry.get(node.localName)?.connected?.call(node);
      } catch (error) {
        reported.push(error);
      }
    }

    matches() {
      return false;
    }

    showPopover() {}

    hidePopover() {}

    addEventListener() {}

    removeEventListener() {}

    focus() {}
  }

  const customElements = {
    define(name, ctor) {
      registry.set(name, {ctor, connected: ctor.prototype.connectedCallback});
    },
    get(name) {
      return registry.get(name)?.ctor;
    },
  };
  const native = (tag) => {
    const Defined = customElements.get(tag);
    if (Defined) {
      return new Defined();
    }
    const node = new HTMLElement();
    node.localName = tag;
    return node;
  };
  const polyfilled = (tag) => {
    const node = native(tag);
    if (tag.indexOf("-") >= 0) {
      Object.setPrototypeOf(node, HTMLElement.prototype);
    }
    return node;
  };
  const body = native("body");
  const root = native("html");
  const script = {dataset: {cosmos: JSON.stringify({mode: "off"})}};
  const document = {
    body,
    documentElement: root,
    cookie: "",
    adoptedStyleSheets: [],
    visibilityState: "visible",
    activeElement: null,
    createElement: legacyPolyfill ? polyfilled : native,
    createElementNS: (namespace, tag) => native(tag),
    querySelector(selector) {
      if (selector === "script[data-cosmos]") {
        return script;
      }
      return body.children.find((node) => node.localName === selector) ?? null;
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };
  const window = {addEventListener() {}, removeEventListener() {}, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}};
  window.top = window;
  class CSSStyleSheet {
    replaceSync(text) {
      this.text = text;
    }
  }
  class MutationObserver {
    observe() {}

    disconnect() {}
  }
  Object.assign(globalThis, {HTMLElement, customElements, document, window, CSSStyleSheet, MutationObserver, location: {hash: "", protocol: "https:"}});
  Object.defineProperty(globalThis, "localStorage", {value: {getItem: () => null, setItem() {}, removeItem() {}}, configurable: true, writable: true});
  if (predefined) {
    customElements.define("cosmos-sky", class extends HTMLElement {});
  }
  return {body, root, reported, create: document.createElement};
}

async function load(page) {
  loads += 1;
  const library = await import(`${LIBRARY}?mount-${loads}`);
  await new Promise((settle) => setImmediate(settle));
  return {...page, library};
}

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
