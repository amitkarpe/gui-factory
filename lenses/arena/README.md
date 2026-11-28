# Live Arena

A live map of one story. The thing under test sits in the middle, inside its network wall. Its parts orbit it.
The people and agents stand around it. Every step of the story moves something real on the map: a request
flies, a part lights up, the scope fence closes, the proof strikes.

Light by default, dark in one click, calm mode for reduced motion. Desktop 1440 x 900.

## Run it

```sh
cd lenses/arena
npm ci
npm run build          # writes dist/ and THIRD-PARTY-NOTICES
```

Serve the repository root with any static server, then open:

- `/lenses/arena/dist/index.html` (demo-1, the default)
- `/lenses/arena/dist/index.html?story=/stories/ops-change.story.js` (any story path under `/stories/`)

The page loads the story at run time through `blocks/story`. No story text is copied into `dist/`.

## What a viewer can do

| Do this | What happens |
|---|---|
| Watch | It plays at 1x. Each step holds long enough to read (shared player rule: `max(0.5 s, n / 50)` in the first stage, `max(1 s, n / 25)` after, n = characters) |
| Space, arrows, Home, End | Play or pause, step back or forward, jump to start or end |
| 1x 2x 4x 8x, Step | Speed, or stop at every step |
| Drag the scrubber | Beat marks show every step; the red mark is the finding |
| Click the X-RAY rail | Opens the X-ray panel (folded by default so the ring gets the stage); it also opens when you pick a depth or click a thing |
| Click 1 to 4 in X-ray | Story, Connections, Parts, Why it matters |
| Click any part, person, agent or the core | X-ray follows that one thing; "Follow the story" goes back |
| What if it was fixed? | Replays the proof with the fix on (only when the story has `lesson.fix`) |
| Dark / Calm | Theme and reduced motion; calm keeps every meaning, as still arrows and still marks |
| Esc | Back to depth 1 and the story |

## Alive from the first second (wow round)

The map never stands still while the story plays: drifting motes, a heartbeat from the core, a scanner on the network wall,
marching dashes, and a comet that keeps running along the link of the step being held. All of it runs on a presentation
clock that only ticks while the story plays, so pause, Step and Calm still freeze the picture. Light is a bright morning sky
with a blueprint grid and colour blooms; dark is night with neon edges.

## Signature moments

1. **Proof strike** (new, about 1.8 s, then calm). On the first `finding` beat a red chain runs from the way in,
   along `impact.path`, into the core. A wave rolls out and stops at the network wall. A flag drops on the core.
   The finding card lands big in the middle, then docks top left.
2. **What if it was fixed?** (new, the real control). The same moment with the fix on: the chain stops at the
   part the fix closes (`lesson.fix.gate`), a shield holds it, and the card says where it stopped and why.
3. **Fog of war** (new). Parts start as "?" and get their names when the agent touches them. After the proof every
   part shows; the untouched ones say "not tested".
4. **Scope fence** (round 3). While the arena opens, a gold fence closes on the wall in the first 2 s with its lock
   still open ("Scope not locked yet"). The first `scope` beat snaps the lock shut and names the scope. Later arrivals
   make it flash. Calm shows it only from the scope beat, closed and still.
5. **Speaker tags and the start request** (new). The step title floats over whoever acts. The first request drops
   in from outside the map.

## Round 3 (first 5 seconds)

- Comets have longer tails; the stage ring draws in arc by arc, and a comet circles it while the story plays.
- The "Outside the lab" zone is a small badge in the top-right corner (the lab outline has a notch for it); the lab and the ring use the full width.
- Step arcs: an outer ring splits the current stage into one slot per step. A slot fills as its step plays, the newest slot pops, and a dot rides the fill. Calm shows the fill still.
- The proof strike also throws a gold ring burst. Calm stays motion-free.
- The Now line keeps its minimum hold (the shared player rule), so the first beats follow the story's own times.

## Not a re-skin (old Arena in pentest-gui vs this one)

