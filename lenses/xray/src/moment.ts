// The moment kit, drawn by the X-ray. Everything here is a function of the story time t (and the player's freeze progress),
// so a seek and a play look the same. The numbers come from momentAt (blocks/story/moment.mjs); this file only turns them into
// what the blueprint shows: colour isolation, the camera dive, the token, the flash, the title and the plain-words lines.
//
// Climax, five beats:  anticipation (grey, push-in, the cause token travels the path)  ->  impact (freeze, ONE flash, target red)
// ->  reveal (the effect comes back, the title on the scene)  ->  aftermath (pull-out, blast radius and the wall that held).
// Found moment: impact and reveal only, a short zoom, no slow-mo.
import { momentAt, MOMENT } from "./contract";
import type { World } from "./model";
import { clamp01, failingAt, rescueTitleAt } from "./model";

const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const words = (s: string, n: number) => { const w = s.trim().split(/\s+/); return w.length > n ? w.slice(0, n).join(" ") + "…" : w.join(" "); };

export interface MFrame {
  m: ReturnType<typeof momentAt>;
  climax: boolean;
  iso: number; // colour isolation, 0..1: everything except the focus drains to grey
  d: number; // dive, 0..1: 0 the whole map, 1 inside the target (one continuous zoom)
  zoom: number; // extra camera punch-in on the target (1 = none)
  mapC: number; inC: number; // the cause token along the map route and along the parts inside (-1 = not there)
  mapE: number; inE: number; // the effect coming back
  flash: number; // the one flash, 0..1
  shock: number; // ring spreading from the target at the impact, 0..1 (-1 = none)
  impacted: boolean; // t is past the impact
  struck: boolean; // past the impact and not stopped by the fix: the target stays red
  blocked: boolean; // "Try the fix" is on and the gate stops the cause: no effect comes back
  open: number; // the target pulls apart into its layers (exploded view), 0..1
  orbit: number; // the slow turn of the exploded view, 0..1
  hit: number; // the box itself flashes, 0..1 (local to the scene; the stage flash is `flash`)
  afterP: number; // blast radius grows, then stays (0..1)
  titleOn: number; // 0..1
  title: string;
  line: string; // plain words for the caption: the cause, then the effect, then the aftermath
  stage: string; // at most 8 words on the stage
  nodes: Set<string>; parts: Set<string>; // the focus: these keep their colour
  tNode: string | null; // the map node the camera aims at
  tPart: string | null;
  seq: string[]; inParts: string[]; // route on the map (node ids), path parts inside (part ids)
  inside: boolean; // the dive goes into the focus node
  win: boolean; // t is inside the climax window (the beats 1 to 5)
  hot: boolean; // the moment has struck (from the impact on): only then may anything show red (the kit's `hot` flag)
  rescue: boolean; // a rescue moment: green token on the path, green rings, no flash
  failing: number; // items (servers or requests) still failing at t: from the impact to the rescue, then counted down to 0
  shock2: number; // the second ring of a rescue, 0..1 (-1 = none)
}

export const NO_MOMENT = (): MFrame => ({
  m: null, climax: false, iso: 0, d: 0, zoom: 1, mapC: -1, inC: -1, mapE: -1, inE: -1, flash: 0, shock: -1, impacted: false, struck: false, blocked: false, open: 0, orbit: 0, hit: 0, afterP: 0,
  titleOn: 0, title: "", line: "", stage: "", nodes: new Set(), parts: new Set(), tNode: null, tPart: null, seq: [], inParts: [], inside: false, win: false, hot: false, rescue: false, failing: 0, shock2: -1,
});

/** [from, to] story seconds of the whole climax (anticipation to the end of the aftermath), or null. */
export function climaxWindow(world: World): [number, number] | null {
  if (!world.climax) return null;
  const c = world.climax.t;
  return [c - MOMENT.before * MOMENT.slow, c + MOMENT.after * MOMENT.slow + MOMENT.aftermath];
}

