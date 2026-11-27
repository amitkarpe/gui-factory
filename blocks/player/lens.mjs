// The window.__lens contract. The gate and the validator drive every lens through it.
//   seek(t) play() pause() speed(x) depth(n) calm(on) state() labels()
//   state() -> {t, beatId, stage, now, depth, calm, playing, speed, mode}, where t, beatId, stage and now come from stateAt(t).
// The lens keeps the DOM true to state(): the element marked data-wow="now" shows `now`,
// data-wow="phase" shows the stage name, data-wow="theme" switches light and dark.

export function prefersCalm() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// p: the player. onDepth(n) and onCalm(on) redraw the lens; both are required.
// labels(): canvas and WebGL lenses return their drawn label boxes [{x, y, w, h, text}] in CSS pixels (R14).
export function exposeLens(p, { onDepth, onCalm, labels = () => [], depth = 1, calm = prefersCalm() } = {}) {
  if (typeof onDepth !== "function" || typeof onCalm !== "function") throw new Error("exposeLens needs onDepth and onCalm");
  const lens = {
    depth: depth,
    calmOn: Boolean(calm),
    seek(t) { p.seek(t); },
    play() { p.play(); },
    pause() { p.pause(); },
    speed(x) { p.setMode("play"); p.setSpeed(x); },
    setDepth(n) {
      const d = Math.max(1, Math.min(4, Math.round(Number(n)) || 1));
      lens.depth = d; onDepth(d);
    },
    setCalm(on) {
      lens.calmOn = Boolean(on);
      if (lens.calmOn) p.pause();
      onCalm(lens.calmOn);
    },
  };
  const api = Object.freeze({
    seek: lens.seek, play: lens.play, pause: lens.pause, speed: lens.speed,
    depth: (n) => lens.setDepth(n),
    calm: (on) => lens.setCalm(on),
    labels: () => labels(),
    state: () => {
      const s = p.state();
      return { t: s.t, beatId: s.beatId, stage: s.stage, now: s.now, depth: lens.depth, calm: lens.calmOn, playing: s.playing, speed: s.speed, mode: s.mode };
    },
  });
  Object.defineProperty(window, "__lens", { value: api, configurable: false, enumerable: false, writable: false });
  return lens;
}
