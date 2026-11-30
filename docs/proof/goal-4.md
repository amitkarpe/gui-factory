# Goal 4 proof: a generic moment kit, five build-and-score iterations

Issue [#33](https://github.com/amitkarpe/gui-factory/issues/33) (target from [#7](https://github.com/amitkarpe/gui-factory/issues/7)). 27-28 Nov 2026, SGT. Manager: GUI factory manager (Claude Code, T3 Code, Mac).

Approved by the chief of staff on 27 Nov at 19:10 SGT (no stop gate). Amit's direction at 22:05 SGT, relayed by the chief: five build-and-score iterations back to back, a generic moment kit, proof on demo-1 and a non-pentest story, then close as is. **Goal 4 is closed as is after iteration 5.**

## Result

| Lens | Target (Issue #7) after iteration 5 | Why |
|---|---|---|
| X-ray | **met** | wins blind (fresh judge 4.5 vs 3.5); critic Delight 4.5, Alive 4.5; intern replays every clip |
| Arena | **met** | wins blind (4.0 vs 3.5); critic 4.5 / 4.5; intern replays every clip |
| Film | **not met, by one item** | critic Delight 5.0, Alive 4.5, clarity 5.0, intern replays every clip; a fresh blind judge preferred the old Film's title slam by a half point (4.0 vs 3.5) |

Target: the new lens wins Delight blind, Delight and Alive-in-5-s at least 4.5, 2 wow moments, intern and manager both yes.

## The five iterations (new lenses, critic scores 1-5)

| Lens | | i1 | i2 | i3 | i4 | i5 |
|---|---|---|---|---|---|---|
| X-ray | Delight / Alive | 4.0 / 4.0 | 4.0 / 4.0 | 4.5 / 4.0 | 4.5 / 4.5 | 4.5 / 4.5 |
| | Blind winner | new | new | new | new | new |
| | Intern replay, demo-1 / deploy | — | yes / no | yes / no | yes / yes | yes / yes |
| Arena | Delight / Alive | 4.0 / 4.0 | 4.5 / 4.5 | 4.5 / 4.5 | 4.5 / 4.5 | 4.5 / 4.5 |
| | Blind winner | old | new | new | new | new |
| | Intern replay | — | yes / yes | yes / no | yes / yes | yes / yes |
| Film | Delight / Alive | 4.5 / 4.5 | 4.5 / 4.5 | 4.5 / 4.5 | 5.0 / 4.5 | 5.0 / 4.5 |
| | Blind winner | tie | new | new | new | old (narrow) |
| | Intern replay | — | yes / tentative | yes / no | yes / yes | yes / yes |
| **Target met** | | none | Arena, Film | Arena, Film | all three | X-ray, Arena |

Iterations 1-4: the Opus critic scored blind A/B itself (it named its leaks each time; iteration 3 put the new lens on side B every time). Iteration 4: seeded random sides. Iteration 5: one fresh Opus judge per pair, each saw only its own pair. First-look test (a fresh viewer sees only the first 10 s): "keep watching" on every new lens from iteration 2 on; never "dashboard" or "app".

## What was built

| Piece | PRs |
|---|---|
| Story hold per beat (step 3 by 5 s) | 35 |
| Moment kit: 5 beats (anticipation slow-mo, cause token, 300 ms freeze, reveal, aftermath), `found` | 39 |
| Plain effect words, `cause`, jargon list, deploy story tension first | 43 |
| `hot` (no red before impact), caption = cause in anticipation, `rescue`, blank-frame gate check | 47 |
| Ten servers as data (`items`), `failingNow`, `titleOn` (the rescue title waits for the last fix), the "who acts" beat | 51 |
| X-ray | 38, 42, 45, 48, 54 |
| Arena | 37, 41, 46, 49, 52 |
| Film | 36, 40, 44, 50, 53 |

Every PR merged at its exact head after a headless validator PASS and a Codex review at that head. P0 and P1 were fixed; a P2 that touched safety, the flash limit or cause and effect was treated as P1 (for example: invented servers, a rescue that flashed, failing servers shown before the failure, a blank-frame check that counted page text).

## Gates on main (`1c2e13e`)

Gate PASS headless on all 3 lenses x 5 stories (demo-1, shuffled demo-1, ops-change, nextflow-run, deploy-rollback). New checks in goal 4: STAGE_EMPTY (at least 2 labelled shapes inside the stage), the Now line equals the moment's cause in anticipation, the rescue title not before the last fix. Story-check: jargon words, 16-word cause and aftermath, no "all fine" line under a climax's anticipation.

Flash (WCAG 2.3.1 general flash: opposing changes of 0.1 relative luminance or more over at least 1/9 of the screen): measured at 1x-8x, light and dark, both stories, worst 1 per second at the end, 0 at the rescue. Calm mode and reduced motion stay.

**Correction (30 Nov 2026):** this flash result does not prove WCAG 2.3.1. It counted only flashes covering at least 1/9 of the screen. [WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds) counts a flash that covers 25% of any 341x256 px rectangle, which is much smaller, and it also limits red flashes, which this measure did not cover. Goal 5 ([#56](https://github.com/amitkarpe/gui-factory/issues/56)) measures main again with both rules and treats any failure as P1.

Moment timing, measured from `__lens.state()`: 2.0 s slow-mo before impact, a 0.3 s hold, about 2 s of reveal, on every lens.

**Not checked:** headed runs on a real GPU (headless-only rule), other machines, a cold human viewer.

## Evidence (outside Git)

**Deleted on 30 Nov 2026 by Amit's decision.** The paths below no longer exist, so the shots, clips, packs, keys and judge answers cannot be checked again; the scores stay on [#33](https://github.com/amitkarpe/gui-factory/issues/33). In all, 37 folders (about 8 GB) were deleted. Kept: 15 goal 4 test copies that hold uncommitted or unpushed work, the critic scripts (copied to `~/.AGENTS-temp/gui-factory/g5-tools/` for goal 5), and the builders' folders that mix goals (`evidence/film`, `evidence/xray`, `evidence/arena`). Details: the 30 Nov comment on #33.

What was there: `~/.AGENTS-temp/gui-factory/critic-g4r1/` and `critic-g4i2/` to `critic-g4i5/`: shots, clips, first-look and intern packs with their keys, pair packs, judge answers. Best clips: `critic-g4i5/best-xray.mp4`, `best-arena.mp4`, `best-film.mp4` (10-15 s, light, 1440x900, the demo-1 climax).

## Goal 5 candidates (open, not started)

The chief put lessons 1 and 2 first (28 Nov, 15:10 SGT).

1. Film lost blind on impact: a 1 s title slam over the lit scene that then shrinks to the corner.
2. The anticipation is static for 2-4 s on every lens: fix it in the kit with token motion, a push-in and the counter (the 5-7 s after load too).
3. X-ray deploy layers need real names ("Container"): needs a story `layers` field first.
4. Arena: an unlabelled dot under shop-web in the rescue; soften thin ring sweeps; two one-frame camera jumps (last beat, fix replay).
5. Film: the rescue title 0.2 s late; 13-20 items lose the server row; the scene at 72.5% at 1280x720 while the aftermath caption shows.
6. X-ray: a pink glow after the rescue; `items.failing: 0` loses the rescue title.
7. Make the gate's rescue-title rule required (all three lenses now set `data-moment-title`).

Scores and reviews: [iteration 5 and the final table](https://github.com/amitkarpe/gui-factory/issues/33#issuecomment-7235728695).
