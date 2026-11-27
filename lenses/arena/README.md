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
| Watch | It plays at 1x. Each step holds long enough to read (`max(2 s, characters / 17)`) |
| Space, arrows, Home, End | Play or pause, step back or forward, jump to start or end |
| 1x 2x 4x 8x, Step | Speed, or stop at every step |
| Drag the scrubber | Beat marks show every step; the red mark is the finding |
| Click 1 to 4 in X-ray | Story, Connections, Parts, Why it matters |
| Click any part, person, agent or the core | X-ray follows that one thing; "Follow the story" goes back |
| What if it was fixed? | Replays the proof with the fix on (only when the story has `lesson.fix`) |
| Dark / Calm | Theme and reduced motion; calm keeps every meaning, as still arrows and still marks |
| Esc | Back to depth 1 and the story |

## Signature moments

1. **Proof strike** (new, about 1.8 s, then calm). On the first `finding` beat a red chain runs from the way in,
   along `impact.path`, into the core. A wave rolls out and stops at the network wall. A flag drops on the core.
   The finding card lands big in the middle, then docks top left.
2. **What if it was fixed?** (new, the real control). The same moment with the fix on: the chain stops at the
   part the fix closes (`lesson.fix.gate`), a shield holds it, and the card says where it stopped and why.
3. **Fog of war** (new). Parts start as "?" and get their names when the agent touches them. After the proof every
   part shows; the untouched ones say "not tested".
4. **Scope fence** (kept from the old lens). The first `scope` beat closes a fence on the wall, with a lock and the
   beat's own banner. Later arrivals make it flash.
5. **Speaker tags and the start request** (new). The step title floats over whoever acts. The first request drops
   in from outside the map.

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
| svelte 5.59.2 (the only package in the page) | npm | MIT |
| blocks/story, blocks/player | this repository | this repository |
| vite, @sveltejs/vite-plugin-svelte, typescript, svelte-check | npm, build only, not shipped | MIT, MIT, Apache-2.0, MIT |
| Layout, scene, arena, X-ray panel, icons, theme | built here | this repository |

`THIRD-PARTY-NOTICES` is written by `notices.mjs` from the modules the bundler actually put in the page.

### Safety

- Content Security Policy in `index.html`: `default-src 'none'`, scripts only from the page origin, `connect-src 'self'`.
- No CDN, no web fonts, no analytics. The only request after the page is the story file.
- Shows only the story's plain-English text. No code, payload or raw traffic exists in the story or the page.

## Source map

| File | Job |
|---|---|
| `src/App.svelte` | Loads the story, owns the player, header, Now line, finding and end cards, fix switch |
| `src/Arena.svelte` | Draws the SVG map from one scene |
| `src/scene.ts` | Pure: (story, layout, t, options) to everything on screen at t |
| `src/layout.ts` | Places the core, parts, wall, groups and tokens from story data |
| `src/Panel.svelte` | The X-ray panel, 4 depths |
| `src/look.ts` | Readable colours, stage colours, icons |
| `src/theme.css` | Light and dark tokens |

## Honest limits

- **Desktop only**, sized for 1440 x 900. Smaller windows scale; phones are not designed for.
- **Crowding.** Tested with up to 6 parts and 5 actor groups. A story with more than about 10 parts or 8 groups
  will crowd the rings. Label widths are estimated, not measured; a very long wall name (over about 50 characters)
  can run past the arc.
- **The fix replay is a picture of the fix, not a new run.** It uses `lesson.fix.gate` from the story.
- **Only the first finding gets the strike.** Later findings count up, but do not replay the moment.
- **Gate:** the lane 0 gate skeleton passes for 4 stories. The full gate (planted faults, tour, static scan) was
  not in `tools/` when this was built; see the PR for its result.
- **No cold-newcomer test yet.**
