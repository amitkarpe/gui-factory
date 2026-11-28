// Moment kit: the numbers a lens needs for a "climax" or "found" beat. Pure: no DOM, no clock, Node and browser.
// A story marks a beat with `moment` (docs/STORY-FORMAT.md, "Moments"); the lens draws the effect, the kit only gives numbers.
// Calm mode is the lens's job (gentle: no shake or glitch). The 2-flashes-per-second limit stays in force.

// Beat types that count as a request (R2 section 4, R3 R11). One rule for every lens. (Lives here so stateAt can import this file.)
export const REQUEST_TYPES = Object.freeze(["look", "probe", "try", "proof"]);

// WALL seconds at 1x. Story seconds = wall seconds x rate, so the slow parts are slow x seconds in story time.
// slow: story-time rate in anticipation and reveal. before/after: wall length of anticipation and reveal.
// freeze: the player holds story time still this long at the climax beat. aftermath: wall length of the aftermath, at normal speed.
// ramp: story seconds to ease the rate into and out of the slow part.
export const MOMENT = Object.freeze({ slow: 0.25, before: 2, after: 2, freeze: 0.3, aftermath: 2, ramp: 0.4 });
// A "found" moment is short and never slows the clock (story seconds): impact, then reveal.
export const FOUND = Object.freeze({ impact: 0.15, reveal: 1 });
// A "rescue" moment is the good news after trouble (a rollback, a fix): it never slows the clock and never flashes. Its impact is
// long enough for the green token to travel the whole path (story seconds), then the reveal.
export const RESCUE = Object.freeze({ impact: 0.6, reveal: 1.4 });
// The pulse of a real request lasts this many story seconds after its beat (pulsesAt).
export const PULSE = 1;

const EPS = 1e-6;
const SLOW_BEFORE = MOMENT.before * MOMENT.slow; // story s of anticipation
const SLOW_AFTER = MOMENT.after * MOMENT.slow; // story s of reveal
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const shortOf = (b) => (b.moment.type === "rescue" ? RESCUE : FOUND);
const climaxOf = (b) => b.moment !== undefined && b.moment.type === "climax";

/** Index of the climax beat, or -1. The checker allows at most one; if a bad story has more, the first wins. */
export function climaxIndex(story) {
  return story.beats.findIndex(climaxOf);
}

/** [from, to] story seconds where the clock is slowed or easing (anticipation and reveal plus both ramps), or null. */
export function momentZone(story) {
  const i = climaxIndex(story);
  if (i < 0) return null;
  const t = story.beats[i].t;
  return [t - SLOW_BEFORE - MOMENT.ramp, t + SLOW_AFTER + MOMENT.ramp];
}

function make(b, index, phase, p, k) {
  const m = b.moment, actor = m.actor === undefined ? b.actor : m.actor, path = m.path || [m.target];
  return {
    type: m.type, beat: b, index, phase, p, k, hot: phase !== "anticipation", actor, target: m.target, path, effect: m.effect === undefined ? null : m.effect,
    title: m.title, cause: m.cause === undefined ? b.plain : m.cause, aftermath: m.aftermath === undefined ? null : m.aftermath, focus: [...new Set([actor, m.target, ...path])],
  };
}

/**
 * The cause sentence to show as the caption (the "Now" line) while the climax anticipation runs, or null. The anticipation is the
 * last MOMENT.before wall seconds before the climax beat (story seconds: MOMENT.before x MOMENT.slow); it applies only when the
 * climax has its own `cause`. stateAt uses it for `now`, so the caption says how it happens while the scene builds, never the
 * old beat's line. From the impact on the caption is the beat's `plain` again.
 */
export function anticipationCause(story, t) {
  const m = momentAt(story, t);
  return m && m.type === "climax" && m.phase === "anticipation" && m.beat.moment.cause !== undefined ? m.beat.moment.cause : null;
}

