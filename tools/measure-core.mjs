// The pure parts of tools/measure.mjs: frame gaps, moment windows, the motion share, median and spread. Node only; tested in test/measure.test.mjs.
import { MOMENT, RESCUE } from "../blocks/story/moment.mjs";
import { climaxTime, timeAtWall } from "./approach-times.mjs";

export const GAP_MS = Object.freeze({ strict: 20, loose: 50 }); // plan v3: 20 ms from 0.5 wall s before the climax to the end of the reveal and through a rescue
export const STEP = 16; // a pixel "changes" when any channel differs by more than this (of 255)
export const WINDOW = 0.5, LAG = 0.25; // seconds: the motion window and the distance between the two frames of a pair

export const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const spread = (a) => ({ min: Math.min(...a), max: Math.max(...a) });

/** Story time ranges [from, to] (story seconds) where frames must come at most 20 ms apart: the climax from 0.5 wall s before the beat to the end of the reveal, and every rescue moment. */
export function strictRanges(story) {
  const r = [], ct = climaxTime(story);
  if (ct !== null) r.push([timeAtWall(story, 0.5) ?? ct, ct + MOMENT.after * MOMENT.slow]);
  for (const b of story.beats) if (b.moment && b.moment.type === "rescue") r.push([b.t, b.t + RESCUE.impact + RESCUE.reveal]);
  return r;
}

/** Story time at epoch second e, from samples [{e, t}] by straight lines between them. */
export function storyAt(samples, e) {
  if (!samples.length) return NaN;
  if (e <= samples[0].e) return samples[0].t;
  for (let i = 1; i < samples.length; i++) if (e <= samples[i].e) { const a = samples[i - 1], b = samples[i], k = (e - a.e) / (b.e - a.e || 1); return a.t + k * (b.t - a.t); }
  return samples.at(-1).t;
}

/**
 * Frame gaps. ts: frame times (epoch s) of the frames from `from` on. A gap whose story time overlaps a strict range must be <= 20 ms,
 * any other gap <= 50 ms. Returns { ok, worstStrict, worstLoose, bad: [{ at, ms, strict }] }; at = seconds after the first frame.
 */
export function checkGaps(ts, samples, strict) {
  const bad = [], t0 = ts[0];
  let worstStrict = 0, worstLoose = 0;
  for (let i = 1; i < ts.length; i++) {
    const ms = (ts[i] - ts[i - 1]) * 1000, a = storyAt(samples, ts[i - 1]), b = storyAt(samples, ts[i]);
    const lo = Math.min(a, b), hi = Math.max(a, b), isStrict = strict.some(([x, y]) => hi >= x && lo <= y);
    if (isStrict) worstStrict = Math.max(worstStrict, ms); else worstLoose = Math.max(worstLoose, ms);
    if (ms > (isStrict ? GAP_MS.strict : GAP_MS.loose) + 1e-6) bad.push({ at: +(ts[i - 1] - t0).toFixed(3), ms: +ms.toFixed(1), strict: isStrict, story: [+lo.toFixed(2), +hi.toFixed(2)] });
  }
  return { ok: bad.length === 0, worstStrict: +worstStrict.toFixed(1), worstLoose: +worstLoose.toFixed(1), bad };
}

/**
 * Share (0..1) of the stage pixels that changed between two RGBA frames a and b (w px wide). region {x0, y0, x1, y1} in frame px;
 * mask (Uint8Array w*h, 1 = leave out) or null. A pixel changed when any of R, G, B differs by more than STEP.
 */
export function changedShare(a, b, w, region, mask) {
  let n = 0, c = 0;
  for (let y = region.y0; y < region.y1; y++) for (let x = region.x0; x < region.x1; x++) {
    const p = y * w + x;
    if (mask && mask[p]) continue;
    n++;
    const o = p * 4;
    if (Math.abs(a[o] - b[o]) > STEP || Math.abs(a[o + 1] - b[o + 1]) > STEP || Math.abs(a[o + 2] - b[o + 2]) > STEP) c++;
  }
  return n ? c / n : 0;
}

/**
 * Motion windows. frames: [{ ts, data }] (data may be a function returning the RGBA buffer, to decode late). From `from` to `to` (epoch s),
 * windows of 0.5 s: each frame starting in the window is paired with the frame nearest 0.25 s later (by time stamp; both must lie inside
 * from..to), and the window's value is the mean share over its pairs. maskFor(t0, t1) gives the mask for a pair (or null).
 * Returns [{ t0, t1, value, pairs }]; the worst window is the cell value.
 */
export function motionWindows(frames, w, region, from, to, maskFor = () => null) {
  const get = (f) => (typeof f.data === "function" ? f.data() : f.data);
  const out = [];
  for (let t0 = from; t0 + 1e-9 < to; t0 += WINDOW) {
    const t1 = Math.min(t0 + WINDOW, to), shares = [];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.ts < t0 - 1e-9 || f.ts >= t1 - 1e-9) continue;
      let j = -1, best = Infinity;
      for (let k = i + 1; k < frames.length; k++) { const d = Math.abs(frames[k].ts - (f.ts + LAG)); if (d < best) { best = d; j = k; } else if (frames[k].ts > f.ts + LAG) break; }
      if (j < 0 || frames[j].ts > to + 1e-9 || best > 0.02) continue;
      shares.push(changedShare(get(f), get(frames[j]), w, region, maskFor(f.ts, frames[j].ts)));
    }
    out.push({ t0, t1, value: shares.length ? shares.reduce((x, y) => x + y, 0) / shares.length : NaN, pairs: shares.length });
  }
  return out;
}

/** A motion cell's value from its 0.5 s windows (each { value 0..1, pairs }): the plan's "worst window" for a floor is the STILLEST one
 *  (a stretch must never go near-still); the busiest is kept for information. null when no window has a frame pair. */
export function motionCellValue(wins) {
  const v = wins.filter((x) => x.pairs).map((x) => x.value);
  return v.length ? { still: Math.min(...v), busiest: Math.max(...v) } : null;
}
