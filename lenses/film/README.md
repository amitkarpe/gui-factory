# Film lens

A recorded story, directed like a short film in a 3D model. Light by default, desktop 1440x900 only.
It replaces the old `workshop/cinema-three` lens. Same idea (a camera that tells the story), rebuilt.

## Stack and why

| Part | What | Why |
|---|---|---|
| 3D | three.js 0.187.0 (MIT) | The R1 pick for 3D. One runtime dependency, no add-ons beyond `OrbitControls` (in the same package). |
| Build | Vite 8.4.0 (MIT, dev only) | The R1 pick. Bundles to one JS file; nothing from Vite ships. |
| Story and clock | `blocks/story`, `blocks/player` (this repo) | The contract: strict loader, `stateAt(t)`, the shared player clock, transport and `window.__lens`. |
| Everything else | Plain DOM and CSS | Now line, phase, labels, cards, drawer and end card are real text. |

No grain. Bloom is a quarter-size copy of each frame (`#bloom`, blurred and blended by CSS, stronger in dark, weak in light), so it sits under every card, label and line of text; text is never under a glow. The canvas is transparent over a CSS "studio" backdrop.

## Reused vs built

- **Reused, shipped:** three.js (MIT). Listed with its licence in `THIRD-PARTY-NOTICES`, made at build time from the bundle's module list (the same list, with transitive packages, is `dist/third-party.json`).
- **Reused, repo blocks:** `blocks/story` (loader, `stateAt`, `totals`, `holdSeconds`), `blocks/player` (clock, controls, `exposeLens`, `player.css`).
- **Built here:** `src/model.js` (layout of any story's places, key beats, beat clock), `src/world.js` (the set, camera shots, effects; a pure function of `t`), `src/main.js` (DOM mirror, labels, drawer, what-if switch), `src/style.css`.

## How to run

```
cd lenses/film
npm ci
npm run build          # dist/, THIRD-PARTY-NOTICES and dist/third-party.json
```

Serve the repo root with any static server and open `/lenses/film/dist/index.html`.
Pick a story with `?story=/stories/<id>.story.js` (default `/stories/demo-1.story.js`). The story is never copied into `dist/`.

This branch carries `blocks/` from lane 0's contract branch (PR #11) until that PR merges. `BLOCKS_DIR=<checkout with blocks/>` points the build at another checkout if needed.

Debug parameters (for shots only): `t`, `depth`, `theme=dark`, `fix=1`, `paused=1`, `calm=1`.

## Signature moments (`data-wow`)

| Mark | Moment | Length |
|---|---|---|
| `signature` | Removed in goal 4: the moment kit below replaces the letterbox, the stamp card and the jolt. | |
| `finding` | The finding chip stays after the proof. | |
| `total` | The end card: real numbers from `totals()` and `outcome.points`. | |
| `now`, `phase` | The Now sentence and the phase name, always visible. | |
| `calm`, `theme` | One click to calm mode or dark. | |

**The real control: "Replay with the fix".** A switch (from `lesson.fix`) replays the same run with the fix in place: a green shield appears at the fix gate, the test cube stops there. A banner says "What if, not the recorded run". The Now line stays the story text. (The proof moment is off in the replay: it shows the plain story.) Hidden when a story has no fix.

## Wow round (alive from the first second)

| What | How |
|---|---|
| No frozen start | The crane move, the set build, the target "power-up" and the wires draw-in run for the whole first beat; every beat has a slow push-in and the acting actor sends a slow pulse. All are functions of the film clock, so a pause or a scrub freezes them exactly. |
| Atmosphere (light default) | Warm and cool light on the backdrop, a vignette, a halo and beam on the target tower. Light mode has real shadows (a sun that casts, a floor that catches them) and far fog, so boxes stand out and the first 10 s is not pale; every label is 12 to 14 px on a solid chip, 5:1 contrast or better (dimmed ones too). Dark is richer (additive glow). |
| Own shapes | Each place has its own silhouette (box, drum, hex, tapered tower) and the colour of its actor. |
| Readable trails | Thicker ribbon plus a comet of beads behind each packet. |
| The proof | See "The moment (goal 4)" below. |
| Calm and reduced motion | Remove all of the above that moves (pulse, sparks, push-in, flash). The still colours stay. |

## Every animation maps to a story event

| Event (beat type) | Animation |
|---|---|
| `start` | The set builds up place by place; crane shot |
| `scope` | Amber fence rises around the scope |
| any beat with a place change | Packet travels with a trail, ping on arrival; spotlight moves |
| `prepare`, `try` | Test cube is built, then climbs the path parts |
| finding | The proof shot (above) |
| `done` or timeline end | End card; camera pulls back |
| `cleanup` | Fence dissolves |
| viewer picks a depth | Camera reframes (0.6 s) |

Removed from the old lens: grain, orb bobbing, camera sway, shake, the 9 chips. Goal 4 also removed the letterbox, the stamp card, the red scrim and the solid act band.

**Round 3, first 5 s:** the act title band (0 to 1.5 s) over the building set; the target lock at 2 s of film (one ring and a spray of sparks out of the target, and a solid "Target" card with the story's `subject` ref, severity and label); then the story's own beats. How many story beats show by 5 s is set by the shared hold (`max(1 s, chars/25)`): on demo-1 beat 1 holds 3.5 s and beat 2 holds about 3.9 s, so 2 beats at 5 s, the third at 7.5 s; the Ops and Nextflow stories show 1 (beat 2 starts at 6 s and 5 s). The lens does not change the hold.

## The moment (goal 4, moment kit)

Drawn only from `momentAt(story, t)` and `pulsesAt(story, t)` (`blocks/story/moment.mjs`), so a seek and a play look the same. The player slows the clock and holds the 0.3 s freeze; the lens reads `player.freezeP` for it.

| Beat | What you see |
|---|---|
| Anticipation | Colour isolation: every material outside `focus` drains to its own grey (same brightness, so no flash), the sky desaturates (`--iso` on `#sky`), the path stays neutral (no red and no green before the impact: the colour follows `momentAt().hot`). Slow push-in. The cause token travels the real `path`. |
| Impact | The freeze frame: one flash (`#flash`, driven by `freezeP`), the target turns hot, a small punch-in. |
| Reveal | The `effect` travels from the target back to the actor. The title (at most 3 words) sits ON the scene, with the effect (at most 5 words) under it. Light mode: dark text on a frosted white glow with a soft glow in the moment colour; dark mode: light text on a dark glow. Paused or stepped to the impact, the title shows already. |
| Aftermath | Pull-out. The wall (the network that holds the target) glows, the blast radius shows dashed, and the `aftermath` line says it in plain words. The wall glows green with a bright frame and the words "Stops here" (a bug moment only); the blast radius is a dashed ring on the ground, inside the wall. In a story with a server row the camera also drifts about 2% of its distance per second through the aftermath and tail (not in calm). The camera reaches the whole set (the wall in view) about 0.9 s in and holds it through the aftermath and 1.6 s more (the "tail"), then eases away over 3 s to the next beat's shot; there is no cut back to the first view (calm: a cut after the hold). The full sentence sits in the caption strip above the dock for the whole tail, not on the stage. Colour changes (path, hot box, wall) are the moment's colour from the impact on. |
| Found moment | Impact and reveal only, short zoom, no slow-mo. |
| Quiet stretch | Each `pulsesAt` event is a small pulse along its link, the request counter ticks, and after 3 s with no pulse the camera drifts to the next actor to speak. Real events only. |

**Title slam (goal 5, climax only).** The same `#mtitle` element (so the label block list, the 8-word count and `data-moment-title` still cover it). While the film plays, for the first 1 wall second at 1x of the reveal (0.5 s at 2x, 0.125 s at 8x; `MOMENT.slow` story seconds, or fewer when the beat's own hold runs story time slower, so it is 1 s at 1x on every story; it is driven by story time and a seek agrees with a replay) it scales from 1.3 to 1 over the lit scene, growing upward so the effect line is never covered, with no halo over the scene. It then shrinks (0.075 story s) to a chip at the top left, and leaves when the title leaves. The chip sits at y 80 (below the header); when the story has a "What if" panel it sits just below that panel (y 206 on demo-1), and it ignores the chrome fade (`.thin` and the 0.4 s opacity fade), because the panel is still on screen while it fades and a wide title does not grow into the panel. A paused or stepped frame (and Calm) shows the settled state for that time, full size at scale 1 or the chip, never mid-scale; Calm cuts to the chip with no scale or shrink. Rescue and found titles are unchanged. The labels keep clear of the full title (its text, scale 1) and of the chip for the whole life of the title, so the slam never pushes a label around. `#mtitle[data-pose]` is `slam`, `shrink`, `full` or `chip` for tests. Not yet measured: the flash check with the WCAG area (M4).

**Failing servers (iteration 5).** A story that gives the moments `items: {total, failing, label}` (the kit's field; read from the data, never from prose) gets a row of small server towers (rack slots, a status light) in front of the target, with a "10 servers" label. The failing ones turn red at the impact. The rescue turns them green one by one, each tower on the kit's own count (`itemsAt(story, t).failing`, so tower and counter always agree; the last is green when the counter reaches 0) while the counter pill counts "4 failing" down to "0 failing". The title ("Rollback saves service", marked `data-moment-title`) and the aftermath line (in the caption strip) appear only when the last tower is green (the kit's `titleOn`, `failingNow`). The camera shows the whole row, pushes in once as the last tower turns green, then pulls out; the rescue tail holds the green state, then requests flow green along the path, then it fades. A story with no `items` but with "four of ten user requests" in the climax keeps the older row of request dots (no server count is read from prose). Never a flash; the rescue never freezes the clock. The camera never snaps: every shot change, push-in and drift is carried across beat and moment edges (flash sampler, WCAG 0.10 method: at most 1 flash per second at 1x-8x, light and dark, both stories).

The TARGET card names the story's focus actor and its role (not an id like a CVE number).

The caption keeps the exact `stateAt(t).now` text: the cause before the climax beat, then the effect. The beat title is hidden from the eyebrow during the moment, so the title is not said twice. Calm and reduced motion: no flash, no zoom, no drift (a cut); colour isolation stays.

Flash safety (WCAG 2.3.1) at any speed, in wall time: the colour fade takes at least 0.4 s (`ISO_WALL`), flashes are at least 0.6 s apart and found-moment flashes are skipped at 4x and 8x, and at 2x-8x the camera follows the film through a low-pass (time constant 0.08 s x speed). Paused, everything lands at once.

**Chrome.** The stage fills the whole window. The top bar, the "what if" panel and the dock controls fade out while the film plays; the phase and the caption stay. They come back at once on pointer move, pause, keyboard focus or any key (a Tab lands on a shown control), and stay in Explore and at depth 2 to 4. The stage text is capped: moment title 3 words, effect 5, aftermath 8 per line; while the film plays the stage holds at most 8 words in all: the moment's own labels (the story's name for the robot, e.g. "Worker", the tower, "10 servers") come first, then the title and the counter; the effect line drops when it does not fit (the caption has it); ports and hit tags leave the labels; the finding chip waits until the moment ends.

**Known limit.** Colour isolation greys materials by owner (the place they belong to); sprites (glows, halos, comet beads) are dimmed, not recoloured.

## The 4 depths

Click a scene label or the "Go deeper" bar; Esc goes back to depth 1 at the same step.
1 Story (film, cast, Now). 2 Connections (links light up; host, network, port). 3 Parts and what is touched (tower turns to glass; entry, path, touched, not tested). 4 Why it matters (the fix before and after, steps, layers of defence, the replay switch).

## Calm mode and keyboard

`prefers-reduced-motion` or the Calm button: no autoplay, the camera cuts instead of moving, no travel, no letterbox; every card, label and number still shows. Space, Left/Right, Up/Down, Home/End from the shared transport; 1 to 4 for depths; Esc to depth 1. Tab reaches every control.

## Proof (27 Nov 2026, SGT)

- The full gate (`tools/gate.mjs` on main at 5bc6d71, with the shared `blocks/` from main), **headless Chrome** (headed: not run), on the rebuilt `dist/` (second clean build byte-identical): **PASS** for `demo-1`, the shuffled `demo-1` and the Ops story. That covers 0 console errors, 0 requests leaving the origin, axe-core (no serious or critical issue), label overlap, Now and phase equal to `stateAt(t)`, light on a dark OS, and the third-party notices check.
- Frame rate in the gate's tour, headless (software GL), 1440x900: median 61 fps. Not a headed GPU number.
- A Tab walk reaches every visible control (27 of 27 at depth 1, 48 of 48 with the drawer open, demo-1).
- Labels are DOM buttons marked `data-wow="label"`, so the gate measures their real boxes; `__lens.labels()` is `[]` (no text is drawn inside the canvas).

## Honest limits

- **Bundle is 630 kB (162 kB gzip),** mostly three.js. The old lens was the same size; it is not small.
- **Labels can still overlap** in very dense places; the placer is greedy, and hidden labels are dropped, not moved far.
- **The what-if replay is a model,** not a recorded run. The banner says so, but a viewer could still mistake it.
- **Layout is generic and plain.** Big stories with many networks get a wide, flat set; there is no per-story art direction.
- **Not cold-tested.** No newcomer test was run; clarity is my guess.
- **Desktop only.** No phone or tablet layout, on purpose.

## Goal 4 fixes (critic round 3, #33)

| What | How |
|---|---|
| Proof slam | A solid dark band crosses the top for 1.5 s with the title split in red and cyan (RGB split, one smooth settle, no flicker); a translucent red scrim lets the lit tower show through below it; then the card. Only at the Story level (`view.depth === 1`), so the drawer stays readable at the other depths. Never in calm. |
| Act bands | Dark and 84% translucent in both themes (the set shows through), a per-act accent colour, 1.8 s. Every stage opens with one: Briefing, Recon, Foothold, Proof, Debrief. |
