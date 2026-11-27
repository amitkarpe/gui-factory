// Gate skeleton (contract PR). Checks one lens against the window.__lens contract:
//   node gate.mjs --lens tools/fixtures/stub-lens [--story /stories/demo-1.story.js] [--out gate.json]
// The full gate (tour, nothing-sent-out, axe, static scans) replaces this in the gate PR.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { serve } from "./serve.mjs";
import { stateAt } from "../blocks/story/stateAt.mjs";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const a = process.argv.slice(2), get = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const lensDir = get("--lens"), storyPath = get("--story", "/stories/demo-1.story.js"), outFile = get("--out");
if (!lensDir) { console.error("usage: node gate.mjs --lens <folder under the repo> [--story /stories/x.story.js]"); process.exit(2); }

const overlays = {};
if (!existsSync(join(REPO, "blocks/story/load.mjs"))) overlays["/blocks/story/load.mjs"] = join(REPO, "tools/fixtures/load-shim.mjs");
for (const f of ["fx-demo.story.js", "test/fx-shuffled.story.js", "fx-ops.story.js"]) overlays["/stories/" + f] = join(REPO, "tools/fixtures/stories", f);

function readStory(path) {
  const file = existsSync(join(REPO, path)) ? join(REPO, path) : overlays[path];
  const m = /^window\.STORY = (\{[\s\S]*\});\s*$/.exec(readFileSync(file, "utf8"));
  if (!m) throw new Error("story wrapper is not `window.STORY = <JSON>;`: " + path);
  return JSON.parse(m[1]);
}

const story = readStory(storyPath);
const { srv, log, origin } = await serve(REPO, { overlays });
const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", serviceWorkers: "block" });
const page = await ctx.newPage();
const fails = [], errors = [], offsite = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.origin !== origin || r.request().method() !== "GET") { offsite.push(r.request().method() + " " + u.href); return r.abort(); } return r.continue(); });

const url = origin + "/" + lensDir.replace(/^\/+|\/+$/g, "") + "/index.html?story=" + encodeURIComponent(storyPath);
await page.goto(url);
await page.waitForFunction(() => window.__lens && typeof window.__lens.state === "function", null, { timeout: 10000 }).catch(() => fails.push("CONTRACT: window.__lens did not appear in 10 s"));
if (!fails.length) {
  const missing = await page.evaluate(() => ["seek", "play", "pause", "speed", "depth", "calm", "state"].filter((k) => typeof window.__lens[k] !== "function"));
  if (missing.length) fails.push("CONTRACT: missing __lens." + missing.join(", __lens."));
  await page.evaluate(() => window.__lens.pause());
  for (const t of [0.2, 0.55, 0.85].map((f) => +(f * story.duration).toFixed(2))) {
    await page.evaluate((t) => window.__lens.seek(t), t);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const seen = await page.evaluate(() => ({ s: window.__lens.state(), now: document.querySelector('[data-wow="now"]')?.innerText ?? null, phase: document.querySelector('[data-wow="phase"]')?.innerText ?? null }));
    const want = stateAt(story, t);
    if (seen.s.beatId !== want.beatId || seen.s.stage !== want.stage || seen.s.now !== want.now) fails.push(`STATE: state() at t=${t} is not stateAt(t)`);
    if (!seen.now || !seen.now.replace(/\s+/g, " ").includes(want.now)) fails.push(`NOW: visible Now text at t=${t} is not the story text`);
    if (!seen.phase || !seen.phase.includes(want.stageName)) fails.push(`PHASE: visible phase at t=${t} is not "${want.stageName}"`);
  }
}
await browser.close(); srv.close();
if (errors.length) fails.push("CONSOLE: " + errors.length + " error(s)");
if (offsite.length) fails.push("SENT_OUT: " + offsite.length + " request(s) not GET to the served origin");
const res = { when: new Date().toISOString(), lens: lensDir, story: storyPath, loaderShim: log.overlaysServed.has("/blocks/story/load.mjs"), fails, errors, offsite, pass: fails.length === 0 };
if (outFile) writeFileSync(resolve(outFile), JSON.stringify(res, null, 2) + "\n");
console.log(JSON.stringify(res, null, 2));
process.exit(res.pass ? 0 : 1);
