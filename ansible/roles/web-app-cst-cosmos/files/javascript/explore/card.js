// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {DATA} from "../upstream/data.js";
import {element, icon, keyed} from "../dom.js";
import {nameInk, overlaps} from "../layers.js";

export const RADIUS = {mouse: 16, pen: 16, touch: 24, keyboard: Infinity};
export const TAP = 5;
export const BRIGHT = 2.5;
export const LABEL = {gap: 6, height: 15};
export const PARALLAX = 0.010;
export const LIGHT_YEAR_PARSEC = 3.26156;
export const SPECTRAL = {O: "#9bb0ff", B: "#aabfff", A: "#cad7ff", F: "#f8f7ff", G: "#fff4ea", K: "#ffd2a1", M: "#ffcc6f"};
const FETCH = {credentials: "omit", referrerPolicy: "no-referrer", mode: "cors"};
const TEXT_LICENCE = "https://creativecommons.org/licenses/by-sa/4.0/";
const PICTURE_HOSTS = ["upload.wikimedia.org", "thumb.wikimedia.org"];
const UNREAD = "Wikipedia did not answer. Close this card and pick the star again to retry.";

export function reach(kind) {
  return kind in RADIUS ? RADIUS[kind] : RADIUS.mouse;
}

export function spectralColour(type) {
  const found = /[OBAFGKM]/.exec(type);
  return found ? SPECTRAL[found[0]] : "transparent";
}

export function nearest(points, x, y, radius) {
  let best = null;
  let gap = radius;
  for (const point of points) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= gap) {
      best = point;
      gap = distance;
    }
  }
  return best;
}

export function lightYears(parallax) {
  return parallax >= PARALLAX ? Number((LIGHT_YEAR_PARSEC / parallax).toPrecision(2)) : null;
}

export function language(tag) {
  const primary = String(tag).toLowerCase().split("-")[0];
  return /^[a-z]{2,3}$/.test(primary) ? primary : "en";
}

export function articleLink(lang, item) {
  return `https://www.wikidata.org/wiki/Special:GoToLinkedPage/${lang}wiki/${item}`;
}

export function labelled(point, names, always, picked) {
  return point.index === picked || (always && Boolean(names[point.index][0]) && point.mag <= BRIGHT);
}

export function paintLabels(paint, points, names, {always, picked, back}) {
  paint.font = "500 12px system-ui, sans-serif";
  paint.textAlign = "left";
  const boxes = [];
  const shown = points
    .filter((point) => labelled(point, names, always, picked))
    .sort((a, b) => Number(b.index === picked) - Number(a.index === picked) || a.mag - b.mag);
  for (const point of shown) {
    const [name, designation] = names[point.index];
    const text = name ? name : designation;
    const width = paint.measureText(text).width;
    const spots = [
      {x: point.x + LABEL.gap, y: point.y - LABEL.height - 1},
      {x: point.x + LABEL.gap, y: point.y + 2},
      {x: point.x - LABEL.gap - width, y: point.y - LABEL.height - 1},
      {x: point.x - LABEL.gap - width, y: point.y + 2},
    ].map((spot) => ({...spot, width, height: LABEL.height}));
    const open = spots.find((box) => !overlaps(box, boxes));
    const free = open === undefined && point.index === picked ? spots[0] : open;
    if (free) {
      paint.fillStyle = nameInk(back({x: free.x + width / 2, y: free.y + LABEL.height / 2}), 0.8);
      paint.fillText(text, free.x, free.y + LABEL.height - 3);
      boxes.push(free);
    }
  }
  return boxes;
}

export function clock(ms, lang) {
  return ms === null ? "not today" : new Intl.DateTimeFormat(lang, {hour: "2-digit", minute: "2-digit"}).format(ms);
}

async function json(url) {
  const response = await fetch(url, FETCH);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return response.json();
}

export async function summary(lang, item) {
  const site = `${lang}wiki`;
  const entity = await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=sitelinks&sitefilter=${site}&ids=${item}`);
  const title = entity.entities?.[item]?.sitelinks?.[site]?.title;
  if (!title) {
    return null;
  }
  const page = await json(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  const thumbnail = page.thumbnail?.source;
  const imagePage = typeof thumbnail === "string" ? filePage(thumbnail) : null;
  const picture = imagePage ? await json(pictureQuery(lang, imagePage)).then(pictureCredit, () => null) : null;
  return {title, text: typeof page.extract === "string" ? page.extract : "", image: picture ? thumbnail.split(/[?#]/)[0] : null, imagePage, picture};
}

export function pictureQuery(lang, imagePage) {
  const title = `File:${decoded(imagePage.split("File:")[1])}`;
  return `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist%7CAttribution%7CLicenseShortName&titles=${encodeURIComponent(title)}`;
}

function decoded(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function pictureCredit(answer) {
  const meta = Object.values(answer.query?.pages ?? {})[0]?.imageinfo?.[0]?.extmetadata;
  const licence = meta?.LicenseShortName?.value;
  return licence ? {author: [meta.Attribution, meta.Artist].find(Boolean)?.value ?? "", licence} : null;
}

function plain(html) {
  return new DOMParser().parseFromString(html, "text/html").body.textContent.trim();
}

export function filePage(source) {
  const url = new URL(source);
  const parts = url.pathname.split("/");
  const name = parts[3] === "thumb" ? parts[6] : parts[5];
  const trusted = url.protocol === "https:" && PICTURE_HOSTS.includes(url.hostname);
  return trusted && parts[1] === "wikipedia" && parts[2] === "commons" && name ? `https://commons.wikimedia.org/wiki/File:${name}` : null;
}

