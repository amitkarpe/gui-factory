// The one door to the shared blocks. Every story read and the clock go through here.
// The blocks load at run time from the repo root, so a change in blocks/ needs no lens rebuild.
import * as storyBlock from "/blocks/story/index.mjs";
export { loadStory, stateAt, totals } from "/blocks/story/index.mjs";
export { createPlayer } from "/blocks/player/player.mjs";
export { mountControls } from "/blocks/player/controls.mjs";
export { exposeLens, prefersCalm } from "/blocks/player/lens.mjs";
export type Story = any;

// Goal 2's loader names it storyPathFrom; the gate's stand-in loader names it storyPath. Use whichever is there.
const sb = storyBlock as any;
export const storyPathFrom = (search: string): string => (sb.storyPathFrom ?? sb.storyPath)(search);
