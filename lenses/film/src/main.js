// Film lens: wiring. The story comes only through blocks/story; the clock, transport and window.__lens come from blocks/player.
// Every visible text is a story value or a short lens word (button names). Story values reach the page only via textContent.
import "./style.css";
import { loadStory, storyPathFrom, stateAt, totals, createPlayer, mountControls, exposeLens, prefersCalm, MOMENT, holdSeconds } from "./contract.js";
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
const wc = (x) => String(x || "").trim().split(/\s+/).filter(Boolean).length;
const words = (x, n) => { const w = String(x || "").trim().split(/\s+/).filter(Boolean); return w.length <= n ? w.join(" ") : w.slice(0, n).join(" ").replace(/[,;:.\s]+$/, ""); }; // the stage carries few words; the caption carries the sentence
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
    else if (a.kind === "actor") { // the robot wears its own name (the story's word), so the picture reads without the caption
      const ac = A[a.aid];
      node = el("button", { type: "button", cls: "lbl actor", "data-wow": "label", onclick: () => select(ac.place || M.focusNode) },
        el("span", { cls: "dots", "aria-hidden": "true" }, el("i", { style: "background:" + (ac.color || "#64748b") })), el("span", { cls: "name", text: ac.name.replace(/\s*#\d+$/, "") }), el("span", { cls: "sr", text: ". Go deeper" }));
    } else if (a.kind === "fleet") node = el("button", { type: "button", cls: "lbl fleet", "data-wow": "label", onclick: () => select(M.focusNode) }, el("span", { cls: "name", text: M.fleet.n + " " + M.fleet.label }), el("span", { cls: "sr", text: ". Go deeper" }));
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
    const nm = node.querySelector(".name"), rec = { node, w: 0, h: 0, mode: null, words: wc(nm ? nm.textContent : node.textContent) }; labelEls.set(a.id, rec); return rec;
  }
  let labelRoom = 8; // the words left on the stage for labels while the film plays (set by drawDom)
  const hit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  function placeLabels(t) {
    const b = M.at(t).beat, d = view.depth;
    const mo = world.moment, mdim = !!mo && !player.playing && d === 1 && !view.fixOn;
    // while the film plays the stage carries at most 8 words (the full sentence is in the caption): the moment's own labels come first (the fleet, the actor, the tower), then the beat's place;
    // the other words on the stage (title, counter, cards) are counted by drawDom into labelRoom
    const playing = player.playing && d === 1 && !view.fixOn && !world.explore, mOn = !!mo && d === 1 && !view.fixOn, wf = M.fleet;
    stageEl.classList.toggle("play", playing);
    const mNode = mOn ? (P[mo.target] && P[mo.target].kind === "part" ? M.parentOf(mo.target) : mo.target) : null;
    let room = playing ? labelRoom : Infinity;
    const want = world.anchors().filter((a) => {
      if (a.hidden || a.at.z >= 1) return false;
      if (a.kind === "actor") { // the robot's name, unless the place it stands in already says the same words
        const home = P[A[a.aid].place], same = !!home && (home.short || home.name) === A[a.aid].name.replace(/\s*#\d+$/, "") && (!mOn || mNode === A[a.aid].place);
        return !same && (mOn ? a.aid === mo.actor : playing && a.aid === b.actor);
      }
      if (a.kind === "fleet") return !!wf && (mOn || !playing);
      if (playing && mOn) return a.id === mNode; // the moment owns the stage while it plays: its own labels only
      if (a.kind === "part") return d >= 3 || b.place === a.id;
      if (a.kind === "link") return d === 2;
      if (a.kind === "reach") return d >= 3 && a.k === 0 && M.key.finding && t >= M.key.finding.t && !view.fixOn && !(M.key.cleanup && t >= M.key.cleanup.t);
      return true;
    });
    const prio = (a) => mOn ? (a.kind === "fleet" ? 0 : a.kind === "actor" ? 1 : 2) : (a.id === b.place || a.id === view.selected ? 0 : a.kind === "actor" ? 1 : a.kind === "part" ? 1 : a.kind === "node" || a.kind === "reach" ? 2 : a.kind === "fleet" ? 3 : a.kind === "link" ? 3 : 4);
    want.sort((x, y) => prio(x) - prio(y));
    const sr = stageEl.getBoundingClientRect();
    const rel = (r) => ({ x: r.left - sr.left - 6, y: r.top - sr.top - 6, w: r.width + 12, h: r.height + 12 });
    const thin = $("app").classList.contains("thin");
    const blocks = ["whatif", "actcard", "lock", "findchip", "drawer", "endcard", "whatifbanner", "mtitle", "mflow", "aft", "mwall", "mcount"].map((id) => $(id))
      .filter((n) => !n.hidden && (n.classList.contains("on") || !["actcard", "lock", "mtitle", "mflow", "mwall", "mcount"].includes(n.id)) && !(thin && n.id === "whatif") && !(n.id === "mtitle" && slamBlocks))
      .map((n) => rel((n.id === "actcard" ? n.firstElementChild || n : n).getBoundingClientRect()));
    if (slamBlocks && $("mtitle").classList.contains("on")) for (const r of slamBlocks) blocks.push({ x: r.x - 6, y: r.y - 6, w: r.w + 12, h: r.h + 12 });
    // the chrome overlays: the whole bars when they show, only the caption when they have faded to a thin bar
    for (const n of thin ? [$("now")] : [$("top"), $("dock")]) blocks.push(rel(n.getBoundingClientRect()));
    const orbs = world.orbBoxes(); // labels never sit on an actor
    const placed = [], used = new Set(); let lines = "";
    for (const a of want) {
      const L = labelFor(a);
      if (playing && L.words > room) continue; // over the word budget: this label waits
      L.node.hidden = false;
      if (L.mode !== playing) { L.mode = playing; L.w = 0; } // the port and the hit tag are hidden while it plays: measure again
      if (!L.w) { L.w = L.node.offsetWidth; L.h = L.node.offsetHeight; }
      const { x, y } = a.at, w = L.w, h = L.h;
      const cands = a.kind === "part" ? [[22, -h / 2], [-w - 22, -h / 2], [22, -h - 6], [22, 6]]
        : a.kind === "area" || a.kind === "network" || a.kind === "outside" ? [[0, 6], [0, -h - 6], [8, 12], [-w, 6]]
        : a.kind === "actor" ? [[-w / 2, -h - 6], [-w / 2, 8], [14, -h / 2], [-w - 14, -h / 2]]
        : a.kind === "fleet" ? [[-w / 2, 4], [-w / 2, -h - 4], [-w / 2, 40]]
        : [[-w / 2, -h - 18], [-w / 2, 16], [22, -h / 2], [-w - 22, -h / 2], [16, -h - 16], [-w - 16, -h - 16], [-w / 2, -h - 48], [-w / 2, 44]];
      let ok = null;
      for (const [dx, dy] of cands) {
        const box = { x: x + dx, y: y + dy, w, h };
        if (box.x < 8 || box.y < 8 || box.x + w > sr.width - 8 || box.y + h > sr.height - 8) continue;
        if (placed.some((p) => hit(p, box, 4)) || blocks.some((p) => hit(p, box, 0)) || (a.kind !== "actor" && orbs.some((p) => hit(p, box, 2)))) continue;
        ok = box; break;
      }
      if (!ok) { L.node.hidden = true; continue; }
      placed.push(ok); used.add(a.id); if (playing) room -= L.words;
      L.node.style.transform = "translate(" + Math.round(ok.x) + "px," + Math.round(ok.y) + "px)";
      L.node.classList.toggle("active", a.id === b.place);
      L.node.classList.toggle("sel", a.id === view.selected && a.id !== b.place);
      L.node.classList.toggle("dim", d >= 3 && a.kind === "node" && a.id !== M.focusNode && a.id !== view.selected);
      L.node.classList.toggle("mdim", mdim && a.kind !== "actor" && a.kind !== "fleet" && !mo.focus.includes(a.id)); // during a moment (paused or stepped), labels that are not part of it fade to 20%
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

  // ---- per-frame DOM mirror: Now, phase, act card, moment text, flash, finding chip, end card (all real text)
  let lastKey = "";
  function drawDom(t) {
    const st = stateAt(story, t), c = M.at(t), b = c.beat, rs = c.rs, si = st.stageIndex, stage = story.stages[si];
    const key = st.beatId + "|" + st.stage + "|" + st.now; // the caption changes inside a beat: the cause in a climax anticipation
    if (key !== lastKey) {
      $("now").textContent = st.now; $("now").classList.toggle("long", st.now.length > 100);
      $("beattitle").textContent = st.beat ? st.beat.title : "";
      $("beatno").textContent = st.beat ? "Step " + (st.index + 1) + " of " + story.beats.length : "";
      $("phase").textContent = st.stageName;
      $("actlbl").textContent = "Act " + (ROMAN[si] || si + 1) + (stage.act && stage.act !== stage.name ? " · " + stage.act : "");
      stageBtns.forEach((x, k) => { if (k === si) x.setAttribute("aria-current", "step"); else x.removeAttribute("aria-current"); x.classList.toggle("past", k < si); });
      lastKey = key;
    }
    const mo = world.moment, mp = mo ? mo.phase : "", show = !!mo && view.depth === 1 && !view.fixOn;
    // the title shows at the reveal, and at the impact when the film is paused or stepped to the beat (while it plays, the impact is a 0.3 s freeze with no title)
    // a rescue with a row of servers holds its title until the last one is green (world.fleet.doneAt, and the kit's titleOn when the story has it)
    const wf = world.fleet, rescueFleet = show && mo.type === "rescue" && !!wf, greenAll = !rescueFleet || (t >= wf.doneAt && mo.titleOn !== false); // titleOn: the kit's rule, false while a server is still red
    const titleOn = show && !!mo.title && greenAll && (mp === "reveal" || (mp === "impact" && !player.playing));
    $("beattitle").style.visibility = titleOn ? "hidden" : ""; // while the title is on the scene the eyebrow does not repeat it; until then the eyebrow keeps it
    // act title: the first beat of a stage opens with a soft title for 1.5 s (never over a moment or the end card)
    const firstOfStage = M.beats.find((x) => x.t >= stage.t);
    const actOn = firstOfStage === b && rs < 1.8 && view.depth === 1 && b !== M.key.finding && b !== M.key.done && !view.fixOn && !show;
    $("actno").textContent = "Act " + (ROMAN[si] || si + 1);
    $("actname").textContent = words(stage.act || stage.name, 3);
    $("actcard").classList.toggle("on", actOn); $("actcard").dataset.act = String(si % 5);
    // target lock: about 2 s into the film the set powers up and the subject of the story is named (a few words)
    const clock0 = Math.max(0, M.since(M.beats[0], t)), subj = story.subject;
    const lockOn = !!subj && !actOn && !show && view.depth === 1 && !view.fixOn && b !== M.key.finding && b !== M.key.done && (view.calm ? b === M.beats[0] : clock0 >= 2 && clock0 < 7);
    // the card names the thing under test in the story's own plain words (the focus actor's name and role), not an id like a CVE number
    const fa = A[story.focus] || null;
    if (subj) { $("lockeye").textContent = "Target"; $("lockref").textContent = fa ? fa.name : subj.ref; $("locksub").textContent = fa ? fa.role || "" : subj.severity || ""; }
    $("lock").classList.toggle("on", lockOn);
    // the moment (momentAt): colour isolation is drawn by the world; here the title, the effect, the aftermath line, the one flash
    const bad = !!(mo && (mo.beat.finding || mo.beat.result === "fail" || mo.beat.severity));
    stageEl.classList.toggle("good", !!mo && !bad);
    stageEl.style.setProperty("--iso", world.iso.toFixed(3));
    const txt = (id, on, v) => { const n = $(id); if (on && n.textContent !== v) n.textContent = v; n.classList.toggle("on", on); };
    txt("mtitle", titleOn, titleOn ? words(mo.title, 3) : "");
    $("mtitle").toggleAttribute("data-moment-title", titleOn); // the gate looks for the visible moment title (RESCUE_TITLE_EARLY)
    poseTitle(titleOn && mo.type === "climax" ? t - mo.beat.t : null, titleOn && mo.type === "climax" ? slamWindow(mo.beat) : 0); // the slam is for the climax only: rescue and found titles keep their place
    // the aftermath sentence rides in the caption bar (the strip above the dock) through the pull-out, the held wide shot and the slow ease away (world.moment keeps the aftermath through that tail)
    const aft = show && !!mo.aftermath && (mp === "aftermath" || (mo.type === "rescue" && (rescueFleet ? greenAll : mp === "reveal"))) ? mo.aftermath : ""; // a rescue's line shows as its last server turns green
    if (aft && $("aft").textContent !== aft) $("aft").textContent = aft;
    $("aft").classList.toggle("on", !!aft); $("aft").classList.toggle("good", !!aft && !bad);
    // the wall that held: the words "Stops here" sit on its front edge while it glows green
    const wp = show && mp === "aftermath" && bad ? world.wallPoint() : null, mw = $("mwall");
    mw.classList.toggle("on", !!wp && !(mo.tail && world.tail < 0.8)); // it leaves first when the wide shot starts to ease away
    if (wp) { const sw = stageEl.clientWidth, sh = stageEl.clientHeight; mw.style.transform = "translate(" + Math.round(Math.max(70, Math.min(sw - 70, wp.x))) + "px," + Math.round(Math.max(90, Math.min(sh - 200, wp.y))) + "px) translate(-50%, -50%)"; }
    // one flash per moment, at the freeze frame (the player holds story time for 0.3 s: player.freezeP 0..1). Never in calm.
    const fp = player.freezeP;
    let fl = 0;
    if (show && !view.calm && mp === "impact") fl = mo.type === "climax" ? (fp == null ? 0 : 0.6 * Math.pow(1 - fp, 2)) : mo.type === "rescue" ? 0 : (player.speed >= 4 ? 0 : 0.35 * Math.pow(1 - mo.p, 2)); // found moments skip the flash at 4x and 8x; a rescue never flashes
    // WCAG 2.3.1: flashes are at least FLASH_GAP ms apart on the wall, at any speed
    if (fl > 0 && flashOn === 0) { if (performance.now() - flashAt >= FLASH_GAP) { flashOn = 1; flashAt = performance.now(); } else flashOn = -1; }
    if (fl === 0) flashOn = 0;
    if (flashOn < 0) fl = 0;
    $("flash").style.opacity = fl.toFixed(3);
    // the request counter ticks with each real request (the quiet stretches are never empty)
    const endOn = (M.key.done ? t >= M.key.done.t : st.ended) && !view.fixOn;
    const F = M.key.finding, sf = M.since(F, t);
    // the counter: the request count in the quiet stretches; with a row of servers, "N failing" from the impact until it reaches 0 (the rescue counts it down)
    const fOn = show && !!wf && ((mo.type === "climax" && mp !== "anticipation") || mo.type === "rescue"), nf = fOn ? (mo.failingNow != null && !mo.tail ? mo.failingNow : world.failing(t)) : 0; // the kit's failingNow
    const cnt = $("mcount"), cOn = fOn || (view.depth === 1 && !view.fixOn && !show && !endOn && st.requests > 0), cTxt = fOn ? nf + " failing" : st.requests + (st.requests === 1 ? " request" : " requests");
    if (cOn && cnt.textContent !== cTxt) { const had = cnt.textContent !== ""; cnt.textContent = cTxt; if (had && !view.calm) { cnt.classList.add("tick"); setTimeout(() => cnt.classList.remove("tick"), 180); } }
    cnt.classList.toggle("on", cOn); cnt.classList.toggle("fail", fOn && nf > 0); cnt.classList.toggle("ok", fOn && nf === 0);
    // the finding chip keeps the finding on screen after the stamp
    const chipOn = !!F && sf >= 0 && b !== F && !view.fixOn && !(endOn && view.depth === 1) && !(show && player.playing); // while the moment plays it owns the stage: the chip waits
    $("findchip").hidden = !chipOn;
    if (chipOn) { const sev = F.severity || (story.subject && story.subject.severity); $("findtext").textContent = words(F.title, 4) + (sev ? " · " + sev : ""); }
    // the stage word budget while the film plays: 8 words. Fixed words first (title, counter, wall, cards, chip), then the effect line if it fits, then the labels get what is left
    const playing = player.playing && view.depth === 1 && !view.fixOn && !world.explore;
    const onW = (id, ...ids) => ($(id).classList.contains("on") ? ids.reduce((n, i) => n + wc($(i).textContent), 0) : 0);
    let used = (titleOn ? wc($("mtitle").textContent) : 0) + (cOn ? wc(cTxt) : 0) + (wp ? 2 : 0) + onW("actcard", "actno", "actname") + onW("lock", "lockeye", "lockref", "locksub") + (chipOn ? wc($("findtext").textContent) : 0);
    const eff = show && mp === "reveal" && !!mo.effect ? words(mo.effect, 5) : "", effOn = !!eff && (!playing || used + wc(eff) + 3 <= 8); // 3 words stay free for the moment's own labels (the tower and the robot)
    txt("mflow", effOn, effOn ? eff : "");
    if (effOn) used += wc(eff);
    labelRoom = playing ? Math.max(0, 8 - used) : 99;
    // end card: at the "done" beat, or at the end of the timeline when the story has no "done"
    $("endcard").hidden = !endOn;
    if (endOn && !$("endcard").dataset.filled) fillEnd();
  }
  // Title slam (goal 5, plan v3 decision 4). The same #mtitle element, climax only. A pure function of story time d (seconds since the impact beat),
  // so a seek and a replay agree. While it plays: for the first SLAM_S (1 wall second at 1x = MOMENT.slow story seconds, so 0.5 s at 2x and 0.125 s at 8x)
  // it scales from SLAM_K to 1 over the lit scene (it grows upward from its bottom edge, so the effect line under it is never covered), then shrinks in SHRINK_S to a chip at the top left.
  // A paused or stepped frame (and Calm) shows the settled state for that time: full size at scale 1, or the chip, never mid-scale; Calm cuts to the chip with no shrink.
  let slamBlocks = null; // stage-relative rects (see poseTitle), for placeLabels
  const SHRINK_S = 0.075, SLAM_K = 1.3, CHIP_K = 0.3, TOP_FRAC = 0.17;
  // The slam lasts one wall second at 1x. Story time runs at the slower of the climax rate (MOMENT.slow) and the beat's own hold rate (a long Now line slows its beat), so the window in story seconds is that rate times 1 s.
  const slamWin = new Map();
  function slamWindow(beat) {
    if (!slamWin.has(beat)) { const i = story.beats.indexOf(beat), end = i + 1 < story.beats.length ? story.beats[i + 1].t : story.duration, gap = end - beat.t; slamWin.set(beat, Math.min(MOMENT.slow, gap <= 0 ? 1 : gap / Math.max(holdSeconds(story, beat), 1e-9))); }
    return slamWin.get(beat);
  }
  function poseTitle(d, SLAM_S) {
    const tm = $("mtitle");
    if (d == null) { slamBlocks = null; if (tm.classList.contains("slam")) { tm.classList.remove("slam", "chip"); tm.style.transform = ""; tm.style.removeProperty("--tm"); delete tm.dataset.pose; } return; }
    tm.classList.add("slam"); // first: its padding and border are part of the size we measure
    const w = tm.offsetWidth, h = tm.offsetHeight, sw = stageEl.clientWidth, sh = stageEl.clientHeight;
    const live = player.playing && !view.calm; // moving only while the film plays and Calm is off
    // the chip sits below the "What if" panel whenever the story has one, and always below the header. It does not look at the chrome fade (the .thin class, or the 0.4 s of opacity after it):
    // the panel is still on screen while it fades, and a chip that moved up when the fade began or ended would either land on it or jump
    const wi = $("whatif"), pr = wi.hidden ? null : wi.getBoundingClientRect(), chipY = pr ? Math.ceil(pr.bottom - stageEl.getBoundingClientRect().top) + 8 : 80;
    let k = 1, m = 0; // k: slam scale; m: 0 = full title, 1 = chip
    if (live) { if (d < SLAM_S) k = 1 + (SLAM_K - 1) * Math.pow(1 - Math.max(0, d) / SLAM_S, 3); else { const x = Math.min(1, (d - SLAM_S) / SHRINK_S); m = x * x * (3 - 2 * x); } }
    else m = d < SLAM_S ? 0 : 1;
    if (pr) k = Math.min(k, Math.max(1, (sw - 2 * (pr.right + 8)) / w)); // the panel is in view: a wide title does not grow into it
    const fullY = TOP_FRAC * sh + h * (1 - k), fullX = (sw - w * k) / 2; // grows upward: the bottom edge stays where the full title sits
    const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const mY = sm(m / 0.5), mX = sm((m - 0.3) / 0.7); // on its way to the chip it drops first and slides left after, so it never crosses the panel
    const X = fullX + (24 - fullX) * mX, Y = fullY + (chipY - fullY) * mY, S = k + (CHIP_K - k) * m;
    tm.classList.toggle("chip", m >= 1);
    tm.style.transform = "translate(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px) scale(" + S.toFixed(4) + ")"; tm.style.setProperty("--tm", m.toFixed(3));
    tm.dataset.pose = m >= 1 ? "chip" : k > 1 ? "slam" : m > 0 ? "shrink" : "full"; // for tests and the validator: the pose this frame
    // what the labels keep clear of: the full title (scale 1) and the chip, both for the whole life of the title, so the slam and the shrink never push a label around
    // (the full title is its text: the pill's padding and border draw nothing until it becomes the chip, so the labels keep the room they had before the slam)
    const cs = getComputedStyle(tm), iL = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), iR = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth), iT = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), iB = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
    slamBlocks = [{ x: (sw - w) / 2 + iL, y: TOP_FRAC * sh + iT, w: w - iL - iR, h: h - iT - iB }, { x: 24, y: chipY, w: w * CHIP_K, h: h * CHIP_K }];
    // the title also travels from the full pose to the chip (it drops, then slides left, shrinking all the way): keep the labels clear of the whole sweep, a box that is the same for the life of the title,
    // so a label never sits under the shrinking title and never moves while it shrinks (plan v3 decision 4; PR 60 validator P1-1). Sampled along the same path as above, at scale 1 for the first block.
    let sx0 = Infinity, sy0 = Infinity, sx1 = -Infinity, sy1 = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const q = i / 20, qy = sm(q / 0.5), qx = sm((q - 0.3) / 0.7), s = 1 + (CHIP_K - 1) * q, qxp = (sw - w) / 2 + (24 - (sw - w) / 2) * qx, qyp = TOP_FRAC * sh + (chipY - TOP_FRAC * sh) * qy;
      sx0 = Math.min(sx0, qxp); sy0 = Math.min(sy0, qyp); sx1 = Math.max(sx1, qxp + w * s); sy1 = Math.max(sy1, qyp + h * s);
    }
    slamBlocks.push({ x: sx0, y: sy0, w: sx1 - sx0, h: sy1 - sy0 });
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
    world.resize(Math.round(r.width), Math.round(r.height), view.depth > 1 ? 416 : 0, 48); // 48: the scene sits above the caption
    for (const L of labelEls.values()) L.w = 0;
    dirty = true;
  }
  addEventListener("resize", layoutStage);
  let lastT = -1, moving = false, flashOn = 0, flashAt = -1e9;
  const FLASH_GAP = 600;
  // chrome: while the film plays it fades to a thin bar (the caption stays); it returns on hover, pause, keyboard focus or a key, and stays in Explore and at the deeper levels
  let lastAct = -1e9;
  for (const ev of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(ev, () => { lastAct = performance.now(); $("app").classList.remove("thin"); }, { passive: true, capture: true }); // at once, so a Tab lands on a shown control
  const focusVisible = () => { const a = document.activeElement; return !!a && a !== document.body && a.matches(":focus-visible"); };
  function frame(now) {
    const t = player.t;
    $("app").classList.toggle("thin", player.playing && !world.explore && view.depth === 1 && performance.now() - lastAct > 2500 && !focusVisible());
    if (player.freezeP != null) dirty = true;
    if (t !== lastT || dirty || moving || world.explore) {
      view.freezeP = player.freezeP; view.playing = player.playing; view.speed = player.speed; moving = world.update(t, view, now);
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
