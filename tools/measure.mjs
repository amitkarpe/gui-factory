// Measures a lens in a real headless browser: how much of the stage moves (Motion) and whether it flashes (Flash). Plan v3 of Issue #56.
//   node measure.mjs --lens lenses/arena/dist --stories /stories/demo-1.story.js,/stories/ops-change.story.js --what motion,flash [--out f.json]
//   --what motion|flash|motion,flash   --speeds 1,2,4,8 (flash)   --themes light,dark (flash)   --runs 3 (motion)   --attempts 6   --width 480 (motion)   --flash-width 960 (flash)
// How: headless Chrome at 1920x1080. The page is recorded as timestamped compositor frames (CDP screencast, scaled to --width px wide, PNG),
// not as a screenshot loop. A 4x4 px element that flips colour on every animation frame is added (and left out of every measure), so a
// still screen still paints and a dropped frame shows as a gap. A run is VALID only when no gap is over 20 ms from 0.5 wall s before the
// climax to the end of the reveal and through every rescue, and over 50 ms elsewhere. An invalid run is thrown away and run again (--attempts);
// when no attempt is valid the cell says "invalid" with the gaps. Nothing is relaxed.
// Motion: speed 1x. Stretch "before": the 4 wall s before the climax beat (the impact). Stretch "load": 5 to 7 s after play starts from 0.
//   Per 0.5 s window: the mean, over every frame that starts in it, of the share of stage pixels that changed by more than 16/255 between that
//   frame and the frame nearest 0.25 s later (by time stamp). The counter, title, caption, act card, target card and finding card are left out.
//   A cell's value is its worst window; 3 runs give the median and the spread.
// Flash: real playback from before the approach to after the reveal, and across every rescue. WCAG 2.2 general and red flash (tools/flash.mjs),
//   at most 2 of each in any 1 s window that fill 25% of a 341x256 CSS px rectangle. Nothing is left out but the tick.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { serve } from "./serve.mjs";
import { decodePng } from "./png.mjs";
import { parseStory } from "../blocks/story/load.mjs";
import { MOMENT, RESCUE } from "../blocks/story/moment.mjs";
import { approachWindow, climaxTime, timeAtWall } from "./approach-times.mjs";
import { detectFlashes, LIMIT } from "./flash.mjs";
import { checkGaps, strictRanges, storyAt, motionWindows, motionCellValue, median, spread } from "./measure-core.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url)), REPO = resolve(TOOLS, "..");
const VW = 1920, VH = 1080;
// What a window of motion leaves out. A lens that adds a counter, title or card of its own marks it with data-measure-mask.
export const MASK = ['[data-wow="now"]', "[data-moment-title]", "#mtitle", ".m-title", ".scrim", "#mcount", ".counters", ".hud", "#actcard .band", "#lock", "#findchip", ".finding", ".stage-line", ".next-chip", ".stage-head", "#mflow", "#mwall", "[data-measure-mask]"];
let QUERY = ""; // extra query for the lens page, set by --lens-query (the self-test uses it)
const WARM = 0.5; // seconds after play() that are not gap-checked: the lens starts its clock, uploads and compiles
const TICK = { x: VW - 4, y: VH - 4, w: 4, h: 4 };
const epoch = `(performance.timeOrigin + performance.now()) / 1000`;

const loadStory = (p) => parseStory(readFileSync(join(REPO, p), "utf8"));

