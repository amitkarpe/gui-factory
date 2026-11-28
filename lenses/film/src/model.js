// What the film needs from any story: the place tree, a layout for the set, the key beats, and a beat clock.
// No ids, times or texts are typed here: everything comes from the story object.
import { holdSeconds } from "./contract.js";

const NODE = { w: 3.6, h: 1.7, d: 2.8 };
const SLAB = 1.05;

export function buildModel(story) {
  const P = story.places, A = story.actors;
  const ids = Object.keys(P);
  const beats = story.beats.map((b, i) => ({ b, i })).sort((x, y) => x.b.t - y.b.t || x.i - y.i).map((x) => x.b);
  const stages = [...story.stages].sort((a, b) => a.t - b.t);
  const D = story.duration;
  const kids = new Map(ids.map((id) => [id, []]));
  const parentOf = (id) => (P[id].in && P[P[id].in] && P[id].in !== id ? P[id].in : null);
  for (const id of ids) { const p = parentOf(id); if (p) kids.get(p).push(id); }
  const roots = ids.filter((id) => !parentOf(id));

  // focus: the story's focus place; parts of focus are the tower slabs (entry first, then the impact path, then the rest)
  const nodeIds = ids.filter((id) => P[id].kind === "node");
  const focus = P[story.focus] ? story.focus : nodeIds[0] || ids[0];
  const focusNode = P[focus].kind === "part" ? parentOf(focus) || focus : focus;
  const allParts = ids.filter((id) => P[id].kind === "part" && parentOf(id) === focusNode);
  const path = [];
  for (const id of allParts) if (P[id].hit === "entry") path.push(id);
  for (const id of (story.impact && story.impact.path) || []) if (P[id] && !path.includes(id)) path.push(id);
  for (const id of allParts) if (P[id].hit === "path" && !path.includes(id)) path.push(id);
  const parts = [...path, ...allParts.filter((id) => !path.includes(id))];

  const fix = story.lesson && story.lesson.fix && story.lesson.fix.gate && P[story.lesson.fix.gate] ? story.lesson.fix : null;
  const first = (pred) => beats.find(pred) || null;
  const key = {
    finding: first((b) => b.finding === true),
    moment: first((b) => b.moment !== undefined && b.moment.type === "climax"), // the beat the story is about (moment kit)
    done: first((b) => b.type === "done"),
    scope: first((b) => b.type === "scope"),
    cleanup: first((b) => b.type === "cleanup"),
    prepare: first((b) => b.type === "prepare"),
    tryBeat: first((b) => b.type === "try"),
  };
  // the failing items: the climax moment names them in `items` ({ total, failing, label }, e.g. 4 of 10 "servers"): the set shows that many small
  // server towers in a row and the failing ones turn red. A story without `items` that says "four of ten ... requests" in its climax words keeps
  // the older row of request dots (numbers from the story's own words only; never a server count from prose).
  const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const numOf = (w) => (/^\d+$/.test(w) ? +w : NUMS[w.toLowerCase()]);
  const it = key.moment && key.moment.moment && key.moment.moment.items;
  const fm = key.moment && /\b(\d+|[a-z]+) of (\d+|[a-z]+)(?: [a-z]+)? requests?\b/i.exec(key.moment.plain || "");
  const fleet = it && Number.isInteger(it.total) && Number.isInteger(it.failing) && it.failing > 0 && it.failing <= it.total && it.total <= 12
    ? { bad: it.failing, n: it.total, label: String(it.label || "items"), kind: /request/i.test(it.label || "") ? "request" : "server" }
    : fm && numOf(fm[1]) > 0 && numOf(fm[2]) >= numOf(fm[1]) && numOf(fm[2]) <= 12 ? { bad: numOf(fm[1]), n: numOf(fm[2]), label: "requests", kind: "request" } : null;
  // the rescue: the last later moment that says what came back (an effect, and not a finding or a failure); the red towers turn green from there
  const goodBeat = (b) => !(b.finding || b.result === "fail" || b.severity);
  key.rescue = fleet ? [...beats].reverse().find((b) => b.t > key.moment.t && b.moment && b.moment.effect && goodBeat(b)) || null : null;

  // beat clock: for time t, which beat, how far through it (0..1), and "rs" = seconds since its start at 1x with the hold
  const seg = beats.map((b, i) => {
    const end = i + 1 < beats.length ? beats[i + 1].t : D, gap = Math.max(0, end - b.t);
    return { b, i, gap, real: Math.max(gap, holdSeconds(story, b)) };
  });
  // before the first beat there is no beat (stateAt says beat: null): a quiet "pre" beat, never a future event
  const pre = { id: "", type: "pre", pre: true, t: -1, title: story.title, why: story.goal || "", plain: story.goal || "" };
  function at(t) {
    if (seg.length && t < seg[0].b.t) return { beat: pre, i: -1, p: 0, rs: 0, real: 0, pre: true };
    let s = seg[0];
    for (const g of seg) if (g.b.t <= t) s = g; else break;
    const p = s.gap > 0 ? Math.min(1, Math.max(0, (t - s.b.t) / s.gap)) : 1;
    return { beat: s.b, i: s.i, p, rs: p * s.real, real: s.real };
  }
  // the rs of beat k at time t (k may be earlier than the current beat): seconds since beat k began, at 1x
  function since(k, t) {
    if (!k) return -1;
    const j = beats.indexOf(k);
    if (t < k.t) return -1;
    let total = 0;
    for (let i = j; i < seg.length; i++) {
      const g = seg[i], end = g.b.t + g.gap;
      if (t >= end && i + 1 < seg.length && seg[i + 1].b.t <= t) { total += g.real; continue; }
      total += g.gap > 0 ? Math.min(1, (t - g.b.t) / g.gap) * g.real : g.real;
      break;
    }
    return total;
  }

  const layout = layoutSet(story, { kids, roots, parts, focusNode });
  return { story, P, A, ids, kids, roots, beats, stages, D, focus, focusNode, parts, path, fix, key, fleet, at, since, layout, parentOf };
}

