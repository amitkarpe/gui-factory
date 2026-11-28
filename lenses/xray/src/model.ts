// Reads a story 1.0 object into the shapes the X-ray draws. No ids, times or texts are invented here:
// everything below is a lookup or a rule over the story.
import { holdSeconds, momentAt, itemsAt, RESCUE, ITEMS } from "./contract";
import type { Story } from "./contract";

export const GROUP_KINDS = ["area", "network", "outside"];
// The finding is one moment (goal 4): the camera dives to the parts at once, a red beam runs ENTRY -> PATH, then "Stops here" slams in.
// It lasts SIG seconds on the screen at 1x (under 2 s). The player slows story time inside a held beat, so the span in story seconds is SIG x that rate.
const SIG = 1.8;
export const MOVE_TYPES = ["connect", "handoff", "try", "proof", "look", "probe", "scope", "plan", "record", "review", "judge", "done", "cleanup", "stop"];

export interface World {
  story: Story;
  places: Record<string, any>;
  nodes: string[];
  groups: string[];
  focus: string | null;
  focusGroup: string | null;
  parts: string[];
  layers: any[];
  chain: string[];
  gate: string | null;
  finding: any | null;
  climax: any | null; // the beat that carries the climax moment: the moment kit draws it (moment.ts)
  climaxPath: string[]; // the moment's path as momentAt() normalises it (the target alone when the story gives no path)
  items: { node: string; total: number; bad: number; label: string; from: number; to: number; title: string } | null; // the items that fail in the climax ("four of ten"): red from the impact, green one by one at the rescue. From the moment's `items` (the kit), else from the caption when it says "four of ten ... requests"
  done: any | null;
  carryOut: any | null;
  links: { a: string; b: string; label: string; blocked?: boolean }[];
  nodeOf(id: string | undefined): string | null;
  actorNode(actorId: string): string | null;
  touches(id: string): number[];
  autoDepth(t: number): number;
  autoEdge(t: number): { at: number; from: number }; // when the depth on screen last changed by itself, and the depth it came from
  diveAt: number;
  sig: number;
}

const has = (o: any, k: string) => o != null && Object.prototype.hasOwnProperty.call(o, k);

