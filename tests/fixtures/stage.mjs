import {browser, load} from "./browser.mjs";

const parents = new WeakMap();
const texts = new WeakMap();

function listening(target) {
  const heard = [];
  const at = (type, listener) => heard.findIndex((entry) => entry.type === type && entry.listener === listener);
  return Object.assign(target, {
    heard,
    addEventListener(type, listener, options) {
      if (at(type, listener) < 0) {
        heard.push({type, listener, scrolls: type === "wheel" && options?.passive !== false});
      }
      options?.signal?.addEventListener("abort", () => target.removeEventListener(type, listener));
    },
    removeEventListener: (type, listener) => heard.splice(at(type, listener), at(type, listener) < 0 ? 0 : 1),
  });
}

const topOf = (node) => (parents.has(node) ? topOf(parents.get(node)) : node);
const pathOf = (node) => (node ? [node, ...pathOf(parents.has(node) ? parents.get(node) : node.host)] : []);
const unseen = (node) => node.hidden === true || (node.hasAttribute("popover") && node.shown !== true);
const focusable = (node) => ["a", "button", "input", "summary"].includes(node.localName) || Number.isInteger(node.tabIndex);
const within = (node) => [node, ...node.children.filter((child) => typeof child !== "string").flatMap(within)];

/**
 * Args:
 *   selector: one of the forms the library asks for, a tag, a class or a tag with a class.
 */
function fits(node, selector) {
  const [tag, ...names] = selector.trim().split(".");
  const own = `${node.getAttribute("class")}`.split(" ");
  return (!tag || node.localName === tag) && names.every((name) => own.includes(name));
}

function touchable() {
  const {prototype} = globalThis.HTMLElement;
  const {attachShadow, prepend} = prototype;
  const adopt = (parent, nodes) => nodes.filter((node) => typeof node !== "string").forEach((node) => parents.set(node, parent));
  Object.defineProperties(prototype, {
    className: {get() {
      return this.getAttribute("class");
    }},
    textContent: {
      get() {
        return texts.has(this) ? texts.get(this) : this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
      },
      set(text) {
        texts.set(this, text);
      },
    },
  });
  Object.assign(prototype, {
    attachShadow(options) {
      const root = attachShadow.call(this, options);
      return Object.assign(root, {host: this, activeElement: null});
    },
    append(...nodes) {
      this.children.push(...nodes);
      adopt(this, nodes);
    },
    appendChild(node) {
      this.append(node);
      return node;
    },
    prepend(node) {
      adopt(this, [node]);
      prepend.call(this, node);
    },
    insertBefore(node, next) {
      this.children.splice(this.children.indexOf(next), 0, node);
      adopt(this, [node]);
      return node;
    },
    remove() {
      const parent = parents.get(this);
      if (parent) {
        parent.children.splice(parent.children.indexOf(this), 1);
        parents.delete(this);
      }
    },
    removeEventListener(type, listener) {
      this.listeners = this.listeners.filter(([name, run]) => name !== type || run !== listener);
    },
    closest(selectors) {
      return pathOf(this).find((node) => node.localName !== "" && selectors.split(",").some((selector) => fits(node, selector)));
    },
    contains(node) {
      return pathOf(node).includes(this);
    },
    getRootNode() {
      return topOf(this);
    },
    querySelector(selector) {
      return within(this).find((node) => node !== this && fits(node, selector)) || null;
    },
    querySelectorAll(selector) {
      return within(this).filter((node) => node !== this && fits(node, selector));
    },
    matches(selector) {
      return selector === ":popover-open" && this.shown === true;
    },
    showPopover() {
      this.shown = true;
      touch(this, "toggle", {newState: "open"});
    },
    hidePopover() {
      this.shown = false;
      touch(this, "toggle", {newState: "closed"});
    },
    focus() {
      if (!focusable(this) || !this.getClientRects().length) {
        return;
      }
      const top = topOf(this);
      if (top.host) {
        top.activeElement = this;
      }
      document.activeElement = top.host ? top.host : this;
    },
    blur() {
      document.activeElement = document.body;
    },
    getBoundingClientRect: () => ({}),
    getClientRects() {
      return pathOf(this).some(unseen) ? [] : [{}];
    },
  });
}

