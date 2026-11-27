# blocks/story

The one door a lens uses to read a story. Lenses import only `index.mjs`.

| File | Owner | What |
|---|---|---|
| `load.mjs` | goal 2 (#6) | Strict loader: a same-origin path under `/stories/`, read as text, only `window.STORY = <JSON>;` |
| `stateAt.mjs` | goal 3 lane 0 | Pure: the state at time `t`, end-card totals, the minimum hold per beat |
| `index.mjs` | goal 3 lane 0 | Re-exports both |

## Use (5 lines)

```js
import { loadStory, storyPathFrom, stateAt, totals } from "/blocks/story/index.mjs";
const story = await loadStory(storyPathFrom(location.search));   // ?story=<path>, default /stories/demo-1.story.js
const s = stateAt(story, 42);               // {t, beatId, stage, now, stageName, beat, actor, requests, findings, finding, ended, ...}
nowEl.textContent = s.now; phaseEl.textContent = s.stageName;
endEl.textContent = totals(story).requests + " requests";   // one rule for every lens (look, probe, try, proof)
```

## Rules

- Draw from `stateAt(t)` only, never from event history, so a seek and natural play look the same.
- The current stage comes from `stage.t`. Before the first beat, `now` is the story `goal`.
- `finding` is `null` and `totals().hasDone` is `false` when the story has none: hide that panel.
- `holdSeconds(story, beat)` = `max(1, characters / 25)` of the Now text (R3 R5); beats in the first stage get half of it, `max(0.5, characters / 50)`, so the story moves in the first 5 s (goal 4 item 1). The player, the gate and all lenses use it.
- **Beats that share a `t`:** the later beat wins. The earlier one is never on screen, gets no `beat` event and is skipped by previous/next. Give every beat its own `t` (the format allows a shared `t`; no current story has one).
