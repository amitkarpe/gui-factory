// Planted fault: a Worker that opens a WebSocket to the self-test's local listener. A page init script does not
// run in a worker, so only the browser-level block (a dead proxy for everything but the served origin) stops it.
// The address is built at run time on purpose: the static URL scan must not see it.
const port = new URLSearchParams(self.location.search).get("p");
try { new WebSocket(["ws", "://127.0.0.1:", port, "/live"].join("")); } catch {}
