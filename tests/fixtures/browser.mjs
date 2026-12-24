const LIBRARY = new URL("../../ansible/roles/web-app-cst-cosmos/files/javascript/", import.meta.url);
let loads = 0;

/**
 * Args:
 *   legacyPolyfill: document.createElement behaves like webcomponents-lite 0.7.
 *   predefined: the page defines its own cosmos-sky before the library loads.
 *   config: keys of the data-cosmos script on top of mode "off".
 *   gps: coordinates the granted geolocation reports, or null for a browser without geolocation.
 *
 * Returns:
 *   body, root, reported (errors thrown on connect), events (every dispatched cosmos event), create.
 */
export function browser({legacyPolyfill = false, predefined = false, config = {}, gps = null} = {}) {
  const registry = new Map();
  const reported = [];
  const events = [];

  class HTMLElement {
    constructor() {
      this.localName = [...registry].find(([, entry]) => entry.ctor === new.target)?.[0] ?? "";
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.listeners = [];
      this.isConnected = false;
    }

    get style() {
      return {setProperty() {}};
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

    assignedElements() {
      return [];
    }

    matches() {
      return false;
    }

    querySelector() {
      return null;
    }

    showPopover() {}

    hidePopover() {}

    addEventListener(type, listener) {
      this.listeners.push([type, listener]);
    }

    removeEventListener() {}

    focus() {}

    remove() {}

    animate() {
      return {cancel() {}};
    }
  }

  const customElements = {
    define(name, ctor) {
      if (registry.has(name)) {
        throw new Error(`NotSupportedError: "${name}" has already been defined`);
      }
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
  const script = {dataset: {cosmos: JSON.stringify({mode: "off", ...config})}};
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
    dispatchEvent(event) {
      events.push(event);
    },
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
  const located = gps ? {
    permissions: {query: () => Promise.resolve({state: "granted"})},
    geolocation: {getCurrentPosition: (success) => success({coords: gps})},
  } : {};
  Object.assign(globalThis, {HTMLElement, customElements, document, window, CSSStyleSheet, MutationObserver, location: {hash: "", protocol: "https:"}});
  delete globalThis.cosmos;
  Object.defineProperty(globalThis, "localStorage", {value: {getItem: () => null, setItem() {}, removeItem() {}}, configurable: true, writable: true});
  Object.defineProperty(globalThis, "navigator", {value: located, configurable: true, writable: true});
  if (predefined) {
    customElements.define("cosmos-sky", class extends HTMLElement {});
  }
  return {body, root, reported, events, create: document.createElement};
}

/**
 * Args:
 *   page: the stub browser of browser().
 *   entries: the entry modules the page loads, in this order.
 *
 * Returns:
 *   the page with library, the module of cosmos.mjs or null when the page loads only other entries.
 */
export async function loadEntries(page, entries) {
  loads += 1;
  let library = null;
  for (const entry of entries) {
    const module = await import(`${new URL(entry, LIBRARY).href}?mount-${loads}`);
    library = entry === "cosmos.mjs" ? module : library;
  }
  await new Promise((settle) => setImmediate(settle));
  return {...page, library};
}

/**
 * Args:
 *   page: the stub browser of browser().
 *
 * Returns:
 *   the page after loading cosmos.mjs, with library set to its module.
 */
export function load(page) {
  return loadEntries(page, ["cosmos.mjs"]);
}
