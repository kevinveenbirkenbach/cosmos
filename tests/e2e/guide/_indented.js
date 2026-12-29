const CODE = 4;
const MARKER = /^ *(?:[-*+]|\d{1,9}[.)]) (?: {0,3}(?! )|(?= ))/;
const BREAK = /^ *(?:#{1,6}(?: |$)|([-*_])(?: *\1){2,} *$|=+ *$)/;
const TABBED = /^((?: |(?:[-*+]|\d{1,9}[.)])(?=[ \t]))*)\t/;

const columns = (line) => {
  const [tabbed, lead] = line.match(TABBED) ?? [];
  return tabbed ? columns(lead.padEnd((Math.floor(lead.length / CODE) + 1) * CODE) + line.slice(tabbed.length)) : line;
};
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
    const depth = depthOf(line);
    const deep = depth - this.#bases.findLast((base) => base <= depth) >= CODE;
    const ends = !deep && BREAK.test(line);
    const [marker] = deep || ends ? [] : line.match(MARKER) ?? [];
    if (!this.#paragraph || ends || marker) {
      this.#bases = this.#bases.filter((base) => base <= depth);
    }
    if (deep && !this.#paragraph) {
      this.#code(line, index);
    } else if (marker) {
      this.#enter(marker.length);
      this.#visit(" ".repeat(marker.length) + line.slice(marker.length), index);
    } else {
      this.#say(line, !ends);
    }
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
