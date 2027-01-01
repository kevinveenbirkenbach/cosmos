const { expect } = require("@playwright/test");
const { apiFetchOnion, gotoOnion, normalizeBaseUrl, requireDotenvValue } = require("./personas");
const { isOnionTarget, resolveTimeout } = require("./timeouts");
const { byBrowser, byHelper, keepLibrary } = require("./_library");

const appBaseUrl = normalizeBaseUrl(requireDotenvValue(process.env.APP_BASE_URL, "APP_BASE_URL"));
const secureBase = /^https:|^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(appBaseUrl);
const BERLIN = { latitude: "52.5", longitude: "13.4" };
const MOMENTS = { noon: "2026-06-21T11:10:00Z", dusk: "2026-06-21T19:40:00Z", night: "2026-12-21T21:00:00Z" };
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const SELF_ONLY_CSP = { "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'" };

const sky = (page) => page.locator("cosmos-sky");
const panelOpen = (page) => page.evaluate(() => document.querySelector("cosmos-sky").settings.open);
const panelShown = (page) => expect(sky(page).getByRole("group", { name: "Mode", exact: true })).toBeVisible();
const paintsOf = (page) => page.evaluate(() => document.querySelector("cosmos-sky").paints);
const pin = (page, attributes) =>
  page.evaluate((values) => {
    const element = document.querySelector("cosmos-sky");
    for (const [name, value] of Object.entries(values)) {
      element.setAttribute(name, value);
    }
  }, attributes);
const openSky = async (page) => {
  await gotoOnion(page, `${appBaseUrl}/`);
  await expect(sky(page)).toHaveAttribute("data-mode", "full");
};
const settingsSet = (page) => expect.poll(() => page.evaluate(() => Boolean(window.cosmos && window.cosmos.settings))).toBe(true);
const pickStar = async (page) => {
  await page.evaluate(() => window.cosmos.explore());
  await expect.poll(() => page.evaluate(() => document.querySelector("cosmos-sky").stars.some(({ name }) => name))).toBe(true);
  await page.keyboard.press("Enter");
};
const openStarCard = async (page) => {
  await pickStar(page);
  await expect(sky(page).locator(".card a"), "the card of a star links its article").toBeVisible();
};
const settledSky = async (page) => {
  await openSky(page);
  await page.waitForTimeout(resolveTimeout(1000));
};
const clockedSky = async (page) => {
  await page.clock.install({ time: new Date("2026-06-21T19:30:30Z") });
  await openSky(page);
};
const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const repaint = async (page, change) => {
  const before = await paintsOf(page);
  await change();
  await expect.poll(() => paintsOf(page)).toBeGreaterThan(before);
  await settle(page);
};
const recordTexts = (page) =>
  page.addInitScript(() => {
    window.__cosmosTexts = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      window.__cosmosTexts.push({ text: String(text), x, y });
      return fillText.call(this, text, x, y, ...rest);
    };
  });
const freshTexts = async (page) => {
  await page.evaluate(() => {
    window.__cosmosTexts = [];
    window.cosmos.refresh();
  });
  return page.evaluate(() => window.__cosmosTexts);
};
const servePage = async (page, path, body, headers = {}, navigation) => {
  const url = `${appBaseUrl}${path}`;
  await page.route(url, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers, body }));
  return gotoOnion(page, url, navigation);
};
const attr = (value) => JSON.stringify(value).replace(/[&'<]/g, (char) => `&#${char.charCodeAt(0)};`);
const stubGps = (page, coords) =>
  page.addInitScript((position) => {
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: () => Promise.resolve({ state: "granted" }) } });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (success) => success({ coords: position }) } });
  }, coords);
const recordCspViolations = (page) =>
  page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
const cspViolations = (page) => page.evaluate(() => window.__cspViolations);

const libraryPath = requireDotenvValue(process.env.COSMOS_LIBRARY_PATH, "COSMOS_LIBRARY_PATH");
const FULL = `${appBaseUrl}${libraryPath}`;
const ONLY = `${appBaseUrl}${libraryPath.replace(/cosmos\.js$/, "globe.js")}`;
const NOON = MOMENTS.noon;

