const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { BERLIN, MOMENTS, FULL, sky, panelOpen, pin, settle, painted, box, recordCspViolations, cspViolations, watchProblems, pickStar } = require("../_cosmos");
const { PUBLIC, PLAIN, blocks, markup, declarations, ink, policies, strays, example, publish, styled, paper, visit, drawn, frozen, covered, prop, readable } = require("./_guide");

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="green"/></svg>';
const HOSTS = ["https://one.example.org", "https://two.example.org"];

const skies = (page) => page.evaluate(() => Array.from(document.querySelectorAll("cosmos-sky"), (node) => node.parentElement.localName));
const harbour = (page) => page.route(/\/harbour\.webp$/, (route) => route.fulfill({ contentType: "image/svg+xml", body: PICTURE }));
const ground = (page) =>
  page.evaluate(() => {
    const picture = document.querySelector('cosmos-sky > [slot="ground"]');
    if (!picture) {
      return null;
    }
    const { x, y, width, height } = picture.getBoundingClientRect();
    return { shown: picture.checkVisibility() && picture.complete && picture.naturalWidth > 0, box: [x, y, width, height] };
  });

test.describe("the examples of docs/embedding.md", () => {
  test("every code block is of one kind a test below runs", () => {
    expect(strays.map(({ line, code }) => `line ${line}: ${code}`)).toEqual([]);
    expect(blocks.length).toBeGreaterThan(0);
  });

  test("the public build and its element, copied into an empty page, draw one sky", async ({ page }) => {
    const problems = watchProblems(page);
    await visit(page, "", `${example("page")}<h1>Village library</h1>`);
    await drawn(page);
    expect(await skies(page)).toEqual(["body"]);
    expect(await covered(page)).toBe(false);
    expect(problems).toEqual([]);
  });

  test("the script tag of an app mounts one sky with its config, and switching it off holds on every host of the cookie domain", async ({ browser }) => {
    const code = example("app");
    const [, path] = code.match(/src="([^"?]*\/)cosmos\.js/);
    const context = await browser.newContext({ ignoreHTTPSErrors: true, timezoneId: "UTC" });
    const page = await context.newPage();
    await context.route(/^https:\/\/\w+\.example\.org\//, (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: paper('lang="en"', code, "<main>app</main>") }));
    for (const host of HOSTS) {
      await publish(page, `${host}${path}`);
    }
    await page.goto(`${HOSTS[0]}/`);
    await expect.poll(() => skies(page), { timeout: resolveTimeout(30_000) }).toEqual(["body"]);
    const settings = await page.evaluate(() => window.cosmos.settings);
    expect(settings.place, "a hidden timezone takes the zone of the deployment").toBe("default");
    expect([Math.round(settings.latitude), Math.round(settings.longitude)]).toEqual([53, 13]);
    expect(await context.cookies(), "a page load alone sets no cookie").toEqual([]);
    await page.evaluate(() => (window.cosmos.settings = { mode: "off" }));
    await expect.poll(() => context.cookies()).toEqual([expect.objectContaining({ name: "cosmos", value: "mode=off", domain: ".example.org", secure: true, sameSite: "Lax" })]);
    await page.goto(`${HOSTS[1]}/`);
    await expect(sky(page)).toHaveAttribute("data-mode", "off", { timeout: resolveTimeout(30_000) });
    await context.close();
  });

  test("the CSS for a page with a background of its own shows the sky, keeps text, links and boxes readable, and goes with the full mode and on paper", async ({ page }) => {
    const body = `${example("page")}<h1>Village library</h1><a href="#hours">Hours</a><article class="sky-box">New this month</article>`;
    await visit(page, styled(PLAIN), body);
    await expect(sky(page)).toHaveAttribute("data-mode", "full", { timeout: resolveTimeout(30_000) });
    expect(await covered(page), "without the CSS the page hides the sky").toBe(true);
    await visit(page, styled(`${PLAIN} ${example("background")} a { ${ink} }`), body);
    await drawn(page);
    expect(await covered(page)).toBe(false);
    for (const moment of Object.keys(MOMENTS)) {
      await frozen(page, moment);
      for (const text of ["h1", "a", "article"]) {
        expect(await readable(page, text), `${text} at ${moment}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(await page.locator("article").evaluate((node) => getComputedStyle(node).backgroundColor), "the box covers what is behind it").toBe(await prop(page, "--cosmos-sky-top"));
    }
    const asBefore = async () => {
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(page.locator("article")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(page.locator("article")).toHaveCSS("color", "rgb(34, 34, 34)");
    };
    await page.emulateMedia({ media: "print" });
    await expect(sky(page)).toBeHidden();
    await asBefore();
    await page.emulateMedia({ media: "screen" });
    await expect(sky(page)).toBeVisible();
    for (const mode of ["colors", "off"]) {
      await page.evaluate((value) => (window.cosmos.settings = { mode: value }), mode);
      await expect(sky(page)).toHaveAttribute("data-mode", mode);
      await asBefore();
    }
  });

  test("the picture of the layers example takes the place of the ground and fills the window", async ({ page }) => {
    await harbour(page);
    await visit(page, "", `${example("page")}${example("layer")}`);
    const { width, height } = page.viewportSize();
    await expect.poll(() => ground(page), { timeout: resolveTimeout(30_000) }).toEqual({ shown: true, box: [0, 0, width, height] });
  });

  test("every module the library loads carries the stamp of the release", async ({ page }) => {
    const loaded = [];
    page.on("request", (request) => loaded.push(request.url()));
    await visit(page, "", `${example("page")}<cosmos-globe id="g" size="128"></cosmos-globe>`);
    await drawn(page);
    await painted(page, "g");
    await page.evaluate(() => (window.cosmos.settings = { labels: "always", constellations: "on" }));
    await page.evaluate(() => window.cosmos.credits());
    await expect(sky(page).locator("dialog.roll")).toBeVisible({ timeout: resolveTimeout(30_000) });
    const inner = loaded.filter((url) => url.startsWith(PUBLIC) && url !== `${PUBLIC}cosmos.js`);
    expect(inner.length).toBeGreaterThan(10);
    expect(inner.filter((url) => !new URL(url).searchParams.get("v"))).toEqual([]);
  });

  test("beside a cosmos without slots the layers example adds nothing and fails nowhere", async ({ page }) => {
    const problems = watchProblems(page);
    await visit(page, "", `<cosmos-sky></cosmos-sky>${example("layer")}<script type="module">window.__ran = true;</script>`);
    await expect.poll(() => page.evaluate(() => window.__ran)).toBe(true);
    expect(await ground(page)).toBeNull();
    expect(problems).toEqual([]);
  });

  test("the CSS that reserves the box of a globe holds its place until the globe is there", async ({ page }) => {
    await visit(page, styled(example("reserve")), '<p>Sky <cosmos-globe id="g" size="text">🌍</cosmos-globe><span id="next">next</span></p>');
    const places = async () => Promise.all(["#g", "#next"].map((id) => box(page, id)));
    const before = await places();
    await page.evaluate((library) => import(library), FULL);
    await painted(page, "g");
    const after = await places();
    before.forEach((was, index) => {
      expect(Math.abs(after[index].x - was.x) + Math.abs(after[index].y - was.y) + Math.abs(after[index].width - was.width)).toBeLessThanOrEqual(0.05);
    });
  });

  test("every piece of markup in the text makes one button that opens the settings", async ({ page }) => {
    expect(markup.length).toBeGreaterThan(0);
    for (const code of markup) {
      await visit(page, "", `${example("page")}${code}`);
      const button = page.getByRole("button", { name: "Sky", exact: true });
      await drawn(page);
      await expect(button).toHaveCount(1);
      await button.click();
      expect(await panelOpen(page)).toBe(true);
    }
  });

  test("every style in the text stands something inside a layer on the horizon", async ({ page }) => {
    expect(declarations.length).toBeGreaterThan(0);
    for (const code of declarations) {
      await visit(page, "", example("page"));
      await frozen(page, "noon");
      await page.evaluate((style) => document.querySelector("cosmos-sky").insertAdjacentHTML("beforeend", `<div slot="near"><i id="ship" style="${style}; inline-size: 9px; block-size: 9px"></i></div>`), code);
      for (const view of [{}, { azimuth: "90", altitude: "20", fov: "120" }]) {
        await pin(page, view);
        await settle(page);
        const { foot, horizon } = await page.evaluate(() => ({ foot: document.getElementById("ship").getBoundingClientRect().bottom, horizon: document.querySelector("cosmos-sky").view.horizon * innerHeight }));
        expect(Math.abs(foot - horizon)).toBeLessThanOrEqual(1);
      }
    }
  });
});

test.describe("the content policies of docs/embedding.md", () => {
  const named = (directive) => policies.filter((policy) => policy.startsWith(`${directive} `)).join("; ");
  const WIKIMEDIA = /^https:\/\/(www\.wikidata\.org|\w+\.wikipedia\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//;

  test("each of them belongs to a directive a test below puts into a page", () => {
    expect([...new Set(policies.map((policy) => policy.split(" ")[0]))].sort()).toEqual(["connect-src", "img-src", "script-src"]);
  });

  test("under the policy for the public build and nothing else the sky, a globe, the panel, its credits and the roll break no rule", async ({ page }) => {
    await recordCspViolations(page);
    const problems = watchProblems(page);
    await visit(page, "", `${example("page")}<cosmos-globe id="g" size="128"></cosmos-globe>`, { "Content-Security-Policy": `default-src 'none'; img-src data:; ${named("script-src")}` });
    await drawn(page);
    await painted(page, "g");
    await page.evaluate(() => (window.cosmos.settings = { labels: "always", constellations: "on", planets: "on" }));
    await page.evaluate(() => window.cosmos.open());
    await sky(page).locator("details.credits > summary").click();
    await expect(sky(page).locator("li[data-credit]")).not.toHaveCount(0);
    await page.evaluate(() => window.cosmos.credits());
    await expect(sky(page).locator("dialog.roll")).toBeVisible({ timeout: resolveTimeout(30_000) });
    expect(await cspViolations(page)).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("under the policies for the Wikipedia card its summary and picture arrive, and both are asked without cookie and referrer", async ({ page }) => {
    await page.context().addCookies(["https://www.wikidata.org", "https://en.wikipedia.org", "https://upload.wikimedia.org"].map((url) => ({ name: "session", value: "1", url, secure: true, sameSite: "None" })));
    await recordCspViolations(page);
    const asked = [];
    await page.route(WIKIMEDIA, async (route) => {
      const url = new URL(route.request().url());
      const { cookie, referer } = await route.request().allHeaders();
      asked.push({ host: url.hostname, cookie, referer });
      if (url.hostname.endsWith(".wikimedia.org")) {
        return route.fulfill({ contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: PICTURE });
      }
      const item = url.searchParams.get("ids");
      const known = { imageinfo: [{ extmetadata: { Artist: { value: "Ann" }, LicenseShortName: { value: "CC0" } } }] };
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: item ? { entities: { [item]: { sitelinks: { enwiki: { title: "Star" } } } } } : url.search ? { query: { pages: { 1: known } } } : { extract: "A star.", thumbnail: { source: "https://upload.wikimedia.org/wikipedia/commons/a/af/Star.svg" } },
      });
    });
    await visit(page, "", example("page"), { "Content-Security-Policy": `default-src 'none'; ${named("script-src")}; ${named("connect-src")}; ${named("img-src")} data:` });
    await drawn(page);
    await pin(page, { ...BERLIN, time: MOMENTS.night });
    await page.evaluate(() => (window.cosmos.settings = { labels: "click", wiki: "on" }));
    await pickStar(page);
    const card = sky(page).locator(".card .summary");
    await expect(card).toContainText("A star.");
    await card.locator("img").scrollIntoViewIfNeeded();
    await expect.poll(() => card.locator("img").evaluate((node) => node.naturalWidth)).toBeGreaterThan(0);
    expect(new Set(asked.map(({ host }) => host))).toEqual(new Set(["www.wikidata.org", "en.wikipedia.org", "upload.wikimedia.org"]));
    expect(asked.filter(({ cookie, referer }) => cookie || referer)).toEqual([]);
    expect(await cspViolations(page)).toEqual([]);
  });
});
