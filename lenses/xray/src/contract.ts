// The one door to the shared blocks. Every story read and the clock go through here.
// The blocks load at run time from the repo root, so a change in blocks/ needs no lens rebuild.
export { loadStory, storyPathFrom, stateAt, totals } from "/blocks/story/index.mjs";
export { holdSeconds } from "/blocks/story/stateAt.mjs";
export { createPlayer } from "/blocks/player/player.mjs";
export { mountControls } from "/blocks/player/controls.mjs";
export { exposeLens, prefersCalm } from "/blocks/player/lens.mjs";
export type Story = any;
// Moment kit (goal 4): the numbers for the climax and found beats. The lens only draws them.
export { momentAt, pulsesAt, itemsAt, MOMENT, FOUND, RESCUE, ITEMS, PULSE } from "/blocks/story/moment.mjs";
