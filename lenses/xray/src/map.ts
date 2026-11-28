// Depths 1 and 2: the blueprint map. dagre places every node from the story's places and links,
// so a new story needs no fixed positions. Drawn once; update(t) only moves the pulse and sets classes.
import dagre from "@dagrejs/dagre";
import type { World } from "./model";
import { clamp01, ease, itemOk, failingAt } from "./model";
import type { MFrame } from "./moment";
import { s, setText, toggle, wrap, measure, FONT, MONO } from "./dom";

export interface Frame { t: number; bi: number; beat: any; next: any; depth: number; calm: boolean; still: boolean; fix: boolean; sel: string | null; sigAt: number; mx: MFrame; pulses: { from: string; to: string; p: number }[] }

type Box = { x: number; y: number; w: number; h: number };
const NODE_W = 184, PAD = 12;
const F_NAME = `600 17px ${FONT}`, F_SMALL = `400 14px ${FONT}`, F_MONO = `400 13px ${MONO}`, F_LABEL = `500 13px ${FONT}`, F_GROUP = `700 14px ${FONT}`;

export function buildMap(world: World, svg: SVGSVGElement, onSelect: (id: string) => void) {
  const { story, places } = world;

  // Node content is measured first, so the box always fits its words.
  const inner = NODE_W - PAD * 2;
  const content: Record<string, { name: string[]; cap: string[]; detail: { text: string; len: number }[]; actors: { id: string; x: number; y: number }[]; h: number }> = {};
  for (const id of world.nodes) {
    const p = places[id];
    const name = wrap(p.name, F_NAME, inner, 2);
    const cap = wrap(p.caption || p.note || "", F_SMALL, inner, 2);
    // Real detail from the story: the IP on one line, the software on the next (the port is a badge on the box edge).
    // One text per item, never split across lines: a wrapped line could leave a lone token (such as "PHP 7.2.3") on its own.
    // A line a little too wide is squeezed to fit; a much longer one ends in an ellipsis.
    const detail = [p.ip, p.service].filter(Boolean).map((v) => {
      const text = String(v), w = measure(text, F_MONO);
      if (w <= inner) return { text, len: 0 };
      if (w <= inner * 1.35) return { text, len: inner };
      return { text: wrap(text, F_MONO, inner, 1)[0], len: 0 };
    });
    // Actor chips: a dot and a name, wrapped in rows.
    const acts = Object.keys(story.actors || {}).filter((a) => world.actorNode(a) === id);
    const chips: { id: string; x: number; y: number }[] = [];
    let cx = 0, row = 0;
    for (const a of acts) {
      const w = 18 + Math.min(measure(story.actors[a].name, F_SMALL), inner - 18) + 12;
      if (cx > 0 && cx + w > inner) { cx = 0; row++; }
      chips.push({ id: a, x: cx, y: row * 24 });
      cx += w;
    }
    const detH = detail.length ? 4 + detail.length * 17 : 0;
    const chipH = acts.length ? 10 + (row + 1) * 24 : 0;
    const h = PAD + name.length * 21 + (cap.length ? 4 + cap.length * 18 : 0) + detH + chipH + PAD;
    content[id] = { name, cap, detail, actors: chips, h };
  }
  // Group with no node at any depth: left out of the layout (R1 rule 2).
  const inGroup = (n: string, grp: string) => { let c = places[n].in, k = 0; while (c && k++ < 32) { if (c === grp) return true; c = places[c]?.in; } return false; };
  const groups = world.groups.filter((grp) => world.nodes.some((n) => inGroup(n, grp)));
  const depthOf = (id: string) => { let k = 0, c = places[id].in; while (c && k < 32) { k++; c = places[c]?.in; } return k; };

  // Lay out left-to-right and top-to-bottom; keep the one that draws biggest in this stage.
  const avail = svg.getBoundingClientRect();
  const AW = Math.max(400, avail.width), AH = Math.max(300, avail.height);
  function layout(rankdir: "LR" | "TB", nodesep: number, ranksep: number) {
    const g = new dagre.graphlib.Graph({ compound: true, multigraph: true });
    g.setGraph({ rankdir, nodesep, ranksep, edgesep: 16, marginx: 8, marginy: 8 });
    g.setDefaultEdgeLabel(() => ({}));
    for (const id of world.nodes) g.setNode(id, { width: NODE_W, height: content[id].h });
    for (const id of groups) g.setNode(id, {});
    for (const id of [...world.nodes, ...groups]) { const pa = places[id].in; if (pa && groups.includes(pa)) g.setParent(id, pa); }
    world.links.forEach((l, i) => g.setEdge(l.a, l.b, { minlen: 1 }, "e" + i));
    dagre.layout(g);
    const nodeBox: Record<string, Box> = {};
    for (const id of world.nodes) { const n = g.node(id); nodeBox[id] = { x: n.x! - n.width / 2, y: n.y! - n.height / 2, w: n.width, h: n.height }; }
    // Group boxes: the union of what is inside, plus room for the title. Inner groups first.
    const groupBox: Record<string, Box> = {};
    for (const id of groups.slice().sort((a, b) => depthOf(b) - depthOf(a))) {
      const kids = [...world.nodes, ...groups].filter((k) => places[k].in === id).map((k) => nodeBox[k] || groupBox[k]).filter(Boolean);
      if (!kids.length) continue;
      const x0 = Math.min(...kids.map((b) => b.x)) - 14, y0 = Math.min(...kids.map((b) => b.y)) - 38;
      const x1 = Math.max(...kids.map((b) => b.x + b.w)) + 14, y1 = Math.max(...kids.map((b) => b.y + b.h)) + 14;
      groupBox[id] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    const edges = g.edges().map((e) => ({ i: +(e.name || "e0").slice(1), pts: (g.edge(e).points || []) as { x: number; y: number }[] }));
    const all = [...Object.values(nodeBox), ...Object.values(groupBox)];
    const vx = Math.min(...all.map((b) => b.x)) - 14, vy = Math.min(...all.map((b) => b.y)) - 16;
    const vw = Math.max(...all.map((b) => b.x + b.w)) + 14 - vx, vh = Math.max(...all.map((b) => b.y + b.h)) + 16 - vy;
    return { nodeBox, groupBox, edges, vx, vy, vw, vh, scale: Math.min(AW / vw, AH / vh) };
  }
  const tries = [layout("LR", 40, 64), layout("TB", 40, 64), layout("LR", 32, 52), layout("TB", 32, 52), layout("LR", 28, 40)];
  const L0 = tries.reduce((a, b) => (b.scale > a.scale * 1.04 ? b : a));
  const { nodeBox, groupBox } = L0;
  // Never blow small maps up past 1.3x; centre them instead.
  const sc = Math.min(1.3, L0.scale);
  const vw = AW / sc, vh = AH / sc;
  const vx = L0.vx - (vw - L0.vw) / 2, vy = L0.vy - (vh - L0.vh) / 2;
  svg.setAttribute("viewBox", `${vx} ${vy} ${vw} ${vh}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const liveGroups = groups.filter((id) => groupBox[id]).sort((a, b) => depthOf(b) - depthOf(a));

  // ---- draw ----
  // The moving packet, its trail and the next-step line run UNDER the boxes (no line over a box's words); group titles and labels sit above all.
  const L = { groups: s("g"), ring: s("g"), edges: s("g"), flow: s("g"), pulse: s("g"), nodes: s("g"), beam: s("g"), mk: s("g"), titles: s("g"), labels: s("g"), tags: s("g") };
  const defs = s("defs");
  svg.append(defs, ...Object.values(L));

  const groupEls: Record<string, SVGElement> = {};
  for (const id of liveGroups.slice().reverse()) {
    const b = groupBox[id]; if (!b) continue;
    const p = places[id];
    const el = s("g", { class: `grp k-${p.kind}`, "data-id": id });
    el.append(s("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14, class: "grp-box" }));
    // The title sits on a small plate above the lines, so no line ever runs through it.
    const title = wrap(p.name, F_GROUP, b.w - 32, 1)[0];
    const tw = measure(title, F_GROUP);
    const sub = [p.cidr, p.caption].filter(Boolean).join(" · ");
    const subOk = !!sub && tw + 40 + measure(sub, F_SMALL) < b.w - 24;
    const plate = s("g", { class: `grp-plate k-${p.kind}` },
      s("rect", { x: b.x + 8, y: b.y + 7, width: tw + 16, height: 24, rx: 8, class: "plate" }),
      s("text", { x: b.x + 16, y: b.y + 24, class: "grp-title" }, title),
      // The label box for the R14 checks is a plain rect: an SVG <text> reports a wrong scrollWidth once the map is drawn bigger than 1:1.
      s("rect", { x: b.x + 16, y: b.y + 10, width: tw, height: 18, fill: "none", "pointer-events": "none", "data-wow": "label" }));
    if (subOk) plate.append(s("g", { class: "d2" },
      s("rect", { x: b.x + 16 + tw + 8, y: b.y + 7, width: measure(sub, F_SMALL) + 12, height: 24, rx: 8, class: "plate" }),
      s("text", { x: b.x + 16 + tw + 14, y: b.y + 24, class: "grp-sub" }, sub),
      s("rect", { x: b.x + 16 + tw + 14, y: b.y + 10, width: measure(sub, F_SMALL), height: 18, fill: "none", "pointer-events": "none", "data-wow": "label" })));
    groupEls[id] = el;
    L.groups.append(el);
    L.titles.append(plate);
  }

  const edgeEls: { el: SVGElement; a: string; b: string; d: string; pts: { x: number; y: number }[]; label: SVGElement | null }[] = [];
  const curve = (pts: { x: number; y: number }[]) => pts.map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
  // Labels sit on their line, in a spot that covers no box and no other label.
  const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const taken: Box[] = Object.values(nodeBox).map((b) => ({ x: b.x - 6, y: b.y - 12, w: b.w + 12, h: b.h + 18 }));
  for (const id of liveGroups) { const b = groupBox[id]; taken.push({ x: b.x, y: b.y, w: Math.min(b.w, measure(places[id].name, F_GROUP) + 40), h: 34 }); }
  const pointAt = (pts: { x: number; y: number }[], f: number) => {
    const len = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    let d = f * len.reduce((x, y) => x + y, 0);
    for (let i = 0; i < len.length; i++) {
      if (d <= len[i] || i === len.length - 1) {
        const k = len[i] ? Math.min(1, d / len[i]) : 0, dx = pts[i + 1].x - pts[i].x, dy = pts[i + 1].y - pts[i].y, l = Math.hypot(dx, dy) || 1;
        return { x: pts[i].x + dx * k, y: pts[i].y + dy * k, nx: -dy / l, ny: dx / l };
      }
      d -= len[i];
    }
    return { ...pts[0], nx: 0, ny: 1 };
  };
  for (const e of L0.edges) {
    const l = world.links[e.i];
    const pts = e.pts;
    const d = curve(pts);
    const path = s("path", { d, class: "edge" + (l.blocked ? " blocked" : "") });
    L.edges.append(path);
    if (pts.length > 1 && !l.blocked) L.flow.append(s("path", { d, class: "flow", "aria-hidden": "true" }));
    let lab: SVGElement | null = null;
    if (pts.length > 1 && l.label) {
      const text = wrap(l.label, F_LABEL, 220, 1)[0];
      const w = measure(text, F_LABEL) + 18, h = 24;
      // On the line first; if no room there, beside it, joined to the line by a short leader.
      let best: Box | null = null, anchor: { x: number; y: number } | null = null;
      search: for (const off of [0, -30, 30, -52, 52, -76, 76, -100, 100, -124, 124]) {
        for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) {
          const c = pointAt(pts, f); const cx = c.x + c.nx * off, cy = c.y + c.ny * off;
          const box = { x: cx - w / 2, y: cy - h / 2, w, h };
          if (!taken.some((t) => hit(t, box))) { best = box; anchor = off ? c : null; break search; }
        }
      }
      if (!best) { const c = pointAt(pts, 0.5); best = { x: c.x - w / 2, y: c.y - h / 2, w, h }; }
      taken.push(best);
      const lead = anchor ? s("line", { x1: anchor.x, y1: anchor.y, x2: Math.max(best.x, Math.min(best.x + w, anchor.x)), y2: anchor.y < best.y ? best.y : best.y + h, class: "leader" }) : null;
      // The label box is the plate and its words; the thin leader line is not part of it.
      lab = s("g", { class: "elabel" }, lead,
        s("g", { "data-wow": "label" },
          s("rect", { x: best.x, y: best.y, width: w, height: h, rx: 12 }),
          s("text", { x: best.x + w / 2, y: best.y + 16.5, "text-anchor": "middle" }, text)));
      L.labels.append(lab);
    }
    edgeEls.push({ el: path, a: l.a, b: l.b, d, pts, label: lab });
  }

  const nodeEls: Record<string, SVGElement> = {};
  const chipEls: Record<string, SVGElement> = {};
  for (const id of world.nodes) {
    const b = nodeBox[id], c = content[id], p = places[id];
    const el = s("g", { class: "node" + (id === world.focus ? " focus" : ""), "data-id": id, "data-wow": "part", tabindex: 0, role: "button", "aria-describedby": "hint-trace" });
    el.append(s("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: "node-box" }));
    // A port badge sits on the top edge, like a socket on a real drawing.
    if (p.port != null) {
      const label = ":" + p.port, bw = measure(label, F_MONO) + 14;
      el.append(s("g", { class: "port-badge" },
        s("rect", { x: b.x + b.w - bw - 10, y: b.y - 6, width: bw, height: 20, rx: 6 }),
        s("text", { x: b.x + b.w - bw - 3, y: b.y + 8.5 }, label)));
    }
    let y = b.y + PAD + 15;
    for (const line of c.name) { el.append(s("text", { x: b.x + PAD, y, class: "n-name" }, line)); y += 21; }
    if (c.cap.length) { y += 2; for (const line of c.cap) { el.append(s("text", { x: b.x + PAD, y, class: "n-cap" }, line)); y += 18; } }
    // Ports and addresses are always on the node, so the first view already reads like a real system.
    const det = s("g", {});
    c.detail.forEach((line, k) => det.append(s("text", { x: b.x + PAD, y: y + 1 + k * 17, class: "n-det", textLength: line.len || null, lengthAdjust: line.len ? "spacingAndGlyphs" : null }, line.text)));
    el.append(det);
    const rowY = y + (c.detail.length ? c.detail.length * 17 : 8);
    const chips = s("g", {});
    for (const ch of c.actors) {
      const a = story.actors[ch.id];
      const name = wrap(a.name, F_SMALL, inner - 18, 1)[0];
      const chip = s("g", { class: "chip" },
        s("circle", { cx: b.x + PAD + ch.x + 7, cy: rowY + ch.y + 9, r: 6, class: "chip-dot", style: a.color ? `--ac:${a.color}` : null }),
        s("text", { x: b.x + PAD + ch.x + 18, y: rowY + ch.y + 13.5, class: "chip-name" }, name));
      chipEls[ch.id] = chip;
      chips.append(chip);
    }
    el.append(chips);
    el.addEventListener("click", () => onSelect(id));
    el.addEventListener("keydown", (ev) => { const k = (ev as KeyboardEvent).key; if (k === "Enter" || k === " ") { ev.preventDefault(); ev.stopPropagation(); onSelect(id); } });
    nodeEls[id] = el;
    L.nodes.append(el);
  }

  // ---- signature (X-ray reveal on the focus) ----
  const fb = world.focus ? nodeBox[world.focus] : null;
  const wall = world.focusGroup && groupBox[world.focusGroup] ? groupBox[world.focusGroup] : null;
  let beam: SVGElement | null = null, ring: SVGElement | null = null, ringFill: SVGElement | null = null, stopTag: SVGElement | null = null, fixTag: SVGElement | null = null;
  if (fb) {
    defs.append(s("clipPath", { id: "clip-focus" }, s("rect", { x: fb.x, y: fb.y, width: fb.w, height: fb.h, rx: 10 })));
    defs.append(s("linearGradient", { id: "beam-grad", x1: 0, x2: 1, y1: 0, y2: 0 },
      s("stop", { offset: "0", "stop-color": "var(--beam)", "stop-opacity": "0" }),
      s("stop", { offset: "0.5", "stop-color": "var(--beam)", "stop-opacity": "0.85" }),
      s("stop", { offset: "1", "stop-color": "var(--beam)", "stop-opacity": "0" })));
    beam = s("rect", { x: fb.x, y: fb.y, width: 60, height: fb.h, fill: "url(#beam-grad)", "clip-path": "url(#clip-focus)", class: "beam", "data-wow": "signature", visibility: "hidden" });
    L.beam.append(beam);
    if (wall) {
      defs.append(s("clipPath", { id: "clip-wall" }, s("rect", { x: wall.x, y: wall.y, width: wall.w, height: wall.h, rx: 14 })));
      ringFill = s("circle", { cx: fb.x + fb.w / 2, cy: fb.y + fb.h / 2, r: 0, class: "ring-fill", "clip-path": "url(#clip-wall)" });
      ring = s("circle", { cx: fb.x + fb.w / 2, cy: fb.y + fb.h / 2, r: 0, class: "ring" + (world.climax ? " blast" : ""), "clip-path": "url(#clip-wall)" });
      L.ring.append(ringFill, ring);
      const tag = "STOPS HERE";
      const tw = measure(tag, `700 13px ${FONT}`) + tag.length * 0.8 + 22;
      stopTag = s("g", { class: "stop-tag", visibility: "hidden", "data-wow": "label" },
        s("rect", { x: wall.x + wall.w / 2 - tw / 2, y: wall.y + wall.h - 7, width: tw, height: 24, rx: 12 }),
        s("text", { x: wall.x + wall.w / 2, y: wall.y + wall.h + 9.5, "text-anchor": "middle" }, tag));
      L.tags.append(stopTag);
    }
    if (world.gate) {
      const tag = "Blocked by the fix";
      const tw = measure(tag, `700 13px ${FONT}`) + tag.length * 0.8 + 22;
      fixTag = s("g", { class: "fix-tag", visibility: "hidden", "data-wow": "label" },
        s("rect", { x: fb.x + fb.w / 2 - tw / 2, y: fb.y + fb.h - 7, width: tw, height: 24, rx: 12 }),
        s("text", { x: fb.x + fb.w / 2, y: fb.y + fb.h + 9.5, "text-anchor": "middle" }, tag));
      L.tags.append(fixTag);
    }
  }
  const ringMax = fb && wall ? Math.max(...[[wall.x, wall.y], [wall.x + wall.w, wall.y], [wall.x, wall.y + wall.h], [wall.x + wall.w, wall.y + wall.h]].map(([x, y]) => Math.hypot(x - (fb.x + fb.w / 2), y - (fb.y + fb.h / 2)))) : 0;

  // ---- pulse: who talks to whom, for the current beat ----
  const trail = s("path", { class: "trail", d: "" });
  const dot = s("circle", { class: "dot", r: 7, cx: 0, cy: 0, visibility: "hidden" });
  const selfRing = s("rect", { class: "self-ring", rx: 14, visibility: "hidden" });
  // Arrival ping (a ring that spreads from the receiving box) and the "next" line that draws toward the next step.
  const ping = s("rect", { class: "ping", rx: 14, visibility: "hidden" });
  const nextLine = s("path", { class: "next-line", d: "", visibility: "hidden" });
  const nextHead = s("circle", { class: "next-head", r: 5, visibility: "hidden" });
  L.pulse.append(nextLine, nextHead, trail, selfRing, ping, dot);
  // Moment kit: the cause token, its trail, the effect pill, the ring at the impact and the pulses of the real requests.
  const mTrail = s("path", { class: "m-trail", d: "", visibility: "hidden" });
  const mFlow = s("path", { class: "m-flow", d: "", visibility: "hidden" }); // the requests that keep flowing on the path in the aftermath and the rescue: held means calm, not frozen
  const mTok = s("g", { class: "m-tok", visibility: "hidden" }, s("circle", { r: 20, class: "m-halo" }), s("circle", { r: 8.5, class: "m-core" }));
  const effText = world.climax?.moment?.effect ? String(world.climax.moment.effect) : "";
  const effW = effText ? measure(effText, `700 14px ${FONT}`) + 22 : 0;
  const mEff = s("g", { class: "m-eff", visibility: "hidden" }, s("rect", { x: -effW / 2, y: -13, width: effW, height: 26, rx: 13 }), s("text", { x: 0, y: 5, "text-anchor": "middle" }, effText));
  const mShock = s("rect", { class: "m-shock", rx: 14, visibility: "hidden" });
  const mShock2 = s("rect", { class: "m-shock", rx: 14, visibility: "hidden" });
  // The items that fail in the struck box ("four of ten requests", or the kit's `items`): one dot each, grey until the impact, red from it, green one by one
  // at the rescue, and a count under them that ends on "errors 0".
  const srv = world.items, SZ = 9, GAP = 4;
  const srvEls = srv ? Array.from({ length: srv.total }, () => s("circle", { class: "srv", r: SZ / 2, visibility: "hidden" })) : [];
  const srvTitle = srv ? s("title", {}, `${srv.bad} of ${srv.total} ${srv.label} fail`) : null;
  const srvText = srv ? s("text", { class: "srv-label", "text-anchor": "middle", "data-wow": "label" }, "") : null;
  const srvG = srv ? s("g", { class: "srv-g", role: "img" }, srvTitle!, ...srvEls, srvText!) : null;
  const srvState: string[] = [];
  let srvLabel = "";
  const pulseEls = Array.from({ length: 6 }, () => s("circle", { class: "m-pulse", r: 5, visibility: "hidden" }));
  // The effect pill keeps clear of every box and label, and inside the stage (under the buttons and above the bottom strip): the nearest free spot to (x, y + 26).
  const freeSpot = (ax: number, ay: number) => {
    const ex = Math.max(vx + effW / 2 + 8, Math.min(vx + vw - effW / 2 - 8, ax)); // inside the picture
    let px = ex, py = ay - 26;
    const top = vy + 60, bot = vy + vh - 6, cand: [number, number][] = [];
    for (let dy = -200; dy <= 200; dy += 24) for (let dx = -360; dx <= 360; dx += 40) cand.push([dx, dy]);
    cand.sort((a, b) => Math.hypot(a[0], a[1] - 26) - Math.hypot(b[0], b[1] - 26));
    // Pass 1 keeps the usual air around boxes and labels; pass 2 keeps only a thin gap; pass 3 takes the spot that covers least.
    const inside = (cx: number, cy: number) => cx >= vx + effW / 2 + 8 && cx <= vx + vw - effW / 2 - 8 && cy - 14 >= top && cy + 14 <= bot;
    const pillBox = (cx: number, cy: number) => ({ x: cx - effW / 2, y: cy - 14, w: effW, h: 28 });
    const shrink = (t: Box, g: number) => ({ x: t.x + g, y: t.y + g, w: t.w - 2 * g, h: t.h - 2 * g });
    let found = false;
    for (const g of [0, 6]) {
      for (const [dx, dy] of cand) {
        const cx = ex + dx, cy = ay + dy;
        if (!inside(cx, cy)) continue;
        if (!taken.some((t) => hit(shrink(t, g), pillBox(cx, cy)))) { px = cx; py = cy; found = true; break; }
      }
      if (found) break;
    }
    if (!found) {
      // A tight layout: a fine search for the spot that covers the least of the boxes and labels themselves (not their air).
      let least = Infinity;
      for (let dy = -200; dy <= 200; dy += 3) for (let dx = -360; dx <= 360; dx += 12) {
        const cx = ex + dx, cy = ay + dy;
        if (!inside(cx, cy)) continue;
        const bx = pillBox(cx, cy);
        const area = taken.reduce((a, t) => { const r = shrink(t, 6); return a + Math.max(0, Math.min(r.x + r.w, bx.x + bx.w) - Math.max(r.x, bx.x)) * Math.max(0, Math.min(r.y + r.h, bx.y + bx.h) - Math.max(r.y, bx.y)); }, 0) + 0.01 * Math.hypot(dx, dy - 26);
        if (area < least) { least = area; px = cx; py = cy; }
      }
    }
    return { x: px, y: Math.max(top + 14, Math.min(bot - 14, py)) }; // also when no spot was free
  };
  L.mk.append(...(srvG ? [srvG] : []), mShock, mShock2, mFlow, mTrail, ...pulseEls, mTok, mEff);
  const routeCache = new Map<string, { pts: { x: number; y: number }[]; len: number[]; total: number }>();
  const centre = (id: string) => ({ x: nodeBox[id].x + nodeBox[id].w / 2, y: nodeBox[id].y + nodeBox[id].h / 2 });
  const route = (a: string, b: string) => {
    const key = a + ">" + b;
    if (!routeCache.has(key)) {
      const e = edgeEls.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
      let pts = e ? (e.a === a ? e.pts : e.pts.slice().reverse()) : [];
      if (!pts.length) {
        // No link drawn between the two: the way is the first of a few simple lines that crosses no other box (never a line over a box's words).
        const p = centre(a), q = centre(b), mx = (p.x + q.x) / 2, others = Object.keys(nodeBox).filter((id) => id !== a && id !== b).map((id) => nodeBox[id]);
        const crossings = (c: { x: number; y: number }[]) => { let n = 0; for (let i = 0; i + 1 < c.length; i++) for (let k = 0; k <= 24; k++) { const x = c[i].x + (c[i + 1].x - c[i].x) * k / 24, y = c[i].y + (c[i + 1].y - c[i].y) * k / 24; if (others.some((o) => x > o.x - 6 && x < o.x + o.w + 6 && y > o.y - 6 && y < o.y + o.h + 6)) n++; } return n; };
        const cands = [[p, q], [p, { x: mx, y: Math.min(p.y, q.y) - 60 }, q], [p, { x: p.x, y: q.y }, q], [p, { x: q.x, y: p.y }, q], [p, { x: mx, y: Math.max(p.y, q.y) + 60 }, q]];
        pts = cands.map((c) => ({ c, n: crossings(c) })).sort((u, v) => u.n - v.n)[0].c;
      }
      const len = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
      routeCache.set(key, { pts, len, total: len.reduce((x, y) => x + y, 0) });
    }
    return routeCache.get(key)!;
  };
  const along = (r: { pts: { x: number; y: number }[]; len: number[]; total: number }, f: number) => {
    let d = f * r.total; const pts = r.pts;
    for (let i = 0; i < r.len.length; i++) {
      if (d <= r.len[i] || i === r.len.length - 1) { const k = r.len[i] ? Math.min(1, d / r.len[i]) : 1; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k, i }; }
      d -= r.len[i];
    }
    return { ...pts[0], i: 0 };
  };

  // The moment's way on the map: the routes of consecutive nodes, joined into one line.
  const seqCache = new Map<string, ReturnType<typeof route>>();
  const routeOfSeq = (seq: string[]) => {
    const key = seq.join(">");
    if (!seqCache.has(key)) {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i + 1 < seq.length; i++) { const r = route(seq[i], seq[i + 1]); pts.push(...(pts.length ? r.pts.slice(1) : r.pts)); }
      const len = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
      seqCache.set(key, { pts, len, total: len.reduce((x, y) => x + y, 0) });
    }
    return seqCache.get(key)!;
  };
  // A map point in pixels inside the svg box (layout, no zoom), for the camera.
  function nodePx(id: string) {
    const b = nodeBox[id]; if (!b) return null;
    const vb = svg.viewBox.baseVal, W = svg.clientWidth, H = svg.clientHeight;
    const sc = Math.min(W / vb.width, H / vb.height), ox = (W - vb.width * sc) / 2, oy = (H - vb.height * sc) / 2;
    return { x: ox + (b.x + b.w / 2 - vb.x) * sc, y: oy + (b.y + b.h / 2 - vb.y) * sc, w: b.w * sc, h: b.h * sc };
  }

  // Intro: the blueprint draws itself in the first second of wall time, so the page is alive at once
  // (story time runs slow while the first sentence is held). Only on load and on Replay, never on a seek.
  const introEls: SVGElement[] = [...L.groups.children, ...L.nodes.children, ...L.edges.children] as SVGElement[];
  L.edges.querySelectorAll("path").forEach((p) => p.setAttribute("pathLength", "1"));
  const T_INTRO = 1000;
  let wall0 = performance.now(), introDone = false, last: Frame | null = null;
  function intro(q: number) {
    if (q >= 1 && introDone) return;
    introDone = q >= 1;
    const n = introEls.length;
    introEls.forEach((el, k) => {
      const a = q >= 1 ? 1 : clamp01((q - (k / n) * 0.6) / 0.4);
      if (el.tagName === "path") { el.style.strokeDasharray = a >= 1 ? "" : "1"; el.style.strokeDashoffset = a >= 1 ? "" : String(1 - a); }
      else { el.style.opacity = a >= 1 ? "" : String(0.1 + 0.9 * a); if (el.classList.contains("node")) el.style.transform = a >= 1 ? "" : `scale(${(0.93 + 0.07 * ease(a)).toFixed(3)})`; }
    });
    (L.labels as SVGElement).style.opacity = q >= 1 ? "" : String(clamp01((q - 0.65) / 0.3));
    (L.flow as SVGElement).style.opacity = q >= 1 ? "" : String(clamp01((q - 0.8) / 0.2));
  }
  const introQ = () => clamp01((performance.now() - wall0) / T_INTRO);
  function introLoop() { if (!last) return; update(last); if (!introDone) requestAnimationFrame(introLoop); }
  function replayIntro() { wall0 = performance.now(); introDone = false; requestAnimationFrame(introLoop); }
  requestAnimationFrame(introLoop);

  let lastBi = -1, lastSel: string | null | undefined, lastDepth = -1, poppedId: string | null = null;
  const firstTouch: Record<string, number> = {};
  for (const id of world.nodes) { const t0 = world.touches(id)[0]; if (t0 !== undefined) firstTouch[id] = t0; }
  function update(f: Frame) {
    last = f;
    intro(f.calm ? 1 : introQ());
    const b = f.beat;
    const fromN = world.actorNode(b.from), toN = world.actorNode(b.to);
    if (f.bi !== lastBi || f.sel !== lastSel) {
      for (const id of world.nodes) {
        toggle(nodeEls[id], "now", id === toN || nodeEls[id] === nodeEls[world.nodeOf(b.place) || ""]);
        toggle(nodeEls[id], "from", id === fromN && id !== toN);
        toggle(nodeEls[id], "sel", id === f.sel);
        toggle(nodeEls[id], "asleep", id in firstTouch && f.bi < firstTouch[id]);
      }
      for (const [a, el] of Object.entries(chipEls)) toggle(el, "act", a === b.actor);
      for (const e of edgeEls) {
        const on = !!fromN && !!toN && ((e.a === fromN && e.b === toN) || (e.a === toN && e.b === fromN));
        toggle(e.el, "live", on);
        if (e.label) toggle(e.label, "live", on);
        const traced = !!f.sel && (e.a === f.sel || e.b === f.sel);
        toggle(e.el, "traced", traced);
        if (e.label) toggle(e.label, "traced", traced);
      }
      lastBi = f.bi; lastSel = f.sel;
    }
    if (f.depth !== lastDepth) { toggle(svg, "depth2", f.depth >= 2); lastDepth = f.depth; }

    // Pulse along the link, from the actor's place to the receiver's place.
    // The message crosses in about a second, then the place that got it wakes (ping), then the next link draws toward the next step.
    const gap = (f.next ? f.next.t : world.story.duration) - b.t;
    const span = Math.max(0.3, Math.min(0.7, gap * 0.6));
    const p = f.calm ? 1 : clamp01((f.t - b.t) / span);
    if (fromN && toN && fromN !== toN) {
      const r = route(fromN, toN);
      const at = along(r, ease(p));
      dot.setAttribute("cx", at.x.toFixed(1)); dot.setAttribute("cy", at.y.toFixed(1));
      dot.setAttribute("visibility", "inherit");
      const pts = [...r.pts.slice(0, at.i + 1), at];
      trail.setAttribute("d", pts.map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join(" "));
      selfRing.setAttribute("visibility", "hidden");
    } else if (toN || fromN) {
      const n = nodeBox[(toN || fromN)!];
      const grow = 4 + 8 * (1 - ease(p));
      selfRing.setAttribute("x", String(n.x - grow)); selfRing.setAttribute("y", String(n.y - grow));
      selfRing.setAttribute("width", String(n.w + grow * 2)); selfRing.setAttribute("height", String(n.h + grow * 2));
      selfRing.setAttribute("opacity", String(0.35 + 0.65 * ease(p)));
      selfRing.setAttribute("visibility", "inherit");
      dot.setAttribute("visibility", "hidden"); trail.setAttribute("d", "");
    } else { dot.setAttribute("visibility", "hidden"); trail.setAttribute("d", ""); selfRing.setAttribute("visibility", "hidden"); }

    // Wake: a place that no step has touched yet is a dashed outline. It wakes (pop and ping) at its first step.
    // Both are functions of t; calm mode and 2x and up show the state with no motion.
    const quiet = f.calm || f.still;
    const dest = toN || fromN;
    const arrive = b.t + (fromN && toN && fromN !== toN ? span : 0);
    const q = clamp01((f.t - arrive) / 0.7);
    if (dest && !quiet && f.t >= arrive && q < 1 && f.depth <= 2) {
      const n = nodeBox[dest], grow = 4 + 26 * ease(q);
      ping.setAttribute("x", String(n.x - grow)); ping.setAttribute("y", String(n.y - grow));
      ping.setAttribute("width", String(n.w + grow * 2)); ping.setAttribute("height", String(n.h + grow * 2));
      ping.setAttribute("opacity", (0.8 * (1 - q)).toFixed(2));
      ping.setAttribute("visibility", "inherit");
    } else ping.setAttribute("visibility", "hidden");
    const popId = dest && !quiet && f.t >= arrive && q < 1 ? dest : null;
    if (popId !== poppedId) { if (poppedId && nodeEls[poppedId] && introDone) nodeEls[poppedId].style.transform = ""; poppedId = popId; }
    if (popId && introDone) nodeEls[popId].style.transform = `scale(${(1 + 0.045 * Math.sin(Math.PI * q)).toFixed(3)})`;
    // The next link draws toward the next step, so the wait is never a still picture. It ends exactly when the next packet starts.
    const nb = f.next, nFrom = nb ? world.actorNode(nb.from) : null, nTo = nb ? world.actorNode(nb.to) : null;
    if (nb && nFrom && nTo && nFrom !== nTo && f.depth <= 2 && !f.calm) {
      const r = route(nFrom, nTo);
      // Linear: something moves at an even pace in every second of the wait, and the head dot shows where it is.
      const k = clamp01((f.t - arrive) / Math.max(0.2, nb.t - arrive));
      const at = along(r, k);
      nextLine.setAttribute("d", [...r.pts.slice(0, at.i + 1), at].map((u, i) => (i ? "L" : "M") + u.x.toFixed(1) + " " + u.y.toFixed(1)).join(" "));
      nextLine.setAttribute("visibility", k > 0.001 ? "inherit" : "hidden");
      nextHead.setAttribute("cx", at.x.toFixed(1)); nextHead.setAttribute("cy", at.y.toFixed(1)); nextHead.setAttribute("visibility", k > 0.001 && k < 0.999 ? "inherit" : "hidden");
    } else { nextLine.setAttribute("visibility", "hidden"); nextHead.setAttribute("visibility", "hidden"); }

    // Signature: X-ray beam through the focus, reach ring grows to the wall and stops there.
    if (fb && beam && !world.climax) {
      const F = world.finding;
      const sp = F && f.t >= F.t ? (f.calm || f.still ? 1 : clamp01((f.t - F.t) / world.sig)) : -1;
      const beamP = sp < 0 ? -1 : clamp01(sp / 0.4);
      beam.setAttribute("visibility", beamP >= 0 && beamP < 1 ? "inherit" : "hidden");
      if (beamP >= 0) beam.setAttribute("x", (fb.x - 60 + (fb.w + 60) * ease(beamP)).toFixed(1));
      toggle(nodeEls[world.focus!], "revealed", sp >= 0.3);
      const blocked = f.fix && !!world.gate;
      if (ring && ringFill) {
        const rp = sp < 0 || blocked ? 0 : ease(clamp01((sp - 0.2) / 0.45));
        ring.setAttribute("r", (ringMax * rp).toFixed(1));
        ringFill.setAttribute("r", (ringMax * rp).toFixed(1));
        toggle(ring, "settled", sp >= 1);
        const hit = !blocked && sp >= 0.5;
        if (world.focusGroup && groupEls[world.focusGroup]) {
          toggle(groupEls[world.focusGroup], "hit", hit);
          toggle(groupEls[world.focusGroup], "flash", hit && sp < 0.8 && !f.calm && !f.still);
        }
        stopTag?.setAttribute("visibility", hit ? "inherit" : "hidden");
        // "Stops here" slams down: big, then settles (a function of t, so a seek shows the same frame).
        if (stopTag) stopTag.style.transform = `scale(${(1 + 1.1 * (1 - ease(clamp01((sp - 0.5) / 0.14))) * (f.calm || f.still ? 0 : 1)).toFixed(3)})`;
      }
      fixTag?.setAttribute("visibility", blocked && sp >= 0.4 ? "inherit" : "hidden");
    }
    drawMoment(f);
  }

  // ---- the moment kit on the map (all functions of t) ----
  function drawMoment(f: Frame) {
    const mx = f.mx, on = mx.m !== null, blocked = f.fix && !!world.gate;
    svg.classList.toggle("iso", mx.iso > 0.01);
    svg.style.setProperty("--iso", mx.iso.toFixed(3));
    const pathPairs = new Set<string>();
    for (let i = 0; i + 1 < mx.seq.length; i++) { pathPairs.add(mx.seq[i] + ">" + mx.seq[i + 1]); pathPairs.add(mx.seq[i + 1] + ">" + mx.seq[i]); }
    for (const id of world.nodes) toggle(nodeEls[id], "mfocus", mx.nodes.has(id));
    for (const e of edgeEls) toggle(e.el, "mpath", on && pathPairs.has(e.a + ">" + e.b));
    for (const e of edgeEls) if (e.label) toggle(e.label, "mpath", on && pathPairs.has(e.a + ">" + e.b));
    // The target turns red at the impact and stays red: the story keeps what it learned. The wall that held glows in the aftermath.
    if (world.climax) {
      const tn = world.nodeOf(world.climax.moment.target);
      // Healed: the last failing item turned green. The red glow goes with it: "Rollback saves service" ends on a green box, never a red one.
      const healed = !!world.items && mx.impacted && f.t >= world.items.to && failingAt(world, f.t) === 0;
      if (tn && nodeEls[tn]) { toggle(nodeEls[tn], "revealed", mx.impacted && !healed); toggle(nodeEls[tn], "healed", healed); toggle(nodeEls[tn], "failing", mx.impacted && !healed && !!world.items); }
      const hit = !blocked && mx.afterP > 0 && !!story.impact && !!world.focusGroup && !!groupEls[world.focusGroup];
      if (world.focusGroup && groupEls[world.focusGroup]) toggle(groupEls[world.focusGroup], "held", hit);
      stopTag?.setAttribute("visibility", hit ? "inherit" : "hidden");
      if (ring && ringFill) {
        const r = story.impact && !blocked ? ringMax * ease(mx.afterP) : 0;
        ring.setAttribute("r", r.toFixed(1)); ringFill.setAttribute("r", r.toFixed(1));
      }
      fixTag?.setAttribute("visibility", blocked && mx.impacted ? "inherit" : "hidden");
    }
    if (mx.win || mx.rescue) { for (const el of [dot, selfRing, ping, nextLine, nextHead]) el.setAttribute("visibility", "hidden"); trail.setAttribute("d", ""); }
    // The cause token travels the real path; the effect comes back along the same line.
    const rt = mx.seq.length >= 2 ? routeOfSeq(mx.seq) : null;
    const sm = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    if (rt && mx.mapC >= 0) {
      const at = along(rt, sm(mx.mapC));
      mTok.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`); mTok.setAttribute("visibility", "inherit");
      mTrail.setAttribute("d", [...rt.pts.slice(0, at.i + 1), at].map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join(" "));
      mTrail.setAttribute("visibility", "inherit");
    } else { mTok.setAttribute("visibility", "hidden"); mTrail.setAttribute("visibility", "hidden"); }
    if (rt && mx.mapE >= 0 && effText) {
      const at = along(rt, 1 - sm(mx.mapE));
      const sp = freeSpot(at.x, at.y), px = sp.x, py = sp.y;
      mEff.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`); mEff.setAttribute("visibility", mx.d > 0.3 ? "hidden" : "inherit");
    } else if (rt && effText && !story.impact && mx.m?.type === "climax" && mx.m.phase === "aftermath" && mx.tNode && nodeBox[mx.tNode]) {
      // No reach data (nothing to widen into a blast radius): the aftermath shows what the story has. The path stays lit and the effect rests on the target.
      const nb = nodeBox[mx.tNode], p = mx.m.p, o = Math.min(sm(p / 0.25), 1 - sm((p - 0.8) / 0.2));
      const sp = freeSpot(nb.x + nb.w / 2, nb.y + nb.h);
      mEff.setAttribute("transform", `translate(${sp.x.toFixed(1)} ${sp.y.toFixed(1)})`); mEff.style.opacity = o.toFixed(2); mEff.setAttribute("visibility", "inherit");
      mTrail.setAttribute("d", rt.pts.map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join(" ")); mTrail.style.opacity = (0.85 * o).toFixed(2); mTrail.setAttribute("visibility", "inherit");
    } else mEff.setAttribute("visibility", "hidden");
    if (mx.m?.phase !== "aftermath") { mEff.style.opacity = ""; mTrail.style.opacity = ""; }
    // Idle motion: dashes run along the path while the moment holds (aftermath and rescue). Real route, no invented one; still in calm mode and at 2x and up.
    const flowOn = !!rt && !f.calm && !f.still && mx.d < 0.3 && (mx.rescue || mx.m?.phase === "aftermath");
    if (flowOn && rt) {
      mFlow.setAttribute("d", rt.pts.map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join(" "));
      mFlow.style.strokeDashoffset = (-f.t * 46).toFixed(1);
      mFlow.style.opacity = (mx.rescue ? 0.75 : 0.85 * (1 - sm(((mx.m?.p ?? 0) - 0.7) / 0.3))).toFixed(2);
      mFlow.setAttribute("visibility", "inherit");
    } else mFlow.setAttribute("visibility", "hidden");
    const tn = mx.tNode && nodeBox[mx.tNode];
    const ringAt = (el: SVGElement, q: number) => {
      if (tn && q >= 0) {
        const g = 6 + 70 * ease(q);
        el.setAttribute("x", String(tn.x - g)); el.setAttribute("y", String(tn.y - g));
        el.setAttribute("width", String(tn.w + g * 2)); el.setAttribute("height", String(tn.h + g * 2));
        el.setAttribute("opacity", (0.85 * (1 - q)).toFixed(2)); el.setAttribute("visibility", "inherit");
      } else el.setAttribute("visibility", "hidden");
    };
    ringAt(mShock, mx.shock); ringAt(mShock2, mx.shock2);
    // The items: grey, then red at the impact (the first `bad` of them), then green one by one at the rescue; the count ends on "errors 0".
    // The red ones breathe a little while they wait (a function of t; calm mode and 2x and up hold them still).
    if (srv && srvG && srvText) {
      const n = nodeBox[srv.node], on2 = f.bi >= (firstTouch[srv.node] ?? 0) && f.depth <= 2;
      srvG.setAttribute("visibility", on2 ? "inherit" : "hidden");
      const w0 = srv.total * SZ + (srv.total - 1) * GAP, cx0 = n.x + n.w / 2, cy0 = n.y + n.h + 26 + SZ / 2;
      const breathe = !f.calm && !f.still;
      srvEls.forEach((el, i) => {
        el.setAttribute("cx", (cx0 - w0 / 2 + SZ / 2 + i * (SZ + GAP)).toFixed(1)); el.setAttribute("cy", cy0.toFixed(1));
        const bad = i < srv.bad;
        const st = itemOk(world, i, f.t) ? "ok" : bad && f.t >= srv.from ? "bad" : "";
        if (srvState[i] !== st) { srvState[i] = st; el.setAttribute("class", "srv" + (st ? " srv-" + st : "")); }
        el.setAttribute("r", (SZ / 2 + (st === "bad" && breathe ? 1.6 * (0.5 + 0.5 * Math.sin(f.t * 5.2 + i)) : 0)).toFixed(2));
        el.setAttribute("visibility", "inherit");
      });
      const fl = failingAt(world, f.t);
      const lab = f.t < srv.from ? "" : fl > 0 ? `${fl} of ${srv.total} ${srv.label} fail` : "errors 0";
      if (lab !== srvLabel) { srvLabel = lab; srvText.textContent = lab; }
      srvText.setAttribute("x", cx0.toFixed(1)); srvText.setAttribute("y", (cy0 + 24).toFixed(1));
      toggle(srvText, "ok", lab === "errors 0"); srvText.setAttribute("visibility", lab ? "inherit" : "hidden");
    }
    // The dead zone: every real request is a small pulse along its link. Nothing is invented.
    pulseEls.forEach((el, i) => {
      const pl = on && mx.win ? undefined : f.pulses[i];
      const a = pl && world.actorNode(pl.from), b = pl && world.actorNode(pl.to);
      if (!pl || !b) { el.setAttribute("visibility", "hidden"); return; }
      if (a && a !== b) { const at = along(route(a, b), ease(pl.p)); el.setAttribute("cx", at.x.toFixed(1)); el.setAttribute("cy", at.y.toFixed(1)); }
      else { const c = centre(b); el.setAttribute("cx", c.x.toFixed(1)); el.setAttribute("cy", (nodeBox[b].y - 6).toFixed(1)); }
      el.setAttribute("opacity", (1 - Math.pow(pl.p, 3)).toFixed(2)); el.setAttribute("visibility", "inherit");
    });
  }

  return { update, replayIntro, nodeBox, focusBox: fb, svg, nodePx };
}

export function textWidth(text: string) { return measure(text, F_SMALL); }
export { setText };
