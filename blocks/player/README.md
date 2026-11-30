# blocks/player

One clock for every lens, its controls, and the `window.__lens` contract the gate drives. Vanilla JS, no dependencies.

| File | What |
|---|---|
| `player.mjs` | `createPlayer(story, {speed, mode})`: clock in story seconds; 1x 2x 4x 8x; `play` or `step` mode; minimum hold per beat |
| `controls.mjs` | `mountControls(el, player)`: play/pause, previous/next, scrubber (`input[type=range]`) with beat marks, speeds, Step, keys |
| `player.css` | Light-first styles; theme with the `--pl-*` tokens |
| `lens.mjs` | `exposeLens(player, {onDepth, onCalm})` defines `window.__lens`; `prefersCalm()` |

## Use (5 lines)

```js
import { createPlayer } from "/blocks/player/player.mjs";  import { mountControls } from "/blocks/player/controls.mjs";
import { exposeLens, prefersCalm } from "/blocks/player/lens.mjs";
const p = createPlayer(story, { speed: 1 });  mountControls(document.getElementById("controls"), p);
p.on("tick", () => draw(p.state()));          // draw from state, never from history
const lens = exposeLens(p, { onDepth: (n) => draw(p.state()), onCalm: (on) => draw(p.state()) });  if (!lens.calmOn) p.play();
```

## The contract

| `window.__lens` | Does |
|---|---|
| `seek(t)` `play()` `pause()` | Move the clock (story seconds) |
| `speed(x)` | 1, 2, 4 or 8, in play mode (the gate plays the whole story at 8x) |
| `depth(n)` | 1 Story, 2 Connections, 3 Parts and what is touched, 4 Why it matters |
| `calm(on)` | Calm mode: no autoplay, no non-essential motion, same meaning. On at load when `prefers-reduced-motion: reduce` |
| `state()` | `{t, beatId, stage, now, depth, calm, playing, speed, mode}`; `t, beatId, stage, now` equal `stateAt(t)` |
| `labels()` | Canvas and WebGL lenses: their drawn label boxes `[{x, y, w, h, text}]` in CSS pixels (pass `labels` to `exposeLens`). DOM lenses: `[]` |

**`player.approach(t)`**: `{wall, p}` or `null`: `wall` is the wall seconds at 1x left until the climax beat, from the player's own clock (the slower of the beat hold and the moment rate); `p = 1 - wall/span` runs 0 to 1 over `APPROACH.span` (4 wall s at 1x; shorter when the story starts later or a found or rescue moment is still showing). It is `null` before the approach, from the climax beat on, with moments off, and for a story without a climax. It reads the clock and never moves it. A countdown in a lens is `wall / speed`, one decimal. Tests: `tools/test/approach.test.mjs`.

The page also marks: `data-wow="now"` (shows `now`), `data-wow="phase"` (shows the stage name), `data-wow="theme"` (one click: light/dark), `data-wow="calm"` (the Calm switch), `data-wow="label"` (labels, for the overlap check), `data-wow="stage"` (the scene only: the box that holds the labelled shapes, never the header, the caption bar or the controls; the gate counts labels in it), `data-wow="finding"`, `data-wow="primary"` (the play button).

Keys: Space play/pause, Left/Right previous/next beat, Up/Down speed, Home/End. A focused slider keeps its own arrows; Space on it plays and pauses. `onPlayerKey(p, event)` is the handler.

**Minimum hold:** inside a beat, story time slows when the gap to the next beat is shorter than `max(1 s, chars/25)` (first stage: `max(0.5 s, chars/50)`); at speed `x` the hold is divided by `x`. Step mode stops at each beat. The default is 1x play mode.

**Moments:** when the story has a climax beat, story time runs at `min(hold rate, 0.25)` for 2 wall s before and 2 s after it (easing in and out), and holds still for `MOMENT.freeze` (0.3 s / speed) at the beat: `player.freezeP` is 0..1 while frozen, else `null`, and the `freeze` event fires. A seek skips both. Opt out with `createPlayer(story, {moments: false})`. Where a beat's hold already runs slower than 0.25 (a short gap before long text) the slower rate wins, so the window is never longer than designed.

A full working example: `tools/fixtures/stub-lens/`.
