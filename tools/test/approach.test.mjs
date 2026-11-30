// Unit tests for player.approach(t): the wall seconds left until the climax beat, from the clock's own rate (no browser). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseStory } from "../../blocks/story/load.mjs";
import { createPlayer, APPROACH } from "../../blocks/player/player.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const real = (name) => parseStory(readFileSync(here("../../stories/" + name + ".story.js"), "utf8"));
const beat = (id, t, extra = {}) => ({ id, t, type: "record", stage: "s", actor: "a", from: "a", to: "b", title: id, plain: "x", why: "y", ...extra });
const story = (beats, duration = 60) => ({ storyFormat: "1.0", id: "m", duration, stages: [{ id: "s", name: "S", t: 0 }, { id: "s2", name: "S2", t: 0.1 }], beats });
const CLIMAX = { type: "climax", actor: "a", target: "tg", path: ["pa", "mid", "tg"], effect: "marker", title: "Big moment", aftermath: "Plain words." };
const climaxT = (s) => s.beats.find((b) => b.moment && b.moment.type === "climax").t;

// Play from story time t0 in small frames. Return the wall seconds at 1x that passed until the player crossed the climax beat, and every
// frame's { elapsed, wall, p } while approach() was not null. A frame is at most 0.008 wall s at 1x, so 0.05 s is a real tolerance.
function run(s, t0, speed, opts = {}) {
  const p = createPlayer(s, { speed, ...opts }), dt = 1 / 120 / speed, frames = [];
  p.seek(t0); p.play();
  let frozen = false; p.on("freeze", () => { frozen = true; });
  let elapsed = 0, e0 = null; // elapsed counts from the first frame where approach() is on
  for (let n = 0; n < 120 * 400 && !frozen; n++) {
    const a = p.approach();
    if (a) { if (e0 === null) e0 = elapsed; frames.push({ elapsed: elapsed - e0, wall: a.wall, p: a.p, t: p.t }); }
    p.advance(dt); elapsed += dt * speed;
  }
  assert.ok(frozen && e0 !== null, "the player reached the climax beat through the approach");
  return { elapsed: elapsed - e0, frames, p };
}

test("approach: with the real stories, the wall seconds left match a real run at 1x and 8x, within 0.05 s", () => {
  for (const name of ["demo-1", "deploy-rollback", "ops-change", "nextflow-run"]) {
    const s = real(name), ct = climaxT(s);
    for (const speed of [1, 8]) {
      const { elapsed, frames } = run(s, ct - 3, speed), first = frames[0];
      assert.ok(first.wall > 3.5 && first.wall < 4.01, `${name} ${speed}x starts ${first.wall.toFixed(2)} s out`);
      assert.ok(Math.abs(first.wall - elapsed) < 0.05, `${name} ${speed}x: said ${first.wall.toFixed(3)} s, took ${elapsed.toFixed(3)} s`);
      for (const f of frames) assert.ok(Math.abs(f.wall + f.elapsed - first.wall) < 0.05, `${name} ${speed}x at elapsed ${f.elapsed.toFixed(2)}: wall ${f.wall.toFixed(3)} drifted from ${(first.wall - f.elapsed).toFixed(3)}`);
    }
  }
});

test("approach: playing from the start, it turns on 4 wall s before the beat (the span), p rises linearly in wall time and never goes down", () => {
  for (const name of ["demo-1", "deploy-rollback", "ops-change", "nextflow-run"]) {
    const s = real(name), ct = climaxT(s);
    const { elapsed, frames } = run(s, ct - 8, 1);
    assert.ok(Math.abs(frames[0].wall - APPROACH.span) < 0.02, `${name} first frame ${frames[0].wall.toFixed(3)}`);
    assert.ok(frames[0].p < 0.005 && frames.at(-1).p > 0.99, `${name} p runs 0 to 1`);
    assert.ok(Math.abs(elapsed - APPROACH.span) < 0.05, `${name} the approach took ${elapsed.toFixed(3)} s, want ${APPROACH.span}`);
    for (const f of frames) assert.ok(Math.abs(f.p - (f.elapsed + (APPROACH.span - frames[0].wall)) / APPROACH.span) < 0.02, `${name}: p ${f.p.toFixed(3)} at ${f.elapsed.toFixed(2)} s is not linear in wall time`);
    assert.ok(frames.every((f, i) => i === 0 || f.p >= frames[i - 1].p - 1e-9), name + ": p never goes down");
  }
});