/** One recording. o: { theme, speed, startT (null = from 0), endT (null = o.seconds), seconds, width }. */
async function record(browser, origin, lensDir, storyPath, o) {
  const query = QUERY ? "&" + QUERY : "";
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, colorScheme: o.theme || "light", serviceWorkers: "block" });
  try {
    // The lenses keep their theme in localStorage (arena-theme, xray-theme, film.theme), not in prefers-color-scheme: set all three before the page loads (Codex P1, PR 61)
    await ctx.addInitScript((t) => { try { for (const k of ["arena-theme", "xray-theme", "film.theme"]) localStorage.setItem(k, t); } catch {} }, o.theme || "light");
    const page = await ctx.newPage();
    await page.goto(`${origin}/${lensDir}/index.html?story=${encodeURIComponent(storyPath)}${query}`);
    await page.waitForFunction(() => window.__lens && typeof window.__lens.state === "function", null, { timeout: 15000 });
    const gotTheme = await page.evaluate(() => document.documentElement.dataset.theme || "light"); // a lens with no data-theme counts as light
    if (gotTheme !== (o.theme || "light")) throw new Error(`theme ${o.theme} was asked for but the lens shows ${gotTheme}`);
    await page.waitForTimeout(600);
    const region = await page.evaluate((masks) => {
      const d = document.createElement("div"); d.id = "__mtick";
      d.style.cssText = "position:fixed;right:0;bottom:0;width:4px;height:4px;z-index:2147483647;pointer-events:none";
      document.documentElement.append(d);
      let n = 0; const f = () => { d.style.background = n++ & 1 ? "#000" : "#fff"; requestAnimationFrame(f); }; requestAnimationFrame(f);
      const eff = (n) => { let o = 1; for (; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; }; // opacity of a card is its own times its parents'
      const m = (window.__m = { samples: [], rects: [] });
      setInterval(() => {
        const e = (performance.timeOrigin + performance.now()) / 1000; let t = NaN; try { t = window.__lens.state().t; } catch {}
        m.samples.push({ e, t });
        const rs = [];
        for (const s of masks) for (const n of document.querySelectorAll(s)) {
          const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || eff(n) < 0.02) continue; // off-screen cards keep their box but draw nothing
          const r = n.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) rs.push([r.x, r.y, r.width, r.height]);
        }
        m.rects.push({ e, rs });
      }, 40);
      let s = document.querySelector('[data-wow="stage"]'); // the stage is the nearest box that is not itself moved by the camera
      while (s && s !== document.body && getComputedStyle(s).transform !== "none") s = s.parentElement;
      const r = (s || document.body).getBoundingClientRect();
      return { x: Math.max(0, r.x), y: Math.max(0, r.y), w: Math.min(innerWidth, r.right) - Math.max(0, r.x), h: Math.min(innerHeight, r.bottom) - Math.max(0, r.y) };
    }, MASK);
    await page.evaluate(([t, s]) => { window.__lens.pause(); window.__lens.seek(t); window.__lens.speed(s); }, [o.startT ?? 0, o.speed || 1]);
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page), raw = [];
    cdp.on("Page.screencastFrame", (e) => { raw.push({ ts: e.metadata.timestamp, b64: e.data }); cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {}); });
    await cdp.send("Page.startScreencast", { format: "png", maxWidth: o.width, maxHeight: Math.round((o.width * VH) / VW), everyNthFrame: 1 });
    await page.waitForTimeout(300);
    const playE = await page.evaluate(`(() => { const e = ${epoch}; window.__lens.play(); return e; })()`);
    if (o.endT != null) await page.waitForFunction((end) => { try { return window.__lens.state().t >= end - 1e-6; } catch { return false; } }, o.endT, { timeout: (o.maxWall || 40) * 1000, polling: 50 }).catch(() => {});
    else await page.waitForTimeout(o.seconds * 1000);
    await page.waitForTimeout(o.after ?? 300);
    await cdp.send("Page.stopScreencast");
    const m = await page.evaluate(() => window.__m);
    return { raw, playE, region, samples: m.samples, rects: m.rects };
  } finally { await ctx.close(); }
}

// The frames of a run from play on, decoded (decode late for the motion pairs would save memory; one run is ~500 frames of 0.5 MB, fine).
function decodeFrames(rec) {
  const frames = rec.raw.filter((f) => f.ts >= rec.playE - 0.05).map((f) => { const p = decodePng(Buffer.from(f.b64, "base64")); return { ts: f.ts, data: p.data, w: p.width, h: p.height }; });
  rec.raw = null;
  return frames;
}

