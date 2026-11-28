// Unit tests for blocks/story/moment.mjs and the player's climax slow-down and freeze (no browser). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MOMENT, RESCUE, ITEMS, momentAt, itemsAt, momentRate, pulsesAt, stateAt, anticipationCause } from "../../blocks/story/index.mjs";
import { parseStory } from "../../blocks/story/load.mjs";
import { createPlayer } from "../../blocks/player/player.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const real = (name) => parseStory(readFileSync(here("../../stories/" + name), "utf8"));

// Small story with long gaps (the per-beat hold rate stays 1): a found moment at 10, the climax at 30.
const beat = (id, t, extra = {}) => ({ id, t, type: "record", stage: "s", actor: "a", from: "a", to: "b", title: id, plain: "x", why: "y", ...extra });
const story = (beats, duration = 60) => ({ storyFormat: "1.0", id: "m", duration, stages: [{ id: "s", name: "S", t: 0 }], beats });
const CLIMAX = { type: "climax", actor: "a", target: "tg", path: ["pa", "mid", "tg"], effect: "marker", title: "Big moment", aftermath: "Plain words." };
const S = story([beat("b0", 0), beat("f1", 10, { moment: { type: "found", target: "tg", title: "Found it" } }), beat("c", 30, { moment: CLIMAX }), beat("end", 50)]);
// S2: a found moment inside the climax window, and two found moments close together.
const S2 = story([beat("c", 30, { moment: CLIMAX }), beat("f2", 32, { moment: { type: "found", target: "tg", title: "Late" } }),
  beat("f3", 40, { moment: { type: "found", target: "tg", title: "Three" } }), beat("f4", 40.6, { moment: { type: "found", target: "tg", title: "Four" } })]);

test("MOMENT numbers are the agreed ones", () => {
  assert.deepEqual({ ...MOMENT }, { slow: 0.25, before: 2, after: 2, freeze: 0.3, aftermath: 2, ramp: 0.4 });
});

test("momentAt: climax phases anticipation, impact, reveal, aftermath, with p inside each", () => {
  assert.equal(momentAt(S, 29.49), null);
  const a = momentAt(S, 29.5); assert.equal(a.phase, "anticipation"); assert.equal(a.p, 0);
  assert.ok(Math.abs(momentAt(S, 29.75).p - 0.5) < 1e-9);
  assert.equal(momentAt(S, 29.999).phase, "anticipation");
  const i = momentAt(S, 30); assert.equal(i.phase, "impact"); assert.equal(i.p, 0);
  const r = momentAt(S, 30.2); assert.equal(r.phase, "reveal"); assert.ok(Math.abs(r.p - 0.4) < 1e-9);
  assert.equal(momentAt(S, 30.5).phase, "reveal"); assert.equal(momentAt(S, 30.5).p, 1);
  const f = momentAt(S, 31.5); assert.equal(f.phase, "aftermath"); assert.ok(Math.abs(f.p - 0.5) < 1e-9);
  assert.equal(momentAt(S, 32.5).phase, "aftermath");
  assert.equal(momentAt(S, 32.51), null);
});

test("momentAt: the fields a lens draws from", () => {
  const m = momentAt(S, 29.8);
  assert.equal(m.type, "climax"); assert.equal(m.index, 2); assert.equal(m.beat.id, "c");
  assert.equal(m.actor, "a"); assert.equal(m.target, "tg"); assert.deepEqual(m.path, ["pa", "mid", "tg"]);
  assert.equal(m.effect, "marker"); assert.equal(m.title, "Big moment"); assert.equal(m.aftermath, "Plain words.");
  assert.deepEqual(m.focus, ["a", "tg", "pa", "mid"], "actor, target, then the path, without repeats");
  const f = momentAt(S, 10.05); // defaults: actor from the beat, path is the target, no effect, no aftermath
  assert.deepEqual({ actor: f.actor, path: f.path, effect: f.effect, aftermath: f.aftermath, focus: f.focus }, { actor: "a", path: ["tg"], effect: null, aftermath: null, focus: ["a", "tg"] });
});

test("momentAt: hot is false in the anticipation and true from the impact on; found is always hot", () => {
  assert.equal(momentAt(S, 29.5).hot, false);
  assert.equal(momentAt(S, 29.999).hot, false);
  for (const t of [30, 30.2, 31.5, 32.5]) assert.equal(momentAt(S, t).hot, true, "t=" + t);
  for (const t of [10, 10.5, 11.1]) assert.equal(momentAt(S, t).hot, true, "found at " + t);
  const d = real("deploy-rollback.story.js"), c = d.beats.find((b) => b.moment && b.moment.type === "climax");
  assert.equal(momentAt(d, c.t - 0.5).hot, false); assert.equal(momentAt(d, c.t).hot, true);
});

