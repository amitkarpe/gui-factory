// Unit tests for blocks/story/stateAt.mjs and blocks/player/player.mjs (no browser). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stateAt, totals, holdSeconds, beatIndexAt } from "../../blocks/story/stateAt.mjs";
import { createPlayer } from "../../blocks/player/player.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
function read(p) {
  const m = /^window\.STORY = (\{[\s\S]*\});\s*$/.exec(readFileSync(here(p), "utf8"));
  return JSON.parse(m[1]);
}
const demo = read("../fixtures/stories/fx-demo.story.js");
const ops = read("../fixtures/stories/fx-ops.story.js");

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

test("player: minimum hold keeps each beat on screen at 1x", () => {
  const p = createPlayer(demo, { speed: 1 });
  const seen = [];
  let wall = 0;
  p.on("beat", (b) => seen.push({ id: b.id, wall }));
  p.play();
  while (p.playing && wall < 400) { p.advance(0.05); wall += 0.05; }
  assert.equal(p.t, demo.duration);
  const marks = [{ id: "b01", wall: 0 }, ...seen];
  for (let i = 0; i + 1 < marks.length; i++) {
    const b = demo.beats.find((x) => x.id === marks[i].id);
    assert.ok(marks[i + 1].wall - marks[i].wall >= holdSeconds(demo, b) - 0.06, "beat " + b.id + " held too short");
  }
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
