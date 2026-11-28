<script lang="ts">
  import { H, WALL_R, RING_R, FOCUS_R, type Layout, type P } from "./layout";
  import { strikePath, timings, type Scene } from "./scene";
  import { readable, ICONS, STAGE_COLORS, iconFor } from "./look";
  import { pulses, swapAt, partPos, requestsAt, warnAt, poly, along, type MomentDraw } from "./moment";
  // @ts-ignore: plain JS block
  import { REQUEST_TYPES } from "../../../blocks/story/index.mjs";

  let { S, L, sc, t, pt = 0, fz = null, depth, calm, fix, dark, sel, dimmed = false, mo = null, onselect }: {
    S: any; L: Layout; sc: Scene; t: number; pt?: number; fz?: number | null; depth: number; calm: boolean; fix: boolean; dark: boolean; sel: string | null; dimmed?: boolean; mo?: MomentDraw | null; onselect: (id: string) => void;
  } = $props();
  // a story with a climax gets the moment kit's strike; the old strike stays for stories without one, and for the fix replay
  const hasClimax = $derived(S.beats.some((b: any) => b.moment && b.moment.type === "climax"));
  const oldStrike = $derived(!hasClimax || fix);
  // during the climax every label except the moment's own is hidden: at most 8 words on the stage
  const quiet = $derived(!!mo && mo.type === "climax" && !fix);
  // the release swap on the ring (an ok climax): the part found at fault goes out, the part that comes back goes in
  const swap = $derived(fix ? null : swapAt(S, L, t, calm));
  const fogQ = (seen: boolean) => (quiet && !seen ? "opacity:0.2;" : "");
  // the moment owns the stage: no request dot or lane crosses its labels
  const pul = $derived(calm || quiet ? [] : pulses(S, L, t, fix));
  // a release story: ten requests stream into the core (four red while the break is live), and the wall is amber until the rescue
  const req = $derived(requestsAt(S, L, t, fix, calm));
  const flowPoly = $derived(poly(mo?.line?.length ? mo.line : [[0, 0], [1, 1]]));
  const warn = $derived(calm ? (warnAt(S, L, t, null, fix) > 0.5 ? 1 : 0) : warnAt(S, L, t, fz, fix));
  // colour isolation: everything outside the focus drains to grey (not a wash of red)
  const grey = (inFocus: boolean, f = 1) => (mo && !inFocus && mo.iso > 0 ? `filter:grayscale(${(mo.iso * f).toFixed(3)}) opacity(${(1 - 0.48 * mo.iso * f).toFixed(3)});` : "");
  const toneVar = $derived(mo ? (mo.tone === "ok" ? "var(--ok)" : mo.tone === "found" ? "var(--scope)" : mo.tone === "cause" ? "var(--accent)" : "var(--proof)") : "var(--proof)");
  const words = (x: string, n: number) => { const w = (x || "").split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(" ") + "…" : w.join(" "); };
  // at most 8 words on the stage during the climax: the title takes up to 3, then the whole effect (up to 5), the actor, the target, the core, the rest of the path
  const wc = (x: string) => x.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  // outside the climax the stage is held to the same 8 words (depth 1): the step's tag and the moment's own words first, then the speaker,
  // the core, the parts that have been looked at, then the other actors while there is room; every actor stays a control (aria-label)
  // the row's own words (kit: items): "4 servers failing" while some are red, else just what the dots are; the moment's path names come before the rest
  const rowLong = $derived(req && req.failing > 0 ? `${req.failing} ${req.failing === 1 ? req.label.replace(/s$/, "") : req.label} failing` : "");
  const rowOn = $derived(!!req && req.o > 0.5);
  const tagOn = $derived(!!sc.tag && !quiet && !mo?.pathLabel); // the rescue names its path on the path itself, so the step's pill gives way
  const pathWords = $derived(mo?.pathLabel && mo.pathLabel.o > 0.05 ? wc(mo.pathLabel.text) : 0);
  const calmShow = $derived.by(() => {
    if (quiet || fix || depth !== 1) return null;
    let room = 8 - (tagOn && sc.tag!.o > 0.3 ? wc(sc.tag!.text) : 0) - pathWords - (mo && mo.titleO > 0.01 && mo.title ? Math.min(3, wc(mo.title)) : 0) - (mo?.effect ? Math.min(5, wc(mo.effect.text)) : 0);
    const out = new Set<string>();
    const add = (key: string, text: string) => { const n = wc(text); if (n && n <= room) { room -= n; out.add(key); return true; } return false; };
    if (pathWords && rowOn) add("row", rowLong);
    // inside a moment: the names on its path first (the actor, the part that comes back, the core), so they stay through the rescue
    if (mo) {
      for (const tid of mo.tokens) add("t:" + tid, L.tokens[tid]?.name || "");
      for (const id of mo.parts) add("p:" + id, L.parts[id]?.name || "");
      if (mo.core) add("focus", focusName);
    }
    if (sc.speaking && sc.speaking !== "focus" && L.tokens[sc.speaking]) add("t:" + sc.speaking, L.tokens[sc.speaking].name);
    add("focus", focusName);
    for (const id of L.partOrder) if (sc.seen.has(id) || sc.proven) add("p:" + id, L.parts[id]?.name + (!sc.seen.has(id) && sc.proven ? " " + (S.impact?.untested || "not tested") : ""));
    for (const tid of Object.keys(L.tokens)) add("t:" + tid, L.tokens[tid].name);
    if (rowOn && !out.has("row") && !add("row", rowLong)) add("row1", req!.label);
    return out;
  });
  const show = $derived.by(() => {
    if (!quiet || !mo) return calmShow;
    let room = 8 - (mo.titleO > 0.01 && mo.title ? Math.min(3, wc(mo.title)) : 0);
    const out = new Set<string>();
    const add = (key: string, text: string) => { const n = wc(text); if (n && n <= room) { room -= n; out.add(key); return true; } return false; };
    const parts = [...mo.parts];
    if (mo.effect) add("effect", words(mo.effect.text, 5));
    for (const tid of mo.tokens) add("t:" + tid, L.tokens[tid]?.name || "");
    if (parts.length) add("p:" + parts[0], L.parts[parts[0]]?.name || "");
    if (mo.core) add("focus", focusName);
    for (const id of parts.slice(1)) add("p:" + id, L.parts[id]?.name || "");
    if (rowOn && !add("row", rowLong)) add("row1", req!.label);
    return out;
  });
  // the effect's own label wins over the core's name tag while it passes by (two labels never lie on each other;
  // the margins cover the camera tilt, which widens a label's measured box)
  const effLab = $derived.by(() => {
    if (!mo?.effect) return null;
    const at = mo.actorTok ? L.tokens[mo.actorTok] : null, ex = Math.max(60, Math.min(L.W - 60, mo.effect.x));
    let y = at && Math.abs(ex - at.x) < 100 && mo.effect.y > at.y - 80 ? Math.min(mo.effect.y - 32, at.y - 66) : mo.effect.y - 32;
    // never on the core's own disc (it is a control): a label that would touch it rides just above it
    const R = L.focus.r + 14;
    if (Math.abs(ex - L.focus.x) < R + 80 && Math.abs(y - 5 - L.focus.y) < R + 12) y = L.focus.y - R - 18;
    return { x: ex, y };
  });
  const effNear = $derived(!!effLab && Math.abs(effLab.x - L.focus.x) < 150 && Math.abs(effLab.y - (L.focus.y + L.focus.r + 20)) < 52);
  // a moving marker over the core's tag hides the tag for that moment, so a letter is never half covered
  const tagHit = (q: { x: number; y: number } | null | undefined) => !!q && Math.abs(q.x - L.focus.x) < 62 && Math.abs(q.y - (L.focus.y + L.focus.r + 15)) < 22;
  const tagCovered = $derived(!!mo && (tagHit(mo.effect) || tagHit(mo.cause)));
  const lab = (key: string) => (!show || show.has(key)) && !(key === "focus" && (effNear || tagCovered));
  const ac = (actor: string | null) => readable(actor ? S.actors[actor]?.color || "#64748b" : "#64748b", dark);
  const focusActor = $derived(L.focus.actors[0] || null);
  const focusName = $derived(focusActor ? S.actors[focusActor].name : L.focus.name);
  const focusPort = $derived(S.places[L.focus.id]?.port);
  const hot = $derived(new Set<string>(strikePath(S, L)));
  const gateId = $derived(S.lesson?.fix?.gate && L.parts[S.lesson.fix.gate] ? S.lesson.fix.gate : strikePath(S, L)[0] || null);
  const stageIdx = $derived.by(() => { let i = 0; S.stages.forEach((s: any, n: number) => { if (s.t <= t) i = n; }); return i; });
  const stageProg = $derived.by(() => { const s = S.stages[stageIdx], nx = S.stages[stageIdx + 1]; return Math.max(0, Math.min(1, (t - s.t) / ((nx ? nx.t : S.duration) - s.t || 1))); });
  const nSt = $derived(S.stages.length);
  const arc = (r: number, a0: number, a1: number) => {
    const x0 = L.focus.x + r * Math.cos(a0), y0 = L.focus.y + r * Math.sin(a0), x1 = L.focus.x + r * Math.cos(a1), y1 = L.focus.y + r * Math.sin(a1);
    return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
  };
  const segs = $derived(S.stages.map((s: any, i: number) => {
    const gap = 0.1, span = (2 * Math.PI) / nSt, a0 = -Math.PI / 2 + i * span + gap / 2, a1 = a0 + span - gap;
    return { id: s.id, d: arc(RING_R, a0, a1), dp: arc(RING_R, a0, a0 + (a1 - a0) * (i === stageIdx ? stageProg : i < stageIdx ? 1 : 0) + 0.0001), color: s.color || STAGE_COLORS[i % STAGE_COLORS.length], lit: i <= stageIdx, cur: i === stageIdx };
  }));
  // step arcs: the beats of the current stage, one slot each on an outer ring. A slot fills as its beat plays, the newest one pops.
  const STEP_R = RING_R + 20;
  const TS = $derived(timings(S));
  const steps = $derived.by(() => {
    const s = S.stages[stageIdx], end = S.stages[stageIdx + 1] ? S.stages[stageIdx + 1].t : S.duration;
    const ids: number[] = [], reqs: number[] = [];
    S.beats.forEach((b: any, i: number) => { if (b.t >= s.t && b.t < end) { ids.push(i); if (REQUEST_TYPES.includes(b.type)) reqs.push(i); } });
    if (reqs.length >= 2) ids.splice(0, ids.length, ...reqs); // a slot fills as each real request is sent
    const n = ids.length;
    if (n < 2) return [];
    const gap = n > 24 ? 0.02 : 0.08, span = (2 * Math.PI) / n;
    return ids.map((bi, k) => {
      const b = S.beats[bi], nx = k + 1 < n ? S.beats[ids[k + 1]].t : end;
      const a0 = -Math.PI / 2 + k * span + gap / 2, a1 = a0 + span - gap;
      const done = t >= nx ? 1 : t < b.t ? 0 : (t - b.t) / (nx - b.t || 1), ae = a0 + (a1 - a0) * done;
      const age = (t - b.t) / Math.max(0.05, TS[bi].rate);
      const pop = calm || t < b.t ? 0 : Math.max(0, 1 - age / 0.9);
      return { id: b.id, d: arc(STEP_R, a0, a1), dp: done > 0 ? arc(STEP_R, a0, ae + 0.0001) : "", cur: bi === sc.idx && done < 1, pop,
        hx: L.focus.x + STEP_R * Math.cos(ae), hy: L.focus.y + STEP_R * Math.sin(ae) };
    });
  });
  const lines = (name: string) => {
    if (name.length <= 13) return [name];
    const w = name.split(" "); let a = "", i = 0;
    while (i < w.length && (a + " " + w[i]).trim().length <= 13) a = (a + " " + w[i++]).trim();
    if (!a) { a = w[0]; i = 1; }
    const b = w.slice(i).join(" ");
    return b ? [a, b.length > 14 ? b.slice(0, 13) + "…" : b] : [a];
  };
  // links between places, drawn at depth 2. An end inside the focus stops at the wall; a line between two outer
  // places bends away from the focus, so no link runs across the wall or under a part label.
  const links = $derived((S.links || []).map((l: any, i: number) => {
    const inF = (id: string) => L.pos(id)[0] === L.focus.x && L.pos(id)[1] === L.focus.y || !!L.parts[id];
    let a = L.pos(l.a), b = L.pos(l.b);
    const R = L.wall ? WALL_R : L.focus.r + 30, fx = L.focus.x, fy = L.focus.y;
    const rim = (from: P, to: P): P => { const dx = to[0] - fx, dy = to[1] - fy, d = Math.hypot(dx, dy) || 1; return [fx + (dx / d) * R, fy + (dy / d) * R]; };
    if (inF(l.a) && inF(l.b)) return null;
    if (inF(l.a)) a = rim(a, b);
    if (inF(l.b)) b = rim(b, a);
    // a line that would cross the wall takes the ring road around it instead
    const RR = R + 64, ang = (p: P) => Math.atan2(p[1] - fy, p[0] - fx);
    const segHits = (p: P, q: P) => { const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1; const u = Math.max(0, Math.min(1, ((fx - p[0]) * dx + (fy - p[1]) * dy) / L2)); return Math.hypot(p[0] + u * dx - fx, p[1] + u * dy - fy) < R + 8; };
    if (!inF(l.a) && !inF(l.b) && segHits(a, b)) {
      const a1 = ang(a), b1 = ang(b);
      let d = b1 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const p1: P = [fx + RR * Math.cos(a1), fy + RR * Math.sin(a1)], p2: P = [fx + RR * Math.cos(b1), fy + RR * Math.sin(b1)], m = a1 + d / 2;
      return { i, d: `M${a[0]},${a[1]} L${p1[0]},${p1[1]} A${RR},${RR} 0 0 ${d > 0 ? 1 : 0} ${p2[0]},${p2[1]} L${b[0]},${b[1]}`, lx: fx + RR * Math.cos(m), ly: fy + RR * Math.sin(m), label: l.label, blocked: !!l.blocked };
    }
    // the label rides the line at the first of these spots where its box clears every actor (tile and name)
    const hw = ((l.label || "").length * 7.2) / 2 + 6, toks = Object.values(L.tokens);
    const free = (x: number, y: number) => !toks.some((k) => Math.abs(x - k.x) < hw + 62 && y - 16 < k.y + 78 && y + 4 > k.y - 40);
    const spot = Array.from({ length: 19 }, (_, j) => 0.05 + j * 0.05).sort((x, y) => Math.abs(x - 0.5) - Math.abs(y - 0.5)).find((u) => free(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 16)) ?? 0.5;
    const mx = a[0] + (b[0] - a[0]) * spot, my = a[1] + (b[1] - a[1]) * spot;
    return { i, d: `M${a[0]},${a[1]} L${b[0]},${b[1]}`, lx: mx, ly: my, label: l.label, blocked: !!l.blocked };
  }).filter(Boolean));
  // while the result card is open the map is its backdrop: no buttons, no tab stops
  const btn = (tab: number): Record<string, unknown> => (dimmed ? {} : { role: "button", tabindex: tab });
  const sel2 = (e: KeyboardEvent, id: string) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onselect(id); } };
  const enter = (i: number, n: number) => Math.max(0, Math.min(1, sc.entrance * (n + 1) - i));
  // Ambient life, all driven by pt (presentation seconds that only run while the story plays and calm is off):
  // drifting motes, the core's heartbeat, a scanner on the wall, marching dashes. At pt 0 (calm) they are still.
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const MOTES = Array.from({ length: 46 }, (_, i) => ({ x: rnd(i, 1), y: rnd(i, 2), s: 5 + rnd(i, 3) * 12, r: 1.3 + rnd(i, 4) * 2.4, ph: rnd(i, 5) * 6.28, c: Math.floor(rnd(i, 6) * 3) }));
  const motes = $derived(MOTES.map((m) => ({
    x: m.x * L.W + Math.sin(pt * 0.35 + m.ph) * 14, y: (((m.y * H - m.s * pt) % H) + H) % H, r: m.r, c: m.c,
    o: 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(pt * 1.3 + m.ph)),
  })));
  const beats2 = $derived([0, 0.5].map((k) => { const ph = (pt / 2.8 + k) % 1; return { r: FOCUS_R + 8 + ph * (WALL_R * 0.62), o: (1 - ph) * 0.5 }; }));
  const ringComet = $derived(Array.from({ length: 8 }, (_, j) => { const a = -Math.PI / 2 + pt * 0.9 - j * 0.07; return { d: arc(RING_R, a, a + 0.08), o: 0.95 * (1 - j / 8) }; }));
  const scan = $derived(Array.from({ length: 7 }, (_, j) => { const a = (pt * 55 - j * 7) * (Math.PI / 180); return { d: arc(WALL_R, a, a + 0.12), o: 0.75 * (1 - j / 7) }; }));
  // the busy spinner: a 60° arc on a 34 px circle, drawn at its angle (a rotated path would report a bigger box)
  const spinArc = (deg: number) => {
    const a0 = ((deg - 90) * Math.PI) / 180, a1 = a0 + Math.PI / 3;
    return `M${34 * Math.cos(a0)},${34 * Math.sin(a0)} A34,34 0 0 1 ${34 * Math.cos(a1)},${34 * Math.sin(a1)}`;
  };
  // inside the wall a port sits on the inward side of its ripple, away from the part's label (labels point outward)
  const portAt = (r: { x: number; y: number; r: number }) => {
    const dx = r.x - L.focus.x, dy = r.y - L.focus.y, d = Math.hypot(dx, dy);
    if (d > 1 && d < WALL_R) return { x: r.x - (dx / d) * 40, y: r.y - (dy / d) * 40 + 5, anchor: "middle" as const };
    // elsewhere it sits up and right, always clear of the core's disc or the actor's box under the ripple
    const k = Math.max(r.r, d <= 1 ? L.focus.r + 24 : 50) * 0.7;
    return { x: r.x + k, y: r.y - k, anchor: "start" as const };
  };
  // a name tag: the rect before the text takes the text's measured width (no guessed widths).
  // With `x` (the tag's place on the map) the body slides sideways to stay on the map; the tip stays on its actor.
  function pill(el: SVGTextElement, x?: number) {
    let at = x;
    const fit = () => {
      let r = el.previousElementSibling;
      while (r && r.tagName !== "rect") r = r.previousElementSibling;
      if (!r) return;
      const w = el.getComputedTextLength() + 24;
      const shift = at == null ? 0 : Math.max(8, Math.min(L.W - 8 - w, at - w / 2)) - (at - w / 2);
      r.setAttribute("x", String(-w / 2 + shift)); r.setAttribute("width", String(w)); el.setAttribute("x", String(shift));
    };
    fit();
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    return { update: (nx?: number) => { at = nx; fit(); }, destroy: () => mo.disconnect() };
  }
