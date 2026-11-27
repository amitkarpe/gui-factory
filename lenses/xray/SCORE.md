# Self-score (honest, 0-5, COMPARE rubric)

| # | Line | Score | Reason |
|---|---|---|---|
| 1 | Alive in 5 seconds | 4.5 | Draw-in, first packet, three places wake (0 s, 1 s, 3.8 s), a next-step bar fills and the next link draws itself; step 2 now comes at about 3.8 s (self-score; the story has only 2 steps by 5 s). |
| 2 | "Now" sentence + phase | 5 | Always visible, 26 px, from `stateAt(t)`; the gate checks it after a seek and it matches natural play. |
| 3 | X-ray depth | 5 | 4 depths by click or keys 1-4: story, connections, parts and what is touched, why it matters and the fix. |
| 4 | Motion means something | 5 | Packet = a beat's message, beam and wave = the finding, carried item = `carry`; no decorative grid, logo or drift. |
| 5 | Intern clarity | 3 | Plain words, a legend and a step panel, but no cold-newcomer test was run. |
| 6 | Delight | 4 | Beam, wave stopping at the wall and the fix switch are strong; the depth-1 map is still smallish (owner scores). |
| 7 | Craft | 4 | Light first, dark checked, no line through a label, no clipped text at 1440x900; map text is about 12 px. |
| 8 | Calm mode and keyboard | 5 | Calm shows the end state with the same meaning; Tab reaches every control at each depth; axe finds 0 serious or critical in every gate state. |
| 9 | Performance | 4 | Earlier headed gate median 60 fps with the GPU (this Mac; not re-run); depth 3 alone dipped to about 41 fps headless in the signature; 28 kB gzip JS. |
| 10 | Reuse (Lego) | 4 | Story-driven layout with no hand-placed positions; shared blocks loaded at run time; the views are not yet blocks. |
| 11 | Learner choice | 5 | Depth, speed 1x-8x, step mode, theme, calm, fix on or off, trace any place. |

Total: 48.5 / 55. Gate: the contract gate passes on demo-1, the shuffled story, the Ops story and the three fixtures;
the stricter gate on `lane0/gate-pr` (PR 19, not yet on main) passes on the three stories, headless. Headed: not run (headless-only rule).
