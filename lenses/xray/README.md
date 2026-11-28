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
node tools/gate.mjs --lens lenses/xray/dist --story /stories/demo-1.story.js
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

## Alive at once, and the signature moment

- **Alive in the first second.** The blueprint draws itself in 1 s of wall time (not story time, which runs slow while the
  first sentence is held). Then packets flow along every link, the current box glows, and a light scan sweeps the grid.
  Flow, glow and scan run only while the story plays. They stop on pause and in calm mode.
- **Atmosphere.** Blueprint grid, soft depth and glow in the light theme; dark is richer (cyan glow, deep navy).
- **The finding (2 s at 1x, then calm).** On the map first: the X-ray beam sweeps the target, a red wave grows to the
  wall and stops there with "Stops here", the stage edge glows red and the banner pops. Then the camera dives to the
  parts, which light in order and run the red comet (1 s on the map, then 1 s inside: 2 s in all). All of it is drawn from `t` (the span is 2 s at 1x: the clock slows inside a held beat, and
  the lens scales the span by the same rate). A seek shows the same frame as natural play. In calm mode
  (`prefers-reduced-motion`, or the Calm button) the end state shows at once, with the same meaning, and nothing moves.

## Wow round 3: the story moves in the first 5 seconds

- **Places wake up.** A place that no step has touched yet is a dashed box ("Dashed box: not used yet"). It wakes (pop and
  a ring that spreads) at its first step. On demo-1 at 1x: Wizard GUI at 0 s, Lab runner when the first packet lands
  (about 1 s), the practice copy at the second step (about 3.8 s, with the new hold). Text stays full contrast.
- **The wait is never a still picture.** A pill reads "Step 2 of 18 · next: ..." with a bar that fills to the next step,
  and the next link draws itself toward the next step, ending exactly when the next packet starts.
- **The proof is a moment, not a state.** One red flash (a single pulse under 0.5 s) at the finding, "Stops here" slams
  in (big, then settles), and inside the parts a red comet runs ENTRY to PATH down the chain with a hot line behind it.
  The whole signature is still 2 s or less at 1x and drawn from `t`. From 2x up and in calm mode there is no flash, no
  slam and no comet (end state only).
- **Ports and addresses on the first view.** Each box shows `port` / IP / service in mono text at every depth, not only
  at depth 2.

## Goal 4, iteration 2: the moment kit

The proof is drawn only from `momentAt` and `pulsesAt` (see `src/moment.ts`), as a function of the story time, so a seek and a play look the same.

- **Climax:** colour isolation, one continuous zoom into the focus box (depth 2 to 3), the cause token along the real path, one flash at the impact, the effect back, a title on the scene, the dashed blast radius and the wall that held.
- **Found moments:** impact and reveal only, a short zoom, no slow-motion.
- **Stage first:** while playing, the stage is about 81% of a 1440x900 window and 77% of 1280x720. The header and the side panel fold away; the side panel (and the code paths) only open with **Explore**.
- **Dead zone:** only real pulses are drawn; the camera drifts toward the next speaker.
- **Calm and reduced motion:** no shake or drift, the zoom is a cut; at 2x and above there is no flash.

## Goal 4, iteration 3: the exploded view

At the climax the box pulls apart into its layers (`src/explode.ts`, own SVG projection, no CSS 3D). The layers come from the node's `software` list (or the part `layer`s); the parts are cards on the broken layer. The cause token drops through the layers to the one that broke, and that layer glows red. Fully generic: one layer (deploy-rollback) gives one slab.

- **Lands on the scene:** no white document panel at the impact; the effect is a pill on the exploded view that dodges the labels. The title uses a frosted glow in light mode (the dark scrim is dark mode only), and the caption shows the cause (`cause` from the kit, else the path names).
- **Try the fix:** the token stops at the gate card ("Fix stops it here"), the returning effect does not show, the title says "Fix stops it".
- **Hand-over (changed in iteration 5):** see below. The map's labels and the stack's labels are never on screen together. The title takes the nearest free spot (it counts drawn words too) and shrinks to 68% in a crowded layout.
- **Paper blueprint:** warm paper and a soft shadow in light mode; unrelated labels dim to 20% in beats 1 to 4.
- **Map:** meaning-coloured links, a crossing-free fallback route (no stray line over a node), a linear next-step line with a moving head.
- **Calm and 2x and up:** the explosion is a cut, no orbit, a steady (not pulsing) hit. Flash check (real luminance, 30 fps, 1280x800): light worst 1 per second; dark has tiny swings (2.5% of full brightness) that stay under the WCAG 10% rule, and a stricter relative count reads 3 per second at 4x and 8x.

## Goal 4, iteration 5: the dive opens apart, the rescue ends clean