export function momentFrame(world: World, t: number, o: { calm: boolean; still: boolean; freezeP: number | null; fix: boolean }): MFrame {
  const f = NO_MOMENT();
  const story = world.story, w = climaxWindow(world);
  const climaxT = world.climax ? world.climax.t : Infinity;
  f.impacted = t >= climaxT && !!world.climax;
  // "Try the fix": the gate stops the cause. Nothing is struck, no effect comes back, the picture turns green.
  const blocked = o.fix && !!world.gate && !!world.climax;
  f.blocked = blocked; f.struck = f.impacted && !blocked;
  const m = momentAt(story, t);
  f.failing = failingAt(world, t);
  // After the aftermath the blast radius stays on the map: the story keeps what it learned.
  f.afterP = !w || !world.climax ? 0 : t > w[1] ? 1 : m && m.type === "climax" && m.phase === "aftermath" ? smooth((m.p - 0.3) / 0.65) : t > climaxT ? 0 : 0;
  if (o.fix) f.afterP = 0;
  if (!m) {
    // After the rescue the moment is over, but its title stays a few seconds: the last server is green and the viewer reads the good news.
    const e = world.items ? rescueTitleAt(world, t) : 0;
    if (e > 0 && !o.fix) { f.title = world.items!.title; f.titleOn = e; }
    return f;
  }
  f.m = m; f.climax = m.type === "climax"; f.win = f.climax;
  f.hot = m.hot;
  const places = world.places, actorName = story.actors?.[m.actor]?.name || m.actor, targetName = places[m.target]?.name || m.target;

  // Focus: the places of the moment, their map nodes and the parts inside.
  for (const id of m.focus) { const n = world.nodeOf(id); if (n) f.nodes.add(n); if (places[id]?.kind === "part" && world.parts.includes(id)) f.parts.add(id); }
  f.tNode = world.nodeOf(m.target);
  f.tPart = places[m.target]?.kind === "part" && world.parts.includes(m.target) ? m.target : null;
  for (const id of m.path) { const n = world.nodeOf(id); if (n && f.seq[f.seq.length - 1] !== n) f.seq.push(n); }
  const an = world.actorNode(m.actor); if (an && f.seq[0] !== an) f.seq.unshift(an);
  f.inParts = m.path.filter((id) => places[id]?.kind === "part" && world.parts.includes(id));
  // The dive goes inside when the path runs through parts of the focus box (the target is that box or one of its parts).
  f.inside = f.inParts.length > 0 && !!world.focus && f.tNode === world.focus;
  if (f.inside && !f.tPart) f.tPart = f.inParts[f.inParts.length - 1];
  f.title = m.title;
  const hasMap = f.seq.length >= 2, hasIn = f.inside;
  const motion = !o.calm; // calm: no shake, no glitch, no drift; the zoom is a cut

  if (m.type === "rescue") {
    // Rescue: the good news. The green token runs the path in the impact, then two green rings spread from the target in the reveal.
    // It never flashes and never shakes: the rings are outlines, and at 2x and up or in calm mode the state is shown without motion.
    f.rescue = true;
    f.iso = 0.3 * m.k;
    f.zoom = 1 + (motion ? 0.06 : 0.03) * m.k;
    // The title waits for the last item to turn healthy (the kit's `titleOn` / `failingNow` when it gives them, else the same count here): good news never shows over a red item.
    // The kit's titleOn is the rule (false while a red item is left); a story without `items` gives null, then the lens's own count (none) lets it show.
    // With items the title then holds a few seconds past the moment (below); without items it keeps its own envelope.
    f.titleOn = m.titleOn === null ? (m.phase === "reveal" ? smooth(m.p / 0.15) * (1 - smooth((m.p - 0.65) / 0.35)) : 0) : m.phase === "reveal" && m.titleOn ? rescueTitleAt(world, t) : 0;
    f.line = m.phase === "impact" ? `Cause: ${(m as any).cause}` : m.aftermath || "";
    f.stage = m.phase === "impact" ? "" : words(m.title, 3);
    f.flash = 0;
    if (!o.calm) f.mapC = m.phase === "impact" ? m.p : -1;
    if (!o.calm && !o.still && m.phase === "reveal") { f.shock = m.p; f.shock2 = m.p > 0.25 ? (m.p - 0.25) / 0.75 : -1; }
    f.hit = m.phase === "reveal" ? 0.6 * (1 - m.p) : 0;
    return f;
  }
  if (!f.climax) {
    // Found: impact (0.15 s) then reveal (1 s) in story time. A short zoom on the target, a light grey, the title on the scene.
    f.iso = 0.55 * m.k;
    f.zoom = 1 + (motion ? 0.16 : 0.07) * m.k;
    f.titleOn = m.k;
    f.line = m.aftermath || "";
    f.stage = words(m.title, 3);
    f.flash = 0;
    return f;
  }

  const p = m.p;
  // Colour isolation: drains in over the first part of the anticipation, holds, comes back in the aftermath.
  f.iso = m.phase === "anticipation" ? smooth(p / 0.3) : m.phase === "aftermath" ? 1 - smooth(p / 0.4) : 1;
  // The dive: one continuous zoom into the target (anticipation), a hold at the impact, a pull-out (reveal and aftermath).
  // Anticipation: the token reaches the box on the map (0 to .3), the camera dives in (.18 to .55), the box pulls apart into its layers
  // (.35 to .65), the token drops through them and runs on its parts (.5 to 1). Calm: the same steps as cuts.
  // The layers stay open, with the red path through them, for the whole reveal (the title sits over them); they fold back up slowly in the
  // aftermath, the reverse of the dive, and the wide map with the wall comes in as they leave.
  // The box is already pulling apart when the exploded view comes in (it starts before the dive does and is half open at the cross-fade), so
  // the first frame of the dive is a labelled stack, never a lone slab. In the aftermath it folds only part of the way: the stack is still a
  // labelled stack when the map comes back through it.
  let d = m.phase === "anticipation" ? smooth((p - 0.14) / 0.42) : m.phase === "impact" || m.phase === "reveal" ? 1 : m.phase === "aftermath" ? 1 - smooth((p - 0.06) / 0.52) : 0;
  let open = m.phase === "anticipation" ? smooth((p - 0.08) / 0.34) : m.phase === "impact" || m.phase === "reveal" ? 1 : m.phase === "aftermath" ? 1 - 0.55 * smooth(p / 0.5) : 0;
  if (o.calm) { d = d >= 0.5 ? 1 : 0; open = open >= 0.5 ? 1 : 0; if (m.phase === "aftermath") d = open; } // one cut out, never the empty inside view between two cuts
  f.d = d; f.open = open; f.orbit = motion ? open : 0;
  // The cause goes out in the anticipation; the effect comes back in the reveal.
  const c = m.phase === "anticipation" ? p : m.phase === "impact" ? 1 : -1;
  if (c >= 0) {
    if (hasMap && hasIn) { f.mapC = Math.min(1, c / 0.3); f.inC = c >= 0.5 ? (c - 0.5) / 0.5 : -1; }
    else if (hasMap) f.mapC = c; else if (hasIn) f.inC = c;
  }
  // With the fix the token rests at the gate while the picture is still inside the box.
  if (blocked && m.phase === "reveal" && hasIn) f.inC = 1;
  // The effect comes back the same way: up through the open layers for the whole reveal, then along the map to the actor as the layers fold away.
  if (!blocked && (m.phase === "reveal" || m.phase === "aftermath")) {
    if (hasMap && hasIn) { if (m.phase === "reveal") f.inE = p; else f.mapE = clamp01(p / 0.7); }
    else if (m.phase === "reveal") { if (hasMap) f.mapE = p; else if (hasIn) f.inE = p; }
  }
  // Impact: ONE flash (a red tint, never white), a ring from the target, a small punch-in. The freeze frame is read from the player.
  const fz = o.freezeP;
  if (!o.calm && !o.still) {
    if (!blocked && m.phase === "impact") { f.flash = 0.22 * (1 - 0.5 * (fz ?? 0.4)); f.shock = fz ?? 0.4; f.hit = 1 - 0.5 * (fz ?? 0.4); }
    else if (!blocked && m.phase === "reveal") { f.flash = 0.11 * Math.pow(1 - clamp01(p / 0.2), 2); f.shock = 0.4 + 0.6 * clamp01(p / 0.35); if (p > 0.35) f.shock = -1; f.hit = 0.5 * Math.pow(1 - clamp01(p / 0.35), 2); }
  } else if (!blocked && !o.calm && (m.phase === "impact" || m.phase === "reveal")) f.hit = 0.5; // 2x and up: a steady glow, no flash
  // The camera: a slow push-in through the anticipation, a small punch at the impact, back out in the reveal.
  f.zoom = !motion ? 1 : m.phase === "anticipation" ? 1 + 0.05 * smooth(p / 0.6) : m.phase === "impact" ? 1.09 : m.phase === "reveal" ? 1 + 0.09 * (1 - smooth(p / 0.5)) : 1;
  // The title is on the scene from the reveal; it fades during the aftermath.
  f.titleOn = m.phase === "reveal" ? smooth(p / 0.25) : m.phase === "aftermath" ? 1 - smooth((p - 0.04) / 0.3) : 0; // gone before the map is back through the stack
  // Words: at most 8 on the stage; the caption line holds the plain sentence: the cause while it travels, then the effect, then the aftermath.
  // With the fix on, the title says so and the cause stops at the gate.
  const names = m.path.map((id: string) => places[id]?.name || id);
  const fx = story.lesson?.fix, gateName = world.gate ? places[world.gate]?.name || world.gate : "";
  const stopped = `With the fix${fx?.after ? " (" + fx.after + ")" : ""}: stopped at ${gateName}`;
  if (blocked) f.title = "Fix stops it";
  const cause = (m as any).cause ? String((m as any).cause) : `${[actorName, ...names.filter((n: string, i: number) => i > 0 || n !== actorName)].join(" → ")}`;
  if (m.phase === "anticipation" || m.phase === "impact") {
    f.stage = words(`${actorName} → ${targetName}`, 8);
    f.line = `Cause: ${cause}`;
  } else if (m.phase === "reveal") {
    f.stage = "";
    f.line = blocked ? stopped : m.effect ? `Effect: ${m.effect} comes back to ${actorName}` : `Effect: ${targetName} reacts`;
  } else { f.stage = ""; f.line = blocked ? stopped : m.aftermath || ""; }
  return f;
}
