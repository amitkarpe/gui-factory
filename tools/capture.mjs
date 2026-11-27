// The validator's capture: ONE script for old (pentest-gui) and new lenses, so the critic compares like with like.
// Headed Chrome with the GPU, 1440x900, light, a fixed 60 s tour, fixed shots, a 12-frame contact sheet, a video
// kept out of Git, and the requestAnimationFrame median fps. Both kinds are moved through their own scrubber
// (input[type=range]) to the same t values; the contact sheet uses __lens.seek(t) when the lens has it.
//   New: node capture.mjs --name xray --path /lenses/xray/dist/index.html --story /stories/demo-1.story.js --out ../docs/proof/goal-3/xray-new
//   Old: node capture.mjs --name xray-old --root ~/.AGENTS-temp/gui-factory/pentest-gui-ro/workshop/xray-react/dist --path /index.html
//        --story-file ../stories/demo-1.story.js --out ../docs/proof/goal-3/xray-old   (the converted demo-1 keeps the old times;
//        old story files are JavaScript, not JSON, and are never evaluated)  [--range <selector> picks the time slider]
// Run one lens at a time on an idle machine.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync, renameSync, readdirSync, rmSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { homedir, tmpdir } from "node:os";
import { serve } from "./serve.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url)), REPO = resolve(TOOLS, "..");
const argv = process.argv.slice(2), get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const name = get("--name"), root = resolve(get("--root", REPO)), path = get("--path"), storyUrl = get("--story");
const out = get("--out") && resolve(get("--out"));
if (!name || !path || !out || !/^[a-z0-9-]+$/.test(name)) {
  console.error("usage: node capture.mjs --name <lens-name> --path </path/index.html> --out <folder> [--root <dir>] [--story /stories/x.story.js] [--story-file <file>] [--sha <id>]");
  process.exit(2);
}
const W = 1440, H = 900, TOUR = 60;

// Story times (duration, proof beat). Old schema-1 files have the same fields for this.
const storyFile = resolve(get("--story-file", storyUrl ? join(REPO, storyUrl) : join(REPO, "stories/demo-1.story.js")));
const raw = readFileSync(storyFile, "utf8"), story = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
const proof = story.beats.find((b) => b.finding) || story.beats.find((b) => b.type === "proof") || story.beats[Math.floor(story.beats.length / 2)];
const sha = get("--sha") || (() => { try { return execFileSync("git", ["-C", root, "rev-parse", "--short=12", "HEAD"], { encoding: "utf8" }).trim(); } catch { return "nogit"; } })();
const sha256 = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
mkdirSync(out, { recursive: true });

const FPS = `(() => { const f = []; let s = 0, n = 0;
  const tick = (ts) => { const k = Math.floor(ts / 1000); if (k !== s) { if (s) f.push(n); s = k; n = 0; } n++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick); Object.defineProperty(window, "__captureFrames", { value: () => f.slice() }); })();`;

// The time scrubber: --range <css selector>, else the range whose max is the story duration (seconds),
// else one labelled time/timeline/progress/scrub, else the first range.
const rangeSel = get("--range");
async function scrubTo(page, t) {
  const ok = await page.evaluate(([t, dur, sel]) => {
    const all = [...document.querySelectorAll(sel || 'input[type="range"]')];
    const r = all.find((x) => Math.abs(Number(x.max) - dur) <= 1) || all.find((x) => /time|timeline|progress|scrub/i.test(x.getAttribute("aria-label") || x.id || x.name || "")) || all[0];
    if (!r) return false;
    const min = Number(r.min || 0), max = Number(r.max || 100);
    r.value = String(min + (Math.max(0, Math.min(dur, t)) / dur) * (max - min));
    r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, [t, story.duration, rangeSel || null]);
  if (!ok) throw new Error('no input[type="range"] scrubber on ' + path);
}
// Old lenses have no __lens: pause them with their own visible Pause button, if they show one.
async function pauseByButton(page) {
  const b = page.getByRole("button", { name: /^\s*(pause|❚❚|⏸)\s*$/i }).first();
  if (await b.isVisible().catch(() => false)) await b.click({ timeout: 2000 }).catch(() => {});
}

const url = (origin) => origin + path + (storyUrl ? (path.includes("?") ? "&" : "?") + "story=" + encodeURIComponent(storyUrl) : "");
// Self-test shims (served only when the real file is missing), as in gate.mjs.
const overlays = existsSync(join(REPO, "blocks/story/load.mjs")) ? {} : { "/blocks/story/load.mjs": join(TOOLS, "fixtures/load-shim.mjs") };
for (const f of ["fx-demo.story.js", "test/fx-shuffled.story.js", "fx-ops.story.js"]) overlays["/stories/" + f] = join(TOOLS, "fixtures/stories", f);
const { srv, origin } = await serve(root, { overlays: root === REPO ? overlays : {} });
const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--no-first-run", "--disable-background-networking"] });
const blocked = [];
const guard = (r) => { const u = new URL(r.request().url()); if (u.origin !== origin || r.request().method() !== "GET") { blocked.push(r.request().method() + " " + u.href); return r.abort(); } return r.continue(); };
const started = new Date().toISOString();

// 1. The fixed 60 s tour, recorded.
const vtmp = join(tmpdir(), `capture-${name}-${process.pid}`);
const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "light", reducedMotion: "no-preference", serviceWorkers: "block", recordVideo: { dir: vtmp, size: { width: W, height: H } } });
await ctx.addInitScript(FPS);
await ctx.route("**/*", guard);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const t0 = Date.now();
const wall = () => (Date.now() - t0) / 1000;
const until = (s) => page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)));
await page.goto(url(origin));
await page.waitForSelector('input[type="range"]', { state: "attached", timeout: 10000 });
await until(5);
const shots = { t5: join(out, "01-t5s.png"), proof: join(out, "02-proof.png"), end: join(out, "03-end.png") };
await page.screenshot({ path: shots.t5 });
// 5-47 s: twelve scrub stops across the story, 3.5 s each.
for (let k = 0; k < 12; k++) { await scrubTo(page, (k / 11) * story.duration); await until(5 + 3.5 * (k + 1)); }
await scrubTo(page, proof.t + 0.5);
await until(48.5);
await page.screenshot({ path: shots.proof });
await until(52);
await scrubTo(page, story.duration);
await until(55);
await page.screenshot({ path: shots.end });
await until(TOUR);
const frames = await page.evaluate(() => (window.__captureFrames ? window.__captureFrames() : [])).catch(() => []);
const hasLens = await page.evaluate(() => Boolean(window.__lens && window.__lens.seek)).catch(() => false);
const tourSeconds = +wall().toFixed(1);
await ctx.close();

