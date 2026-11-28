// The one file that touches the shared blocks (Issue #7 contract): the story only through blocks/story,
// the clock and its controls from blocks/player, and window.__lens from blocks/player/lens.mjs.
// "@blocks" is the repo's blocks/ folder (vite.config.js).
export { loadStory, storyPathFrom, stateAt, totals, holdSeconds, momentAt, itemsAt, pulsesAt, MOMENT, RESCUE } from "@blocks/story/index.mjs";
export { createPlayer } from "@blocks/player/player.mjs";
export { mountControls } from "@blocks/player/controls.mjs";
export { exposeLens, prefersCalm } from "@blocks/player/lens.mjs";
import "@blocks/player/player.css";
