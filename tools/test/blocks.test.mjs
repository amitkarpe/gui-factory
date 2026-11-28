// Unit tests for blocks/story/stateAt.mjs and blocks/player/player.mjs (no browser). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stateAt, totals, holdSeconds, beatIndexAt, stageIndexAt } from "../../blocks/story/stateAt.mjs";
import { parseStory } from "../../blocks/story/load.mjs";
import { createPlayer } from "../../blocks/player/player.mjs";
import { onPlayerKey } from "../../blocks/player/controls.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => parseStory(readFileSync(here(p), "utf8")); // goal 2 strict loader
const demo = read("../fixtures/stories/fx-demo.story.js");
const ops = read("../fixtures/stories/fx-ops.story.js");
const demo1 = read("../../stories/demo-1.story.js"); // the real story: 8 of its 18 beats need the hold
const gapOf = (s, i) => (i + 1 < s.beats.length ? s.beats[i + 1].t : s.duration) - s.beats[i].t;

test("stateAt: before, on and between beats", () => {
  const s0 = stateAt(demo, 0);
  assert.equal(s0.beatId, "b01"); assert.equal(s0.stage, "scope"); assert.equal(s0.now, demo.beats[0].plain);
  const s = stateAt(demo, 12);
  assert.equal(s.beatId, "b03"); assert.equal(s.stage, "look"); assert.equal(s.stageName, "Look around");
  assert.equal(s.requests, 1); assert.equal(s.findings, 0); assert.equal(s.finding, null);
  const p = stateAt(demo, 40);
  assert.equal(p.beatId, "b07"); assert.equal(p.findings, 1); assert.equal(p.finding.id, "b07");
});

test("stateAt: clamps t and marks the end", () => {
  assert.equal(stateAt(demo, -5).t, 0);
  assert.equal(stateAt(demo, 1e9).t, demo.duration);
  assert.equal(stateAt(demo, NaN).t, 0);
  assert.equal(stateAt(demo, demo.duration).ended, true);
  assert.equal(stateAt(demo, demo.duration - 1).ended, false);
});

test("stateAt: no beat yet gives the goal as the now line", () => {
  const late = { ...ops, beats: ops.beats.map((b) => ({ ...b, t: b.t + 2 })) };
  const s = stateAt(late, 1);
  assert.equal(s.beatId, null); assert.equal(s.now, ops.goal); assert.equal(s.stage, "check");
});

test("totals: one rule for requests; a story with no finding and no done", () => {
  assert.deepEqual({ r: totals(demo).requests, f: totals(demo).findings, d: totals(demo).hasDone }, { r: 4, f: 1, d: true });
  const o = totals(ops);
  assert.equal(o.requests, 3); assert.equal(o.hasFinding, false); assert.equal(o.hasDone, false); assert.equal(o.result, "ok");
});

test("requests sum beat.count (default 1), per docs/STORY-FORMAT.md", () => {
  // b03 (look, t 10) merges 3 requests; b04 (probe, t 16) keeps the default 1.
  const merged = { ...demo, beats: demo.beats.map((b) => (b.id === "b03" ? { ...b, count: 3 } : b)) };
  assert.equal(stateAt(merged, 12).requests, 3);
  assert.equal(stateAt(merged, 17).requests, 4);
  assert.equal(totals(merged).requests, 6);
  assert.equal(totals(demo).requests, 4, "no count field: each request beat counts 1");
});

test("holdSeconds: first stage max(0.5, chars/50), later stages max(1, chars/25)", () => {
  const later = demo.stages[1].t, first = { t: 0 }, other = { t: later };
  assert.equal(holdSeconds(demo, { ...first, plain: "short" }), 0.5);
  assert.equal(holdSeconds(demo, { ...first, plain: "x".repeat(25) }), 0.5, "at the first-stage floor");
  assert.equal(holdSeconds(demo, { ...first, plain: "x".repeat(100) }), 2);
  assert.equal(holdSeconds(demo, { ...other, plain: "short" }), 1);
  assert.equal(holdSeconds(demo, { ...other, plain: "x".repeat(25) }), 1, "at the floor");
  assert.equal(holdSeconds(demo, { ...other, plain: "x".repeat(125) }), 5);
});

test("player: natural play and seek give the same state", () => {
  const p = createPlayer(demo, { speed: 8 });
  p.play();
  for (let i = 0; i < 5000 && p.playing; i++) {
    p.advance(1 / 60);
    const s = p.state();
    assert.equal(s.beatId, stateAt(demo, s.t).beatId); assert.equal(s.stage, stateAt(demo, s.t).stage);
  }
  assert.equal(p.t, demo.duration);
  for (const t of [3, 17.5, 40, 61]) {
    const a = createPlayer(demo); a.seek(t);
    assert.deepEqual({ ...a.state(), playing: 0 }, { ...stateAt(demo, t), playing: 0, speed: 1, mode: "play" });
  }
});

