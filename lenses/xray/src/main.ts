import "./style.css";
import { loadStory, storyPathFrom, stateAt, createPlayer, mountControls, exposeLens, prefersCalm, pulsesAt } from "./contract";
import { buildWorld, fmt, clamp01 } from "./model";
import type { World } from "./model";
import { buildMap } from "./map";
import type { Frame } from "./map";
import { buildInside } from "./inside";
import { buildExplode } from "./explode";
import { buildWhy, outcomeCard } from "./why";
import { momentFrame } from "./moment";
import { h, setText, toggle } from "./dom";

const DEPTHS = [
  { name: "Story", hint: "Who does what, step by step" },
  { name: "Connections", hint: "How the places connect" },
  { name: "Parts", hint: "What is inside, and what is touched" },
  { name: "Why it matters", hint: "Why it matters, and the fix" },
];
const app = document.getElementById("app")!;
const params = new URLSearchParams(location.search);

function readTheme(): "light" | "dark" { try { return localStorage.getItem("xray-theme") === "dark" ? "dark" : "light"; } catch { return "light"; } }
function saveTheme(v: string) { try { localStorage.setItem("xray-theme", v); } catch { /* private mode: not remembered */ } }

Promise.resolve().then(() => loadStory(storyPathFrom(location.search))).then(start, (err: Error) => {
  app.replaceChildren(h("div", { class: "fail", role: "alert" }, h("h1", {}, "This story could not be opened"), h("p", {}, err.message)));
});

