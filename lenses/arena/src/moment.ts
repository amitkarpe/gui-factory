// The Arena's moment: what to draw at story time t, from the moment kit (blocks/story/moment.mjs) alone.
// Pure: same (story, layout, t, freeze, options) -> same picture, so a seek and a play look the same.
// Five beats: anticipation (grey scene, slow push-in, the cause travels the real path), impact (one flash, the target turns,
// a punch-in), reveal (the effect travels back, the title lies on the scene), aftermath (pull-out, blast radius, the wall that held).
import { WALL_R, PART_R, RING_R, type Layout, type P } from "./layout";
// @ts-ignore: plain JS block
import { momentAt, pulsesAt, PULSE, REQUEST_TYPES, MOMENT, RESCUE } from "../../../blocks/story/index.mjs";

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
  tone: "bad" | "ok" | "found" | "cause"; // "cause": the climax before impact, neutral (nothing is red until the impact)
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
  pathLabel: { x: number; y: number; text: string; o: number } | null; // the rescue names its green path on the path itself
  flow: { o: number; u: number } | null;        // requests flowing along the path after the moment (o: strength, u: how far they have run, story s)
  failingNow: number | null;                    // red items now (kit: failingNow), null for a story without `items`
}

export interface Opts { calm: boolean; fix: boolean; pt: number; freezeP: number | null; stepR: number; reqs: number }

/** keep the whole wall (and its fence) in frame: the camera centre may move only as far as the wall circle still fits the view at zoom z */
export function keepRing(L: Layout, H: number, cam: Cam): Cam {
  const R = (L.wall ? WALL_R + 34 : RING_R + 40), hw = L.W / (2 * cam.z), hh = H / (2 * cam.z);
  const lim = (c: number, mid: number, half: number) => (half >= R ? Math.max(mid + R - half, Math.min(mid - R + half, c)) : mid);
  return { ...cam, cx: lim(cam.cx, L.focus.x, hw), cy: lim(cam.cy, L.focus.y, hh) };
}

/** How far the camera is drawn to the next actor to speak (0..1), continuous in t. It starts 1.5 s after the last real request (the story starts at 0),
 *  rises over 2 s, and when a request beat lands it lets go over 1.2 s from where it stood, so no beat ever cuts the camera. Real events only. */
export function quietAt(S: any, t: number): number {
  let rs = 0, r0 = -1e9, c = 0; // the current quiet stretch starts at rs; its request was at r0 and left c behind
  const val = (x: number) => Math.max(c * (1 - sm((x - r0) / 1.2)), sm((x - rs - 1.5) / 2));
  for (const b of S.beats as any[]) { if (!REQUEST_TYPES.includes(b.type) || b.t > t) continue; c = val(b.t); r0 = b.t; rs = b.t + PULSE; }
  return val(t);
}

/** the camera at rest: a slow drift, and in a quiet stretch a slow glide from the actor who spoke to the next actor to speak (the ring stays in frame).
 *  Continuous in t and pt: the camera never steps, at a beat or anywhere else. */
export function restCam(S: any, L: Layout, t: number, o: { calm: boolean; pt: number }, H: number): Cam {
  const cx0 = L.W / 2, cy0 = H / 2;
  let cam: Cam = { z: 1, cx: cx0, cy: cy0, tilt: 0 };
  if (o.calm) return cam;
  cam = { z: 1 + 0.012 * Math.sin(o.pt * 0.21), cx: cx0 + 9 * Math.sin(o.pt * 0.13), cy: cy0 + 6 * Math.cos(o.pt * 0.11), tilt: 0 };
  const beats = S.beats as any[];
  const nx = beats.find((b) => b.t > t), pv = [...beats].reverse().find((b) => b.t <= t) || null, q = nx ? quietAt(S, t) : 0;
  if (nx && q > 0) {
    const a = pv ? L.pos(pv.actor) : [cx0, cy0], b = L.pos(nx.actor), s = pv ? sm((t - pv.t) / Math.max(0.5, nx.t - pv.t)) : 1;
    const to: P = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
    cam = keepRing(L, H, { z: cam.z + 0.03 * q, cx: mix(cam.cx, to[0], 0.6 * q), cy: mix(cam.cy, to[1], 0.6 * q), tilt: 0 });
  }
  return cam;
}