| R3 says | Old Arena | Now |
|---|---|---|
| **Keep:** one map | One map | One map, built from story data only (no fixed ids) |
| **Keep:** proof flag | Flag on the core | Flag, plus the 1.8 s proof strike along `impact.path` |
| **Keep:** slow motion | Slow motion on the proof | 1x default, minimum hold per beat, Step mode |
| **Keep:** "not tested" labels | Untouched parts said so | Fog of war first; after the proof, untouched parts say `impact.untested` |
| **Fix:** small Now line at the bottom | Small, bottom | 28 px, top, under the phase chips; it never moves (gate R3) |
| **Fix:** about 10 px labels | 10 to 11 px | 12 px minimum (gate R14) |
| **Fix:** phase mismatch | Chip and bar disagreed | Phase and Now both come from `stateAt(t)` (gate checks after seek and play) |
| **Fix:** 4x autoplay | 4x | 1x |
| **Fix:** dark only | Dark only | Light first, opens light on a dark OS; dark in one click |
| **Fix:** 4 requests instead of 5 | Left out the proof beat | End card counts from `stateAt`: 5 on demo-1 |

New: the proof strike, "What if it was fixed?", fog of war, speaker tags, X-ray of any clicked part or actor.

## DOM mirror and keyboard

The map is SVG, not Canvas, so every word on it is real DOM text. The Now line, phase, finding card and end-card
numbers are plain HTML. SVG text has no CSS box, so the map's labels are also measured and handed to the gate
through `__lens.labels()` (R14). A Tab walk reaches every control: theme, calm, the fix switch, every part, actor
and the core, the 4 depth tabs, the X-ray body, each step, and the player (35 stops on demo-1 at 1:10, 0 missed).
While the result card is open, the map behind it is a dimmed backdrop with no tab stops.

## Stack and why

| Part | Pick | Why |
|---|---|---|
| UI | Svelte 5 + Vite 8 + TypeScript | The R1 pick for Arena. Small output (37 kB gzip JS), runes keep the scene a pure function of `t` |
| Drawing | SVG, not Canvas | Labels are real text: page checkers, screen readers and the gate can read them; parts and actors take keyboard focus |
| Layout | Our own radial layout (`src/layout.ts`) | The map is a target with rings (core, parts, wall, fence), not a node graph. dagre (R1 pick) lays out boxes and edges in rows; it does not give rings. Our layout reads only story data: no fixed ids |
| Clock and controls | `blocks/player` (shared) | Hold rule, speeds, step mode, keys and scrubber are the same in every lens |
| Story | `blocks/story` (shared) | `loadStory`, `stateAt`, `totals`, `holdSeconds`. The Now line and phase come from `stateAt(t)` |
| Icons | Our own 24 px stroke drawings (`src/look.ts`) | 12 icons; no icon library |

### Reused vs built

| What | Source | Licence |
|---|---|---|
| svelte 5.59.2 and its dependency clsx 2.1.1 (the only packages in the page) | npm | MIT, MIT |
| blocks/story, blocks/player | this repository | this repository |
| vite, @sveltejs/vite-plugin-svelte, typescript, svelte-check | npm, build only, not shipped | MIT, MIT, Apache-2.0, MIT |
| Layout, scene, arena, X-ray panel, icons, theme | built here | this repository |

`THIRD-PARTY-NOTICES` is written by `notices.mjs` from the modules the bundler actually put in the page.

### Safety

- Content Security Policy in `index.html`: `default-src 'none'`, scripts only from the page origin, `connect-src 'self'`.
- No CDN, no web fonts, no analytics. The only request after the page is the story file.
- Shows only the story's plain-English text. No code, payload or raw traffic exists in the story or the page.

## The moment (goal 4, iterations 2 and 3)

The climax and the found moments are drawn only from the moment kit (`momentAt`, `pulsesAt`, `player.freezeP`), so a seek and a play look the same.
Anticipation: everything but the focus drains to grey (unrelated labels and the "?" nodes drop to 20 %), the camera pushes in and the cause travels the real path.
Impact: a 300 ms freeze, one flash, the target turns red. Reveal: the effect travels back to the actor and the title (up to 3 words) lies **above the ring**,
never across the chain. Aftermath: pull-out, the dashed blast radius and the wall that held. The caption row shows the **cause**, never the title again.

