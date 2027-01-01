const { createServer } = require("node:http");
const { gzipSync } = require("node:zlib");
const { test: base, expect } = require("@playwright/test");
const { byBrowser, byHelper, keepLibrary } = require("../_library");

const SKY = "/js/sky.js?v=1";
const titled = (name) => `document.title = ${JSON.stringify(name)};`;
const html = (...sources) => `<!DOCTYPE html><title>none</title>${sources.map((source) => `<script type="module" src="${source}"></script>`).join("")}`;

const test = base.extend({
  site: async ({ browser }, use) => {
    const asked = [];
    const answers = new Map();
    const server = createServer(({ url }, response) => {
      asked.push(url);
      if (!answers.has(url)) {
        response.writeHead(404).end();
        return;
      }
      const { status, type, body, lost } = answers.get(url);
      if (lost) {
        answers.set(url, { status, type, body });
        response.destroy();
        return;
      }
      response.writeHead(status, { "content-type": type, "content-encoding": "gzip", "access-control-allow-origin": "*" });
      if (body === null) {
        response.flushHeaders();
        return;
      }
      response.end(gzipSync(body));
    });
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const script = (url, status, body) => answers.set(url, { status, type: "text/javascript", body });
    const page = (...sources) => answers.set("/", { status: 200, type: "text/html", body: html(...sources) });
    const loseOnce = (url) => answers.set(url, { ...answers.get(url), lost: true });
    const guest = async (load) => {
      const context = await browser.newContext();
      return (await keepLibrary(context, [`${origin}/js/`], load(context.request))).newPage();
    };
    const enter = (visitor) => visitor.goto(`${origin}/`, { waitUntil: "commit" });
    const visit = async (load) => {
      const visitor = await guest(load);
      await enter(visitor);
      return visitor;
    };
    const calls = (url) => asked.filter((entry) => entry === url).length;
    await use({ script, page, loseOnce, guest, enter, visit, calls });
    server.closeAllConnections();
    server.close();
  },
});

const served = () => byBrowser;

const untilKept = (site, url) =>
  expect
    .poll(async () => {
      const before = site.calls(url);
      await expect(await site.visit(served)).not.toHaveTitle("none");
      return site.calls(url) - before;
    })
    .toBe(0);

test("a worker answers a file of the library from the copy its browser loaded, and asks for another version", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 200, titled("first"));
  await untilKept(site, SKY);
  site.script(SKY, 200, titled("changed on the server"));
  await expect(await site.visit(served)).toHaveTitle("first");
  site.page("/js/sky.js?v=2");
  site.script("/js/sky.js?v=2", 200, titled("second"));
  await expect(await site.visit(served)).toHaveTitle("second");
});

test("an answer that is no success reaches every page and is not kept", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 503, titled("refused"));
  for (const calls of [1, 2]) {
    const visitor = await site.visit(served);
    await visitor.waitForLoadState();
    await expect(visitor).toHaveTitle("none");
    expect(site.calls(SKY)).toBe(calls);
  }
  site.script(SKY, 200, titled("back"));
  await expect(await site.visit(served)).toHaveTitle("back");
});

test("a file that a test replaces in its own page is not kept for the others", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 200, titled("served"));
  const replaced = await site.guest(served);
  await replaced.route(/sky\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: titled("replaced") }));
  await site.enter(replaced);
  await expect(replaced).toHaveTitle("replaced");
  await untilKept(site, SKY);
  await expect(await site.visit(served)).toHaveTitle("served");
});

test("a context that closes while a file of the library is still on its way ends without an error", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 200, null);
  for (const calls of [1, 2]) {
    const visitor = await site.visit(served);
    await expect.poll(() => site.calls(SKY)).toBe(calls);
    await visitor.context().close();
  }
});

const askingAgain = (request) =>
  byHelper((context, url) => context.fetch(url).catch(() => context.fetch(url)), request);

test("over Tor a file whose connection was lost still reaches the page, and is kept for the next one", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 200, titled("carried"));
  site.loseOnce(SKY);
  await expect(await site.visit(askingAgain)).toHaveTitle("carried");
  await expect
    .poll(async () => {
      const before = site.calls(SKY);
      await expect(await site.visit(askingAgain)).toHaveTitle("carried");
      return site.calls(SKY) - before;
    })
    .toBe(0);
});

test("over Tor a context that closes while a file is still on its way ends without an error", async ({ site }) => {
  site.page(SKY);
  site.script(SKY, 200, null);
  const visitor = await site.visit(askingAgain);
  await expect.poll(() => site.calls(SKY)).toBe(1);
  await visitor.context().close();
});

test("pages, and files that are no script or lie beside the library, always come through the network", async ({ site }) => {
  const others = ["/js/light.mjs", "/other/sky.js"];
  site.page(...others);
  others.forEach((url) => site.script(url, 200, titled(url)));
  for (const calls of [1, 2, 3]) {
    await (await site.visit(served)).waitForLoadState();
    expect([site.calls("/"), ...others.map(site.calls)]).toEqual([calls, calls, calls]);
  }
});
