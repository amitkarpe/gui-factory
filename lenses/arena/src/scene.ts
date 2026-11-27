// Everything the arena draws at story time t. Pure: same (story, layout, t, options) -> same picture.
import { lane, bez, type Layout, type P, WALL_R, RING_R } from "./layout";
// @ts-ignore: plain JS block
import { holdSeconds } from "../../../blocks/story/index.mjs";
import { swapLayout } from "./moment";

export const SELF = new Set(["start", "think", "plan", "prepare", "stop", "review", "judge", "record", "done"]);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TRAIL = [0.03, 0.06, 0.09, 0.125, 0.165, 0.21, 0.26, 0.32, 0.39];
export const ease = (u: number) => 1 - Math.pow(1 - clamp(u), 3);

export interface Timing { t: number; end: number; rate: number; travel: number; ripple: number; strike: number; fence: number; entrance: number; seal: number }

// The shared player slows story time inside a beat whose gap is shorter than its hold (rate < 1).
// So every motion is given in real seconds at 1x and turned into story seconds here: same look at every beat.
export function timings(S: any): Timing[] {
  const b: any[] = S.beats;
  return b.map((x, i) => {
    const end = i + 1 < b.length ? b[i + 1].t : S.duration, gap = Math.max(0, end - x.t);
    const rate = gap <= 0 ? 1 : Math.min(1, gap / holdSeconds(S, x));
    const real = (sec: number) => Math.min(gap * 0.9, sec * rate);
    return { t: x.t, end, rate, travel: real(1.0), ripple: real(0.9), strike: real(1.8), fence: real(1.3), entrance: real(2.0), seal: real(1.1) };
  });
}
const prog = (t: number, t0: number, span: number) => (span <= 0 ? (t >= t0 ? 1 : 0) : clamp((t - t0) / span));

export function firstIndex(S: any, pred: (b: any) => boolean) { return (S.beats as any[]).findIndex(pred); }

/** where a beat goes: a part of the focus when the beat names one, else the receiving actor */
export function beatTarget(S: any, L: Layout, b: any): string {
  if (b.place && L.parts[b.place]) return b.place;
  return b.to;
}

export interface Scene {
  idx: number; beat: any | null;
  packets: { id: string; x: number; y: number; d: string; u: number; color: string; trail: P[] }[];
  ripples: { id: string; x: number; y: number; r: number; o: number; color: string; port: string }[];
  arrows: { id: string; d: string; color: string }[]; // calm mode: still arrow for the current beat
  seen: Set<string>; touches: Record<string, number>; reveal: Record<string, number>;
  speaking: string | null; spin: { tok: string; a: number } | null; tag: { x: number; y: number; text: string; color: string; o: number } | null;
  fence: { r: number; closed: boolean; locked: boolean; label: string; flash: number; snap: number } | null;
  strike: { u: number; chain: P[]; wave: number; flash: number; blocked: boolean; entry: P | null; sparks: { x: number; y: number; o: number; r: number; gold: boolean }[]; glow: number } | null;
  live: { d: string; color: string; dots: { x: number; y: number; o: number; r: number }[] } | null; // the link of the current step stays alive while it is held
  // the next real step, charging while the current one is held: its lane fills from the actor to the target as story time runs out
  ahead: { d: string; color: string; tip: P; trail: P[]; u: number; o: number } | null;
  proven: boolean; clean: number; entrance: number;
}