const videoDir = join(homedir(), ".AGENTS-temp/gui-factory/evidence", name);
mkdirSync(videoDir, { recursive: true });
const video = join(videoDir, `${sha}.webm`);
renameSync(join(vtmp, readdirSync(vtmp).find((f) => f.endsWith(".webm"))), video);
rmSync(vtmp, { recursive: true, force: true });

// 2. Contact sheet: 12 frames, by __lens.seek(t) when present, else the scrubber; tiled 4x3 in one PNG.
const ctx2 = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "light", serviceWorkers: "block" });
await ctx2.route("**/*", guard);
const p2 = await ctx2.newPage();
await p2.goto(url(origin));
await p2.waitForSelector('input[type="range"]', { state: "attached", timeout: 10000 });
await p2.waitForTimeout(1500);
const times = Array.from({ length: 12 }, (_, k) => +(((k + 0.5) / 12) * story.duration).toFixed(2));
const tiles = [];
for (const t of times) {
  if (hasLens) await p2.evaluate((t) => { window.__lens.pause(); window.__lens.seek(t); }, t);
  else { await pauseByButton(p2); await scrubTo(p2, t); }
  await p2.waitForTimeout(700);
  tiles.push((await p2.screenshot()).toString("base64"));
}
await p2.setContent(`<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(4,480px);gap:0">${tiles.map((b, i) =>
  `<figure style="margin:0;position:relative"><img width="480" height="300" style="display:block" src="data:image/png;base64,${b}"><figcaption style="position:absolute;left:4px;top:4px;background:#000c;color:#fff;font:12px system-ui;padding:1px 4px">t=${times[i]}s</figcaption></figure>`).join("")}</body>`);
await p2.setViewportSize({ width: 1920, height: 900 });
const sheet = join(out, "04-contact-sheet.png");
await p2.screenshot({ path: sheet });
await ctx2.close();
await browser.close();
srv.close();

const sorted = frames.slice().sort((a, b) => a - b);
const res = {
  capture: "tools/capture.mjs", captureSha256: sha256(fileURLToPath(import.meta.url)), when: started, lens: name, sha, root, path, story: storyUrl || storyFile,
  headed: true, viewport: `${W}x${H}`, colorScheme: "light", tourSeconds, drivenBy: "input[type=range]", contactSheetBy: hasLens ? "__lens.seek" : "input[type=range]",
  shots: Object.fromEntries(Object.entries(shots).map(([k, f]) => [k, { file: f, sha256: sha256(f) }])),
  contactSheet: { file: sheet, sha256: sha256(sheet), times },
  video: { file: video, sha256: sha256(video), inGit: false },
  fps: { median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null, seconds: sorted.length, pass: sorted.length ? sorted[Math.floor(sorted.length / 2)] >= 30 : null },
  consoleErrors: errors, blockedRequests: blocked,
};
writeFileSync(join(out, "capture.json"), JSON.stringify(res, null, 2) + "\n");
console.log(`captured ${name} @ ${sha}: fps median ${res.fps.median}, ${errors.length} console errors, ${blocked.length} blocked requests -> ${out}; video ${video}`);
