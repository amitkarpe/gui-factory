// Proves the gate: the good stub lens must PASS, and each planted fault in fixtures/bad-lens/ must FAIL
// with the code named here. Run: node test-gate.mjs [--only name,name] [--jobs 3]. The validator re-runs it at every PR head.
import { execFile } from "node:child_process";
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const TOOLS = fileURLToPath(new URL(".", import.meta.url));
const DEMO = "/stories/fx-demo.story.js", SHUF = "/stories/test/fx-shuffled.story.js", OPS = "/stories/fx-ops.story.js";
const RT = "tools/fixtures/bad-lens/runtime";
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
].map((c) => ({ lens: RT, query: c.lens ? "" : "fault=" + c.name, stories: [DEMO], ...c }));

const argv = process.argv.slice(2), get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const only = get("--only") ? get("--only").split(",") : null, jobs = Number(get("--jobs", 3));
const todo = CASES.filter((c) => !only || only.includes(c.name));
const dir = join(tmpdir(), "gate-selftest-" + process.pid);
mkdirSync(dir, { recursive: true });

function run(c, i) {
  const out = join(dir, i + ".json");
  const args = ["gate.mjs", "--lens", c.lens, "--stories", c.stories.join(","), "--out", out, ...(c.query ? ["--query", c.query] : [])];
  return new Promise((ok) => execFile(process.execPath, args, { cwd: TOOLS, timeout: 600000 }, (err, stdout, stderr) => {
    let r = null;
    try { r = JSON.parse(readFileSync(out, "utf8")); } catch { r = null; }
    const codes = r ? [...new Set(r.fails.map((f) => f.code))] : ["NO_RESULT"];
    let good;
    if (!c.expect.length) good = r && r.pass;
    else good = r && !r.pass && c.expect.every((x) => codes.includes(x)) && (!c.state || r.fails.some((f) => f.code === c.expect[0] && f.state === c.state))
      && (!c.everyStory || c.stories.every((s) => r.fails.some((f) => f.code === c.expect[0] && f.story === s))); // everyStory: the code in each story's run
    const onlyIn = c.state && r ? [...new Set(r.fails.filter((f) => f.code === c.expect[0]).map((f) => f.state))] : null;
    ok({ name: c.name, good, expect: c.expect, codes, onlyIn, seconds: r ? r.seconds : null, error: r ? null : (stderr || String(err)).slice(0, 300) });
  }));
}

const results = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => { while (next < todo.length) { const i = next++; results[i] = await run(todo[i], i); } }));
rmSync(dir, { recursive: true, force: true });
for (const r of results) console.log(`${r.good ? "ok  " : "BAD "} ${r.name.padEnd(32)} expect ${(r.expect.join("+") || "PASS").padEnd(44)} got ${r.codes.join(",") || "PASS"}${r.onlyIn ? "  (A11Y states: " + r.onlyIn.join(", ") + ")" : ""}${r.error ? "  " + r.error : ""}`);
const bad = results.filter((r) => !r.good).length;
console.log(`${bad ? "FAIL" : "PASS"}: ${results.length - bad}/${results.length} cases as expected (${results.length - 1} planted faults)`);
process.exit(bad ? 1 : 0);
