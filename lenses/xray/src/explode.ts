// The exploded view: the signature of the X-ray. At the impact the target box pulls apart into its layers in 3D, like a technical
// drawing; the cause token drops through the layers to the one that broke, runs ENTRY -> PATH -> PATH on its parts, and that layer glows.
// A box with no layers is drawn as one slab with its parts on it. Any place with layers or parts works; nothing here knows a story.
//
// Everything is a function of the MFrame (so of t): a seek and a play look the same. The 3D is a small projection of my own (a yaw and
// an elevation, no CSS 3D), so the words stay upright and can be placed: no label is drawn over another.
import type { World } from "./model";
import type { Frame } from "./map";
import { clamp01, itemOk, failingAt } from "./model";
import { s, toggle, measure, FONT } from "./dom";

const RAD = Math.PI / 180;
const GAP = 190, THICK = 14, LIFT = 30; // design units: gap between slabs, thickness, parts lift
const TITLE_RES = 124; // px kept clear above the opened stack: the moment's title sits there (its text starts 48 px from the top), never across a layer
const CW = 176, CH = 50, CT = 9; // card width, depth, thickness
const F_NAME = `700 17px ${FONT}`, F_CARD = `700 15px ${FONT}`, F_TAG = `700 14.5px ${FONT}`;
const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };

type P3 = { x: number; y: number; z: number };
type P2 = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
interface Card { id: string; name: string; tag: string; x: number; y: number }

const num = (v: number) => v.toFixed(1);
const poly = (pts: P2[]) => pts.map((p) => num(p.x) + "," + num(p.y)).join(" ");
const place = (g: Element, r: Rect, text: Element, ty: number) => {
  const rr = g.querySelector("rect")!;
  rr.setAttribute("x", num(r.x)); rr.setAttribute("y", num(r.y)); rr.setAttribute("width", num(r.w)); rr.setAttribute("height", num(r.h));
  text.setAttribute("x", num(r.x + r.w / 2)); text.setAttribute("y", num(r.y + ty));
};
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const pad = (r: Rect, k: number): Rect => ({ x: r.x - k, y: r.y - k, w: r.w + 2 * k, h: r.h + 2 * k });

export interface Exploded { update(f: Frame, show: boolean): void; relayout(): void; on: boolean; clearTop: number }