// ---- layout: boxes for areas, networks and nodes; a tower of slabs for the focus node's parts ----
function layoutSet(story, { kids, roots, parts, focusNode }) {
  const P = story.places, L = new Map();
  const isBox = (id) => P[id].kind === "node";
  function size(id) {
    if (isBox(id)) {
      if (id === focusNode && parts.length) return { w: 4.6, h: parts.length * SLAB + 1.6, d: 4.6 };
      return { ...NODE };
    }
    const ch = kids.get(id).filter((c) => P[c].kind !== "part");
    const boxes = ch.filter(isBox), conts = ch.filter((c) => !isBox(c));
    const rows = boxes.length > 2 ? 2 : 1, cols = Math.ceil(boxes.length / rows);
    const bs = boxes.map(size), cs = conts.map(size);
    const colW = bs.length ? Math.max(...bs.map((s) => s.w)) : 0, rowD = bs.length ? Math.max(...bs.map((s) => s.d)) : 0;
    const gridW = cols ? cols * colW + (cols - 1) * 2.4 : 0, gridD = rows && bs.length ? rows * rowD + (rows - 1) * 3.2 : 0;
    const contW = cs.reduce((a, s) => a + s.w, 0) + Math.max(0, cs.length - 1) * 3;
    const contD = cs.length ? Math.max(...cs.map((s) => s.d)) : 0;
    const pad = P[id].kind === "network" ? 2.2 : 3.2;
    const w = Math.max(8, gridW + contW + (gridW && contW ? 4 : 0) + pad * 2);
    const d = Math.max(7, Math.max(gridD, contD) + pad * 2);
    const innerH = Math.max(0, ...bs.map((s) => s.h), ...cs.map((s) => s.h));
    const h = P[id].kind === "network" ? innerH + 2.2 : 0.5;
    return { w, h, d, rows, cols, colW, rowD, gridW, contW, pad };
  }
  function place(id, x, y, z) { // x, z = centre; y = floor
    const s = size(id);
    L.set(id, { id, kind: P[id].kind, x, y, z, ...s });
    if (isBox(id)) return;
    const ch = kids.get(id).filter((c) => P[c].kind !== "part");
    const boxes = ch.filter(isBox), conts = ch.filter((c) => !isBox(c));
    const floor = y + (P[id].kind === "network" ? 0.05 : s.h);
    const left = x - s.w / 2 + s.pad;
    boxes.forEach((b, k) => {
      const c = Math.floor(k / s.rows), r = k % s.rows;
      const bx = left + c * (s.colW + 2.4) + s.colW / 2;
      const bz = z + (s.rows === 1 ? 0 : (r === 0 ? -1 : 1) * (s.rowD / 2 + 1.6));
      place(b, bx, floor, bz);
    });
    let cx = left + s.gridW + (s.gridW ? 4 : 0);
    conts.forEach((c) => { const cs = size(c); place(c, cx + cs.w / 2, floor, z); cx += cs.w + 3; });
  }
  const main = roots.filter((r) => P[r].kind !== "outside"), out = roots.filter((r) => P[r].kind === "outside");
  let x = 0; const mainSizes = main.map(size);
  const totalW = mainSizes.reduce((a, s) => a + s.w, 0) + Math.max(0, main.length - 1) * 8;
  x = -totalW / 2;
  main.forEach((r, k) => { place(r, x + mainSizes[k].w / 2, 0, 0); x += mainSizes[k].w + 8; });
  const maxD = Math.max(8, ...mainSizes.map((s) => s.d));
  let ox = -(out.map(size).reduce((a, s) => a + s.w + 6, -6)) / 2;
  out.forEach((r) => { const s = size(r); place(r, ox + s.w / 2, 9, -maxD / 2 - s.d / 2 - 7); ox += s.w + 6; });

  // parts: slabs inside the focus tower, bottom to top
  const f = L.get(focusNode);
  if (f) parts.forEach((p, i) => L.set(p, { id: p, kind: "part", x: f.x, y: f.y + 0.7 + i * SLAB, z: f.z, w: 3.4, h: SLAB * 0.72, d: 3.4 }));

  // actors: above their place; several actors on one place sit side by side
  const byPlace = new Map();
  for (const [aid, a] of Object.entries(story.actors)) {
    const pl = L.has(a.place) ? a.place : roots[0];
    if (!byPlace.has(pl)) byPlace.set(pl, []);
    byPlace.get(pl).push(aid);
  }
  const actors = new Map();
  for (const [pl, list] of byPlace) {
    const b = L.get(pl), top = topOf(b);
    list.forEach((aid, k) => {
      const off = (k - (list.length - 1) / 2) * 1.5;
      const contY = b.kind === "node" || b.kind === "part" ? top.y + 1.3 : b.y + (b.kind === "network" ? 1.2 : b.h + 1.2);
      const contZ = b.kind === "node" || b.kind === "part" ? b.z : b.z + b.d / 2 - 1.4;
      actors.set(aid, { x: b.x + off, y: contY, z: contZ, place: pl });
    });
  }
  let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const b of L.values()) {
    min = [Math.min(min[0], b.x - b.w / 2), Math.min(min[1], b.y), Math.min(min[2], b.z - b.d / 2)];
    max = [Math.max(max[0], b.x + b.w / 2), Math.max(max[1], b.y + b.h), Math.max(max[2], b.z + b.d / 2)];
  }
  return { boxes: L, actors, bounds: { min, max } };
}

export function topOf(b) {
  if (b.kind === "node" || b.kind === "part") return { x: b.x, y: b.y + b.h, z: b.z };
  return { x: b.x, y: b.y + b.h, z: b.z };
}
