const kept = new Map();
const TRANSPORT = ["content-encoding", "content-length", "transfer-encoding"];

const copyOf = async (request) => {
  const response = await request.response();
  const headers = Object.entries(response.headers()).filter(([name]) => !TRANSPORT.includes(name));
  return { status: response.status(), headers: Object.fromEntries(headers), body: await response.body() };
};

const keepLibrary = async (context, folders) => {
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
      await route.continue();
    }
  );
  return context;
};

const freshLibrary = (context) => context.unrouteAll();

module.exports = { keepLibrary, freshLibrary };
