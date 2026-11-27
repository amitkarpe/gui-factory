// Player: ONE clock for a story. Every lens listens to it. No DOM here, so it also runs in Node tests.
// t is always story seconds. Draw from player.state() (stateAt), never from event history.
// Events: "tick" (t), "beat" (beat, index) when play reaches a beat, "seek" (t), "play", "pause", "speed", "mode", "end",
// "freeze" (beat, wall seconds at the current speed) when play crosses the climax beat (moment kit: the freeze frame).
import { stateAt, beatIndexAt, holdSeconds } from "../story/stateAt.mjs";
import { MOMENT, momentRate, momentZone } from "../story/moment.mjs";

export const SPEEDS = Object.freeze([1, 2, 4, 8]);
export const MODES = Object.freeze(["play", "step"]);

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
        const i = p.cursor, rb = i >= 0 ? rate[i] : 1;
        const next = i + 1 < beats.length ? beats[i + 1].t : story.duration;
        let ds = next - p.t, m = 1; // story seconds this piece covers, and the moment multiplier over it
        if (zone && p.t < zone[1] && next > zone[0]) {
          if (p.t < zone[0]) ds = Math.min(ds, zone[0] - p.t);
          else { ds = Math.min(ds, STEP, zone[1] - p.t); m = momentRate(story, p.t + ds / 2); }
        }
        const reached = ds >= next - p.t - 1e-12;
        const r = Math.min(rb, m), need = ds / r; // the slower of the beat hold and the climax rate; play seconds (times speed) until the piece ends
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