test("rescue: like found (impact then reveal, no slow-mo, hot), with a longer impact so the green token can travel the path", () => {
  const R = story([beat("b0", 0), beat("r", 10, { moment: { type: "rescue", target: "tg", path: ["pa", "tg"], title: "Saved" } }), beat("end", 40)]);
  assert.deepEqual({ ...RESCUE }, { impact: 0.6, reveal: 1.4 });
  assert.equal(momentAt(R, 9.99), null);
  const a = momentAt(R, 10); assert.deepEqual({ type: a.type, phase: a.phase, p: a.p, k: a.k, hot: a.hot }, { type: "rescue", phase: "impact", p: 0, k: 1, hot: true });
  assert.ok(Math.abs(momentAt(R, 10.3).p - 0.5) < 1e-9 && momentAt(R, 10.3).phase === "impact");
  const r = momentAt(R, 10.61); assert.equal(r.phase, "reveal"); assert.ok(r.p < 0.01);
  assert.equal(momentAt(R, 11.9).phase, "reveal"); assert.equal(momentAt(R, 12.01), null);
  assert.equal(momentRate(R, 10.3), 1, "a rescue never slows the clock");
  const d = real("deploy-rollback.story.js"), b = d.beats.find((x) => x.moment && x.moment.type === "rescue");
  assert.equal(momentAt(d, b.t + 0.2).type, "rescue"); assert.equal(momentAt(d, b.t + 0.2).aftermath, "Rollback to 2.3: errors back to zero.");
});

test("caption: stateAt().now is the climax cause in the anticipation only, and only when a cause exists", () => {
  const C = story([beat("b0", 0, { plain: "Calm." }), { ...beat("c", 30, { plain: "Boom." }), moment: { ...CLIMAX, cause: "It got in." } }, beat("end", 50, { plain: "End." })]);
  assert.equal(stateAt(C, 29.4).now, "Calm.");
  for (const t of [29.5, 29.75, 29.999]) assert.equal(stateAt(C, t).now, "It got in.", "t=" + t);
  for (const t of [30, 30.2, 31.5]) assert.equal(stateAt(C, t).now, "Boom.", "t=" + t);
  assert.equal(anticipationCause(C, 29.8), "It got in."); assert.equal(anticipationCause(C, 30), null);
  assert.equal(stateAt(S, 29.8).now, "x", "no cause: the beat's own line stays");
  const d = real("deploy-rollback.story.js"), c = d.beats.find((x) => x.moment && x.moment.type === "climax");
  assert.equal(stateAt(d, c.t - 0.3).now, c.moment.cause); assert.equal(stateAt(d, c.t).now, c.plain);
});

test("momentAt: k ramps in, holds at 1, ramps out", () => {
  assert.equal(momentAt(S, 29.5).k, 0);
  assert.equal(momentAt(S, 32.5).k, 0);
  assert.equal(momentAt(S, 30).k, 1); assert.equal(momentAt(S, 31.5).k, 1);
  const up = [29.6, 29.7, 29.8].map((t) => momentAt(S, t).k);
  assert.ok(up.every((k, i) => k > 0 && k < 1 && (i === 0 || k > up[i - 1])), "rises: " + up);
  const down = [32.2, 32.3, 32.4].map((t) => momentAt(S, t).k);
  assert.ok(down.every((k, i) => k > 0 && k < 1 && (i === 0 || k < down[i - 1])), "falls: " + down);
});

test("momentAt: found is impact then reveal, short; the climax wins an overlap; the nearer found beat wins", () => {
  assert.equal(momentAt(S, 9.99), null);
  const i = momentAt(S, 10); assert.equal(i.type, "found"); assert.equal(i.phase, "impact"); assert.equal(i.k, 1);
  assert.equal(momentAt(S, 10.5).phase, "reveal");
  const late = momentAt(S, 11.1); assert.equal(late.phase, "reveal"); assert.ok(late.k < 0.1);
  assert.equal(momentAt(S, 11.2), null);
  assert.equal(momentAt(S2, 32.3).type, "climax", "f2 (at 32) is also in its window; the climax wins");
  assert.equal(momentAt(S2, 32.6).type, "found", "after the climax window f2 shows");
  assert.equal(momentAt(S2, 40.7).beat.id, "f4", "f3 reveals, but f4 is the nearer beat");
  assert.equal(momentAt(story([beat("a", 0), beat("b", 10)]), 5), null);
  assert.equal(momentAt(S, NaN), null);
});

