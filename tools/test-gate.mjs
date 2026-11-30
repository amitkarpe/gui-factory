// Proves the gate: the good stub lens must PASS, and each planted fault in fixtures/bad-lens/ must FAIL
// with the code named here. Run: node test-gate.mjs [--only name,name] [--jobs 3]. The validator re-runs it at every PR head.
import { execFile } from "node:child_process";
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import net from "node:net";
import dgram from "node:dgram";
import { fileURLToPath } from "node:url";

const TOOLS = fileURLToPath(new URL(".", import.meta.url));
const BL = "tools/fixtures/bad-lens/";
const DEMO = "/stories/fx-demo.story.js", SHUF = "/stories/test/fx-shuffled.story.js", OPS = "/stories/fx-ops.story.js";
const RT = "tools/fixtures/bad-lens/runtime", ROPEN = "tools/fixtures/bad-lens/runtime-open"; // runtime-open: the same page with a CSP that lets a request out, so only the gate stops it
const CASES = [
  { name: "good stub lens", lens: "tools/fixtures/stub-lens", stories: [DEMO, SHUF, OPS], expect: [] },
  { name: "fetch-after-click", expect: ["FETCH_OFFSITE"] },
  { name: "websocket", expect: ["WEBSOCKET"] },
  { name: "beacon", expect: ["BEACON", "NON_GET"] },
  { name: "other-port", expect: ["FETCH_OFFSITE"] },
  { name: "form-post", expect: ["FORM_SUBMIT"] },
  { name: "console-error-60s", expect: ["CONSOLE_ERROR"] },
  { name: "a11y-depth3", expect: ["A11Y"], state: "depth 3" },
  { name: "payload-late", expect: ["PAYLOAD"] },
  { name: "dark-default", expect: ["R16_LIGHT"] },
  { name: "stale-scrub", expect: ["NOW"] },
  { name: "now-prefix", expect: ["NOW"] },
  { name: "old-caption", expect: ["NOW"], state: "anticipation" },
  { name: "blank-slab", expect: ["STAGE_EMPTY"] },
  { name: "title-over-grid", expect: ["STAGE_EMPTY"] },
  { name: "phase-all", expect: ["PHASE"] },
  { name: "now-frozen-in-play", expect: ["NOW"] },
  { name: "ahead-in-play", stories: [DEMO, SHUF, OPS], expect: ["NOW"], everyStory: true },
  { name: "hardcoded-text", stories: [DEMO, SHUF], expect: ["FOREIGN_TEXT"] },
  { name: "eventsource", expect: ["EVENTSOURCE"] },
  { name: "rtc", expect: ["RTC"] },
  { name: "preconnect", expect: ["PRECONNECT"] },
  { name: "navigation", expect: ["NAVIGATION"] },
  { name: "no-calm", expect: ["R17_PREF"] },
  { name: "tiny-text", expect: ["R14_SMALL_TEXT"] },
  { name: "overlap", expect: ["R14_OVERLAP"] },
  { name: "overflow", expect: ["R1_FIT"] },
  { name: "frozen", expect: ["R18_ALIVE"] },
  { name: "static: no CSP + offsite image", lens: "tools/fixtures/bad-lens/nocsp", expect: ["CSP_MISSING", "OFFSITE_REQUEST", "URL_IN_REQUEST_PLACE"] },
  { name: "static: weak CSP", lens: "tools/fixtures/bad-lens/weak-csp", expect: ["CSP_WEAK"] },
  { name: "static: remote stylesheet", lens: "tools/fixtures/bad-lens/remote-url", expect: ["URL_IN_REQUEST_PLACE", "CSP_VIOLATION"] },
  { name: "static: no notices", lens: "tools/fixtures/bad-lens/no-notices", expect: ["NOTICES_MISSING"] },
  // The CSP is parsed in full (quotes included): a bad source after 'self' is seen.
  { name: "static: connect-src * after 'self'", lens: BL + "csp-connect-star", expect: ["CSP_WEAK"], staticOnly: true },
  { name: "static: media-src host and a commented-out strict CSP", lens: BL + "csp-media-host", expect: ["CSP_WEAK"], staticOnly: true },
  // The notices come from the build's own list of bundled packages (dist/third-party.json), not from `dependencies`.
  { name: "static: GPL package ships", lens: BL + "notices-gpl", expect: ["NOTICES_LICENSE"], staticOnly: true },
  { name: "static: devDependencies-only bundled and unlisted", lens: BL + "notices-unlisted", expect: ["NOTICES_INCOMPLETE"], staticOnly: true },
  { name: "static: transitive package missing", lens: BL + "notices-transitive", expect: ["NOTICES_INCOMPLETE"], staticOnly: true },
  { name: "static: package only in the source map", lens: BL + "notices-map", expect: ["NOTICES_INCOMPLETE"], staticOnly: true },
  { name: "static: build wrote no third-party.json", lens: BL + "notices-nojson", expect: ["NOTICES_MISSING"], staticOnly: true },
  // Blocked, not only flagged: a local listener must see no connection and no packet.
  { name: "ws-sink", expect: ["WEBSOCKET"], sink: true, open: true },
  { name: "ws-worker", expect: ["WEBSOCKET"], sink: true, open: true },
  { name: "rtc-sink", expect: ["RTC"], sink: true, open: true },
  { name: "preconnect-attr", expect: ["PRECONNECT"], sink: true, open: true },
  { name: "prefetch-attr", expect: ["PRECONNECT"], sink: true, open: true },
  // Gate holes.
  { name: "decoy-now", expect: ["NOW"] },
  { name: "decoy-now-wow", expect: ["NOW"] },
  { name: "prefix-when-paused", expect: ["NOW"] },
  { name: "behind-in-play", stories: [DEMO, SHUF, OPS], expect: ["NOW"], everyStory: true },
  // Counted items: the rescue title waits for the last red server. The real deploy story has the rescue; the good stub shows no title and passes.
  // Goal 5: the gate visits the approach (4, 3 and 2.2 wall s before the impact), not only the last 2 wall s. The fault shows only before 2.5 s.
  { name: "approach-overlap", expect: ["R14_OVERLAP"], state: "approach 3" },
  { name: "approach-caption", expect: ["NOW"], state: "approach 3" },
  { name: "rescue-title-early", stories: ["/stories/deploy-rollback.story.js"], expect: ["RESCUE_TITLE_EARLY"] },
].map((c) => ({ lens: c.open ? ROPEN : RT, query: c.lens ? "" : "fault=" + c.name, stories: [DEMO], ...c }));