export function scene(S: any, L0: Layout, T: Timing[], t: number, o: { calm: boolean; fix: boolean; pt?: number }): Scene {
  const L = swapLayout(S, L0, t, o.calm, o.fix); // requests, ripples and the live lane follow a part that traded slots
  const beats: any[] = S.beats;
  let idx = -1; beats.forEach((b, i) => { if (b.t <= t) idx = i; });
  const beat = idx >= 0 ? beats[idx] : null;
  const col = (actor: string) => S.actors[actor]?.color || "#64748b";
  const packets: Scene["packets"] = [], ripples: Scene["ripples"] = [], arrows: Scene["arrows"] = [];
  const seen = new Set<string>(), touches: Record<string, number> = {}, reveal: Record<string, number> = {};
  const rad = (id: string) => (L.parts[id] ? 16 : L.actorAt[id] === "focus" || id === L.focus.id ? L.focus.r + 4 : 34);

  beats.forEach((b, i) => {
    if (b.t > t) return;
    const tm = T[i], to = beatTarget(S, L, b), a = L.pos(b.from), z = L.pos(to);
    const arrive = b.from === b.to ? b.t : b.t + tm.travel;
    if (t >= arrive || o.calm) {
      seen.add(to); if (b.place) seen.add(b.place);
      if (L.parts[to]) { touches[to] = (touches[to] || 0) + 1; reveal[to] = o.calm ? 1 : Math.max(reveal[to] || 0, prog(t, arrive, tm.ripple * 0.4)); }
    }
    if (b.from === b.to) return;
    const ln = lane(a, z, rad(b.from), rad(to));
    if (o.calm) { if (i === idx) arrows.push({ id: b.id, d: ln.d, color: col(b.actor) }); return; }
    const u = tm.travel <= 0 ? 1 : (t - b.t) / tm.travel;
    if (u >= 0 && u < 1) {
      const e = 0.3 * ease(u) + 0.7 * u, [x, y] = bez(ln, e);
      packets.push({ id: b.id, x, y, d: ln.d, u: e, color: col(b.actor), trail: TRAIL.map((k) => bez(ln, Math.max(0, e - k))) });
    }
    const v = tm.ripple <= 0 ? 1 : (t - arrive) / tm.ripple;
    if (v >= 0 && v < 1) ripples.push({ id: b.id, x: z[0], y: z[1], r: rad(to) + 4 + v * 40, o: 1 - v, color: col(b.actor), port: b.port != null ? ":" + b.port : "" });
  });

  // the live link: the current step's lane keeps carrying a comet while the step is held (presentation time, so it stops when paused)
  let live: Scene["live"] = null;
  if (!o.calm && beat && beat.from !== beat.to && t >= beat.t + T[idx].travel) {
    const ln = lane(L.pos(beat.from), L.pos(beatTarget(S, L, beat)), rad(beat.from), rad(beatTarget(S, L, beat))), pt = o.pt ?? 0;
    const dots: { x: number; y: number; o: number; r: number }[] = [];
    for (const k of [0, 0.5]) {
      const u = ((pt / 1.7) + k) % 1;
      for (let j = 0; j < 5; j++) { const [x, y] = bez(ln, Math.max(0, u - j * 0.035)); dots.push({ x, y, o: (1 - j / 5) * Math.sin(Math.PI * u) , r: 6 - j }); }
    }
    live = { d: ln.d, color: col(beat.actor), dots };
  }

  // the next step charges: its lane fills from the acting actor towards the target across the real gap to that step (quiet stretches only)
  let ahead: Scene["ahead"] = null;
  const nb = idx >= 0 ? beats[idx + 1] : null;
  if (!o.calm && beat && nb && t >= beat.t + T[idx].travel && nb.t - beat.t >= 3) {
    const to = beatTarget(S, L, nb), a = L.pos(nb.from), z = L.pos(to);
    if (Math.hypot(a[0] - z[0], a[1] - z[1]) > 40) {
      const ln = lane(a, z, rad(nb.from), rad(to)), t0 = beat.t + T[idx].travel, u = clamp((t - t0) / Math.max(0.1, nb.t - t0)), e = 0.92 * u;
      ahead = { d: ln.d, color: col(nb.actor), tip: bez(ln, e), trail: [0.03, 0.06, 0.1, 0.15, 0.21].map((k) => bez(ln, Math.max(0, e - k))), u: e, o: clamp((t - t0) / 0.8) };
    }
  }

  // the speaking actor and the self-beat spinner
  let speaking: string | null = null, spin: Scene["spin"] = null;
  if (beat) {
    const tok = L.actorAt[beat.actor] || null; speaking = tok;
    if (tok && beat.from === beat.to && SELF.has(beat.type)) spin = { tok, a: o.calm ? 0 : ((t - beat.t) / Math.max(0.05, T[idx].rate)) * 200 };
  }
  // the speaker's tag: the step title over the acting actor (not over the focus: its parts sit there)
  let tag: Scene["tag"] = null;
  if (beat && speaking && speaking !== "focus" && L.tokens[speaking]) {
    const k = L.tokens[speaking];
    tag = { x: k.x, y: k.y - 40, text: beat.title, color: col(beat.actor), o: o.calm ? 1 : prog(t, beat.t, T[idx].travel * 0.35) };
  }
  // a start beat is a request that arrives from outside the map
  if (!o.calm && beat && idx === 0 && beat.type === "start" && speaking && L.tokens[speaking]) {
    const k = L.tokens[speaking], tm = T[0], t0 = beat.t + tm.entrance * 0.55, u = prog(t, t0, tm.travel);
    if (u > 0 && u < 1) { const ln = lane([k.x - 60, 0], [k.x, k.y], 0, 34); const [x, y] = bez(ln, ease(u)); packets.push({ id: "start", x, y, d: ln.d, u, color: col(beat.actor), trail: TRAIL.map((q) => bez(ln, Math.max(0, ease(u) - q))) }); }
    const v = prog(t, t0 + tm.travel, tm.ripple);
    if (v > 0 && v < 1) ripples.push({ id: "start", x: k.x, y: k.y, r: 38 + v * 36, o: 1 - v, color: col(beat.actor), port: "" });
  }

  // scope fence: it closes on the wall while the arena opens (gold, shackle still open: "not locked yet"),
  // and the first scope beat snaps the lock shut and names the scope. Calm mode shows it only from the scope beat, closed and still.
  let fence: Scene["fence"] = null;
  const si = firstIndex(S, (b) => b.type === "scope");
  if (si >= 0) {
    const sb = beats[si], locked = t >= sb.t;
    if (o.calm) {
      if (locked) fence = { r: WALL_R + 14, closed: true, locked: true, label: sb.banner || sb.title, flash: 0, snap: 0 };
    } else {
      const s0 = Math.min(beats[0].t + T[0].entrance * 0.4, sb.t), u = prog(t, s0, si === 0 ? T[si].fence : T[0].seal);
      const flash = locked ? beats.reduce((m, b, i) => (i > si && b.t <= t && L.actorAt[b.to] === "focus" && b.from !== b.to ? Math.max(m, t < b.t + T[i].travel ? 0 : 1 - prog(t, b.t + T[i].travel, T[i].ripple)) : m), 0) : 0;
      const shut = u >= 1 ? 1 - prog(t, s0 + (si === 0 ? T[si].fence : T[0].seal), T[0].ripple) : 0;
      const snap = Math.max(locked ? 1 - prog(t, sb.t, T[si].ripple) : 0, shut * 0.8);
      if (t >= s0) fence = { r: WALL_R + 14 + (1 - ease(u)) * 170, closed: u >= 1, locked, label: locked ? sb.banner || sb.title : "Scope not locked yet", flash: u < 1 ? 0 : flash, snap };
    }
  }

  // proof strike: the signature moment on the first finding. The chain runs from the way in, along the path, into the focus.
  // With the fix on, it stops at the part the fix closes (lesson.fix.gate) and a shield holds it there.
  let strike: Scene["strike"] = null, proven = false;
  const fi = firstIndex(S, (b) => b.finding === true);
  if (fi >= 0 && t >= beats[fi].t) {
    proven = true;
    const u = o.calm ? 1 : prog(t, beats[fi].t, T[fi].strike);
    const ids = strikePath(S, L);
    const gate = S.lesson?.fix?.gate;
    const stopAt = o.fix && gate && ids.includes(gate) ? ids.indexOf(gate) + 1 : ids.length;
    const pts: P[] = ids.slice(0, stopAt).map((id) => [L.parts[id].x, L.parts[id].y] as P);
    if (!o.fix || (stopAt === ids.length && !gate)) {
      // end on the rim of the core, so the line never runs under its label
      const last = pts.length ? pts[pts.length - 1] : ([L.focus.x, L.focus.y - 100] as P), dx = last[0] - L.focus.x, dy = last[1] - L.focus.y, d = Math.hypot(dx, dy) || 1;
      pts.push([L.focus.x + (dx / d) * (L.focus.r + 4), L.focus.y + (dy / d) * (L.focus.r + 4)]);
    }
    const k = ease(clamp((u - 0.1) / 0.55)) * Math.max(0, pts.length - 1);
    const chain: P[] = pts.length ? [pts[0]] : [];
    for (let i = 1; i < pts.length; i++) {
      const w = clamp(k - (i - 1)); if (w <= 0) break;
      const p = pts[i - 1], q = pts[i]; chain.push([p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w]);
    }
    const entry = pts.length ? pts[0] : null;
    // sparks fly out of the core for about a second; after that only a calm red glow stays (glow)
    const su = o.calm || o.fix ? 1 : clamp((u - 0.28) / 0.6), sparks = su > 0 && su < 1 ? Array.from({ length: 34 }, (_, i) => {
      const a = (i / 34) * 2 * Math.PI + (i % 2) * 0.2, ring = i % 2 === 1, dist = (ring ? RING_R : 40) + ease(su) * (110 + (i % 3) * 38);
      return { x: L.focus.x + Math.cos(a) * dist, y: L.focus.y + Math.sin(a) * dist, o: 1 - su, r: (ring ? 5 : 4) - su * 2.5, gold: ring };
    }) : [];
    strike = { u, chain, wave: o.calm || o.fix ? 0 : clamp((u - 0.25) / 0.55), flash: o.calm ? 0 : clamp(1 - Math.abs(u - 0.08) / 0.08), blocked: o.fix, entry, sparks, glow: o.calm || o.fix ? 0 : Math.sin(Math.PI * clamp(u * 1.25)) * 0.9 };
  }

  // clean up: the first cleanup beat after the finding returns the focus to green
  const ci = firstIndex(S, (b) => b.type === "cleanup");
  const clean = ci >= 0 && t >= beats[ci].t ? (o.calm ? 1 : prog(t, beats[ci].t + T[ci].travel, T[ci].ripple)) : 0;

  // entrance: the first beat builds the arena
  const entrance = o.calm ? 1 : prog(t, beats[0].t, T[0].entrance);
  return { idx, beat, packets, ripples, arrows, seen, touches, reveal, speaking, spin, tag, fence, strike, proven, clean, entrance, live, ahead };
}

/** the parts the bug runs through, in order: the way in (hit "entry"), then impact.path */
export function strikePath(S: any, L: Layout): string[] {
  const path: string[] = (S.impact?.path || []).filter((id: string) => L.parts[id]);
  const entry = L.partOrder.find((id) => L.parts[id].hit === "entry");
  return entry && !path.includes(entry) ? [entry, ...path] : path;
}