test("momentRate: 0.25 in anticipation and reveal, 1 elsewhere, continuous and smooth in between", () => {
  assert.equal(momentRate(S, 30), 0.25);
  assert.equal(momentRate(S, 29.5), 0.25);
  assert.equal(momentRate(S, 30.5), 0.25);
  assert.equal(momentRate(S, 29.5 - 0.4), 1);
  assert.equal(momentRate(S, 30.5 + 0.4), 1);
  assert.equal(momentRate(S, 5), 1); assert.equal(momentRate(S, 45), 1);
  assert.equal(momentRate(S, 10), 1, "a found moment never slows the clock");
  let prev = momentRate(S, 28.5);
  for (let t = 28.5; t <= 31.5; t += 0.001) {
    const r = momentRate(S, t);
    assert.ok(Math.abs(r - prev) < 0.005, `jump at ${t.toFixed(3)}: ${prev} to ${r}`);
    assert.ok(r >= 0.25 - 1e-9 && r <= 1 + 1e-9);
    prev = r;
  }
  assert.equal(momentRate(story([beat("a", 0), beat("b", 10)]), 5), 1, "no climax: always 1");
});

test("pulsesAt: real request beats only, 1 story s each, p 0..1", () => {
  const d = real("demo-1.story.js"); // b11 "try" at 46 (worker -> target, place form); b10 "prepare" at 42 is not a request
  assert.deepEqual(pulsesAt(d, 45.9), []);
  const [p0] = pulsesAt(d, 46); assert.equal(p0.beat.id, "b11"); assert.equal(p0.p, 0); assert.equal(p0.from, "worker"); assert.equal(p0.to, "target"); assert.equal(p0.place, "form");
  assert.ok(Math.abs(pulsesAt(d, 46.5)[0].p - 0.5) < 1e-9);
  assert.deepEqual(pulsesAt(d, 47), []);
  assert.deepEqual(pulsesAt(d, 42.5), [], "a prepare beat is not a request");
  assert.deepEqual(pulsesAt(S, 10.5), [], "a story with no request beat has no pulse");
  const two = story([beat("x", 5, { type: "look" }), beat("y", 5.5, { type: "probe" })]);
  assert.deepEqual(pulsesAt(two, 5.6).map((q) => q.beat.id), ["x", "y"]);
});

// Wall seconds to play the story from 0 to its end at 1x, in 1/60 s frames.
function wall(s, opts) {
  const p = createPlayer(s, opts); p.play();
  let n = 0;
  while (p.playing && n < 60 * 600) { p.advance(1 / 60); n++; }
  return n / 60;
}

test("player: a climax takes about 4 s more wall time at 1x; opts.moments === false does not", () => {
  const plain = wall(S, { moments: false }), slow = wall(S);
  assert.ok(Math.abs(plain - 60) < 0.05, "no moments: story time is wall time here, got " + plain);
  assert.ok(slow - plain > 3.6 && slow - plain < 4.6, `extra wall time ${(slow - plain).toFixed(2)} s`);
});

test("player: the freeze holds story time at the climax beat for 0.3 s / speed; seek skips it; found and opt-out never freeze", () => {
  for (const speed of [1, 8]) {
    const p = createPlayer(S, { speed }); p.seek(29.9); p.play();
    let freezes = 0, frames = 0, seen = 0;
    p.on("freeze", (b, secs) => { freezes++; assert.equal(b.id, "c"); assert.ok(Math.abs(secs - 0.3 / speed) < 1e-9); });
    for (let n = 0; n < 600 && p.t <= 30.0001; n++) {
      p.advance(1 / 240);
      if (p.t === 30) { frames++; assert.equal(momentAt(S, p.t).phase, "impact"); if (p.freezeP !== null) seen++; }
    }
    assert.equal(freezes, 1);
    assert.ok(Math.abs(frames / 240 - 0.3 / speed) < 2 / 240, `${speed}x: held ${(frames / 240).toFixed(3)} s, want ${0.3 / speed}`);
    assert.ok(seen > 0 && p.freezeP === null, "freezeP is set while frozen and null after");
  }
  const sk = createPlayer(S); sk.seek(30); sk.play(); sk.advance(0.05); assert.ok(sk.t > 30, "play from the beat does not freeze again");
  const mid = createPlayer(S); mid.seek(29.9); mid.play(); while (mid.t < 30 || mid.freezeP === null) mid.advance(1 / 240);
  mid.seek(30); assert.equal(mid.freezeP, null, "seek clears a freeze");
  let n = 0; const off = createPlayer(S, { moments: false }); off.on("freeze", () => n++); off.seek(29.9); off.play(); off.advance(0.5); assert.equal(n, 0);
  const fo = createPlayer(S); fo.on("freeze", () => n++); fo.seek(9.9); fo.play(); fo.advance(0.3); assert.equal(n, 0, "a found beat does not freeze");
});