const argv = process.argv.slice(2), get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const only = get("--only") ? get("--only").split(",") : null, jobs = Number(get("--jobs", 3));
const GATE = get("--gate", "gate.mjs"); // a mutated copy of the gate: every mutant must turn this self-test red

// A sink: a TCP listener and a UDP socket on 127.0.0.1. Any connection or datagram is a leak.
async function openSink() {
  const hits = { tcp: 0, udp: 0 };
  const tcp = net.createServer((s) => { hits.tcp++; s.destroy(); });
  const udp = dgram.createSocket("udp4");
  udp.on("message", () => { hits.udp++; });
  await new Promise((ok) => tcp.listen(0, "127.0.0.1", ok));
  await new Promise((ok) => udp.bind(0, "127.0.0.1", ok));
  return { hits, tcp: tcp.address().port, udp: udp.address().port, close: () => { tcp.close(); udp.close(); } };
}
const todo = CASES.filter((c) => !only || only.includes(c.name));
const dir = join(tmpdir(), "gate-selftest-" + process.pid);
mkdirSync(dir, { recursive: true });

async function run(c, i) {
  const out = join(dir, i + ".json");
  const sink = c.sink ? await openSink() : null;
  const query = [c.query, sink ? `sink=${sink.tcp}:${sink.udp}` : ""].filter(Boolean).join("&");
  const args = [GATE, "--lens", c.lens, "--stories", c.stories.join(","), "--out", out, ...(query ? ["--query", query] : []), ...(c.staticOnly ? ["--static-only"] : [])];
  return new Promise((ok) => execFile(process.execPath, args, { cwd: TOOLS, timeout: 600000 }, (err, stdout, stderr) => {
    let r = null;
    try { r = JSON.parse(readFileSync(out, "utf8")); } catch { r = null; }
    const codes = r ? [...new Set(r.fails.map((f) => f.code))] : ["NO_RESULT"];
    let leak = null;
    if (sink) { leak = { ...sink.hits }; sink.close(); }
    let good;
    if (!c.expect.length) good = r && r.pass;
    else good = r && !r.pass && c.expect.every((x) => codes.includes(x)) && (!c.state || r.fails.some((f) => f.code === c.expect[0] && f.state === c.state))
      && (!c.everyStory || c.stories.every((s) => r.fails.some((f) => f.code === c.expect[0] && f.story === s))); // everyStory: the code in each story's run
    if (leak && (leak.tcp || leak.udp)) good = false; // flagged is not enough: nothing may have left the page
    const onlyIn = c.state && r ? [...new Set(r.fails.filter((f) => f.code === c.expect[0]).map((f) => f.state))] : null;
    ok({ name: c.name, good, expect: c.expect, codes, onlyIn, leak, seconds: r ? r.seconds : null, error: r ? null : (stderr || String(err)).slice(0, 300) });
  }));
}

const results = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => { while (next < todo.length) { const i = next++; results[i] = await run(todo[i], i); } }));
rmSync(dir, { recursive: true, force: true });
for (const r of results) console.log(`${r.good ? "ok  " : "BAD "} ${r.name.padEnd(32)} expect ${(r.expect.join("+") || "PASS").padEnd(44)} got ${r.codes.join(",") || "PASS"}${r.onlyIn ? "  (A11Y states: " + r.onlyIn.join(", ") + ")" : ""}${r.leak ? `  (sink: ${r.leak.tcp} tcp connections, ${r.leak.udp} udp packets)` : ""}${r.error ? "  " + r.error : ""}`);
const bad = results.filter((r) => !r.good).length;
console.log(`${bad ? "FAIL" : "PASS"}: ${results.length - bad}/${results.length} cases as expected (${results.length - 1} planted faults)`);
process.exit(bad ? 1 : 0);