/**
 * The moment active at story time t, or null.
 * Climax phases: "anticipation" (2 wall s before the beat, slow-mo, the cause travels the path: p along it), "impact" (exactly at
 * the beat: the player holds still for MOMENT.freeze; p is 0), "reveal" (2 wall s after, slow-mo, the effect travels back), "aftermath"
 * (the next 2 s at normal speed). Found and rescue: "impact" then "reveal", short, no slow-mo (found: 0.15 s + 1 s; rescue: 0.6 s + 1.4 s, p is the green token on the path in the impact). p is 0..1 inside the phase; k is 0..1 overall
 * strength (ramps in, holds, ramps out; for found it is 1 at the impact and eases out). hot is false in the anticipation and true from
 * the impact on (always true for found): until hot, the target and the token must not show the effect colour. The climax wins when windows overlap;
 * between found moments the nearer beat wins.
 */
export function momentAt(story, t) {
  t = Number(t);
  if (!Number.isFinite(t)) return null;
  const beats = story.beats, ci = climaxIndex(story);
  if (ci >= 0) {
    const b = beats[ci], a = b.t - SLOW_BEFORE, z = b.t + SLOW_AFTER + MOMENT.aftermath;
    if (t >= a - EPS && t <= z + EPS) {
      const k = Math.min(smooth((t - a) / MOMENT.ramp), smooth((z - t) / MOMENT.ramp));
      if (Math.abs(t - b.t) <= EPS) return make(b, ci, "impact", 0, k);
      if (t < b.t) return make(b, ci, "anticipation", (t - a) / SLOW_BEFORE, k);
      if (t <= b.t + SLOW_AFTER) return make(b, ci, "reveal", (t - b.t) / SLOW_AFTER, k);
      return make(b, ci, "aftermath", (t - b.t - SLOW_AFTER) / MOMENT.aftermath, k);
    }
  }
  let best = null;
  beats.forEach((b, i) => {
    if (!b.moment || (b.moment.type !== "found" && b.moment.type !== "rescue")) return;
    const d = t - b.t, W = shortOf(b);
    if (d < -EPS || d > W.impact + W.reveal) return;
    if (best && Math.abs(d) >= Math.abs(t - best.beat.t)) return;
    best = d < W.impact ? make(b, i, "impact", Math.max(0, d) / W.impact, 1)
      : make(b, i, "reveal", (d - W.impact) / W.reveal, 1 - smooth((d - W.impact) / W.reveal));
  });
  return best;
}

/** Story-time multiplier at story time t: MOMENT.slow in anticipation and reveal, easing to 1 over MOMENT.ramp story s; 1 elsewhere. */
export function momentRate(story, t) {
  t = Number(t);
  const ci = climaxIndex(story);
  if (ci < 0 || !Number.isFinite(t)) return 1;
  const c = story.beats[ci].t;
  const away = Math.max(0, Math.abs(t - c) - (t < c ? SLOW_BEFORE : SLOW_AFTER)); // story s outside the slow part
  return MOMENT.slow + (1 - MOMENT.slow) * smooth(away / MOMENT.ramp);
}

/**
 * The real request events near t, for the quiet stretches of a story. Every request beat (REQUEST_TYPES) is one event that
 * lasts PULSE story seconds after beat.t: { beat, index, from, to, place, p } with p 0..1. from and to are actor ids
 * (a beat to itself with a place is the actor reaching that place). Nothing is invented: no request beat, no pulse.
 */
export function pulsesAt(story, t) {
  t = Number(t);
  if (!Number.isFinite(t)) return [];
  const out = [];
  story.beats.forEach((b, index) => {
    const d = t - b.t;
    if (!REQUEST_TYPES.includes(b.type) || d < -EPS || d >= PULSE) return;
    out.push({ beat: b, index, from: b.from, to: b.to, place: b.place === undefined ? null : b.place, p: Math.max(0, d) / PULSE });
  });
  return out;
}
