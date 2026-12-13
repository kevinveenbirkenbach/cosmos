import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const role = new URL("../../ansible/roles/web-app-cst-cosmos/files/", import.meta.url);
const modules = JSON.parse(await readFile(new URL("modules.json", role), "utf8"));
const files = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/index.css", "index.css"],
  ...modules.map(({ src, dest }) => [`/js/${dest}`, `javascript/${src}`]),
]);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript" };

createServer(async (request, response) => {
  const file = files.get(new URL(request.url, "http://localhost").pathname);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "content-type": types[extname(file)], "access-control-allow-origin": "*" });
  response.end(await readFile(new URL(file, role)));
}).listen(new URL(process.env.APP_BASE_URL).port);