// A mask raster (1 = leave out) for the pair of frames at t0..t1: every rectangle seen from 0.08 s before to 0.08 s after, grown by 6 CSS px, and the tick.
function makeMaskFor(rec, w, h) {
  const s = w / VW, cache = new Map();
  return (t0, t1) => {
    const lo = Math.floor((t0 - 0.08) / 0.04), hi = Math.ceil((t1 + 0.08) / 0.04), key = lo + ":" + hi;
    if (cache.has(key)) return cache.get(key);
    const m = new Uint8Array(w * h), paint = (x, y, rw, rh) => { for (let yy = Math.max(0, Math.floor(y * s)); yy < Math.min(h, Math.ceil((y + rh) * s)); yy++) for (let xx = Math.max(0, Math.floor(x * s)); xx < Math.min(w, Math.ceil((x + rw) * s)); xx++) m[yy * w + xx] = 1; };
    for (const r of rec.rects) if (r.e >= t0 - 0.08 && r.e <= t1 + 0.08) for (const [x, y, rw, rh] of r.rs) paint(x - 6, y - 6, rw + 12, rh + 12);
    paint(TICK.x, TICK.y, TICK.w, TICK.h);
    cache.set(key, m);
    if (cache.size > 64) cache.delete(cache.keys().next().value);
    return m;
  };
}

// The real time at which the story first reaches story time t (a straight line between samples), or null.
function timeAt(samples, t) {
  for (let i = 1; i < samples.length; i++) if (samples[i].t >= t - 1e-6 && samples[i - 1].t < t - 1e-6) { const a = samples[i - 1], b = samples[i], k = (t - a.t) / (b.t - a.t || 1); return a.e + k * (b.e - a.e); }
  return null;
}

const log = (s) => process.stderr.write(s + "\n");

/** One valid run of a measure, retried while a gap is too long. fn(rec, frames) -> result. Returns { valid, attempts, gaps, ...result }. */
async function valid(browser, origin, lensDir, storyPath, o, story, analyse, attempts) {
  const bads = [];
  let last = null;
  for (let a = 1; a <= attempts; a++) {
    const rec = await record(browser, origin, lensDir, storyPath, o);
    const frames = decodeFrames(rec);
    const gaps = checkGaps(frames.filter((f) => f.ts >= rec.playE + WARM).map((f) => f.ts), rec.samples, strictRanges(story)); // the first 0.5 s after play() is warm-up
    if (!gaps.ok && frames.length >= 10 && a === attempts) { try { last = analyse(rec, frames); } catch {} } // kept only to show the manager what an invalid run read; it is never a result
    if (!gaps.ok || frames.length < 10) { bads.push({ attempt: a, frames: frames.length, worstStrict: gaps.worstStrict, worstLoose: gaps.worstLoose, bad: gaps.bad.slice(0, 8), badCount: gaps.bad.length }); log(`    invalid attempt ${a}: ${frames.length} frames, ${gaps.bad.length} gaps over the limit, worst strict ${gaps.worstStrict} ms, loose ${gaps.worstLoose} ms, first at ${gaps.bad[0] ? gaps.bad[0].at + " s, story " + gaps.bad[0].story.join("-") + (gaps.bad[0].strict ? " (strict)" : "") : "-"}`); continue; }
    return { valid: true, attempts: a, gaps: { worstStrict: gaps.worstStrict, worstLoose: gaps.worstLoose, frames: frames.length }, ...analyse(rec, frames) };
  }
  return { valid: false, attempts, invalid: bads, unvalidated: last };
}

