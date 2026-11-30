// Player: ONE clock for a story. Every lens listens to it. No DOM here, so it also runs in Node tests.
// t is always story seconds. Draw from player.state() (stateAt), never from event history.
// Events: "tick" (t), "beat" (beat, index) when play reaches a beat, "seek" (t), "play", "pause", "speed", "mode", "end",
// "freeze" (beat, wall seconds at the current speed) when play crosses the climax beat (moment kit: the freeze frame).
import { stateAt, beatIndexAt, holdSeconds } from "../story/stateAt.mjs";
import { MOMENT, FOUND, RESCUE, momentRate, momentZone, climaxIndex } from "../story/moment.mjs";

export const SPEEDS = Object.freeze([1, 2, 4, 8]);
export const MODES = Object.freeze(["play", "step"]);
// The approach to the climax (player.approach): this many wall seconds at 1x, or less when the story gives less.
export const APPROACH = Object.freeze({ span: 4 });

export function createPlayer(story, opts = {}) {
  const h = {};
  const beats = story.beats;
  // Minimum hold (R5): inside beat i, story time runs slower when the gap to the next beat
  // is shorter than the hold, so each Now line stays holdSeconds() / speed on screen (max(1 s, chars/25); first stage max(0.5 s, chars/50)).
  const rate = beats.map((b, i) => {
    const end = i + 1 < beats.length ? beats[i + 1].t : story.duration;
    const gap = end - b.t;
    const hold = opts.hold === false ? 0 : holdSeconds(story, b);
    return gap <= 0 ? 1 : Math.min(1, gap / Math.max(hold, 1e-9));
  });

  // Moment kit (blocks/story/moment.mjs): story time slows around the climax beat (momentRate) and holds still for
  // MOMENT.freeze when play crosses it. Only inside the zone is the clock stepped in small pieces. Seek skips both.
  const zone = opts.moments === false ? null : momentZone(story);
  const STEP = 0.05; // story seconds per piece inside the zone

  // One rate rule for the clock and for approach(): the next piece of story time from t, inside beat i whose next boundary is `next`.
  // ds = story seconds the piece covers; r = story seconds per play second (the slower of the beat hold and the climax rate);
  // reached = the piece ends on `next`. advance() moves the clock with it; wallBetween() adds up ds / r with it.
  function piece(t, i, next) {
    let ds = next - t, m = 1, slow = false; // m is the moment multiplier over the piece; slow: t is inside the zone
    if (zone && t < zone[1] && next > zone[0]) {
      if (t < zone[0]) ds = Math.min(ds, zone[0] - t);
      else { ds = Math.min(ds, STEP, zone[1] - t); m = momentRate(story, t + ds / 2); slow = true; }
    }
    return { ds, r: Math.min(i >= 0 ? rate[i] : 1, m), reached: ds >= next - t - 1e-12, slow };
  }
  const nextOf = (i) => (i + 1 < beats.length ? beats[i + 1].t : story.duration);

  // Wall seconds at 1x that play needs to go from story time t0 to t1 (a beat time), with the rate advance() has at each story time
  // (no freeze). advance() asks for a new piece at every frame, so inside the zone this takes small steps (SUB story s), each at the
  // rate of the piece that starts there. That is the clock's real pace, the same at any frame rate; whole pieces would be off by up to 0.07 s.
  const SUB = 0.005;
  function wallBetween(t0, t1) {
    let t = t0, i = beatIndexAt(story, t), w = 0;
    while (t1 - t > 1e-12) {
      const next = Math.min(nextOf(i), t1), { ds, r, reached, slow } = piece(t, i, next);
      const adv = slow ? Math.min(ds, SUB) : ds, done = reached && adv === ds;
      w += adv / r; t = done ? next : t + adv;
      if (done && next < t1 - 1e-12) { i++; while (i + 1 < beats.length && beats[i + 1].t <= t) i++; }
    }
    return w;
  }

  // The approach window, from the story alone: it ends at the climax beat; it starts APPROACH.span wall s earlier, but not before
  // story time 0 and not while a found or rescue moment before the climax is still active. null: no climax, or moments off.
  const ap = (() => {
    const ci = zone ? climaxIndex(story) : -1;
    if (ci < 0) return null;
    const ct = beats[ci].t, a = ct - MOMENT.before * MOMENT.slow; // a: where the anticipation starts (story s)
    let lo = 0, hi = ct;
    if (wallBetween(0, ct) > APPROACH.span) { for (let n = 0; n < 60; n++) { const mid = (lo + hi) / 2; if (wallBetween(mid, ct) > APPROACH.span) lo = mid; else hi = mid; } lo = hi; }
    for (let moved = true; moved;) { // a found or rescue moment still running (or starting) in the window pushes the start to its end
      moved = false;
      for (const b of beats) {
        if (!b.moment || (b.moment.type !== "found" && b.moment.type !== "rescue") || b.t >= a) continue;
        const W = b.moment.type === "rescue" ? RESCUE : FOUND, end = Math.min(b.t + W.impact + W.reveal, a);
        if (end > lo + 1e-9) { lo = end; moved = true; }
      }
    }
    const from = Math.max(0, Math.min(lo, a)); // a is negative when the climax is before 0.5 story s: never start before the story
    return { ct, from, span: wallBetween(from, ct) };
  })();

  const p = {
    story,
    t: 0,
    speed: SPEEDS.includes(opts.speed) ? opts.speed : 1,
    mode: MODES.includes(opts.mode) ? opts.mode : "play",
    playing: false,
    freezeP: null, // null, or 0..1 while the climax freeze frame holds story time still
    cursor: -1,
    _last: 0,
    _freeze: 0, // freeze left, in play seconds (times speed), so it lasts MOMENT.freeze / speed on the wall

    on(ev, fn) { (h[ev] = h[ev] || []).push(fn); return p; },
    off(ev, fn) { h[ev] = (h[ev] || []).filter((f) => f !== fn); return p; },
    emit(ev, a, b) { (h[ev] || []).slice().forEach((f) => f(a, b)); },

    play() {
      if (p.t >= story.duration) p.seek(0);
      if (p.playing) return;
      p.playing = true; p._last = 0; p.emit("play");
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(frame);
    },
    pause() { if (!p.playing) return; p.playing = false; p.emit("pause"); },
    toggle() { p.playing ? p.pause() : p.play(); },
    setSpeed(x) { if (!SPEEDS.includes(x)) return; p.speed = x; p.emit("speed", x); },
    setMode(m) { if (!MODES.includes(m)) return; p.mode = m; p.emit("mode", m); },

    seek(t) {
      const n = Number(t);
      p.t = Math.max(0, Math.min(story.duration, Number.isFinite(n) ? n : 0));
      p.cursor = beatIndexAt(story, p.t); p._freeze = 0; p.freezeP = null;
      p.emit("seek", p.t); p.emit("tick", p.t);
    },
    // Next (dir 1) or previous (dir -1) beat. Previous goes to the start of the current beat first.
    // Beats may share a t (the later one wins), so "previous" is the last beat with a strictly smaller t, else 0.
    jump(dir) {
      const i = beatIndexAt(story, p.t);
      if (dir > 0) { if (i + 1 < beats.length) p.seek(beats[i + 1].t); else p.seek(story.duration); return; }
      if (i >= 0 && p.t - beats[i].t > 0.4) { p.seek(beats[i].t); return; }
      let j = i - 1;
      while (j >= 0 && beats[j].t >= beats[i].t - 1e-6) j--;
      p.seek(j >= 0 ? beats[j].t : 0);
    },

    // Move the clock by dt wall seconds (the slower of the per-beat hold rate and the climax rate). The rAF loop calls it; tests call it directly.
    advance(dt) {
      if (!p.playing || dt <= 0) return;
      let left = dt * p.speed;
      while (left > 1e-9 && p.playing) {
        if (p._freeze > 0) {
          const c = Math.min(left, p._freeze);
          p._freeze -= c; left -= c;
          p.freezeP = p._freeze > 1e-9 ? 1 - p._freeze / MOMENT.freeze : null; if (p.freezeP === null) p._freeze = 0;
          continue;
        }
        const i = p.cursor, next = nextOf(i);
        const { ds, r, reached } = piece(p.t, i, next), need = ds / r; // play seconds (times speed) until the piece ends
        if (need > left) { p.t += left * r; left = 0; break; }
        left -= need; p.t = reached ? next : p.t + ds;
        if (!reached) continue;
        if (i + 1 < beats.length) {
          p.cursor = i + 1;
          while (p.cursor + 1 < beats.length && beats[p.cursor + 1].t <= p.t) p.cursor++;
          p.emit("beat", beats[p.cursor], p.cursor);
          if (p.mode === "step") { p.emit("tick", p.t); p.pause(); return; }
          if (zone && beats.slice(i + 1, p.cursor + 1).some((b) => b.moment && b.moment.type === "climax")) {
            p._freeze = MOMENT.freeze; p.freezeP = 0; p.emit("freeze", beats[p.cursor], MOMENT.freeze / p.speed);
          }
        } else {
          p.emit("tick", p.t); p.playing = false; p.emit("end"); p.emit("pause"); return;
        }
      }
      p.emit("tick", p.t);
    },

    // Read-only: the approach to the climax at story time t (default: now), or null. { wall, p }: wall = wall seconds at 1x until the
    // climax beat, from the clock's own rate (so a hold that slows the window counts); p = 1 - wall / span, linear in wall time, 0 at
    // the start of the approach and 1 at the beat. A lens shows the countdown as wall / speed. The approach is APPROACH.span wall s at
    // 1x, or less when the story starts later or a found or rescue moment is still active. null before it, at and after the climax
    // beat (the 0.3 s freeze comes after 0.0), with moments off, and for a story with no climax. It never moves the clock.
    approach(t) {
      t = t == null ? p.t : Number(t);
      if (!ap || !Number.isFinite(t) || t < ap.from - 1e-9 || t >= ap.ct - 1e-9) return null;
      const wall = wallBetween(t, ap.ct);
      return { wall, p: Math.max(0, Math.min(1, 1 - wall / ap.span)) };
    },

    // stateAt(t) plus the clock's own settings.
    state(t) {
      const s = stateAt(story, t == null ? p.t : t);
      s.playing = p.playing; s.speed = p.speed; s.mode = p.mode;
      return s;
    },
  };

  function frame(ts) {
    if (!p.playing) return;
    if (!p._last) p._last = ts;
    const dt = Math.min(0.1, (ts - p._last) / 1000);
    p._last = ts;
    p.advance(dt);
    if (p.playing) requestAnimationFrame(frame);
  }

  p.seek(0);
  return p;
}
