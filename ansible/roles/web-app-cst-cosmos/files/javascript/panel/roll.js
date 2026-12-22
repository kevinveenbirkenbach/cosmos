// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element, icon, sheet} from "../dom.js";
import {DATA} from "../upstream/data.js";
import {AUTHOR, CRAWL, NOTICE_URL} from "../upstream/credits.js";
import {ROLL_CSS, ROLL_ICONS, rollStars, rollTiming} from "./crawl.js";
import {Fanfare, LEAD_MS, PHASES, SCORE, barMs} from "./fanfare.js";
import {PAN, Pan} from "./pan.js";

const TEXT = {roll: "Credits", sound: "Sound (M)", pause: "Pause", close: "Close (Esc)", title: "COSMOS", name: "cosmos", by: "by", notice: "Read the full notice"};
const STARFIELD = 1.6;
const CRAWL_END_TOP = 0.3;
const RATIO_CAP = 2;
const CRAWL_FADE = 0.94;

function drawn(name) {
  return element("svg", {viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false"}, ...ROLL_ICONS[name].map((d) => element("path", {d})));
}

function paintStars(canvas, ms, where) {
  const ratio = Math.min(devicePixelRatio, RATIO_CAP);
  const [width, height] = [innerWidth, innerHeight * STARFIELD];
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const paint = canvas.getContext("2d");
  paint.scale(ratio, ratio);
  paint.fillStyle = "#ffffff";
  for (const {x, y, radius, alpha} of rollStars(DATA.stars, ms, where, width, height)) {
    paint.globalAlpha = alpha;
    paint.beginPath();
    paint.arc(x, y, radius, 0, Math.PI * 2);
    paint.fill();
  }
  paint.globalAlpha = 1;
}

function travel(stage, plane) {
  const perspective = parseFloat(getComputedStyle(stage).perspective);
  const tilt = parseFloat(getComputedStyle(plane).rotate.replace(/^x\s+/, "")) * Math.PI / 180;
  const half = innerHeight / 2;
  const above = (0.5 - CRAWL_END_TOP) * innerHeight;
  const reach = Math.cos(tilt) * perspective - above * Math.sin(tilt);
  const beyond = reach > 0 ? perspective * (half + above) / reach : innerHeight * 4;
  return plane.offsetHeight + beyond;
}

function crawlText() {
  return element("article", {class: "plane", lang: "en"},
    element("h2", {}, element("span", {}, CRAWL.episode), element("span", {}, CRAWL.heading)),
    ...CRAWL.paragraphs.map((text) => element("p", {}, text)));
}

function focused() {
  const active = document.activeElement;
  const inner = active?.shadowRoot?.activeElement;
  return inner ? inner : active;
}

export function roll(sky) {
  const root = sky.shadowRoot;
  if (root.querySelector("dialog.roll")) {
    return;
  }
  const opener = focused();
  sky.close();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const time = sky.getAttribute("time");
  const ms = time ? Date.parse(time) : Date.now();
  const {latitude, longitude} = globalThis.cosmos.settings;
  const where = latitude === null || longitude === null ? null : {latitude, longitude};
  const styles = sheet(`${ROLL_CSS}\n.roll .earth { inline-size: min(${PAN.side * 100}vmin, ${PAN.cap}px); }`);
  const canvas = element("canvas", {class: "stars", "aria-hidden": "true"});
  const line = element("p", {class: "line", lang: "en"}, CRAWL.line);
  const title = element("div", {class: "title", lang: "en"}, element("cosmos-globe", {action: "none", ...(time ? {time} : {})}), element("span", {}, TEXT.title));
  const plane = crawlText();
  const stage = element("div", {class: "stage"}, plane);
  const pan = new Pan({time, author: AUTHOR, notice: NOTICE_URL, labels: TEXT});
  const button = (name, label, pressed, glyph) => element("button", {type: "button", class: name, title: label, "aria-label": label, ...(pressed === null ? {} : {"aria-pressed": String(pressed)})}, glyph);
  const sound = button("sound", TEXT.sound, true, drawn("sound"));
  const pause = button("pause", TEXT.pause, false, drawn("pause"));
  const close = button("close", TEXT.close, null, icon("close"));
  const scene = [line, title, stage, pan.node];
  const dialog = element("dialog", {class: still ? "roll still" : "roll", "aria-label": TEXT.roll, "data-sound": "off"},
    canvas, ...(still ? [element("div", {class: "column"}, ...scene)] : scene), element("div", {class: "controls"}, sound, pause, close));
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, styles];
  root.append(dialog);
  paintStars(canvas, ms, where);
  dialog.showModal();
  sound.focus();

  const timing = rollTiming(LEAD_MS, PHASES, barMs(SCORE));
  const animations = [];
  let crawl = null;
  if (still) {
    pan.rest();
  } else {
    const fade = (node, frames, span, fill) => animations.push(node.animate(frames, {...span, fill}));
    fade(dialog, [{opacity: 0}, {opacity: 1}], timing.dialog, "both");
    fade(canvas, [{opacity: 0}, {opacity: 1}], timing.stars, "both");
    fade(line, [{opacity: 0}, {opacity: 1, offset: 0.2}, {opacity: 1, offset: 0.8}, {opacity: 0}], timing.line, "both");
    animations.push(title.animate([{transform: "scale(1)", opacity: 1}, {transform: "scale(0.02)", opacity: 0}], {...timing.title, easing: "ease-in", fill: "forwards"}));
    crawl = plane.animate([{transform: "translateY(0px)", opacity: 1}, {opacity: 1, offset: CRAWL_FADE}, {transform: `translateY(${-travel(stage, plane)}px)`, opacity: 0}], {...timing.crawl, fill: "both"});
    animations.push(crawl);
    animations.push(...pan.animate(canvas, {...timing.pan, final: timing.final}));
  }
  const clock = () => (crawl ? crawl.currentTime : LEAD_MS);

  let wanted = true;
  let started = false;
  let paused = false;
  const fanfare = new Fanfare((audible) => {
    dialog.dataset.sound = audible ? "on" : "off";
    if (audible && !started) {
      started = true;
      fanfare.start((clock() - LEAD_MS) / 1000);
    }
  });
  const want = (on) => {
    wanted = on;
    sound.setAttribute("aria-pressed", String(on));
    fanfare.mute(!on);
    if (on && !paused && document.visibilityState !== "hidden") {
      fanfare.resume();
    }
  };
  if (!navigator.userActivation?.isActive) {
    want(false);
  }
  const hold = (on) => {
    animations.forEach((animation) => (on ? animation.pause() : animation.play()));
    if (on) {
      fanfare.pause();
    } else {
      fanfare.resume();
    }
  };
  const visibility = () => {
    if (!paused) {
      hold(document.visibilityState === "hidden");
    }
  };
  sound.addEventListener("click", () => want(!wanted));
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.setAttribute("aria-pressed", String(paused));
    hold(paused);
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", (event) => {
    if (event.code === "KeyM" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      want(!wanted);
    }
  });
  document.addEventListener("visibilitychange", visibility);
  dialog.addEventListener("close", () => {
    document.removeEventListener("visibilitychange", visibility);
    animations.forEach((animation) => animation.cancel());
    fanfare.close();
    dialog.remove();
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== styles);
    if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus();
    }
  }, {once: true});
}
