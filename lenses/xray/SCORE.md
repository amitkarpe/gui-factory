# Self-score (honest, 0-5, COMPARE rubric)

| # | Line | Score | Reason |
|---|---|---|---|
| 1 | Alive in 5 seconds | 4 | The blueprint draws itself and the first packet moves at once; the first beat's hold makes step 2 come at about 6 s. |
| 2 | "Now" sentence + phase | 5 | Always visible, 26 px, from `stateAt(t)`; the gate checks it after a seek and it matches natural play. |
| 3 | X-ray depth | 5 | 4 depths by click or keys 1-4: story, connections, parts and what is touched, why it matters and the fix. |
| 4 | Motion means something | 5 | Packet = a beat's message, beam and wave = the finding, carried item = `carry`; no decorative grid, logo or drift. |
| 5 | Intern clarity | 3 | Plain words, a legend and a step panel, but no cold-newcomer test was run. |
| 6 | Delight | 4 | Beam, wave stopping at the wall and the fix switch are strong; the depth-1 map is still smallish (owner scores). |
| 7 | Craft | 4 | Light first, dark checked, no line through a label, no clipped text at 1440x900; map text is about 12 px. |
| 8 | Calm mode and keyboard | 4 | Calm shows the end state with the same meaning; all controls and boxes are keyboard-reachable; no axe run yet. |
| 9 | Performance | 4 | 60 fps on the map, about 41 fps on depth 3 while the signature plays (headless); 28 kB gzip JS. |
| 10 | Reuse (Lego) | 4 | Story-driven layout with no hand-placed positions; shared blocks loaded at run time; the views are not yet blocks. |
| 11 | Learner choice | 5 | Depth, speed 1x-8x, step mode, theme, calm, fix on or off, trace any place. |

Total: 47 / 55. Gate (`tools/gate.mjs`, contract skeleton): pass on fx-demo, fx-shuffled and fx-ops.