/** Before a climax: the camera eases from the rest to the start of the anticipation over PRE story s, so the push-in starts from a settled, smaller ring. null outside. */
export const PRE = 1.2;
export function climaxAhead(S: any, t: number): { ta: number; k: number } | null {
  for (const b of S.beats) {
    if (!b.moment || b.moment.type !== "climax") continue;
    const ta = b.t - MOMENT.before * MOMENT.slow;
    if (t < ta && t >= ta - PRE) return { ta, k: sm((t - (ta - PRE)) / PRE) };
  }
  return null;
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

/** A story where the climax is a failing release and a later moment brings the old release back (the rescue): which part broke, which
 *  came back, and when. Found from the beats alone (no ids); null for a story whose climax is contained (the wall holds). */
export interface Rollout { bad: string; good: string; tStart: number; tBad: number; tFix: number }
const rollouts = new WeakMap<object, Rollout | null>();
export function rolloutOf(S: any, L: Layout): Rollout | null {
  if (rollouts.has(S)) return rollouts.get(S)!;
  let out: Rollout | null = null;
  const bb: any = S.beats.find((e: any) => e.moment && e.moment.type === "climax" && e.result === "fail" && L.parts[e.moment.target]);
  const gb: any = bb && S.beats.find((e: any) => e.t > bb.t && e.moment && e.result === "ok" && L.parts[e.moment.target] && e.moment.target !== bb.moment.target);
  if (bb && gb) {
    const first = S.beats.find((e: any) => e.place === bb.moment.target && e.t < bb.t);
    out = { bad: bb.moment.target, good: gb.moment.target, tStart: first ? first.t : Math.max(0, bb.t - 10), tBad: bb.t, tFix: gb.t };
  }
  rollouts.set(S, out);
  return out;
}

/** Counted things (kit: `items` on the climax and the rescue): { total, failing, label }, or null for a story that does not count. */
export interface Items { total: number; failing: number; label: string }
export function itemsOf(S: any): Items | null {
  const b = (S.beats as any[]).find((e) => e.moment && e.moment.items);
  return b ? { total: b.moment.items.total, failing: b.moment.items.failing, label: b.moment.items.label || "items" } : null;
}
/** the red items left when the rescue reveal is at progress p: all failing at 0, one fewer at each step, none from FIXED_BY (kit: ITEMS.fixedBy) */
export const FIXED_BY = 0.7;
const leftAt = (failing: number, p: number) => Math.max(0, Math.ceil(failing * (1 - Math.min(1, p / FIXED_BY)) - 1e-9));
/** red items at story time t (kit: failingNow / itemsAt): 0 before the climax, all failing from the impact, one fewer at a time over the rescue reveal */
export function failingAt(S: any, L: Layout, t: number): number | null {
  const it = itemsOf(S), ro = rolloutOf(S, L);
  if (!it || !ro) return null;
  if (t < ro.tBad - 1e-6) return 0;
  const d = t - ro.tFix - RESCUE.impact;
  return d < 0 ? it.failing : leftAt(it.failing, d / RESCUE.reveal);
}

/** The caption's picture: a row of things at the core (ten servers when the story counts them, else ten user requests in a stream), the failing ones red
 *  from the impact until the old release is back, then one by one green. With `items` the count and the word come from the story. Pure in t. */
export const REQ_N = 10, REQ_BAD = [0, 3, 5, 8];
export interface Req { x: number; y: number; s: "ok" | "bad"; o: number }
export interface Row { dots: Req[]; lane: { x1: number; y1: number; x2: number; y2: number }; o: number; servers: boolean; label: string; failing: number; total: number }
export function requestsAt(S: any, L: Layout, t: number, fix: boolean, calm: boolean): Row | null {
  const ro = fix ? null : rolloutOf(S, L);
  if (!ro || t < ro.tStart - 1e-6) return null;
  const it = itemsOf(S), n = it ? it.total : REQ_N, nb = it ? it.failing : REQ_BAD.length;
  const x1 = L.focus.x - WALL_R - 34, x2 = L.focus.x - L.focus.r - 16, y = L.focus.y;
  // the red ones: spread along the row; a server stays where it is, a request flows
  const badIdx = it ? Array.from({ length: nb }, (_, k) => Math.min(n - 1, Math.round((k + 0.5) * n / nb - 0.5))) : REQ_BAD;
  const left = it ? failingAt(S, L, t)! : null, d = t - ro.tFix - RESCUE.impact;
  let red = 0;
  const dots: Req[] = Array.from({ length: n }, (_, i) => {
    const k = badIdx.indexOf(i), u = it || calm ? (i + 0.5) / n : (i / n + t * 0.1) % 1;
    // red from the impact; each red one turns green one by one once the green token has arrived, never before
    const bad = k >= 0 && t >= ro.tBad - 1e-6 && (it ? k >= nb - left! : d < k * 0.1);
    if (bad) red++;
    return { x: x1 + (x2 - x1) * u, y, s: bad ? "bad" : "ok", o: it ? 1 : Math.min(1, u * 8, (1 - u) * 8) };
  });
  return { dots, lane: { x1, y1: y, x2, y2: y }, o: sm((t - ro.tStart) / 0.8), servers: !!it, label: it ? it.label : "requests", failing: red, total: n };
}
/** 0..1: how far the wall has turned amber (the break is live and not contained); it goes back to teal only once the old release is back */
export function warnAt(S: any, L: Layout, t: number, fz: number | null, fix: boolean): number {
  const ro = fix ? null : rolloutOf(S, L);
  if (!ro || t < ro.tBad - 1e-6) return 0;
  const on = sm((t - ro.tBad + (fz == null ? 0.1 : 0.1 * fz)) / 0.3);
  return t < ro.tFix ? on : on * (1 - sm((t - ro.tFix - RESCUE.impact) / 0.6));
}

/** The wall circle (R px at scale 1) must stay whole in the stage, below a top band (the thin bar, then the title): the camera
 *  zooms out and slides just far enough. Screen maths of the camera transform: X = cw/2 + z * ms * (focus.x - cx). */
export function fitCam(L: Layout, cam: Cam, scr: { cw: number; ch: number; ms: number }, top: number, bot = 8, side = 8): Cam {
  const R = L.wall ? 262 : RING_R + 40, { cw, ch, ms } = scr; // 262 = the fence (254) and its stroke
  const z = Math.max(0.5, Math.min(cam.z, (ch - top - bot) / (2 * R * ms), (cw - 2 * side) / (2 * R * ms)));
  const Rs = R * z * ms, lim = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
  const X = lim(cw / 2 + z * ms * (L.focus.x - cam.cx), side + Rs, cw - side - Rs), Y = lim(ch / 2 + z * ms * (L.focus.y - cam.cy), top + Rs, ch - bot - Rs);
  return { ...cam, z, cx: L.focus.x - (X - cw / 2) / (z * ms), cy: L.focus.y - (Y - ch / 2) / (z * ms) };
}

/** after the climax's own window the wide shot of the result is held (story s, rate 1), then everything fades to the next step.
 *  A rescue holds its last picture the same way, so the title that waits for the last fix can be read. */
export const TAIL = Object.freeze({ hold: 1.5, fade: 1.2 });
export const RESCUE_TAIL = Object.freeze({ hold: 1.2, fade: 0.8 });
/** the moment (or its held tail) may last past its own window: the title and the camera use it to know when to let go */
function tailAt(S: any, t: number) {
  const cb = (S.beats as any[]).find((b) => b.moment && b.moment.type === "climax");
  if (cb) {
    const end = cb.t + MOMENT.after * MOMENT.slow + MOMENT.aftermath;
    if (t > end && t <= end + TAIL.hold + TAIL.fade) return { end, k: t <= end + TAIL.hold ? 1 : 1 - sm((t - end - TAIL.hold) / TAIL.fade), rescue: false };
  }
  for (const b of S.beats as any[]) {
    if (!b.moment || b.moment.type !== "rescue") continue;
    const end = b.t + RESCUE.impact + RESCUE.reveal - 1e-3, h = RESCUE_TAIL;
    if (t > end && t <= end + h.hold + h.fade) return { end, k: t <= end + h.hold ? 1 : 1 - sm((t - end - h.hold) / h.fade), rescue: true };
  }
  return null;
}

/** the moment at story time t, or null */
export function momentDraw(S: any, L: Layout, t: number, o: Opts, H: number): MomentDraw | null {
  let m: any = momentAt(S, t), tk = 1, tl: ReturnType<typeof tailAt> = null;
  if (!m) { tl = tailAt(S, t); if (tl) { m = momentAt(S, tl.end); tk = tl.k; } }
  if (!m) return null;
  const climax = m.type === "climax";
  // nothing is red before the impact: the kit's `hot` flag when it has one, else the phase
  const heat: boolean = m.hot;
  const pair = !!rolloutOf(S, L); // the climax is a failing release that a later moment rolls back: the wall does not hold it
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
  const tone: MomentDraw["tone"] = m.beat.result === "ok" || m.type === "rescue" ? "ok" : climax ? (heat ? "bad" : "cause") : "found";
  const ph = m.phase as string, p = m.p as number, k = (ph === "aftermath" ? 1 : (m.k as number)) * tk; // the aftermath holds its strength; the tail lets it go
  const fz = o.freezeP;
  const calmK = o.calm ? 0.45 : 1; // gentle camera in Calm mode

  let drawn: P[] = [], cause: MomentDraw["cause"] = null, effect: MomentDraw["effect"] = null;
  let hot = 0, flash = 0, titleO = 0, cap: MomentDraw["cap"] = null, blast: MomentDraw["blast"] = null, held = 0, iso = 0;
  let rp = -1; // ring progress
  let z = 1, w = 0, tilt = 0;
  let flow: MomentDraw["flow"] = null, pathLabel: MomentDraw["pathLabel"] = null, pathK = 1, fixed = ph !== "impact";
  const kitFailing = typeof m.failingNow === "number" ? (m.failingNow as number) : null; // kit: failingNow (null without `items`)
  const failingNow = kitFailing != null ? kitFailing : failingAt(S, L, t);
  const effText: string = m.effect || "";
  const names = pts.length ? [name(m.actor), ...(m.path as string[]).slice(1).map(name)] : [];
  const causeText = `${name(m.actor)} → ${[...new Set((m.path as string[]).slice(1).map(name))].join(" → ") || name(m.target)}`;

  if (climax) {
    iso = 0.92 * k;
    if (ph === "anticipation") {
      const u = sm(p);
      drawn = upTo(pl, u); const c = along(pl, u);
      cause = { x: c[0], y: c[1], trail: [0.04, 0.08, 0.13, 0.19, 0.26].map((d) => along(pl, Math.max(0, u - d))) };
      z = 1 + 0.15 * sm(p); w = sm(p); // the push-in: the ring grows 15% over the two seconds
      cap = { label: "Cause", text: causeText };
    } else if (ph === "impact") {
      drawn = pts; hot = 1; z = 1.15; w = 1;
      flash = fz == null ? 0 : Math.pow(1 - fz, 1.4);
      rp = fz == null ? 0 : 0.04 * fz;
      cap = { label: "Cause", text: causeText };
    } else if (ph === "reveal") {
      drawn = pts; hot = 1; z = 1.15 - 0.115 * sm(p / 0.35); w = 1; // pulls back about 10% as the title arrives
      const u = sm(p), c = along(rev, u);
      if (effText) effect = { x: c[0], y: c[1], text: effText };
      titleO = sm(p / 0.5);
      rp = 0.04 + 0.5 * p;
      cap = { label: "Effect", text: effText ? `${effText} comes back to ${name(m.actor)}` : `It reaches ${name(m.target)}` };
    } else { // aftermath: pull out, show how far it could reach and the wall that held
      const wide = sm(p / 0.55); // the wide shot is reached by about half the aftermath, then held through the tail until it fades
      drawn = pts; hot = (1 - 0.35 * wide) * k; z = mix(1.035, 1, wide); w = 1 - wide;
      titleO = 1 - sm(p / 0.55);
      rp = 0.54 + 0.46 * Math.min(1, p * 1.4);
      blast = { r: PART_R + 58, o: sm(p / 0.35) * k };
      held = L.wall && !pair ? sm(p / 0.3) * k : 0; // a contained climax: the wall that held glows. A failing release is not held: the wall stays amber
      iso = 0.92 * k * (1 - 0.5 * sm(p / 0.5)); // the colour comes back as the camera pulls out
      cap = m.aftermath ? { label: "So what", text: m.aftermath } : null;
      // held means calm, not frozen: a slow drift (about 2% a second) and one idle motion, real requests running along the path; both fade with the tail
      const e = (tl ? MOMENT.aftermath : p * MOMENT.aftermath) + (tl ? t - tl.end : 0);
      if (!o.calm && !o.fix) { z += 0.02 * e * tk; flow = { o: sm(p / 0.4) * tk, u: e }; }
    }
    if (o.fix) { // "what if it was fixed?" has its own card; the moment only shows the approach
      hot = 0; flash = 0; effect = null; titleO = 0; rp = -1; blast = null; held = 0;
    }
  } else { // found: impact then reveal, short, no slow-mo
    iso = 0.4 * k;
    drawn = [];
    if (tone === "ok") { // the rescue: a green token runs the same path to the part that comes back (no flash); the rings close in
      const u = sm(ph === "impact" ? p : 1), c = along(pl, u); // the kit: in a rescue the impact is the token's run along the path
      drawn = upTo(pl, u);
      cause = { x: c[0], y: c[1], trail: [0.04, 0.08, 0.13, 0.19, 0.26].map((d) => along(pl, Math.max(0, u - d))) };
    }
    if (ph === "impact") { hot = sm(p); z = 1 + 0.05 * sm(p); w = sm(p); rp = tone === "ok" ? 0.04 * p : -1; }
    else {
      rp = tone === "ok" ? 0.04 + 0.56 * p : -1; hot = 1 - 0.4 * sm(p); z = 1.05 - 0.02 * sm(p); w = 1 - sm(p) * 0.4;
      if (m.type === "rescue") {
        // the title waits for the last fix (kit: titleOn): the last red item is green from FIXED_BY of the reveal (0.25 when the story counts nothing, after the dots have turned)
        const at = failingNow != null ? FIXED_BY : 0.25, on = m.titleOn === false ? 0 : sm((p - at) / 0.2);
        titleO = failingNow != null && failingNow > 0 ? 0 : on * tk;
        pathK = 1 - sm((p - (at - 0.12)) / 0.12); // the path's name gives way to the title and the path's node names
        fixed = failingNow != null ? failingNow === 0 : p >= at;
        if (!o.calm && !o.fix) { const e = p * RESCUE.reveal + (tl ? t - tl.end : 0); flow = { o: sm((p - at) / 0.3) * tk, u: e }; }
      } else titleO = sm(p / 0.25) * (1 - sm((p - 0.7) / 0.3));
    }
    if (tone === "ok" && !o.fix) { // name the green path on the path itself (not only in a pill at the edge)
      const c = along(pl, 0.5), c2 = along(pl, 0.52), dx = c2[0] - c[0], dy = c2[1] - c[1], dl = Math.hypot(dx, dy) || 1;
      pathLabel = { x: c[0] - (dy / dl) * 16, y: c[1] + (dx / dl) * 16, text: m.beat?.title || `Back to ${name(m.target)}`, o: (ph === "impact" ? sm(p * 2) : pathK) * tk };
    }
    if (o.fix) rp = -1;
    // "Fixed" only once the last red item is green; until then the line says what is being done
    cap = tone === "ok" && !fixed ? { label: "Fixing", text: m.cause || m.aftermath || "" } : m.aftermath ? { label: tone === "ok" ? "Fixed" : "Found", text: m.aftermath } : null;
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
  return { type: m.type, phase: ph, k, p, tone, iso, tokens, parts, core, line: pts, drawn, cause, effect, hot, target, actorTok, flash, titleO, title: m.title, cap, blast, held, rings, cam, pathLabel, flow, failingNow };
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
