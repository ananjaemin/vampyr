// node web/serve.mjs : shows dist/ at http://localhost:8080/vampyr/ the way GitHub Pages would.
import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { extname, normalize } from "node:path";
const dist = new URL("../dist", import.meta.url).pathname, base = "/vampyr", port = Number(process.env.PORT ?? 8080);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json" };
createServer((request, response) => {
  let path = "";
  try { path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)); } catch { /* not an address: 404 */ }
  const send = (status, file) => response.writeHead(status, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(file));
  const found = path.startsWith(`${base}/`) && statSync(dist + path.slice(base.length), { throwIfNoEntry: false });
  if (!found) return send(404, `${dist}/404.html`);
  if (!found.isDirectory()) return send(200, dist + path.slice(base.length));
  if (!path.endsWith("/")) return response.writeHead(301, { location: `${path}/` }).end();
  const index = `${dist}${path.slice(base.length)}index.html`;
  statSync(index, { throwIfNoEntry: false }) ? send(200, index) : send(404, `${dist}/404.html`);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}${base}/`));
