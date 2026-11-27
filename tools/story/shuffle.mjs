#!/usr/bin/env node
// Make stories/test/demo-1-shuffled.story.js from stories/demo-1.story.js.
// Usage: node story/shuffle.mjs > ../stories/test/demo-1-shuffled.story.js
// All ids renamed, actor order reversed, all times x1.5, 6 stages (one split), one more actor with one beat,
// and a prefix on every text (a text that would pass its length limit loses its last words). A lens that hard-codes demo-1 ids, times, stage count or texts shows it here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseStory } from "../../blocks/story/load.mjs";
import { storyText } from "./convert-demo1.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PREFIX = "Alt · ";
export const SCALE = 1.5;
// Keys whose string values are ids, words from a closed list, or shapes (not text a person reads).
const NOT_TEXT = new Set(["storyFormat", "id", "focus", "in", "place", "actor", "target", "from", "to", "stage", "lane", "type", "kind", "hit",
  "result", "severity", "color", "icon", "ip", "cidr", "time", "startedAt", "href", "a", "b", "gate", "count", "path"]);

export function shuffle(demo) {
  const s = structuredClone(demo);
  const ren = { actor: {}, place: {}, stage: {}, beat: {}, layer: {} };
  Object.keys(s.actors).forEach((k, i) => (ren.actor[k] = "who-" + String.fromCharCode(97 + i)));
  Object.keys(s.places).forEach((k, i) => (ren.place[k] = "spot-" + String.fromCharCode(97 + i)));
  s.stages.forEach((x, i) => (ren.stage[x.id] = "phase-" + (i + 1)));
  s.beats.forEach((b, i) => (ren.beat[b.id] = "step-" + String(i + 1).padStart(3, "0")));
  const P = (id) => ren.place[id], A = (id) => ren.actor[id];

  // rename every id and every reference
  s.id = "demo-1-shuffled";
  s.focus = P(s.focus);
  s.actors = Object.fromEntries(Object.entries(s.actors).reverse().map(([k, a]) => [A(k), { ...a, place: P(a.place) }]));
  s.places = Object.fromEntries(Object.entries(s.places).map(([k, p]) => {
    const q = { ...p };
    if (q.in !== undefined) q.in = P(q.in);
    if (q.layers) q.layers = q.layers.map((l, j) => ({ ...l, id: "layer-" + (j + 1) }));
    return [P(k), q];
  }));
  s.links = (s.links || []).map((l) => ({ ...l, a: P(l.a), b: P(l.b) }));
  s.stages = s.stages.map((x) => ({ ...x, id: ren.stage[x.id], t: x.t * SCALE }));
  s.beats = s.beats.map((b) => {
    const n = { ...b, id: ren.beat[b.id], stage: ren.stage[b.stage], actor: A(b.actor), from: A(b.from), to: A(b.to), t: b.t * SCALE };
    if (n.place !== undefined) n.place = P(n.place);
    if (n.dur !== undefined) n.dur = n.dur * SCALE;
    if (n.moment !== undefined) n.moment = { ...n.moment, actor: A(n.moment.actor), target: P(n.moment.target), ...(n.moment.path && { path: n.moment.path.map(P) }) };
    return n;
  });
  s.duration = s.duration * SCALE;
  if (s.impact) s.impact.path = s.impact.path.map(P);
  if (s.lesson?.fix?.gate) s.lesson.fix.gate = P(s.lesson.fix.gate);

  // 6 stages: split the stage with the most beats at its middle beat
  const counts = s.stages.map((x) => s.beats.filter((b) => b.stage === x.id).length);
  const k = counts.indexOf(Math.max(...counts));
  const mine = s.beats.filter((b) => b.stage === s.stages[k].id);
  const cut = mine[Math.floor(mine.length / 2)];
  const extra = { id: "phase-split", name: "Second half", t: cut.t, what: "The same work goes on in a new phase." };
  s.stages.splice(k + 1, 0, extra);
  for (const b of mine) if (b.t >= cut.t) b.stage = extra.id;

  // one more actor, with one beat just before the last beat
  const lastPlace = Object.values(s.actors)[0].place;
  s.actors["who-extra"] = { name: "Observer", role: "Watches the run and writes notes", kind: "person", place: lastPlace };
  const lastBeat = s.beats[s.beats.length - 1];
  const prev = s.beats[s.beats.length - 2];
  s.beats.splice(s.beats.length - 1, 0, {
    id: "step-extra", t: (prev.t + lastBeat.t) / 2, type: "review", stage: lastBeat.stage, actor: "who-extra", from: "who-extra", to: prev.actor,
    title: "Observer checks the notes", plain: "A new person reads the notes of the run.", why: "A story may have more actors than the lens expects.",
  });
  if (s.beats.at(-2).stage !== lastBeat.stage || s.beats.at(-2).t < s.stages.find((x) => x.id === lastBeat.stage).t) {
    throw new Error("extra beat does not fit the last stage");
  }

  const out = prefixTexts(s);
  // A moment title has at most 3 words (the prefix counts): cut it at a word.
  for (const b of out.beats) if (b.moment) b.moment.title = b.moment.title.split(/\s+/).reduce((o, w) => (o.n < 3 || !/[\p{L}\p{N}]/u.test(w) ? { n: o.n + (/[\p{L}\p{N}]/u.test(w) ? 1 : 0), w: [...o.w, w] } : o), { n: 0, w: [] }).w.join(" ");
  return out;
}

function prefixTexts(x, key = null) {
  if (Array.isArray(x)) return x.map((v) => prefixTexts(v, key));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, prefixTexts(v, k)]));
  if (typeof x === "string" && !NOT_TEXT.has(key)) return fit(PREFIX + x, x.length <= 120 ? 120 : 300);
  return x;
}

// Keep the one-line limits (short 120, text 300): cut a too-long text at a word.
function fit(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[ ,;:]+$/, "");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const demo = parseStory(fs.readFileSync(path.join(HERE, "../../stories/demo-1.story.js"), "utf8"));
  process.stdout.write(storyText(shuffle(demo)));
}
