// Reads a story 1.0 object into the shapes the X-ray draws. No ids, times or texts are invented here:
// everything below is a lookup or a rule over the story.
import { holdSeconds, momentAt } from "./contract";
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
  requests: { node: string; total: number; bad: number; from: number; to: number } | null; // "four of ten user requests fail" read from the climax caption (only when it says requests): red from the impact, green at the rescue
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
  // Requests: the climax caption says "four of ten user requests fail" and a later rescue moment fixes it. The story has no server list and
  // the lens never invents one: it draws the caption's own picture, that many request dots into the struck box (only when the caption says requests).
  const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const num = (w: string) => (/^\d+$/.test(w) ? +w : NUM[w.toLowerCase()]);
  const rescue = climax ? beats.find((b) => b.moment && b.moment.type === "rescue" && b.t > climax.t) || null : null;
  const rm = climax && rescue ? /\b(\w+) of (\w+) (?:\w+ )?requests?\b/i.exec(String(climax.plain || "")) : null;
  const reqNode = climax ? nodeOf(climax.moment.target) : null;
  const requests = rm && reqNode && num(rm[1]) > 0 && num(rm[2]) >= num(rm[1]) && num(rm[2]) <= 12 ? { node: reqNode, total: num(rm[2]), bad: num(rm[1]), from: climax!.t, to: rescue!.t } : null;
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
  return { story, places, nodes, groups, focus, focusGroup, parts, layers, chain, gate, finding, climax, climaxPath, requests, done, carryOut, links, diveAt, sig, nodeOf, actorNode, touches, autoDepth, autoEdge };
}

export const beatIndexAt = (story: Story, t: number) => { let k = 0; story.beats.forEach((b: any, i: number) => { if (t >= b.t) k = i; }); return k; };
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
