// Player controls: play/pause, previous/next beat, scrubber with beat marks, speed 1x 2x 4x 8x, step mode, time.
// Keys: Space play/pause, Left/Right previous/next beat, Up/Down speed, Home/End. Style: ./player.css (tokens --pl-*).
// Built with DOM calls only (no string HTML), so story text can never become markup.
import { SPEEDS } from "./player.mjs";

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function button(cls, text, label) {
  const b = el("button", cls, text);
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  return b;
}
export function mmss(s) {
  s = Math.max(0, Math.round(s));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

export function mountControls(root, p, opts = {}) {
  const S = p.story;
  const bar = el("div", "pl-bar");
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Player");

  const prev = button("pl-btn", "◀◀", "Previous moment");
  const play = button("pl-btn pl-main", "", "Play");
  play.dataset.wow = "primary";
  const next = button("pl-btn", "▶▶", "Next moment");

  const scrub = el("div", "pl-scrub");
  const marks = el("div", "pl-marks");
  marks.setAttribute("aria-hidden", "true");
  S.beats.forEach((b) => {
    const m = el("span", "pl-mark" + (b.finding ? " pl-find" : ""));
    m.style.left = (b.t / S.duration) * 100 + "%";
    m.title = mmss(b.t) + "  " + b.title;
    m.addEventListener("click", () => p.seek(b.t));
    marks.append(m);
  });
  const range = el("input", "pl-range");
  range.type = "range"; range.min = "0"; range.max = String(S.duration); range.step = "0.1"; range.value = "0";
  range.setAttribute("aria-label", "Time in the story");
  scrub.append(marks, range);

  const time = el("span", "pl-time");
  const speeds = el("div", "pl-speeds");
  speeds.setAttribute("role", "group");
  speeds.setAttribute("aria-label", "Speed");
  const speedBtns = SPEEDS.map((x) => {
    const b = button("pl-btn pl-sm", x + "x"); // the visible text is the name (WCAG 2.5.3); the group says "Speed"
    b.addEventListener("click", () => { p.setMode("play"); p.setSpeed(x); });
    speeds.append(b);
    return b;
  });
  const step = button("pl-btn pl-sm", "Step", "Step mode: stop at every moment");
  step.addEventListener("click", () => p.setMode(p.mode === "step" ? "play" : "step"));

  bar.append(prev, play, next, scrub, time, speeds, step);
  root.replaceChildren(bar);

  function paint() {
    play.textContent = p.playing ? "❚❚" : "▶";
    play.setAttribute("aria-label", p.playing ? "Pause" : "Play");
    speedBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(p.mode === "play" && SPEEDS[i] === p.speed)));
    step.setAttribute("aria-pressed", String(p.mode === "step"));
  }
  function tick(t) {
    range.value = String(t);
    range.setAttribute("aria-valuetext", mmss(t) + " of " + mmss(S.duration));
    time.textContent = mmss(t) + " / " + mmss(S.duration);
  }
  play.addEventListener("click", () => p.toggle());
  prev.addEventListener("click", () => p.jump(-1));
  next.addEventListener("click", () => p.jump(1));
  range.addEventListener("input", () => p.seek(Number(range.value)));
  p.on("play", paint).on("pause", paint).on("speed", paint).on("mode", paint).on("tick", tick);
  paint(); tick(p.t);

  const onKey = (e) => onPlayerKey(p, e);
  if (opts.keys !== false) document.addEventListener("keydown", onKey);
  return { bar, range, destroy() { document.removeEventListener("keydown", onKey); } };
}

// The player keys. No DOM calls, so the unit tests drive it with plain objects.
export function onPlayerKey(p, e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return false;
  const t = e.target || {}, tag = t.tagName;
  const slider = tag === "INPUT" && t.type === "range";
  if (e.key === " " && slider) { p.toggle(); e.preventDefault(); return true; } // Space on the focused scrubber plays and pauses
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || t.isContentEditable) return false; // the slider keeps its own arrows
  if (e.key === " " && tag === "BUTTON") return false; // the focused button clicks itself
  const i = SPEEDS.indexOf(p.speed);
  if (e.key === " ") p.toggle();
  else if (e.key === "ArrowRight") p.jump(1);
  else if (e.key === "ArrowLeft") p.jump(-1);
  else if (e.key === "ArrowUp") { p.setMode("play"); p.setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]); }
  else if (e.key === "ArrowDown") { p.setMode("play"); p.setSpeed(SPEEDS[Math.max(0, i - 1)]); }
  else if (e.key === "Home") p.seek(0);
  else if (e.key === "End") p.seek(p.story.duration);
  else return false;
  e.preventDefault();
  return true;
}