let probes = 0;
const probePath = () => {
  probes += 1;
  return `/cosmos-probe/globe-${probes}.html`;
};
const html = (scripts, body, { style = "", config = null, bare = false } = {}) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cosmos globe probe</title>${bare ? "" : '<link rel="icon" href="data:,">'}${style ? `<style>${style}</style>` : ""}${[scripts]
    .flat()
    .map((src) => `<script type="module" src="${src}"${config && src === FULL ? ` data-cosmos='${attr(config)}'` : ""}></script>`)
    .join("")}</head><body>${body}</body></html>`;
const probe = (page, scripts, body, options = {}) => servePage(page, probePath(), html(scripts, body, options), options.headers || {}, options.navigation);
const paints = (page, id) =>
  page.evaluate((name) => {
    const globe = document.getElementById(name);
    if (!globe || typeof globe.paints !== "number") {
      return 0;
    }
    return globe.paints;
  }, id);
const painted = (page, id) => expect.poll(() => paints(page, id), { timeout: resolveTimeout(30_000) }).toBeGreaterThan(0);
const canvasWidth = (page, id) => page.evaluate((name) => document.getElementById(name).shadowRoot.querySelector("canvas").width, id);
const centrePixel = (page, id) =>
  page.evaluate((name) => {
    const canvas = document.getElementById(name).shadowRoot.querySelector("canvas");
    return Array.from(canvas.getContext("2d").getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data);
  }, id);
const meanAround = (page, id, x, y, reach) =>
  page.evaluate(
    ([name, px, py, pr]) => {
      const canvas = document.getElementById(name).shadowRoot.querySelector("canvas");
      const data = canvas.getContext("2d").getImageData(px - pr, py - pr, 2 * pr + 1, 2 * pr + 1).data;
      let sum = 0;
      for (let index = 0; index < data.length; index += 4) {
        sum += data[index] + data[index + 1] + data[index + 2];
      }
      return sum / ((data.length / 4) * 3);
    },
    [id, x, y, reach]
  );
const evaluated = async (page, file) => {
  const response = await page.waitForResponse((answer) => new URL(answer.url()).pathname.endsWith(file));
  await page.evaluate(async (url) => {
    await import(url);
  }, response.url());
};
const lit = (page) => evaluated(page, "/upstream/lights.js");
const dataUrl = (page, id) => page.evaluate((name) => document.getElementById(name).shadowRoot.querySelector("canvas").toDataURL(), id);
const box = (page, selector) => page.locator(selector).boundingBox();
const styledGlobes = (page) => page.evaluate(() => Array.from(document.querySelectorAll("cosmos-globe")).filter((node) => node.hasAttribute("style")).length);
const libraryName = (url) => new URL(url).pathname.split("/js/").pop();
const IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)";|\b(?:import|late)\("([^"]+)"\)/gm;
const importClosure = async (request, entry) => {
  const seen = new Set();
  const visit = async (url) => {
    if (seen.has(libraryName(url))) {
      return;
    }
    seen.add(libraryName(url));
    const text = await (await request.get(url, { timeout: resolveTimeout(30_000) })).text();
    for (const match of text.matchAll(IMPORT)) {
      await visit(new URL(match[1] ? match[1] : match[2], url).href);
    }
  };
  await visit(entry);
  return seen;
};
const watchProblems = (page) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
};
const hide = (page, hidden) =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden ? "hidden" : "visible");
const withLibrary = (context) =>
  keepLibrary(context, [`${appBaseUrl}/js/`, FULL.slice(0, FULL.lastIndexOf("/") + 1)], isOnionTarget() ? byHelper(apiFetchOnion, context.request) : byBrowser);
const ownContext = async (browser, options) => withLibrary(await browser.newContext({ ignoreHTTPSErrors: true, ...options }));
const context = (browser, options = {}) => ownContext(browser, { reducedMotion: "reduce", ...options });
const childFrame = async (page) => {
  const element = await page.evaluateHandle(
    () =>
      new Promise((resolve) => {
        const frame = document.createElement("iframe");
        frame.src = location.href.split("#")[0];
        frame.addEventListener("load", () => resolve(frame));
        document.body.append(frame);
      })
  );
  return element.asElement().contentFrame();
};

const refused = async (page, pattern) => {
  const calls = [];
  await page.route(pattern, (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  return calls;
};

const HOURS = Object.entries(MOMENTS);
const group = (page, name) => sky(page).getByRole("group", { name, exact: true });
const visibleTexts = (page, scope) =>
  sky(page).locator(scope).evaluate((node) => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      const holder = walker.currentNode.parentElement;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const { x, y, width, height } = range.getBoundingClientRect();
      if (walker.currentNode.textContent.trim() && holder.checkVisibility() && width > 0) {
        found.push({ text: walker.currentNode.textContent.trim(), x, y, width, height });
      }
    }
    return found;
  });
const INKLESS = "* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; } svg { visibility: hidden !important; } ::marker { color: transparent !important; } :focus-visible { outline: none !important; } :host::after { visibility: hidden !important; }";
const backdrop = async (page) => {
  await page.evaluate((css) => {
    const root = document.querySelector("cosmos-sky").shadowRoot;
    const styles = new CSSStyleSheet();
    styles.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, styles];
  }, INKLESS);
  await settle(page);
  const picture = await page.screenshot({ scale: "css" });
  await page.evaluate(() => {
    const root = document.querySelector("cosmos-sky").shadowRoot;
    root.adoptedStyleSheets = root.adoptedStyleSheets.slice(0, -1);
  });
  return picture.toString("base64");
};
const weakest = (page, picture, inks) =>
  page.evaluate(
    async ({ picture, inks }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (char) => char.charCodeAt(0))]));
      const paint = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true });
      const dot = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
      paint.drawImage(image, 0, 0);
      const { contrast } = await import("/js/cosmos.js");
      const rgba = (color) => {
        dot.clearRect(0, 0, 1, 1);
        dot.fillStyle = color;
        dot.fillRect(0, 0, 1, 1);
        return [...dot.getImageData(0, 0, 1, 1).data];
      };
      const over = ([r, g, b, a], back, opacity) => [r, g, b].map((value, index) => value * (a / 255) * opacity + back[index] * (1 - (a / 255) * opacity));
      return inks.map(({ name, box, colors, opacity }) => {
        const [x, y] = [Math.max(0, Math.floor(box.x)), Math.max(0, Math.floor(box.y))];
        const [width, height] = [Math.min(image.width, Math.ceil(box.x + box.width)) - x, Math.min(image.height, Math.ceil(box.y + box.height)) - y];
        const { data } = paint.getImageData(x, y, width, height);
        const drawn = colors.map(rgba);
        let ratio = Infinity;
        for (let index = 0; index < data.length; index += 4) {
          const back = [data[index], data[index + 1], data[index + 2]];
          ratio = Math.min(ratio, Math.max(...drawn.map((ink) => contrast(over(ink, back, opacity), back))));
        }
        return { name, ratio };
      });
    },
    { picture, inks }
  );
const textContrasts = async (page, scope) => {
  const inks = await sky(page).locator(scope).evaluate((node) => {
    const opacityOf = (at) => (at ? Number(getComputedStyle(at).opacity) * opacityOf(at.parentElement) : 1);
    const frame = node.getBoundingClientRect();
    const head = node.querySelector("header");
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      const [text, holder] = [walker.currentNode.textContent.trim(), walker.currentNode.parentElement];
      const top = head && !head.contains(holder) ? head.getBoundingClientRect().bottom : frame.top;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const { x, y, width, bottom } of text && holder.checkVisibility() ? range.getClientRects() : []) {
        const [from, to] = [Math.max(y, top), Math.min(bottom, frame.bottom - 1)];
        if (width > 1 && to - from > 4) {
          found.push({ name: text, box: { x, y: from, width, height: to - from }, colors: [getComputedStyle(holder).color], opacity: opacityOf(holder) });
        }
      }
    }
    return found;
  });
  return weakest(page, await backdrop(page), inks);
};
const glyphContrasts = async (page, scope) => {
  const inks = await sky(page).locator(scope).evaluateAll((nodes) =>
    nodes.filter((node) => node.checkVisibility()).map((node) => {
      const { x, y, width, height } = node.querySelector("svg").getBoundingClientRect();
      return { name: node.getAttribute("aria-label"), box: { x, y, width, height }, colors: [getComputedStyle(node).color], opacity: 1 };
    })
  );
  return weakest(page, await backdrop(page), inks);
};
const ringOf = (node) => {
  node.focus();
  const [own, after] = [getComputedStyle(node), getComputedStyle(node, "::after")];
  const { x, y, width, height } = node.getBoundingClientRect();
  const drawn = own.outlineStyle !== "none";
  const [offset, line] = drawn ? [parseFloat(own.outlineOffset), parseFloat(own.outlineWidth)] : [-4, 4];
  const colors = drawn ? [own.outlineColor] : after.content === "none" ? [] : [after.borderTopColor, after.outlineColor];
  const [left, top, across, down] = [x - offset - line, y - offset - line, width + 2 * (offset + line), height + 2 * (offset + line)];
  const sides = {
    top: { x: left + across / 4, y: top, width: across / 2, height: line },
    bottom: { x: left + across / 4, y: top + down - line, width: across / 2, height: line },
    left: { x: left, y: top + down / 4, width: line, height: down / 2 },
    right: { x: left + across - line, y: top + down / 4, width: line, height: down / 2 },
  };
  return Object.entries(sides).map(([side, box]) => ({ name: `${node.hasAttribute("aria-label") ? node.getAttribute("aria-label") : node.textContent}, ${side}`, box, colors, opacity: 1 }));
};
const ringContrasts = async (page, controls) => {
  const picture = await backdrop(page);
  await page.keyboard.press("Shift");
  const inks = [];
  for (const control of await controls.all()) {
    inks.push(...(await control.evaluate(ringOf)));
  }
  return weakest(page, picture, inks);
};
const contrastsOf = async (page, scope, controls) => {
  const [texts, rings] = [await textContrasts(page, scope), await ringContrasts(page, controls)];
  return { texts: texts.length, rings: rings.length, weak: [...texts.filter(({ ratio }) => ratio < 4.5), ...rings.filter(({ ratio }) => ratio < 3)] };
};
const tabWalk = async (page, controls) => {
  const spots = await controls.evaluateAll((nodes) =>
    nodes.map((node, index) => ({ name: `${index} ${node.outerHTML.slice(0, 120)}`, top: Math.round(node.getClientRects()[0].top), left: node.getClientRects()[0].left }))
  );
  const focused = async () => spots[await controls.evaluateAll((nodes) => nodes.indexOf(nodes[0].getRootNode().activeElement))]?.name;
  await controls.nth(1).focus();
  await page.keyboard.press("Shift+Tab");
  const visited = [await focused()];
  while (visited.length < spots.length) {
    await page.keyboard.press("Tab");
    visited.push(await focused());
  }
  return { visited, seen: [...spots].sort((a, b) => a.top - b.top || a.left - b.left).map(({ name }) => name) };
};
const solid = (page, rgb) =>
  page.evaluate(async ([r, g, b]) => {
    const canvas = new OffscreenCanvas(256, 256);
    const paint = canvas.getContext("2d");
    paint.fillStyle = `rgb(${r} ${g} ${b})`;
    paint.fillRect(0, 0, 256, 256);
    return [...new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer())];
  }, rgb).then((bytes) => Buffer.from(bytes));
const tileOf = (latitude, longitude, zoom) => {
  const size = 2 ** zoom;
  const phi = (latitude * Math.PI) / 180;
  return { x: Math.floor(((longitude + 180) / 360) * size), y: Math.floor(((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * size) };
};
const centreOf = (x, y, zoom) => {
  const size = 2 ** zoom;
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / size;
  return { latitude: (Math.atan(Math.sinh(n)) * 180) / Math.PI, longitude: ((x + 0.5) / size) * 360 - 180 };
};
const edgeRow = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("cosmos-sky").shadowRoot.querySelector("canvas");
    const column = canvas.getContext("2d").getImageData(Math.round(canvas.width / 2), 0, 1, canvas.height).data;
    for (let row = 1; row < canvas.height; row += 1) {
      const [at, above] = [row * 4, (row - 1) * 4];
      if (Math.abs(column[at] - column[above]) + Math.abs(column[at + 1] - column[above + 1]) + Math.abs(column[at + 2] - column[above + 2]) > 60) {
        return row;
      }
    }
    return canvas.height;
  });

const PANEL = /\/panel\/panel\.js(\?|$)/;
const notice = (page) => sky(page).getByRole("status").filter({ hasText: "could not be loaded" });
const loading = (page) => sky(page).getByRole("status").filter({ hasText: "loading" });
const full = (page) => sky(page).getByRole("button", { name: "Show the full sky" });
const requestsOf = (page) => {
  const names = [];
  page.on("request", (request) => request.url().includes("/js/") && names.push(libraryName(request.url())));
  return names;
};
const held = async (page, files, answer) => {
  const gate = {};
  gate.opened = new Promise((resolve) => (gate.open = resolve));
  await page.route(files, async (route) => {
    await gate.opened;
    await (answer ? route.fulfill(answer) : route.fallback());
  });
  return gate;
};
const opener = (page) =>
  page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", '<button id="opener" data-cosmos-open>Open the sky</button>');
    document.getElementById("opener").focus();
  });
const openingSettings = async (page) => {
  const gate = await held(page, PANEL);
  await openSky(page);
  await opener(page);
  await page.locator("#opener").click();
  await expect(loading(page)).toHaveCount(1);
  return gate;
};
const fileAt = (name) => new RegExp(`/${name.replace(".", "\\.")}(\\?|$)`);
const missing = async (page, name) => {
  const file = fileAt(name);
  await page.route(file, (route) => route.fulfill({ status: 404 }));
  const names = requestsOf(page);
  await openSky(page);
  await opener(page);
  return { back: () => page.unroute(file), asked: () => names.filter((entry) => entry === name).length };
};
const missingTwice = async (page, name) => {
  const [addresses, told] = [[], []];
  page.on("console", (message) => message.type() === "warning" && message.text().includes("could not be loaded") && told.push(message.text()));
  await page.route(fileAt(name), (route) => (addresses.push(route.request().url()) > 2 ? route.fallback() : route.fulfill({ status: 404 })));
  return {
    failures: () => told.length,
    failed: (times) => expect.poll(() => told.length, { message: `${name} failed ${times} times`, timeout: resolveTimeout(30_000) }).toBe(times),
    arrived: () => {
      expect(addresses, "two tries that failed and the one that brought the file").toHaveLength(3);
      expect(new Set(addresses).size, "WebKit never asks a failed address again").toBe(3);
    },
  };
};
const TILES = `${appBaseUrl}/regional-fixture`;
const TILE = /\/regional-fixture\/(elevation|map)\/(\d+)\/(\d+)\/(\d+)\.png$/;
const COLOURS = { flat: [128, 1, 244], range: [135, 208, 0], wall: [208, 0, 0], centre: [255, 0, 255], north: [0, 255, 255], other: [0, 255, 0] };
const flatTiles = async (page) => {
  const flat = await solid(page, COLOURS.flat);
  await page.route(TILE, (route) => route.fulfill({ status: 200, contentType: "image/png", body: flat }));
};

module.exports = { withLibrary, ownContext, TILES, TILE, COLOURS, flatTiles, PANEL, notice, loading, full, held, opener, openingSettings, fileAt, missing, missingTwice, requestsOf, refused, pickStar, HOURS, group, visibleTexts, glyphContrasts, ringContrasts, contrastsOf, tabWalk, appBaseUrl, secureBase, BERLIN, MOMENTS, VIEWPORTS, SELF_ONLY_CSP, sky, panelOpen, paintsOf, pin, openSky, settingsSet, openStarCard, settledSky, clockedSky, settle, repaint, recordTexts, freshTexts, servePage, attr, stubGps, recordCspViolations, cspViolations, gotoOnion, FULL, ONLY, NOON, probePath, html, probe, paints, painted, canvasWidth, centrePixel, meanAround, evaluated, lit, dataUrl, box, styledGlobes, libraryName, importClosure, watchProblems, hide, context, childFrame, solid, tileOf, centreOf, edgeRow, panelShown };
