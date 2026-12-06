// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {julian, sidereal, horizontal, sun, moon, star, subsolar, hex, mix, css, luminance, contrast, skyAt, stage, starlight, textFor, tones, zonePlace, home, landAt, globePoint, daylight} from "./astro.js?v=463dc178c751";
import {element, skyElement, transparent} from "./dom.js?v=cde8637f2714";
import {CosmosGlobe} from "./globe.js?v=b63ea2128ead";
import {parseHotkey, pressed, skyAttributes, typing, readPrefs, prefsCookie} from "./prefs.js?v=c2ec8a5cf33c";
import {CosmosSky} from "./sky.js?v=71dff0fd1286";
import {pose, skyView, dragView, zoomView, lens, place} from "./view.js?v=73a5e4aeddd1";
export {DATA} from "./upstream/data.js?v=ba39b1a4bccc";
export {julian, sidereal, horizontal, sun, moon, star, subsolar, hex, mix, css, luminance, contrast, skyAt, stage, starlight, textFor, tones, zonePlace, home, landAt, globePoint, daylight};
export {skyAttributes, parseHotkey, pressed, typing, readPrefs, prefsCookie};
export {pose, skyView, dragView, zoomView, lens, place};
export {transparent, CosmosSky, CosmosGlobe};

function mount() {
  const script = document.querySelector("script[data-cosmos]");
  if (!script) {
    return;
  }
  const config = JSON.parse(script.dataset.cosmos || "{}");
  const attach = () => {
    if (!document.body || document.querySelector("cosmos-sky")) {
      return;
    }
    const sky = element("cosmos-sky", skyAttributes(config));
    sky.fallback = home(config);
    document.body.prepend(sky);
  };
  const bodyWatch = new MutationObserver(attach);
  let watched = null;
  const follow = () => {
    if (document.body !== watched) {
      bodyWatch.disconnect();
      watched = document.body;
      if (watched) {
        bodyWatch.observe(watched, {childList: true});
      }
    }
    attach();
  };
  new MutationObserver(follow).observe(document.documentElement, {childList: true});
  follow();
}

function wire() {
  globalThis.cosmos = {
    open: () => skyElement()?.open(),
    close: () => skyElement()?.close(),
    toggle: () => skyElement()?.toggle(),
    refresh: () => skyElement()?.refresh(),
    explore: () => skyElement()?.explore(),
    leave: () => skyElement()?.leave(),
    get settings() {
      return skyElement()?.settings ?? null;
    },
    set settings(value) {
      const sky = skyElement();
      if (sky) {
        sky.settings = value;
      }
    },
  };
  document.addEventListener("keydown", (event) => {
    const sky = skyElement();
    if (!sky || event.repeat || typing(event.composedPath()[0])) {
      return;
    }
    if (pressed(parseHotkey(sky.hotkey), event)) {
      event.preventDefault();
      sky.toggle();
    } else if (pressed(parseHotkey(sky.exploreHotkey), event)) {
      event.preventDefault();
      if (sky.exploring) {
        sky.leave();
      } else {
        sky.explore();
      }
    }
  });
  document.addEventListener("click", (event) => {
    if (event.composedPath().some((node) => node instanceof Element && node.hasAttribute("data-cosmos-open"))) {
      event.preventDefault();
      globalThis.cosmos.open();
    }
  });
  const byHash = () => {
    if (location.hash === "#cosmos") {
      globalThis.cosmos.open();
    } else if (location.hash === "#cosmos-explore") {
      globalThis.cosmos.explore();
    }
  };
  window.addEventListener("hashchange", byHash);
  customElements.define("cosmos-globe", CosmosGlobe);
  customElements.define("cosmos-sky", CosmosSky);
  mount();
  byHash();
}

if (globalThis.customElements && !customElements.get("cosmos-sky")) {
  wire();
}