test("approach: null before the approach, at and after the climax beat, with moments off, and for a story with no climax", () => {
  const s = real("deploy-rollback"), ct = climaxT(s), p = createPlayer(s);
  assert.equal(p.approach(0), null); assert.equal(p.approach(ct - 8), null);
  assert.ok(p.approach(ct - 1e-3) && p.approach(ct - 1e-3).p > 0.99, "just before the beat the countdown is almost 0 and p almost 1");
  assert.equal(p.approach(ct), null, "at the beat"); assert.equal(p.approach(ct + 0.1), null); assert.equal(p.approach(ct + 5), null);
  assert.equal(p.approach(NaN), null); assert.equal(p.approach("x"), null);
  assert.equal(createPlayer(s, { moments: false }).approach(ct - 0.3), null, "moments off");
  const none = createPlayer(story([beat("b0", 0), beat("b1", 30)]));
  assert.equal(none.approach(29.9), null, "no climax"); assert.equal(none.approach(), null);
  // the freeze comes after the countdown: at 0.0 the player holds the beat and approach is already null
  const q = createPlayer(s, { speed: 8 }); q.seek(ct - 0.2); q.play(); let sawFreeze = false;
  for (let n = 0; n < 4000 && !sawFreeze; n++) { q.advance(1 / 480); if (q.freezeP !== null) { sawFreeze = true; assert.equal(q.approach(), null); assert.equal(q.t, ct); } }
  assert.ok(sawFreeze);
});

test("approach: an early climax starts the approach at story time 0, with a span under 4 wall s", () => {
  const s = story([beat("b0", 0), { ...beat("c", 1.5), moment: CLIMAX }, beat("end", 20)]);
  const p = createPlayer(s), a = p.approach(0);
  assert.ok(a && a.p < 0.005, "the approach is on at 0 with p 0"); assert.ok(a.wall > 1 && a.wall < APPROACH.span, "wall " + a.wall);
  const { elapsed, frames } = run(s, 0, 1);
  assert.ok(Math.abs(elapsed - a.wall) < 0.05, `said ${a.wall.toFixed(3)} s, took ${elapsed.toFixed(3)} s`);
  assert.ok(frames[0].p < 0.005 && frames.at(-1).p > 0.97, "p still runs 0 to 1 over the shorter span");
  assert.ok(frames.every((f, i) => i === 0 || f.p >= frames[i - 1].p - 1e-9));
});

test("approach: a climax before the anticipation can start (t = 0.2) still starts at story time 0 with p 0 (Codex P2, PR 61)", () => {
  const s = story([{ ...beat("c", 0.2), moment: CLIMAX }, beat("end", 20)]);
  const p = createPlayer(s), a = p.approach(0);
  assert.ok(a && a.p < 0.005, "p at 0 is " + (a && a.p));
  assert.ok(a.wall > 0.1 && a.wall < 1, "wall " + a.wall);
});