function credit(href, text, attributes = {}) {
  return element("a", {href, target: "_blank", rel: "noopener noreferrer", ...attributes}, text);
}

function fact(term, ...value) {
  return [element("dt", {}, term), element("dd", {}, ...value)];
}

function swatch(color) {
  const node = element("span", {class: "swatch", "aria-hidden": "true"});
  node.style.background = color;
  return node;
}

export class Names {
  list = null;
  failed = false;
  #load = null;
  #loaded;
  #told;

  constructor(loaded, told = null) {
    this.#loaded = loaded;
    this.#told = told;
  }

  load() {
    if (!this.#load) {
      this.#load = import("../upstream/names.js").then((module) => {
        this.list = module.NAMES;
        this.failed = false;
        this.#loaded();
        this.#told?.();
        return module.NAMES;
      }, (error) => {
        this.#load = null;
        this.failed = true;
        this.#told?.();
        console.warn("cosmos: star names failed to load", error);
        return null;
      });
    }
    return this.#load;
  }
}

export class StarCard {
  index = null;
  #root;
  #closed;
  #node = null;

  constructor(root, closed) {
    this.#root = root;
    this.#closed = closed;
  }

  open(point, names, {lang, wiki}) {
    const [name, designation, con, type, parallax, item] = names[point.index];
    const title = name ? name : designation;
    const distance = lightYears(parallax);
    const extra = element("div", {class: "summary", "aria-live": "polite"});
    this.#show(point, "Close the star card", title, [title],
      element("dl", {id: "facts"},
        ...(name ? fact("Designation", designation) : []),
        ...(con ? fact("Constellation", con) : []),
        ...fact("Magnitude", DATA.stars[point.index][2].toFixed(1)),
        ...(type ? fact("Spectral type", swatch(spectralColour(type)), type) : []),
        ...(distance ? fact("Distance", `about ${distance} light years`) : [])),
      ...(item ? [credit(articleLink(lang, item), "Read more on Wikipedia", {class: "alone"})] : []),
      extra);
    if (wiki && item) {
      summary(lang, item).then((found) => this.#fill(extra, found), () => extra.append(element("p", {}, UNREAD)));
    }
  }

  openPlanet(point, {label, color, mag, rise, set, path, lang}, toggle) {
    const draw = `Draw the path of ${label}`;
    const track = element("button", {type: "button", class: "path", title: draw, "aria-label": draw, "aria-pressed": String(path)}, icon("planetPaths"));
    track.addEventListener("click", () => track.setAttribute("aria-pressed", String(toggle())));
    this.#show(point, "Close the planet card", label, [swatch(`rgb(${color.join(" ")})`), label],
      element("dl", {id: "facts"},
        ...fact("Magnitude", mag.toFixed(1)),
        ...fact("Rises", clock(rise, lang)),
        ...fact("Sets", clock(set, lang))),
      keyed(track, "Path"));
  }

  openFailed(point, text) {
    this.#show(point, "Close the star card", "Star", ["Star"], element("p", {id: "facts"}, text));
  }

  #show(point, leave, label, heading, ...content) {
    this.#remove();
    const close = element("button", {type: "button", class: "close", title: leave, "aria-label": leave}, icon("close"));
    close.addEventListener("click", () => this.close());
    this.#node = element("section", {class: "panel card", role: "dialog", "aria-label": label, "aria-describedby": "facts"},
      element("header", {}, element("h2", {}, ...heading), close), ...content);
    this.index = point.index;
    this.#root.append(this.#node);
    this.follow([point]);
    close.focus({preventScroll: true});
  }

  follow(points) {
    const point = points.find((candidate) => candidate.index === this.index);
    if (this.#node && point) {
      this.#node.style.setProperty("--x", `${point.x}px`);
      this.#node.style.setProperty("--y", `${point.y}px`);
    }
  }

  close() {
    if (!this.#node) {
      return false;
    }
    this.#remove();
    this.#closed();
    return true;
  }

  #remove() {
    this.#node?.remove();
    this.#node = null;
    this.index = null;
  }

  #fill(extra, found) {
    if (!found || !extra.isConnected) {
      return;
    }
    const credits = element("p", {class: "credit"}, credit(TEXT_LICENCE, "Text: Wikipedia, CC BY-SA 4.0"));
    const picture = found.image && found.picture ? [element("img", {crossorigin: "anonymous", referrerpolicy: "no-referrer", loading: "lazy", src: found.image, alt: found.title})] : [];
    if (picture.length) {
      credits.append(" · ", credit(found.imagePage, `Picture: ${[plain(found.picture.author), found.picture.licence].filter(Boolean).join(", ")}`));
    }
    extra.append(element("p", {}, found.text), ...picture, credits);
  }
}
