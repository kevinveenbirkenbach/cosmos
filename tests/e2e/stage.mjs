import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const out = new URL("../../build/e2e/", import.meta.url);
const tests = new URL("tests/", out);
const specs = new URL("../../ansible/roles/web-app-cst-cosmos/files/playwright/", import.meta.url);
const shims = new URL("shims/", import.meta.url);

rmSync(out, { recursive: true, force: true });
mkdirSync(tests, { recursive: true });
writeFileSync(new URL("package.json", out), '{ "type": "commonjs" }\n');
cpSync(specs, tests, { recursive: true });
for (const name of readdirSync(shims)) {
  cpSync(new URL(name, shims), new URL(name.replace(/\.cjs$/, ".js"), tests));
}
