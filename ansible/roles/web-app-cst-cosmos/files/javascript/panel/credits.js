// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element} from "../dom.js";

const SEPARATOR = " · ";
export const MAP_LINE = {text: "© OpenStreetMap contributors", href: "https://www.openstreetmap.org/copyright"};
const FAILED = "The credits could not be loaded. Close this section and open it again to retry.";

export function shown(credits, {landscape, skyline, map}) {
  const on = ["always", ...(landscape && skyline ? ["skyline"] : []), ...(landscape && map ? ["map"] : [])];
  return credits.filter(({layers}) => layers.some((layer) => on.includes(layer)));
}

function link(href, text, attributes) {
  return element("a", {href, target: "_blank", rel: "noopener noreferrer", ...attributes}, text);
}

export function showMapLine(root, on) {
  const line = root.querySelector(".map-line");
  if (!on) {
    line?.remove();
    return;
  }
  (line ? line : root.appendChild(link(MAP_LINE.href, MAP_LINE.text, {class: "map-line", popover: "manual", tabindex: "-1", translate: "no", dir: "ltr"}))).togglePopover?.(true);
}

function rights({people, remark, licence, licenceUrl}) {
  return [
    remark ? element("span", {}, remark) : element("span", {translate: "no"}, people), SEPARATOR,
    licenceUrl ? link(licenceUrl, licence, {}) : licence,
  ];
}

function credit(entry) {
  const {id, role, name, url, notices} = entry;
  return element("li", {"data-credit": id},
    element("strong", {}, role),
    link(url, name, {translate: "no"}), SEPARATOR,
    ...rights(entry),
    ...(notices ? [element("ul", {lang: "en", translate: "no"}, ...notices.map((notice) => element("li", {}, notice)))] : []));
}

function weatherCredit() {
  const {weather} = globalThis;
  const {credit: name, creditUrl: url, licence, licenceUrl} = (weather?.window !== weather && weather?.state) || {};
  return name && url && licence && licenceUrl ? [{id: "weather", role: "Weather", name, remark: "adapted", url, licence, licenceUrl}] : [];
}

function thanked({name, people, for: reason, url}) {
  return element("li", {}, link(url, name, {translate: "no"}), SEPARATOR, element("span", {translate: "no"}, people), SEPARATOR, reason);
}

export class CreditList {
  node;
  #loader;
  #body;
  #note = element("p", {role: "status"});
  #state = {landscape: false, skyline: false, map: false};
  #module = null;
  #loading = null;
  #ids = null;

  constructor(loader) {
    this.#loader = loader;
    this.#body = element("div", {});
    this.node = element("details", {class: "credits"}, element("summary", {}, "Credits"), this.#note, this.#body);
    this.node.addEventListener("toggle", () => {
      if (this.node.open) {
        this.#load();
        this.#render();
      }
    });
  }

  open() {
    this.node.open = true;
  }

  sync(state) {
    this.#state = state;
    this.#render();
  }

  #load() {
    if (this.#module || this.#loading) {
      return;
    }
    this.#loading = this.#loader().then((module) => {
      this.#module = module;
      this.#note.replaceChildren();
      this.#render();
    }, (error) => {
      console.warn("cosmos: the credits could not be loaded", error);
      this.#note.replaceChildren(FAILED);
    }).finally(() => {
      this.#loading = null;
    });
  }

  #render() {
    if (!this.#module) {
      return;
    }
    const entries = [...shown(this.#module.CREDITS, this.#state), ...weatherCredit()];
    const ids = entries.map(({id, url}) => `${id} ${url}`).join();
    if (ids === this.#ids) {
      return;
    }
    this.#ids = ids;
    this.#body.replaceChildren(
      element("ul", {}, ...entries.map(credit)),
      element("p", {}, "With thanks"),
      element("ul", {}, ...this.#module.THANKS.map(thanked)),
      element("p", {}, link(this.#module.NOTICE_URL, "All sources and notices", {class: "alone"})));
  }
}
