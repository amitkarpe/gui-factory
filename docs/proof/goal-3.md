# Goal 3 proof: 3 lenses, shared blocks, gates

Issue [#7](https://github.com/amitkarpe/gui-factory/issues/7). 27 Nov 2026, SGT. Manager: GUI factory manager (Claude Code, T3 Code, Mac).

## Result

| Lens | Merged PRs | Validator (headless) | Codex at exact head | Wow target |
|---|---|---|---|---|
| X-ray Blueprint | 16, 27, 30 | PASS | P2 only, replied | Not met (Delight 4.0, Alive 4.0; wins blind A/B) |
| Live Arena | 14, 26, 31 | PASS | P2 only / none | Not met (Delight 4.5, Alive 4.0; ties the old one) |
| Cinema (Film) | 15, 25, 29 | PASS | P2 only, replied | At the line, not proven (Delight 4.5, Alive 4.5; ties the old one, weak blinding) |
| Foundation | 11 (contract), 19 (gate), 32 (hold) | PASS (round 2 each) | P2 only, replied | n/a |

**Goal 3 is closed as is** (owner answer A, 18:53 SGT): one extra round ran, wow stayed under 4.5 for X-ray and Arena,
and Film only ties. The gap is the first item of draft goal 4, [#33](https://github.com/amitkarpe/gui-factory/issues/33).

Target (Issue #7): new lens wins Delight blind, Delight and Alive-in-5-s at least 4.5, 2 wow moments, intern and manager both yes.

## Gates (every lens, 4 stories: demo-1, shuffled demo-1, ops-change, nextflow-run)

Offline, nothing sent out (TCP and UDP listener saw 0), 0 console errors, 0 serious accessibility hits, full CSP parse,
shipped-package notices (`dist/third-party.json`, MIT only), light by default on a dark OS, Now and phase equal the story
after seek and in natural play, Tab reaches every control, clean rebuild identical, Calm and reduced motion stop motion,
at most 2 flashes per second (WCAG 2.3.1).

Main after round 3 (`0128594`): gate PASS headless, 3 lenses x 3 stories (demo-1, ops-change, nextflow-run).

**Not checked:** headed frame rate on a real GPU (headless-only rule since 16:45 SGT; earlier headed runs gave 60 fps),
the 1-minute video, a cold human newcomer test.

## Wow scores (independent Opus critic, blind A/B, 1-5)

| Lens | Round 1 new | Round 2 new | Round 3 new | Old |
|---|---|---|---|---|
| X-ray | Delight 3.5, Alive 3.0 | 4.0, 4.0 | 4.0, 4.0 | 3.5, 4.0 |
| Arena | 3.5, 3.0 | 4.0, 4.0 | 4.5, 4.0 | 4.5, 4.5 |
| Film | 3.0, 3.0 | 4.0, 4.0 | 4.5, 4.5 | 4.5, 4.5 |

New lenses win on Clarity (4.5) and Depth (4.0 to 4.5). Round 3 ([critic](https://github.com/amitkarpe/gui-factory/issues/7#issuecomment-7218033074))
ran after the hold went from `max(2 s, chars/17)` to `max(1 s, chars/25)` (PR 32). Shared gap: at 5 s every new lens is
on step 2; the old lenses reach step 3 to 5. Blinding was partial in every round (headers differ; in round 3 the notes
showed which side was new, and the Arena and Film wins are tie-breaks).

## Evidence (outside Git)

`~/.AGENTS-temp/gui-factory/evidence/<lens>/<sha>/` (shots, contact sheets, gate JSON),
`~/.AGENTS-temp/gui-factory/critic/`, `critic2/` and `critic3/` (blind scores, key, 60 shots each).

## Follow-ups (P2, logged on the PRs)

Licence expressions with parentheses; X-ray `__lens.state().depth` sync, fix-path off-by-one, tied-t finding order;
Film first-beat state and dark badge contrast (fixed in PR 25); Arena result card and counters (fixed in PR 26);
gate should also check dark theme; capture has no headless switch; Film full-stage stamp at deeper depths (PR 29);
X-ray comet stopAt on wrapped chains (PR 30). All are listed on [#33](https://github.com/amitkarpe/gui-factory/issues/33).
