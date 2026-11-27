import "./style.css";
import { loadStory, storyPathFrom, stateAt, createPlayer, mountControls, exposeLens, prefersCalm } from "./contract";
import { buildWorld, fmt, clamp01 } from "./model";
import type { World } from "./model";
import { buildMap } from "./map";
import type { Frame } from "./map";
import { buildInside } from "./inside";
import { buildWhy, outcomeCard } from "./why";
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
  const ui = { manual: null as number | null, sel: null as string | null, fix: false, calm: prefersCalm(), theme: readTheme(), endClosed: false };
  document.documentElement.dataset.theme = ui.theme;
  document.title = "X-ray Blueprint · " + story.title;

  // ---------- skeleton ----------
  const themeBtn = h("button", { class: "btn", type: "button", "data-wow": "theme" });
  const calmBtn = h("button", { class: "btn", type: "button", "data-wow": "calm" });
  const crumbs = h("nav", { class: "crumbs", "aria-label": "Depth you are at" });
  const top = h("header", { class: "top" },
    h("div", { class: "brand" }, h("span", { class: "logo", "aria-hidden": "true" }), h("div", {}, h("p", { class: "brand-name" }, "X-ray Blueprint"), h("h1", { class: "story-title" }, story.title))),
    crumbs,
    h("div", { class: "tools" }, calmBtn, themeBtn));

  const phases = h("ol", { class: "phases", "aria-label": "Phases" });
  const phaseEls = story.stages.map((st: any, i: number) => { const li = h("li", { "data-stage": st.id }, h("span", { class: "ph-n" }, String(i + 1)), st.name); phases.append(li); return li; });
  const phaseNow = h("span", { class: "phase-now", "data-wow": "phase" });
  const nowLine = h("p", { class: "now-line", "data-wow": "now" });
  let lastNowId: string | null | undefined;
  const nowBand = h("section", { class: "now-band", "aria-live": "polite", "aria-label": "What happens now" }, phases, h("div", { class: "now-row" }, h("div", { class: "now-meta" }, h("span", { class: "now-k" }, "Now"), phaseNow), nowLine));

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as SVGSVGElement;
  svg.setAttribute("class", "map"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Blueprint map of the places and links");
  const sMap = h("div", { class: "scene s-map" }, svg);
  const sInside = h("div", { class: "scene s-inside" });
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
  const stage = h("main", { class: "stage", "data-wow": "stage" }, scan, slam, h("div", { class: "stage-head" }, depthTag, nextChip, banner), sMap, sInside, sWhy, endWrap);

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
    h("section", { class: "card depths", "aria-label": "Go deeper" }, h("h2", {}, "Go deeper"), h("div", { class: "depth-list" }, ...depthBtns), depthHint, followBtn),
    fixSwitch ? h("section", { class: "card fix-card-side" }, fixSwitch) : null,
    explain);

  // Player bar: the shared controls (play, previous, next, scrubber with beat marks, speeds, step, keys).
  const bar = h("footer", { class: "bar" });
  sMap.append(legend);
  // Boxes and parts are named by their own visible words; this shared hint says what a click does.
  const hint = h("p", { id: "hint-trace", hidden: true }, "Show what touched it.");
  app.replaceChildren(top, nowBand, h("div", { class: "main" }, stage, side), bar, hint);
  mountControls(bar, clock);
  const markEls = [...bar.querySelectorAll<HTMLElement>(".pl-mark")];

  // ---------- scenes ----------
  const map = buildMap(world, svg, select);
  const inside = buildInside(world, sInside, select);
  const why = buildWhy(world, sWhy);
  function setOrigins() {
    const fb = world.focus ? svg.querySelector(`[data-id="${CSS.escape(world.focus)}"] rect`) : null;
    const st = stage.getBoundingClientRect();
    const r = fb ? fb.getBoundingClientRect() : st;
    const ox = r.left + r.width / 2 - st.left, oy = r.top + r.height / 2 - st.top;
    stage.style.setProperty("--ox", ox + "px"); stage.style.setProperty("--oy", oy + "px");
  }
  requestAnimationFrame(() => { inside.relayout(); setOrigins(); render(); });
  addEventListener("resize", () => { inside.relayout(); setOrigins(); });

  function select(id: string) { ui.sel = ui.sel === id ? null : id; render(); }

  const lens = exposeLens(clock, {
    onDepth: (n) => { ui.manual = n; render(); },
    onCalm: (on) => { ui.calm = on; render(); },
    depth: 1, calm: ui.calm,
  });
  function setDepth(n: number) { lens.setDepth(n); }

  // ---------- render: everything from t ----------
  let lastExplainKey = "", lastEnd = false;
  const endT = world.done ? world.done.t : D;
  function render() {
    const t = clock.t;
    const st = stateAt(story, t);
    const bi = st.index;
    const beat = st.beat || { id: null, t: 0, title: story.title, why: story.goal, from: null, to: null };
    const next = story.beats.slice(bi + 1).find((b: any) => b.t > beat.t) || null;
    const stg = story.stages.find((x: any) => x.id === st.stage) || story.stages[0];
    const depth = ui.manual ?? world.autoDepth(t);
    lens.depth = depth; // __lens.state().depth always tells the depth on screen, also when the camera moved by itself
    // From 2x up the finding moment is a steady highlight: no beam, wave or flash (WCAG 2.3.1: at most 3 flashes a second).
    const still = clock.mode === "play" && clock.speed >= 2;
    const f: Frame = { t, bi, beat, next, depth, calm: ui.calm, still, fix: ui.fix, sel: ui.sel, sigAt: world.finding ? (ui.manual === null ? world.diveAt : world.finding.t) : 0 };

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
    [sMap, sInside, sWhy].forEach((sc, i) => { const on = i === 0 ? depth <= 2 : i === 1 ? depth === 3 : depth === 4; sc.toggleAttribute("inert", !on); sc.setAttribute("aria-hidden", String(!on)); });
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
    why.update(ui.fix);

    // Signature glow on the stage edge: a function of t, 1 s at the finding, then calm.
    const sg = world.finding && !ui.calm && !still ? clamp01((t - world.finding.t) / world.sig) : 0;
    stage.style.setProperty("--sig", (t >= (world.finding?.t ?? Infinity) && sg < 1 ? Math.sin(Math.PI * sg) : 0).toFixed(3));
    toggle(document.documentElement, "playing", clock.playing);
    // The proof lands as one red flash (a single pulse, under 0.5 s), at the finding only. Not at 2x and up, not in calm mode.
    const slamV = world.finding && !ui.calm && !still && t >= world.finding.t ? Math.pow(1 - clamp01((t - world.finding.t) / (world.sig * 0.25)), 2) : 0;
    stage.style.setProperty("--slam", slamV.toFixed(3));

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
    const el = e.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (/^[1-4]$/.test(e.key)) setDepth(+e.key);
    else if (e.key === "Escape") { if (ui.sel) { ui.sel = null; render(); } else setDepth(1); }
  });

  render();
  if (!lens.calmOn && params.get("play") !== "0") clock.play();
}
