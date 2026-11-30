// Story times of the approach to the climax, found by bisecting player.approach(t) (blocks/player/player.mjs). Pure: Node only.
// Used by the gate (where to visit), the story checker (which beats are on screen) and the measure tool (where a window sits).
import { createPlayer } from "../blocks/player/player.mjs";
import { climaxIndex } from "../blocks/story/moment.mjs";

/** The climax beat time, or null. */
export function climaxTime(story) {
  const i = climaxIndex(story);
  return i < 0 ? null : story.beats[i].t;
}

/**
 * Story time where the approach to the climax starts, and its length in wall seconds at 1x: { from, span, ct }, or null when the story
 * has no climax. `from` is the first story time where approach() is on.
 */
export function approachWindow(story, player = createPlayer(story)) {
  const ct = climaxTime(story);
  if (ct === null || !player.approach(ct - 1e-6)) return null;
  let lo = 0, hi = ct - 1e-6;
  if (player.approach(0)) hi = 0;
  else for (let n = 0; n < 60; n++) { const mid = (lo + hi) / 2; if (player.approach(mid)) hi = mid; else lo = mid; }
  return { from: hi, span: player.approach(hi).wall, ct };
}

/**
 * Story time where `wall` wall seconds at 1x are left until the climax beat. When the approach is shorter than `wall`, its start
 * (just inside it). null when the story has no approach.
 */
export function timeAtWall(story, wall, player = createPlayer(story)) {
  const w = approachWindow(story, player);
  if (!w) return null;
  const start = Math.min(w.ct - 1e-6, w.from + 1e-6);
  if (player.approach(start).wall <= wall) return start;
  let lo = start, hi = w.ct - 1e-6; // wall(lo) > target >= wall(hi)
  for (let n = 0; n < 60; n++) { const mid = (lo + hi) / 2; if (player.approach(mid).wall > wall) lo = mid; else hi = mid; }
  return hi;
}
