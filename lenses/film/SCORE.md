# SCORE: Film lens (self-score, 27 Nov 2026 SGT)

The builder's own score on the 11-line COMPARE rubric. Not truth: the validator and the blind critic decide.
Gate: the full lane 0 `tools/gate.mjs` (PR #18) passes on `dist/` in headed Chrome for demo-1, the renamed and time-shifted demo-1 and the Ops story (0 console errors, 0 requests leaving the origin, axe-core clean, median 60 fps). The cold-newcomer test was not run by me.

| # | Line | Old self | Now | Why |
|---|---|---|---|---|
| 1 | Alive in 5 seconds | 4 | 4 | The set builds place by place under a crane shot, and the first packet moves within seconds. Paused at t=0 the stage is still empty for a moment. |
| 2 | "Now" sentence + phase | 5 | 5 | One sentence and the phase name always sit in the dock, at 28 px. The gate checks both against `stateAt(t)` after seeks. |
| 3 | X-ray depth | 4 | 4 | 4 depths by click or keys 1 to 4, with crumbs and Esc. The camera reframes for connections and parts. Depth 2 and 4 are mostly text in the drawer. |
| 4 | Motion means something | 5 | 4 | Grain, bloom, bobbing, sway, glitch and shake are gone, and each move maps to a beat. The packet trail and the active actor's ring still loop gently while a beat holds. The old 5 was generous (R3 gave it 4). |
| 5 | Intern clarity | 3 | 3 | Plain Now line, act cards, a giant proof title, end card with real numbers. No cold-newcomer test, so this is a guess, the same as the old 3. |
| 6 | Delight | 4 | 4 (owner's call) | New proof shot: letterbox, dolly-zoom, red path, stamp in 1.6 s, then still. Plus the fix replay with a shield at the gate. |
| 7 | Craft | 3 | 4 | Light designed first, dark one click; solid cards, no glow behind text. Ghost shells around the tower are still a little busy, and dense places can drop labels. |
| 8 | Calm mode and keyboard | 4 | 4 | Calm: no autoplay, cuts instead of moves, every card and number still shows. Tab reaches every control (walk checked); Space, arrows, Home/End, 1 to 4, Esc. Axe-core in the gate is clean, but no screen-reader test, so no rise from the old 4. |
| 9 | Performance | 1 | 4 | 60 fps in headed Chrome with the GPU at 1440x900 (old: 1 to 4 fps). Bundle is 630 kB (162 kB gzip), not small. |
| 10 | Reuse (Lego) | 3 | 3 | Story, clock, transport and `__lens` come from the shared blocks. `world.js` takes any story's model and a canvas, but `main.js` is tied to this page. Same level as the old lens. |
| 11 | Learner choice | 4 | 5 | Film or Explore camera, 4 depths, speed 1x to 8x and Step, light or dark, calm, and the what-if fix replay. |

**Total: 44 of 55** (old self-score 40; R3 re-score 38).
Top: Now + phase (5), learner choice (5). Bottom: intern clarity (3, untested), reuse (3).

## Round 3 (27 Nov 2026 SGT)

Critic round 2 scored the new Film Delight 4.0 and Alive-in-5 s 4.0 (old Film 4.5 / 4.5). Changes, all in `lenses/film/`:
1. Full-width act title band (BRIEFING, RECON...) for the first 1.5 s of each act, and a full-stage "Bug proven" slam (solid red plate, one 0.5 s glitch, 1.2 s, then the card). Both are off in Calm and reduced motion.
2. Bloom (a blurred quarter-size copy of the frame, under all text; strong in dark, weak in light) and bigger glows on actors and places.
3. A target-lock moment at 2 s of film (ring, sparks, "Target" card from `subject`), so something happens inside the first 5 s on every story.

Not fixed by the lens: the story's own text stays on beat 1 for 3.5 s (hold `max(1 s, chars/25)` on an 87-character line). Self-scores are unchanged until the critic runs; the builder expects Alive 4.5 and Delight 4.5 but did not measure them.

## Goal 4, iteration 4 (28 Nov 2026 SGT)

Changes, all in `lenses/film/` (Issue #33): light-mode contrast (real shadows, far fog, solid label chips, dimmed labels at 5:1 or better, title glow only behind the letters), anticipation stays neutral, the aftermath ends on a held wide shot with the wall in view and eases away (no jump to the first view), the aftermath sentence moved to the caption strip, the TARGET card uses the story's plain words, the blast ring is capped by the target's distance to each wall edge, and a request stream on deploy (ten request dots, four red, then green one by one at the `rescue` moment: green token on the same path, green rings, no flash, a slow camera). Anticipation colour follows `momentAt().hot`. Self-scores are unchanged until the critic runs.
