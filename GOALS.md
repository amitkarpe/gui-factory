# Goals

The live page for this repository: what is being done now, what is next, and
what the agent needs from the owner. The agent updates it at each milestone.
It records the goal; it grants no authority (`POLICY.md` does).

## Order

Read this first, at every start ([Planning Protocol](https://github.com/amitkarpe/agents/blob/main/PLANNING.md)).
Each goal is one Issue with 5 milestones, made from the `Goal` Issue template.

Charter, week 1: [#4](https://github.com/amitkarpe/gui-factory/issues/4) (it holds the full order).

| # | Goal | Issue | State |
|---|---|---|---|
| 1 | Research round: R1 reuse, R2 story format, R3 wow | [#1](https://github.com/amitkarpe/gui-factory/issues/1) [#2](https://github.com/amitkarpe/gui-factory/issues/2) [#3](https://github.com/amitkarpe/gui-factory/issues/3) | done: [research files](docs/research) |
| 2 | Story format v1 + schema + demo-1 converted | [#6](https://github.com/amitkarpe/gui-factory/issues/6) | done: PR 12 merged (validator PASS, round 3) |
| 3 | Move in 3 lenses (X-ray, Arena, Film) + shared blocks + gates | [#7](https://github.com/amitkarpe/gui-factory/issues/7) | closed as is (answer A): built, gated, merged; wow under 4.5 after round 3 ([proof](docs/proof/goal-3.md)) |
| 4 | Generic moment kit + five build-and-score iterations | [#33](https://github.com/amitkarpe/gui-factory/issues/33) | closed as is after iteration 5: X-ray and Arena meet the target; Film misses only "wins blind" ([proof](docs/proof/goal-4.md)) |
| 5 | Film wins on impact; the anticipation moves (lessons from goal 4) | [#56](https://github.com/amitkarpe/gui-factory/issues/56) | started 30 Nov 2026, 17:27 SGT, on the chief's go; M1 and M2 done (2 critic rounds), Issue Ready; M3 (build): lanes 1a (Film title slam, PR 60) and 1b (kit: `player.approach`, `tools/measure.mjs`, gate visits; PR 61) merged 30 Nov; next: post the 24-cell baseline and floors, then lane 2 (lead-in per lens) |

R4, existing skill repos to reuse: done, [pick list](docs/research/R4-skills.md)
([#5](https://github.com/amitkarpe/gui-factory/issues/5)). Two trials are proposed, not run.

Release plan: v0.1.0 = goals 1 to 3.

## Questions for the owner

Ask each as one clear question, with a recommended answer. Remove a question
when it is answered, and record the answer in the right file.

None open.

## Progress

Newest first. Keep about 10 lines; older detail stays in Git history and
closed PRs.

- 30 Nov 2026 — Goal 5: lanes 1a and 1b merged (PR 60 at `8ac1af3`, PR 61 at `db91fcb`), each with an independent validator PASS. PR 61's Codex review ran 3 rounds (a P1: the "dark" flash cells for Arena and X-ray were recorded in light; and a flash-detector P2 that ripples could hide a flash); all fixed, merged by hand at the round cap. Findings for the lens lanes: Film demo-1 climax 1x dark fails the flash limit (worst 11 flashes in a second, main 10); Film deploy-rollback 8x cells fail too. Worker rules from Amit today: 2 at once, free OpenCode or Kiro, a Claude worker only with the chief's yes. See [#4](https://github.com/amitkarpe/gui-factory/issues/4) and [#56](https://github.com/amitkarpe/gui-factory/issues/56).
- 30 Nov 2026 — Goal 5 ([#56](https://github.com/amitkarpe/gui-factory/issues/56)) started at 17:27 SGT on the chief's go (relayed: Amit accepted it on a card). M1 is done. Plan v1 on the Issue corrects M1: no story has a request in the 5 s before the climax, so a request counter would stand still; the plan uses a countdown. An independent M2 critic is reviewing it. Workers are T3 `delegate_task` children only, at most 4, reused.
- 30 Nov 2026 — Goal 5: M2 done in 2 rounds with 2 new critics, every P0 and P1 fixed, and #56 is Ready (plan v3). M3 started with 2 new builders, each in its own worktree: the Film title slam and the kit. The old kit thread had no worktree and ran in the main checkout, so the old builders are not reused. The flash check now uses the WCAG 2.2 area and covers red flashes; goal 4 used a larger area, so its [proof page](docs/proof/goal-4.md) is corrected.
- 30 Nov 2026 — Goal 4 evidence deleted: 37 folders, about 8 GB (the working folder went from 15 to 7.3 GB). Kept: 15 goal 4 test copies with unsaved work and the critic scripts. Amit picked the deletion on the chief's card. His new rule today (agents PR 171) lets a factory manager delete what its own agents made, after saving unpushed work.
- 28 Nov 2026 15:10 SGT — Goal 4 closed as is, accepted by the chief: 5 iterations (PRs 35-54), a generic moment kit proven on demo-1 and deploy-rollback, new gate checks (blank frames, cause first, rescue title). Iteration 5, fresh blind judges: X-ray and Arena win; Film loses narrowly to the old title slam. Intern replays all 12 clips. [Proof](docs/proof/goal-4.md).
- 27 Nov 2026 22:05 SGT — Goal 4 (approved by the chief at 19:10 SGT): Amit's direction, five build-and-score iterations back to back, then close as is.
- 27 Nov 2026 20:25 SGT — Goal 3 round 3 (answer A): PRs 32 (shorter hold), 31, 29, 30 merged at exact heads; gate green on main. Critic: Film 4.5 / 4.5 but only ties the old one; Arena 4.5 / 4.0; X-ray 4.0 / 4.0. Goal 3 closed as is; the gap opens draft goal 4 (#33).
- 27 Nov 2026 18:40 SGT — Goal 3: 3 lenses, gate and one wow round merged (PRs 11, 14-16, 19, 25-27). Each passed a validator and Codex at its exact head. Wow critic round 2: clearer than old, Delight up 0.5-1.0, target not met. README now guides other factories (PRs 23, 24). Rules today: one manager, workers are `delegate_task` children on Sonnet, at most 4, headless browsers only. [Proof](docs/proof/goal-3.md).
- 27 Nov 2026 13:10 SGT — Goal 2 merged: story format 1.0, schema, checker (PR 12).

- 27 Nov 2026 12:56 SGT — R4 merged: [skill repos](docs/research/R4-skills.md). No repo read fits the lenses unchanged; three picks to borrow from. Trials 1 and 2 wait for the manager.
- 27 Nov 2026 12:36 SGT — Research R1-R3 merged: [reuse](docs/research/R1-reuse.md), [story format](docs/research/R2-story-format.md), [wow rules](docs/research/R3-wow.md) and [WOW.md](docs/research/WOW.md). R4 (skill repos) follows in its own PR.
- 27 Nov 2026 12:37 SGT — Round 1 started: R1-R3 merged (#9); M2 critic done on goals 2 and 3 (2 rounds each); 5 Opus 5.5 builders running, details on [#4](https://github.com/amitkarpe/gui-factory/issues/4).
- 27 Nov 2026 12:2x SGT — GUI factory manager started; Amit's choices recorded on [#4](https://github.com/amitkarpe/gui-factory/issues/4); goals 2 and 3 written as full goal Issues ([#6](https://github.com/amitkarpe/gui-factory/issues/6), [#7](https://github.com/amitkarpe/gui-factory/issues/7)). Round 1: 3 Opus 5.5 builders, one per lens, about 5M tokens, one day.
