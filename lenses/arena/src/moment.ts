// The Arena's moment: what to draw at story time t, from the moment kit (blocks/story/moment.mjs) alone.
// Pure: same (story, layout, t, freeze, options) -> same picture, so a seek and a play look the same.
// Five beats: anticipation (grey scene, slow push-in, the cause travels the real path), impact (one flash, the target turns,
// a punch-in), reveal (the effect travels back, the title lies on the scene), aftermath (pull-out, blast radius, the wall that held).
import { WALL_R, PART_R, RING_R, type Layout, type P } from "./layout";
// @ts-ignore: plain JS block
import { momentAt, pulsesAt, PULSE, REQUEST_TYPES } from "../../../blocks/story/index.mjs";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const sm = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mixP = (a: P, b: P, u: number): P => [mix(a[0], b[0], u), mix(a[1], b[1], u)];

export interface Poly { pts: P[]; len: number[]; total: number }
export function poly(pts: P[]): Poly {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
}
/** the point at fraction u (0..1) of the way along the polyline */
export function along(pl: Poly, u: number): P {
  if (!pl.pts.length) return [0, 0];
  if (pl.total <= 0) return pl.pts[0];
  const d = clamp(u) * pl.total;
  for (let i = 1; i < pl.pts.length; i++) if (d <= pl.len[i]) return mixP(pl.pts[i - 1], pl.pts[i], (d - pl.len[i - 1]) / ((pl.len[i] - pl.len[i - 1]) || 1));
  return pl.pts[pl.pts.length - 1];
}
/** the polyline up to fraction u: the part already travelled */
export function upTo(pl: Poly, u: number): P[] {
  if (!pl.pts.length) return [];
  const d = clamp(u) * pl.total, out: P[] = [pl.pts[0]];
  for (let i = 1; i < pl.pts.length; i++) {
    if (d >= pl.len[i]) out.push(pl.pts[i]);
    else { out.push(mixP(pl.pts[i - 1], pl.pts[i], (d - pl.len[i - 1]) / ((pl.len[i] - pl.len[i - 1]) || 1))); break; }
  }
  return out;
}

export interface Cam { z: number; cx: number; cy: number; tilt: number }
export interface MomentDraw {
  type: "climax" | "found"; phase: string; k: number; p: number;
  tone: "bad" | "ok" | "found";
  iso: number;                                  // 0..1: how far everything but the focus has drained to grey
  tokens: Set<string>; parts: Set<string>; core: boolean;
  line: P[];                                    // the real path, actor -> ... -> target (map units)
  drawn: P[];                                   // the part of it already lit
  cause: { x: number; y: number; trail: P[] } | null;
  effect: { x: number; y: number; text: string } | null;
  hot: number;                                  // 0..1: the target has turned
  target: P; actorTok: string | null;
  flash: number;                                // 0..1, once, at the impact
  titleO: number; title: string;
  cap: { label: string; text: string } | null;  // the line under the stage during the moment
  blast: { r: number; o: number } | null;      // what it could reach (dashed)
  held: number;                                 // 0..1: the wall that held glows
  rings: { r: number; o: number; i: number }[]; // the step arcs bloom out as rings
  cam: Cam;
}

export interface Opts { calm: boolean; fix: boolean; pt: number; freezeP: number | null; stepR: number; reqs: number }