// Wall seconds each beat stays on screen when the player runs at `speed`.
function onScreen(story, speed, opts = {}) {
  const p = createPlayer(story, { speed, ...opts });
  const marks = [{ i: 0, wall: 0 }];
  let wall = 0;
  p.on("beat", (b, i) => marks.push({ i, wall }));
  p.play();
  while (p.playing && wall < 1000) { p.advance(0.01); wall += 0.01; }
  marks.push({ i: -1, wall });
  assert.equal(p.t, story.duration);
  return { wall, shown: marks.slice(0, -1).map((m, n) => ({ i: m.i, secs: marks[n + 1].wall - m.wall })) };
}

test("player: minimum hold keeps each beat on screen (real demo-1, beats with short gaps)", () => {
  const short = demo1.beats.filter((b, i) => gapOf(demo1, i) < holdSeconds(demo1, b) - 0.1);
  assert.ok(short.length >= 3, "the test needs beats whose gap is shorter than the hold; found " + short.length);
  for (const speed of [1, 8]) {
    const { wall, shown } = onScreen(demo1, speed);
    assert.equal(shown.length, demo1.beats.length);
    for (const { i, secs } of shown) {
      if (demo1.beats[i].t >= demo1.duration) continue; // a beat at the very end: play stops there, so it stays on screen
      const need = Math.max(gapOf(demo1, i), holdSeconds(demo1, demo1.beats[i])) / speed;
      assert.ok(secs >= need - 0.02, `${speed}x: beat ${demo1.beats[i].id} on screen ${secs.toFixed(2)} s, needs ${need.toFixed(2)} s`);
    }
    assert.ok(wall > demo1.duration / speed + 5 / speed, `${speed}x: the hold must make the run longer than the story (${wall.toFixed(1)} s)`);
  }
});

test("player: no hold where the gap is already long enough (fx-demo plays in story time)", () => {
  const { wall } = onScreen(demo, 1, { moments: false }); // fx-demo has a climax now; its slow-down is tested in moment.test.mjs
  assert.ok(Math.abs(wall - demo.duration) < 0.1, "fx-demo 1x run took " + wall.toFixed(2) + " s");
});

test("stageIndexAt and beatIndexAt: exact boundaries and the 1e-6 tolerance", () => {
  const st = demo.stages[1].t; // look starts at 10
  assert.equal(stageIndexAt(demo, st), 1);
  assert.equal(stageIndexAt(demo, st - 1e-6), 1, "within the tolerance counts as the new stage");
  assert.equal(stageIndexAt(demo, st - 1e-4), 0);
  assert.equal(stageIndexAt(demo, demo.duration), demo.stages.length - 1);
  const bt = demo.beats[2].t;
  assert.equal(beatIndexAt(demo, bt), 2);
  assert.equal(beatIndexAt(demo, bt - 1e-6), 2);
  assert.equal(beatIndexAt(demo, bt - 1e-4), 1);
});

test("player: play at the end restarts from 0", () => {
  const p = createPlayer(demo);
  p.seek(demo.duration);
  p.play();
  assert.equal(p.t, 0); assert.equal(p.playing, true);
  p.advance(1); assert.ok(p.t > 0);
});

test("keys: Space, arrows, Home and End drive the player; buttons and fields keep their own keys", () => {
  const p = createPlayer(demo);
  const key = (k, target = { tagName: "BODY" }, mods = {}) => {
    let prevented = false;
    const used = onPlayerKey(p, { key: k, target, ...mods, preventDefault() { prevented = true; } });
    assert.equal(prevented, used);
    return used;
  };
  assert.ok(key(" ")); assert.equal(p.playing, true);
  assert.ok(key(" ")); assert.equal(p.playing, false);
  assert.ok(key("ArrowRight")); assert.equal(p.state().beatId, "b02");
  assert.ok(key("ArrowRight")); assert.equal(p.state().beatId, "b03");
  assert.ok(key("ArrowLeft")); assert.equal(p.state().beatId, "b02");
  assert.ok(key("ArrowUp")); assert.equal(p.speed, 2);
  key("ArrowUp"); key("ArrowUp"); key("ArrowUp"); assert.equal(p.speed, 8);
  assert.ok(key("ArrowDown")); assert.equal(p.speed, 4);
  assert.ok(key("End")); assert.equal(p.t, demo.duration);
  assert.ok(key("Home")); assert.equal(p.t, 0);
  assert.ok(key(" ", { tagName: "INPUT", type: "range" })); assert.equal(p.playing, true, "Space on the scrubber plays");
  p.pause();
  assert.equal(key("ArrowRight", { tagName: "INPUT", type: "range" }), false, "the slider keeps its arrows");
  assert.equal(key(" ", { tagName: "BUTTON" }), false, "a focused button clicks itself");
  assert.equal(key(" ", { tagName: "INPUT", type: "text" }), false);
  assert.equal(key("ArrowRight", { tagName: "BODY" }, { ctrlKey: true }), false);
  assert.equal(key("x"), false);
  assert.equal(p.playing, false); assert.equal(p.t, 0);
});