// ---- Motion ----
async function motionCell(browser, origin, lensDir, storyPath, stretch, runs, attempts, width) {
  const story = loadStory(storyPath), ct = climaxTime(story), vals = [];
  if (stretch === "before" && ct === null) return { stretch, skipped: "no climax" };
  const o = stretch === "before"
    ? { speed: 1, startT: Math.max(0, (approachWindow(story)?.from ?? ct - 2.4) - 2.5), endT: ct, width, maxWall: 30 } // 2.5 s of lead-in, so the camera has settled after the jump
    : { speed: 1, startT: null, seconds: 7.6, width };
  const results = [];
  for (let r = 1; r <= runs; r++) {
    const res = await valid(browser, origin, lensDir, storyPath, o, story, (rec, frames) => {
      const w = frames[0].w, h = frames[0].h, s = w / VW;
      const reg = { x0: Math.round(rec.region.x * s), y0: Math.round(rec.region.y * s), x1: Math.round((rec.region.x + rec.region.w) * s), y1: Math.round((rec.region.y + rec.region.h) * s) };
      let from, to, note = null;
      if (stretch === "before") {
        to = timeAt(rec.samples, ct); from = to === null ? null : to - 4;
        const lead = timeAt(rec.samples, o.startT + 1e-6) ?? rec.playE; // the story may start the approach later than 4 wall s before
        if (from !== null && from < lead) { note = "approach shorter than 4 wall s: windows start at the first frame"; from = Math.max(from, lead); }
      } else { from = rec.playE + 5; to = rec.playE + 7; }
      if (from === null || to === null) return { value: NaN, windows: [], error: "never reached the climax beat" };
      if (process.env.MEASURE_DEBUG) { const mf = makeMaskFor(rec, w, h)(from, from + 0.3); let c = 0; for (const v of mf) c += v; log(`    debug: frame ${w}x${h}, region ${JSON.stringify(reg)}, mask covers ${(c / (w * h) * 100).toFixed(1)}%, from ${(from - rec.playE).toFixed(2)} to ${(to - rec.playE).toFixed(2)} after play, rects ${rec.rects.length}, frames ${frames.length}, first ${(frames[0].ts - rec.playE).toFixed(2)}`); }
      const wins = motionWindows(frames, w, reg, from, to, makeMaskFor(rec, w, h));
      const cv = motionCellValue(wins); if (!cv) return { value: NaN, windows: [], error: "no window had a frame pair" };
      return { value: cv.still, busiest: cv.busiest, windows: wins.map((x) => ({ at: +(x.t0 - from).toFixed(2), value: +(x.value * 100).toFixed(2), pairs: x.pairs })), note, region: { px: reg, frame: [w, h] } };
    }, attempts);
    results.push(res);
    if (res.valid) { vals.push(res.value); log(`  ${stretch} run ${r}: ${(res.value * 100).toFixed(2)}% (${res.gaps.frames} frames, worst gap strict ${res.gaps.worstStrict} ms)`); }
    else log(`  ${stretch} run ${r}: INVALID after ${attempts} attempts`);
  }
  const ok = vals.length === runs;
  return { stretch, median: ok ? +(median(vals) * 100).toFixed(2) : null, busiestMedian: ok ? +(median(results.map((x) => x.busiest)) * 100).toFixed(2) : null, min: ok ? +(spread(vals).min * 100).toFixed(2) : null, max: ok ? +(spread(vals).max * 100).toFixed(2) : null, runs: results };
}

// ---- Flash ----
// The segments to play: the climax (from before the approach to after the reveal) and every rescue.
export function flashSegments(story, speed = 1) {
  const segs = [], ct = climaxTime(story);
  if (ct !== null) { const w = approachWindow(story); segs.push({ name: "climax", startT: Math.max(0, (w ? w.from : ct - 2.4) - 0.6), endT: Math.min(story.duration, ct + MOMENT.after * MOMENT.slow + 1.2) }); }
  for (const b of story.beats) if (b.moment && b.moment.type === "rescue") segs.push({ name: "rescue " + b.id, startT: Math.max(0, b.t - Math.max(1.5, speed * (WARM + 1))), endT: Math.min(story.duration, b.t + RESCUE.impact + RESCUE.reveal + 1.5) }); // the lead-in covers the 0.5 wall s warm-up at any speed, so the whole rescue is gap-checked (Codex P2, PR 61)
  return segs;
}

