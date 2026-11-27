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
  root.append(head, h("div", { class: "in-body" }, wall, limit), svg, marker);

  // Geometry (after layout): chain arrows and the carry route.
  let route: { x: number; y: number }[] = [];
  let gateIdx = -1;
  let chainPts: { x: number; y: number }[] = [];
  let ringC = { x: 0, y: 0, r: 0 };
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
    chainPts = boxes.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }));
    for (let i = 1; i < boxes.length; i++) {
      const a = boxes[i - 1], b = boxes[i];
      const sameRow = Math.abs(a.y - b.y) < 4;
      const p1 = sameRow ? { x: a.x + a.w, y: a.y + a.h / 2 } : { x: a.x + a.w / 2, y: a.y + a.h };
      const p2 = sameRow ? { x: b.x, y: b.y + b.h / 2 } : { x: b.x + b.w / 2, y: b.y };
      svg.append(s("line", { x1: p1.x + 3, y1: p1.y, x2: p2.x - 3, y2: p2.y, class: "chain-arrow", "data-i": i, "marker-end": "url(#arrow)" }));
    }
    svg.append(s("polyline", { class: "chain-hot", points: "", visibility: "hidden" }), s("circle", { class: "chain-comet", r: 9, cx: 0, cy: 0, visibility: "hidden" }));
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

  const F = world.finding, C = world.carryOut;
  let lastKey = "";
  function update(f: Frame) {
    const blocked = f.fix && !!world.gate;
    const FT = f.sigAt;
    const sp = F && f.t >= FT ? (f.calm || f.still ? 1 : clamp01((f.t - FT) / world.sig)) : -1;
    const key = [f.bi, f.sel, blocked, Math.round(sp * 20)].join("|");
    if (key !== lastKey) {
      lastKey = key;
      const place = f.beat.place;
      for (const id of order) {
        const el = partEls[id];
        const k = world.chain.indexOf(id);
        toggle(el, "now", id === place);
        toggle(el, "sel", id === f.sel);
        toggle(el, "lit", sp >= 0 && k >= 0 && sp >= 0.1 + k * 0.1 && !(blocked && k > world.chain.indexOf(world.gate!)));
        toggle(el, "cut", blocked && k > world.chain.indexOf(world.gate!));
        toggle(el, "gate", blocked && id === world.gate);
      }
      for (const l of world.layers) toggle(layerEls[l.id], "sel", f.sel === "layer:" + l.id);
      svg.querySelectorAll(".chain-arrow").forEach((a) => {
        const i = +(a.getAttribute("data-i") || 0);
        const g = world.gate ? world.chain.indexOf(world.gate) : 99;
        toggle(a, "cut", blocked && i > g);
        toggle(a, "lit", sp >= 0.1 + i * 0.1 && !(blocked && i > g));
      });
      const hit = sp >= 0.6 && !blocked;
      reachEls.forEach((el, i) => { toggle(el, "lit", !blocked && sp >= 0.45 + i * 0.08); toggle(el, "cut", blocked); });
      toggle(wall, "hit", hit);
      toggle(wall, "flash", hit && sp < 0.85 && !f.calm && !f.still);
      if (limit) toggle(limit, "on", hit);
      toggle(root, "blocked", blocked);
    }
    // Beam and ring: functions of t, so a scrub shows the same frame.
    const beamP = sp < 0 ? -1 : clamp01(sp / 0.45);
    beam.style.visibility = beamP >= 0 && beamP < 1 ? "inherit" : "hidden";
    if (beamP >= 0) beam.style.transform = `translateX(${(-15 + 130 * ease(beamP)).toFixed(1)}%)`;
    // The proof runs down the chain: a red comet from the entry along the path, a hot line behind it.
    const hot = svg.querySelector(".chain-hot"), comet = svg.querySelector(".chain-comet");
    if (hot && comet && chainPts.length > 1) {
      const cp = sp < 0 || f.calm || f.still ? -1 : clamp01((sp - 0.05) / 0.5);
      const stopAt = blocked && gateIdx >= 0 ? (world.chain.indexOf(world.gate!)) / (chainPts.length - 1) : 1;
      const on = cp >= 0 && cp < 1;
      if (on) {
        const k = ease(cp) * stopAt;
        const at = along(chainPts, k);
        const upto = chainPts.slice(0, Math.floor(k * (chainPts.length - 1)) + 1);
        hot.setAttribute("points", [...upto, at].map((u) => u.x.toFixed(1) + "," + u.y.toFixed(1)).join(" "));
        comet.setAttribute("cx", at.x.toFixed(1)); comet.setAttribute("cy", at.y.toFixed(1));
      }
      hot.setAttribute("visibility", on ? "inherit" : "hidden"); comet.setAttribute("visibility", on ? "inherit" : "hidden");
    }
    const rp = sp < 0 || blocked ? 0 : ease(clamp01((sp - 0.25) / 0.5));
    ring.style.transform = `scale(${rp.toFixed(3)})`;
    toggle(ring, "settled", sp >= 1);

    // The carried word (for example a marker): out on the try, back on the proof.
    if (C && route.length > 1) {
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
