// Story state at time t. Pure: no DOM, no clock, runs in Node and the browser.
// Every lens draws the moment t from this, so a seek and natural play give the same screen.
// The story object comes from goal 2's strict loader (./load.mjs); this file only reads it.

import { REQUEST_TYPES, anticipationCause } from "./moment.mjs";
export { REQUEST_TYPES };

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

// The beat's sentence (before the first beat: the story goal). stateAt().now is this, except in a climax anticipation: its cause.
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
    now: anticipationCause(story, t) ?? nowText(story, beat),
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

// The minimum hold per beat in seconds at 1x (R5). Beats in the first stage play at 2x so the story
// moves in the first 5 s: max(0.5 s, characters / 50). Every later beat: max(1 s, characters / 25).
export function holdSeconds(story, beat) {
  const n = nowText(story, beat).length;
  return stageIndexAt(story, beat && beat.t) === 0 ? Math.max(0.5, n / 50) : Math.max(1, n / 25);
}
