# R1: reusable parts

Research for [Issue #1](https://github.com/amitkarpe/gui-factory/issues/1). Checked on 27 Nov 2026 (SGT).
Looked at: the six lens builds (`workshop/`, a read-only copy), [R2 story format](R2-story-format.md) (version of 12:26 SGT), GitHub, the npm registry.
Status: **proposal**.

## TL;DR

**Add only one new library for the pages: `dagre` (auto layout).** Otherwise keep what we have, copy single Lucide icons, and use test tools that are never shipped. **One part needs a rewrite: the Storybook panel scene.**

| # | Need | Pick | Why (one line) | Size, gzip |
|---|---|---|---|---|
| 1 | Node-and-edge diagrams | **dagre** + our own SVG and Canvas drawing | Places nodes from story data, so a new story needs no fixed positions | 17 kB |
| 2 | Timeline and scrubber | **Keep** our `player.js` + `player-ui.js` | One clock, native slider, draws any time `t` | 2.2 kB |
| 3 | Animation and game feel | **Keep** our CSS, Web Animations and Quest confetti; move them to `shared/` | Already written, obeys the Calm switch, no new notice to carry | 0.7 kB |
| 4 | 3D and cinematic | **Keep three.js** and its own add-ons | Film already uses it; the others add size or need a rewrite | 142 kB |
| 5 | Comic or story panels | **Hand-build:** keep the panel frame, rewrite the scene | Today's scene plays demo-1 only; no mature licence-safe comic engine found | today 12 kB (3 files) |
| 6 | Wizard and forms | **Keep** `lab-wizard` | Works with no framework; no library measured here improves the story fit | 7.5 kB |
| 7 | Icons and illustration | **Keep** our icons; take new ones from **Lucide** | No new runtime; copy one SVG at a time | 0.3 kB per icon |
| 8 | Accessibility checks | **Siteimprove Alfa** (see Q1) | MIT; found real faults the IBM engine missed, but cannot judge much text contrast | test only |
| 9 | Screenshot and video | **Keep Playwright** + our `shoot.mjs`, `check.mjs` (owner question Q2) | Already works for the gate | test only |

### Two questions for the owner

| Q | Question | Recommended answer |
|---|---|---|
| **Q1** | The lens builds' accessibility gate (`check.mjs`) uses axe-core, which is not in the allowed licence list. **May the accessibility gate use Siteimprove Alfa (MIT) instead of axe-core (MPL-2.0), changing '0 serious issues' to '0 failed and no unchecked cannot-tell results, WCAG 2.2 A and AA'? Recommended: yes. If no: may we use axe-core as a build-time test tool that is never shipped?** | **Yes.** Gate: 0 failed results; every cannot-tell is checked by a contrast script or screenshot and logged; any unchecked one means NOT CHECKED (WCAG 2.2 A and AA). We found no "serious" rating in Alfa. Cost: 5 of 6 lenses are not clean on the first screen today (failed / cannot tell: X-ray 4/6, Arena 18/5, Film 0/43, Storybook 11/5, Wizard 2/12; Quest 0/0). The Alfa gate also waits for Q2 (Playwright parts and Chrome) |
| **Q2** | Some **build and test tools** carry other licences inside them: `lightningcss` MPL-2.0 (comes with Vite 8); Playwright bundles `minimatch` (Blue Oak 1.0.0) and `caniuse-lite` (CC BY 4.0); its video recorder uses `ffmpeg` (LGPL-2.1); it drives installed Chrome (proprietary) | **Say the licence rule covers what ships in a page**, and list these tools as named exceptions. Nothing above is shipped in a page |

**Update 27 Nov 12:14 SGT:** the gui-factory manager recorded its reading on [#4](https://github.com/amitkarpe/gui-factory/issues/4): the licence rule covers what ships in a page or is copied into a lens, so free test tools that never ship (axe-core and the Q2 tools included) may be used. This replaces the earlier hold. It is the manager's reading, not the owner's words; the owner may still choose the stricter reading.

## Which lens can use which pick

| Pick | X-ray (React) | Arena (Svelte, Canvas) | Film (Three.js) | Storybook, Wizard (Web Components) | Quest (vanilla SVG) |
|---|:-:|:-:|:-:|:-:|:-:|
| dagre | yes | yes | yes (2D positions) | yes | yes |
| player.js + player-ui.js | port | port | port | port | player.js in use |
| CSS, Web Animations, our confetti | yes | yes | overlay only | yes | in use |
| three.js | no need | no need | in use | no need | no need |
| Panel frame (after the scene rewrite) | as custom element | as custom element | as custom element | in use; demo-1 only today | as custom element |
| lab-wizard | as custom element | as custom element | as custom element | Wizard: in use | as custom element |
| Icons (plain SVG) | yes | yes | overlay | yes | yes |
| Alfa, Playwright | yes | yes | yes | yes | yes |

"port" = the lens has its own scrubber today. Only the accessibility engines were **run** on all lenses. Other cells are judged from the code and library files.
Lenses without a build step can load `dagre.min.js` as a plain script (checked in Node: it defines a global). Opening it from `file://`: not checked.

## How to read the tables

| Column | Meaning |
|---|---|
| Size | Minified + gzip, esbuild 0.28.2, gzip level 9, typical named imports, React, Svelte and three.js left out where they are the host; 1 kB = 1000 B. Other methods are labelled |
| Maintained | **yes** = a commit in the last 12 months (since 27 Nov 2025), by the GitHub API. Dates are the last commit or release |
| Fits story | **yes** = can take its input from story format 1.0 and show any time `t`, or does not depend on time. Judged on paper unless it says "tested" |

## 1. Node-and-edge diagrams (X-ray, Arena)

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **[dagre](https://github.com/dagrejs/dagre)** `@dagrejs/dagre` 3.1.4 | MIT (one dependency, `graphlib`, MIT) | 16.9 kB | yes, 24 Nov 2026 | **yes, tested** | Layout only; we keep our drawing |
| [React Flow / Svelte Flow](https://github.com/xyflow/xyflow) | MIT | 86 kB React, 60 kB Svelte (+3 kB CSS) | yes, 23 Nov 2026 | yes | React and Svelte only; still needs a layout library; shows a link to its site by default; paid "Pro" terms not checked |
| [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) 3.35.0 | MIT | 143 kB | yes, 10 Nov 2026 | yes | Any stack; draws on canvas, so page checkers cannot read the labels |

**Pick: dagre.** It fixes the main reuse gap (fixed positions per node id) for the smallest cost.

Tested with demo-1 and the R2 Ops example (node boxes 180 x 90, spacing 40 and 50):

| Layout | demo-1 size | Ops size | Node overlaps | Nodes outside their group | Same result twice |
|---|---|---|---|---|---|
| left to right | 1405 x 510 | 675 x 420 | 0 | 0 | yes (demo-1) |
| top to bottom | 805 x 775 | 688 x 405 | 0 | 0 | yes (demo-1) |

Give dagre only areas, networks and "outside" as groups, and nodes as leaves. Draw parts inside their node. How the lines and labels look: not checked.

**Bad input makes dagre fail quietly or crash** (tested):

| Input | Result |
|---|---|
| A group with no node in it, also one inside another group | No error; the group gets no width or height |
| A link to an id that was never added (for example a part) | No error; an extra node appears with no position |
| A link that ends on a group with nodes | Crash: `Cannot set properties of undefined` |

**R2's story gate still accepts any place as a link end** (it only asks that the place exists). So a valid story can end a link on a part, an area or an empty group and cause these. **Three rules before layout:**

| # | Case | Rule |
|---|---|---|
| 1 | A link ends on a part | Move that end to the part's node. Drop a link that then starts and ends on one node |
| 2 | A group holds no node at any depth | Leave it out of the layout, or give it a fixed box |
| 3 | After rule 1, an end is still not a node (a group, an unknown id) | Reject the story with a clear message, or remap the end to a named node (best done in the story gate; it does not do this today) |

Tested on one mixed bad input: with the rules (empty group left out, group end rejected) every position is a number. A node placed inside another node also passes the gate; not tested.

Also looked at: [G6](https://github.com/antvis/G6) (MIT, 421 kB, too big); [d3-force](https://github.com/d3/d3-force) (ISC, 5 kB, force layout, groups not built in); `elkjs` is flagged below.

## 2. Timeline and scrubber

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **Our `shared/player.js` + `player-ui.js`** | ours | 5.7 kB min, 2.2 kB gzip (no CSS) | ours | yes (reads schema 1 today) | Native range slider, beat marks, `state(t)` |
| [vis-timeline](https://github.com/visjs/vis-timeline) 8.5.6 | Apache-2.0 or MIT | 162 kB + 3.6 kB CSS | yes, 25 Nov 2026 | yes (seconds must be mapped to dates) | Has 9 peer dependencies; their licences not checked |
| [Theatre.js](https://github.com/theatre-js/theatre) core 0.7.2 | core Apache-2.0; **studio AGPL-3.0** | 35 kB | **no**, 11 Apr 2024 | no (own keyframe file and clock) | |

**Pick: keep ours** and make it the one clock for every lens. Today only Quest uses `player.js` (its own identical copy), and no lens was found using `player-ui.js`.
Work needed: read R2's `beats.place` where it reads `module` (R2 keeps the `type` words), and check the default speed (4x) against the R3 pace rule.
Also looked at: [media-chrome](https://github.com/muxinc/media-chrome) (MIT, 43 kB). It is made for audio and video players; fit with our clock not checked.

## 3. Animation and game feel (spring, confetti, squash and stretch)

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **Our CSS + Web Animations + Quest `confetti()`** | ours | 1.3 kB min, 0.7 kB gzip (confetti and squash) | ours | yes, if fired on a live beat | Spring is one easing curve, squash one function, confetti 15 lines |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) 1.9.4 | ISC, no dependencies | 4.3 kB bundled; browser file 6.9 kB gzip | **no**, 25 Oct 2025 (13 months) | yes, if fired on a beat | Its worker mode uses a `blob:` address; R2's content security policy would block that (from the policy text, not tested) |
| [Motion](https://github.com/motiondivision/motion) | MIT; "Motion+" extras are paid | 26 kB (animate, spring); 50 kB React | yes, 26 Nov 2026 | yes | Real spring physics |

**Pick: keep our code.** It is the smallest answer. Move Quest's `confetti` and `squash` to `shared/` and use them in the Wizard too (it has a second confetti copy).
Rules: fire confetti only on a live beat, never on scrub (it is random). Quest's `calm()` already covers the Calm switch and reduced motion.
Also looked at: [anime.js](https://github.com/juliangarnier/anime) 4.5.0 (MIT, 16 kB) and [party-js](https://github.com/yiliansource/party-js) (MIT, 10.5 kB). No convincing squash-and-stretch library was found in our searches.

## 4. 3D and cinematic effects

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **[three.js](https://github.com/mrdoob/three.js)** 0.187.0 + its add-ons | MIT, no dependencies | 142 kB (scene, bloom, orbit) | yes, 26 Nov 2026 | yes (Film uses fixed per-actor keys today) | Film uses bloom, shader and output passes, and orbit controls |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) 9.8.2 | MIT (licence file in the repo, not in the package) | +59 kB on top of React and three | yes, 14 Oct 2026 | yes | React only |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | Apache-2.0 with a NOTICE file; ships other bundled parts | 403 kB (small scene) | yes, 26 Nov 2026 | yes | A rewrite of Film |

**Pick: keep three.js.** The `examples/jsm/libs` folder holds third-party code under other terms; Film does not use it. Keep it that way.
Avoid for offline pages: [drei](https://github.com/pmndrs/drei) (some helpers load files from public CDNs) and [troika text](https://github.com/protectwise/troika) (its default font data comes from a CDN). `postprocessing` is flagged below.

## 5. Comic or story panels

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **Our Storybook components** | ours | 37 kB min, 12 kB gzip (3 files) | ours | **no** | Panel scene is hand-drawn for demo-1 |
| [Scrollama](https://github.com/russellsamora/scrollama) 3.2.0 | MIT | 2.4 kB | **no**, 13 Nov 2025 | no (scroll drives it, not our clock) | |
| [toonstrip](https://github.com/dkdev24/toonstrip) | MIT | not checked; not on npm | yes, 11 Nov 2026 | not checked | Panels and balloons from data on canvas; 0 stars, started Aug 2026 |

**`story-panel.js` cannot play another story.** Tested: demo-1 draws 18 of 18 panels; the R2 Ops example draws 0 of 6 (`Cannot read properties of undefined (reading 'color')`).

| Part of today's components | Reuse |
|---|---|
| Panel frame: card, number, time, stage, actor name, title, text, "Look inside" button | Yes, after cutting its calls to the scene, speech and glossary code |
| Scene: fixed actor ids and positions, `a.target.color`, house and fence, demo-1 type words, "1 CRITICAL FINDING" | **No. Rewrite** to draw from `actors` and `places` |
| Glossary and speech lines typed in the file | No. Read `glossary` and `beats.say` |
| `xray-drawer.js` (expects `topology`, pentest texts) | No, needs the same rewrite |
| `player-bar.js` | **Yes, after replacing string-built HTML** (R2 section 7). Reads general fields only (from the code; not run with another story) |

**Pick: hand-build** (the smallest answer): keep the frame, rewrite the scene, and put story text in with `textContent`, as R2 section 7 requires.
Also looked at: [Rough.js](https://github.com/rough-stuff/rough) 4.6.6 (MIT, 9.1 kB, a hand-drawn look only; **not maintained**, 20 Nov 2023).

## 6. Wizard and forms

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **Our `lab-wizard`** | ours | 23 kB min, 7.5 kB gzip | ours | **no** (plays its own `flows/*.js`) | One Web Component |
| [Stepperize](https://github.com/damianricobelli/stepperize) 9.1.0 | MIT | 5.5 kB (React package) | yes, 23 Nov 2026 | no (needs its own step list) | Logic only, no look; use without React not checked |
| [Web Awesome](https://github.com/shoelace-style/webawesome) 3.15.0 | **mixed**: code MIT, bundled Font Awesome Free icons CC BY 4.0; paid Pro | 48.5 kB (5 controls) | yes, 24 Nov 2026 | no (controls only) | **Default icons load from `ka-f.fontawesome.com`**: breaks the offline gate unless replaced |

**Pick: keep `lab-wizard`.** Story format 1.0 has no wizard flow, so no library here changes the fit.
Also looked at: [XState](https://github.com/statelyai/xstate) (MIT, 16 kB, state logic only); [SurveyJS](https://github.com/surveyjs/survey-library) (MIT library, 456 kB, has licence-key code for paid features; its [creator tool](https://github.com/surveyjs/survey-creator) is commercial); `shoelace` is archived.

## 7. Icons and illustration

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **Our `shared/icons.js`** (60 icons) | ours | 5.1 kB min, 2.3 kB gzip | ours | yes | No match with the three libraries below, except one two-line shape (exact path text compared) |
| **[Lucide](https://github.com/lucide-icons/lucide)** `lucide-static` 1.81.0 | ISC; icons taken from Feather are MIT | one SVG 321 B gzip | yes, 26 Nov 2026 | yes | demo-1 ids need a small map: `gear` to `settings`, `chip` to `cpu`, `drop` to `droplet` |
| [Tabler](https://github.com/tabler/tabler-icons) | MIT | one SVG 261 B gzip | yes, 25 Nov 2026 | yes | |

**Pick: keep ours; add new icons from Lucide only** (copy the SVG, keep the notice). Illustration: keep hand-drawn SVG.
Also looked at: [Phosphor](https://github.com/phosphor-icons/core) (MIT, one SVG 309 B gzip, 6 Jan 2026). For optional pictures: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT, 24 Aug 2026; size not checked; story format 1.0 has no picture field).

## 8. Accessibility checks (test tool, never shipped)

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **[Siteimprove Alfa](https://github.com/Siteimprove/alfa)**: `alfa-rules` and `alfa-act` 0.120.0, [`alfa-playwright`](https://github.com/Siteimprove/alfa-integrations) 0.84.4 | MIT. Install: 73 packages say MIT, 2 Apache-2.0 (Playwright). The 71 Siteimprove packages declare MIT but ship no licence file; both repositories have one | 48 MB installed, 28 MB without Playwright | yes, repo 29 Oct 2026; adapter release 17 Nov 2026 | yes (checks the built page) | Runs from Node through Playwright |
| [IBM equal-access](https://github.com/IBMa/equal-access): `accessibility-checker-engine` 4.0.35 only | Apache-2.0, no dependencies | one file, 685 kB, 152 kB gzip | yes, 13 Nov 2026 | yes | Inject `ace.js` from the local file |
| [axe-core](https://github.com/dequelabs/axe-core) 4.14.1 (today's gate) | **MPL-2.0: not allowed** (Q1) | one file, 654 kB, 182 kB gzip | yes, 23 Nov 2026 | yes | Playwright wrapper is MPL-2.0 too |

**Pick: Alfa.** Use only `alfa-playwright`, `alfa-act` and `alfa-rules`. Do not add `alfa-test-utils`: it can upload results to Siteimprove's platform. The installed packages have no install scripts. No network call was found in the Siteimprove code, and the Node process made none during the run.

**Gate (if Q1 is yes):** 0 failed results; every cannot-tell is checked by a contrast script or screenshot and logged; any unchecked one means NOT CHECKED (WCAG 2.2 A and AA). The Alfa gate also waits for Q2 (Playwright parts and Chrome).

**Weak spot:** Alfa could not judge 43 of 47 text contrast results on Film, including the 25% labels. It reports them as cannot tell, not failed, so a failed count alone is not a pass. Keep the screenshot review (R3).

Second choice among licence-safe engines: the IBM engine file. Do not use IBM's `accessibility-checker` wrapper: its install step runs IBM telemetry, and by default it fetches rules from a public CDN.
Also looked at: [HTML_CodeSniffer](https://github.com/squizlabs/HTML_CodeSniffer) 2.5.1 (BSD-3-Clause, 91 kB, not maintained, 14 Aug 2022; not run); [QualWeb](https://github.com/qualweb/qualweb) (ISC, but its core pulls an MPL-2.0 ad blocker; not run).

**Same-level test:** WCAG 2.2 levels A and AA, first screen, Chrome 158, 1440 x 900, other hosts blocked. Counts are failed elements. axe: tags `wcag2a` to `wcag22aa`. IBM: rule set `WCAG_2_2`, "violation / fail" only. Alfa: the 49 of 89 rules tied to an A or AA criterion, "failed" only.

| Page | axe | IBM | Alfa |
|---|:-:|:-:|:-:|
| Test page with 8 planted faults | 8 | 8 | 8 |
| X-ray | 3 | 1 | 4 |
| Arena | 19 | 16 | 18 |
| Film | 0 | 6 | 0 |
| Storybook | 8 | 3 | 11 |
| Quest | 1 | 1 | 0 |
| Wizard | 0 | 3 | 2 |

All pages: 0 outside requests, 0 page errors. Two runs matched, except which element axe flagged on Quest. IBM also listed 17 to 115 "needs review" items per lens.

| Alfa result | X-ray | Arena | Film | Storybook | Quest | Wizard | Test page |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| failed | 4 | 18 | 0 | 11 | 0 | 2 | 8 |
| **cannot tell** | 6 | 5 | 43 | 5 | 0 | 12 | 0 |

All cannot-tell results are text contrast (`sia-r69`) except one on Wizard (`sia-r65`, visible focus). Two runs gave the same Alfa results. An earlier draft reported no cannot-tell results: our script read the result list twice, and the second read is empty. **A gate script must read that list once**, or a page looks clean.

Where they differ (spot check of computed styles and sizes, not a full audit):

| Difference | Found by | Our check |
|---|---|---|
| Film: 6 labels dimmed to 25% | IBM fails them; Alfa says cannot tell | Real (IBM reports ratio 1.54; 4.5 needed) |
| Low contrast: X-ray 1 text, Wizard 2 | Alfa | Real: 4.02; 2.43 at the light end of a gradient; 2.98 |
| Small targets: Storybook 8 timeline marks | axe, Alfa | Likely real: marks are 14.4 px; 7 of 18 are closer than 24 px to a neighbour |
| Small targets: X-ray 3 stacked buttons | axe, Alfa | Judgement: the depth slider may count as an equal control |
| Visible text missing from the button name (Storybook) | IBM 2, Alfa 3 | 2 real; the "A+" button is debatable |
| Wizard `dir="1"` | IBM | Real: invalid value for a standard attribute |
| 4 unnamed side panels, 1 unnamed icon | IBM | Judgement |
| Quest "+30" popup contrast | axe | Likely false alarm: 9.99 in solid colours; the popup moves and fades |

**Today's gate skips target size.** axe's `target-size` rule is off by default, so all six lenses showed 0 serious findings. With the WCAG 2.2 tags, X-ray, Arena and Storybook fail it (and Quest had the popup hit).
No engine replaces looking at screenshots.

## 9. Screenshot and video capture

| Candidate | Licence | Size | Maintained | Fits story | Note |
|---|---|---|---|---|---|
| **[Playwright](https://github.com/microsoft/playwright)** 1.65.1 | Apache-2.0 with NOTICE; see Q2 for bundled parts | npm unpacked 5.1 MB + `playwright-core` 14.0 MB; tool only | yes, 26 Nov 2026 | yes (drives the page; seek by time) | Screenshots and video; gate and `shoot.mjs` already use it |
| [Puppeteer](https://github.com/puppeteer/puppeteer) 25.19.0 | Apache-2.0 (its dependencies not checked) | npm unpacked `puppeteer-core` 6.5 MB; tool only | yes, 26 Nov 2026 | yes | Screenshots and video; video needs `ffmpeg` installed; a second browser driver |
| [snapDOM](https://github.com/zumerlab/snapdom) 3.8.3 | MIT | 118 kB, in page | yes, 24 Nov 2026 | yes | Pictures only; for a "save picture" button in a page |

**Pick: keep Playwright and our two scripts.** No lens needs capture inside the page today.
Also looked at: [html-to-image](https://github.com/bubkoo/html-to-image) (MIT, 5.2 kB, 18 Nov 2026, pictures only); [timecut](https://github.com/tungs/timecut) (BSD-3-Clause, frame-by-frame video; not maintained, last commit 21 Sep 2022).

## Popular but not allowed (or mixed)

| Part | Licence | Rule here |
|---|---|---|
| [elkjs](https://github.com/kieler/elkjs) | EPL-2.0 (npm also names GPL) | Do not use; use dagre |
| [JointJS](https://github.com/clientIO/joint) | MPL-2.0 | Do not use |
| [GSAP](https://github.com/greensock/GSAP) | own "no charge" licence; no licence file found in the repo | Do not use |
| [Theatre.js studio](https://github.com/theatre-js/theatre) | AGPL-3.0 | Do not use |
| [postprocessing](https://github.com/pmndrs/postprocessing) | Zlib (permissive, but not in the list) | Use three.js add-ons |
| [Remotion](https://github.com/remotion-dev/remotion) | own licence | Do not use |
| [RemixIcon](https://github.com/Remix-Design/RemixIcon) | own licence | Do not use |
| [Twemoji](https://github.com/jdecked/twemoji) graphics | CC BY 4.0 (code MIT) | Do not use the pictures |
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | mixed: fonts OFL-1.1, most pictures Apache-2.0 | Avoid unless each file is checked |
| [DiceBear](https://github.com/dicebear/dicebear) | code MIT; each avatar style has its own | Check per style |
| [Simple Icons](https://github.com/simple-icons/simple-icons) | CC0-1.0 | Not in the list |
| Web Awesome, SurveyJS | mixed, see section 6 | Not picked |
| [axe-core](https://github.com/dequelabs/axe-core), `@axe-core/playwright` | MPL-2.0 | Q1 |
| [Pa11y](https://github.com/pa11y/pa11y) | LGPL-3.0 | Do not use |
| [Lighthouse](https://github.com/GoogleChrome/lighthouse) | Apache-2.0, but depends on axe-core and an error-reporting library | Not picked |
| [QualWeb](https://github.com/qualweb/qualweb) core | ISC; pulls `@cliqz/adblocker-puppeteer` (MPL-2.0) | Not picked |
| `lightningcss`, `ffmpeg`, `minimatch`, `caniuse-lite`, Chrome | MPL-2.0, LGPL-2.1, Blue Oak, CC BY 4.0, proprietary | Tools only: Q2 |
| unDraw, GoJS | custom and commercial (from the Grok lead; **not checked**) | Do not use until checked |

## Found in today's lenses (fix whatever is picked)

| Finding | Action |
|---|---|
| The built JavaScript of X-ray, Arena and Film holds **no copyright or licence notice**. MIT asks for the notice in copies | Ship a `THIRD-PARTY-NOTICES` file with every built page |
| `dagre.min.js` keeps its notice only in `dagre.min.js.LEGAL.txt`; copying the script alone drops it. Lucide SVG copies need a notice too | **Name `dagre` and Lucide in that file** |
| Shared parts are little shared: separate scrubbers, two confetti copies (Quest, Wizard), copied `player.js` and `icons.js` | One `shared/` folder |
| The accessibility gate skips WCAG 2.2 target size (section 8) | Fix with the new gate; then fix the lenses |
| Lenses hold demo-1 ids, positions and times (see R2 section 3) | A library does not fix this; lens code changes are needed. dagre covers positions only |

## Method, proof and limits

| Check | Result |
|---|---|
| Licences | **A licence file was read for 46 candidate packages or repos** (npm package file, else the repo's file by the GitHub API). Not a full audit of every sub-dependency |
| Dependencies of picks | dagre: `graphlib` (MIT). three.js, lucide-static: none. Playwright: `playwright-core` (Apache-2.0). Alfa: all 75 installed packages' declared licences read (section 8) |
| Bundled code in picks | `playwright-core` utilities list 80 inlined packages: MIT, BSD, ISC, plus `minimatch` (Blue Oak) and one with a declared MIT but no licence text |
| Shipped picks | No `fetch`, `XMLHttpRequest`, `sendBeacon` or `eval` text in `dagre.min.js`; none of the first three in the three.js test bundle |
| Build tools | `lightningcss` (MPL-2.0) is installed by all three Vite lenses. Other dependencies in those installs: MIT, ISC, Apache-2.0, BSD |

**Not checked:** any pick wired into a lens; visual look of dagre layouts; frame rate with new parts; offline behaviour of libraries we did not pick beyond what is noted; accessibility past the first screen; Alfa as the real gate, or under R2's content security policy; specification data bundled in Alfa and its terms; Playwright telemetry and Chrome's own network traffic; React Flow Pro, Motion+, GoJS and unDraw terms; other code bundled inside `ace.js` (its notice file names only IBM).
axe-core was run in a scratch folder only, to compare. Nothing was added to a repository.

## Sources

- Each linked repository: licence file, last commit and release by the GitHub API, 27 Nov 2026.
- Published npm packages (version, licence file, dependencies, unpacked size), installed with `--ignore-scripts` in a scratch folder; sizes, layout tests, the panel test and the engine comparison ran there. No scratch files are in this repository.
- `workshop/` lens code, `package.json` files, `data/demo-1.story.js`, `tools/check.mjs`.
- [R2 story format](R2-story-format.md) and [R3 wow rules](R3-wow.md).
- A Grok web and X search was used for leads only; claims taken from it and not re-checked are marked "not checked".
