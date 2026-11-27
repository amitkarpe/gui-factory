// Film lens: wiring. The story comes only through blocks/story; the clock, transport and window.__lens come from blocks/player.
// Every visible text is a story value or a short lens word (button names). Story values reach the page only via textContent.
import "./style.css";
import { loadStory, storyPathFrom, stateAt, totals, createPlayer, mountControls, exposeLens, prefersCalm } from "./contract.js";
import { buildModel } from "./model.js";
import { createWorld } from "./world.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") e.textContent = v; else if (k === "cls") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids) if (c != null) e.append(c);
  return e;
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const DEPTHS = ["Story", "Connections", "Parts", "Why"];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

async function start() {
  let story;
  try { story = await loadStory(storyPathFrom(location.search)); }
  catch (e) { $("now").textContent = "This story could not be loaded."; $("beattitle").textContent = String(e && e.code ? e.code : "error"); console.warn(e); return; }
  const M = buildModel(story), P = story.places, A = story.actors, T = totals(story);
  const q = new URLSearchParams(location.search);
  const view = { depth: 1, calm: false, fixOn: false, selected: null, theme: "light" };
  // light by default, even on a dark OS (R16); a viewer's own choice is remembered
  view.theme = q.get("theme") === "dark" ? "dark" : q.get("theme") === "light" ? "light" : store.get("film.theme") === "dark" ? "dark" : "light";

  const canvas = $("gl"), stageEl = $("stage");
  const world = createWorld(M, canvas, $("bloom"));
  const player = createPlayer(story, { speed: 1 });
  let dirty = true;
  player.on("seek", () => (dirty = true)).on("play", () => (dirty = true)).on("pause", () => (dirty = true));

  // ---- static parts of the page, all from the story
  $("title").textContent = story.title;
  document.title = "Film lens · " + story.title;
  const stageBtns = M.stages.map((s, k) => el("button", { type: "button", onclick: () => player.seek(s.t) }, el("span", { cls: "n", text: ROMAN[k] || String(k + 1) }), s.name));
  $("stages").append(...stageBtns);
  const depthBtns = DEPTHS.map((d, k) => el("button", { type: "button", "aria-pressed": String(k === 0), title: "Depth " + (k + 1) + " (key " + (k + 1) + ")", onclick: () => lens.setDepth(k + 1) }, el("span", { cls: "k", text: String(k + 1) }), d));
  $("depths").append(...depthBtns);
  mountControls($("controls"), player);

  // the "what if fixed" control: only when the story has lesson.fix with a gate part
  if (M.fix) {
    $("whatif").hidden = false;
    const fl = $("fixline");
    if (M.fix.before && M.fix.after) fl.append(el("b", { text: M.fix.before }), " → ", el("b", { text: M.fix.after }));
    else fl.textContent = M.fix.text;
    $("fix").addEventListener("click", () => setFix(!view.fixOn, true));
  }
  function setFix(on, replay) {
    view.fixOn = on; $("fix").setAttribute("aria-checked", String(on));
    $("whatifbanner").hidden = !on;
    $("whatiftext").textContent = on ? M.fix.after || M.fix.text : "";
    if (on && replay && (M.key.prepare || M.key.tryBeat)) { player.seek((M.key.prepare || M.key.tryBeat).t); if (!view.calm) player.play(); } // the same run again, with the fix in place
    drawerKey = ""; dirty = true;
  }

  // ---- top bar
  $("m-film").onclick = () => setExplore(false);
  $("m-explore").onclick = () => setExplore(true);
  function setExplore(on) { world.setExplore(on); stageEl.classList.toggle("explore", on); $("m-film").setAttribute("aria-pressed", String(!on)); $("m-explore").setAttribute("aria-pressed", String(on)); dirty = true; }
  $("calm").onclick = () => lens.setCalm(!view.calm);
  function onCalm(on) { view.calm = on; document.documentElement.classList.toggle("calm", on); $("calm").setAttribute("aria-pressed", String(on)); dirty = true; }
  $("theme").onclick = () => setTheme(view.theme === "light" ? "dark" : "light", true);
  function setTheme(name, remember) {
    view.theme = name; document.documentElement.dataset.theme = name; world.setTheme(name);
    $("theme").setAttribute("aria-pressed", String(name === "dark")); $("theme").textContent = name === "dark" ? "Light" : "Dark";
    if (remember) store.set("film.theme", name);
    dirty = true;
  }
  $("dclose").onclick = () => lens.setDepth(1);

  // ---- depth and selection: one action per level, the level is named, Esc goes back to the story at the same step
  function onDepth(n) {
    view.depth = n;
    depthBtns.forEach((b, k) => b.setAttribute("aria-pressed", String(k + 1 === n)));
    if (n > 1 && !view.selected) view.selected = M.focusNode;
    if (n === 1) view.selected = null;
    drawerKey = ""; layoutStage();
  }
  function select(id) {
    if (view.selected === id && view.depth > 1) lens.setDepth(view.depth + 1);
    else { view.selected = id; lens.setDepth(Math.max(2, view.depth)); drawerKey = ""; dirty = true; }
  }
  canvas.addEventListener("click", (ev) => {
    if (world.explore) return;
    const r = canvas.getBoundingClientRect(); const id = world.pick(ev.clientX - r.left, ev.clientY - r.top);
    if (id) select(id);
  });
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (e.key === "Escape") { lens.setDepth(1); e.preventDefault(); }
    else if (/^[1-4]$/.test(e.key) && tag !== "INPUT") lens.setDepth(+e.key);
  });

  // ---- labels: DOM buttons that sit on their part and never collide; the gate measures them as data-wow="label" (R14)
  const labelEls = new Map(), leaders = $("leaders"), labelsBox = $("labels");
  const residents = new Map();
  for (const [aid, a] of Object.entries(A)) { if (!residents.has(a.place)) residents.set(a.place, []); residents.get(a.place).push(aid); }
  function labelFor(a) {
    if (labelEls.has(a.id)) return labelEls.get(a.id);
    let node;
    if (a.kind === "link") node = el("button", { type: "button", cls: "lbl link" + (a.link.blocked ? " blocked" : ""), "data-wow": "label", onclick: () => select(a.link.a) }, a.link.label);
    else if (a.kind === "reach") node = el("button", { type: "button", cls: "lbl reach", "data-wow": "label", onclick: () => select(M.focusNode) }, (story.impact && story.impact.untested) || "not tested");
    else {
      const p = P[a.id], dots = (residents.get(a.id) || []).filter((aid) => A[aid].color);
      const kids = [];
      if (a.kind === "node" && dots.length) kids.push(el("span", { cls: "dots", "aria-hidden": "true" }, ...dots.map((aid) => el("i", { style: "background:" + A[aid].color }))));
      kids.push(el("span", { cls: "name", text: p.short || p.name }));
      if (a.kind === "node" && p.port != null) kids.push(el("span", { cls: "sub", text: ":" + p.port }));
      if (a.kind === "part") { const h = p.hit === "entry" ? "entry" : p.hit === "path" ? "path" : null; if (h) kids.push(el("span", { cls: "hit " + h, text: h })); }
      // the name starts with the visible text (axe label-content-name-mismatch); the rest is for screen readers only
      const who = dots.map((aid) => A[aid].name).join(", ");
      const more = [p.short && p.short !== p.name ? p.name : null, who || null].filter(Boolean).join(", ");
      kids.push(el("span", { cls: "sr", text: (more ? ", " + more : "") + ". Go deeper" }));
      node = el("button", { type: "button", cls: "lbl " + a.kind, "data-wow": "label", "data-place": a.id, onclick: () => select(a.id) }, ...kids);
    }
    node.hidden = true; labelsBox.append(node);
    const rec = { node, w: 0, h: 0 }; labelEls.set(a.id, rec); return rec;
  }
  const hit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  function placeLabels(t) {
    const b = M.at(t).beat, d = view.depth;
    const want = world.anchors().filter((a) => {
      if (a.hidden || a.at.z >= 1) return false;
      if (a.kind === "part") return d >= 3 || b.place === a.id;
      if (a.kind === "link") return d === 2;
      if (a.kind === "reach") return d >= 3 && a.k === 0 && M.key.finding && t >= M.key.finding.t && !view.fixOn && !(M.key.cleanup && t >= M.key.cleanup.t);
      return true;
    });
    const prio = (a) => (a.id === b.place || a.id === view.selected ? 0 : a.kind === "part" ? 1 : a.kind === "node" || a.kind === "reach" ? 2 : a.kind === "link" ? 3 : 4);
    want.sort((x, y) => prio(x) - prio(y));
    const sr = stageEl.getBoundingClientRect();
    const rel = (r) => ({ x: r.left - sr.left - 6, y: r.top - sr.top - 6, w: r.width + 12, h: r.height + 12 });
    const blocks = ["whatif", "actcard", "banner", "stamp", "lock", "findchip", "drawer", "endcard", "whatifbanner"].map((id) => $(id))
      .filter((n) => !n.hidden && (n.classList.contains("on") || !["actcard", "banner", "stamp", "lock"].includes(n.id)))
      .map((n) => rel((n.id === "actcard" ? n.firstElementChild || n : n).getBoundingClientRect()));
    const orbs = world.orbBoxes(); // labels never sit on an actor
    const placed = [], used = new Set(); let lines = "";
    for (const a of want) {
      const L = labelFor(a);
      L.node.hidden = false;
      if (!L.w) { L.w = L.node.offsetWidth; L.h = L.node.offsetHeight; }
      const { x, y } = a.at, w = L.w, h = L.h;
      const cands = a.kind === "part" ? [[22, -h / 2], [-w - 22, -h / 2], [22, -h - 6], [22, 6]]
        : a.kind === "area" || a.kind === "network" || a.kind === "outside" ? [[0, 6], [0, -h - 6], [8, 12], [-w, 6]]
        : [[-w / 2, -h - 18], [-w / 2, 16], [22, -h / 2], [-w - 22, -h / 2], [16, -h - 16], [-w - 16, -h - 16], [-w / 2, -h - 48], [-w / 2, 44]];
      let ok = null;
      for (const [dx, dy] of cands) {
        const box = { x: x + dx, y: y + dy, w, h };
        if (box.x < 8 || box.y < 8 || box.x + w > sr.width - 8 || box.y + h > sr.height - 8) continue;
        if (placed.some((p) => hit(p, box, 4)) || blocks.some((p) => hit(p, box, 0)) || orbs.some((p) => hit(p, box, 2))) continue;
        ok = box; break;
      }
      if (!ok) { L.node.hidden = true; continue; }
      placed.push(ok); used.add(a.id);
      L.node.style.transform = "translate(" + Math.round(ok.x) + "px," + Math.round(ok.y) + "px)";
      L.node.classList.toggle("active", a.id === b.place);
      L.node.classList.toggle("sel", a.id === view.selected && a.id !== b.place);
      L.node.classList.toggle("dim", d >= 3 && a.kind === "node" && a.id !== M.focusNode && a.id !== view.selected);
      const ex = Math.max(ok.x, Math.min(x, ok.x + w)), ey = Math.max(ok.y, Math.min(y, ok.y + h));
      if (Math.hypot(ex - x, ey - y) > 10 && a.kind !== "area" && a.kind !== "network" && a.kind !== "outside") lines += '<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '"/>';    }
    for (const [id, L] of labelEls) if (!used.has(id)) L.node.hidden = true;
    leaders.innerHTML = lines; // numbers only, never story text
  }

  // ---- the depth drawer
  let drawerKey = "";
  function drawDrawer(t) {
    const open = view.depth > 1, dr = $("drawer");
    dr.hidden = !open; stageEl.classList.toggle("drawer", open);
    if (!open) return;
    const b = M.at(t).beat, sel = view.selected && P[view.selected] ? view.selected : M.focusNode;
    const k = view.depth + "|" + sel + "|" + b.id + "|" + view.fixOn;
    if (k === drawerKey) return; drawerKey = k;
    const crumbs = $("crumbs"); crumbs.textContent = "";
    DEPTHS.forEach((d, i) => crumbs.append(el("li", { "aria-current": String(i + 1 === view.depth) }, el("button", { type: "button", onclick: () => lens.setDepth(i + 1) }, i + 1 + " " + d))));
    const p = P[sel]; $("dtitle").textContent = p.name;
    const body = $("dbody"); body.textContent = "";
    const dep = (story.depths || [])[view.depth - 1];
    const add = (...n) => body.append(...n);
    const kv = (pairs) => { const dl = el("dl", { cls: "kv" }); for (const [k2, v] of pairs) if (v != null && v !== "") dl.append(el("dt", { text: k2 }), el("dd", { text: String(v) })); return dl; };
    const pickBtn = (id) => el("button", { type: "button", onclick: () => select(id) }, P[id].name);
    if (view.depth === 2) {
      // the place's links come first and "Inside" is a row of chips, so every button sits in the drawer's first screen
      add(el("p", { text: p.about || p.note || p.caption || "" }));
      const links = (story.links || []).filter((l) => l.a === sel || l.b === sel);
      if (links.length) add(el("h4", { text: "Connections" }), el("ul", {}, ...links.map((l) => { const other = l.a === sel ? l.b : l.a; return el("li", {}, P[other] ? pickBtn(other) : "", " — ", l.label, l.blocked ? el("span", { cls: "tag", text: "blocked" }) : null); })));
      const kidsOf = M.kids.get(sel) || [];
      if (kidsOf.length) add(el("h4", { text: "Inside" }), el("ul", { cls: "chips" }, ...kidsOf.map((id) => el("li", {}, pickBtn(id)))));
      const host = M.parentOf(sel);
      add(kv([["Kind", p.kind], ["Inside", host ? P[host].name : null], ["Address", p.ip], ["Network", p.cidr], ["Port", p.port], ["Service", p.service], ["Software", p.software]]));
      const here = residents.get(sel) || [];
      if (here.length) add(el("h4", { text: "Who works here" }), el("ul", {}, ...here.map((aid) => el("li", {}, el("span", { cls: "cast", style: "background:" + (A[aid].color || "#888") }), A[aid].name + " — " + A[aid].role))));
      if (dep) add(el("p", { cls: "why", text: dep.why }));
    } else if (view.depth === 3) {
      const node = P[sel].kind === "part" ? M.parentOf(sel) || sel : sel;
      const partsHere = (M.kids.get(node) || []).filter((id) => P[id].kind === "part");
      const touched = new Set(M.beats.filter((x) => x.t <= t && x.place).map((x) => x.place));
      if (P[sel].kind === "part") add(el("p", { text: p.about || p.note || "" }));
      if (partsHere.length) add(el("h4", { text: "Parts of " + P[node].name }), el("ul", {}, ...partsHere.map((id) => el("li", {}, pickBtn(id),
        P[id].hit === "entry" ? el("span", { cls: "tag entry", text: "entry" }) : P[id].hit === "path" ? el("span", { cls: "tag path", text: "path" }) : null,
        touched.has(id) ? el("span", { cls: "tag touched", text: "touched" }) : null, P[id].note ? el("div", { cls: "why", text: P[id].note }) : null))));
      const layers = P[node].layers || [];
      if (layers.length) add(el("h4", { text: "Layers" }), el("ul", {}, ...layers.map((ly) => el("li", {}, el("b", { text: ly.name }), ly.note ? el("div", { cls: "why", text: ly.note }) : null))));
      const imp = story.impact;
      if (imp) {
        add(el("h4", { text: "What it touches" }), kv([["Entry", imp.entry], ["Path", (imp.path || []).map((id) => (P[id] ? P[id].name : id)).join(" → ")], ["Stops at", imp.limit]]));
        if (imp.reach && imp.reach.length) add(el("h4", { text: [imp.untested, imp.label].filter(Boolean).join(": ") || "Reach" }), el("ul", {}, ...imp.reach.map((r) => el("li", { text: r }))));
        if (imp.note) add(el("p", { cls: "why", text: imp.note }));
      }
      if (!partsHere.length && !imp) add(el("p", { text: p.about || p.note || "" }));
      if (dep) add(el("p", { cls: "why", text: dep.why }));
    } else {
      if (!b.pre) add(el("h4", { text: "This step" }), el("div", { cls: "now" }, el("b", { text: b.title }), el("div", { text: b.why })));
      const les = story.lesson || {};
      if (les.matters) add(el("h4", { text: "Why it matters" }), el("p", { text: les.matters }));
      if (les.fix && les.fix.text) {
        const f = les.fix;
        add(el("h4", { text: "The fix" }));
        if (f.before && f.after) add(el("div", { cls: "fixrow" }, el("div", { cls: "b", text: f.before }), el("span", { text: "→", "aria-hidden": "true" }), el("div", { cls: "a", text: f.after })));
        add(el("p", { text: f.text }));
        if (M.fix) add(el("p", {}, el("button", { type: "button", onclick: () => setFix(!view.fixOn, true) }, view.fixOn ? "Show the recorded run" : "Replay with the fix")));
        if (f.steps && f.steps.length) add(el("ul", {}, ...f.steps.map((s) => el("li", { text: s }))));
      }
      if (les.defences && les.defences.length) add(el("h4", { text: "Layers of defence" }), el("ul", {}, ...les.defences.map((s) => el("li", { text: s }))));
      if (p.safe) add(el("h4", { text: "Why " + (p.short || p.name) + " is safe" }), el("p", { text: p.safe }));
      if (dep) add(el("p", { cls: "why", text: dep.why }));
    }
  }

  // ---- per-frame DOM mirror: Now, phase, act card, banner, stamp, finding chip, end card (all real text)
  let lastKey = "";
  function drawDom(t) {
    const st = stateAt(story, t), c = M.at(t), b = c.beat, rs = c.rs, si = st.stageIndex, stage = story.stages[si];
    const key = st.beatId + "|" + st.stage;
    if (key !== lastKey) {
      $("now").textContent = st.now; $("now").classList.toggle("long", st.now.length > 100);
      $("beattitle").textContent = st.beat ? st.beat.title : "";
      $("beatno").textContent = st.beat ? "Step " + (st.index + 1) + " of " + story.beats.length : "";
      $("phase").textContent = st.stageName;
      $("actlbl").textContent = "Act " + (ROMAN[si] || si + 1) + (stage.act && stage.act !== stage.name ? " · " + stage.act : "");
      stageBtns.forEach((x, k) => { if (k === si) x.setAttribute("aria-current", "step"); else x.removeAttribute("aria-current"); x.classList.toggle("past", k < si); });
      lastKey = key;
    }
    // act title: the first beat of a stage opens with a full-width title band for 1.5 s (never with the stamp or the end card)
    const firstOfStage = M.beats.find((x) => x.t >= stage.t);
    const actOn = firstOfStage === b && rs < 1.8 && view.depth === 1 && b !== M.key.finding && b !== M.key.done && !view.fixOn;
    $("actno").textContent = "Act " + (ROMAN[si] || si + 1) + (stage.name && stage.act && stage.act !== stage.name ? " · " + stage.name : "");
    $("actname").textContent = stage.act || stage.name; $("actwhat").textContent = stage.what;
    $("actcard").classList.toggle("on", actOn); $("actcard").dataset.act = String(si % 5);
    // target lock: about 2 s into the film the set powers up and the subject of the story is named (lens words only: story values)
    const clock0 = Math.max(0, M.since(M.beats[0], t)), subj = story.subject;
    const lockOn = !!subj && !actOn && view.depth === 1 && !view.fixOn && b !== M.key.finding && b !== M.key.done && (view.calm ? b === M.beats[0] : clock0 >= 2 && clock0 < 7);
    if (subj) { $("lockeye").textContent = "Target"; $("lockref").textContent = subj.ref; $("locksub").textContent = [subj.severity, subj.label].filter(Boolean).join(" · "); }
    $("lock").classList.toggle("on", lockOn);
    // banner: one short story line while its beat runs
    const bannerOn = !!b.banner && b !== M.key.finding && b !== M.key.done && !actOn && !view.fixOn;
    $("banner").textContent = bannerOn ? b.banner : ""; $("banner").classList.toggle("on", bannerOn); $("banner").classList.toggle("scope", b.type === "scope");
    // signature stamp at the finding beat (or the fix holding, in the replay)
    const F = M.key.finding, sf = M.since(F, t), stamp = $("stamp"), fixedNow = () => view.fixOn && M.fix;
    const stampOn = !!F && b === F && (view.calm || rs >= 0.2);
    if (F) {
      const fixed = view.fixOn && M.fix;
      const sev = F.severity || (story.subject && story.subject.severity);
      const big = fixed ? M.fix.after || M.fix.text : F.title;
      $("stampeye").textContent = fixed ? "What if · not the recorded run" : story.subject ? story.subject.ref : st.stageName;
      $("stampbig").textContent = big;
      $("stampsub").textContent = fixed ? M.fix.afterNote || M.fix.text : [sev, story.subject && story.subject.label].filter(Boolean).join(" · ") || F.banner || F.plain;
      stamp.classList.toggle("fixed", !!fixed); stamp.classList.toggle("long", big.length > 16);
    }
    stamp.classList.toggle("on", stampOn); stamp.classList.toggle("calm", view.calm);
    // the first 1.2 s of the proof the card fills the stage (one slam, one glitch); then it settles to the card (never in calm)
    const slam = stampOn && !view.calm && !fixedNow() && view.depth === 1 && rs < 1.55; // only on the Story level: the drawer stays readable at the others
    stamp.classList.toggle("big", slam); stageEl.classList.toggle("slam", slam);
    $("stampbig").dataset.t = $("stampbig").textContent;
    // the proof flash: one warm burst of light behind the cards, 1.2 s, never in calm
    $("flash").style.opacity = F && b === F && !view.calm && view.depth === 1 && !view.fixOn ? String(+(0.55 * Math.pow(Math.max(0, 1 - rs / 1.2), 2)).toFixed(3)) : "0";
    stageEl.classList.toggle("letterbox", !!F && b === F && !view.calm && view.depth === 1); // the film frame closes in for the proof, then opens
    // the finding chip keeps the finding on screen after the stamp
    const endOn = (M.key.done ? t >= M.key.done.t : st.ended) && !view.fixOn;
    const chipOn = !!F && sf >= 0 && b !== F && !view.fixOn && !(endOn && view.depth === 1);
    $("findchip").hidden = !chipOn;
    if (chipOn) { const sev = F.severity || (story.subject && story.subject.severity); $("findtext").textContent = F.title + (sev ? " · " + sev : ""); }
    // end card: at the "done" beat, or at the end of the timeline when the story has no "done"
    $("endcard").hidden = !endOn;
    if (endOn && !$("endcard").dataset.filled) fillEnd();
  }
  function fillEnd() {
    const out = story.outcome || {}, D = M.key.done;
    $("endcard").dataset.filled = "1";
    $("endeye").textContent = story.subject ? story.subject.ref + " · " + story.id : story.id;
    $("endhead").textContent = out.headline || (D && (D.banner || D.title)) || story.title;
    $("endhead").classList.toggle("bad", T.hasFinding);
    const nums = $("endnums"); nums.textContent = "";
    const pts = out.points && out.points.length ? out.points : [{ label: "requests", count: "requests" }, { label: "steps", value: String(T.beats) }];
    for (const p of pts) {
      let v = p.value;
      if (p.count === "requests") v = String(T.requests);
      if (p.count === "findTime") v = M.key.finding ? Math.round(M.key.finding.t) + "s" : null;
      if (v == null) continue;
      nums.append(el("li", {}, el("b", { text: v }), el("span", { text: p.label })));
    }
    $("endnext").textContent = out.next || ""; $("endnext").hidden = !out.next;
  }

  // ---- layout and the frame loop (the player runs its own clock; this loop only draws)
  function layoutStage() {
    const r = stageEl.getBoundingClientRect();
    world.resize(Math.round(r.width), Math.round(r.height), view.depth > 1 ? 416 : 0);
    for (const L of labelEls.values()) L.w = 0;
    dirty = true;
  }
  addEventListener("resize", layoutStage);
  let lastT = -1, moving = false;
  function frame(now) {
    const t = player.t;
    if (t !== lastT || dirty || moving || world.explore) {
      moving = world.update(t, view, now);
      drawDom(t); drawDrawer(t); placeLabels(t);
      lastT = t; dirty = false;
    }
    requestAnimationFrame(frame);
  }

  // ---- the contract for the gate and the validator (blocks/player/lens.mjs)
  // labels() is [] on purpose: every label is a DOM button marked data-wow="label", so the gate measures the real boxes,
  // and no text is drawn inside the canvas (blocks/player README: "DOM lenses: []").
  const lens = exposeLens(player, { onDepth, onCalm, labels: () => [], calm: prefersCalm() || q.get("calm") === "1" });
  setTheme(view.theme, false); onCalm(lens.calmOn); layoutStage();
  if (q.get("depth")) lens.setDepth(+q.get("depth"));
  if (q.get("t")) player.seek(+q.get("t"));
  if (q.get("fix") === "1" && M.fix) setFix(true, false);
  if (!lens.calmOn && q.get("paused") !== "1") player.play(); // calm mode never autoplays (R17)
  requestAnimationFrame(frame);
}
start();