test("player: hold scales with speed; 8x plays the whole story", () => {
  const p = createPlayer(demo, { speed: 8 });
  let wall = 0, ended = false;
  p.on("end", () => { ended = true; });
  p.play();
  while (p.playing && wall < 60) { p.advance(0.05); wall += 0.05; }
  assert.ok(ended && wall < 20, "8x run took " + wall.toFixed(1) + " s");
});

test("player: step mode stops at each beat", () => {
  const p = createPlayer(demo, { mode: "step" });
  p.play();
  for (let i = 0; i < 2000 && p.playing; i++) p.advance(0.05);
  assert.equal(p.playing, false); assert.equal(p.state().beatId, "b02"); assert.equal(p.t, 4);
  p.play();
  for (let i = 0; i < 2000 && p.playing; i++) p.advance(0.05);
  assert.equal(p.state().beatId, "b03");
});

test("player: jump goes beat to beat", () => {
  const p = createPlayer(demo);
  p.jump(1); assert.equal(p.state().beatId, "b02");
  p.jump(1); assert.equal(p.state().beatId, "b03");
  p.jump(-1); assert.equal(p.state().beatId, "b02");
  p.seek(41); p.jump(-1); assert.equal(p.t, 40);
  assert.equal(beatIndexAt(demo, 4), 1);
});

test("player: previous beat skips beats that share the current t (story 1.0 allows ties)", () => {
  // b03 and b04 both at 10: the later one wins, so at t 10 "previous" must go to b02 (t 4), not stay at 10.
  const tied = { ...demo, beats: demo.beats.map((b) => (b.id === "b04" ? { ...b, t: 10 } : b)) };
  const p = createPlayer(tied);
  p.seek(10); assert.equal(p.state().beatId, "b04");
  p.jump(-1); assert.equal(p.t, 4); assert.equal(p.state().beatId, "b02");
  const start = { ...demo, beats: demo.beats.map((b) => (b.id === "b02" ? { ...b, t: 0 } : b)) };
  const q = createPlayer(start);
  q.seek(0); q.jump(-1); assert.equal(q.t, 0, "ties at the first t go to 0");
});

// A tiny story whose gaps are all shorter than the hold: on screen = max(gap, hold) / speed exactly.
const holdStory = {
  ...demo,
  duration: 1.5,
  stages: demo.stages.map((s) => ({ ...s, t: 0 })), // every beat in a later stage: the 1 s floor, not the first-stage 0.5 s
  beats: [
    { ...demo.beats[0], id: "h1", t: 0, plain: "Short." },          // 6 chars: hold is the 1 s floor (6/25 = 0.24 s)
    { ...demo.beats[1], id: "h2", t: 0.3, plain: "x".repeat(100) }, // 100 chars: hold 4 s
    { ...demo.beats[2], id: "h3", t: 0.6, plain: "Also short." },   // 11 chars: hold is the 1 s floor
    { ...demo.beats[3], id: "h4", t: 1, plain: "End." },
  ],
};

test("player: the 1 s floor holds short Now lines (a player without the floor fails here)", () => {
  const { shown } = onScreen(holdStory, 1);
  assert.deepEqual(shown.map((x) => x.i), [0, 1, 2, 3]);
  const want = [1, 4, 1];
  for (let n = 0; n < 3; n++) assert.ok(Math.abs(shown[n].secs - want[n]) < 0.03, `beat ${n} on screen ${shown[n].secs.toFixed(2)} s at 1x, want ${want[n]} s`);
});

test("player: the hold is divided by speed (on screen = max(gap, hold) / speed)", () => {
  for (const speed of [1, 2, 4, 8]) {
    const { shown } = onScreen(holdStory, speed);
    for (let n = 0; n < 3; n++) {
      const want = Math.max(gapOf(holdStory, n), holdSeconds(holdStory, holdStory.beats[n])) / speed;
      assert.ok(Math.abs(shown[n].secs - want) < 0.03, `${speed}x: beat ${n} on screen ${shown[n].secs.toFixed(3)} s, want ${want.toFixed(3)} s`);
    }
  }
  // The real demo-1 too: each beat's time on screen is bounded on both sides, so a hold not divided by speed fails at 8x.
  const { shown } = onScreen(demo1, 8, { moments: false }); // the hold rule alone; the climax slow-down has its own tests (moment.test.mjs)
  for (const { i, secs } of shown) {
    if (demo1.beats[i].t >= demo1.duration) continue;
    const want = Math.max(gapOf(demo1, i), holdSeconds(demo1, demo1.beats[i])) / 8;
    assert.ok(Math.abs(secs - want) < 0.03, `8x: beat ${demo1.beats[i].id} on screen ${secs.toFixed(3)} s, want ${want.toFixed(3)} s`);
  }
});
