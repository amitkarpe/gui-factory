// Stub lens: the smallest page that keeps the window.__lens contract. The gate must PASS it.
// bad-lens/ reuses start() with planted faults. Built with DOM calls only; no string HTML.
import { loadStory, storyPathFrom, stateAt, totals } from "/blocks/story/index.mjs";
import { createPlayer } from "/blocks/player/player.mjs";
import { mountControls } from "/blocks/player/controls.mjs";
import { exposeLens, prefersCalm } from "/blocks/player/lens.mjs";

const $ = (id) => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

export async function start(opt = {}) {
  const story = await loadStory(storyPathFrom(location.search));
  const theme = { dark: Boolean(opt.darkDefault) };
  document.documentElement.dataset.theme = theme.dark ? "dark" : "light";
  document.title = story.title;
  $("title").textContent = opt.fixedTitle || story.title;

  const p = createPlayer(story, { speed: 1, mode: "play" });
  mountControls($("controls"), p);

  // Phase strip and actor labels come from the story; nothing is hard-coded.
  const phases = story.stages.map((s) => { const li = el("li", "phase", s.name); $("phases").append(li); return li; });
  const actors = {};
  for (const [id, a] of Object.entries(story.actors)) { const c = el("li", "actor", a.name); c.dataset.wow = "label"; actors[id] = c; $("actors").append(c); }

  const depthBtns = [1, 2, 3, 4].map((n) => {
    const b = el("button", "dbtn", ["Story", "Connections", "Parts", "Why it matters"][n - 1]);
    b.type = "button"; b.addEventListener("click", () => lens.setDepth(n)); $("depths").append(b); return b;
  });

  function depthLines(s, d) {
    const b = s.beat;
    if (d === 1) return [b ? b.title : story.title];
    if (d === 2) return (story.links || []).map((l) => l.label);
    if (d === 3) return Object.values(story.places).filter((x) => x.kind === "part").map((x) => x.name);
    return [b ? b.why : story.goal];
  }

  function render() {
    const s = stateAt(story, p.t);
    $("now").textContent = s.now;
    $("phase").textContent = s.stageName;
    phases.forEach((li, i) => li.classList.toggle("on", i === s.stageIndex));
    for (const [id, c] of Object.entries(actors)) c.classList.toggle("on", id === s.actor);
    depthBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i + 1 === lens.depth)));
    $("depth-name").textContent = depthBtns[lens.depth - 1].textContent;
    $("depth-body").replaceChildren(...depthLines(s, lens.depth).map((x) => el("li", null, x)));
    const f = $("finding");
    f.hidden = !s.finding;
    if (s.finding) $("finding-title").textContent = s.finding.title;
    const end = $("end");
    end.hidden = !s.ended;
    if (s.ended) {
      const n = totals(story);
      $("end-headline").textContent = story.outcome ? story.outcome.headline : story.title;
      $("end-numbers").textContent = n.requests + " requests, " + n.findings + " findings, " + n.beats + " moments";
    }
    if (opt.renderHook) opt.renderHook(s, lens);
  }

  const lens = exposeLens(p, {
    onDepth: () => render(),
    onCalm: (on) => { document.documentElement.dataset.calm = on ? "on" : "off"; $("calm").setAttribute("aria-pressed", String(on)); render(); },
    calm: opt.ignoreCalm ? false : prefersCalm(),
  });
  $("calm").addEventListener("click", () => window.__lens.calm(!lens.calmOn));
  $("theme").addEventListener("click", () => {
    theme.dark = !theme.dark;
    document.documentElement.dataset.theme = theme.dark ? "dark" : "light";
    $("theme").setAttribute("aria-pressed", String(theme.dark));
  });
  document.documentElement.dataset.calm = lens.calmOn ? "on" : "off";
  $("calm").setAttribute("aria-pressed", String(lens.calmOn));

  // staleSeek (a planted fault): redraw only while playing, so a scrub leaves the old screen.
  p.on("tick", () => { if (!(opt.staleSeek && !p.playing)) render(); }).on("beat", () => {
    const n = $("now");
    if (!lens.calmOn) { n.classList.remove("enter"); void n.offsetWidth; n.classList.add("enter"); }
  });
  render();
  if (!lens.calmOn && !opt.noAutoplay) p.play();
  return { story, player: p, lens, render };
}
