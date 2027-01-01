const kept = new Map();
const TRANSPORT = ["content-encoding", "content-length", "transfer-encoding"];
const TEST_OVER = /has been closed|disposed|Test ended/;

const copyOf = async (request) => {
  const response = await request.response();
  const headers = Object.entries(response.headers()).filter(([name]) => !TRANSPORT.includes(name));
  return { status: response.status(), headers: Object.fromEntries(headers), body: await response.body() };
};

/**
 * Args:
 *   answer: answers one request of a page, whose test may end meanwhile.
 */
const whileOpen = async (answer) => {
  try {
    await answer();
  } catch (error) {
    if (!TEST_OVER.test(error.message)) {
      throw error;
    }
  }
};

const byBrowser = (route) => route.continue();

/**
 * Args:
 *   fetchFile: request helper that asks again when a connection is lost. A browser never asks again for a module
 *     whose connection was lost, so over Tor one lost circuit leaves the page without the library.
 *   request: request context of the pages.
 */
const byHelper = (fetchFile, request) => (route) =>
  whileOpen(async () => route.fulfill({ response: await fetchFile(request, route.request().url()) }));

/**
 * Args:
 *   context: browser context whose pages load the library.
 *   folders: addresses below which the files of the library lie.
 *   load: how a file comes that no page of this worker has loaded yet, byBrowser or byHelper.
 */
const keepLibrary = async (context, folders, load) => {
  const loading = new Set();
  context.on("requestfinished", (request) => {
    if (loading.delete(request)) {
      copyOf(request).then(
        (copy) => copy.status === 200 && kept.set(request.url(), copy),
        () => null
      );
    }
  });
  await context.route(
    (url) => url.pathname.endsWith(".js") && folders.some((folder) => url.href.startsWith(folder)),
    async (route) => {
      const request = route.request();
      const copy = kept.get(request.url());
      if (copy) {
        await route.fulfill(copy);
        return;
      }
      loading.add(request);
      await load(route);
    }
  );
  return context;
};

const freshLibrary = (context) => context.unrouteAll();

module.exports = { byBrowser, byHelper, keepLibrary, freshLibrary, whileOpen };
