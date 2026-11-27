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

test("holdSeconds = max(2, chars/17)", () => {
  assert.equal(holdSeconds(demo, { plain: "short" }), 2);
  assert.equal(holdSeconds(demo, { plain: "x".repeat(85) }), 5);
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
function onScreen(story, speed) {
  const p = createPlayer(story, { speed });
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
  const { wall } = onScreen(demo, 1);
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