</script>

<svg viewBox="0 0 {L.W} {H}" class="arena" class:calm class:dimmed aria-label="Arena map: who talks to what, and where" role="group" aria-hidden={dimmed}
  style="--stage-c:{readable(segs[stageIdx]?.color || '#2563eb', dark)};--tone:{toneVar};--wall:color-mix(in srgb, var(--scope) {(warn * 100).toFixed(1)}%, var(--wall0))">
  <defs>
    <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1={-L.W} y1={-H} x2={L.W * 1.4} y2={H * 2}><stop offset="0" stop-color="var(--sky-a)" /><stop offset="1" stop-color="var(--sky-b)" /></linearGradient>
    <radialGradient id="stageLight"><stop offset="0" style="stop-color:var(--stage-c);stop-opacity:var(--light-o)" /><stop offset="1" style="stop-color:var(--stage-c);stop-opacity:0" /></radialGradient>
    <radialGradient id="blobA"><stop offset="0" style="stop-color:var(--blob-a);stop-opacity:var(--blob-o)" /><stop offset="1" style="stop-color:var(--blob-a);stop-opacity:0" /></radialGradient>
    <radialGradient id="blobB"><stop offset="0" style="stop-color:var(--blob-b);stop-opacity:var(--blob-o)" /><stop offset="1" style="stop-color:var(--blob-b);stop-opacity:0" /></radialGradient>
    <radialGradient id="coreGlow"><stop offset="0" style="stop-color:var(--wall);stop-opacity:var(--core-o)" /><stop offset="0.6" style="stop-color:var(--wall);stop-opacity:calc(var(--core-o) * 0.35)" /><stop offset="1" style="stop-color:var(--wall);stop-opacity:0" /></radialGradient>
    <radialGradient id="toneGlow"><stop offset="0" style="stop-color:var(--tone);stop-opacity:0.6" /><stop offset="1" style="stop-color:var(--tone);stop-opacity:0" /></radialGradient>
    <radialGradient id="redGlow"><stop offset="0" style="stop-color:var(--proof);stop-opacity:0.55" /><stop offset="1" style="stop-color:var(--proof);stop-opacity:0" /></radialGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="75%"><stop offset="0.55" style="stop-color:var(--proof);stop-opacity:0" /><stop offset="1" style="stop-color:var(--proof);stop-opacity:0.3" /></radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40,0 H0 V40" fill="none" stroke="var(--grid)" stroke-width="1" /></pattern>
    <pattern id="grid5" width="200" height="200" patternUnits="userSpaceOnUse"><path d="M200,0 H0 V200" fill="none" stroke="var(--grid)" stroke-width="1.6" /></pattern>
    <marker id="arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" /></marker>
  </defs>

  <!-- the backdrop reaches past the map on every side, so the camera can move and tilt without showing an edge -->
  <g class="bg" style={grey(false, 0.85)}>
  <rect x={-L.W} y={-H} width={L.W * 3} height={H * 3} fill="url(#sky)" />
  <circle cx={L.W * 0.1 + Math.sin(pt * 0.17) * 26} cy={H * 0.12 + Math.cos(pt * 0.13) * 18} r="460" fill="url(#blobA)" />
  <circle cx={L.W * 0.92 + Math.cos(pt * 0.15) * 26} cy={H * 0.95 + Math.sin(pt * 0.12) * 18} r="460" fill="url(#blobB)" />
  <rect x={-L.W} y={-H} width={L.W * 3} height={H * 3} fill="url(#grid)" style="opacity:var(--grid-o)" />
  <rect x={-L.W} y={-H} width={L.W * 3} height={H * 3} fill="url(#grid5)" style="opacity:var(--grid-o)" />
  <circle class="core-glow" cx={L.focus.x} cy={L.focus.y} r={WALL_R * 1.9} fill="url(#coreGlow)" style="opacity:{enter(0, 4)}" />
  <!-- coloured light: the colour of the current phase pools around the ring -->
  <circle class="core-glow" cx={L.focus.x} cy={L.focus.y} r={WALL_R * 1.5} fill="url(#stageLight)" style="opacity:{enter(2, 4)}" />
  {#each motes as m, i (i)}
    <circle class="mote c{m.c}" cx={m.x} cy={m.y} r={m.r} style="opacity:{m.o}" />
  {/each}
  </g>
  {#if L.area}
    <g style={grey(false)}>
    <path class="zone" d={L.area.d} />
    {#if depth >= 2 && !quiet}<text class="zone-label" x={L.area.x + 18} y={L.area.y + L.area.h - 10} data-label>{L.area.name}</text>{/if}
    </g>
  {/if}
  {#if L.outside}
    <g style={grey(false)}>
    <rect class="zone out" x={L.outside.x} y={L.outside.y} width={L.outside.w} height={L.outside.h} rx="22" />
    {#if depth >= 2 && !quiet}{#each lines(L.outside.name || "Outside") as ln, li}<text class="zone-label out-label" x={L.outside.x + L.outside.w / 2} y={L.outside.y + 26 + li * 16} text-anchor="middle" data-label>{ln}</text>{/each}{/if}
    </g>
  {/if}

  <!-- connections (depth 2+) -->
  {#if depth >= 2}
    <g style={grey(false)}>
    {#each links as k (k.i)}
      <path class="link" class:blocked={k.blocked} d={k.d} />
    {/each}
    </g>
  {/if}

  <!-- network wall -->
  {#if L.wall}
    <circle class="wall-halo" style={grey(false) + `opacity:${enter(1, 4)}`} cx={L.focus.x} cy={L.focus.y} r={WALL_R} />
    <circle class="wall" class:hit={sc.proven && !fix && !hasClimax} cx={L.focus.x} cy={L.focus.y} r={WALL_R}
      style="opacity:{enter(1, 4)};stroke-dashoffset:{-pt * 14};stroke-width:{2.5 + (mo ? 4 * mo.held : 0)};{mo && mo.held > 0 ? `stroke:color-mix(in srgb, var(--ok) ${(mo.held * 100).toFixed(0)}%, var(--wall));` : ""}{mo && mo.held > 0 ? `filter:drop-shadow(0 0 ${(16 * mo.held).toFixed(1)}px var(--wall));` : grey(false)}" />
    <g class="scan" style="opacity:{enter(1, 4)};{grey(false)}">{#each scan as a, j (j)}<path d={a.d} style="opacity:{a.o}" />{/each}</g>
    {#each beats2 as b, j (j)}<circle class="beat" cx={L.focus.x} cy={L.focus.y} r={b.r} style="opacity:{b.o * enter(0, 4)}" />{/each}
    {#if oldStrike && sc.strike && sc.strike.wave >= 1 && !fix}
      <circle class="wall-flash" cx={L.focus.x} cy={L.focus.y} r={WALL_R} style="opacity:{Math.max(0, 1 - (sc.strike.u - 0.8) / 0.2)}" />
    {/if}
  {/if}

  <!-- scope fence -->
  {#if sc.fence}
    <circle class="fence" class:closing={!sc.fence.closed} class:pending={!sc.fence.locked} cx={L.focus.x} cy={L.focus.y} r={sc.fence.r} style="stroke-width:{2.5 + sc.fence.flash * 3 + sc.fence.snap * 5};stroke-dashoffset:{pt * 12}" />
    {#if sc.fence.closed}
      <g transform="translate({L.focus.x},{L.focus.y - sc.fence.r})">
        <rect class="lock" x="-8" y="-5" width="16" height="12" rx="2" />
        <path class="lock-arc" d="M-5,-5 v-3 a5,5 0 0 1 10,0 v3" transform="translate(0,{sc.fence.locked ? 0 : -4})" />
      </g>
      {#if depth >= 2 && !quiet}<text class="fence-label" x={L.focus.x} y={L.focus.y - sc.fence.r - 16} text-anchor="middle" data-label>{sc.fence.label}</text>{/if}
    {/if}
    {#if sc.fence.snap > 0}
      <circle class="snap" cx={L.focus.x} cy={L.focus.y} r={sc.fence.r + (1 - sc.fence.snap) * 46} style="opacity:{sc.fence.snap * 0.9}" />
    {/if}
  {/if}

  <!-- stage ring: the arcs draw in one by one while the arena opens; a comet circles it while the story plays -->
  <ellipse class="ring-shadow" cx={L.focus.x} cy={L.focus.y + RING_R + 28} rx={RING_R + 44} ry="15" style="opacity:{enter(2, 4)}" />
  <g class="ring" style="opacity:{Math.min(1, enter(2, 4) * 3)};{grey(false, 0.6)}">
    {#each segs as s, i (s.id)}
      {@const dp = calm ? 1 : Math.max(0, Math.min(1, sc.entrance * (nSt + 0.8) - i))}
      <path d={s.d} class="seg-bg" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:{1 - dp};opacity:{dp > 0 ? 1 : 0}" />
      {#if s.lit}<path d={s.dp} class="seg" stroke={s.color} />{/if}
    {/each}
    {#each steps as k (k.id)}
      <path d={k.d} class="step-bg" />
      {#if k.dp}<path d={k.dp} class="step" stroke={segs[stageIdx]?.color} style="stroke-width:{6 + k.pop * 4}" />{/if}
    {/each}
    {#each steps as k (k.id)}
      {#if k.cur && !calm}<circle class="step-head" cx={k.hx} cy={k.hy} r={6 + Math.sin(pt * 6) * 1.2} style="fill:{segs[stageIdx]?.color}" />{/if}
    {/each}
    {#if !calm && pt > 0}
      {#each ringComet as c, j (j)}<path d={c.d} class="ring-comet" style="stroke:{segs[stageIdx]?.color};opacity:{c.o}" />{/each}
    {/if}
  </g>

  <!-- the release swap: two arcs on the ring, one for the part going out, one for the part coming in -->
  {#if swap && swap.s > 0 && swap.s < 1 && !calm}
    {#each [swap.out, swap.into] as id, i (id)}
      {@const q = partPos(L, swap, id)}
      <circle class="swap-dot" class:in={i === 1} cx={q.x} cy={q.y} r="26" style="opacity:{Math.sin(Math.PI * swap.s) * 0.5}" />
    {/each}
  {/if}

  <!-- parts of the focus: fog of war until a beat touches them; after the proof every part shows, untouched ones "not tested" -->
  {#each L.partOrder as id (id)}
    {@const p = { ...L.parts[id], ...partPos(L, swap, id) }}
    {@const seen = sc.seen.has(id)}
    {@const onPath = sc.proven && !fix && hot.has(id)}
    {@const show = true}
    {@const named = seen || depth >= 3 || sc.proven}
    {#if show}
      {@const rv = seen ? (sc.reveal[id] ?? 1) : 1}
      {@const sub = !seen ? (sc.proven ? S.impact?.untested || "not tested" : "") : depth >= 3 && p.hit === "entry" ? "way in" : depth >= 3 && p.hit === "path" ? "on the path" : depth >= 3 ? "touched " + (sc.touches[id] || 0) + "×" : ""}
      <g class="part" class:fog={!seen} class:path={!swap && (onPath || (!!mo && mo.parts.has(id) && mo.hot > 0.5))} class:gone={!!swap && swap.out === id && swap.s > 0.5} class:back={!!swap && swap.into === id && swap.s > 0.5} class:sel={sel === id} transform="translate({p.x},{p.y}) scale({(0.5 + 0.5 * rv) * (swap && swap.out === id ? 1 - 0.22 * swap.s : 1)},{swap && swap.out === id ? 1 - 0.22 * swap.s : 1})" style={grey(!!mo && mo.parts.has(id)) + fogQ(seen)}
        {...btn(named ? 0 : -1)} aria-label={named ? p.name + (sub ? ", " + sub : seen ? "" : ", not looked at yet") : "A part not looked at yet"} onclick={() => onselect(id)} onkeydown={(e) => sel2(e, id)}>
        <circle r="15" />
        {#if swap && swap.into === id && swap.s > 0.5}<path class="ck" d="M-6,0 L-2,5 L7,-5" />{/if}
      </g>
      {#if !seen && !quiet}<text class="q" x={p.x} y={p.y + 5} text-anchor="middle" aria-hidden="true" style={grey(false)}>?</text>
      {:else if depth >= 3}<text class="count" x={p.x} y={p.y + 5} text-anchor="middle" aria-hidden="true">{sc.touches[id] || 0}</text>{/if}
      {@const up = p.anchor === "middle" && p.ly < p.y && !!sub}
      {@const lb = lab("p:" + id)}
      {#if named && lb}<text class="part-label" class:fog={!seen || (!!swap && swap.out === id && swap.s > 0.5)} class:hot={onPath} x={p.lx} y={up ? p.ly - 15 : p.ly} text-anchor={p.anchor} data-label>{p.name}</text>{/if}
      {#if named && sub && lb && !mo}<text class="part-sub" class:tag={onPath} x={p.lx} y={up ? p.ly : p.ly + 15} text-anchor={p.anchor} data-label>{sub}</text>{/if}
    {/if}
  {/each}

  {#if req}
    <g class="requests" aria-hidden="true" style="opacity:{req.o}">
      <line class="req-lane" x1={req.lane.x1} y1={req.lane.y1} x2={req.lane.x2} y2={req.lane.y2} />
      {#each req.dots as d, i (i)}<circle class="req {d.s}" class:server={req.servers} cx={d.x} cy={d.y} r={req.servers ? 8 : 7} style="opacity:{d.o.toFixed(3)}" />{/each}
      {#if lab("row")}{#if rowLong}<text class="req-label" class:bad={req.failing > 0} x={(req.lane.x1 + req.lane.x2) / 2} y={req.lane.y1 + 26} text-anchor="middle" data-label>{rowLong}</text>{:else if lab("row1")}<text class="req-label" x={(req.lane.x1 + req.lane.x2) / 2} y={req.lane.y1 + 26} text-anchor="middle" data-label>{req.label}</text>{/if}
      {:else if lab("row1")}<text class="req-label" x={(req.lane.x1 + req.lane.x2) / 2} y={req.lane.y1 + 26} text-anchor="middle" data-label>{req.label}</text>{/if}
    </g>
  {/if}

  <!-- the proof strike (signature): a red chain from the way in to the core, a wave that stops at the wall, a flag -->
  {#if oldStrike && sc.strike && !fix && sc.strike.glow > 0}
    <circle cx={L.focus.x} cy={L.focus.y} r={FOCUS_R * (2.4 + sc.strike.glow * 1.6)} fill="url(#redGlow)" style="opacity:{sc.strike.glow}" />
  {/if}
  {#if oldStrike && sc.strike && sc.strike.chain.length > 1}
    <polyline class="chain" class:blocked={fix} points={sc.strike.chain.map((p) => p.join(",")).join(" ")} data-wow={fix ? "fix-path" : "signature"} />
  {/if}
  {#if oldStrike && sc.strike && !fix && sc.strike.wave > 0 && sc.strike.wave < 1}
    <circle class="wave" cx={L.focus.x} cy={L.focus.y} r={L.focus.r + sc.strike.wave * (WALL_R - L.focus.r)} style="opacity:{0.9 * (1 - sc.strike.wave * 0.5)};stroke-width:{9 - sc.strike.wave * 6}" />
  {/if}
  {#if oldStrike && sc.strike && !fix && sc.strike.wave > 0.12 && sc.strike.wave < 1}
    {@const w2 = (sc.strike.wave - 0.12) / 0.88}
    <circle class="wave" cx={L.focus.x} cy={L.focus.y} r={L.focus.r + w2 * (WALL_R - L.focus.r)} style="opacity:{0.5 * (1 - w2)};stroke-width:{5 - w2 * 3}" />
  {/if}
  {#if oldStrike && sc.strike && sc.strike.entry && sc.strike.flash > 0}
    <circle class="burst" cx={sc.strike.entry[0]} cy={sc.strike.entry[1]} r={18 + (1 - sc.strike.flash) * 34} style="opacity:{sc.strike.flash}" />
  {/if}
  {#if fix && gateId && L.parts[gateId]}
    <g class="shield" transform="translate({L.parts[gateId].x - 14},{L.parts[gateId].y - 14}) scale(1.17)" data-wow="fix-shield">
      <path d={ICONS.shield} />
      <path d={ICONS.check} transform="translate(6,6) scale(0.5)" class="shield-check" />
    </g>
  {/if}

  <!-- the focus node -->
  <g class="focus" class:proven={(sc.proven && !fix && sc.clean < 1 && !hasClimax) || (!!mo && mo.core && mo.tone === "bad" && mo.hot > 0.5)} class:clean={sc.clean >= 1 || (!!mo && mo.core && mo.tone === "ok" && mo.hot > 0.5)} class:sel={sel === L.focus.id}
    transform="translate({L.focus.x},{L.focus.y}) scale({(0.4 + 0.6 * enter(0, 4)) * (1 + 0.025 * Math.sin(pt * 2.4))})" {...btn(0)} aria-label={focusName}
    onclick={() => onselect(L.focus.id)} onkeydown={(e) => sel2(e, L.focus.id)}>
    <circle r={L.focus.r} class="focus-disc" style="stroke:{focusActor ? ac(focusActor) : 'var(--accent)'}" />
    {#if focusActor && iconFor(S.actors[focusActor])}
      <path d={ICONS[iconFor(S.actors[focusActor])]} transform="translate(-18,-18) scale(1.5)" class="icon" style="stroke:{ac(focusActor)}" />
    {:else}
      <text class="initial" y="8" text-anchor="middle" aria-hidden="true">{focusName.slice(0, 1)}</text>
    {/if}
  </g>
  {#if oldStrike && sc.strike && !fix && sc.clean < 1}
    {@const drop = (1 - Math.min(1, sc.strike.u / 0.35)) * -40}
    <g class="flag" transform="translate({L.focus.x + 10},{L.focus.y - L.focus.r + 6 + drop})" style="opacity:{Math.min(1, sc.strike.u / 0.2)}">
      <line x1="0" y1="0" x2="0" y2="-46" />
      <path d="M0,-46 L30,-37 L0,-28 z" />
    </g>
  {/if}
  <!-- the focus name is a tag pinned on the stage ring, so the ring never runs through the letters -->
  {#if lab("focus")}
  <g transform="translate({L.focus.x},{L.focus.y + L.focus.r + 15})" style="opacity:{enter(0, 4)}">
    <rect class="focus-tag" y="-11" height="22" rx="11" />
    <text class="focus-label" y="5" text-anchor="middle" data-label use:pill>{focusName}</text>
  </g>
  {/if}
  {#if L.wall && depth >= 2 && !quiet}
    <!-- the wall's name is a tag pinned on the bottom of the wall, above the wall and fence lines (straight text, never on an arc) -->
    <g transform="translate({L.focus.x},{L.focus.y + WALL_R + 4})">
      <rect class="wall-tag" y="-11" height="22" rx="11" />
      <text class="wall-label" y="4" text-anchor="middle" data-label use:pill>{L.wall.name}{L.wall.cidr ? " · " + L.wall.cidr : ""}</text>
    </g>
  {/if}

  <!-- groups and actors -->
  {#each L.groups as g, gi (g.id)}
    <g style="opacity:{enter(3 + gi * 0.3, 4 + L.groups.length * 0.3)}">
      {#if depth >= 2 && !quiet && g.name && !(g.outside && L.outside?.packed) && !g.tokens.some((id) => L.tokens[id].name === g.name)}
        {@const extra = 16 * (Math.max(...g.tokens.map((id) => lines(L.tokens[id].name).length)) - 1)}
        <rect class="group" x={g.x - g.w / 2} y={g.y - g.h / 2 - 8} width={g.w} height={g.h + 22 + extra} rx="16" />
        <text class="group-label" x={g.x} y={g.y + g.h / 2 + 8 + extra} text-anchor="middle" data-label>{g.name}</text>
      {/if}
      {#each g.tokens as tid (tid)}
        {@const k = L.tokens[tid]}
        {@const col = ac(k.actor)}
        {@const inF = !!mo && mo.tokens.has(tid)}
        <g transform="translate({k.x},{k.y})" style={grey(inF)}>
        <circle r="58" class="aura" style="fill:{col}" />
        <circle r="44" class="aura in" style="fill:{col}" />
        {#if sc.speaking === tid && !(quiet && !inF)}<circle r={50 + 6 * Math.sin(pt * 5)} class="halo" style="fill:{col}" />{/if}
        <g class="tok" class:speaking={sc.speaking === tid} class:sel={sel === tid} {...btn(0)}
          aria-label={k.name} onclick={() => onselect(k.actor || g.id)} onkeydown={(e) => sel2(e, k.actor || g.id)}>
          <rect x="-31" y="-31" width="62" height="62" rx="18" class="tok-box" style="stroke:{col}" />
          {#if ICONS[k.icon]}
            <path d={ICONS[k.icon]} transform="translate(-16,-16) scale(1.33)" class="icon" style="stroke:{col}" />
          {:else}
            <text class="initial" y="8" text-anchor="middle" style="fill:{col}" aria-hidden="true">{k.name.slice(0, 1)}</text>
          {/if}
          {#if sc.spin && sc.spin.tok === tid}
            <path d={spinArc(sc.spin.a)} class="spin" style="stroke:{col}" />
          {/if}
        </g>
        {#each (lab("t:" + tid) ? lines(k.name) : []) as ln, li}
          <text class="name" y={52 + li * 16} text-anchor="middle" data-label aria-hidden="true">{ln}</text>
        {/each}
        </g>
      {/each}
    </g>
  {/each}

  {#if depth >= 2}
    {#each links as k (k.i)}
      {#if k.blocked}
        <g class="cross" transform="translate({k.lx},{k.ly})"><circle r="9" /><path d="M-4,-4 L4,4 M4,-4 L-4,4" /></g>
        <text class="link-label blocked" x={k.lx} y={k.ly - 16} text-anchor="middle" data-label>{k.label}</text>
      {/if}
    {/each}
  {/if}

  <!-- the speaker's tag: the current step's title over the actor who acts -->
  {#if sc.tag && tagOn}
    <g class="tag" transform="translate({sc.tag.x},{sc.tag.y})" style="opacity:{sc.tag.o}">
      <rect y="-30" height="28" rx="14" style="stroke:{readable(sc.tag.color, dark)}" />
      <path d="M-6,-2 L0,6 L6,-2 z" class="tag-tip" style="stroke:{readable(sc.tag.color, dark)}" />
      <text y="-11" text-anchor="middle" data-label use:pill={sc.tag.x}>{sc.tag.text}</text>
    </g>
  {/if}

  <!-- real request pulses (kit: pulsesAt): a small dot along its link, nothing invented -->
  {#each pul as q (q.id)}
    <line class="pulse-link" x1={q.a[0]} y1={q.a[1]} x2={q.b[0]} y2={q.b[1]} style="stroke:{readable(q.color, dark)};opacity:{Math.sin(Math.PI * q.p) * 0.55}" />
    <circle class="glow-dot" cx={q.x} cy={q.y} r="13" style="fill:{readable(q.color, dark)}" />
    <circle class="packet" cx={q.x} cy={q.y} r="5.5" style="fill:{readable(q.color, dark)}" />
  {/each}

  <!-- the moment (kit: momentAt): cause travels the real path, the target turns, the effect comes back, the wall that held glows -->
  {#if mo}
    {#if mo.blast}
      <circle class="blast" cx={L.focus.x} cy={L.focus.y} r={mo.blast.r} style="opacity:{mo.blast.o};stroke-dashoffset:{-pt * 10}" />
    {/if}
    {#if mo.hot > 0}
      <circle cx={mo.target[0]} cy={mo.target[1]} r={50 + 30 * mo.hot} fill="url(#toneGlow)" style="opacity:{mo.hot}" pointer-events="none" />
    {/if}
    {#each mo.rings as r (r.i)}
      <circle class="bloom" cx={L.focus.x} cy={L.focus.y} r={r.r} style="opacity:{r.o};stroke-width:{r.w}" />
    {/each}
    {#if mo.drawn.length > 1 && (mo.type === "climax" || mo.tone === "ok") && !fix}
      <polyline class="mpath" points={mo.drawn.map((q) => q.join(",")).join(" ")} />
      {#each mo.drawn.slice(1, mo.drawn.length === mo.line.length ? -1 : undefined) as q, i (i)}<circle class="mnode" cx={q[0]} cy={q[1]} r="6" />{/each}
    {/if}
    {#if mo.flow && mo.flow.o > 0.02 && mo.line.length > 1}
      {#each [0, 1, 2] as i (i)}{@const q = along(flowPoly, ((mo.flow.u * 0.28 + i / 3) % 1 + 1) % 1)}<circle class="mflow" cx={q[0]} cy={q[1]} r="5" style="opacity:{(mo.flow.o * 0.85 * Math.sin(Math.PI * (((mo.flow.u * 0.28 + i / 3) % 1 + 1) % 1))).toFixed(3)}" />{/each}
    {/if}
    {#if mo.pathLabel && mo.pathLabel.o > 0.05 && !fix}
      <g class="tag pathlab" transform="translate({mo.pathLabel.x},{mo.pathLabel.y})" style="opacity:{mo.pathLabel.o.toFixed(3)}">
        <rect y="-30" height="28" rx="14" style="stroke:var(--ok)" />
        <text y="-11" text-anchor="middle" data-label use:pill={mo.pathLabel.x}>{mo.pathLabel.text}</text>
      </g>
    {/if}
    {#if mo.cause}
      {#each mo.cause.trail as q, i (i)}<circle cx={q[0]} cy={q[1]} r={9 - i * 1.3} style="fill:var(--tone);opacity:{0.55 - i * 0.09}" />{/each}
      <circle class="glow-dot" cx={mo.cause.x} cy={mo.cause.y} r="26" style="fill:var(--tone);opacity:0.35" />
      <circle class="mtok" cx={mo.cause.x} cy={mo.cause.y} r="10" />
    {/if}
    {#if mo.effect}
      <circle class="glow-dot" cx={mo.effect.x} cy={mo.effect.y} r="26" style="fill:var(--tone);opacity:0.35" />
      <circle class="mtok effect" cx={mo.effect.x} cy={mo.effect.y} r="11" />
      {#if lab("effect")}
        <text class="effect-label" x={effLab!.x} y={effLab!.y} text-anchor="middle" data-label>{words(mo.effect.text, 5)}</text>
      {/if}
    {/if}
  {/if}

  <!-- the live link: while a step is held, its lane keeps carrying comets -->
  {#if sc.live && !quiet}
    <path class="live-lane" d={sc.live.d} style="stroke:{readable(sc.live.color, dark)};stroke-dashoffset:{-pt * 26}" />
    {#each sc.live.dots as q, i (i)}<circle cx={q.x} cy={q.y} r={q.r} style="fill:{readable(sc.live.color, dark)};opacity:{Math.max(0, q.o)}" />{/each}
  {/if}

  <!-- the next real step charges while this one is held: its lane fills towards the target; nothing is invented, the step comes next -->
  {#if sc.ahead && !quiet}
    {@const ac2 = readable(sc.ahead.color, dark)}
    <path class="ahead-lane" d={sc.ahead.d} style="stroke:{ac2};opacity:{sc.ahead.o * 0.4};stroke-dashoffset:{-pt * 18}" />
    {#each sc.ahead.trail as q, i (i)}<circle cx={q[0]} cy={q[1]} r={7 - i * 1.1} style="fill:{ac2};opacity:{sc.ahead.o * (0.6 - i * 0.1)}" />{/each}
    <circle class="glow-dot" cx={sc.ahead.tip[0]} cy={sc.ahead.tip[1]} r={20 + 3 * Math.sin(pt * 5)} style="fill:{ac2};opacity:{sc.ahead.o * 0.35}" />
    <circle class="packet" cx={sc.ahead.tip[0]} cy={sc.ahead.tip[1]} r="7" style="fill:{ac2};opacity:{sc.ahead.o}" />
  {/if}

  <!-- moves -->
  {#each sc.arrows as a (a.id)}
    <path d={a.d} class="arrow" style="stroke:{readable(a.color, dark)}" marker-end="url(#arrowhead)" />
  {/each}
  {#each (quiet ? [] : sc.packets) as p (p.id)}
    <path d={p.d} class="lane" style="stroke:{readable(p.color, dark)}" />
    {#each p.trail as q, i}
      <circle cx={q[0]} cy={q[1]} r={6.2 - i * 0.8} style="fill:{readable(p.color, dark)};opacity:{0.62 - i * 0.09}" />
    {/each}
    <circle class="glow-dot" cx={p.x} cy={p.y} r="17" style="fill:{readable(p.color, dark)}" />
    <circle class="packet" cx={p.x} cy={p.y} r="7" style="fill:{readable(p.color, dark)}" />
  {/each}
  {#each (quiet ? [] : sc.ripples) as r (r.id)}
    <circle class="ripple" cx={r.x} cy={r.y} r={r.r} style="stroke:{readable(r.color, dark)};opacity:{r.o}" />
    {#if r.port && !quiet}
      <!-- inside the wall the port sits on the inward side, away from the part's own label (labels point outward) -->
      {@const pp = portAt(r)}
      <text class="port" x={pp.x} y={pp.y} text-anchor={pp.anchor} style="opacity:{Math.min(1, r.o * 1.6)}" data-label>{r.port}</text>
    {/if}
  {/each}
  {#if oldStrike && sc.strike && !fix && sc.strike.sparks.length}
    {#each sc.strike.sparks as k, i (i)}<circle class="spark" class:gold={k.gold} cx={k.x} cy={k.y} r={k.r} style="opacity:{k.o}" />{/each}
  {/if}
  {#if oldStrike && sc.strike && !fix && sc.strike.glow > 0}
    <rect class="vignette" x="0" y="0" width={L.W} height={H} fill="url(#vignette)" style="opacity:{sc.strike.glow}" />
  {/if}
</svg>

<style>
  .arena { width: 100%; height: 100%; display: block; overflow: visible; font-family: var(--font); transition: opacity 200ms ease-out; }
  .arena.dimmed { opacity: 0.35; }
  .arena.calm { transition: none; }
  .name, .q, .count, .initial { pointer-events: none; }
  .core-glow, .mote, .wall-halo, .scan, .beat, .spark, .vignette, .aura, .glow-dot, .live-lane { pointer-events: none; }
  .mote.c0 { fill: var(--mote-a); } .mote.c1 { fill: var(--mote-b); } .mote.c2 { fill: var(--mote-c); }
  .zone { fill: var(--zone); stroke: var(--zone-line); stroke-width: 1.5; stroke-dasharray: 6 6; filter: drop-shadow(0 8px 22px var(--shadow)); }
  .zone.out { fill: var(--zone-out); }
  .wall-halo { fill: none; stroke: var(--wall); stroke-width: 12; opacity: 0.14; filter: blur(7px); }
  .scan path { fill: none; stroke: var(--wall); stroke-width: 5; stroke-linecap: round; }
  .beat { fill: none; stroke: var(--wall); stroke-width: 2; }
  .spark { fill: var(--proof); filter: drop-shadow(0 0 5px var(--proof)); }
  .spark.gold { fill: var(--scope); filter: drop-shadow(0 0 5px var(--scope)); }
  .vignette { pointer-events: none; }
  .aura { opacity: var(--aura-o); }
  .aura.in { opacity: calc(var(--aura-o) * 1.1); }
  .live-lane { fill: none; stroke-width: 2.5; stroke-dasharray: 3 9; stroke-linecap: round; opacity: 0.7; }
  .glow-dot { opacity: 0.28; }
  .ring-shadow { fill: var(--ring-shadow); filter: blur(9px); pointer-events: none; }
  .ring { filter: drop-shadow(0 6px 10px var(--shadow)); }
  .pulse-link { stroke-width: 2.5; stroke-linecap: round; pointer-events: none; }
  .blast { fill: none; stroke: var(--tone); stroke-width: 2.5; stroke-dasharray: 10 9; pointer-events: none; }
  .bloom { fill: none; stroke: var(--tone); stroke-width: 3.5; pointer-events: none; }
  .ahead-lane { fill: none; stroke-width: 2.5; stroke-dasharray: 2 8; stroke-linecap: round; pointer-events: none; }
  .req-lane { stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 3 7; opacity: 0.5; }
  .req { stroke-width: 2.5; pointer-events: none; }
  .req.ok { fill: var(--ok-soft); stroke: var(--ok); }
  .req.server { stroke-width: 2; }
  .req-label { font-size: 13px; font-weight: 750; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 4px; pointer-events: none; }
  .mflow { fill: var(--tone); pointer-events: none; }
  .req.bad { fill: var(--proof-soft); stroke: var(--proof); filter: drop-shadow(0 0 5px var(--proof)); }
  .swap-dot { fill: var(--proof); pointer-events: none; }
  .swap-dot.in { fill: var(--ok); }
  .part.gone circle { fill: var(--paper); stroke: var(--line-strong); stroke-dasharray: 3 3; }
  .part.back circle { fill: var(--ok-soft); stroke: var(--ok); stroke-width: 3; }
  .part .ck { fill: none; stroke: var(--ok); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .mpath { fill: none; stroke: var(--tone); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 7px var(--tone)); pointer-events: none; }
  .mnode { fill: var(--surface); stroke: var(--tone); stroke-width: 3; pointer-events: none; }
  .mtok { fill: var(--tone); stroke: var(--surface); stroke-width: 3; filter: drop-shadow(0 0 8px var(--tone)); pointer-events: none; }
  .mtok.effect { fill: var(--surface); stroke: var(--tone); }
  .effect-label { font-size: 14px; font-weight: 750; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 5px; pointer-events: none; }
  .zone-label { font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; fill: var(--muted); paint-order: stroke; stroke: var(--paper); stroke-width: 5px; }
  .out-label { letter-spacing: 0.02em; text-transform: none; font-size: 12px; }
  .link { fill: none; stroke: var(--line-strong); stroke-width: 1.5; }
  .link-label { font-size: 12px; font-weight: 600; fill: var(--muted); paint-order: stroke; stroke: var(--paper); stroke-width: 5px; }
  .link-label.blocked { fill: var(--proof-ink); }
  .cross circle { fill: var(--surface); stroke: var(--proof); stroke-width: 1.5; }
  .cross path { stroke: var(--proof); stroke-width: 2; stroke-linecap: round; }
  .link.blocked { stroke: var(--proof); stroke-dasharray: 3 6; opacity: 0.7; }
  .wall { fill: var(--wall-fill); stroke: var(--wall); stroke-width: 2.5; stroke-dasharray: 12 7; }
  .wall.hit { stroke: var(--proof); }
  .wall-flash { fill: none; stroke: var(--proof); stroke-width: 10; }
  .wall-label { font-size: 12px; font-weight: 600; fill: var(--wall-ink); }
  .wall-tag { fill: var(--wall-bg); stroke: var(--wall); stroke-width: 1.5; }
  .fence { fill: none; stroke: var(--scope); stroke-dasharray: 14 8; }
  .fence.closing { stroke-dasharray: 6 6; }
  .fence.pending { opacity: 0.85; }
  .snap { fill: none; stroke: var(--scope); stroke-width: 6; pointer-events: none; }
  .lock { fill: var(--scope); }
  .lock-arc { fill: none; stroke: var(--scope); stroke-width: 2.2; }
  .fence-label { font-size: 13px; font-weight: 700; fill: var(--scope-ink); paint-order: stroke; stroke: var(--paper); stroke-width: 5px; }
  .step-bg { fill: none; stroke: var(--ring); stroke-width: 4; stroke-linecap: round; opacity: 0.75; }
  .step { fill: none; stroke-linecap: round; }
  .step-head { stroke: var(--surface); stroke-width: 2; pointer-events: none; }
  .seg-bg { fill: none; stroke: var(--ring); stroke-width: 9; stroke-linecap: round; }
  .seg { fill: none; stroke-width: 9; stroke-linecap: round; }
  .ring-comet { fill: none; stroke-width: 11; stroke-linecap: round; filter: drop-shadow(0 0 6px currentColor); pointer-events: none; }
  .part { cursor: pointer; }
  .part circle { fill: var(--surface); stroke: var(--part); stroke-width: 2; filter: drop-shadow(0 2px 5px var(--shadow)); }
  .part.fog circle { fill: var(--paper); stroke: var(--line-strong); stroke-dasharray: 3 3; }
  .part.path circle { fill: var(--proof-soft); stroke: var(--proof); stroke-width: 2.5; }
  .part.sel circle, .tok.sel .tok-box, .focus.sel .focus-disc { stroke-width: 4; }
  .part:focus-visible circle, .tok:focus-visible .tok-box, .focus:focus-visible .focus-disc { outline: none; stroke: var(--focus-ring); stroke-width: 4; }
  .part-label { font-size: 13px; font-weight: 650; fill: var(--ink); paint-order: stroke; stroke: var(--wall-bg); stroke-width: 4px; }
  .part-label.fog { fill: var(--muted); font-weight: 500; }
  .part-label.hot { fill: var(--proof-ink); }
  .part-sub { font-size: 12px; fill: var(--muted); paint-order: stroke; stroke: var(--wall-bg); stroke-width: 4px; }
  .part-sub.tag { fill: var(--proof-ink); font-weight: 600; }
  .q { font-size: 14px; font-weight: 700; fill: var(--muted); }
  .count { font-size: 13px; font-weight: 700; fill: var(--ink); }
  .chain { fill: none; stroke: var(--proof); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 7px var(--proof)); }
  .chain.blocked { stroke: var(--ok); stroke-dasharray: 2 9; }
  .flag line { stroke: var(--ink); stroke-width: 2.5; }
  .flag path { fill: var(--proof); }
  .wave { fill: none; stroke: var(--proof); }
  .burst { fill: none; stroke: var(--proof); stroke-width: 4; }
  .shield path:first-child { fill: var(--ok-soft); stroke: var(--ok); stroke-width: 2; }
  .shield-check { fill: none; stroke: var(--ok); stroke-width: 3.5; stroke-linecap: round; }
  .focus { cursor: pointer; }
  .focus-disc { fill: var(--surface); stroke-width: 3.5; filter: drop-shadow(0 6px 16px var(--shadow)) drop-shadow(0 0 14px var(--core-edge)); }
  .focus.proven .focus-disc { stroke: var(--proof) !important; fill: var(--proof-soft); }
  .focus.clean .focus-disc { stroke: var(--ok) !important; }
  .focus-label { font-size: 14px; font-weight: 750; fill: var(--ink); }
  .focus-tag { fill: var(--surface); stroke: var(--line-strong); stroke-width: 1; }
  .icon { fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .initial { font-size: 22px; font-weight: 800; }
  .group { fill: var(--group); stroke: var(--line); stroke-width: 1; }
  .group-label { font-size: 12px; font-weight: 600; fill: var(--muted); }
  .tok { cursor: pointer; }
  .tok-box { fill: var(--surface); stroke-width: 2.5; filter: drop-shadow(0 5px 12px var(--shadow)); }
  .halo { opacity: calc(var(--aura-o) * 2.4); pointer-events: none; }
  .tok.speaking .tok-box { stroke-width: 3.5; }
  .name { font-size: 13.5px; font-weight: 650; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 4px; }
  .spin { fill: none; stroke-width: 3.5; stroke-linecap: round; }
  .lane { fill: none; stroke-width: 2; stroke-dasharray: 2 6; opacity: 0.55; }
  .packet { stroke: var(--surface); stroke-width: 2.5; }
  .arrow { fill: none; stroke-width: 2.5; stroke-dasharray: 6 5; }
  .ripple { fill: none; stroke-width: 2.5; }
  .tag rect { fill: var(--surface); stroke-width: 2; filter: drop-shadow(0 2px 6px var(--shadow)); }
  .tag-tip { fill: var(--surface); stroke-width: 2; stroke-linejoin: round; }
  .tag text { font-size: 13px; font-weight: 700; fill: var(--ink); }
  .port { font-size: 14px; font-weight: 800; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 4px; }
</style>