export function buildExplode(world: World, root: HTMLElement): Exploded {
  const { places } = world;
  const focus = world.focus ? places[world.focus] : null;
  const CL = world.climax;
  root.replaceChildren();
  if (!focus || !CL) return { update() {}, relayout() {}, on: false, clearTop: 0 };

  // ---- what is drawn: slabs (the layers, or the box itself) and the parts on the one that broke ----
  const target = String(CL.moment.target);
  const targetPart = places[target]?.kind === "part" ? target : null;
  const pathParts: string[] = world.climaxPath.filter((id) => places[id]?.kind === "part" && world.parts.includes(id));
  const layers: any[] = world.layers;
  // The layer that broke: the part's own `layer`, else the layer named in the box's software, else the first one listed.
  let brokenLayer = 0;
  if (layers.length) {
    const own = (targetPart && places[targetPart]?.layer) || null;
    const words = String(focus.software || focus.service || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const byOwn = own ? layers.findIndex((l) => l.id === own) : -1;
    const byWord = layers.findIndex((l) => words.some((w) => String(l.name).toLowerCase().includes(w)));
    brokenLayer = byOwn >= 0 ? byOwn : byWord >= 0 ? byWord : 0;
  }
  // Parts: every part on the path first, in path order (front row), then the others (back rows). Only the unrelated ones are trimmed (to fill six):
  // a part the token must reach, the struck part and the fix gate are never dropped, however long the path is.
  const must = [...pathParts, ...[targetPart, world.gate].filter((id): id is string => !!id && world.parts.includes(id) && !pathParts.includes(id))];
  const order = [...must, ...world.parts.filter((p) => !must.includes(p))].slice(0, Math.max(6, must.length));
  const cards: Card[] = order.map((id, i) => {
    const row = Math.floor(i / 3), col = i % 3, inRow = Math.min(3, order.length - row * 3);
    const p = places[id];
    return { id, name: String(p.name), tag: p.hit === "entry" ? "Entry" : pathParts.includes(id) ? "Path" : "", x: (col - (inRow - 1) / 2) * 200, y: -42 + row * 76 };
  });
  // The slab is as big as its parts need (a box with two parts is a small slab, not an empty one).
  // With items (the requests that fail) a strip under the cards holds their dots.
  const items = world.items && world.items.node === world.focus ? world.items : null;
  const dotY = Math.min(...cards.map((c) => c.y - CH / 2)) - 28; // the front strip of the slab (a larger y is the back), so the dots never sit under a card
  const SW = Math.max((Math.min(3, order.length) - 1) * 200 + CW + 70, items ? items.total * 24 + 80 : 0), SH = Math.max(Math.ceil(order.length / 3 - 1) * 76 + CH + 70, items ? 2 * (-dotY + 24) : 0);
  // A request meets the outside layers first and the application last: the stack reads in that order, top to bottom.
  // A box with no layers of its own still opens into what the story says about it: its server address, its service, the box itself, and last the
  // layer the parts sit on, named by the parts' own names ("Release 2.4 / 2.3"). Nothing here is invented: every name is a field of the story.
  const addr = focus.ip ? `${focus.ip}${focus.port ? ":" + focus.port : ""}` : "";
  const partsName = order.slice(0, 3).map((id) => String(places[id].name)).join(" / ");
  const derived = [addr ? `Server ${addr}` : "", focus.service ? String(focus.service) : "", String(focus.name), order.length > 1 ? partsName : ""].filter((v, i, a) => !!v && a.indexOf(v) === i);
  const slabs = layers.length
    ? layers.map((l, i) => ({ name: String(l.name), broken: i === brokenLayer })).reverse()
    : derived.length > 1 ? derived.map((name, i) => ({ name, broken: i === derived.length - 1 }))
    : [{ name: String(focus.name), broken: true }];
  const nSlab = slabs.length, bIdx = slabs.findIndex((x) => x.broken);
  const cardOf = (id: string | null) => cards.find((c) => c.id === id);
  const route = pathParts.map(cardOf).filter(Boolean) as Card[];
  const gateIdx = world.gate ? route.findIndex((c) => c.id === world.gate) : -1;
  const first = route[0] || cards[0];
  if (!first) return { update() {}, relayout() {}, on: false, clearTop: 0 };

  // ---- DOM ----
  const svg = s("svg", { class: "xv", "aria-hidden": "true" }) as SVGSVGElement;
  svg.append(s("defs", {}, s("pattern", { id: "xv-hatch", width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(35)" }, s("line", { x1: 0, y1: 0, x2: 0, y2: 9, class: "xv-hatch" }))));
  const gShaft = s("path", { class: "xv-shaft" }), gSlabs = s("g"), gTop = s("g");
  svg.append(gShaft, gSlabs, gTop);
  root.append(svg);

  const slabEls = slabs.map((sl) => {
    const g = s("g", { class: "xv-slab" + (sl.broken ? " broken" : "") });
    const face = s("polygon", { class: "xv-face" }), hatch = s("polygon", { class: "xv-hatch-fill", fill: "url(#xv-hatch)" });
    const front = s("polygon", { class: "xv-side" }), right = s("polygon", { class: "xv-side r" }), glow = s("polygon", { class: "xv-glow" });
    g.append(front, right, face, hatch, glow);
    gSlabs.append(g);
    // The callout: the layer's name, left of the stack, with a leader line (technical-drawing style).
    const tw = Math.min(measure(sl.name, F_NAME), 260);
    const leader = s("line", { class: "xv-leader" });
    const text = s("text", { class: "xv-cname", "text-anchor": "middle" }, sl.name);
    const co = s("g", { class: "xv-callout" + (sl.broken ? " broken" : ""), "data-wow": "label" }, s("rect", { class: "xv-cplate", rx: 8 }), text);
    gTop.append(leader, co);
    return { g, face, hatch, front, right, glow, co, leader, text, tw };
  });

  const cardEls = cards.map((c) => {
    const g = s("g", { class: "xv-card" + (c.tag ? " on-path" : " other") });
    const top = s("polygon", { class: "xv-ctop" }), side = s("polygon", { class: "xv-cside" }), glow = s("polygon", { class: "xv-cglow" });
    g.append(side, top, glow);
    const text = s("text", { class: "xv-ctext", "text-anchor": "middle" }, c.name);
    const label = s("g", { class: "xv-clabel", "data-wow": "label" }, s("rect", { class: "xv-lplate", rx: 6 }), text);
    const ttext = c.tag ? s("text", { class: "xv-ttext", "text-anchor": "middle" }, c.tag) : null;
    const tag = ttext ? s("g", { class: "xv-tag", "data-wow": "label" }, s("rect", { class: "xv-tplate", rx: 6 }), ttext) : null;
    gTop.append(g, label);
    if (tag) gTop.append(tag);
    return { c, g, top, side, glow, label, text, tag, ttext };
  });
  // The items on the layer that broke: one dot each (grey, red from the impact, green one by one at the rescue) and one label. Real counts only.
  const DS = 24; // design units between two dots
  const dotEls = items ? Array.from({ length: items.total }, () => s("circle", { class: "xv-dot" })) : [];
  const dotText = items ? s("text", { class: "xv-ctext xv-dtext", "text-anchor": "middle" }, "") : null;
  const dotLabel = items ? s("g", { class: "xv-clabel xv-dlabel", "data-wow": "label" }, s("rect", { class: "xv-lplate", rx: 6 }), dotText!) : null;
  if (items) gTop.append(...dotEls, dotLabel!);
  let dotWords = "";
  const gateText = s("text", { class: "xv-gtext", "text-anchor": "middle" }, "Fix stops it here");
  const gateTag = s("g", { class: "xv-gate", "data-wow": "label" }, s("rect", { class: "xv-gplate", rx: 6 }), gateText);
  const shock = s("polygon", { class: "xv-shock" }), trail = s("path", { class: "xv-trail" });
  const tok = s("g", { class: "xv-tok" }, s("circle", { r: 22, class: "xv-halo" }), s("circle", { r: 9, class: "xv-core" }));
  const effText = CL.moment?.effect ? String(CL.moment.effect) : "";
  const effW = effText ? measure(effText, F_CARD) + 26 : 0;
  const effTxt = s("text", { class: "xv-etext", y: 5, "text-anchor": "middle" }, effText);
  const eff = s("g", { class: "xv-eff", "data-wow": "label" }, s("rect", { class: "xv-eplate", x: -effW / 2, y: -14, width: effW, height: 28, rx: 14 }), effTxt);
  gTop.append(gateTag, shock, trail, tok, eff);
  for (const el of [gateTag, shock, trail, tok, eff]) el.style.visibility = "hidden";

  // ---- layout and projection ----
  let W = 0, Hh = 0, S = 1, ox = 0, oy = 0, K = 1, AX = 0, AY = 0, midY = 0;
  const YAW = -26, EL = 42; // degrees: the pose when fully open; the camera comes to it from straight above
  function project(p: P3, yaw: number, el: number): P2 {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const x1 = p.x * cy - p.y * sy, y1 = p.x * sy + p.y * cy;
    const k = S * K; // a closed box is drawn larger, so the first frames of the dive are never a small, near-empty slab
    return { x: AX + k * x1, y: AY + k * (-p.z * Math.cos(el) - y1 * Math.sin(el)) };
  }
  const zOf = (i: number, open: number) => (nSlab - 1 - i) * GAP * open;
  function relayout() {
    W = root.clientWidth; Hh = root.clientHeight;
    if (!W || !Hh) return;
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("width", String(W)); svg.setAttribute("height", String(Hh));
    // Scale and centre so the whole opened drawing (slabs, callouts, the token's lead-in) fits the stage with some air.
    S = 1; ox = 0; oy = 0; K = 1; AX = 0; AY = 0;
    const pts: P2[] = [];
    for (let i = 0; i < nSlab; i++) for (const [x, y] of [[-SW / 2, -SH / 2], [SW / 2, -SH / 2], [SW / 2, SH / 2], [-SW / 2, SH / 2]]) for (const dz of [0, -THICK]) pts.push(project({ x, y, z: zOf(i, 1) + dz }, YAW * RAD, EL * RAD));
    pts.push(project({ x: -SW / 2 - 130, y: first.y, z: zOf(0, 1) + 74 }, YAW * RAD, EL * RAD), project({ x: 0, y: 0, z: zOf(0, 1) + LIFT + 60 }, YAW * RAD, EL * RAD));
    const x0 = Math.min(...pts.map((p) => p.x)) - 40 - Math.max(...slabEls.map((e) => e.tw), 0), x1 = Math.max(...pts.map((p) => p.x)) + 20;
    const y0 = Math.min(...pts.map((p) => p.y)) - 30, y1 = Math.max(...pts.map((p) => p.y)) + 34;
    const R = CL.moment?.title ? TITLE_RES : 0;
    S = Math.min(1.3, (W - 40) / (x1 - x0), (Hh - 30 - R) / (y1 - y0));
    ox = W / 2 - S * ((x0 + x1) / 2); oy = R + (Hh - R) / 2 - S * ((y0 + y1) / 2); midY = R + (Hh - R) / 2; AX = ox; AY = oy;
  }

  const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  function along(pts: P3[], f: number): P3[] { // the polyline up to the share f of its length, ending in the exact point
    const L = pts.slice(1).map((p, i) => dist(p, pts[i])), tot = L.reduce((a, b) => a + b, 0) || 1;
    let d = clamp01(f) * tot;
    for (let i = 0; i < L.length; i++) {
      if (d <= L[i] || i === L.length - 1) {
        const k = L[i] ? Math.min(1, d / L[i]) : 1;
        return [...pts.slice(0, i + 1), { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k, z: pts[i].z + (pts[i + 1].z - pts[i].z) * k }];
      }
      d -= L[i];
    }
    return [pts[0]];
  }

  function update(f: Frame, show: boolean) {
    const mx = f.mx;
    if (!show || !W) return;
    const open = mx.open, blocked = mx.blocked, struck = mx.struck;
    K = 1 + 0.9 * (1 - open); AX = W / 2 + (ox - W / 2) * open; AY = midY + (oy - midY) * open; // a closed box sits in the middle of the stage and settles into the opened drawing
    const yaw = (-14 + (YAW + 14) * mx.orbit) * RAD, el = (90 - (90 - EL) * open) * RAD;
    const P = (p: P3) => project(p, yaw, el);
    const z = (i: number) => zOf(i, open);
    const hw = SW / 2, hd = SH / 2, zb = z(bIdx), lift = LIFT * open;
    const corners = (zi: number) => [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => P({ x, y, z: zi }));

    // The cause's 3D route: in from the left above the stack, down the shaft to the broken layer, then along its parts.
    // With the fix on it ends at the gate part.
    const zTop = z(0) + 74, zOn = zb + lift + CT + 14;
    const list = blocked && gateIdx >= 0 ? route.slice(0, gateIdx + 1) : route.length ? route : [first];
    const R: P3[] = [{ x: -hw - 130, y: first.y, z: zTop }, { x: first.x, y: first.y, z: zTop }, { x: first.x, y: first.y, z: zOn }, ...list.slice(1).map((c) => ({ x: c.x, y: c.y, z: zOn }))];
    const seg = R.slice(1).map((p, i) => dist(p, R[i])), total = seg.reduce((a, b) => a + b, 0) || 1;
    const dropEnd = (seg[0] || 0) + (seg[1] || 0); // the lead-in and the drop: the token is then on the first card (a one-part route has no seg[2])
    const tokF = mx.inC >= 0 ? smooth(mx.inC) : mx.impacted && mx.open > 0 ? 1 : -1;
    const reached = tokF * total;
    const cut = tokF >= 0 ? along(R, tokF) : [];
    const tokPt = cut.length ? cut[cut.length - 1] : null;

    // The shaft the token falls down, once the box is open.
    const s0 = P({ x: first.x, y: first.y, z: zTop }), s1 = P({ x: first.x, y: first.y, z: zb });
    gShaft.setAttribute("d", `M${num(s0.x)} ${num(s0.y)}L${num(s1.x)} ${num(s1.y)}`);
    gShaft.style.opacity = (clamp01((open - 0.4) / 0.4) * 0.6).toFixed(2);

    // Slabs: the lowest first, so a higher one covers it. The callouts fade in once the gaps are wide enough to hold them.
    const obstacles: Rect[] = [], calls: { e: (typeof slabEls)[number]; r: Rect; ey: number }[] = [], cardBoxes: Rect[] = [];
    const callOn = clamp01((open - 0.6) / 0.3);
    slabs.map((_, i) => i).sort((a, b) => z(a) - z(b)).forEach((i) => gSlabs.append(slabEls[i].g));
    slabs.forEach((sl, i) => {
      const e = slabEls[i], zi = z(i), c = corners(zi), cb = corners(zi - THICK);
      for (const p of [e.face, e.hatch, e.glow]) p.setAttribute("points", poly(c));
      e.front.setAttribute("points", poly([c[3], c[2], cb[2], cb[3]])); e.right.setAttribute("points", poly([c[1], c[2], cb[2], cb[1]]));
      toggle(e.g, "pierced", !!tokPt && reached < dropEnd && Math.abs(tokPt.z - zi) < 40 && !sl.broken); // the layer the token is crossing right now
      toggle(e.g, "struck", sl.broken && struck);
      e.g.style.setProperty("--hit", (sl.broken ? mx.hit : 0).toFixed(3));
      const edge = P({ x: -hw, y: 0, z: zi - THICK / 2 }), bh = 30, rx = edge.x - 56, r: Rect = { x: rx - e.tw - 22, y: edge.y - bh / 2, w: e.tw + 22, h: bh };
      e.leader.setAttribute("x1", num(edge.x - 4)); e.leader.setAttribute("y1", num(edge.y)); e.leader.setAttribute("x2", num(rx + 2)); e.leader.setAttribute("y2", num(edge.y));
      place(e.co, r, e.text, 21); calls.push({ e, r, ey: edge.y });
      const vis = callOn > 0.15 ? "inherit" : "hidden";
      e.co.style.visibility = vis; e.leader.style.visibility = vis; e.co.style.opacity = callOn.toFixed(2); e.leader.style.opacity = (callOn * 0.7).toFixed(2);
      obstacles.push(r);
    });

    // Cards on the layer that broke, lifted off it as the box opens. Lit as the token reaches them.
    const cardsOn = 1, cvis = "inherit"; // the parts are on the box from the first frame of the dive: never a bare slab
    const rects: Record<string, Rect> = {};
    cardEls.forEach((e) => {
      const c = e.c, x0 = c.x - CW / 2, x1 = c.x + CW / 2, y0 = c.y - CH / 2, y1 = c.y + CH / 2, zt = zb + lift + CT;
      const quad = (zz: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P({ x, y, z: zz }));
      const t = quad(zt), b = quad(zb + lift);
      e.top.setAttribute("points", poly(t)); e.glow.setAttribute("points", poly(t)); e.side.setAttribute("points", poly([t[3], t[2], b[2], b[3]]));
      const ctr = P({ x: c.x, y: c.y, z: zt }), lw = measure(c.name, F_CARD) + 16, lr: Rect = { x: ctr.x - lw / 2, y: ctr.y - 11, w: lw, h: 22 };
      place(e.label, lr, e.text, 16); obstacles.push(lr); cardBoxes.push(lr); rects[c.id] = lr;
      if (e.tag && e.ttext) { const tw = measure(c.tag, F_TAG) + 14, r: Rect = { x: lr.x - tw - 4, y: lr.y - 1, w: tw, h: 24 }; place(e.tag, r, e.ttext, 17.5); obstacles.push(r); cardBoxes.push(r); } // the tag sits just left of the part's name
      const k = route.findIndex((q) => q.id === c.id), cut2 = blocked && gateIdx >= 0 && k > gateIdx;
      const at0 = k < 0 ? Infinity : dropEnd + seg.slice(2, 2 + k).reduce((a, q) => a + (q || 0), 0) - 0.5; // the length of route at which the token is on this card
      const at = Number.isFinite(at0) || at0 === Infinity ? at0 : Infinity; // never NaN
      const lit = k >= 0 && !cut2 && reached >= at;
      const isT = c.id === mx.tPart;
      for (const el of [e.g, e.label, ...(e.tag ? [e.tag] : [])]) { (el as SVGElement).style.opacity = cardsOn.toFixed(2); (el as SVGElement).style.visibility = cvis; }
      toggle(e.g, "lit", lit); toggle(e.g, "cut", cut2); toggle(e.g, "gate", blocked && k === gateIdx && k >= 0); toggle(e.g, "struck", struck && isT);
      e.g.style.setProperty("--hit", (isT && !blocked ? mx.hit : 0).toFixed(3));
      toggle(e.label, "lit", lit); toggle(e.label, "struck", struck && isT);
    });

    // A callout never sits on a part's name or tag: when the cards reach out to its side, it steps left of them (its leader stretches with it).
    for (const k of calls) {
      let x = k.r.x; const hits = cardBoxes.filter((b) => hit(pad({ ...k.r, x }, 3), b));
      if (hits.length) x = Math.min(x, ...hits.map((b) => b.x - k.r.w - 10));
      if (x !== k.r.x) { const r = { ...k.r, x }; place(k.e.co, r, k.e.text, 21); k.e.leader.setAttribute("x2", num(x + r.w + 2)); obstacles.push(r); }
    }

    // The items: on the broken layer, lifted with the cards. Grey until the impact, red from it, green at the rescue.
    if (items && dotText && dotLabel) {
      const zt = zb + lift + CT, k = S * K, show2 = clamp01((open - 0.4) / 0.4);
      dotEls.forEach((el, i) => {
        const p = P({ x: (i - (items.total - 1) / 2) * DS, y: dotY, z: zt }), st = itemOk(world, i, f.t) ? "ok" : i < items.bad && mx.impacted ? "bad" : "";
        el.setAttribute("cx", num(p.x)); el.setAttribute("cy", num(p.y)); el.setAttribute("r", num(Math.max(4, 6.5 * k)));
        const cls = "xv-dot" + (st ? " " + st : ""); if (el.getAttribute("class") !== cls) el.setAttribute("class", cls);
        el.style.opacity = show2.toFixed(2); el.style.visibility = show2 > 0.02 ? "inherit" : "hidden";
      });
      const fl = failingAt(world, f.t), words = mx.impacted ? (fl > 0 ? `${fl} of ${items.total} ${items.label} fail` : "errors 0") : `${items.total} ${items.label}`;
      if (words !== dotWords) { dotWords = words; dotText.textContent = words; }
      const c0 = P({ x: 0, y: dotY, z: zt }), lw = measure(words, F_CARD) + 18, lr: Rect = { x: c0.x - lw / 2, y: c0.y + 14, w: lw, h: 24 };
      place(dotLabel, lr, dotText, 17); obstacles.push(lr);
      toggle(dotLabel, "struck", mx.impacted && fl > 0);
      dotLabel.style.opacity = show2.toFixed(2); dotLabel.style.visibility = show2 > 0.02 ? "inherit" : "hidden";
    }

    // With the fix on, a word under the gate card says where it stopped.
    const gc = blocked && gateIdx >= 0 && mx.impacted ? rects[route[gateIdx].id] : null;
    if (gc && cardsOn > 0.5) {
      // Below the gate card, else above, right or left: the first spot that covers none of the other labels (the one covering the fewest if all do).
      const gw = measure("Fix stops it here", F_TAG) + 18, cx = gc.x + gc.w / 2, cy = gc.y + gc.h / 2;
      const spots: Rect[] = [{ x: cx - gw / 2, y: gc.y + gc.h + 20, w: gw, h: 24 }, { x: cx - gw / 2, y: gc.y - 42, w: gw, h: 24 }, { x: gc.x + gc.w + 12, y: cy - 11, w: gw, h: 24 }, { x: gc.x - gw - 12, y: cy - 11, w: gw, h: 24 }];
      for (let dy = 44; dy <= 120; dy += 22) spots.push({ x: cx - gw / 2, y: gc.y + gc.h + dy, w: gw, h: 24 }, { x: cx - gw / 2, y: gc.y - 20 - dy, w: gw, h: 24 });
      const others = obstacles.filter((o) => o !== gc);
      let best = spots[0], bv = Infinity;
      for (const r of spots) { const v = others.filter((o) => hit(r, pad(o, 3))).length + (r.x < 4 || r.x + r.w > W - 4 || r.y < 4 || r.y + r.h > Hh - 4 ? 5 : 0); if (v < bv) { bv = v; best = r; if (v === 0) break; } }
      place(gateTag, best, gateText, 17.5); gateTag.style.visibility = "inherit"; obstacles.push(best);
    } else gateTag.style.visibility = "hidden";

    // The ring at the impact: it spreads over the layer that broke, from the struck part.
    const tc = cardOf(mx.tPart) || route[route.length - 1] || cards[0];
    if (mx.shock >= 0 && !blocked && tc) {
      const r = 20 + 360 * smooth(mx.shock), ring: P2[] = [];
      for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; ring.push(P({ x: tc.x + r * Math.cos(a), y: tc.y + r * 0.55 * Math.sin(a), z: zb + lift + CT })); }
      shock.setAttribute("points", poly(ring)); shock.style.opacity = (0.85 * (1 - mx.shock)).toFixed(2); shock.style.visibility = "inherit";
    } else shock.style.visibility = "hidden";

    // The token and its trail.
    if (tokPt) {
      const at = P(tokPt);
      tok.setAttribute("transform", `translate(${num(at.x)} ${num(at.y)})`); tok.style.visibility = "inherit";
      trail.setAttribute("d", cut.map((q) => P(q)).map((q, i) => (i ? "L" : "M") + num(q.x) + " " + num(q.y)).join(" ")); trail.style.visibility = "inherit";
    } else { tok.style.visibility = "hidden"; trail.style.visibility = "hidden"; }

    // The effect comes back the same way in reverse: out along the parts, up the shaft. Its pill keeps clear of every label.
    if (mx.inE >= 0 && effText && !blocked) {
      const back = along(R.slice().reverse(), smooth(mx.inE)), a = P(back[back.length - 1]);
      // The nearest free spot to the head of the effect; if the picture is crowded, the one that covers the fewest labels.
      let best = { x: a.x, y: a.y - 34 }, bestV = Infinity, bestD = Infinity;
      for (let dy = -150; dy <= 150; dy += 16) for (let dx = -360; dx <= 360; dx += 30) {
        const r: Rect = { x: a.x + dx - effW / 2, y: a.y + dy - 15, w: effW, h: 30 };
        if (r.x < 6 || r.x + r.w > W - 6 || r.y < 6 || r.y + r.h > Hh - 6) continue;
        const v = obstacles.filter((o) => hit(r, pad(o, 4))).length, dd = Math.hypot(dx, dy + 34);
        if (v < bestV || (v === bestV && dd < bestD)) { bestV = v; bestD = dd; best = { x: a.x + dx, y: a.y + dy }; }
      }
      eff.setAttribute("transform", `translate(${num(best.x)} ${num(best.y)})`); eff.style.visibility = "inherit";
    } else eff.style.visibility = "hidden";
  }

  return { update, relayout, on: true, clearTop: TITLE_RES };
}