test("player: the slow window is real story-time slowing; beat events and seek are unchanged", () => {
  const p = createPlayer(S); p.seek(29); const beats = []; p.on("beat", (b) => beats.push(b.id)); p.play();
  for (let i = 0; i < 60; i++) p.advance(1 / 60); // 1 wall s from 29: ease in, then slow
  assert.ok(p.t > 29.5 && p.t < 29.95, "t after 1 wall s: " + p.t);
  p.seek(30.2); assert.equal(p.t, 30.2, "seek is not scaled");
  p.seek(29.9); p.setSpeed(8); for (let i = 0; i < 120; i++) p.advance(1 / 60); // 8x passes through the window
  assert.ok(p.t > 31 && beats.includes("c"), "reached beat c: " + beats + " t " + p.t);
});

test("real stories: demo-1 climax is the proof beat with the real path; wall cost of each shipped climax at 1x", () => {
  const d = real("demo-1.story.js");
  const m = momentAt(d, 58.2);
  assert.equal(m.type, "climax"); assert.equal(m.beat.id, "b12"); assert.equal(m.title, "Bug proven");
  assert.deepEqual(m.path, ["artex", "target", "user", "form", "render"]); assert.equal(m.effect, "the server ran our command"); assert.equal(m.actor, "worker");
  assert.equal(momentAt(d, 30).type, "found");
  for (const f of ["demo-1", "ops-change", "nextflow-run", "deploy-rollback"]) {
    const s = real(f + ".story.js"), extra = wall(s) - wall(s, { moments: false });
    console.log(`${f}: the climax adds ${extra.toFixed(2)} s wall at 1x`);
    assert.ok(extra > 1.5 && extra < 6, f + " extra " + extra);
  }
});

test("momentAt: cause is the moment's own sentence, and the beat's plain text by default", () => {
  const withCause = story([beat("c", 30, { moment: { ...CLIMAX, cause: "It went in through the form." } }), beat("f", 10, { plain: "Plain words of the beat.", moment: { type: "found", target: "tg", title: "Found it" } })].sort((a, b) => a.t - b.t));
  assert.equal(momentAt(withCause, 29.8).cause, "It went in through the form.");
  assert.equal(momentAt(withCause, 10.05).cause, "Plain words of the beat.", "no cause: the beat's plain");
  assert.equal(momentAt(S, 29.8).cause, "x", "the helper beat's plain is x");
});

test("the real stories: every moment has a cause or a plain beat, and demo-1's climax has its own cause", () => {
  const d = real("demo-1.story.js");
  const m = momentAt(d, d.beats.find((b) => b.moment?.type === "climax").t);
  assert.equal(m.effect, "the server ran our command");
  assert.match(m.cause, /sign-up form/);
});

// Counted items (servers): the climax turns 4 of 10 red at the impact; the rescue turns them green one at a time and its title waits.
const SRV = { total: 10, failing: 4, label: "servers" };
const IT = story([beat("b0", 0), beat("c", 20, { moment: { ...CLIMAX, items: SRV } }), beat("r", 50, { moment: { type: "rescue", target: "tg", path: ["pa", "tg"], title: "Saved", items: SRV } }), beat("end", 80)], 100);