/** the camera at rest: a slow drift, and when nothing real happened for 3 s a slow move to the next actor to speak */
export function restCam(S: any, L: Layout, t: number, o: { calm: boolean; pt: number }, H: number): Cam {
  const cx0 = L.W / 2, cy0 = H / 2;
  let cam: Cam = { z: 1, cx: cx0, cy: cy0, tilt: 0 };
  if (o.calm) return cam;
  cam = { z: 1 + 0.012 * Math.sin(o.pt * 0.21), cx: cx0 + 9 * Math.sin(o.pt * 0.13), cy: cy0 + 6 * Math.cos(o.pt * 0.11), tilt: 0 };
  // quiet: no real request pulse for 3 s (story seconds); real events only, the camera just looks at who speaks next
  let last = 0; // the story starts at 0
  for (const b of S.beats) if (b.t <= t && REQUEST_TYPES.includes(b.type)) last = Math.max(last, b.t + PULSE);
  const nx = (S.beats as any[]).find((b) => b.t > t);
  const quiet = t - last - 3;
  if (nx && quiet > 0) {
    const w = sm(quiet / 1.5);
    const to = L.pos(nx.actor);
    cam = { z: cam.z + 0.1 * w, cx: mix(cam.cx, to[0], 0.55 * w), cy: mix(cam.cy, to[1], 0.55 * w), tilt: 0 };
  }
  return cam;
}

