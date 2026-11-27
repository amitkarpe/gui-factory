// Unit tests for blocks/story/moment.mjs and the player's climax slow-down (no browser). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MOMENT, momentAt, momentRate } from "../../blocks/story/index.mjs";
import { parseStory } from "../../blocks/story/load.mjs";
import { createPlayer } from "../../blocks/player/player.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const real = (name) => parseStory(readFileSync(here("../../stories/" + name), "utf8"));

// Small story, long gaps (the per-beat hold rate stays 1): found at 10, climax at 30. S2: a found at 30.8 overlaps the climax.
const beat = (id, t, extra = {}) => ({ id, t, type: "look", stage: "s", actor: "a", from: "a", to: "b", title: id, plain: "x", why: "y", ...extra });
const story = (beats, duration = 60) => ({ storyFormat: "1.0", id: "m", duration, stages: [{ id: "s", name: "S", t: 0 }], beats });
const S = story([beat("b0", 0), beat("f1", 10, { moment: "found", place: "p", aftermath: "Found it." }),
  beat("c", 30, { moment: "climax", title: "Big moment", aftermath: "Plain words." }), beat("end", 50)]);
const S2 = story([beat("c", 30, { moment: "climax", aftermath: "Plain words." }), beat("f2", 30.8, { moment: "found" }), beat("f3", 40, { moment: "found" }), beat("f4", 41, { moment: "found" })]);

test("MOMENT numbers are the agreed ones", () => {
  assert.deepEqual({ ...MOMENT }, { slow: 0.25, before: 2, after: 2, ramp: 0.4, foundZoom: 1.2 });
});

test("momentAt: climax window is 2 wall s each side at the slow rate (0.5 story s), phases before / hit / after", () => {
  assert.equal(momentAt(S, 29.49), null);
  assert.equal(momentAt(S, 30.51), null);
  assert.equal(momentAt(S, 29.5).phase, "before");
  assert.equal(momentAt(S, 29.99).phase, "before");
  assert.equal(momentAt(S, 30).phase, "hit");
  assert.equal(momentAt(S, 30.2).phase, "after");
  const m = momentAt(S, 29.8);
  assert.equal(m.kind, "climax"); assert.equal(m.index, 2); assert.equal(m.beat.id, "c");
  assert.equal(m.title, "Big moment"); assert.equal(m.aftermath, "Plain words.");
  assert.deepEqual(m.focus, ["a", "b"]);
});

test("momentAt: k ramps in, holds at 1, ramps out", () => {
  assert.equal(momentAt(S, 29.5).k, 0);
  assert.equal(momentAt(S, 30.5).k, 0);
  assert.equal(momentAt(S, 30).k, 1);
  const rampIn = [29.55, 29.65, 29.75, 29.85].map((t) => momentAt(S, t).k);
  assert.ok(rampIn.every((k, i) => k > 0 && k < 1 && (i === 0 || k > rampIn[i - 1])), "rises: " + rampIn);
  const rampOut = [30.15, 30.25, 30.35, 30.45].map((t) => momentAt(S, t).k);
  assert.ok(rampOut.every((k, i) => k > 0 && k < 1 && (i === 0 || k < rampOut[i - 1])), "falls: " + rampOut);
});

test("momentAt: found window is 0.6 s before to 1.2 s after; focus has actor, from, to, place without repeats", () => {
  assert.equal(momentAt(S, 9.39), null);
  const f = momentAt(S, 9.4 + 0.2);
  assert.equal(f.kind, "found"); assert.equal(f.beat.id, "f1"); assert.equal(f.phase, "before");
  assert.deepEqual(f.focus, ["a", "b", "p"]);
  assert.equal(momentAt(S, 10.5).phase, "after");
  assert.equal(momentAt(S, 11.2).k, 0);
  assert.equal(momentAt(S, 11.21), null);
  assert.equal(momentAt(S, 10).k, 1);
});

test("momentAt: climax wins over a found moment; none when the story has no moment", () => {
  assert.equal(momentAt(S2, 30.4).kind, "climax"); // f2 at 30.8 has window 30.2 to 32.0
  assert.equal(momentAt(S2, 31.5).kind, "found");
  assert.equal(momentAt(S2, 40.5).beat.id, "f3", "of two found moments the nearer beat wins");
  assert.equal(momentAt(S2, 40.8).beat.id, "f4");
  assert.equal(momentAt(story([beat("a", 0), beat("b", 10)]), 5), null);
  assert.equal(momentAt(S, NaN), null);
});

test("momentRate: 0.25 in the middle, 1 outside, continuous and smooth in between", () => {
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
  assert.ok(slow - plain > 3.5 && slow - plain < 4.5, `extra wall time ${(slow - plain).toFixed(2)} s`);
});

test("player: the slow window is real story-time slowing; seek and beat events are unchanged", () => {
  const p = createPlayer(S); p.seek(29); const beats = []; p.on("beat", (b) => beats.push(b.id)); p.play();
  for (let i = 0; i < 60; i++) p.advance(1 / 60); // 1 wall s from 29: ~0.4 s of ramp at 1x-ish speed, then slow
  assert.ok(p.t > 29.5 && p.t < 29.95, "t after 1 wall s: " + p.t);
  p.seek(30.2); assert.equal(p.t, 30.2, "seek is not scaled");
  p.seek(29.9); p.setSpeed(8); for (let i = 0; i < 60; i++) p.advance(1 / 60); // 8x still passes through the window
  assert.ok(p.t > 31 && beats.includes("c"), "reached beat c: " + beats + " t " + p.t);
});

test("real stories: demo-1 climax is the proof beat; wall cost of the climax window at 1x", () => {
  const d = real("demo-1.story.js");
  const m = momentAt(d, 58.2);
  assert.equal(m.kind, "climax"); assert.equal(m.beat.id, "b12"); assert.equal(m.title, "Bug proven");
  assert.equal(momentAt(d, 30).kind, "found");
  const extra = wall(d) - wall(d, { moments: false });
  console.log(`demo-1: climax adds ${extra.toFixed(2)} s wall at 1x`);
  assert.ok(extra > 1 && extra < 6, "extra " + extra); // the proof beat already plays at about 0.23x (its hold), so the climax adds less than 4 s here
});