Iteration 3:
- **Three rings, each fainter and wider**, timed to the impact. A bug blooms them out; a rescue closes them in and heals the node (green).
- **The release swap and the rescue.** When an ok moment (climax or found) follows a fault, the ring shows the real swap: the faulty release leaves with a cross (2.4 out), the new one arrives with a tick (2.3 in), green rings close in and heal the node, and the state stays after the moment. A bad climax ("Release 2.4 breaks") is red, slow-mo, with rings blooming out.
- **Light title.** A frosted white glow behind dark text in the moment colour (red bug, green rescue, amber found). Dark mode keeps its dark scrim.
- **Something real moves from 5 s to 10 s.** The lane of the next real step fills over the real gap, with a comet; the camera drifts only inside the ring (it never cuts the ring off).
- **At most 8 words** on the stage during the climax (measured: 8 in demo-1 and deploy-rollback).
- Quiet stretches: every real request is a small pulse; after 3 s with none the camera drifts to the next actor to speak. Calm mode and reduced motion: no shake, tilt, rings, lane or drift,
  a gentle zoom, colour isolation stays; the swap shows as a still state.

Iteration 5:
- **The push-in shows on the frame.** The rest zoom of a story with a climax is the size the push-in starts from, so the whole scene grows by about 15% (ring +16% from the anticipation start to the impact, 12 to 14% from the rest frame) and pulls back in the aftermath.
- **No camera staircase.** The camera is a continuous function of story time (`quietAt`, `restCam`): a request lets the pull to the next actor go over 1.2 s, nothing is averaged or sampled. At most 6.3 px per frame in 1x play (it was 73).
- **Names stay.** The path nodes (actor, parts, core) keep their labels through the aftermath and the rescue; the rescue names its green path on the path itself ("Rolls back to 2.3", the beat's own title). The grey cross is gone.
- **Servers and requests are labelled.** A story with `items` (kit) draws exactly `total` dots, labelled with its word ("4 servers failing", counting down to 0); a story without draws ten requests and says "requests". The rescue title and the "Fixed" label wait until the last red dot is green (`data-moment-title` marks the title for the gate).
- **Held means calm, not frozen.** The aftermath drifts in at about 2% a second and real requests run along the path, then both fade with the tail (no drift in Calm). The rescue holds its last picture for 1.2 s so the title can be read.
- The replay ("what if it was fixed?") and Calm ease the camera in at the anticipation start instead of cutting.

The stage is the viewport minus a fixed 148 px caption block, so the picture never moves when the chrome folds to a thin bar (it returns on hover,
pause, focus or a key press). During the moment the cause and effect sit in their own caption row; the Now line stays gate-locked to the story.
In Explore (the X-ray panel open) the camera holds still.

## Source map

| File | Job |
|---|---|
| `src/App.svelte` | Loads the story, owns the player, header, Now line, finding and end cards, fix switch |
| `src/Arena.svelte` | Draws the SVG map from one scene |
| `src/scene.ts` | Pure: (story, layout, t, options) to everything on screen at t |
| `src/layout.ts` | Places the core, parts, wall, groups and tokens from story data; lab groups keep clear of outside groups |
| `src/moment.ts` | Pure: the moment kit to the five beats, the 3 rings, the release swap, the camera and the quiet-stretch drift |
| `src/Panel.svelte` | The X-ray panel, 4 depths |
| `src/look.ts` | Readable colours, stage colours, icons |
| `src/theme.css` | Light and dark tokens |

## Honest limits

- **Words on stage:** at most 8 during the climax (title, effect, actor, target, core); the effect label never sits on the core's disc. In the rest state the standing name labels are not budgeted (about 11 to 14 words).
- **Kit gaps:** step mode never fires the freeze frame, and the kit has no good/bad field, so the tone comes from `beat.result`.

- **Desktop only**, sized for 1440 x 900. Smaller windows scale; phones are not designed for.
- **Crowding.** Tested with up to 6 parts and 5 actor groups. A story with more than about 10 parts or 8 groups
  will crowd the rings. Name tags are measured; actor names wrap at about 13 characters into 2 lines.
- **The fix replay is a picture of the fix, not a new run.** It uses `lesson.fix.gate` from the story.
- **Only the first finding gets the strike.** Later findings count up, but do not replay the moment.
- **Gate:** the full gate from lane 0's gate PR (#19, not yet on main) passes for demo-1, the shuffled demo-1 and
  the Ops story, headless and headed (60 fps median). The skeleton gate on main passes too. Run it again when #19 merges.
- **Crowding is checked only on these 3 stories:** a sweep every 0.25 s at all 4 depths, fix on and off, found 0
  overlaps. Long part names on the left side can still reach the actor column.
- **No cold-newcomer test yet.**
