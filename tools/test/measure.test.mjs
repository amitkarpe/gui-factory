// Unit tests for the pure parts of tools/measure.mjs (measure-core.mjs): frame gaps, moment windows, the motion share. No browser. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseStory } from "../../blocks/story/load.mjs";
import { GAP_MS, STEP, median, spread, strictRanges, storyAt, checkGaps, changedShare, motionWindows, motionCellValue } from "../measure-core.mjs";
import { climaxTime } from "../approach-times.mjs";

const real = (name) => parseStory(readFileSync(fileURLToPath(new URL("../../stories/" + name + ".story.js", import.meta.url)), "utf8"));

test("limits are the plan's: 20 ms near the climax and in a rescue, 50 ms elsewhere", () => assert.deepEqual({ ...GAP_MS }, { strict: 20, loose: 50 }));

test("median and spread", () => {
  assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 10]), 2.5);
  assert.deepEqual(spread([4, 1, 9]), { min: 1, max: 9 });
});

test("strict ranges: the climax from 0.5 wall s before the beat to the end of the reveal; every rescue", () => {
  const d = real("demo-1"), ct = climaxTime(d), [r] = strictRanges(d);
  assert.ok(r[0] < ct && ct - r[0] < 0.5 && ct - r[0] > 0.05, "0.5 wall s before is a few tenths of story s at the slow rate: " + (ct - r[0]));
  assert.ok(Math.abs(r[1] - (ct + 0.5)) < 1e-9);
  const dr = real("deploy-rollback"), rs = strictRanges(dr), rescue = dr.beats.find((b) => b.moment && b.moment.type === "rescue");
  assert.equal(rs.length, 2);
  assert.ok(rs.some(([a, b]) => a === rescue.t && Math.abs(b - (rescue.t + 2)) < 1e-9));
});

test("storyAt: straight lines between samples, clamped at the ends, flat in a freeze", () => {
  const s = [{ e: 10, t: 0 }, { e: 11, t: 2 }, { e: 12, t: 2 }, { e: 13, t: 3 }];
  assert.equal(storyAt(s, 9), 0); assert.equal(storyAt(s, 10.5), 1); assert.equal(storyAt(s, 11.5), 2); assert.equal(storyAt(s, 12.5), 2.5); assert.equal(storyAt(s, 99), 3);
});

// Frame times at 60 Hz with chosen gaps (ms) added.
const clock = (n, slow = {}) => { const ts = [100]; for (let i = 1; i < n; i++) ts.push(ts[i - 1] + (slow[i] ?? 1000 / 60) / 1000); return ts; };
const samples = (t0, t1, e0 = 100, e1 = 110) => [{ e: e0, t: t0 }, { e: e1, t: t1 }]; // story time runs straight from t0 to t1 over the clip

test("a clean 60 Hz clip is valid", () => {
  const g = checkGaps(clock(120), samples(0, 2), [[5, 6]]);
  assert.equal(g.ok, true); assert.ok(g.worstLoose < 17);
});

test("a 25 ms gap is fine elsewhere but over the limit inside a strict range", () => {
  const ts = clock(120, { 60: 25 }); // the gap ends at frame 60, about 1.0 s into the clip
  assert.equal(checkGaps(ts, samples(0, 20), [[100, 101]]).ok, true, "story time 0..20 is far from the range");
  const bad = checkGaps(ts, samples(0, 20, 100, 102), [[9.5, 10.5]]); // the gap sits near story t = 10
  assert.equal(bad.ok, false); assert.equal(bad.bad[0].strict, true); assert.ok(Math.abs(bad.bad[0].ms - 25) < 0.1);
});

test("a 60 ms gap fails even outside a strict range; 50 ms passes there; 20 ms passes in a range; 21 ms does not", () => {
  assert.equal(checkGaps(clock(60, { 30: 60 }), samples(0, 1), []).ok, false);
  assert.equal(checkGaps(clock(60, { 30: 50 }), samples(0, 1), []).ok, true);
  assert.equal(checkGaps(clock(60, { 30: 20 }), samples(0, 1), [[0, 1]]).ok, true);
  assert.equal(checkGaps(clock(60, { 30: 21 }), samples(0, 1), [[0, 1]]).ok, false);
});

test("changedShare: a step of 16 does not count, 17 does; masked pixels are left out; the region limits the count", () => {
  const w = 4, h = 2, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { a[i * 4 + 3] = b[i * 4 + 3] = 255; }
  b[0] = STEP; b[4] = STEP + 1; b[8 + 1] = 200; // pixel 0: 16 (no), pixel 1: 17 (yes), pixel 2: 200 in G (yes)
  const all = { x0: 0, y0: 0, x1: w, y1: h };
  assert.equal(changedShare(a, b, w, all, null), 2 / 8);
  const mask = new Uint8Array(w * h); mask[2] = 1;
  assert.equal(changedShare(a, b, w, all, mask), 1 / 7);
  assert.equal(changedShare(a, b, w, { x0: 0, y0: 1, x1: w, y1: 2 }, null), 0);
});

test("motion windows pair frames by time stamp, not by index, so a dropped frame cannot fake or hide motion", () => {
  // 1 px, grey flips every 0.25 s at exactly the pair distance: every pair differs. Frame times have holes.
  const frame = (ts) => ({ ts, data: Uint8Array.from([Math.floor(ts / 0.25 + 1e-6) % 2 ? 255 : 0, 0, 0, 255]) });
  const times = []; for (let i = 0; i < 120; i++) if (i % 7 !== 3) times.push(i / 60); // some frames missing
  const w = motionWindows(times.map(frame), 1, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 2, () => null);
  assert.equal(w.length, 4);
  for (const x of w.slice(0, 3)) assert.ok(x.value > 0.8, "window " + x.t0 + " reads " + x.value);
  const still = motionWindows(times.map((t) => ({ ts: t, data: Uint8Array.from([5, 5, 5, 255]) })), 1, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 2);
  assert.ok(still.every((x) => x.value === 0));
});

test("a pair never reaches past the end of the stretch (the impact flash must not leak into the window before it)", () => {
  const frame = (ts) => ({ ts, data: Uint8Array.from([ts > 1.9 ? 255 : 0, 0, 0, 255]) }); // a flash at 1.9 s
  const times = []; for (let i = 0; i < 150; i++) times.push(i / 60);
  const w = motionWindows(times.map(frame), 1, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 1.9);
  assert.ok(w.every((x) => !x.pairs || x.value === 0), JSON.stringify(w));
});

test("a motion cell's value is its stillest window, the busiest is kept apart; windows with no frame pair do not count (baseline of 1 Dec 2026)", () => {
  const wins = [{ value: 0.0128, pairs: 30 }, { value: 0.005, pairs: 30 }, { value: 0.271, pairs: 30 }, { value: 0, pairs: 0 }];
  assert.deepEqual(motionCellValue(wins), { still: 0.005, busiest: 0.271 });
  assert.equal(motionCellValue([{ value: 0, pairs: 0 }]), null);
  assert.equal(motionCellValue([]), null);
});
