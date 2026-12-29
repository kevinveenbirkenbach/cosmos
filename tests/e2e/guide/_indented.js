const CODE = 4;
const MARKER = /^ *(?:[-*+]|\d{1,9}[.)]) (?: {0,3}(?! )|(?= ))/;
const BREAK = /^ *(?:#{1,6}(?: |$)|([-*_])(?: *\1){2,} *$|=+ *$)/;

const columns = (line) => line.replace(/^[ \t]+/, (lead) => lead.replace(/ {4}| {0,3}\t/g, " ".repeat(CODE)));
const depthOf = (line) => line.search(/\S/);

class Reader {
  blocks = [];
  words = [];
  #bases = [0];
  #paragraph = false;
  #open = null;

  read(line, index) {
    if (line.trim()) {
      this.#visit(line, index);
      return;
    }
    this.#paragraph = false;
    this.#open?.lines.push("");
  }

  #visit(line, index) {
    const ends = BREAK.test(line);
    const [marker] = ends ? [] : line.match(MARKER) ?? [];
    const deep = this.#isDeep(depthOf(line), ends || marker);
    if (deep && !this.#paragraph) {
      this.#code(line, index);
    } else if (marker && !deep) {
      this.#enter(marker.length);
      this.#visit(" ".repeat(marker.length) + line.slice(marker.length), index);
    } else {
      this.#say(line, !ends);
    }
  }

  #isDeep(depth, interrupts) {
    if (!this.#paragraph || interrupts) {
      this.#bases = this.#bases.filter((base) => base <= depth);
    }
    return depth - this.#bases.at(-1) >= CODE;
  }

  #enter(base) {
    this.#bases.push(base);
    this.#paragraph = false;
    this.#open = null;
  }

  #say(line, paragraph) {
    this.words.push(line);
    this.#paragraph = paragraph;
    this.#open = null;
  }

  #code(line, index) {
    if (!this.#open) {
      this.#open = { line: index + 1, from: this.#bases.at(-1) + CODE, lines: [] };
      this.blocks.push(this.#open);
    }
    this.#open.lines.push(line.slice(this.#open.from));
  }
}

const indented = (text) => {
  const reader = new Reader();
  text.split("\n").forEach((line, index) => reader.read(columns(line), index));
  return {
    blocks: reader.blocks.map(({ line, lines }) => ({ language: "", code: `${lines.join("\n").trimEnd()}\n`, line })),
    words: reader.words.join("\n"),
  };
};

module.exports = { indented };
