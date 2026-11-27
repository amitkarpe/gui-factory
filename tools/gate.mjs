// Gate skeleton (contract PR). Checks one lens against the window.__lens contract:
//   node gate.mjs --lens tools/fixtures/stub-lens [--story /stories/demo-1.story.js] [--out gate.json]
// The full gate (tour, nothing-sent-out, axe, static scans) replaces this in the gate PR.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { serve } from "./serve.mjs";
import { stateAt } from "../blocks/story/stateAt.mjs";
import { parseStory, checkStoryPath } from "../blocks/story/load.mjs";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const a = process.argv.slice(2), get = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const lensDir = get("--lens"), storyPath = get("--story", "/stories/demo-1.story.js"), outFile = get("--out");
if (!lensDir) { console.error("usage: node gate.mjs --lens <folder under the repo> [--story /stories/x.story.js]"); process.exit(2); }

// Fixture stories are served under /stories/ only when no real story has that path.
const overlays = {};
for (const f of ["fx-demo.story.js", "test/fx-shuffled.story.js", "fx-ops.story.js"]) overlays["/stories/" + f] = join(REPO, "tools/fixtures/stories", f);

// The gate reads the story with goal 2's strict loader, the same rules as the lens.
function readStory(path) {
  checkStoryPath(path);
  const file = existsSync(join(REPO, path)) ? join(REPO, path) : overlays[path];
  return parseStory(readFileSync(file, "utf8"));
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

// The visible Now and phase must EQUAL the story text for that t (equality, not "contains").
const read = () => page.evaluate(() => ({
  s: window.__lens.state(),
  now: document.querySelector('[data-wow="now"]')?.textContent ?? null,
  phase: document.querySelector('[data-wow="phase"]')?.textContent ?? null,
}));
const twoFrames = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
function compare(seen, t, how) {
  const want = stateAt(story, t), at = `t=${+Number(t).toFixed(2)} (${how})`;
  if (seen.s.beatId !== want.beatId || seen.s.stage !== want.stage || seen.s.now !== want.now) fails.push(`STATE: state() at ${at} is not stateAt(t)`);
  if (seen.now === null || seen.now.trim() !== want.now) fails.push(`NOW: visible Now text at ${at} is not exactly the story text`);
  if (seen.phase === null || seen.phase.trim() !== want.stageName) fails.push(`PHASE: visible phase at ${at} is not exactly "${want.stageName}"`);
}

const url = origin + "/" + lensDir.replace(/^\/+|\/+$/g, "") + "/index.html?story=" + encodeURIComponent(storyPath);
await page.goto(url);
await page.waitForFunction(() => window.__lens && typeof window.__lens.state === "function", null, { timeout: 10000 }).catch(() => fails.push("CONTRACT: window.__lens did not appear in 10 s"));
if (!fails.length) {
  const missing = await page.evaluate(() => ["seek", "play", "pause", "speed", "depth", "calm", "state"].filter((k) => typeof window.__lens[k] !== "function"));
  if (missing.length) fails.push("CONTRACT: missing __lens." + missing.join(", __lens."));
  await page.evaluate(() => window.__lens.pause());
  for (const t of [0.2, 0.55, 0.85].map((f) => +(f * story.duration).toFixed(2))) {
    await page.evaluate((t) => window.__lens.seek(t), t);
    await twoFrames();
    compare(await read(), t, "seek");
  }
  // Natural play: play at 8x, pause, read, compare with stateAt(state().t). Three samples.
  await page.evaluate(() => { window.__lens.calm(false); window.__lens.seek(0); window.__lens.speed(8); window.__lens.play(); });
  let last = 0;
  for (const ms of [1500, 1500, 1500]) {
    await page.waitForTimeout(ms);
    await page.evaluate(() => window.__lens.pause());
    await twoFrames();
    const seen = await read();
    if (!(seen.s.t > last)) fails.push(`PLAY: the clock did not move in natural play at 8x (t=${seen.s.t})`);
    last = seen.s.t;
    compare(seen, seen.s.t, "play 8x");
    if (seen.s.t >= story.duration) break; // play() at the end would restart
    await page.evaluate(() => window.__lens.play());
  }
  await page.evaluate(() => window.__lens.pause());
}
await browser.close(); srv.close();
if (errors.length) fails.push("CONSOLE: " + errors.length + " error(s)");
if (offsite.length) fails.push("SENT_OUT: " + offsite.length + " request(s) not GET to the served origin");
const res = { when: new Date().toISOString(), lens: lensDir, story: storyPath, loader: "blocks/story/load.mjs", overlaysServed: [...log.overlaysServed], fails, errors, offsite, pass: fails.length === 0 };
if (outFile) writeFileSync(resolve(outFile), JSON.stringify(res, null, 2) + "\n");
console.log(JSON.stringify(res, null, 2));
process.exit(res.pass ? 0 : 1);
