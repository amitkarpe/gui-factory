# R4: skill repos to reuse as they are

Research for [Issue #5](https://github.com/amitkarpe/gui-factory/issues/5). Checked 27 Nov 2026, from 12:23 SGT; revised about 12:46 SGT after an independent review; scout update added about 12:55 SGT. Status: **proposal**.
Method: GitHub API and file reads, plus package registry reads. Nothing cloned, installed or run. Not every file was read (see "Not checked").
Input: 5 scout comments (all there were at 12:52 SGT), used as leads only. The Grok Bot (X.com) comment was edited at 12:38 SGT; the edit is included. Commit dates below are the API's UTC dates.

## TL;DR

**No repo we read can be reused as it is for our lenses. Three can be used unchanged for narrower jobs (none trialled): `emilkowalski/skills` for motion review, Vercel `web-interface-guidelines` (`command.md` only) as an interface checklist, and `html-artifacts` for explainer documents only. For the lenses, reuse parts of two picks and ideas from a third. R1, R2 and R3 stay.**
Needs N1-N6 are defined in the [Issue #5 table](https://github.com/amitkarpe/gui-factory/issues/5).

| # | Pick | How | Needs | Main limit |
|---|---|---|---|---|
| 1 | `html-artifacts` skill (joshuadavidthomas) | **Reuse a part** (offline and evidence rules) | N3, N4, part N5 | Conflicts with WOW R1 and R18 |
| 2 | `claude-replay` command-line tool (es617) | **Reuse a part** (log to JSON) | part N1 | Reads agent chat logs only; we still write the converter |
| 3 | `visual-explainer` (nicobailon) | **Ideas only** (replay rules, check list) | N2, part N5 | Its pages request Google Fonts, so not offline |

**N6 (a ready GUI factory): none found.** The offline + accessibility gate is still ours to build.
**12:38 SGT scout update (big-lab skills): picks unchanged.** No new item we read turns events into our story data or gates offline. It ranks storyink first; we keep it under "Close". It also names `agent-replay` for N1 (code still not read).
**Next:** the gui-factory manager runs trial 1 and trial 2 in a throwaway worktree with sample data ([POLICY](../../POLICY.md): local tests, no approval). The owner is needed only if OFL-font output would ship or anything goes public.

## Pick 1: html-artifacts (reuse a part)

**Label check:** the folder can be copied unchanged for explainer documents, but "reuse as is" is **not** honest for our demos: WOW overrides some of its rules.

- **Folder:** [`html-artifacts/`](https://github.com/joshuadavidthomas/agent-skills/tree/516dee7a422b90937b2958d11c03694154ab9c09/html-artifacts) in `joshuadavidthomas/agent-skills`. MIT (root licence).
- **Pin:** `516dee7a422b90937b2958d11c03694154ab9c09` (20 Jul 2026).
- **Runs:** one Python script (standard library) that puts the CSS into the HTML file. No hooks or network calls seen.
- **Gives:** one offline file; no remote fonts, `fetch` or server; no publishing without permission; reduced motion; evidence list that separates observed, inferred and proposed; browser check list (console errors, unexpected network, keyboard, contrast).
- **Risks:** **Conflicts with WOW R1 and R18, and asks for 320-390 px checks; WOW wins.** (Its default "Document" mode scrolls; it bans autoplay entrances. Whether its "Presentation" mode fits R1: not checked.) The rules guide the agent but enforce nothing. It opens files with `xdg-open` (Linux; the Mac command differs). Small repo (66 stars), no commit for 4 months. Its broad description may trigger it on other tasks. It has a static stepper, no replay engine.
- **Next trial (not run):** put the pinned folder in a throwaway worktree. Ask Claude for one page that explains demo-1 from its story file, with WOW.md winning. Pass = with network blocked, 0 requests and 0 console errors; keyboard reaches everything; **R1, R16, R18 pass.**

## Pick 2: claude-replay (reuse a part)

- **Part:** only `claude-replay <session> -o replay.html`, then `claude-replay extract replay.html --format json -o turns.json`. MIT. Not a skill.
- **Pin:** npm `claude-replay@0.11.0`, built from `b20ef4142f232b9fa582617ba24ef78bb62208c6`, integrity `sha512-HORDUuqQdCK1UZ+WAzWJ95uweujdkFPT6UAvxuWc75UIbq1/EqRvXNetcEz2wiIbTBhqgjZPN+4xNueIiPRrIA==`. Repo head seen: `0ec6f0e13e09d48d9fa88fff1b22e0a45377b140` (31 Oct), 3 commits newer. npm files were not compared with the source.
- **Runs:** Node 18 or later, no runtime packages, no install hooks. Reads session logs (Claude Code, Codex, Cursor, Gemini, OpenCode and others). Output has turns, tool calls, results and times.
- **Gap:** no help for shell, CI or security test logs. It does not make our `who/where/why/proof` fields or beat types.
- **Risks:** secret hiding misses at least GitHub tokens, Slack tokens and AWS `ASIA` keys: use sample data only. **Default redaction also erases 40-hex SHAs. With sample data run `--no-auto-redact` (it turns off all automatic hiding), or remap SHAs, before counting fields.** **Never run it with no arguments** (starts the editor server and opens a browser). A session ID instead of a file searches the real `~/.claude/projects` and other agent log folders. **Never use `--serve`** (it listens on all network interfaces, although it prints 127.0.0.1). One npm maintainer. The default share-image tag in the HTML names an outside URL (a meta tag; the gate must check it).
- **Next trial (not run):** one made-up session file, **passed as an explicit `.jsonl` path**, with `--no-auto-redact`, network blocked. Pass = all turns and tool results arrive in JSON; count the story fields that can be filled without guessing.
- **Alternative:** [`tojacob03/agentvcr`](https://github.com/tojacob03/agentvcr) at `669126724a7e803bc33370616e7011ca021dddfd` hides more secret types and exports its parser, but had 2 days of history and 3 stars. Its skill command runs unpinned `npx ...@latest`, and `share` uploads a gist.

## Pick 3: visual-explainer (ideas only)

- **Files:** [`references/motion.md`](https://github.com/nicobailon/visual-explainer/blob/916b21212eac7ed002d00ef5dd12695099775521/plugins/visual-explainer/references/motion.md) and the check list in `kit/look.mjs`, folder `plugins/visual-explainer/`. MIT. Pin `916b21212eac7ed002d00ef5dd12695099775521` (25 Nov; 2 commits after tag `v0.16.0`).
- **Take:** one step per real event, with the cause cited and never invented; never autoplay; say when events come from a real run; one pure model feeds figure, numbers and sentence. Checks: page errors, sideways scroll, labels under 12 px, overlapping text, every step.
- **Why not as is:** each kit page adds a Google Fonts request (no off switch found). The 3D recipe loads three.js from a CDN. `look.mjs` ignores failed remote loads, so its pass does not prove "nothing sent out". Step checks need the kit's markup. A stepper opens on the last step (our R18 wants a first-beat start). The README offers a `curl ... | bash` install. **Do not install it:** at this pin it saves pages to `~/.agents/diagrams` by default, a private rules folder on our machine.
- **Next trial (not run):** add the label-overlap and 12 px checks to our planned checker (if code is copied, keep the MIT notice; if `kit/vendor/pele.mjs` is copied, keep `kit/vendor/PELE-LICENSE`). Pass = it finds the overlaps already listed under R14.

## Coverage and real gap

| Need | Best public find | We have | Real gap |
|---|---|---|---|
| N1 story from events | claude-replay, agentvcr (agent logs only) | R2 format 1.0; demo-1 converter | General logs to story: none found |
| N2 explorable UI | storyink, VisualLearning, motion.md | 6 lenses, `player.js` | Lens playing format 1.0 with 0 code change: not proven |
| N3 design quality | `html-artifacts`; Anthropic `frontend-design`; emilkowalski motion skills; Vercel checklist (all rules only) | WOW.md, 19 rules | Human judgement |
| N4 diagrams, data | storyink, archify, effective-html `html-diagram` | R1: dagre + own drawing | No change to R1 |
| N5 quality gate | html-artifacts list; Anthropic `webapp-testing`; `playwright-cli`; Playwright test agents | R1: Playwright, Alfa proposed; the manager reads the licence rule as covering shipped and copied code, so test-only axe is allowed ([#4](https://github.com/amitkarpe/gui-factory/issues/4)) | **No skill found that gates offline, 0 console errors, 0 serious accessibility issues and nothing sent out** |
| N6 GUI factory | none (closest: agentstoryline and agent-anatomy viewers; explanimate has no licence) | factory docs | **Whole chain** |

## Compared with what we have

- **R1:** no skill here is a reason to replace dagre, `player.js`, our icons or three.js.
- **R2:** none of the tools read was seen to write format 1.0. Each has its own data shape, so a converter is needed.
- **R3:** skills are advice; the six hard gates still need a checker (not built). WOW.md wins on conflict.
- **Local skills:** we have skills named `visual-explainer` and `web-html-page`; their descriptions say they make reports. They were not compared file by file with any public skill: do not assume they are the same, and do not install a public one over the same name.

## Close, but not picked

| Item (pin) | Good | Why not now |
|---|---|---|
| storyink `872c15b` | Most complete diagram story: one JSON to offline HTML, steps, captions, scrubber | Own format and player (R1, R2); embeds an OFL font; full motion unless set to follow the system; follows OS dark (R16) |
| VisualLearning `14799af` | Pause after each step, chapters, speed, reviewer step; no scripts | Both examples load Google Fonts; walkthrough follows OS dark and has no reduced-motion handling |
| effective-html `5ce160a` | Self-contained diagram rules | Follows OS theme; one skill offers public sharing; two skills not allowed |
| Anthropic `webapp-testing` `e4bb5d9` | Screenshots and console logs with Python Playwright | No offline or accessibility check; helper runs any given command in a shell; asks the agent not to read the script first |
| openclaw `session-viewer` `966eda5` | Agent logs to searchable HTML | No secret hiding found; transcript image links can load from the web |
| emilkowalski/skills `64eb3de` (MIT, Markdown only) | `review-animations` and `find-animation-opportunities` reject motion with no purpose (R7); with `animation-performance`: short UI motion, `transform` and `opacity` (R8) | Could be used unchanged for motion review; not trialled. Stricter than R8 (under 300 ms, with exceptions); some skills are mobile or other topics; WOW wins |
| Anthropic `session-report` `cb421c8` (Apache-2.0) | Local script turns agent logs into JSON inside one HTML page; `--dir` can point at sample logs | Token usage report, not a story; loads Google Fonts; by default reads real `~/.claude/projects`; output holds prompt text; writes to a fixed `/tmp` file |
| Anthropic `playground` `aecd4c8` (Apache-2.0) | Single HTML file, no outside dependencies, one state object, presets | Dark theme (R16); made for tuning controls, not telling stories |
| Vercel `web-interface-guidelines` `434b7f9` (MIT) | Keyboard, focus and motion checklist in one file (`command.md`) | Advice only; some web-app rules do not fit (for example CDN preconnect); do not run its `install.sh` |

## Scout claims: wrong, unproven or incomplete

C1 = ChatGPT, C2 = Grok Bot on X, C3 = Grok-4 web, C4 = Grok 4.7, C5 = ChatGPT follow-up. Rows 14-20 come from C2's 12:38 SGT update.

| # | By | Claim | Found |
|---|---|---|---|
| 1 | C3 | Last commit "Nov" for gmchande, yudong-94, VisualLearning, f-labs, agentstoryline | **Unchecked (disclosed):** real dates 8 May, 19 Jun, 23 Oct, 4 Oct, 25 Oct |
| 2 | C3 | VisualLearning: no external calls noted | **Unchecked** (it opened README and licence only): both examples load Google Fonts (C2's update now says so too) |
| 3 | C3 | zero-jank: SKILL.md only, no scripts | **Wrong:** has an audit script the skill says to run |
| 4 | C3 | zero-jank covers no-console-errors by audit | **Unproven:** a source scan that says it cannot prove runtime behaviour |
| 5 | C3 | storytelling-viz makes self-contained HTML | **Wrong** for the one example checked: Plotly from a CDN |
| 6 | C3 | agent-anatomy top pick, engine reusable, nothing not allowed | **Misleading:** depends on GSAP (not allowed, R1); has no SKILL.md |
| 7 | C4 | Microsoft `scrollytelling-data`: "offline after generation (Plotly CDN at view time)" | **Self-contradictory:** it discloses the CDN but calls it offline |
| 8 | C4 | Reuse the OpenAI scrollytelling skill as rules | **Not allowed yet:** `plugin.json` says MIT, but no licence file in that plugin folder |
| 9 | C2 | storyink: reuse as is, offline | **Incomplete:** OFL font (its update now names it), motion default, theme, own format |
| 10 | C2 | claude-replay on 127.0.0.1, redacts, pairs with storyink | **Incomplete:** true for the editor only; redaction has holes; no converter seen (its update now lists a log adapter as still to build) |
| 11 | C2 | effective-html: as far as read, instructions only, reuse yes | **Incomplete:** public share step; two skills copied from an unlicensed repo |
| 12 | C2 | web-quality-skills: reuse as is for N5 | **Incomplete:** needs outside tools (one with usage statistics on by default); no offline check |
| 13 | C1, C2 | visual-explainer allows CDN libraries | **Understated:** fonts request is in every kit page |
| 14 | C2 | xAI marketplace: all 36 entries third-party, pinned by git SHA | **Partly wrong:** 32 are pinned remote entries; 4 are copies kept inside the repo |
| 15 | C2 | `modern-web-guidance`: reuse yes; CLI network not checked | **Incomplete:** usage data on by default, including the agent's search queries (opt out `DISABLE_TELEMETRY=1`); skill says run it first with unpinned `npx ...@latest`; that script is in the npm package, not in the repo |
| 16 | C2 | Vercel `web-interface-guidelines`: Markdown only | **Wrong:** repo also has `install.sh`, which downloads from `main` into home agent folders; the checklist itself is Markdown |
| 17 | C2 | Playwright test agents: strong N5 gate; healer may use `test.fixme` | **Understated:** healer is also told to change assertions and expected values until tests pass; `init-agents` overwrites `.mcp.json` (Claude) or `opencode.json` (OpenCode, which factory repos can use for instructions). No offline check described |
| 18 | C2 | A Claude skill runs unchanged in Grok Build | **Unproven:** its docs say it scans `.claude` skill folders; nothing was run |
| 19 | C2 | `openai/plugins` has no licence file | **Incomplete:** true for the root and that plugin; other folders in the repo have their own |
| 20 | C2 | Test-only use of axe-core is an open decision | **Fair:** owner question Q1 is still open (WOW.md); until then the manager's reading allows test-only use ([#4](https://github.com/amitkarpe/gui-factory/issues/4)) |

Confirmed: OpenAI `skills` is deprecated; xAI marketplace has no root licence; explanimate has no licence; archify update check and opt-out; Chrome DevTools telemetry and opt-outs; DemoLab 67% and 75% are its own report; Copilot Edit Tutorial loads Google Fonts and an unpinned SDK (it is for Copilot, not Claude); Anthropic artifact scripts install unpinned packages and delete build output.
Confirmed from the update: the Anthropic skills it names are Apache-2.0 (docx, pdf, pptx, xlsx too); `session-report` and `algorithmic-art` request outside fonts or code; Stitch skills need an outside MCP server; npm downloads last month (claude-replay 8,709, storyink 133); no `aria-` attribute in claude-replay's player template at the pin; no `xai-org/grok-cli` repo found.

## Not allowed (licence rule: MIT, Apache-2.0, BSD, ISC)

| Item | Licence found |
|---|---|
| `notpritam/explanimate` | none |
| `backnotprop/bro` | no root licence (only `skills/sharpen` is MIT) |
| effective-html `big-pics-little-words`, `one-pager` | copied from `bro` (repo itself is MIT) |
| `ingpoc/SKILLS` | no root licence; per-folder files, wanted folder not checked |
| `openai/plugins` | no root licence; no licence file seen for data-visualization (its `plugin.json` says MIT), game-studio or web-apps plugins |
| `openai/skills`, `xai-org/plugin-marketplace` | no root licence; only some folders licensed (OpenAI Playwright skills: Apache-2.0) |
| `Vincentwei1021/anything2explainer` | custom, non-commercial |
| GSAP (agent-anatomy and several scroll skills) | own licence (R1) |
| Embedded fonts in storyink, archify, agentvcr output | SIL OFL-1.1, not on the list: owner must decide before such output ships |
| `anthropics/claude-code` | all rights reserved |
| `xai-org/xai-cookbook` | "Beta Testing License" |
| `vercel-labs/agent-skills` | no licence file seen (README says MIT) |
| `remotion-dev/skills`; Remotion runtime | no licence file seen; runtime has its own "Remotion License" |
| `openai/plugins` `product-design`, `creative-production` | `plugin.json` says Proprietary |
| `dequelabs/axe-core` | MPL-2.0: do not ship or copy; test-only use is allowed until Q1 is answered (claim 20) |
| FFmpeg, listed in `anthropics/skills` notices | GPL-3.0; check before copying any media skill |

## All 57 named repos that exist (none marked fork or archived)

Licence = file opened. Stars on 27 Nov. Date = last commit on default branch (2026 unless shown).

| Repo | Licence | Stars | Date | Verdict |
|---|---|---|---|---|
| nicobailon/visual-explainer | MIT | 11,296 | 25 Nov | Pick 3 |
| joshuadavidthomas/agent-skills | MIT | 66 | 20 Jul | Pick 1 |
| es617/claude-replay | MIT | 861 | 31 Oct | Pick 2 |
| tojacob03/agentvcr | MIT | 3 | 17 Oct | Alternative to pick 2 |
| grenaad/storyink | MIT | 7 | 5 Oct | Close, see above |
| andrewalumkal/VisualLearning.Skill | MIT | 51 | 23 Oct | Close, see above |
| plannotator/effective-html | MIT | 4,330 | 31 Oct | Close, see above |
| anthropics/skills | Apache-2.0 (18 of 19 skill folders; `doc-coauthoring` has none) | 201,117 | 16 Nov | `frontend-design` already used by R3; testing close; artifact builder installs packages |
| openclaw/agent-skills | MIT | 1,128 | 24 Nov | Close, see above |
| tt-a1i/archify (stars unusual for age) | Apache-2.0 + NOTICE | 100,659 | 26 Nov | Rejected: update check, sponsor ads, OFL font |
| currents-dev/playwright-best-practices-skill | MIT | 443 | 8 Nov | Rejected: guidance only, no checker script |
| first-fluke/oh-my-agent | MIT | 1,479 | 26 Nov | Rejected: needs its own `oma` tool and framework |
| addyosmani/web-quality-skills | MIT | 3,137 | 24 Aug | Rejected: outside tools, no offline gate |
| rufuspollock/scrollable-explainer | MIT | 0 | 25 Oct | Rejected: scroll format, not read in depth |
| notzenco/agent-replay | MIT | 0 | 12 Nov | Not picked: code not read |
| notpritam/explanimate | none | 0 | 10 Jun | Not allowed |
| backnotprop/bro | no root | 212 | 23 Nov | Not allowed |
| vimoxshah/claude-session-replay | MIT | 1 | 20 Jul | Not picked: code not read |
| ingpoc/SKILLS | no root | 9 | 10 Aug | Not allowed yet |
| heygen-com/hyperframes (stars unusual for age) | Apache-2.0 | 90,970 | 27 Nov | Rejected: video focus, not read |
| Vincentwei1021/anything2explainer | custom | 3,675 | 25 Nov | Not allowed |
| alchaincyf/huashu-motion | MIT | 3,243 | 23 Nov | Rejected: video focus, extra asset notices, not read |
| wenhaoyu-bryan/agent-anatomy | MIT | 1 | 24 Jul | Rejected: GSAP; ideas only (trace format) |
| harshavarma02/zero-jank-scroll-agent-skill | MIT | 1 | 2 Jul | Rejected: scroll speed only, one day of history |
| MengTo/Skills | MIT + asset licences | 8,421 | 26 Nov | Rejected: cinematic landing pages, video and GSAP paths |
| yudong-94/storytelling-viz-skill | MIT | 28 | 19 Jun | Rejected: Plotly CDN |
| gmchande/explorable-skills | MIT | 6 | 8 May | Rejected: CDN imports |
| humanwill-ai/agentstoryline | Apache-2.0 | 2 | 25 Oct | Rejected: viewer app, not a skill; internals not read |
| f-labs-io/agent-html-skills | MIT | 72 | 4 Oct | Rejected: CDN allowed in places, publish button in places |
| openai/plugins | no root | 8,403 | 18 Nov | Not allowed yet |
| openai/skills | per folder | 29,165 | 24 Jun | Rejected: deprecated; interactive skill asks full access |
| microsoft/cat-agent-skills | MIT | 118 | 24 Nov | Rejected: CDN, table data only |
| google-gemini/demolab | Apache-2.0 | 553 | 10 Nov | Rejected: allows outside fonts |
| ChromeDevTools/chrome-devtools-mcp | Apache-2.0 | 59,526 | 26 Nov | Rejected: telemetry on by default |
| microsoft/skills | MIT | 3,254 | 20 Nov | Rejected: review guidance, not read |
| github/awesome-copilot | MIT | 41,608 | 24 Nov | Rejected: Copilot extension, outside fonts; ideas only |
| microsoft/playwright | Apache-2.0 | 101,156 | 26 Nov | Tool already chosen in R1; test agents: claim 17 |
| microsoft/playwright-cli | Apache-2.0 | 15,493 | 24 Nov | Not picked: global `@latest` install, alpha dependency |
| xai-org/plugin-marketplace (more forks than stars) | no root | 355 | 25 Nov | Not allowed yet |
| emilkowalski/skills | MIT | 60,176 | 15 Nov | Known pack; 5 motion skills searched for R7/R8 rules, see "Close" |
| pbakaus/impeccable | Apache-2.0 + NOTICE | 117,616 | 26 Nov | Known pack; not read |
| Leonxlnx/taste-skill | MIT | 122,031 | 26 Nov | Known pack; not read |
| nextlevelbuilder/ui-ux-pro-max-skill | MIT (one folder Apache-2.0) | 154,704 | 27 Nov | Known pack; not read |
| anthropics/claude-plugins-official | Apache-2.0 | 48,376 | 25 Nov | `session-report`, `playground`: close |
| anthropics/claude-code | all rights reserved | 157,250 | 27 Nov | Not allowed |
| anthropics/claude-cookbooks | MIT | 55,304 | 20 Nov | Not picked: reference, not read |
| xai-org/grok-build (stars unusual for age) | Apache-2.0 | 27,867 | 29 Sep | Rejected: agent program, not a skill |
| xai-org/xai-cookbook | Beta Testing License | 661 | 26 Oct | Not allowed |
| microsoft/playwright-mcp | Apache-2.0 | 40,186 | 18 Nov | Not picked: browser tool, not read |
| dequelabs/axe-core | MPL-2.0 | 7,893 | 23 Nov | Test-only use allowed until Q1 is answered (claim 20) |
| GoogleChrome/lighthouse | Apache-2.0 | 31,215 | 25 Nov | Not picked: audit tool, not read |
| GoogleChrome/modern-web-guidance (stars unusual for age) | Apache-2.0 | 26,753 | 23 Nov | Rejected: usage data on by default, unpinned `npx` |
| google-labs-code/stitch-skills | Apache-2.0 | 13,344 | 24 Nov | Rejected: needs an outside MCP server |
| vercel-labs/web-interface-guidelines | MIT | 1,264 | 5 Oct | Close, see above |
| vercel-labs/agent-skills | no file | 35,000 | 20 Nov | Not allowed yet |
| remotion-dev/skills | no file | 8,087 | 24 Nov | Not allowed |
| cloudflare/skills | Apache-2.0 | 3,469 | 24 Nov | Rejected: off topic (C2's view; not read) |

High star counts are a signal to look closer, not proof of fraud or of quality.

## Not checked

- Behaviour of any tool: nothing was run. Offline, accessibility, console and security results are from reading source, or are the repo's own claims.
- Package files against source; licences of packages they depend on.
- Most scripts and hooks of rejected repos (for example `oh-my-agent`, `f-labs`, `agentstoryline`, `hyperframes`, `impeccable`); full text of the zero-jank script.
- Some reference files of the picks were only searched, not read in full.
- Repos only mentioned in passing: `vibe-replay` (no owner given), Superpowers, browser-use, and projects that other repos copy from or link to.
- Direct search on X, and any new search beyond the scouts' leads.
- From the update: Apps SDK examples and Gemini or Google Cloud skill repos (no links given); telemetry of `playwright-mcp`, `playwright-cli` and Lighthouse; Grok Build bundled skills and third-party notices; Apache NOTICE files; which Anthropic skill ships FFmpeg.
- `modern-web-guidance`: three published scripts were searched as text (from jsDelivr); its 5 MB scan script was not.
