// Tiny static server for the gate and the capture script. 127.0.0.1 only, GET and HEAD only, no dependencies.
// Serves one root folder (the repo root by default). `overlays` maps a URL path to a file, used only when the
// real file is missing (the fixture stories); every overlay that was served is listed in `overlaysServed`.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".wasm": "application/wasm",
  ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8", ".map": "application/json",
};

export function serve(root, { overlays = {} } = {}) {
  root = resolve(root);
  const log = { requests: [], overlaysServed: new Set(), rejected: [] };
  const srv = createServer(async (req, res) => {
    let path;
    try { path = decodeURIComponent((req.url || "/").split("?")[0].split("#")[0]); }
    catch { log.rejected.push("bad path " + req.url); res.writeHead(400); return res.end(); }
    log.requests.push(req.method + " " + path);
    if (req.method !== "GET" && req.method !== "HEAD") { log.rejected.push(req.method + " " + path); res.writeHead(405); return res.end(); }
    let f = resolve(join(root, path));
    if (f !== root && !f.startsWith(root + sep)) { log.rejected.push("outside " + path); res.writeHead(403); return res.end(); }
    try {
      let st = await stat(f).catch(() => null);
      if (!st && overlays[path]) { f = overlays[path]; st = await stat(f); log.overlaysServed.add(path); }
      if (!st) throw new Error("missing");
      if (st.isDirectory()) f = join(f, "index.html");
      const data = await readFile(f);
      res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      if (path === "/favicon.ico") { res.writeHead(204); return res.end(); }
      res.writeHead(404); res.end("not found");
    }
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ srv, log, origin: `http://127.0.0.1:${srv.address().port}` })));
}