test("approach: a found or rescue moment still active near the beat pushes the start to its end, so the span is shorter", () => {
  const far = story([beat("b0", 0), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  assert.ok(createPlayer(far).approach(28.9), "no moment: the approach is on at 28.9");
  // found at 28.6 runs until 29.75 (0.15 impact + 1 reveal), and the anticipation starts at 29.5: the approach cannot start before 29.5
  const f = story([beat("b0", 0), beat("f", 28.6, { moment: { type: "found", target: "tg", title: "Found it" } }), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  const pf = createPlayer(f);
  assert.equal(pf.approach(28.9), null, "the found moment is still running"); assert.equal(pf.approach(29.4), null, "still not the anticipation");
  assert.ok(pf.approach(29.5), "the anticipation starts it");
  // found at 27.5 ends at 28.65: the approach starts there
  const g = story([beat("b0", 0), beat("f", 27.5, { moment: { type: "found", target: "tg", title: "Found it" } }), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  const pg = createPlayer(g);
  assert.equal(pg.approach(28.6), null); assert.ok(pg.approach(28.66), "on again after the found moment");
  const a = pg.approach(28.66), r = run(g, 28.66, 1);
  assert.ok(a.p < 0.01 && a.wall < APPROACH.span - 0.3, "the span is shorter than 4: " + a.wall);
  assert.ok(Math.abs(r.elapsed - a.wall) < 0.05); assert.ok(r.frames.at(-1).p > 0.97);
  // a rescue before the climax lasts 2 s (0.6 + 1.4)
  const q = story([beat("b0", 0), beat("r", 27, { moment: { type: "rescue", target: "tg", title: "Saved" } }), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  const pq = createPlayer(q); assert.equal(pq.approach(28.9), null); assert.ok(pq.approach(29.05));
  // a found moment that is long over does not matter
  const old = story([beat("b0", 0), beat("f", 10, { moment: { type: "found", target: "tg", title: "Found it" } }), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  assert.ok(createPlayer(old).approach(28.9));
});

test("approach: a short gap with a hold slows the clock, and wall counts it (the slower of the hold and the climax rate)", () => {
  const long = "This is a long line of text so the hold is much longer than the short gap that follows the beat on screen now.";
  // beat h at 29.0 (stage 2): 1.0 gap to the climax at 30, hold = max(1, chars / 25) = 4.4 s, so story time runs at 1/4.4 = 0.23 (slower than 0.25)
  const s = story([beat("b0", 0), beat("h", 29, { plain: long }), { ...beat("c", 30), moment: CLIMAX }, beat("end", 50)]);
  const p = createPlayer(s), a = p.approach(29.2);
  assert.ok(a.wall > 0.8 / 0.25 * 0.9, `0.8 story s at a rate under 0.25 takes over 3.2 wall s, said ${a.wall}`);
  for (const speed of [1, 8]) {
    const r = run(s, 29.2, speed);
    assert.ok(Math.abs(r.elapsed - a.wall) < 0.05, `${speed}x: said ${a.wall.toFixed(3)} s, took ${r.elapsed.toFixed(3)} s`);
    for (const f of r.frames) assert.ok(Math.abs(f.wall + f.elapsed - a.wall) < 0.05, "drift at " + f.elapsed.toFixed(2));
  }
  const off = createPlayer(s, { hold: false }).approach(29.2);
  assert.ok(off.wall < a.wall - 0.1 && off.wall > 2.4 && off.wall < 3.2, "without the hold the climax rate alone (0.8 story s at 0.25, plus the ramp): " + off.wall);
  // the same, played from the start: the first frame of the approach is still 4 s out
  const full = run(s, 0, 1); assert.ok(Math.abs(full.frames[0].wall - APPROACH.span) < 0.02 && Math.abs(full.elapsed - APPROACH.span) < 0.05);
});

test("approach: seek gives the same answer as playing to that time; no argument means the clock's own time", () => {
  const s = real("ops-change"), ct = climaxT(s), p = createPlayer(s);
  const played = createPlayer(s); played.seek(ct - 2); played.play(); for (let i = 0; i < 120 * 1.5; i++) played.advance(1 / 120);
  const t = played.t, viaPlay = played.approach(), seekP = createPlayer(s); seekP.seek(t);
  assert.ok(Math.abs(seekP.approach().wall - viaPlay.wall) < 1e-9 && seekP.approach().p === viaPlay.p);
  assert.deepEqual(p.approach(t), seekP.approach()); // a player that never moved, asked for the same time
  p.seek(ct - 1); assert.deepEqual(p.approach(), p.approach(ct - 1));
  p.seek(ct); assert.equal(p.approach(), null, "seek to the beat: no countdown");
  p.seek(0); assert.equal(p.approach(), null);
  // seeking into the approach and playing on, the countdown still ends at the beat
  const r = run(s, ct - 2.1, 1); assert.ok(Math.abs(r.frames[0].wall - r.elapsed) < 0.05);
});

test("approach is read-only: asking for it every frame does not change the clock, the events or the freeze", () => {
  for (const name of ["demo-1", "deploy-rollback"]) {
    const s = real(name), ct = climaxT(s);
    const trace = (ask) => {
      const p = createPlayer(s, { speed: 4 }), out = [], ev = [];
      p.seek(ct - 5); p.on("beat", (b) => ev.push(b.id)); p.on("freeze", (b, w) => ev.push("f" + w)); p.play();
      for (let n = 0; n < 1200 && p.playing; n++) { if (ask) { p.approach(); p.approach(ct - 1); p.approach(0); } p.advance(1 / 60); out.push([p.t, p.cursor, p.freezeP, p._freeze]); }
      return JSON.stringify([out, ev]);
    };
    assert.equal(trace(true), trace(false), name);
  }
});
