// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {signed, wrap} from "../astro/math.js";
import {sensorsGranted} from "../dom.js";
import {pose} from "../view.js";

const EASE = 0.25;

export class Phone {
  #on = false;
  #view = null;
  #turned;

  constructor(turned) {
    this.#turned = turned;
  }

  get on() {
    return this.#on;
  }

  get view() {
    return this.#view;
  }

  get able() {
    return "DeviceOrientationEvent" in window && matchMedia("(pointer: coarse) and (prefers-reduced-motion: no-preference)").matches && window.top === window;
  }

  sync(wanted, shown, connected) {
    const able = this.able && shown && wanted !== "off";
    const allowed = able && wanted !== "on" ? sensorsGranted() : Promise.resolve(able);
    return allowed.then((on) => this.follow(on && connected()));
  }

  async permitted() {
    if (this.#on || typeof DeviceOrientationEvent === "undefined" || typeof DeviceOrientationEvent.requestPermission !== "function") {
      return true;
    }
    return (await DeviceOrientationEvent.requestPermission().catch(() => "denied")) === "granted";
  }

  follow(on) {
    const name = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.removeEventListener(name, this.#turn);
    this.#on = on;
    if (on) {
      window.addEventListener(name, this.#turn);
    } else if (this.#view) {
      this.#view = null;
      this.#turned();
    }
  }

  #turn = (event) => {
    if (!this.able) {
      this.follow(false);
      return;
    }
    if (event.alpha === null || event.beta === null || event.gamma === null) {
      return;
    }
    const last = this.#view;
    const next = pose(event.alpha, event.beta, event.gamma, event.webkitCompassHeading);
    this.#view = last ? {azimuth: wrap(last.azimuth + signed(next.azimuth - last.azimuth) * EASE), altitude: last.altitude + (next.altitude - last.altitude) * EASE} : next;
    this.#turned();
  };
}
