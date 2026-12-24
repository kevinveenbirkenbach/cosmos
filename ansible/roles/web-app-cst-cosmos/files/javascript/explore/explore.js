// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {TAP} from "./card.js";
import {EXPLORE, dragView, zoomView} from "../view.js";

const NAMED = {role: "application", "aria-label": "Sky: the arrow keys turn it, plus and minus zoom, Enter names the star in the middle, Escape leaves"};
const TURNS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]};

export class Explorer {
  view;
  #host;
  #hooks;
  #pointers = new Map();
  #tap = null;
  #named;

  constructor(host, start, hooks) {
    this.#host = host;
    this.#hooks = hooks;
    this.view = dragView({...EXPLORE, azimuth: start.azimuth, altitude: Math.max(start.altitude, 10)}, 0, 0, 1, hooks.horizon());
    this.#named = Object.keys(NAMED).filter((name) => !host.hasAttribute(name));
    this.#named.forEach((name) => host.setAttribute(name, NAMED[name]));
    host.addEventListener("pointerdown", this.#down);
    host.addEventListener("pointermove", this.#move);
    host.addEventListener("pointerup", this.#up);
    host.addEventListener("pointercancel", this.#up);
    host.addEventListener("wheel", this.#wheel, {passive: false});
    document.addEventListener("keydown", this.#key);
  }

  stop() {
    this.#pointers.clear();
    this.#named.forEach((name) => this.#host.removeAttribute(name));
    this.#host.removeEventListener("pointerdown", this.#down);
    this.#host.removeEventListener("pointermove", this.#move);
    this.#host.removeEventListener("pointerup", this.#up);
    this.#host.removeEventListener("pointercancel", this.#up);
    this.#host.removeEventListener("wheel", this.#wheel);
    document.removeEventListener("keydown", this.#key);
  }

  clamp(horizon) {
    this.view = dragView(this.view, 0, 0, 1, horizon);
  }

  #turn(next) {
    this.view = next;
    this.#hooks.steer();
  }

  #down = (event) => {
    if (event.composedPath()[0]?.closest?.("a, button, .panel")) {
      return;
    }
    this.#host.setPointerCapture?.(event.pointerId);
    this.#pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    this.#tap = this.#pointers.size === 1 ? {id: event.pointerId, x: event.clientX, y: event.clientY} : null;
  };

  #move = (event) => {
    const last = this.#pointers.get(event.pointerId);
    if (!last) {
      return;
    }
    if (this.#tap && Math.hypot(event.clientX - this.#tap.x, event.clientY - this.#tap.y) > TAP) {
      this.#tap = null;
    }
    const spread = () => [...this.#pointers.values()].reduce((first, point) => Math.hypot(point.x - first.x, point.y - first.y));
    if (this.#pointers.size === 2) {
      const before = spread();
      this.#pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
      const after = spread();
      if (before > 0 && after > 0) {
        this.#turn(zoomView(this.view, before / after));
      }
      return;
    }
    this.#pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    this.#turn(dragView(this.view, event.clientX - last.x, event.clientY - last.y, window.innerHeight / this.view.fov, this.#hooks.horizon()));
  };

  #up = (event) => {
    this.#pointers.delete(event.pointerId);
    if (event.type === "pointerup" && this.#tap?.id === event.pointerId) {
      this.#hooks.tap(event.clientX, event.clientY, event.pointerType);
    }
    this.#tap = null;
  };

  #wheel = (event) => {
    const over = event.composedPath()[0]?.closest?.(".panel");
    if (over && over.scrollHeight > over.clientHeight) {
      return;
    }
    event.preventDefault();
    this.#turn(zoomView(this.view, EXPLORE.zoom ** Math.sign(event.deltaY)));
  };

  #key = (event) => {
    if (event.key === "Escape" && !this.#hooks.busy()) {
      event.preventDefault();
      this.#hooks.leave();
      return;
    }
    if (TURNS[event.key]) {
      event.preventDefault();
      const [right, up] = TURNS[event.key];
      this.#turn(dragView(this.view, -right * EXPLORE.step, up * EXPLORE.step, 1, this.#hooks.horizon()));
      return;
    }
    if (event.key === "Enter" && event.composedPath()[0] === this.#host) {
      event.preventDefault();
      this.#hooks.tap(window.innerWidth / 2, window.innerHeight * this.view.anchor, "keyboard");
      return;
    }
    if (event.key === "+" || event.key === "-") {
      event.preventDefault();
      this.#turn(zoomView(this.view, event.key === "+" ? 1 / EXPLORE.zoom : EXPLORE.zoom));
    }
  };
}
