// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element} from "./dom.js";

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
        node.append(...this.#lines.flatMap(([text, href], index) => [...(index ? [" · "] : []), element("a", {href, target: "_blank", rel: "noopener noreferrer"}, text)]));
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
