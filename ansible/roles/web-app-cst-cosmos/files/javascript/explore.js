// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {EXPLORE, dragView, zoomView} from "./view.js?v=bea3923a9449";

const TURNS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]};

export class Explorer {
  view;
  #host;
  #hooks;
  #pointers = new Map();

  constructor(host, start, hooks) {
    this.#host = host;
    this.#hooks = hooks;
    this.view = dragView({...EXPLORE, azimuth: start.azimuth, altitude: Math.max(start.altitude, 10)}, 0, 0, 1, hooks.horizon());
    host.addEventListener("pointerdown", this.#down);
    host.addEventListener("pointermove", this.#move);
    host.addEventListener("pointerup", this.#up);
    host.addEventListener("pointercancel", this.#up);
    host.addEventListener("wheel", this.#wheel, {passive: false});
    document.addEventListener("keydown", this.#key);
  }

  stop() {
    this.#pointers.clear();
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
    if (event.composedPath()[0]?.closest?.("button")) {
      return;
    }
    this.#host.setPointerCapture?.(event.pointerId);
    this.#pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
  };

  #move = (event) => {
    const last = this.#pointers.get(event.pointerId);
    if (!last) {
      return;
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
  };

  #wheel = (event) => {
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
    if (event.key === "+" || event.key === "-") {
      event.preventDefault();
      this.#turn(zoomView(this.view, event.key === "+" ? 1 / EXPLORE.zoom : EXPLORE.zoom));
    }
  };
}
