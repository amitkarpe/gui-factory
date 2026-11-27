// Tests for the demo-1 converter and the shuffled story. Run: cd tools && npm run test:story
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import { toV1, toSchema1, storyText, lensTexts, readSource, CONSTANTS } from "../convert-demo1.mjs";
import { shuffle, PREFIX, SCALE } from "../shuffle.mjs";
import { parseStory } from "../../../blocks/story/load.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "../../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const S1 = JSON.parse(read("tools/story/demo-1.schema1.json"));
const TEXTS = lensTexts();
/** S1 as toSchema1(toV1(S1)) must give it back: the same, except the plain lines the converter's `plain` constant rewrites. */
const withPlainFix = (s1) => {
  const c = structuredClone(s1);
  c.beats.forEach((b, i) => { const f = CONSTANTS.plain[CONSTANTS.beatId(i + 1)]; if (f && f.from === b.plain) b.plain = f.to; });
  return c;
};

function leaves(x, where = "", out = []) {
  if (Array.isArray(x)) x.forEach((v, i) => leaves(v, where + "." + i, out));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) leaves(v, where + "." + k, out);
  else out.push([where, x]);
  return out;
}
function mapValues(x, fn) {
  if (Array.isArray(x)) return x.map((v) => mapValues(v, fn));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapValues(v, fn)]));
  return fn(x);
}
const order = (s) => [Object.keys(s.actors), Object.keys(s.topology.nodes), s.topology.modules.map((m) => m.id)];

test("demo-1 has 300 leaf values", () => {
  assert.equal(leaves(S1).length, 300);
});

test("the committed demo-1.story.js is the converter's output", () => {
  assert.equal(storyText(toV1(S1, TEXTS)), read("stories/demo-1.story.js"));
});

test("the schema-1 copy equals pentest-gui's demo-1 at 29adb95 (when the read-only copy is on this machine)", (t) => {
  const src = path.join(os.homedir(), ".AGENTS-temp/gui-factory/pentest-gui-ro/workshop/data/demo-1.story.js");
  if (!fs.existsSync(src)) return t.skip("read-only source copy not on this machine; the sha256 pin is in convert-demo1.mjs");
  assert.equal(JSON.stringify(readSource(src)), JSON.stringify(S1));
});

test("round trip: back to schema 1 equals demo-1, map order kept", () => {
  const back = toSchema1(toV1(S1, TEXTS));
  assert.ok(isDeepStrictEqual(back, withPlainFix(S1)));
  assert.equal(back.beats.filter((b, i) => b.plain !== S1.beats[i].plain).length, 1, "only the proof beat's plain line differs from the source");
  assert.deepEqual(order(back), order(S1));
});

test("mutation round trip: prefix every string, add 1 to every number, still equal", () => {
  // Every value changes except the version tag `schema: 1` (not data: the back-converter always writes 1).
  const m = { ...mapValues(S1, (v) => (typeof v === "string" ? "zq-" + v : typeof v === "number" ? v + 1 : v)), schema: 1 };
  const before = leaves(S1), after = leaves(m);
  const same = before.filter(([, v], i) => v === after[i][1]).map(([where, v]) => [where, v]);
  assert.deepEqual(same.filter(([where, v]) => !(v === null || typeof v === "boolean" || where === ".schema")), [],
    "every string and number changed; only null, true/false and the version tag stay");
  const back = toSchema1(toV1(m, TEXTS));
  assert.ok(isDeepStrictEqual(back, m));
  assert.deepEqual(order(back), order(m));
});

test("round trip notices one changed value", () => {
  const v = toV1(S1, TEXTS);
  v.beats[3].plain += ".";
  assert.equal(isDeepStrictEqual(toSchema1(v), S1), false);
});

test("the converter invents nothing beyond its listed constants and the lens texts", () => {
  const allowed = new Set([
    ...leaves(S1).map(([, v]) => v), ...leaves(TEXTS.map((x) => x.value)).map(([, v]) => v),
    ...leaves({ ...CONSTANTS, beatId: null }).map(([, v]) => v), ...Object.keys(CONSTANTS.areas),
    "1.0", "node", "part", true, false,
  ]);
  const v1 = toV1(S1, TEXTS);
  const extra = leaves(v1).filter(([where, v]) => !allowed.has(v) && !/^\.beats\.\d+\.id$/.test(where));
  assert.deepEqual(extra, []);
  assert.deepEqual(v1.beats.map((b) => b.id), S1.beats.map((_, i) => CONSTANTS.beatId(i + 1)));
});

test("only X-ray, Arena and Film texts move into the story (Quest and Storybook wait for 1.1)", () => {
  assert.deepEqual([...new Set(TEXTS.map((x) => x.lens))].sort(), ["Arena", "Film", "X-ray"]);
});

// ---- shuffled demo-1 ----

const DEMO = parseStory(read("stories/demo-1.story.js"));
const SH = parseStory(read("stories/test/demo-1-shuffled.story.js"));
const ids = (s) => new Set([...Object.keys(s.actors), ...Object.keys(s.places), ...s.stages.map((x) => x.id), ...s.beats.map((b) => b.id)]);

test("the committed shuffled story is shuffle(demo-1)", () => {
  assert.equal(storyText(shuffle(DEMO)), read("stories/test/demo-1-shuffled.story.js"));
});

test("shuffled: all ids renamed, 6 stages, one more actor, times x1.5", () => {
  const old = ids(DEMO);
  assert.deepEqual([...ids(SH)].filter((x) => old.has(x)), []);
  assert.equal(SH.stages.length, 6);
  assert.equal(Object.keys(SH.actors).length, Object.keys(DEMO.actors).length + 1);
  assert.equal(SH.duration, DEMO.duration * SCALE);
  const beats = SH.beats.filter((b) => b.id !== "step-extra");
  assert.deepEqual(beats.map((b) => b.t), DEMO.beats.map((b) => b.t * SCALE));
});

test("shuffled: every text has the prefix, so no demo-1 text survives as a whole value", () => {
  const demoTexts = new Set(leaves(DEMO).map(([, v]) => v).filter((v) => typeof v === "string" && / /.test(v)));
  const left = leaves(SH).filter(([, v]) => demoTexts.has(v));
  assert.deepEqual(left, []);
  assert.ok(SH.beats.every((b) => b.title.startsWith(PREFIX) && b.plain.startsWith(PREFIX) && b.why.startsWith(PREFIX)));
});
