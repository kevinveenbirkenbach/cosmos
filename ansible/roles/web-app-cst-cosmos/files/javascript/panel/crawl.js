// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {star} from "../astro/astro.js";
import {glow} from "../layers.js";
import {lens, place} from "../view.js";

export const ROLL = {ink: "#f6c945", line: "rgb(150 190 255)", tilt: 55, portraitTilt: 45, words: 190};

export const ROLL_ICONS = {
  sound: {always: "M2 6h2.5L8 3v10L4.5 10H2Z", on: "M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.5 6.5 0 0 1 0 9", off: "M10.5 6l4 4M14.5 6l-4 4"},
  pause: {on: "M5 3l8 5-8 5Z", off: "M5 3v10M11 3v10"},
};

const FADE_MS = 600;
const STARS_MS = 3000;
const BACKDROP = {fov: 90, anchor: 0.5, square: true, altitude: 45};

export const ROLL_CSS = `
dialog.roll { position: fixed; inset: 0; pointer-events: auto; inline-size: 100vw; block-size: 100dvh; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; background: #000; color: ${ROLL.ink}; overflow: hidden; font-family: system-ui, sans-serif; }
dialog.roll::backdrop { background: #000; }
.roll canvas.stars { position: absolute; inset-inline: 0; inset-block-start: 0; inline-size: 100%; block-size: 160%; }
.roll p.line { position: absolute; inset: 0; margin: auto; block-size: max-content; max-inline-size: 36rem; padding: 0 1rem; text-align: center; font-weight: 400; font-size: clamp(1rem, 3vw, 1.6rem); color: ${ROLL.line}; }
.roll div.title { position: absolute; inset: 0; margin: auto; inline-size: max-content; block-size: max-content; opacity: 0; display: flex; flex-direction: column; align-items: center; gap: 1rem; }
.roll div.title cosmos-globe { --cosmos-globe-size: min(30vmin, 240px); }
.roll div.title span { font-weight: 800; letter-spacing: 0.3em; font-size: min(14vw, 9rem); line-height: 1; }
.roll div.stage { position: absolute; inset: 0; overflow: hidden; mask-image: linear-gradient(to bottom, transparent, #000 35%); }
.roll div.space { position: absolute; inset: 0; perspective: max(20rem, 40dvh); transform-style: preserve-3d; }
.roll article.plane { position: absolute; inset-block-start: 100%; inset-inline-start: 0; inset-inline-end: 0; margin-inline: auto; inline-size: max(36rem, 72dvh); max-inline-size: 86vw; transform-origin: 50% 0; rotate: x ${ROLL.tilt}deg; text-align: justify; hyphens: auto; font-weight: 700; font-size: clamp(1.3rem, 7vw, max(3.2rem, 6.4dvh)); line-height: 1.3; }
.roll article.plane h2 { margin: 0 0 1em; text-align: center; font-size: 1em; font-weight: 700; }
.roll article.plane h2 span { display: block; }
.roll article.plane p { margin: 0 0 1em; }
.roll .earth { position: absolute; inset-block-start: 0; inset-inline-start: 0; aspect-ratio: 1; }
.roll .earth cosmos-globe { inline-size: 100%; block-size: 100%; }
.roll .author { position: absolute; inset-block-end: 100%; inset-inline: -50%; padding-block-end: 1rem; text-align: center; color: ${ROLL.ink}; }
.roll .author p { margin: 0.2em 0; }
.roll .author .name { font-weight: 800; letter-spacing: 0.3em; font-size: 1.6rem; }
.roll .author a { color: ${ROLL.line}; }
.roll div.controls { position: absolute; inset-block-start: 0; inset-inline-end: 0; display: flex; gap: 0.25rem; z-index: 1; }
.roll div.controls button { inline-size: 2.75rem; block-size: 2.75rem; margin: 0; padding: 0.6rem; border: 0; border-radius: 0.5rem; background: rgb(0 0 0 / 0.5); color: ${ROLL.line}; cursor: pointer; outline-offset: -3px; }
.roll div.controls button[aria-pressed="true"] { color: ${ROLL.ink}; }
.roll button[aria-pressed="true"] path.off, .roll button[aria-pressed="false"] path.on { display: none; }
.roll div.controls svg { inline-size: 100%; block-size: 100%; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.roll div.controls button.close { border-start-end-radius: 0; }
@media (orientation: portrait) { .roll article.plane { max-inline-size: 94vw; rotate: x ${ROLL.portraitTilt}deg; } }
.roll.still { overflow-y: auto; }
.roll.still div.column { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3rem; padding: 4rem 1rem; }
.roll.still canvas.stars { position: fixed; block-size: 100%; }
.roll.still div.controls { position: fixed; background: #000; }
.roll.still p.line, .roll.still div.title, .roll.still article.plane, .roll.still .earth { position: relative; inset: auto; margin: 0 auto; transform: none; rotate: none; }
.roll.still article.plane { text-align: start; }
.roll.still div.stage, .roll.still div.space { position: static; overflow: visible; perspective: none; transform-style: flat; mask-image: none; }
.roll.still .earth { margin-block-start: 8rem; }
.roll.still div.title { opacity: 1; }
`;

export function crawlWords(crawl) {
  return [crawl.episode, crawl.heading, ...crawl.paragraphs].join(" ").split(/\s+/).filter(Boolean).length;
}

export function rollTiming(lead, phases, bar) {
  const span = ([first, last]) => ({delay: lead + (first - phases.title[0]) * bar, duration: (last - first + 1) * bar});
  return {
    dialog: {delay: 0, duration: FADE_MS},
    stars: {delay: FADE_MS, duration: STARS_MS - FADE_MS},
    line: {delay: STARS_MS, duration: lead - STARS_MS},
    title: span(phases.title),
    crawl: span(phases.crawl),
    pan: span(phases.pan),
    final: span(phases.final),
  };
}

export function rollStars(stars, ms, where, width, height) {
  if (!where) {
    return [];
  }
  const sight = lens({...BACKDROP, azimuth: where.latitude >= 0 ? 180 : 0}, width, height);
  return stars.flatMap((entry) => {
    const spot = star(entry, ms, where.latitude, where.longitude);
    const point = place(sight, spot.alt, spot.az);
    if (Math.abs(point.lon) > 90 || point.x < 0 || point.x > width || point.y < 0 || point.y > height) {
      return [];
    }
    return [{x: point.x, y: point.y, ...glow(spot.mag)}];
  });
}