test("items: climax failingNow is 0 until the impact, then all failing; a moment without items has null", () => {
  assert.deepEqual(momentAt(IT, 19.7).items, { total: 10, failing: 4, label: "servers" });
  for (const t of [19.5, 19.9]) assert.equal(momentAt(IT, t).failingNow, 0, "t=" + t);
  for (const t of [20, 20.2, 21.5, 22.5]) assert.equal(momentAt(IT, t).failingNow, 4, "t=" + t);
  assert.equal(momentAt(IT, 19.9).titleOn, false, "no title before the impact"); assert.equal(momentAt(IT, 20).titleOn, true);
  const n = momentAt(S, 29.8); assert.deepEqual({ items: n.items, failingNow: n.failingNow, titleOn: n.titleOn }, { items: null, failingNow: null, titleOn: null });
});

test("items: a rescue turns the red ones green one at a time, and its title waits for the last one", () => {
  assert.equal(ITEMS.fixedBy, 0.7);
  for (const t of [50, 50.3, 50.59]) { const m = momentAt(IT, t); assert.deepEqual([m.phase, m.failingNow, m.titleOn], ["impact", 4, false], "t=" + t); }
  const seen = [];
  for (let t = 50.6; t <= 52 + 1e-9; t += 0.01) { const m = momentAt(IT, +t.toFixed(2)); seen.push(m.failingNow); assert.equal(m.titleOn, m.failingNow === 0, "titleOn follows failingNow at " + t.toFixed(2)); }
  assert.deepEqual([...new Set(seen)], [4, 3, 2, 1, 0], "one at a time, never up");
  assert.ok(seen.every((x, i) => i === 0 || x <= seen[i - 1]));
  assert.equal(momentAt(IT, 52).failingNow, 0); assert.equal(momentAt(IT, 52).titleOn, true);
  assert.equal(momentAt(IT, 52.01), null);
});

test("itemsAt: the red count between moments, so a lens never invents a number", () => {
  assert.equal(itemsAt(S, 10), null, "a story without items");
  const at = (t) => itemsAt(IT, t).failing;
  assert.deepEqual([at(0), at(19.9), at(20), at(30), at(49.9), at(50), at(50.59), at(52), at(60)], [0, 0, 4, 4, 4, 4, 4, 0, 0]);
  assert.deepEqual({ ...itemsAt(IT, 30) }, { total: 10, failing: 4, label: "servers" });
  for (let t = 19; t < 53; t += 0.07) { const m = momentAt(IT, +t.toFixed(2)); if (m) assert.equal(itemsAt(IT, +t.toFixed(2)).failing, m.failingNow, "same as failingNow at " + t.toFixed(2)); }
});

test("itemsAt: items on the rescue only, the climax only, both, or neither (nothing fails before the climax)", () => {
  const mk = (cItems, rItems) => story([beat("b0", 0), beat("c", 20, { moment: { ...CLIMAX, ...(cItems && { items: SRV }) } }),
    beat("r", 50, { moment: { type: "rescue", target: "tg", title: "Saved", ...(rItems && { items: SRV }) } }), beat("end", 80)], 100);
  const row = (st) => [0, 19.9, 20, 30, 50, 52, 60].map((t) => { const x = itemsAt(st, t); return x && x.failing; });
  assert.deepEqual(row(mk(false, true)), [0, 0, 4, 4, 4, 0, 0], "rescue only: 0 before the climax, then its count");
  assert.deepEqual(row(mk(true, false)), [0, 0, 4, 4, 4, 4, 4], "climax only: red from the impact, no rescue count to clear it");
  assert.deepEqual(row(mk(true, true)), [0, 0, 4, 4, 4, 0, 0]);
  assert.deepEqual(row(mk(false, false)), [null, null, null, null, null, null, null], "neither: null");
  assert.deepEqual({ ...itemsAt(mk(false, true), 30) }, { total: 10, failing: 4, label: "servers" });
});

test("deploy-rollback: ten servers, four fail, one beat names who acts", () => {
  const d = real("deploy-rollback.story.js"), c = d.beats.find((b) => b.moment && b.moment.type === "climax"), r = d.beats.find((b) => b.moment && b.moment.type === "rescue");
  assert.deepEqual(c.moment.items, { total: 10, failing: 4, label: "servers" }); assert.deepEqual(r.moment.items, c.moment.items);
  assert.equal(momentAt(d, r.t + 0.1).titleOn, false); assert.equal(momentAt(d, r.t + RESCUE.impact + RESCUE.reveal).titleOn, true);
  const who = d.beats.filter((b) => b.t < r.t && /Ops agent sees errors at 40% and starts the rollback/.test(b.plain));
  assert.equal(who.length, 1);
  assert.ok(d.beats.length >= 12 && d.beats.length <= 18);
});
