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
  rings: { r: number; o: number; i: number; w: number }[]; // three rings at the impact: red ones bloom out, green ones close in
  cam: Cam;
}

export interface Opts { calm: boolean; fix: boolean; pt: number; freezeP: number | null; stepR: number; reqs: number }

/** keep the whole wall (and its fence) in frame: the camera centre may move only as far as the wall circle still fits the view at zoom z */
export function keepRing(L: Layout, H: number, cam: Cam): Cam {
  const R = (L.wall ? WALL_R + 34 : RING_R + 40), hw = L.W / (2 * cam.z), hh = H / (2 * cam.z);
  const lim = (c: number, mid: number, half: number) => (half >= R ? Math.max(mid + R - half, Math.min(mid - R + half, c)) : mid);
  return { ...cam, cx: lim(cam.cx, L.focus.x, hw), cy: lim(cam.cy, L.focus.y, hh) };
}

/** the camera at rest: a slow drift, and when nothing real happened for 3 s a slow move to the next actor to speak (the ring stays in frame) */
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
    cam = keepRing(L, H, { z: cam.z + 0.06 * w, cx: mix(cam.cx, to[0], 0.6 * w), cy: mix(cam.cy, to[1], 0.6 * w), tilt: 0 });
  }
  return cam;
}

/** The release swap of a rescue: the part that went wrong earlier (a bad climax, a "found" fault or a failed look at it) goes out, the part of the next
 *  ok moment (a climax or a "found") comes in. s is 0..1 on the ring; it stays 1 once the rescue has passed, so the ring keeps showing the part that is live now. Pure in t. */
export function swapAt(S: any, L: Layout, t: number, calm: boolean) {
  let out: string | null = null;
  for (const e of S.beats as any[]) {
    const m = e.moment, tg = m && L.parts[m.target] ? m.target : null;
    if (m && e.result === "ok" && tg && out && tg !== out) {
      if (t < e.t - 1e-6) return null;
      return { out, into: tg, s: calm ? 1 : sm((t - e.t) / 0.45) };
    }
    const id = m && tg && (m.type === "climax" ? e.result === "fail" : e.result !== "ok") ? tg : !m && e.result === "fail" ? e.place : null;
    if (id && L.parts[id]) out = id;
  }
  return null;
}

export interface Swap { out: string; into: string; s: number }
/** where a part stands: on its own slot, or part-way through the release swap (the part going out rides the outer lane, the one coming in the inner) */
export function partPos(L: Layout, sw: Swap | null, id: string) {
  const p = L.parts[id];
  if (!sw || sw.s <= 0 || (id !== sw.out && id !== sw.into)) return { x: p.x, y: p.y, lx: p.lx, ly: p.ly, anchor: p.anchor, k: 0 };
  const o = L.parts[id === sw.out ? sw.into : sw.out], f = L.focus, a0 = Math.atan2(p.y - f.y, p.x - f.x), a1 = Math.atan2(o.y - f.y, o.x - f.x);
  let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
  if (Math.abs(Math.abs(d) - Math.PI) < 0.01) d = Math.PI; // opposite slots: both go round the same way
  const e = sm(sw.s), a = a0 + d * e, r = PART_R + (id === sw.out ? 1 : -1) * 22 * Math.sin(Math.PI * e), x = f.x + r * Math.cos(a), y = f.y + r * Math.sin(a);
  return { x, y, lx: x + mix(p.lx - p.x, o.lx - o.x, e), ly: y + mix(p.ly - p.y, o.ly - o.y, e), anchor: e < 0.5 ? p.anchor : o.anchor, k: e };
}

/** the layout as it stands at t: during and after a release swap the two parts have traded slots, so every request, pulse and lane
 *  that ends on one of them follows the part, never the empty old slot */
export function swapLayout(S: any, L: Layout, t: number, calm: boolean, fix: boolean): Layout {
  const sw = fix ? null : swapAt(S, L, t, calm);
  if (!sw || sw.s <= 0) return L;
  return { ...L, pos: (id: string): P => { if (id === sw.out || id === sw.into) { const q = partPos(L, sw, id); return [q.x, q.y]; } return L.pos(id); } };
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
  const sw = o.fix ? null : swapAt(S, L, t, o.calm);
  const at = (id: string): P => { if (L.parts[id]) { const q = partPos(L, sw, id); return [q.x, q.y]; } return L.pos(id); };
  push(at(m.actor));
  for (const id of m.path as string[]) push(at(id));
  push(at(m.target));
  const pl = poly(pts), rev = poly([...pts].reverse());
  const target = pts[pts.length - 1];
  const tone: MomentDraw["tone"] = m.beat.result === "ok" ? "ok" : climax ? "bad" : "found";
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
    if (ph === "impact") { hot = sm(p); z = 1 + 0.05 * sm(p); w = sm(p); rp = tone === "ok" ? 0.04 * p : -1; }
    else { rp = tone === "ok" ? 0.04 + 0.56 * p : -1; hot = 1 - 0.4 * sm(p); z = 1.05 - 0.02 * sm(p); w = 1 - sm(p) * 0.4; titleO = sm(p / 0.25) * (1 - sm((p - 0.7) / 0.3)); }
    if (o.fix) rp = -1;
    cap = m.aftermath ? { label: "Found", text: m.aftermath } : null;
  }

  // three rings, each fainter and wider than the one before, timed to the impact: a bug blooms out from the core to the wall,
  // a rescue closes in from the wall and heals the core
  const rings: MomentDraw["rings"] = [];
  if (rp >= 0 && !o.calm) {
    for (let i = 0; i < 3; i++) {
      const u = clamp((rp - i * 0.1) / 0.5);
      if (u <= 0 || u >= 1) continue;
      const a = o.stepR + 8, b = WALL_R + 24 + i * 26, e = sm(u);
      rings.push({ r: tone === "ok" ? b - e * (b - a) : a + e * (b - a), o: (1 - u) * (0.85 - i * 0.22), i, w: 4 + i * 2 });
    }
  }

  // camera: toward the middle of the target's side of the focus; calm keeps it gentle
  const mid = mixP([L.focus.x, L.focus.y], target, 0.5);
  const zz = 1 + (z - 1) * calmK;
  const cam: Cam = { z: zz, cx: mix(L.W / 2, mid[0], w), cy: mix(H / 2, mid[1], w) - 22 * w, tilt: o.calm ? 0 : climax ? 6 * sm(Math.min(k * 1.2, 1)) * (ph === "aftermath" ? 1 - sm(p) : 1) : 0 };
  void names;
  return { type: m.type, phase: ph, k, p, tone, iso, tokens, parts, core, line: pts, drawn, cause, effect, hot, target, actorTok, flash, titleO, title: m.title, cap, blast, held, rings, cam };
}

/** the real request pulses (kit: pulsesAt): a small dot along the link, with p 0..1 */
export function pulses(S: any, L0: Layout, t: number, fix = false) {
  const L = swapLayout(S, L0, t, false, fix);
  return (pulsesAt(S, t) as any[]).map((e) => {
    const a = L.pos(e.from), b = L.pos(e.place && L.parts[e.place] ? e.place : e.to);
    const pos = mixP(a, b, sm(e.p));
    return { id: e.beat.id, a, b, x: pos[0], y: pos[1], p: e.p, color: S.actors[e.beat.actor]?.color || "#64748b" };
  }).filter((q) => Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]) > 4);
}

export { RING_R };
