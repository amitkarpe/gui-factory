# Policy

Status: `ACTIVE`, accepted by Amit, 27 Nov 2026 11:46 SGT ("Accept both": INTENT.md and charter #4; this file applies Amit's core, section 3). **The owner owns this file.**

`POLICY.md` decides authority: what an agent may do, what needs the owner's word, and what is not allowed. `SPEC.md` decides requirements. `INTENT` (see `intent/`) decides why and what.

Precedence:

- Real controls (IAM, SCP, platform and organization rules) always govern. Text cannot widen them.
- The owner's newer direct words win for the exact action that they name.
- If in doubt, do not act on the wider reading. Ask, or take the narrower action.

Keep this file short (about 40–80 lines). Use plain, short sentences. One fact has one home: link to other files; do not copy them.

## Principles

- KISS: do the smallest thing that gives a strong, useful result.
- Read first, change second. Fail closed when identity, account, environment or target is not certain.
- Proof means a real readback, not only a passing local test.
- A rule that must always hold needs an enforcer. A rule with no enforcer still binds; mark it "Text only" so the gap is visible.
- Reuse licence-safe open source before building. A lens never sends traffic; it plays a story file.

## Allowed with no approval

| Action | Limit |
|---|---|
| Read anything in scope (code, Issues, logs, cloud state) | Read-only |
| Local setup, builds, tests and checks | This repository and its local caches |
| Branches, commits, PRs and Issues in this repository | No force push. No bypass of a platform control |
| Merge your own PR | After the M2 critique (P0/P1 fixed) and, for code, the M5 validator's PASS; required checks green |

For `PERSONAL` + `LAB`/`DEV`, the owner may grant standing authority for repo-owned work: deploy, create, change, reset and clean up, with no approval for each resource. For `WORK`, and always for `PROD`, grant only the exact authority intended.

Repository visibility is not an authority signal. Private does not mean personal. Public does not mean unrestricted.

## Needs the owner's word

| Action | Why |
|---|---|
| Any `PROD` change | High risk |
| New or wider IAM, credentials or stored secrets | Trust boundary |
| Delete Amit's own files, cloud or PROD data, shared resources or another team's resources. The manager may delete what its own agents made on Amit's machines, after saving unpushed work (Amit, 30 Nov 2026; agents PR 171) | Cannot be undone |
| Publish or expose anything publicly | Public output |
| Material cost | Budget |

## Not allowed

| Rule | Enforced by |
|---|---|
| No secrets, keys, tokens or auth state in Git, files, logs or chat. Never print a secret value | `.gitignore`; text only otherwise |
| No force push. No `--admin` merge | Text only |
| No change to resources of other teams | Text only |
| No phone or tablet builds. Nothing deleted in mytestlab123/pentest-gui or the pentest lab | Text only |

Name the exact scope of each enforcer. An account check at the start of a job is not a sandbox for later commands. A keyword filter is not full secret isolation.

## How we work

- When the intent is ACCEPTED and the work is in scope, continue the whole goal: discover → build → focused check → one cohesive PR → merge only when allowed above → evidence → continue. Do not ask again for each routine step.
- Intent acceptance and an ACTIVE `SPEC.md` never grant merge, cloud, `PROD`, IAM or destructive authority by themselves. Only this file, or the owner's current words, can do that.
- When a tool seems missing, check the installed and signed-in CLIs (`gh`, `glab`, `aws`) before you say that access is not available. Being signed in is not permission.
- For long tasks, record durable run IDs. Check the existing run before a retry.
- Escalate one specific owner decision, with evidence, after all useful in-scope work is done. Never self-approve credentials, `PROD`, destructive changes, public exposure, wide IAM or unbounded cost.

## Manager (optional)

[Manager mode](https://github.com/amitkarpe/agents/blob/main/AUTONOMY.md). Manager: the chief of staff (Claude app, Mac) until a gui-factory manager is named. Limits beyond this file: see **Workers (Amit, 30 Nov 2026)** below; about 5 million tokens per round.

**One agent (Amit, 27 Nov 2026):** "They should be under one worker... one agent. Under that one agent, which is class session, he can run more sub workers... Stop that. Educate, and then restart again." The manager is the one agent. It starts no other T3 thread. Builders, validators and critics run as its subagents (Agent tool); builders use model opus and a git worktree, one per lens; a validator or critic gets only the diff, the goal Issue and the gates, never the manager's reasoning. **Limits (Amit, 27 Nov 2026):** at most 4 workers at a time; workers run on Sonnet 5.5; Opus is for the manager's own thinking and the final wow critic only. **Final rule (Amit, 27 Nov 2026, manager#146, replaces option B):** every worker (builder, validator, critic, fix) is a T3 `delegate_task` child under the manager, on Sonnet 5.5; Claude subagents only for tiny read-only lookups; cap of 4; finished children are archived (never deleted) once their work is pushed.

**Workers (Amit, 30 Nov 2026; replaces the 27 Nov limits above where they differ):** after 108 Claude workers in four days, Amit chose "2 at once, 3 by exception" and "Free or Kiro only; Claude needs my OK". So: at most **2 workers at once**, 3 only with a one-line reason on the Issue. Workers run on **free OpenCode models or Kiro**. A worker on the Claude account (any Claude model, Opus included) needs the chief of staff's yes, logged on the Issue. **No subagents** (Agent tool), not even for lookups (hard rule, Amit, 30 Nov 2026). The kit's `kit/t3-workers.sh` counts workers daily.

## Stop gates

Stop and ask only at a real boundary:

- the repository, account or environment does not match the approved scope;
- the work would enter `PROD` or a higher-risk environment without authority;
- data loss, a credential change, public exposure or material cost is not approved;
- the change would widen the architecture or a trust boundary beyond the milestone;
- a required check fails, or the current state is unclear or unsafe.

## Exceptions

`<Record each owner-approved exception: what, who approved, when, and its limit. Delete this section if there are none.>`