/** the moment at story time t, or null */
export function momentDraw(S: any, L: Layout, t: number, o: Opts, H: number): MomentDraw | null {
  const m = momentAt(S, t);
  if (!m) return null;
  const climax = m.type === "climax";
  const actorTok = L.actorAt[m.actor] || null;
  const name = (id: string) => S.actors[id]?.name || S.places[id]?.short || S.places[id]?.name || id;
  // focus: who stays in colour
  const tokens = new Set<string>(), parts = new Set<string>();
  let core = false;
  for (const id of m.focus as string[]) {
    const a = L.actorAt[id];
    if (a === "focus") core = true; else if (a) tokens.add(a);
    if (L.parts[id]) { parts.add(id); core = true; }
    if (id === L.focus.id) core = true;
    const g = L.groups.find((x) => x.id === id);
    if (g) g.tokens.forEach((k) => { if (!g.tokens.some((q) => L.tokens[q].actor === m.actor) || k === actorTok) tokens.add(k); });
  }
  // the real path, from the actor to the target (the actor's own place is where the actor stands)
  const pts: P[] = [];
  const push = (p: P) => { const q = pts[pts.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 2) pts.push(p); };
  push(L.pos(m.actor));
  for (const id of m.path as string[]) push(L.pos(id));
  push(L.pos(m.target));
  const pl = poly(pts), rev = poly([...pts].reverse());
  const target = pts[pts.length - 1];
  const tone: MomentDraw["tone"] = !climax ? "found" : m.beat.result === "ok" ? "ok" : "bad";
  const k = m.k, ph = m.phase as string, p = m.p as number;
  const fz = o.freezeP;
  const calmK = o.calm ? 0.45 : 1; // gentle camera in Calm mode

  let drawn: P[] = [], cause: MomentDraw["cause"] = null, effect: MomentDraw["effect"] = null;
  let hot = 0, flash = 0, titleO = 0, cap: MomentDraw["cap"] = null, blast: MomentDraw["blast"] = null, held = 0, iso = 0;
  let rp = -1; // ring progress
  let z = 1, w = 0, tilt = 0;
  const effText: string = m.effect || "";
  const names = pts.length ? [name(m.actor), ...(m.path as string[]).slice(1).map(name)] : [];
  const causeText = `${name(m.actor)} → ${[...new Set((m.path as string[]).slice(1).map(name))].join(" → ") || name(m.target)}`;

  if (climax) {
    iso = 0.92 * k;
    if (ph === "anticipation") {
      const u = sm(p);
      drawn = upTo(pl, u); const c = along(pl, u);
      cause = { x: c[0], y: c[1], trail: [0.04, 0.08, 0.13, 0.19, 0.26].map((d) => along(pl, Math.max(0, u - d))) };
      hot = sm((p - 0.8) / 0.2) * 0.35;
      z = 1 + 0.13 * sm(p); w = sm(p);
      cap = { label: "Cause", text: causeText };
    } else if (ph === "impact") {
      drawn = pts; hot = 1; z = 1.13 + 0.06 * (fz == null ? 0.5 : sm(Math.min(1, fz * 3))); w = 1;
      flash = fz == null ? 0 : Math.pow(1 - fz, 1.4);
      rp = fz == null ? 0 : 0.04 * fz;
      cap = { label: "Cause", text: causeText };
    } else if (ph === "reveal") {
      drawn = pts; hot = 1; z = 1.19 - 0.015 * p; w = 1;
      const u = sm(p), c = along(rev, u);
      if (effText) effect = { x: c[0], y: c[1], text: effText };
      titleO = sm(p / 0.2);
      rp = 0.04 + 0.5 * p;
      cap = { label: "Effect", text: effText ? `${effText} comes back to ${name(m.actor)}` : `It reaches ${name(m.target)}` };
    } else { // aftermath: pull out, show how far it could reach and the wall that held
      const u = sm(p);
      drawn = pts; hot = 1 - 0.35 * u; z = mix(1.175, 1, u); w = 1 - u;
      titleO = 1 - sm(p / 0.55);
      rp = 0.54 + 0.46 * Math.min(1, p * 1.4);
      blast = { r: PART_R + 34, o: sm(p / 0.35) };
      held = L.wall ? sm(p / 0.3) : 0;
      iso = 0.92 * k * (1 - 0.5 * sm(p / 0.5)); // the colour comes back as the camera pulls out
      cap = m.aftermath ? { label: "So what", text: m.aftermath } : null;
    }
    if (o.fix) { // "what if it was fixed?" has its own card; the moment only shows the approach
      hot = 0; flash = 0; effect = null; titleO = 0; rp = -1; blast = null; held = 0;
    }
  } else { // found: impact then reveal, short, no slow-mo
    iso = 0.4 * k;
    drawn = [];
    if (ph === "impact") { hot = sm(p); z = 1 + 0.05 * sm(p); w = sm(p); }
    else { hot = 1 - 0.4 * sm(p); z = 1.05 - 0.02 * sm(p); w = 1 - sm(p) * 0.4; titleO = sm(p / 0.25) * (1 - sm((p - 0.7) / 0.3)); }
    cap = m.aftermath ? { label: "Found", text: m.aftermath } : null;
  }

  // the step arcs bloom out as rings from the step ring, one per real request so far (at most 6)
  const rings: MomentDraw["rings"] = [];
  if (rp >= 0 && !o.calm) {
    const n = Math.min(6, Math.max(1, o.reqs));
    for (let i = 0; i < n; i++) { const u = clamp((rp - i * 0.07) / 0.55); if (u > 0 && u < 1) rings.push({ r: o.stepR + 8 + sm(u) * (WALL_R - o.stepR + 40 + i * 16), o: (1 - u) * 0.8, i }); }
  }

  // camera: toward the middle of the target's side of the focus; calm keeps it gentle
  const mid = mixP([L.focus.x, L.focus.y], target, 0.5);
  const zz = 1 + (z - 1) * calmK;
  const cam: Cam = { z: zz, cx: mix(L.W / 2, mid[0], w), cy: mix(H / 2, mid[1], w), tilt: o.calm ? 0 : climax ? 6 * sm(Math.min(k * 1.2, 1)) * (ph === "aftermath" ? 1 - sm(p) : 1) : 0 };
  void names;
  return { type: m.type, phase: ph, k, p, tone, iso, tokens, parts, core, line: pts, drawn, cause, effect, hot, target, actorTok, flash, titleO, title: m.title, cap, blast, held, rings, cam };
}

/** the real request pulses (kit: pulsesAt): a small dot along the link, with p 0..1 */
export function pulses(S: any, L: Layout, t: number) {
  return (pulsesAt(S, t) as any[]).map((e) => {
    const a = L.pos(e.from), b = L.pos(e.place && L.parts[e.place] ? e.place : e.to);
    const pos = mixP(a, b, sm(e.p));
    return { id: e.beat.id, a, b, x: pos[0], y: pos[1], p: e.p, color: S.actors[e.beat.actor]?.color || "#64748b" };
  }).filter((q) => Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]) > 4);
}

export { RING_R };
