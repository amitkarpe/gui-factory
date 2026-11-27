# Self-score (COMPARE rubric)

Scored by the builder on 27 Nov 2026, 13:15 SGT. Line 6 (Delight) is the owner's to score; mine is a guess.

| # | Line | Old | New | Reason |
|---|---|---|---|---|
| 1 | Alive in 5 seconds | 5 | 5 | At 1x now (old was 4x): the map builds in 2 s, the start request drops in, the first speaker tag shows, the fence closes at 0:03 |
| 2 | "Now" sentence + phase | 5 | 5 | 28 px Now line under the phase chips at the top, not a small line at the bottom. Both come from `stateAt(t)`; the gate checks them after seek and play |
| 3 | X-ray depth | 4 | 5 | 4 depths by click for the story or for any clicked part, actor or the core. Depth 4 gives the way in, path, reach, where it stops, the way back and the story's own fix |
| 4 | Motion means something | 5 | 5 | Every motion is a beat: request flight, arrival ripple with port, fence on `scope`, strike on `finding`, green on `cleanup`. Nothing loops for decoration |
| 5 | Intern clarity | 4 | 4 | Plain labels, speaker tags, fog of war, "not tested". Not yet tested with a cold reader, so I keep 4 |
| 6 | Delight | 4 | 4 | Proof strike, fix replay, fence and end card count-up. Calmer and lighter than the old dark glow; the owner decides if it is "wow" |
| 7 | Craft | 4 | 4 | Light first, dark checked, 12 px minimum labels (old: 10 px), no label overlaps in the 3 rounds of shots. Label widths are estimated, so long names can still crowd |
| 8 | Calm mode and keyboard | 4 | 5 | Calm keeps every meaning (still arrows, marks). Every part, actor, tab and control is reachable by Tab; axe (WCAG 2.2 A and AA) shows 0 violations in light, dark, fix and calm |
| 9 | Performance | 3 | 5 | 60 fps at the start and during the proof strike (Chrome, 1440 x 900); 37 kB gzip JS, 140 kB for the whole page with the story |
| 10 | Reuse (Lego) | 3 | 4 | Shared player and story blocks; layout and scene are pure functions of the story. The Svelte shell is still one page |
| 11 | Learner choice | 3 | 5 | Speed 1x to 8x, step mode, 4 depths, follow any subject, theme, calm, and fix on or off |

**Top:** Now line and phase, motion, calm and keyboard, performance, learner choice (5).
**Bottom:** intern clarity and craft (4): no cold-reader test, label widths are guessed.
**Fix next:** run the cold-newcomer test and measure label widths in the layout.