function start(story: any) {
  // The shared player styles live with the shared player.
  document.head.append(h("link", { rel: "stylesheet", href: "/blocks/player/player.css" }));
  const world = buildWorld(story);
  const clock = createPlayer(story, { speed: 1, mode: "play" });
  const D = story.duration as number;
  const ui = { manual: null as number | null, sel: null as string | null, fix: false, calm: prefersCalm(), theme: readTheme(), endClosed: false, explore: false, hover: false, focusIn: false, keyUntil: 0 };
  document.documentElement.dataset.theme = ui.theme;
  document.title = "X-ray Blueprint · " + story.title;
  // Good news (a rescue) is drawn in green, a bug that was proven in red.
  const baseTone = story.impact || world.finding ? "bad" : "good";
  document.documentElement.dataset.tone = baseTone;
  const resultBeats = (story.beats as any[]).filter((b) => b.result === "ok" || b.result === "fail").sort((a, b) => a.t - b.t);

  // ---------- skeleton ----------
  const themeBtn = h("button", { class: "btn", type: "button", "data-wow": "theme" });
  const calmBtn = h("button", { class: "btn", type: "button", "data-wow": "calm" });
  const exploreBtn = h("button", { class: "btn", type: "button", "data-wow": "explore", "aria-pressed": "false" }, "Explore");
  const crumbs = h("nav", { class: "crumbs", "aria-label": "Depth you are at" });
  const top = h("header", { class: "top" },
    h("div", { class: "brand" }, h("span", { class: "logo", "aria-hidden": "true" }), h("div", {}, h("p", { class: "brand-name" }, "X-ray Blueprint"), h("h1", { class: "story-title" }, story.title))),
    crumbs,
    h("div", { class: "tools" }, exploreBtn, calmBtn, themeBtn));

  const phases = h("ol", { class: "phases", "aria-label": "Phases" });
  const phaseEls = story.stages.map((st: any, i: number) => { const li = h("li", { "data-stage": st.id }, h("span", { class: "ph-n" }, String(i + 1)), st.name); phases.append(li); return li; });
  const phaseNow = h("span", { class: "phase-now", "data-wow": "phase" });
  const nowLine = h("p", { class: "now-line", "data-wow": "now" });
  let lastNowId: string | null | undefined;
  // The caption bar under the stage: the full sentence (Now), what the moment is doing (cause, effect, aftermath) and a counter.
  const capSub = h("p", { class: "cap-sub" });
  const capCount = h("span", { class: "cap-count" });
  const nowBand = h("section", { class: "caption", "aria-live": "polite", "aria-label": "What happens now" },
    h("div", { class: "now-row" }, h("div", { class: "now-meta" }, h("span", { class: "now-k" }, "Now"), phaseNow), h("div", { class: "now-col" }, nowLine, h("div", { class: "cap-row" }, capSub, capCount))));

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as SVGSVGElement;
  svg.setAttribute("class", "map"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Blueprint map of the places and links");
  const sMap = h("div", { class: "scene s-map" }, svg);
  const sInside = h("div", { class: "scene s-inside" });
  const sX = h("div", { class: "scene s-x" }); // the exploded view: where the moment lands, on the scene

  const sWhy = h("div", { class: "scene s-why" });
  const banner = h("div", { class: "finding-banner", "data-wow": "finding", role: "status" });
  const depthTag = h("p", { class: "depth-tag", "data-wow": "level" });
  // Step counter and a bar that fills toward the next step: the wait between two steps is never a still picture.
  const nextFill = h("i", { class: "nx-fill" });
  const nextTxt = h("span", { class: "nx-txt" });
  const nextChip = h("p", { class: "next-chip", "aria-hidden": "true" }, nextTxt, h("span", { class: "nx-bar" }, nextFill));
  const slam = h("div", { class: "slam", "aria-hidden": "true" });
  const endWrap = h("div", { class: "end-wrap" });
  const scan = h("div", { class: "scan", "aria-hidden": "true" });
  // One camera wraps the three scenes: a slow drift, a push-in at the moment, a pull-out after (all from t).
  const cam = h("div", { class: "cam", "data-wow": "stage" }, sMap, sInside, sX, sWhy);
  const stageLine = h("p", { class: "stage-line", "aria-hidden": "true" });
  const mTitle = h("div", { class: "m-title" }, h("span", { class: "m-title-t" }));
  const stage = h("main", { class: "stage" }, scan, cam, slam, h("div", { class: "stage-head" }, depthTag, nextChip, banner), stageLine, mTitle, endWrap);

  // Side panel
  const depthBtns = DEPTHS.map((d, i) => {
    const b = h("button", { class: "depth-btn", type: "button", title: d.hint }, h("span", { class: "d-n" }, String(i + 1)), h("span", { class: "d-name" }, d.name));
    b.addEventListener("click", () => setDepth(i + 1));
    return b;
  });
  const depthHint = h("p", { class: "d-hint" });
  const followBtn = h("button", { class: "btn follow", type: "button" }, "Follow the story");
  followBtn.addEventListener("click", () => { ui.manual = null; render(); });
  const fixSwitch = world.gate || story.lesson?.fix ? h("button", { class: "fix-switch", type: "button", role: "switch", "aria-checked": "false", "data-wow": "fix-switch" },
    h("span", { class: "fs-track", "aria-hidden": "true" }, h("span", { class: "fs-knob" })),
    h("span", { class: "fs-text" }, h("b", {}, "Try the fix"), h("span", { class: "fs-state" }, ""))) : null;
  fixSwitch?.addEventListener("click", () => { ui.fix = !ui.fix; render(); });
  const explain = h("section", { class: "card explain", "aria-live": "polite" });
  const legend = h("section", { class: "legend", "aria-label": "How to read the blueprint" },
    h("ul", {},
      h("li", {}, h("i", { class: "k k-line" }), "Line: a connection"),
      h("li", {}, h("i", { class: "k k-now" }), "Amber outline: the step now"),
      h("li", {}, h("i", { class: "k k-asleep" }), "Dashed box: not used yet"),
      h("li", {}, h("i", { class: "k k-reach" }), "Red dashes: where it could reach"),
      fixSwitch ? h("li", {}, h("i", { class: "k k-fix" }), "Green: stopped by the fix") : null));
  const side = h("aside", { class: "side" },
    phases,
    h("section", { class: "card depths", "aria-label": "Go deeper" }, h("h2", {}, "Go deeper"), h("div", { class: "depth-list" }, ...depthBtns), depthHint, followBtn),
    fixSwitch ? h("section", { class: "card fix-card-side" }, fixSwitch) : null,
    explain);

  // Player bar: the shared controls (play, previous, next, scrubber with beat marks, speeds, step, keys).
  const bar = h("footer", { class: "bar" });
  sMap.append(legend);
  // Boxes and parts are named by their own visible words; this shared hint says what a click does.
  const hint = h("p", { id: "hint-trace", hidden: true }, "Show what touched it.");
  app.replaceChildren(top, h("div", { class: "main" }, stage, side), nowBand, bar, hint);
  mountControls(bar, clock);
  const markEls = [...bar.querySelectorAll<HTMLElement>(".pl-mark")];

  // ---------- scenes ----------
  const map = buildMap(world, svg, select);
  const inside = buildInside(world, sInside, select);
  const why = buildWhy(world, sWhy);
  const xv = buildExplode(world, sX);
  // The dive aims at the focus box: its centre in scene pixels (layout, not zoomed).
  function setOrigins() {
    const p = world.focus ? map.nodePx(world.focus) : null;
    if (p) { stage.style.setProperty("--ox", p.x + "px"); stage.style.setProperty("--oy", p.y + "px"); }
  }
  const relayoutAll = () => { inside.relayout(); xv.relayout(); setOrigins(); render(); };
  requestAnimationFrame(relayoutAll);
  new ResizeObserver(() => relayoutAll()).observe(stage);

  function select(id: string) { ui.sel = ui.sel === id ? null : id; render(); }

  const lens = exposeLens(clock, {
    onDepth: (n) => { ui.manual = n; render(); },
    onCalm: (on) => { ui.calm = on; render(); },
    depth: 1, calm: ui.calm,
  });
  function setDepth(n: number) { lens.setDepth(n); }

  // The title sits where it covers no label: the lowest band first, then up, then to the sides. It moves only when it would cover one.
  let titleAt: { x: number; y: number; k: string } | null = null;
  function placeTitle(text: string) {
    const sr = stage.getBoundingClientRect(), span = mTitle.firstChild as HTMLElement;
    const sw = span.offsetWidth, sh = span.offsetHeight, padX = 84, padY = 30, gap = 14;
    const obs: { x: number; y: number; w: number; h: number; wt: number }[] = [];
    stage.querySelectorAll('[data-wow="label"],[data-wow="part"]').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.05 || el.getAttribute("visibility") === "hidden") return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      obs.push({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height, wt: (el as HTMLElement).dataset.wow === "label" ? 1 : 0.04 });
    });
    // The words drawn on the map and in the layers count too (a node's name and address, a layer name), not only the boxes around them.
    stage.querySelectorAll("svg text").forEach((el) => {
      let op = 1; for (let n: Element | null = el; n && n !== stage; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
      if (getComputedStyle(el).visibility === "hidden" || op < 0.3) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      obs.push({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height, wt: 1 });
    });
    const score = (cx: number, ty: number, sw: number, sh: number) => {
      const a = cx - sw / 2 - gap, b = cx + sw / 2 + gap, c = ty - gap, d = ty + sh + gap;
      let v = 0;
      for (const o of obs) { const ox = Math.min(b, o.x + o.w) - Math.max(a, o.x), oy = Math.min(d, o.y + o.h) - Math.max(c, o.y); if (ox > 0 && oy > 0) v += ox * oy * o.wt; }
      return v;
    };
    if (titleAt && titleAt.k === text && score(titleAt.x, titleAt.y + padY, sw, sh) === 0) return apply(titleAt.x, titleAt.y);
    // The lowest band first, then up, then to the sides; if the picture is crowded, a smaller title (down to 68%) before one that covers words.
    let best = { v: Infinity, x: sr.width / 2, ty: 0, k: 1 }, w0 = sw, h0 = sh;
    const k0 = parseFloat(mTitle.style.getPropertyValue("--ts") || "1") || 1;
    for (const k of [1, 0.82, 0.68]) {
      const w = (w0 / k0) * k, h = (h0 / k0) * k, low = sr.height * 0.85 - h, cxs = [sr.width / 2, w / 2 + padX / 2 + 24, sr.width - w / 2 - padX / 2 - 24, sr.width * 0.35, sr.width * 0.65];
      for (const cx of cxs) for (let ty = low; ty >= 70; ty -= 24) {
        const v = score(cx, ty, w, h);
        if (v < best.v - 0.5) best = { v, x: cx, ty, k };
        if (v === 0) break;
      }
      if (best.v === 0) break;
    }
    mTitle.style.setProperty("--ts", String(best.k));
    titleAt = { x: best.x, y: best.ty - padY, k: text };
    apply(titleAt.x, titleAt.y);
    function apply(x: number, y: number) { mTitle.style.left = x.toFixed(0) + "px"; mTitle.style.top = y.toFixed(0) + "px"; mTitle.style.bottom = "auto"; }
  }

  // ---------- chrome: the panels fold away while it plays; hover, pause, focus or a key press bring them back ----------
  const rootEl = document.documentElement;
  function applyChrome() {
    const chrome = !clock.playing || ui.explore || ui.hover || ui.focusIn || performance.now() < ui.keyUntil;
    toggle(rootEl, "chrome", chrome);
    toggle(rootEl, "drawer", ui.explore);
    toggle(rootEl, "explore", ui.explore);
  }
  app.addEventListener("pointermove", (e) => {
    const r = app.getBoundingClientRect(), near = e.clientY < r.top + 58 || e.clientY > r.bottom - 64;
    if (near !== ui.hover) { ui.hover = near; applyChrome(); }
  });
  app.addEventListener("pointerleave", () => { if (ui.hover) { ui.hover = false; applyChrome(); } });
  app.addEventListener("focusin", (e) => { const on = (e.target as HTMLElement).matches(":focus-visible"); if (on !== ui.focusIn) { ui.focusIn = on; applyChrome(); } });
  app.addEventListener("focusout", () => { if (ui.focusIn) { ui.focusIn = false; applyChrome(); } });
  exploreBtn.addEventListener("click", () => { ui.explore = !ui.explore; setText(exploreBtn, ui.explore ? "Explore: on" : "Explore"); exploreBtn.setAttribute("aria-pressed", String(ui.explore)); applyChrome(); });

  // ---------- camera: slow breathing, a drift toward the next speaker, a punch at the moment (all functions of t) ----------
  const smoothS = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  function camera(t: number, beat: any, next: any, mx: ReturnType<typeof momentFrame>) {
    if (ui.calm) return "none";
    const W = sMap.clientWidth, H = sMap.clientHeight, cx = W / 2, cy = H / 2;
    // Inside the box (the dive) the camera stays near the centre: the wall must never be cropped.
    const kd = smoothS((mx.d - 0.3) / 0.2);
    let zb = 0.99 + 0.006 * Math.sin(t * 0.55), dx = 0, dy = 0; // never above 1: the wide map is never cropped at its edges
    // Drift: between two steps the camera glides from the speaker of this step to the speaker of the next one.
    const here = world.actorNode(beat.actor), there = next ? world.actorNode(next.actor) : null;
    const pa = here ? map.nodePx(here) : null, pb = there ? map.nodePx(there) : pa;
    if (pa && pb) {
      const k = next ? smoothS((t - beat.t) / Math.max(0.01, next.t - beat.t)) : 0;
      const lim = (v: number) => Math.max(-18, Math.min(18, v)) * (1 - kd);
      dx = lim(-((pa.x + (pb.x - pa.x) * k) - cx) * 0.04); dy = lim(-((pa.y + (pb.y - pa.y) * k) - cy) * 0.04);
      zb += 0.01 * k;
    }
    // The moment: a punch-in on the target (on the centre once inside), then back (zoom 1 outside the moment).
    const tp = mx.tNode ? map.nodePx(mx.tNode) : null;
    const zm = 1 + (mx.zoom - 1) * (1 - 0.6 * kd), px = (tp ? tp.x : cx) + (cx - (tp ? tp.x : cx)) * kd, py = (tp ? tp.y : cy) + (cy - (tp ? tp.y : cy)) * kd;
    // The blueprint is a plane seen at a small tilt from the first frame; the camera drifts slowly round it, so something moves every second.
    // Inside the box (the exploded view has its own projection) the tilt eases to flat; it comes back as the layers fold away.
    const live = 1 - kd, ft = Math.min(1, t / 1.2);
    const rx = live * ft * (9 + 1.8 * Math.sin(t * 0.31)), ry = live * ft * 3.6 * Math.sin(t * 0.23 + 0.6);
    dx += live * ft * 9 * Math.sin(t * 0.19); dy += live * ft * 5 * Math.cos(t * 0.17);
    // Held means calm, not frozen: in the aftermath and the rescue the flat map drifts on at about 2% of its width a second.
    const held = mx.m && mx.d < 0.3 && (mx.rescue || mx.m.phase === "aftermath") ? mx.m.p : 0;
    dx += live * held * W * 0.02 * (mx.m && mx.m.phase === "aftermath" ? 1.2 : 0.6) * (mx.rescue ? -1 : 1);
    const tilt = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) perspective(1900px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) translate(${(-cx).toFixed(1)}px, ${(-cy).toFixed(1)}px) `;
    return tilt + `translate(${(px * (1 - zm)).toFixed(1)}px, ${(py * (1 - zm)).toFixed(1)}px) scale(${zm.toFixed(4)}) translate(${(cx * (1 - zb) + dx).toFixed(1)}px, ${(cy * (1 - zb) + dy).toFixed(1)}px) scale(${zb.toFixed(4)})`;
  }

  // ---------- render: everything from t ----------
  let lastExplainKey = "", lastEnd = false, wasDiving = false;
  // While the map zooms through during the dive its boxes grow past the stage (the stage clips them) and are not for clicking: they leave the tab order and the control list until the map is back.
  let mapNodesOff = false;
  const setMapNodesOff = (off: boolean) => {
    if (off === mapNodesOff) return; mapNodesOff = off;
    sMap.querySelectorAll(".node").forEach((n) => { if (off) { n.removeAttribute("role"); n.removeAttribute("tabindex"); } else { n.setAttribute("role", "button"); n.setAttribute("tabindex", "0"); } });
  };
  const endT = world.done ? world.done.t : D;
  function render() {
    const t = clock.t;
    const st = stateAt(story, t);
    const bi = st.index;
    const beat = st.beat || { id: null, t: 0, title: story.title, why: story.goal, from: null, to: null };
    const next = story.beats.slice(bi + 1).find((b: any) => b.t > beat.t) || null;
    const stg = story.stages.find((x: any) => x.id === st.stage) || story.stages[0];
    // From 2x up the finding moment is a steady highlight: no beam, wave or flash (WCAG 2.3.1: at most 3 flashes a second).
    const still = clock.mode === "play" && clock.speed >= 2;
    const mx = momentFrame(world, t, { calm: ui.calm, still, freezeP: (clock as any).freezeP ?? null, fix: ui.fix });
    // A climax is a break or a proof: red, whatever the story's usual tone (a rescue story stays green outside it).
    // Red from a climax and from a failed step until a later step that went well (the story's own `result`), then green.
    let lastRes = ""; for (const rb of resultBeats) if (rb.t <= t) lastRes = rb.result;
    // Nothing is red before the impact (the caption still tells the cause then): the cause token and the path are amber until the moment strikes.
    const tone = mx.m?.type === "rescue" ? "good" : mx.win && !mx.hot ? "warm" : baseTone === "bad" || (mx.win && mx.m?.type === "climax") || lastRes === "fail" ? "bad" : "good";
    if (document.documentElement.dataset.tone !== tone) document.documentElement.dataset.tone = tone;
    // The proof is one continuous zoom into the focus box (depth 2, then 3): the dive follows the moment, not the beat list.
    const diving = ui.manual === null && mx.win && mx.inside;
    const onX = diving && xv.on; // the moment lands on the exploded view; without layers or parts it falls back to the parts panel
    const depth = ui.manual ?? (diving ? (mx.d >= 0.5 ? 3 : Math.min(2, Math.max(1, world.autoDepth(t)))) : world.autoDepth(t));
    lens.depth = depth; // __lens.state().depth always tells the depth on screen, also when the camera moved by itself
    const f: Frame = { t, bi, beat, next, depth, calm: ui.calm, still, fix: ui.fix, sel: ui.sel, sigAt: world.finding ? (ui.manual === null ? world.diveAt : world.finding.t) : 0, mx, pulses: pulsesAt(story, t) };

    // Now line and phase come straight from stateAt(t).
    // A new step fades its sentence in (200 ms). The words are already final; only the fade is extra.
    if (st.beatId !== lastNowId) { lastNowId = st.beatId; if (!ui.calm) { nowLine.classList.remove("fresh"); void nowLine.offsetWidth; nowLine.classList.add("fresh"); } }
    setText(nowLine, st.now);
    setText(phaseNow, stg.name);
    phaseEls.forEach((li: HTMLElement, i: number) => {
      const cur = story.stages[i].id === st.stage;
      toggle(li, "cur", cur); toggle(li, "done", story.stages[i].t < stg.t);
      if (cur) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });

    // Depth: stage class, breadcrumb, buttons.
    for (let d = 1; d <= 4; d++) toggle(stage, "at-" + d, depth === d);
    toggle(stage, "diving", diving);
    if (diving) {
      // A true cross-fade both ways: the stack is already apart and labelled when it comes in (the moment opens it before the dive), and on the way
      // out it is still a stack when the map comes back through it. The overlap is short and the map is faint where it crosses the new labels.
      const d = mx.d, xm = smoothS((d - 0.28) / 0.3), sIn = onX ? sX : sInside, mapOut = xm >= 1, inOut = xm <= 0;
      sMap.style.transform = `scale(${(1 + 1.6 * smoothS(d)).toFixed(3)})`; sMap.style.opacity = (1 - xm).toFixed(3); sMap.style.visibility = mapOut ? "hidden" : "visible";
      // The map's own labels leave (hidden, not just faint) before the stack's labels arrive: two sets of labels are never on one spot.
      toggle(stage, "lab-map-off", xm >= 0.15); toggle(stage, "lab-x-off", xm < 0.3); setMapNodesOff(xm >= 0.15);
      sIn.style.transform = `scale(${(0.74 + 0.26 * smoothS(d)).toFixed(3)})`; sIn.style.opacity = xm.toFixed(3); sIn.style.visibility = inOut ? "hidden" : "visible";
      (onX ? sInside : sX).style.visibility = "hidden"; // the other one stays out (the depth class would show the parts panel)
    } else { toggle(stage, "lab-map-off", false); toggle(stage, "lab-x-off", false); setMapNodesOff(false); for (const sc of [sMap, sInside, sX]) {
      // Leaving the dive is a cut, not the depth animation: the scene must not slide back from its zoomed size.
      if (wasDiving) sc.style.transition = "none";
      sc.style.transform = ""; sc.style.opacity = ""; sc.style.visibility = "";
      if (wasDiving) { void sc.offsetWidth; sc.style.transition = ""; }
    }
    }
    wasDiving = diving;
    // The step after the wide shot is a slow cross-fade, never a cut: the next view (the "why" page) fades in over the map that held the result.
    const edge = world.autoEdge(t), xf = ui.manual === null && !diving && !ui.calm && !still && depth === 4 && edge.from < 4 ? clamp01((t - edge.at) / 1.1) : 1;
    toggle(stage, "xfade", xf < 1);
    sWhy.style.opacity = xf < 1 ? smoothS(xf).toFixed(3) : ""; sMap.style.opacity = xf < 1 ? (1 - smoothS(xf)).toFixed(3) : "";
    [sMap, sInside, sWhy, sX].forEach((sc, i) => { const on = i === 0 ? depth <= 2 : i === 1 ? depth === 3 && !onX : i === 2 ? depth === 4 : onX; sc.toggleAttribute("inert", !on); sc.setAttribute("aria-hidden", String(!on)); });
    depthBtns.forEach((b, i) => { toggle(b, "cur", depth === i + 1); b.setAttribute("aria-pressed", String(depth === i + 1)); });
    setText(depthHint, DEPTHS[depth - 1].hint);
    setText(depthTag, `Depth ${depth} of 4 · ${DEPTHS[depth - 1].name}`);
    const crumbKey = depth + "";
    if (crumbs.dataset.k !== crumbKey) {
      crumbs.dataset.k = crumbKey;
      crumbs.replaceChildren(...DEPTHS.slice(0, depth).map((d, i) => {
        const b = h("button", { class: "crumb", type: "button" }, d.name);
        if (i + 1 === depth) b.setAttribute("aria-current", "location");
        b.addEventListener("click", () => setDepth(i + 1));
        return i ? h("span", { class: "crumb-wrap" }, h("span", { class: "sep", "aria-hidden": "true" }, "›"), b) : b;
      }));
    }
    followBtn.hidden = ui.manual === null;

    // Scenes.
    map.update(f);
    inside.update(f);
    xv.update(f, onX);
    why.update(ui.fix);

    // Signature glow on the stage edge: a function of t, 1 s at the finding, then calm.
    const sg = world.finding && !world.climax && !ui.calm && !still ? clamp01((t - world.finding.t) / world.sig) : 0;
    stage.style.setProperty("--sig", (t >= (world.finding?.t ?? Infinity) && sg < 1 ? Math.sin(Math.PI * sg) : 0).toFixed(3));
    toggle(document.documentElement, "playing", clock.playing);
    // The proof lands as one red flash (a single pulse, under 0.5 s), at the finding only. Not at 2x and up, not in calm mode.
    const slamV = world.finding && !world.climax && !ui.calm && !still && t >= world.finding.t ? Math.pow(1 - clamp01((t - world.finding.t) / (world.sig * 0.25)), 2) : 0;
    stage.style.setProperty("--slam", Math.max(slamV, mx.flash).toFixed(3)); // ONE flash at the moment (inside the limit)
    stage.style.transform = ""; cam.style.transform = camera(t, beat, next, mx);
    // Stage words: at most 8 on the stage; the title (3 words at most) sits on the scene over a soft scrim.
    const stageWords = mx.m ? mx.stage : beat.title ? String(beat.title).split(/\s+/).slice(0, 8).join(" ") : "";
    setText(stageLine, stageWords);
    const ti = mx.titleOn;
    setText(mTitle.firstChild as Element, mx.title || "");
    mTitle.style.opacity = ti.toFixed(3);
    mTitle.style.visibility = ti > 0.01 ? "inherit" : "hidden";
    mTitle.toggleAttribute("data-moment-title", ti > 0.01); // the gate reads this: a rescue title must not show while a red item is left
    // In the exploded view the title has its own clear band above the top layer (ink blue, red underline); elsewhere it finds the free space.
    const topSlot = xv.on && mx.climax;
    toggle(mTitle, "on-x", topSlot);
    if (ti > 0.01) { if (topSlot) { const sw = stage.clientWidth; mTitle.style.setProperty("--ts", String(sw < 900 ? 0.7 : 1)); mTitle.style.left = (sw / 2).toFixed(0) + "px"; mTitle.style.top = "18px"; mTitle.style.bottom = "auto"; titleAt = null; } else placeTitle(mx.title || ""); } else titleAt = null;
    mTitle.style.transform = `translate(-50%, 0) scale(${(0.94 + 0.06 * ti).toFixed(3)})`;
    // Caption sub-line: cause, effect, aftermath in plain words; outside the moment, what comes next. The counter counts real requests.
    const reqs = story.beats.filter((b: any) => ["look", "probe", "try", "proof"].includes(b.type));
    const sent = reqs.filter((b: any) => b.t <= t).length;
    setText(capSub, mx.line || (next ? `Next: ${next.title}` : ""));
    setText(capCount, reqs.length ? `Requests ${sent} of ${reqs.length} · step ${bi + 1} of ${story.beats.length}` : `Step ${bi + 1} of ${story.beats.length}`);
    applyChrome();

    // Step counter and the bar toward the next step.
    const nb = next;
    const findingOn = !!world.finding && t >= world.finding.t && t < (story.stages.find((x: any) => x.t > world.finding.t)?.t ?? world.finding.t + 12);
    toggle(nextChip, "on", !!nb && !findingOn && depth <= 3);
    if (nb) {
      setText(nextTxt, `Step ${bi + 1} of ${story.beats.length} · next: ${nb.title}`);
      nextFill.style.transform = `scaleX(${clamp01((t - beat.t) / Math.max(0.01, nb.t - beat.t)).toFixed(3)})`;
    }

    // Finding banner: from the finding until the next stage starts.
    const F = world.finding;
    if (F && t >= F.t) {
      const nextStage = story.stages.find((x: any) => x.t > F.t);
      const until = nextStage ? nextStage.t : F.t + 12;
      const on = t < until;
      toggle(banner, "on", on);
      const blocked = ui.fix && world.gate;
      setText(banner, blocked ? `With the fix${story.lesson.fix.after ? " (" + story.lesson.fix.after + ")" : ""}: stopped at ${world.places[world.gate!].name}` : (F.banner || F.title));
      toggle(banner, "blocked", !!blocked);
    } else toggle(banner, "on", false);

    // Fix switch.
    if (fixSwitch) {
      fixSwitch.setAttribute("aria-checked", String(ui.fix));
      const fx = story.lesson?.fix || {};
      setText(fixSwitch.querySelector(".fs-state")!, ui.fix ? `On${fx.after ? ": " + fx.after : ""}` : `Off${fx.before ? ": " + fx.before : ""}`);
      toggle(document.documentElement, "fix-on", ui.fix);
    }

    // Explain card: the selected place (trace), else this step.
    const exKey = [bi, ui.sel, depth].join("|");
    if (exKey !== lastExplainKey) { lastExplainKey = exKey; renderExplain(world, beat, depth); }
    markEls.forEach((m: HTMLElement, i: number) => toggle(m, "traced", !!ui.sel && traceSet.has(i)));
    markEls.forEach((m: HTMLElement, i: number) => toggle(m, "past", i <= bi));

    // End card.
    const atEnd = t >= endT - 0.001 && depth !== 4 && !ui.endClosed;
    if (t < endT - 0.001) ui.endClosed = false;
    toggle(endWrap, "on", atEnd);
    // Behind the end card the map is only a backdrop: not a set of buttons (and not reachable by keys).
    if (atEnd !== lastEnd) { lastEnd = atEnd; svg.querySelectorAll(".node").forEach((n) => { if (atEnd) n.removeAttribute("role"); else n.setAttribute("role", "button"); }); }
    sMap.toggleAttribute("inert", atEnd || sMap.hasAttribute("inert"));
    if (atEnd && !endWrap.firstChild) {
      const replay = h("button", { class: "btn", type: "button" }, "Replay");
      replay.addEventListener("click", () => { clock.seek(0); map.replayIntro(); clock.play(); });
      const deeper = h("button", { class: "btn", type: "button" }, "Why it matters");
      deeper.addEventListener("click", () => setDepth(4));
      const close = h("button", { class: "btn", type: "button" }, "Close");
      close.addEventListener("click", () => { ui.endClosed = true; render(); });
      endWrap.append(outcomeCard(world, h("div", { class: "o-actions" }, replay, deeper, close)));
    } else if (!atEnd && endWrap.firstChild) endWrap.replaceChildren();

    setText(calmBtn, ui.calm ? "Calm: on" : "Calm: off");
    calmBtn.setAttribute("aria-pressed", String(ui.calm));
    toggle(document.documentElement, "calm", ui.calm);
    setText(themeBtn, ui.theme === "dark" ? "Light" : "Dark");
    themeBtn.setAttribute("aria-label", ui.theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme");
  }

  let traceSet = new Set<number>();
  function renderExplain(w: World, beat: any, depth: number) {
    const kids: (HTMLElement | null)[] = [];
    if (ui.sel) {
      const isLayer = ui.sel.startsWith("layer:");
      const p = isLayer ? w.layers.find((l: any) => "layer:" + l.id === ui.sel) : w.places[ui.sel];
      const list = isLayer ? [] : w.touches(ui.sel);
      traceSet = new Set(list);
      kids.push(h("p", { class: "kicker" }, "You picked"), h("h2", {}, p?.name || ""));
      const text = p?.about || p?.why || p?.note || p?.caption;
      if (text) kids.push(h("p", {}, text));
      if (!isLayer) {
        kids.push(h("p", { class: "trace-count" }, list.length ? `Touched in ${list.length} step${list.length > 1 ? "s" : ""}. Jump to one:` : "No step touched it in this story."));
        const ul = h("ul", { class: "trace-list" });
        for (const i of list.slice(0, 6)) {
          const b = story.beats[i];
          const btn = h("button", { class: "trace-step", type: "button" }, h("span", { class: "ts-t" }, fmt(b.t)), b.title);
          btn.addEventListener("click", () => { clock.pause(); clock.seek(b.t); });
          ul.append(h("li", {}, btn));
        }
        if (list.length) kids.push(ul);
      }
      const close = h("button", { class: "btn small", type: "button" }, "Close");
      close.addEventListener("click", () => { ui.sel = null; render(); });
      kids.push(close);
    } else {
      traceSet = new Set();
      const actor = story.actors?.[beat.actor];
      kids.push(h("p", { class: "kicker" }, "This step"), h("h2", {}, beat.title));
      if (actor) kids.push(h("p", { class: "who" }, h("i", { class: "who-dot", style: actor.color ? `--ac:${actor.color}` : null }), actor.name + (actor.role ? " · " + actor.role : "")));
      kids.push(h("p", { class: "why-line" }, h("b", {}, "Why: "), beat.why));
    }
    explain.replaceChildren(...kids.filter(Boolean) as HTMLElement[]);
  }

  themeBtn.addEventListener("click", () => { ui.theme = ui.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = ui.theme; saveTheme(ui.theme); render(); });
  calmBtn.addEventListener("click", () => lens.setCalm(!ui.calm));
  clock.on("tick", render).on("play", render).on("pause", render);

  // ---------- keys (the shared controls own Space, arrows, Home and End) ----------
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Any key (Tab above all) brings the panels back for a few seconds.
    ui.keyUntil = performance.now() + 3000; applyChrome(); setTimeout(applyChrome, 3100);
    const el = e.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (/^[1-4]$/.test(e.key)) setDepth(+e.key);
    else if (e.key === "Escape") { if (ui.sel) { ui.sel = null; render(); } else setDepth(1); }
  });

  render();
  if (!lens.calmOn && params.get("play") !== "0") clock.play();
}
