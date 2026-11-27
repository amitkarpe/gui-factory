// Depth 3: inside the focus place. Layers, parts, the entry and the path, what it could reach, and the wall.
// HTML lays out the words (they wrap, never overflow); an SVG overlay draws the chain arrows.
import type { World } from "./model";
import type { Frame } from "./map";
import { clamp01, ease } from "./model";
import { h, s, setText, toggle } from "./dom";

export function buildInside(world: World, root: HTMLElement, onSelect: (id: string) => void) {
  const { story, places } = world;
  const focus = world.focus ? places[world.focus] : null;
  root.replaceChildren();
  if (!focus) {
    root.append(h("p", { class: "empty-note" }, "This story names no single place to look inside. Use depth 2 to see every place and link."));
    return { update() {}, relayout() {} };
  }
  const grp = world.focusGroup ? places[world.focusGroup] : null;
  const impact = story.impact || null;
  const order = [...world.chain, ...world.parts.filter((p) => !world.chain.includes(p))];

  const head = h("header", { class: "in-head" },
    h("h2", { class: "in-title" }, focus.name),
    focus.caption ? h("span", { class: "in-cap" }, focus.caption) : null,
    grp ? h("span", { class: "in-where" }, "inside ", h("b", {}, grp.name)) : null);

  const CL = world.climax;
  if (CL) root.classList.add("m");
  const wall = h("div", { class: "wall", "data-wow": "wall" });
  const beam = h("div", { class: "in-beam", "data-wow": "signature", "aria-hidden": "true" });
  const ring = h("div", { class: "in-ring", "aria-hidden": "true" });

  const layerEls: Record<string, HTMLElement> = {};
  const layersCol = world.layers.length ? h("div", { class: "layers" }, h("h3", { class: "col-title" }, "Layers")) : null;
  for (const l of world.layers) {
    const el = h("button", { class: "layer", type: "button", "data-wow": "part" },
      h("span", { class: "l-name" }, l.name), l.note ? h("span", { class: "l-note" }, l.note) : null);
    el.addEventListener("click", () => onSelect("layer:" + l.id));
    layerEls[l.id] = el;
    layersCol!.append(el);
  }

  const partEls: Record<string, HTMLElement> = {};
  const grid = h("div", { class: "parts-grid" });
  for (const id of order) {
    const p = places[id];
    const k = world.chain.indexOf(id);
    const tag = p.hit === "entry" ? "Entry" : k >= 0 ? "Path" : "";
    const el = h("button", { class: "part" + (k >= 0 ? " on-chain" : ""), type: "button", "data-id": id, "data-wow": "part", "aria-describedby": "hint-trace" },
      tag ? h("span", { class: "p-tag" }, tag) : null,
      h("span", { class: "p-name" }, p.name),
      p.note ? h("span", { class: "p-note" }, p.note) : null,
      p.folder ? h("span", { class: "p-folder" }, p.folder) : null,
      h("span", { class: "p-shield", "aria-hidden": "true" }, "Fix stops it here"),
      h("span", { class: "p-carry" }));
    el.addEventListener("click", () => onSelect(id));
    partEls[id] = el;
    grid.append(el);
  }
  const partsCol = h("div", { class: "parts-col" },
    h("h3", { class: "col-title" }, "Parts"),
    impact?.entry ? h("p", { class: "entry-line" }, h("b", {}, "Way in: "), impact.entry) : null,
    grid);

  const reachEls: HTMLElement[] = [];
  let reachBox: HTMLElement | null = null;
  if (impact?.reach?.length) {
    reachBox = h("div", { class: "reach" },
      h("h3", { class: "col-title" }, "What it could reach", impact.untested ? h("span", { class: "untested" }, impact.untested) : null));
    const row = h("div", { class: "reach-row" });
    for (const r of impact.reach) { const el = h("div", { class: "reach-card", "data-wow": "label" }, r); reachEls.push(el); row.append(el); }
    reachBox.append(row);
    if (impact.note) reachBox.append(h("p", { class: "reach-note" }, impact.note));
    partsCol.append(reachBox);
  }

  wall.append(...[layersCol, partsCol].filter(Boolean) as HTMLElement[], beam, ring);
  const limit = impact?.limit ? h("aside", { class: "limit", "data-wow": "label" }, h("h3", { class: "limit-title" }, "Stops here"), h("p", {}, impact.limit)) : null;
  const svg = s("svg", { class: "in-arrows", "aria-hidden": "true" }) as SVGSVGElement;
  const marker = h("div", { class: "carry", "aria-hidden": "true" }, h("span", { class: "carry-text" }, ""));
  // The moment's token (the cause going in) and the effect pill (coming back): both are functions of t.
  const mTok = h("div", { class: "m-tok", "aria-hidden": "true" }, h("span", { class: "m-tok-dot" }));
  const effText = CL?.moment?.effect ? String(CL.moment.effect) : "";
  const mEff = h("div", { class: "m-eff", "aria-hidden": "true" }, effText);
  root.append(head, h("div", { class: "in-body" }, wall, limit), svg, marker, mTok, mEff);

  // Geometry (after layout): chain arrows and the carry route.
  let route: { x: number; y: number }[] = [];
  let gateIdx = -1;
  // The red beam runs only through the gaps between the parts (a lead-in, then card to card), so it never crosses a word.
  let segs: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
  let segEnd: number[] = [];
  let segTotal = 0;
  let ringC = { x: 0, y: 0, r: 0 };
  let tokPts: { x: number; y: number }[] = [], tokIds: string[] = [], tokCum: number[] = [];
  // Layout boxes relative to the scene, without its zoom transform (offsets, not client rects).
  const rel = (el: HTMLElement) => {
    let x = 0, y = 0, cur: HTMLElement | null = el;
    while (cur && cur !== root) { x += cur.offsetLeft; y += cur.offsetTop; cur = cur.offsetParent as HTMLElement | null; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  function relayout() {
    if (!root.offsetWidth) return;
    svg.replaceChildren();
    const R = { width: root.offsetWidth, height: root.offsetHeight };
    svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`);
    svg.setAttribute("width", String(R.width)); svg.setAttribute("height", String(R.height));
    svg.append(s("defs", {}, s("marker", { id: "arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, s("path", { d: "M0 0 L10 5 L0 10 z", class: "arrow-head" }))));
    const boxes = world.chain.map((id) => rel(partEls[id]));
    segs = [];
    if (boxes[0]) segs.push({ a: { x: boxes[0].x - 22, y: boxes[0].y + boxes[0].h / 2 }, b: { x: boxes[0].x, y: boxes[0].y + boxes[0].h / 2 } });
    for (let i = 1; i < boxes.length; i++) {
      const a = boxes[i - 1], b = boxes[i];
      const sameRow = Math.abs(a.y - b.y) < 4;
      const p1 = sameRow ? { x: a.x + a.w, y: a.y + a.h / 2 } : { x: a.x + a.w / 2, y: a.y + a.h };
      const p2 = sameRow ? { x: b.x, y: b.y + b.h / 2 } : { x: b.x + b.w / 2, y: b.y };
      svg.append(s("line", { x1: p1.x + 3, y1: p1.y, x2: p2.x - 3, y2: p2.y, class: "chain-arrow", "data-i": i, "marker-end": "url(#arrow)" }));
      segs.push({ a: p1, b: p2 });
    }
    let acc = 0;
    segEnd = segs.map((g) => (acc += Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y)));
    segTotal = acc;
    svg.append(s("path", { class: "chain-hot", d: "", visibility: "hidden" }), s("circle", { class: "chain-comet", r: 9, cx: 0, cy: 0, visibility: "hidden" }));
    // Carry route: from outside the wall, up through the layers, into the entry, along the path.
    const w = rel(wall);
    const pts: { x: number; y: number }[] = [];
    const layerBoxes = world.layers.map((l) => rel(layerEls[l.id])).reverse();
    const start = layerBoxes[0] || boxes[0];
    if (start) pts.push({ x: w.x - 30, y: start.y + start.h / 2 });
    for (const b of layerBoxes) pts.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    for (const b of boxes) pts.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    route = pts;
    gateIdx = world.gate ? layerBoxes.length + world.chain.indexOf(world.gate) : -1;
    // The moment's way inside: from outside the wall into the entry, then along the parts of the path.
    const tp = CL ? world.climaxPath.filter((id) => partEls[id]) : [];
    const tb = (tp.length ? tp : world.chain).filter((id) => partEls[id]).map((id) => rel(partEls[id]));
    // The token rides the bottom edge of each part (no words there); the trail is clipped out of the boxes, so it never crosses a word.
    tokPts = tb.length ? [{ x: w.x - 30, y: tb[0].y + tb[0].h - 9 }, ...tb.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h - 9 }))] : [];
    if (CL && tb.length) {
      const lb = world.layers.map((l) => rel(layerEls[l.id]));
      const cp = [...tb, ...lb].map((b) => `M${b.x - 4} ${b.y - 4}h${b.w + 8}v${b.h + 8}h${-(b.w + 8)}z`).join("");
      svg.querySelector("defs")?.append(s("clipPath", { id: "gaps", "clip-rule": "evenodd" }, s("path", { "clip-rule": "evenodd", d: `M0 0H${R.width}V${R.height}H0z${cp}` })));
    }
    tokIds = (tp.length ? tp : world.chain).filter((id) => partEls[id]);
    tokCum = tokPts.map((_, i) => tokPts.slice(1, i + 1).reduce((a, q, j) => a + Math.hypot(q.x - tokPts[j].x, q.y - tokPts[j].y), 0));
    if (CL && tokPts.length > 1) svg.append(s("path", { class: "m-trail", d: "", visibility: "hidden", "clip-path": "url(#gaps)" }));
    const last = boxes[boxes.length - 1];
    if (last) {
      const c = { x: last.x + last.w / 2 - w.x, y: last.y + last.h / 2 - w.y };
      const r = Math.max(...[[0, 0], [w.w, 0], [0, w.h], [w.w, w.h]].map(([x, y]) => Math.hypot(x - c.x, y - c.y)));
      ringC = { ...c, r };
      ring.style.left = c.x - r + "px"; ring.style.top = c.y - r + "px";
      ring.style.width = ring.style.height = r * 2 + "px";
    }
  }

  const along = (pts: { x: number; y: number }[], f: number) => {
    if (pts.length < 2) return pts[0] || { x: 0, y: 0 };
    const L = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    let d = clamp01(f) * L.reduce((a, b) => a + b, 0);
    for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, d / L[i]) : 1; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k }; } d -= L[i]; }
    return pts[0];
  };

  // The polyline up to the fraction f of its length, with the end point.
  const upTo = (pts: { x: number; y: number }[], f: number) => {
    const L = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y)), total = L.reduce((a, b) => a + b, 0);
    let d = clamp01(f) * total;
    const out = [pts[0]];
    for (let i = 0; i < L.length; i++) {
      if (d >= L[i]) { out.push(pts[i + 1]); d -= L[i]; continue; }
      const k = L[i] ? d / L[i] : 1;
      out.push({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k });
      break;
    }
    return out;
  };

  // A point d along the beam's gap segments, and the path drawn up to it.
  const beamAt = (d: number) => {
    let path = "", x = 0, y = 0, left = d;
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i], len = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), k = len ? clamp01(left / len) : 1;
      x = g.a.x + (g.b.x - g.a.x) * k; y = g.a.y + (g.b.y - g.a.y) * k;
      path += `M${g.a.x.toFixed(1)} ${g.a.y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (left <= len) break;
      left -= len;
    }
    return { x, y, path };
  };
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const F = world.finding, C = CL ? null : world.carryOut;
  let lastKey = "";
  function update(f: Frame) {
    const blocked = f.fix && !!world.gate;
    const FT = f.sigAt;
    const sp = !CL && F && f.t >= FT ? (f.calm || f.still ? 1 : clamp01((f.t - FT) / world.sig)) : -1;
    // The proof is one moment: the red beam runs ENTRY -> PATH (sp .22-.72), then the wall is hit and STOPS HERE slams in (sp .72).
    // Every value below is a function of t, so a seek shows the same frame. Calm mode and 2x and up show the end state only.
    const gk = world.gate ? world.chain.indexOf(world.gate) : -1;
    const raw = sp < 0 ? -1 : f.calm || f.still ? 1 : (sp - 0.22) / 0.5;
    const stopAt = blocked && gk >= 0 && segTotal ? segEnd[gk] / segTotal : 1;
    const dist = raw < 0 ? -1 : smooth(clamp01(raw)) * stopAt * segTotal;
    // Cards the beam has reached (card k sits at the end of segment k).
    let litN = 0;
    if (dist >= 0) for (let k = 0; k < world.chain.length; k++) if (dist >= segEnd[k] - 0.5) litN = k + 1;
    const SLAM = 0.72;
    const mx = f.mx;
    // The moment: the token reaches the parts one by one; from the impact on the whole path stays lit (the story keeps what it learned).
    // With the fix on, the cause token stops at the gate part and no effect comes back (the moment kit sends none).
    const gi = blocked && world.gate ? tokIds.indexOf(world.gate) : -1, tokTot = tokCum[tokCum.length - 1] || 1;
    const tokF = mx.inC >= 0 ? smooth(clamp01(mx.inC)) * (gi >= 0 ? tokCum[gi + 1] / tokTot : 1) : -1;
    let mLit = 0;
    if (CL) {
      if (mx.impacted && !blocked) mLit = tokIds.length;
      else if (tokF >= 0) for (let k = 0; k < tokIds.length; k++) if (tokF * (tokCum[tokCum.length - 1] || 1) >= tokCum[k + 1] - 0.5) mLit = k + 1;
    }
    const key = [f.bi, f.sel, blocked, litN, Math.round(sp * 40), mLit, mx.impacted, mx.afterP > 0, Math.round(mx.iso * 20), mx.nodes.size, mx.tPart].join("|");
    if (key !== lastKey) {
      lastKey = key;
      const place = f.beat.place;
      for (const id of order) {
        const el = partEls[id];
        const k = world.chain.indexOf(id);
        toggle(el, "now", id === place);
        toggle(el, "sel", id === f.sel);
        toggle(el, "lit", k >= 0 && k < litN && !(blocked && k > gk));
        toggle(el, "cut", blocked && k > gk);
        toggle(el, "gate", blocked && id === world.gate);
      }
      for (const l of world.layers) toggle(layerEls[l.id], "sel", f.sel === "layer:" + l.id);
      svg.querySelectorAll(".chain-arrow").forEach((a) => {
        const i = +(a.getAttribute("data-i") || 0);
        toggle(a, "cut", blocked && i > gk);
        toggle(a, "lit", litN > i && !(blocked && i > gk));
      });
      if (CL) {
        const held = !blocked && mx.afterP > 0 && !!story.impact;
        for (const id of order) {
          const el = partEls[id], ti = tokIds.indexOf(id);
          toggle(el, "mfocus", ti >= 0 && mx.m !== null);
          toggle(el, "lit", ti >= 0 && ti < mLit);
          toggle(el, "struck", mx.impacted && id === mx.tPart && !blocked);
        }
        toggle(wall, "held", held);
        toggle(root, "iso", mx.iso > 0.01);
        reachEls.forEach((el) => toggle(el, "blast", mx.afterP > 0 && !blocked));
      }
      const hit = sp >= SLAM && !blocked;
      reachEls.forEach((el, i) => { toggle(el, "lit", !blocked && sp >= SLAM + 0.02 + (i / reachEls.length) * 0.2); toggle(el, "cut", blocked); });
      toggle(wall, "hit", hit);
      toggle(wall, "flash", hit && sp < SLAM + 0.16 && !f.calm && !f.still);
      if (limit) toggle(limit, "on", hit);
      toggle(root, "blocked", blocked);
    }
    root.style.setProperty("--iso", mx.iso.toFixed(3));
    // The wash that sweeps the wall first (while the camera dives in), then the beam itself.
    const beamP = sp < 0 || f.calm || f.still ? -1 : clamp01((sp - 0.04) / 0.3);
    beam.style.visibility = beamP >= 0 && beamP < 1 ? "inherit" : "hidden";
    if (beamP >= 0) beam.style.transform = `translateX(${(-15 + 130 * ease(beamP)).toFixed(1)}%)`;
    const hot = svg.querySelector(".chain-hot"), comet = svg.querySelector(".chain-comet");
    if (hot && comet && segTotal > 0) {
      const on = !f.calm && !f.still && raw >= 0 && raw < 1.2;
      if (on) {
        const at = beamAt(dist);
        hot.setAttribute("d", at.path);
        comet.setAttribute("cx", at.x.toFixed(1)); comet.setAttribute("cy", at.y.toFixed(1));
      }
      hot.setAttribute("visibility", on ? "inherit" : "hidden"); comet.setAttribute("visibility", on ? "inherit" : "hidden");
    }
    const rp = sp < 0 || blocked ? 0 : ease(clamp01((sp - SLAM + 0.05) / 0.28));
    ring.style.transform = `scale(${rp.toFixed(3)})`;
    toggle(ring, "settled", sp >= 1);

    // The moment's token ENTRY -> PATH -> PATH, the trail behind it and the effect pill coming back.
    const trailEl = svg.querySelector(".m-trail");
    if (CL && tokPts.length > 1 && tokF >= 0) {
      const pts = upTo(tokPts, tokF), at = pts[pts.length - 1];
      mTok.style.visibility = "inherit"; mTok.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      trailEl?.setAttribute("d", pts.map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join(" ")); trailEl?.setAttribute("visibility", "inherit");
    } else { mTok.style.visibility = "hidden"; trailEl?.setAttribute("visibility", "hidden"); }
    if (CL && tokPts.length > 1 && mx.inE >= 0 && effText) {
      const at = along(tokPts, 1 - smooth(clamp01(mx.inE)));
      mEff.style.visibility = "inherit"; const hw = mEff.offsetWidth / 2 + 8, ex = Math.max(hw, Math.min(root.offsetWidth - hw, at.x)); // the pill stays inside the picture
      mEff.style.transform = `translate(${ex.toFixed(1)}px, ${(at.y + 24).toFixed(1)}px)`;
    } else mEff.style.visibility = "hidden";

    // The carried word (for example a marker): out on the try, back on the proof.
    if (C && route.length > 1 && !CL) {
      const outEnd = C.t + Math.min(6, Math.max(1, ((F ? F.t : C.t + 8) - C.t) * 0.7));
      const stop = blocked && gateIdx >= 0 ? gateIdx / (route.length - 1) : 1;
      let pos = -1, back = false;
      if (f.t >= C.t && f.t < outEnd) pos = f.calm ? stop : ease((f.t - C.t) / (outEnd - C.t)) * stop;
      else if (f.t >= outEnd && (!F || f.t < FT)) pos = stop;
      else if (F && f.t >= FT && f.t < FT + 2.5 && !blocked) { back = true; pos = f.calm ? 0 : 1 - ease((f.t - FT) / 2); }
      else if (F && f.t >= FT && f.t < FT + 2.5 && blocked) pos = stop;
      // Moving: a pill on the route. Resting: a status line inside the part, so it never covers words.
      const restId = blocked ? world.gate : world.chain[world.chain.length - 1];
      const resting = pos >= stop - 0.001 && !!restId;
      const after = F ? (story.stages.find((x: any) => x.t > F.t)?.t ?? F.t + 12) : 0;
      let status = "";
      if (resting && !back) status = blocked ? `${C.carry}: stopped here` : `${C.carry} is here`;
      if (F && f.t >= FT && f.t < after) status = blocked ? `${C.carry}: stopped here` : `${F.carry || C.carry} came back`;
      if (pos >= 0 && !resting && !(F && f.t >= FT)) {
        const at = along(route.slice(0, Math.max(2, Math.ceil(stop * (route.length - 1)) + 1)), stop ? pos / stop : 0);
        marker.style.visibility = "inherit";
        marker.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
        setText(marker.firstChild as Element, C.carry);
      } else marker.style.visibility = "hidden";
      for (const id of world.chain) {
        const el = partEls[id].querySelector(".p-carry")!;
        const on = !!status && id === restId;
        toggle(el, "on", on);
        if (on) { setText(el, status); toggle(el, "back", !blocked && !!F && f.t >= FT); toggle(el, "stopped", blocked); }
      }
    } else marker.style.visibility = "hidden";
  }

  return { update, relayout };
}