/**
 * Args:
 *   node: the element that is touched, or null for a key or a wheel over the empty page.
 *   type: the name of the event.
 *   values: what the event carries.
 *
 * Returns:
 *   the event, with prevented set once a listener kept the browser from its own answer.
 */
export function touch(node, type, values = {}) {
  const path = [...pathOf(node ? node : document.body)];
  let scrolls = false;
  const event = {
    type, key: "", code: "", altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, prevented: false, ...values, target: path[0],
    composedPath: () => path, stopPropagation() {}, preventDefault: () => (event.prevented = event.prevented || !scrolls),
  };
  path.flatMap((one) => one.listeners.filter(([name]) => name === type)).forEach(([, listener]) => listener(event));
  [document, window].flatMap(({heard}) => heard.filter((entry) => entry.type === type)).forEach((entry) => {
    ({scrolls} = entry);
    entry.listener(event);
  });
  return event;
}

/**
 * Args:
 *   holds: what the page shows once a file from the disk has arrived; asked again every millisecond, at most 2000 times.
 */
export async function until(holds) {
  for (let round = 0; round < 2000 && !holds(); round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}

/**
 * Args:
 *   options: those of browser().
 *
 * Returns:
 *   the stand-in page with elements that keep their place, their listeners and the focus; frames runs what waits for the next picture,
 *   ink holds every call to a canvas and backgrounds what the page paints behind its content.
 */
export async function stage(options = {}) {
  const page = browser(options);
  const waiting = [];
  const {recorder} = await import("./canvas.mjs");
  const ink = recorder();
  const backgrounds = new Map();
  touchable();
  listening(document);
  listening(window);
  document.activeElement = document.body;
  document.createElementNS = (namespaceURI, tag) => Object.assign(document.createElement(tag), {namespaceURI});
  const told = document.dispatchEvent;
  document.dispatchEvent = (event) => {
    told(event);
    document.heard.filter(({type}) => type === event.type).forEach(({listener}) => listener(event));
    return true;
  };
  Object.assign(window, {
    innerWidth: 1280, innerHeight: 720, requestAnimationFrame: (run) => waiting.push(run), cancelAnimationFrame: () => waiting.splice(0),
  });
  Object.assign(globalThis, {
    Element: globalThis.HTMLElement, getComputedStyle: (node) => ({backgroundImage: "none", backgroundColor: backgrounds.has(node) ? backgrounds.get(node) : "transparent", perspective: "400px", rotate: "x 55deg"}), matchMedia: () => ({matches: false}),
  });
  Object.assign(globalThis.HTMLElement.prototype, {getContext: () => ink.paint});
  return {...page, ink, backgrounds, frames: () => waiting.splice(0).forEach((run) => run())};
}

/**
 * Returns:
 *   every move an element of the page is told to make from now on, with the state the browser would name.
 */
export function moving() {
  const moves = [];
  Object.assign(globalThis.HTMLElement.prototype, {
    offsetHeight: 900, showModal() {},
    close() {
      touch(this, "close");
    },
    animate(frames) {
      const move = {node: this, frames, playState: "running", currentTime: 0};
      const turn = (playState) => () => (move.playState = playState);
      moves.push(Object.assign(move, {pause: turn("paused"), play: turn("running"), cancel: turn("idle"), effect: {setKeyframes: (next) => (move.frames = next)}}));
      return move;
    },
  });
  return moves;
}

/**
 * Args:
 *   options: those of browser().
 *
 * Returns:
 *   the page of stage() with its mounted sky, and button, which finds a button of the sky by its accessible name.
 */
export async function skyOn(options) {
  const page = await load(await stage(options));
  const [sky] = page.body.children;
  return {...page, sky, button: (name) => within(sky.shadowRoot).find((node) => node.localName === "button" && node.getAttribute("aria-label").startsWith(name))};
}
