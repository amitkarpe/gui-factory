# Goal 3 proof: 3 lenses, shared blocks, gates

Issue [#7](https://github.com/amitkarpe/gui-factory/issues/7). 27 Nov 2026, SGT. Manager: GUI factory manager (Claude Code, T3 Code, Mac).

## Result

| Lens | Merged PRs | Validator (headless) | Codex at exact head | Wow target |
|---|---|---|---|---|
| X-ray Blueprint | 16, 27 | PASS | P2 only, replied | Not met (Delight 4.0, Alive 4.0; wins blind A/B) |
| Live Arena | 14, 26 | PASS | P2 only / none | Not met (Delight 4.0, Alive 4.0; old wins blind) |
| Cinema (Film) | 15, 25 | PASS | P2 only / none | Not met (Delight 4.0, Alive 4.0; old wins blind) |
| Foundation | 11 (contract), 19 (gate) | PASS (round 2 each) | P2 only, replied | n/a |

Target (Issue #7): new lens wins Delight blind, Delight and Alive-in-5-s at least 4.5, 2 wow moments, intern and manager both yes.

## Gates (every lens, 4 stories: demo-1, shuffled demo-1, ops-change, nextflow-run)

Offline, nothing sent out (TCP and UDP listener saw 0), 0 console errors, 0 serious accessibility hits, full CSP parse,
shipped-package notices (`dist/third-party.json`, MIT only), light by default on a dark OS, Now and phase equal the story
after seek and in natural play, Tab reaches every control, clean rebuild identical, Calm and reduced motion stop motion,
at most 2 flashes per second (WCAG 2.3.1).

**Not checked:** headed frame rate on a real GPU (headless-only rule since 16:45 SGT; earlier headed runs gave 60 fps),
the 1-minute video, a cold human newcomer test.

## Wow scores (independent Opus critic, blind A/B, 1-5)

| Lens | Round 1 new | Round 2 new | Old |
|---|---|---|---|
| X-ray | Delight 3.5, Alive 3.0 | 4.0, 4.0 | 3.5, 4.0 |
| Arena | 3.5, 3.0 | 4.0, 4.0 | 4.5, 4.5 |
| Film | 3.0, 3.0 | 4.0, 4.0 | 4.5, 4.5 |

New lenses win on Clarity (4.5) and Depth (4.0). Shared gap: the per-beat minimum hold keeps the story on beat 1 for the
first 5 seconds; the old lenses reach beat 3. Blinding was partial (headers and themes differ).

## Evidence (outside Git)

`~/.AGENTS-temp/gui-factory/evidence/<lens>/<sha>/` (shots, contact sheets, gate JSON),
`~/.AGENTS-temp/gui-factory/critic/` and `critic2/` (blind scores, key, 60 shots).

## Follow-ups (P2, logged on the PRs)

Licence expressions with parentheses; X-ray `__lens.state().depth` sync, fix-path off-by-one, tied-t finding order;
Film first-beat state and dark badge contrast (fixed in PR 25); Arena result card and counters (fixed in PR 26);
gate should also check dark theme; capture has no headless switch.