export function buildWorld(story: Story): World {
  const places: Record<string, any> = story.places || {};
  const ids = Object.keys(places);
  const nodes = ids.filter((id) => places[id].kind === "node");
  const groups = ids.filter((id) => GROUP_KINDS.includes(places[id].kind));

  const nodeOf = (id: string | undefined): string | null => {
    let cur = id, guard = 0;
    while (cur && has(places, cur) && guard++ < 32) {
      if (places[cur].kind === "node") return cur;
      if (places[cur].kind !== "part") return null;
      cur = places[cur].in;
    }
    return null;
  };
  const actorNode = (a: string) => (has(story.actors, a) ? nodeOf(story.actors[a].place) : null);

  // Focus: the node the story is about (a part points to its node).
  const focus = nodeOf(story.focus) || null;
  let focusGroup: string | null = null;
  if (focus) { const p = places[focus].in; if (p && has(places, p) && GROUP_KINDS.includes(places[p].kind)) focusGroup = p; }

  const parts = focus ? ids.filter((id) => places[id].kind === "part" && nodeOf(id) === focus) : [];
  const layers = focus && Array.isArray(places[focus].layers) ? places[focus].layers : [];

  // Chain: entry part, then the impact path, in story order, only parts of the focus.
  const chain: string[] = [];
  const entry = parts.find((p) => places[p].hit === "entry");
  if (entry) chain.push(entry);
  for (const p of story.impact?.path || []) if (parts.includes(p) && !chain.includes(p)) chain.push(p);
  const fix = story.lesson?.fix;
  const gate = fix && fix.gate && chain.includes(fix.gate) ? fix.gate : null;

  const beats = story.beats as any[];
  const finding = beats.find((b) => b.finding === true) || null;
  const done = beats.find((b) => b.type === "done") || null;
  const climax = beats.find((b) => b.moment && b.moment.type === "climax") || null;
  const climaxPath: string[] = climax ? [...((momentAt(story, climax.t) as any)?.path || [climax.moment.target])] : [];
  // Items: the kit's `items` ({ total, failing, label }, via itemsAt) when the story counts things (deploy-rollback: ten servers, four fail). The lens
  // draws exactly `total` of them and never reads a count from a caption. A story without `items` has none.
  const rescue = climax ? beats.find((b) => b.moment && b.moment.type === "rescue" && b.t > climax.t) || null : null;
  const reqNode = climax ? nodeOf(climax.moment.target) : null;
  const ia = climax ? itemsAt(story, climax.t) : null;
  const items = climax && reqNode && ia && ia.failing > 0 && ia.total >= ia.failing && ia.total <= 20 ? { node: reqNode, total: ia.total, bad: ia.failing, label: ia.label, from: climax.t, to: rescue ? rescue.t : Infinity, title: rescue?.moment?.title ? String(rescue.moment.title) : "" } : null;
  const carryOut = beats.find((b) => b.carry && !b.finding && (!finding || b.t <= finding.t)) || null;

  // Links: an end on a part moves to its node; ends that are not nodes are dropped (R1 rules).
  const links: World["links"] = [];
  for (const l of story.links || []) {
    const a = nodeOf(l.a), b = nodeOf(l.b);
    if (a && b && a !== b) links.push({ a, b, label: l.label, blocked: l.blocked });
  }

  const touchCache = new Map<string, number[]>();
  const touches = (id: string) => {
    if (!touchCache.has(id)) {
      const isNode = places[id]?.kind === "node";
      const list: number[] = [];
      beats.forEach((b, i) => {
        const hit = b.place === id || (isNode && (actorNode(b.from) === id || actorNode(b.to) === id || nodeOf(b.place) === id));
        if (hit) list.push(i);
      });
      touchCache.set(id, list);
    }
    return touchCache.get(id)!;
  };

  // Auto camera: the last beat that names a depth wins; the finding dives to the parts when there are any.
  // The dive starts at the finding itself; the moment then plays inside (never past the next beat).
  const changes: { at: number; d: number }[] = [];
  let diveAt = finding ? finding.t : 0, sig = SIG;
  if (finding) {
    const fi = beats.indexOf(finding), nb = beats[fi + 1];
    const gap = nb ? nb.t - finding.t : story.duration - finding.t;
    const rate = gap <= 0 ? 1 : Math.min(1, gap / Math.max(holdSeconds(story, finding), 1e-9));
    sig = Math.max(0.05, Math.min(SIG * rate, gap > 0 ? gap : SIG));
  }
  beats.forEach((b, i) => {
    // The climax beat does not cut to a depth: the moment's camera dives in and pulls out by itself (main.ts).
    if (b === climax) return;
    const d = typeof b.depth === "number" ? b.depth : b === finding && parts.length ? 3 : null;
    if (d === null) return;
    let at = b.t;
    if (b === finding) { at = b.t; diveAt = at; }
    changes.push({ at, d });
  });
  changes.sort((a, b) => a.at - b.at);
  const autoDepth = (t: number) => {
    let d = 1;
    for (const c of changes) { if (c.at > t) break; d = c.d; }
    return Math.max(1, Math.min(4, d));
  };

  const autoEdge = (t: number) => {
    let at = -Infinity, prev = 1, cur = 1;
    for (const c of changes) { if (c.at > t) break; const d = Math.max(1, Math.min(4, c.d)); if (d !== cur) { prev = cur; cur = d; at = c.at; } }
    return { at, from: prev };
  };
  return { story, places, nodes, groups, focus, focusGroup, parts, layers, chain, gate, finding, climax, climaxPath, items, done, carryOut, links, diveAt, sig, nodeOf, actorNode, touches, autoDepth, autoEdge };
}

export const beatIndexAt = (story: Story, t: number) => { let k = 0; story.beats.forEach((b: any, i: number) => { if (t >= b.t) k = i; }); return k; };
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Items still red at story time t: the kit's itemsAt (0 before the climax, all failing until the rescue, one fewer at a time, 0 from ITEMS.fixedBy of the rescue reveal). */
export const failingAt = (w: World, t: number) => (w.items ? itemsAt(w.story, t)?.failing ?? 0 : 0);
/** The rescue title shows from the moment the last red item is green (kit: ITEMS.fixedBy of the reveal) and holds a little past the moment: 0..1. */
export const FIXED_AT = (w: World) => (w.items ? w.items.to + RESCUE.impact + ITEMS.fixedBy * RESCUE.reveal : Infinity);
export const rescueTitleAt = (w: World, t: number) => { const e = t - FIXED_AT(w); return e < 0 || !w.items!.title ? 0 : Math.min(clamp01(e / 0.3), 1 - clamp01((e - 3) / 0.6)); };
/** Dot i (0 .. total-1): green once the rescue's impact is over and the red count has fallen to i or less; the healthy ones turn green when the last red one has. */
export const itemOk = (w: World, i: number, t: number) => {
  const it = w.items;
  if (!it || t < it.to + RESCUE.impact) return false;
  const f = failingAt(w, t);
  return i < it.bad ? i >= f : f === 0;
};
