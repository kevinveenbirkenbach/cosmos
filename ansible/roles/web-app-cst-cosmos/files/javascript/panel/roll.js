// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {Later, element, icon, lateFrom, sheet} from "../dom.js";
import {parseHotkey, pressed} from "../prefs.js";
import {DATA} from "../upstream/data.js";

const late = lateFrom(import.meta.url);
const TEXT = {roll: "Credits", sound: "Sound (M)", pause: "Pause", close: "Close (Esc)", title: "COSMOS", name: "cosmos", by: "by", notice: "Read the full notice"};
const SOUND_KEY = parseHotkey("m");
const CRAWL_END_TOP = 0.34;
const RATIO_CAP = 2;
const CRAWL_FADE = 0.94;

function drawn(states) {
  return element("svg", {viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false"}, ...Object.entries(states).map(([state, d]) => element("path", {class: state, d})));
}

function paintStars(canvas, starsIn) {
  const ratio = Math.min(devicePixelRatio, RATIO_CAP);
  const {clientWidth: width, clientHeight: height} = canvas;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const paint = canvas.getContext("2d");
  if (!paint) {
    return;
  }
  paint.scale(ratio, ratio);
  paint.fillStyle = "#ffffff";
  for (const {x, y, radius, alpha} of starsIn(width, height)) {
    paint.globalAlpha = alpha;
    paint.beginPath();
    paint.arc(x, y, radius, 0, Math.PI * 2);
    paint.fill();
  }
  paint.globalAlpha = 1;
}

function crawlFrames(space, plane) {
  const perspective = parseFloat(getComputedStyle(space).perspective);
  const tilt = parseFloat(getComputedStyle(plane).rotate.replace(/^x\s+/, "")) * Math.PI / 180;
  const above = (0.5 - CRAWL_END_TOP) * innerHeight;
  const beyond = perspective * (innerHeight / 2 + above) / (Math.cos(tilt) * perspective - above * Math.sin(tilt));
  return [{transform: "translateY(0px)", opacity: 1}, {opacity: 1, offset: CRAWL_FADE}, {transform: `translateY(${-(plane.offsetHeight + beyond)}px)`, opacity: 0}];
}

function crawlText({episode, heading, paragraphs}) {
  return element("article", {class: "plane", lang: "en"},
    element("h2", {}, element("span", {}, episode), element("span", {}, heading)),
    ...paragraphs.map((text) => element("p", {}, text)));
}

function focused() {
  const active = document.activeElement;
  const inner = active?.shadowRoot?.activeElement;
  return inner ? inner : active;
}

function build(still, time, kit) {
  const {AUTHOR, CRAWL, NOTICE_URL, Pan, ROLL_ICONS} = kit;
  const canvas = element("canvas", {class: "stars", "aria-hidden": "true"});
  const line = element("p", {class: "line", lang: "en"}, CRAWL.line);
  const title = element("div", {class: "title", lang: "en"}, element("cosmos-globe", {action: "none", ...(time ? {time} : {})}), element("span", {}, TEXT.title));
  const plane = crawlText(CRAWL);
  const space = element("div", {class: "space"}, plane);
  const stage = element("div", {class: "stage"}, space);
  const pan = new Pan({time, author: AUTHOR, notice: NOTICE_URL, labels: TEXT});
  const button = (name, state, glyph) => element("button", {type: "button", class: name, title: TEXT[name], "aria-label": TEXT[name], ...state}, glyph);
  const sound = button("sound", {"aria-pressed": "false", autofocus: ""}, drawn(ROLL_ICONS.sound));
  const pause = button("pause", {"aria-pressed": "false"}, drawn(ROLL_ICONS.pause));
  const close = button("close", {}, icon("close"));
  const scene = [line, title, stage, pan.node];
  const dialog = element("dialog", {class: still ? "roll still" : "roll", dir: "ltr", "aria-label": TEXT.roll, "data-sound": "off"},
    canvas, ...(still ? [element("div", {class: "column"}, ...scene)] : scene), element("div", {class: "controls"}, sound, pause, close));
  return {dialog, canvas, line, title, space, plane, pan, sound, pause, close};
}

function film(parts, kit) {
  const {dialog, canvas, line, title, plane, pan} = parts;
  const {LEAD_MS, PHASES, SCORE, barMs, rollTiming} = kit;
  const timing = rollTiming(LEAD_MS, PHASES, barMs(SCORE));
  const show = (node, frames, span) => node.animate(frames, {...span, fill: "both"});
  const crawl = show(plane, null, timing.crawl);
  const animations = [
    show(dialog, [{opacity: 0}, {opacity: 1}], timing.dialog),
    show(canvas, [{opacity: 0}, {opacity: 1}], timing.stars),
    show(line, [{opacity: 0}, {opacity: 1, offset: 0.2}, {opacity: 1, offset: 0.8}, {opacity: 0}], timing.line),
    title.animate([{transform: "scale(1)", opacity: 1}, {transform: "scale(0.02)", opacity: 0}], {...timing.title, easing: "ease-in", fill: "forwards"}),
    crawl,
    ...pan.animate(canvas, {...timing.pan, final: timing.final}),
  ];
  return {animations, crawl};
}

function isOn(button) {
  return button.getAttribute("aria-pressed") === "true";
}

function turn(button, on) {
  button.setAttribute("aria-pressed", String(on));
}

function music({dialog, sound, pause}, animations, kit) {
  let started = false;
  const fanfare = new kit.Fanfare((audible) => {
    dialog.dataset.sound = audible ? "on" : "off";
    if (!isOn(pause) && document.visibilityState !== "hidden") {
      turn(sound, audible);
    }
    if (audible && (animations.length || !started)) {
      started = true;
      const elapsed = Math.max(...animations.map(({currentTime}) => currentTime));
      fanfare.start(animations.length ? (elapsed - kit.LEAD_MS) / 1000 : 0);
    }
  });
  return fanfare;
}

function keyboard(dialog, flip, signal) {
  const keep = (event) => {
    if (event.target !== document.body && !event.composedPath().includes(dialog)) {
      return;
    }
    event.stopPropagation();
    if (event.type === "keydown" && !event.repeat && pressed(SOUND_KEY, event)) {
      event.preventDefault();
      flip();
    }
  };
  ["keydown", "keypress"].forEach((type) => window.addEventListener(type, keep, {signal, capture: true}));
}

function control(parts, animations, signal, kit) {
  const {dialog, sound, pause} = parts;
  const fanfare = music(parts, animations, kit);
  const want = (on) => {
    fanfare.mute(!on);
    if (isOn(pause)) {
      turn(sound, on);
    } else if (on) {
      fanfare.resume();
    }
  };
  const flip = () => want(!isOn(sound));
  const hold = (on) => {
    const held = animations.filter(({playState}) => playState === (on ? "running" : "paused"));
    held.forEach((animation) => (on ? animation.pause() : animation.play()));
    if (on) {
      fanfare.pause();
    } else {
      fanfare.resume();
    }
  };
  if (!navigator.userActivation?.hasBeenActive) {
    want(false);
  }
  if (document.visibilityState === "hidden") {
    hold(true);
  }
  sound.addEventListener("click", flip);
  pause.addEventListener("click", () => {
    if (!isOn(sound)) {
      fanfare.mute(true);
    }
    turn(pause, !isOn(pause));
    hold(isOn(pause));
  });
  document.addEventListener("visibilitychange", () => {
    if (!isOn(pause)) {
      hold(document.visibilityState === "hidden");
    }
  }, {signal});
  keyboard(dialog, flip, signal);
  signal.addEventListener("abort", () => {
    animations.forEach((animation) => animation.cancel());
    fanfare.close();
  });
}

const kitFiles = new Later("the credits roll", () => Promise.all([late("./crawl.js"), late("./fanfare.js"), late("./pan.js"), late("../upstream/credits.js")]).then((modules) => Object.assign({}, ...modules)));

export async function roll(sky) {
  const kit = await kitFiles.get();
  const root = sky.shadowRoot;
  if (!kit || !sky.isConnected || root.querySelector("dialog.roll")) {
    return;
  }
  const opener = focused();
  sky.close();
  const time = sky.getAttribute("time");
  const ms = time ? Date.parse(time) : Date.now();
  const {latitude, longitude} = globalThis.cosmos.settings;
  const where = latitude === null || longitude === null ? null : {latitude, longitude};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const styles = sheet(`${kit.ROLL_CSS}\n.roll .earth { inline-size: min(${kit.PAN.side * 100}vmin, ${kit.PAN.cap}px); }`);
  const parts = build(still, time, kit);
  const {dialog, canvas, space, plane, pan, close} = parts;
  const life = new AbortController();
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    life.abort();
    dialog.remove();
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== styles);
    if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus();
    }
  }, {once: true});
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, styles];
  root.append(dialog);
  dialog.showModal();

  const shown = still ? {animations: [], crawl: null} : film(parts, kit);
  const fit = () => {
    paintStars(canvas, (width, height) => kit.rollStars(DATA.stars, ms, where, width, height));
    shown.crawl?.effect.setKeyframes(crawlFrames(space, plane));
    pan.fit();
  };
  fit();
  window.addEventListener("resize", fit, {signal: life.signal});
  control(parts, shown.animations, life.signal, kit);
}
