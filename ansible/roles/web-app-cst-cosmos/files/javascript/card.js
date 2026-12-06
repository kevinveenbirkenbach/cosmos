// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {DATA} from "./upstream/data.js?v=ba39b1a4bccc";
import {element, icon} from "./dom.js?v=cde8637f2714";
import {clamp} from "./math.js?v=33cbc5942ad2";

export const RADIUS = {mouse: 16, pen: 16, touch: 24, keyboard: Infinity};
export const TAP = 5;
export const BRIGHT = 2.5;
export const PARALLAX = 0.010;
export const LIGHT_YEAR_PARSEC = 3.26156;
export const SPECTRAL = {O: "#9bb0ff", B: "#aabfff", A: "#cad7ff", F: "#f8f7ff", G: "#fff4ea", K: "#ffd2a1", M: "#ffcc6f"};
const FETCH = {credentials: "omit", referrerPolicy: "no-referrer", mode: "cors"};
const TEXT_LICENCE = "https://creativecommons.org/licenses/by-sa/4.0/";
export const NAMES_CREDIT = ["Star names: IAU WGSN, CC BY 4.0", "https://www.iau.org/public/themes/naming_stars/"];

export function reach(kind) {
  return kind in RADIUS ? RADIUS[kind] : RADIUS.mouse;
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

export function paintLabels(paint, points, names, {always, picked}) {
  paint.font = "500 12px system-ui, sans-serif";
  paint.textAlign = "left";
  paint.fillStyle = "rgb(255 255 255 / 0.8)";
  for (const point of points) {
    if (labelled(point, names, always, picked)) {
      const [name, designation] = names[point.index];
      paint.fillText(name ? name : designation, point.x + 6, point.y - 4);
    }
  }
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
  const image = typeof thumbnail === "string" && new URL(thumbnail).hostname === "upload.wikimedia.org" ? thumbnail : null;
  return {title, text: typeof page.extract === "string" ? page.extract : "", image, imagePage: image ? filePage(image) : null};
}

export function filePage(source) {
  const parts = new URL(source).pathname.split("/");
  const name = parts[3] === "thumb" ? parts[6] : parts[5];
  if (parts[1] !== "wikipedia" || !/^[a-z-]+$/.test(parts[2] ?? "") || !name) {
    return null;
  }
  const host = parts[2] === "commons" ? "commons.wikimedia.org" : `${parts[2]}.wikipedia.org`;
  return `https://${host}/wiki/File:${name}`;
}

function credit(href, text) {
  return element("a", {href, target: "_blank", rel: "noopener noreferrer"}, text);
}

function fact(term, ...value) {
  return [element("dt", {}, term), element("dd", {}, ...value)];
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
    this.#remove();
    const [name, designation, con, type, , parallax, item] = names[point.index];
    const title = name ? name : designation;
    const distance = lightYears(parallax);
    const swatch = element("span", {class: "swatch", "aria-hidden": "true"});
    swatch.style.background = SPECTRAL[type.charAt(0)] ? SPECTRAL[type.charAt(0)] : "transparent";
    const close = element("button", {type: "button", class: "close", title: "Close the star card", "aria-label": "Close the star card"}, icon("close"));
    close.addEventListener("click", () => this.close());
    const extra = element("div", {class: "summary"});
    this.#node = element("section", {class: "panel card", role: "dialog", "aria-label": title},
      element("header", {}, element("h2", {}, title), close),
      element("dl", {},
        ...(name ? fact("Designation", designation) : []),
        ...(con ? fact("Constellation", con) : []),
        ...fact("Magnitude", DATA.stars[point.index][2].toFixed(1)),
        ...(type ? fact("Spectral type", swatch, type) : []),
        ...(distance ? fact("Distance", `about ${distance} light years`) : [])),
      ...(item ? [credit(articleLink(lang, item), "Read more on Wikipedia")] : []),
      extra);
    this.index = point.index;
    this.#root.append(this.#node);
    this.follow([point]);
    close.focus({preventScroll: true});
    if (wiki && item) {
      summary(lang, item).then((found) => this.#fill(extra, found), () => null);
    }
  }

  follow(points) {
    const point = points.find((candidate) => candidate.index === this.index);
    if (!this.#node || !point) {
      return;
    }
    const left = clamp(point.x + 14, 8, window.innerWidth - this.#node.offsetWidth - 8);
    const top = clamp(point.y + 14, 8, window.innerHeight - this.#node.offsetHeight - 8);
    this.#node.style.translate = `${left}px ${top}px`;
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
    extra.append(element("p", {}, found.text));
    const credits = element("p", {class: "credit"}, credit(TEXT_LICENCE, "Text: Wikipedia, CC BY-SA 4.0"));
    if (found.image && found.imagePage) {
      extra.append(element("img", {src: found.image, alt: found.title, referrerpolicy: "no-referrer", loading: "lazy"}));
      credits.append(" · ", credit(found.imagePage, "Picture: author and licence"));
    }
    extra.append(credits);
  }
}
