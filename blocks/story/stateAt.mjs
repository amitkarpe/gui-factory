// Story state at time t. Pure: no DOM, no clock, runs in Node and the browser.
// Every lens draws the moment t from this, so a seek and natural play give the same screen.
// The story object comes from goal 2's strict loader (./load.mjs); this file only reads it.

// Beat types that count as a request (R2 section 4, R3 R11). One rule for every lens.
export const REQUEST_TYPES = Object.freeze(["look", "probe", "try", "proof"]);

const EPS = 1e-6;

function clamp(t, story) {
  const n = Number(t);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(story.duration, n));
}

// Index of the current beat: the last beat with b.t <= t (beats share a t: the later one wins). -1 = before the first beat.
export function beatIndexAt(story, t) {
  t = clamp(t, story);
  let i = -1;
  for (let n = 0; n < story.beats.length; n++) if (story.beats[n].t <= t + EPS) i = n; else break;
  return i;
}

// Index of the current stage, from stage.t (docs/STORY-FORMAT.md, "State at time t"). Before the first stage: 0.
export function stageIndexAt(story, t) {
  t = clamp(t, story);
  let i = 0;
  story.stages.forEach((s, n) => { if (s.t <= t + EPS) i = n; });
  return i;
}

// The one sentence a lens shows as "now". Before the first beat: the story goal.
export function nowText(story, beat) {
  return beat ? beat.plain : story.goal;
}

// Everything a lens needs to draw the moment t, with no animation history.
export function stateAt(story, t) {
  t = clamp(t, story);
  const index = beatIndexAt(story, t);
  const beat = index >= 0 ? story.beats[index] : null;
  const stageIndex = stageIndexAt(story, t);
  const stage = story.stages[stageIndex];
  const past = story.beats.slice(0, index + 1);
  const finding = past.find((b) => b.finding === true) || null;
  return {
    t,
    beatId: beat ? beat.id : null,
    stage: stage.id,
    now: nowText(story, beat),
    beat,
    index,
    stageIndex,
    stageName: stage.name,
    actor: beat ? beat.actor : null,
    // Sum of beat.count (default 1) over request beats so far (docs/STORY-FORMAT.md, "State at time t" 3).
    requests: past.reduce((n, b) => n + (REQUEST_TYPES.includes(b.type) ? (Number.isFinite(b.count) ? b.count : 1) : 0), 0),
    findings: past.filter((b) => b.finding === true).length,
    finding,
    ended: t >= story.duration - EPS,
    progress: t / story.duration,
  };
}

// End-card numbers from one shared function (R11): all lenses show equal values for one story.
export function totals(story) {
  const end = stateAt(story, story.duration);
  return {
    beats: story.beats.length,
    stages: story.stages.length,
    requests: end.requests,
    findings: end.findings,
    duration: story.duration,
    result: story.outcome && story.outcome.result ? story.outcome.result : null,
    hasFinding: end.findings > 0,
    hasDone: story.beats.some((b) => b.type === "done"),
  };
}

// The minimum hold per beat in seconds at 1x: max(1 s, characters / 25) of the Now text (R5).
export function holdSeconds(story, beat) {
  return Math.max(1, nowText(story, beat).length / 25);
}
