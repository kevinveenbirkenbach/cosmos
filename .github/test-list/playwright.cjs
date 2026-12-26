const {writeFileSync} = require("node:fs");
const {relative} = require("node:path");

const RESULTS = {passed: "pass", skipped: "skip", failed: "fail", timedOut: "fail", interrupted: "fail"};

const browserOf = (test) => {
  const {name} = test.parent.project();
  if (!name) {
    throw new Error(`the project of ${test.title} has no name; give every project in playwright.config.cjs the name of its browser`);
  }
  return name;
};

class TestList {
  constructor(options) {
    if (!options?.outputFile) {
      throw new Error("outputFile is not set; pass it beside the reporter in playwright.config.cjs");
    }
    this.outputFile = options.outputFile;
    this.lines = new Map();
  }

  onTestEnd(test, result) {
    if (!(result.status in RESULTS)) {
      throw new Error(`unknown Playwright test status ${result.status}; add it to RESULTS`);
    }
    this.lines.set(test, `${RESULTS[result.status]} [${browserOf(test)}] ${relative(process.cwd(), test.location.file)} > ${test.title}\n`);
  }

  onEnd() {
    writeFileSync(this.outputFile, [...this.lines.values()].sort().join(""));
  }

  printsToStdio() {
    return false;
  }
}

module.exports = TestList;