- **Explode from the labelled box, both ways.** The box starts pulling apart before the exploded view comes in, so the first frame of the dive is a labelled stack (never a lone slab). The two views cross-fade (no cut, no 50 ms step); on the way out the stack only folds part of the way, then the map comes back through it. The map's labels hide before the stack's labels show, so two sets of labels are never on one spot.
- **Layers with real names.** A box with no layers of its own opens into what the story says about it: `Server <ip:port>`, its service, the box, and the layer the parts sit on, named by the parts ("Release 2.4 / Release 2.3"). "Container" is not in the story, so it is not drawn.
- **The items.** The ten servers come from the kit: `itemsAt(story, t)` (`{ total, failing, label }`) and `momentAt()` (`failingNow`, `titleOn`); the lens never reads a count from a caption, and a story without `items` shows no dots. They sit on the broken layer and under the box on the map: grey, 4 red from the impact (they breathe while they wait), then green one at a time at the rescue as `failingNow` falls, and the count ends on "errors 0". The box turns green only when the last one is green (`.healed`); no red glow is left.
- **The rescue title.** It shows only when `momentAt().titleOn` is true (after the last server is green) and stays about 3 s past the moment. The element that shows it carries `data-moment-title` only while it is visible, so the gate's `RESCUE_TITLE_EARLY` rule checks it.
- **Held means calm, not frozen.** In the aftermath and the rescue the flat map drifts about 2% of its width a second and dashes run along the real path. Calm mode and 2x and up: none of it.
- **Safe band.** The title text starts 48 px from the top; the stack is placed below it.
- **Map crop.** The camera never zooms above 1, so the wide map is not cropped at its right edge at 5 s.

## Stack and why

| Part | Pick | Licence | Why |
|---|---|---|---|
| Build | Vite 8.4.0 + TypeScript 7.0.2 (dev only) | MIT, Apache-2.0 | R1 pick. Small static `dist/`, no runtime cost |
| UI | Plain DOM + SVG, no framework | (own code) | Every frame is a pure function of `t`; React added size and gave nothing here |
| Layout | `@dagrejs/dagre` 3.1.4 (bundles `@dagrejs/graphlib` 4.0.8) | MIT | R1 pick. Compound boxes (area, network, node) from the story. No hand-placed positions |
| Story and clock | `blocks/story`, `blocks/player` (shared, loaded at run time, not bundled) | repo | The contract: one loader, one `stateAt`, one clock, one `window.__lens` |

Reused: dagre and graphlib (bundled, listed in `THIRD-PARTY-NOTICES` and `dist/third-party.json`, both written by the build from its metadata), and the shared blocks.
Built here: the map, the depth-3 inside view, the depth-4 card, the signature, the fix switch and the trace.
No CDN, no external font, no analytics. CSP: `default-src 'none'`, scripts and data from the same origin only.

**DOM mirror:** not needed. This lens draws with DOM and SVG, so the Now line, phase, finding banner and end-card
numbers are real text already, and Tab reaches every control at each depth (checked: 21 to 30 controls, none missed).

**Not a re-skin.** Kept from the old lens (R3 "Keep"): the big Now sentence, "Bug proven" and "Stops here", plain
words at each depth. Wow round (Issue #7, one extra visual round): alive start, atmosphere, finding on the map before the dive. Fixed (R3 "Fix first"): text overflow, lines through labels, empty depth 4, legend colour in
light, 7 px text, grid and logo decoration. New: the signature below, the fix switch, the trace and the carried item.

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
- Frame rate: an earlier headed run (GPU on, this Mac only) gave a median of 60 fps over the 8x run; it was not re-run for this head (headless-only rule). Depth 3 alone dropped to
  about 41 fps in headless Chrome while the signature played. Other machines: not checked.
- **Beats by 5 s at 1x (demo-1):** 2 story steps (the second at about 3.8 s with lane 0's hold of `max(1 s, chars/25)`; the
  first sentence has 92 characters, so it is held 3.7 s). A third step cannot come before about 7.6 s without breaking the
  gate's R5 hold, so the first 5 s also show 3 places waking and the "next step" bar instead.
- Two small motions are not drawn from `t` alone: the Now line slides up 4 px for 200 ms on a new step, and a new
  depth grows in for 380 ms. Both are off in calm mode, and neither fades text.
- Visual review was done by the builder only (3 rounds, shots in `rounds/`). There is no cold-newcomer test yet.
- Tested with demo-1, the shuffled story and the Ops story, and the gate's three fixtures. The full gate from lane 0
  (tour, send-out watchers, axe, R1-R18 checks) passed on all three stories, headless, at this head; it was run from the
  stricter gate on `lane0/gate-pr` (PR 19, not yet on main), with its `tools/` copied to a scratch folder and not committed.
