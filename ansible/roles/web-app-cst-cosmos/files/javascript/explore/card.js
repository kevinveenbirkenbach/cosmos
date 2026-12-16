// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {DATA} from "../upstream/data.js";
import {element, icon} from "../dom.js";
import {clamp} from "../astro/math.js";
import {overlaps} from "../layers.js";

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
export const NAMES_CREDITS = [["Star names: IAU WGSN", "https://www.iau.org/WG280/WG280/Home.aspx"], ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"]];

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

function credit(href, text) {
  return element("a", {href, target: "_blank", rel: "noopener noreferrer"}, text);
}

function fact(term, ...value) {
  return [element("dt", {}, term), element("dd", {}, ...value)];
}

export class Credits {
  #root;
  #panelSource;
  #lines = [];
  #node = null;

  constructor(root, panelSource) {
    this.#root = root;
    this.#panelSource = panelSource;
  }

  render() {
    for (const node of [this.#node, this.#panelSource()]) {
      if (node) {
        node.textContent = "";
        node.append(...this.#lines.flatMap(([text, href], index) => [...(index ? [" · "] : []), credit(href, text)]));
        node.hidden = !this.#lines.length;
      }
    }
  }

  update(lines) {
    if (lines.length && !this.#node) {
      this.#node = this.#root.appendChild(element("p", {class: "credits"}));
    }
    if (lines.join() !== this.#lines.join()) {
      this.#lines = lines;
      this.render();
    }
  }
}

export class Names {
  list = null;
  #load = null;
  #loaded;

  constructor(loaded) {
    this.#loaded = loaded;
  }

  load() {
    if (!this.#load) {
      this.#load = import("../upstream/names.js").then((module) => {
        this.list = module.NAMES;
        this.#loaded();
        return module.NAMES;
      }, (error) => {
        this.#load = null;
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

  openPlanet(point, {label, color, mag, rise, set, path, lang}, toggle) {
    this.#remove();
    const swatch = element("span", {class: "swatch", "aria-hidden": "true"});
    swatch.style.background = `rgb(${color.join(" ")})`;
    const close = element("button", {type: "button", class: "close", title: "Close the planet card", "aria-label": "Close the planet card"}, icon("close"));
    close.addEventListener("click", () => this.close());
    const draw = `Draw the path of ${label}`;
    const track = element("button", {type: "button", class: "path", title: draw, "aria-label": draw, "aria-pressed": String(path)}, icon("planetPaths"));
    track.addEventListener("click", () => track.setAttribute("aria-pressed", String(toggle())));
    this.#node = element("section", {class: "panel card", role: "dialog", "aria-label": label},
      element("header", {}, element("h2", {}, swatch, label), close),
      element("dl", {},
        ...fact("Magnitude", mag.toFixed(1)),
        ...fact("Rises", clock(rise, lang)),
        ...fact("Sets", clock(set, lang))),
      track);
    this.index = point.index;
    this.#root.append(this.#node);
    this.follow([point]);
    close.focus({preventScroll: true});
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
    if (found.image && found.picture) {
      extra.append(element("img", {src: found.image, alt: found.title, referrerpolicy: "no-referrer", loading: "lazy"}));
      credits.append(" · ", credit(found.imagePage, `Picture: ${[plain(found.picture.author), found.picture.licence].filter(Boolean).join(", ")}`));
    }
    extra.append(credits);
  }
}