async function flashCell(browser, origin, lensDir, storyPath, seg, speed, theme, attempts, width) {
  const story = loadStory(storyPath);
  const res = await valid(browser, origin, lensDir, storyPath, { theme, speed, startT: seg.startT, endT: seg.endT, width, maxWall: 40 / Math.min(speed, 4) + 10 }, story, (rec, frames) => {
    const w = frames[0].w, h = frames[0].h;
    const d = detectFlashes(frames.map((f) => ({ ts: f.ts, data: f.data })), { w, h, cssW: VW, ignore: [TICK] });
    const pick = (x) => ({ worst: x.worst, at: x.at ? { t0: +(x.at.t0 - rec.playE).toFixed(2), t1: +(x.at.t1 - rec.playE).toFixed(2), story: [+storyAt(rec.samples, x.at.t0).toFixed(2), +storyAt(rec.samples, x.at.t1).toFixed(2)], rect: x.at.rect, fraction: x.at.fraction } : null, fractions: x.fractions.map((f) => ({ flashes: f.flashes, fraction: f.fraction, atStory: +storyAt(rec.samples, f.t1).toFixed(2), rect: f.rect })) });
    return { general: pick(d.general), red: pick(d.red), seconds: +(frames.at(-1).ts - frames[0].ts).toFixed(1) };
  }, attempts);
  return { segment: seg.name, speed, theme, ...res };
}

// ---- command line ----
async function main() {
  const argv = process.argv.slice(2), get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const lensDir = (get("--lens") || "").replace(/^\/+|\/+$/g, "");
  if (!lensDir) { console.error("usage: node measure.mjs --lens lenses/<name>/dist [--stories /stories/a.story.js,...] [--what motion,flash] [--out file.json]  (see the head of this file)"); process.exit(2); }
  const stories = (get("--stories") || "/stories/demo-1.story.js,/stories/deploy-rollback.story.js,/stories/ops-change.story.js,/stories/nextflow-run.story.js").split(",");
  const what = (get("--what") || "motion,flash").split(","), speeds = (get("--speeds") || "1,2,4,8").split(",").map(Number), themes = (get("--themes") || "light,dark").split(",");
  const query = get("--lens-query", ""), runs = Number(get("--runs", 3)), attempts = Number(get("--attempts", 6)), width = Number(get("--width", 480)), flashWidth = Number(get("--flash-width", 960)), out = get("--out");
  QUERY = query;
  const stretches = (get("--stretches") || "before,load").split(",");
  const { srv, origin } = await serve(REPO, {});
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const result = { lens: lensDir, when: new Date().toISOString(), width, flashWidth, limit: LIMIT, stories: {} };
  const save = () => { if (out) writeFileSync(out, JSON.stringify(result, null, 1)); };
  try {
    for (const sp of stories) {
      const story = loadStory(sp), r = (result.stories[sp] = {});
      if (what.includes("motion")) { r.motion = {}; for (const st of stretches) { log(`${lensDir} ${sp} motion ${st}`); r.motion[st] = await motionCell(browser, origin, lensDir, sp, st, runs, attempts, width); save(); } }
      if (what.includes("flash")) {
        r.flash = [];
        for (const speed of speeds) for (const seg of flashSegments(story, speed)) for (const theme of themes) {
          log(`${lensDir} ${sp} flash ${seg.name} ${theme} ${speed}x`);
          const c = await flashCell(browser, origin, lensDir, sp, seg, speed, theme, attempts, flashWidth);
          if (c.valid) log(`  general ${c.general.worst} (share at 3: ${(c.general.fractions.find((f) => f.flashes === 3)?.fraction ?? 0)}), red ${c.red.worst}`); else log("  INVALID after " + attempts + " attempts");
          r.flash.push(c); save();
        }
      }
    }
  } finally { await browser.close(); srv.close(); }
  save();
  if (!out) console.log(JSON.stringify(result, null, 1));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });
