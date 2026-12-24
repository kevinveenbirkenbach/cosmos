const { test, expect } = require("@playwright/test");
const { resolveTimeout } = require("../timeouts");
const { sky, panelOpen, settle, watchProblems } = require("../_cosmos");
const { PLAIN, ALL_MARKS, guards, example, styled, visitAs, visit, drawn, marks, frozen, prop, readable } = require("./_guide");

const THREE = [1, 2, 3];
const exploring = (page) => page.evaluate(() => window.cosmos.settings?.explore);
const dialogOpen = (page) => page.evaluate(() => document.getElementById("search").open);
const press = (page, init) => page.evaluate((keys) => document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, altKey: true, shiftKey: true, ...keys })), init);
const loaded = (page) => expect.poll(() => page.evaluate(() => Boolean(window.cosmos)), { timeout: resolveTimeout(30_000) }).toBe(true);

const [SCRIPT] = example("page").split("\n").filter((line) => line.startsWith("<script"));
const OWN_CSS = styled(`${PLAIN} ${example("background")}`);
const ROUTER = `<nav><a href="#/home">Home</a> <a href="#/sky">Sky page</a></nav><main></main><script>
const routes = { "#/sky": '<cosmos-sky></cosmos-sky><h1>Sky</h1><button data-cosmos-open>Settings</button>' };
const render = () => { document.querySelector("main").innerHTML = routes[location.hash] || "<h1>Home</h1>"; };
addEventListener("hashchange", render);
render();
</script>`;
const DIALOG = `<h1>مكتبة القرية</h1><button id="open">ابحث</button><dialog id="search"><form method="dialog"><input id="query"><button id="done">إغلاق</button></form></dialog><script>
const search = document.getElementById("search");
document.getElementById("open").addEventListener("click", () => search.showModal());
addEventListener("keydown", (event) => {
  if (event.key === "/" && !${guards[0]}) {
    event.preventDefault();
    search.showModal();
  }
});
</script>`;

const framed = async (page, attributes) => {
  await visit(page, OWN_CSS, `${example("page")}<h1>Inner</h1>`);
  await page.evaluate((values) => {
    const frame = Object.assign(document.createElement("iframe"), values, { src: location.href });
    document.body.replaceChildren(frame);
  }, attributes);
  await expect.poll(() => page.frames().length).toBe(2);
  const frame = page.frames()[1];
  await expect(frame.locator("html")).toHaveAttribute("data-cosmos-mode", "colors", { timeout: resolveTimeout(30_000) });
  expect(await prop(frame, "--cosmos-sky-top")).toMatch(/^rgb/);
  return frame;
};

test.describe("the page of somebody who has read only the guide", () => {
  test("an app that mounts and removes the sky three times has one sky, one answer to each key and nothing left after it", async ({ page }) => {
    const problems = watchProblems(page);
    await visit(page, `${SCRIPT}${OWN_CSS}`, ROUTER);
    await loaded(page);
    await page.evaluate(() => {
      window.__heard = [];
      for (const name of ["cosmos:open", "cosmos:close", "cosmos:credits"]) {
        document.addEventListener(name, () => window.__heard.push(name));
      }
    });
    const heard = () => page.evaluate(() => window.__heard.splice(0));
    for (const visitNumber of THREE) {
      await page.getByRole("link", { name: "Sky page" }).click();
      await expect(page.locator("cosmos-sky")).toHaveCount(1);
      await drawn(page);
      expect(await marks(page)).toEqual(ALL_MARKS);
      expect(await page.evaluate(() => document.adoptedStyleSheets.length), `style sheets at visit ${visitNumber}`).toBe(1);
      await page.keyboard.press("Alt+Shift+KeyC");
      await expect.poll(heard).toEqual(["cosmos:open"]);
      await page.keyboard.press("Alt+Shift+KeyC");
      await expect.poll(heard).toEqual(["cosmos:close"]);
      if (visitNumber === 3) {
        await page.getByRole("button", { name: "Settings", exact: true }).click();
        await expect.poll(heard).toEqual(["cosmos:open"]);
      }
      await page.evaluate(() => (location.hash = "#/home"));
      await expect(page.locator("cosmos-sky")).toHaveCount(0);
      expect(await marks(page)).toEqual([]);
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(page.locator("h1")).toHaveCSS("color", "rgb(34, 34, 34)");
    }
    await heard();
    const answers = await page.evaluate(() => [...["open", "close", "toggle", "refresh", "explore", "leave", "credits"].map((name) => window.cosmos[name]()), window.cosmos.settings]);
    expect(answers).toEqual([...Array(7).fill(undefined), null]);
    await page.keyboard.press("Alt+Shift+KeyC");
    await page.keyboard.press("Alt+Shift+KeyX");
    await settle(page);
    expect(await heard()).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("inside a frame the same page gets the colours, keeps its own background and draws only while the visitor explores", async ({ page }) => {
    const frame = await framed(page, {});
    await expect(frame.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    const layer = () => frame.evaluate(() => ({ shown: document.getElementById("guest").checkVisibility(), canvases: document.querySelector("cosmos-sky").shadowRoot.querySelectorAll("canvas").length }));
    await frame.evaluate(() => document.querySelector("cosmos-sky").insertAdjacentHTML("beforeend", '<div id="guest" slot="near"></div>'));
    expect(await layer()).toEqual({ shown: false, canvases: 0 });
    await frame.evaluate(() => window.cosmos.explore());
    await expect.poll(layer).toEqual({ shown: true, canvases: 1 });
    await frame.evaluate(() => window.cosmos.leave());
    expect((await layer()).shown).toBe(false);
  });

  test("in a sandboxed frame that may not touch cookies the page still gets the colours, and a choice holds while the frame lives", async ({ page }) => {
    const frame = await framed(page, { sandbox: "allow-scripts" });
    await frame.evaluate(() => (window.cosmos.settings = { mode: "off" }));
    await expect(frame.locator("html")).toHaveAttribute("data-cosmos-mode", "off");
  });

  test("a page written from right to left keeps its dialog and its keys beside the sky, and an Arabic keyboard opens the settings", async ({ page }) => {
    const problems = watchProblems(page);
    await visitAs(page, 'lang="ar" dir="rtl"', OWN_CSS, `${example("page")}${DIALOG}`);
    await drawn(page);
    await frozen(page, "night");
    expect(await readable(page, "h1")).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("/");
    expect([await dialogOpen(page), await panelOpen(page)]).toEqual([true, false]);
    await page.locator("#query").focus();
    await page.keyboard.press("Alt+Shift+KeyC");
    expect(await panelOpen(page), "the search field keeps its keys").toBe(false);
    await page.keyboard.press("Escape");
    await expect.poll(() => dialogOpen(page)).toBe(false);
    await press(page, { key: "ؤ", code: "KeyC" });
    expect(await panelOpen(page)).toBe(true);
    await expect(sky(page).getByRole("button", { name: "Show the full sky" })).toBeFocused();
    await settle(page);
    const { left, right, close, name } = await sky(page).locator(".panel").evaluate((panel) => {
      const box = (node) => node.getBoundingClientRect();
      return { left: box(panel).left, right: innerWidth - box(panel).right, close: box(panel.querySelector(".close")).left, name: box(panel.querySelector("header strong")).left };
    });
    expect(Math.min(left, right)).toBeGreaterThanOrEqual(0);
    expect(close, "the panel is mirrored").toBeLessThan(name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
    expect([await panelOpen(page), await dialogOpen(page)]).toEqual([false, false]);
    expect(problems).toEqual([]);
  });

  test("while the visitor explores, only an element of the page that sets its own visibility takes the focus", async ({ page }) => {
    await visit(page, "", `${example("page")}<main><button id="plain">plain</button><button id="own" style="visibility: visible">own</button></main>`);
    await drawn(page);
    await page.evaluate(() => window.cosmos.explore());
    await expect(page.locator("#plain")).toBeHidden();
    const reach = (id) => page.evaluate((name) => (document.getElementById(name).focus(), document.activeElement.id === name), id);
    expect([await reach("plain"), await reach("own")]).toEqual([false, true]);
  });

  test("a key of the page still arrives while the visitor explores, and the guard of the guide keeps its unseen dialog shut", async ({ page }) => {
    await visit(page, "", `${example("page")}${DIALOG}`);
    await drawn(page);
    await press(page, { key: "ء", code: "KeyX" });
    expect(await exploring(page)).toBe(true);
    await page.evaluate(() => {
      window.__keys = [];
      addEventListener("keydown", ({ key }) => window.__keys.push(key));
    });
    await page.keyboard.press("/");
    expect(await page.evaluate(() => window.__keys)).toEqual(["/"]);
    expect(await dialogOpen(page)).toBe(false);
    await page.evaluate(() => document.getElementById("search").showModal());
    await expect(page.locator("#search")).toBeHidden();
    await page.evaluate(() => document.getElementById("search").close());
    await press(page, { key: "ء", code: "KeyX" });
    expect(await exploring(page)).toBe(false);
    await page.keyboard.press("/");
    await expect(page.locator("#search")).toBeVisible();
    await visit(page, "", DIALOG);
    await page.keyboard.press("/");
    expect(await dialogOpen(page), "also where the library did not load").toBe(true);
  });
});
