# Lens: X-ray Blueprint

A blueprint of the story's world that you can look into. You see who talks to whom, step by step. Then you go into
the target and watch the attack light up its parts. The wave stops at the wall. Then you switch the fix on and see
where the path ends.

Goal 3, lane 1 (Issue #7). It replaces `workshop/xray-react`. This is not a re-skin: the old idea stays, the code is new.

## Run it

```sh
cd lenses/xray && npm ci && npm run build      # type check + build to dist/
# serve the REPO ROOT (the lens loads /blocks/* and /stories/* from there), then open:
#   /lenses/xray/dist/index.html                         -> demo-1
#   /lenses/xray/dist/index.html?story=/stories/<x>.story.js
#   add &play=0 to open paused
node tools/gate.mjs --lens lenses/xray/dist --story /stories/fx-demo.story.js
```

Desktop 1440x900. It opens light, even when the system is dark. "Dark" is one click and is remembered on this computer.

## What you can do that the old lens could not

1. **Switch the fix on and off (before and after).** "Try the fix" moves the end of the path to the fix's gate on
   every depth. The map node turns green, the parts after the gate go dashed and the carried item stops at the gate.
   On depth 4 the chain shows a cut. The words come from `lesson.fix` (chain, gate, before and after notes).
2. **Trace any place to its steps.** Click any box (map node, layer or part). The side panel lists every step that
   touched it, with a jump button for each. The scrubber marks those steps.
3. **Watch the carried item go out and come back.** On depth 3 the item from `carry` (here: the marker word) moves along
   the path. It rests inside the part and then comes back red at the proof. With the fix on, it stops green at the gate.

The old lens's best moments stay, rebuilt from the story data: the blueprint draws itself, the camera dives into the
target, and the reach wave stops at the wall.

## Signature moment (2 s or less, then calm)

At the finding beat the X-ray beam sweeps the target. The parts on the path light in order, the reach cards light
next, and a soft red wave grows to the wall and stops there with "Stops here". All of it is drawn from `t`. A seek
shows the same frame as natural play. In calm mode (`prefers-reduced-motion`, or the Calm button) the end state shows
at once, with the same meaning.

## Stack and why

| Part | Pick | Licence | Why |
|---|---|---|---|
| Build | Vite 8.4.0 + TypeScript 7.0.2 (dev only) | MIT, Apache-2.0 | R1 pick. Small static `dist/`, no runtime cost |
| UI | Plain DOM + SVG, no framework | (own code) | Every frame is a pure function of `t`; React added size and gave nothing here |
| Layout | `@dagrejs/dagre` 3.1.4 (bundles `@dagrejs/graphlib` 4.0.8) | MIT | R1 pick. Compound boxes (area, network, node) from the story. No hand-placed positions |
| Story and clock | `blocks/story`, `blocks/player` (shared, loaded at run time, not bundled) | repo | The contract: one loader, one `stateAt`, one clock, one `window.__lens` |

Reused: dagre and graphlib (bundled, listed in `THIRD-PARTY-NOTICES` from build metadata), and the shared blocks.
Built here: the map, the depth-3 inside view, the depth-4 card, the signature, the fix switch and the trace.
No CDN, no external font, no analytics. CSP: `default-src 'none'`, scripts and data from the same origin only.

## How it reads the story

Only through `blocks/story` (`loadStory`, `stateAt`, `totals`) and the `blocks/player` clock. Nothing is hard-coded:
places, actors, links, `focus`, `impact`, `lesson`, `outcome` and beat flags (`finding`, `carry`, `depth`) drive it all.

- **No `finding` beat:** no signature and no banner. Depth 3 still shows the parts and what was touched.
- **No `done` beat:** the end card opens at `duration`.
- **No `lesson.fix`:** the fix switch is hidden, and depth 4 shows what was touched instead.
- **Few parts:** the depth-3 wall shrinks to fit.

## Honest limits

- The map is only as big as the layout allows. A wide left-to-right story fills the width but leaves room above and
  below. The smallest map text is about 12 px on screen.
- Depth 3 runs at about 41 fps in headless Chrome while the signature plays; the map runs at 60.
- The Now line fades in for 200 ms on a new step. That is the only motion that is not drawn from `t` alone, and it is
  off in calm mode.
- Visual review was done by the builder only (3 rounds, shots in `rounds/`). There is no cold-newcomer test yet.
- Tested with demo-1, the shuffled story and the Ops story, and the gate's three fixtures.
