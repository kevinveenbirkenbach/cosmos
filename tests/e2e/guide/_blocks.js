const { basename } = require("node:path");
const { indented } = require("./_indented");

const READER = basename(__filename);
const FENCE = /^( *)```(\w*)\n([\s\S]*?)^\1```$/gm;
const EXAMPLES = {
  app: ({ language, code }) => language === "html" && code.includes("data-cosmos="),
  page: ({ language, code }) => language === "html" && code.includes("<cosmos-sky>"),
  background: ({ language, code }) => language === "css" && code.includes("data-cosmos-mode"),
  layer: ({ language, code }) => language === "html" && code.includes("insertAdjacentHTML"),
  reserve: ({ language, code }) => language === "css" && code.includes(":not(:defined)"),
};

const read = (text) => {
  const fenced = [...text.matchAll(FENCE)].map(({ 1: indent, 2: language, 3: code, index }) => ({
    language,
    code: code.replaceAll(new RegExp(`^${indent}`, "gm"), ""),
    line: text.slice(0, index).split("\n").length,
  }));
  const loose = indented(text.replaceAll(FENCE, (block, indent) => `${indent}#${"\n".repeat(block.split("\n").length - 1)}`));
  const blocks = [...fenced, ...loose.blocks].sort((one, other) => one.line - other.line);
  const spans = [...loose.words.matchAll(/`([^`\n]+)`/g)].map(([, code]) => code);
  const lists = spans.filter((code) => /^\{\w+(, \w+)*\}$/.test(code)).map((code) => code.slice(1, -1).split(", "));
  const guards = spans.filter((code) => /^window\.cosmos.*\.explore$/.test(code));
  const fences = text.split("\n").filter((line) => /^ *(```|~~~)/.test(line)).length;
  if (fences !== 2 * fenced.length || lists.length !== 3 || guards.length !== 1) {
    throw new Error(`docs/embedding.md: ${fences} fence lines for ${fenced.length} blocks, ${lists.length} lists of keys, ${guards.length} guards for explore; ${READER} reads blocks of the form \`\`\`js, three lists and one guard`);
  }
  return {
    blocks,
    lists,
    guards,
    markup: spans.filter((code) => code.includes("</")),
    declarations: spans.filter((code) => /^[a-z-]+: .+; [a-z-]+: /.test(code)),
    ink: spans.find((code) => /^color: [^;]+$/.test(code)),
    policies: spans.filter((code) => /^[a-z]+-src \S/.test(code)),
    strays: blocks.filter((block) => Object.values(EXAMPLES).filter((holds) => holds(block)).length !== 1),
    example: (name) => {
      const [found, ...more] = blocks.filter(EXAMPLES[name]);
      if (!found || more.length) {
        throw new Error(`docs/embedding.md holds ${found ? "more than one example" : "no example"} of the kind ${name}; change EXAMPLES in ${READER} with it`);
      }
      return found.code;
    },
  };
};

module.exports = { EXAMPLES, read };
