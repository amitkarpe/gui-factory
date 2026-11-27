// Moment kit: the numbers a lens needs for a "climax" or "found" beat. Pure: no DOM, no clock, Node and browser.
// A story marks a beat with `moment` (docs/STORY-FORMAT.md, "Moments"); the lens draws the effect, the kit only gives numbers.
// Calm mode is the lens's job (gentle: no shake or glitch). The 2-flashes-per-second limit stays in force.

// Seconds are WALL seconds at 1x, except foundZoom (a scale). Story seconds = wall seconds x rate.
export const MOMENT = Object.freeze({ slow: 0.25, before: 2, after: 2, ramp: 0.4, foundZoom: 1.2 });
// A "found" moment is short and does not slow the clock: 0.6 story s before the beat, 1.2 story s after.
export const FOUND = Object.freeze({ before: 0.6, after: 1.2 });
// The climax "hit" phase: the first 0.1 story s from the beat (0.4 wall s at the slow rate).
export const HIT = 0.1;

// The climax window in story seconds: 2 wall s at the slow rate is 0.5 story s each side of the beat.
const CLIMAX = Object.freeze({ before: MOMENT.before * MOMENT.slow, after: MOMENT.after * MOMENT.slow });

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** Index of the climax beat, or -1. The checker allows at most one; if a bad story has more, the first wins. */
export function climaxIndex(story) {
  return story.beats.findIndex((b) => b.moment === "climax");
}

/** [from, to] story seconds where the clock is slowed or ramping (the slow window plus both ramps), or null. */
export function momentZone(story) {
  const i = climaxIndex(story);
  if (i < 0) return null;
  const t = story.beats[i].t;
  return [t - CLIMAX.before - MOMENT.ramp, t + CLIMAX.after + MOMENT.ramp];
}

const focusOf = (b) => [...new Set([b.actor, b.from, b.to, b.place].filter((x) => x !== undefined))];

function make(kind, b, index, phase, k) {
  return { kind, beat: b, index, phase, k, focus: focusOf(b), title: b.title, aftermath: b.aftermath };
}

/**
 * The moment active at story time t, or null. k is 0..1 strength: it ramps in over MOMENT.ramp story s, holds, ramps out.
 * The climax wins when windows overlap; between found moments the nearest beat wins.
 */
export function momentAt(story, t) {
  t = Number(t);
  if (!Number.isFinite(t)) return null;
  const beats = story.beats;
  const strength = (a, z) => Math.min(smooth((t - a) / MOMENT.ramp), smooth((z - t) / MOMENT.ramp));
  const ci = climaxIndex(story);
  if (ci >= 0) {
    const b = beats[ci], a = b.t - CLIMAX.before, z = b.t + CLIMAX.after;
    if (t >= a && t <= z) return make("climax", b, ci, t < b.t ? "before" : t < b.t + HIT ? "hit" : "after", strength(a, z));
  }
  let best = null;
  beats.forEach((b, i) => {
    if (b.moment !== "found") return;
    const a = b.t - FOUND.before, z = b.t + FOUND.after;
    if (t < a || t > z) return;
    if (!best || Math.abs(t - b.t) < Math.abs(t - best.beat.t)) best = make("found", b, i, t < b.t ? "before" : t < b.t + HIT ? "hit" : "after", strength(a, z));
  });
  return best;
}

/** Story-time multiplier at story time t: MOMENT.slow inside the climax window, easing back to 1 over MOMENT.ramp story s. */
export function momentRate(story, t) {
  const zone = momentZone(story);
  t = Number(t);
  if (!zone || !Number.isFinite(t)) return 1;
  const ci = climaxIndex(story), c = story.beats[ci].t;
  const away = Math.max(0, Math.abs(t - c) - (t < c ? CLIMAX.before : CLIMAX.after)); // story s outside the slow window
  return MOMENT.slow + (1 - MOMENT.slow) * smooth(away / MOMENT.ramp);
}

