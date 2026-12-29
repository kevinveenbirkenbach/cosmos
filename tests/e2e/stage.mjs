import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";

const out = new URL("build/", import.meta.url);
const tests = new URL("tests/", out);
const specs = new URL("../../ansible/roles/web-app-cst-cosmos/tests/e2e/playwright/", import.meta.url);
const shims = new URL("shims/", import.meta.url);
const guide = new URL("guide/", import.meta.url);
const runner = new URL("runner/", import.meta.url);

rmSync(out, { recursive: true, force: true });
mkdirSync(tests, { recursive: true });
cpSync(specs, tests, { recursive: true });
cpSync(guide, new URL("guide/", tests), { recursive: true });
cpSync(runner, new URL("runner/", tests), { recursive: true });
cpSync(new URL("../../docs/embedding.md", import.meta.url), new URL("guide/embedding.md", tests));
for (const name of readdirSync(shims)) {
  cpSync(new URL(name, shims), new URL(name.replace(/\.cjs$/, ".js"), tests));
}
