# R3: what makes a GUI wow

Issue: amitkarpe/gui-factory#3. Written 27 Nov 2026, revised the same day after review. Desktop only (1440x900).

## TL;DR

- **Wow = one clear scene + one plain "Now" sentence + one big proof moment + you can touch it.** More effects do not add wow. This is my opinion: no source I opened measures "wow".
- **Order matters:** useful and readable first, delight second ([NN/g on delight](https://www.nngroup.com/articles/theory-user-delight/)). A pretty screen can hide problems in tests ([NN/g](https://www.nngroup.com/articles/aesthetic-usability-effect/)).
- **Biggest gaps in the six lenses:** overlapping labels, text too fast to read, faint labels, dark by default in several, and numbers that disagree between lenses.
- **Keep:** Storybook's one panel and big sentence, Arena's proof flag and slow motion, X-ray's "stops here", Film's end card, Wizard's one-button screen.
- **Apply it with a gate, not with taste:** 19 rules, 6 hard gates, 1 checker script (**proposed, not built**), 1 independent critic. Paste-ready text: `WOW.md`.
- **Open owner question:** "May the accessibility gate use Siteimprove Alfa (MIT) instead of axe-core (MPL-2.0), changing '0 serious issues' to '0 failed and no unchecked cannot-tell results, WCAG 2.2 A and AA'? Recommended: yes. If no: may we use axe-core as a build-time test tool that is never shipped?" **Update 27 Nov 12:14 SGT:** the gui-factory manager recorded its reading on [#4](https://github.com/amitkarpe/gui-factory/issues/4): the licence rule covers what ships in a page or is copied into a lens, so free test tools that never ship (axe-core and the Q2 tools included) may be used. This replaces the earlier hold. It is the manager's reading, not the owner's words; the owner may still choose the stricter reading.

## How to read the rules

| Tag | Meaning |
|---|---|
| **S** | Standard (WCAG 2.2). Level A, AA or AAA shown |
| **R** | Research result (mostly short lab studies on lessons, not on this kind of GUI) |
| **G** | Expert or vendor guidance |
| **O** | My opinion or inference. All thresholds marked O need a real trial |

| Example mark | Meaning |
|---|---|
| **seen** | I used or looked at it in a real browser on 27 Nov (1440x900) |
| **text** | Text fetch only. I did not see its looks or motion |
| **partial** | Shows only part of the rule |

To make rules testable, a lens should mark elements `data-wow="stage | now | phase | total | level | primary | label | part | toast | signature | finding"` (canvas lenses export the same boxes) and offer `player.seek(beat)`, where `beat` is a beat id (O). No lens has these today as far as I know (not checked).

## Hard gates (pass or fail, before any rule)

| Gate | Check | Basis |
|---|---|---|
| H1 Offline | 0 external requests | Workshop rubric |
| H2 Clean | 0 console errors | Workshop rubric |
| H3 Accessible | Accessibility gate (see open question) | Workshop rubric |
| H4 Private | Nothing sent out | Task requirement |
| H5 Safe screen | No code, payloads, secrets or raw traffic on screen or in the story file. A pattern scan catches known shapes only, so a critic also reads the text | Workshop rubric; [R2 story format](R2-story-format.md) |
| H6 Story-driven | All text, stages and counts come from the story file. Load a second story with other ids, texts and counts: all of them change, with 0 lens code change. R2 says today's lenses hard-code some | Owner intent: new topic = new story file |

## The rules

### A. First screen and focus

**R1. The first screen shows the real thing and fits 1440x900.**
- Check: at every beat, `scrollWidth <= 1440`, `scrollHeight <= 900`, and the Now sentence, stage and main button are fully inside the view. A critic sees only the first screenshot and answers: what is this, what happens now, what do I click (3 of 3).
- Basis: O (owner: desktop only).
- Example (seen): https://linear.app/ (large headline and a product mock-up on the first screen).
- Lens fail: Wizard review screen cuts Back and Launch below the fold.

**R2. One focus, one main action.**
- Check: exactly 1 visible `primary`; at most 1 toast or bubble; at most 1 **attention motion** at a time. Attention motion = a loop, pulse, flash, scale or glow that is not the travel of a story object. Count with `document.getAnimations()` plus a list the canvas lens exports.
- Basis: G ([motion competes for attention](https://www.nngroup.com/articles/animation-purpose-ux/); [limit interruptions and content, COGA 4.6.1, 4.6.3](https://www.w3.org/TR/coga-usable/)).
- Example (text): https://www.raycast.com/ (one primary download button, other options secondary).
- Lens fail: Quest stacks two toasts and a banner over labels.

**R3. One "Now" sentence, always true, always in the same place.**
- Check: font size >= 24 px (O); <= 20 words (O); same position at every beat; the lit phase equals the beat's `stage`; every step total on screen is the same number.
- Basis: R (signalling, 26 of 28 tests, d=0.70, [Mayer summary](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf)); G (COGA 4.2.4 clear steps).
- Example (text): https://samwho.dev/memory-allocation/ (short text placed next to the visual).
- Lens fail: Arena shot 01 lights "1 Scope" while the bar says "Look around" (may be a mid-change frame). Wizard "new project" shows "9 steps", "Ten questions" and "Step 1 of ~8".

**R4. Plain words; a new term is explained when it first appears.**
- Check: sentences <= 20 words; the story file has a glossary; each term has a visible or one-click definition at first use. A script checks length and glossary entries; a critic looks for terms with no definition.
- Basis: G (COGA 4.4.1 clear words, 4.4.5 succinct); R (pre-training key terms, 10 of 10, d=0.78; conversational style, 13 of 15, d=1.00).
- Example (text): https://samwho.dev/memory-allocation/ (terms defined on first use).
- Lens fail (computed from `demo-1.story.js`): length passes (27 sentences, longest 17 words, average 8.9), but the story has **no glossary**, so **demo-1 fails R4**.

### B. Pace and motion

**R5. The learner sets the pace.**
- Check: default speed is step mode or 1x; each beat's Now text stays at least `max(2 s, characters / 17)` or waits for the viewer. Compute from story data, no browser needed.
- Basis: R (learner-paced segments, 7 of 7, d=0.67, same Mayer summary); G ([Netflix subtitle limit](https://partnerhelp.netflixstudios.com/hc/en-us/articles/217350977-English-USA-Timed-Text-Style-Guide): 20 characters/s adults, 17 children). Using subtitle limits for a GUI, and 17 for juniors, is O.
- Example (text): https://www.redblobgames.com/pathfinding/a-star/introduction.html (a step-through control).
- Lens fail (computed from `demo-1.story.js`, assuming times play linearly): beats too short for this rule are **14 of 17 at 4x**, 11 at 2x, 7 at 1x. The last (18th) beat also fails if the timeline ends at 119 s. Arena and Quest autoplay at 4x. Raw story time needs a minimum hold.

**R6. Anything that moves can be paused, scrubbed and replayed.**
- Check: press Space; 3 screenshots 1 s apart are identical (canvas and ambient motion too); a scrubber reaches every beat; replay works.
- Basis: S 2.2.2 (A): auto motion over 5 s next to other content needs pause, stop or hide ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)).
- Example (seen): https://ciechanow.ski/mechanical-watch/ (pause button and slider).

**R7. Every motion shows a story event or answers a user action.**
- Check: the lens lists each animation with the beat kind it shows, or the user action it answers (button feedback, panel and theme transitions). Unlisted or decorative motion = fail. The signature (R10) is listed. After the end card the screen is still until the viewer acts.
- Basis: G ([NN/g: motion for feedback, state, direction](https://www.nngroup.com/articles/animation-purpose-ux/)); R (cutting extra material, 18 of 19, d=0.86; applying it to decorative motion is O).
- Example (text): https://www.redblobgames.com/pathfinding/a-star/introduction.html (the animation is the algorithm).
- Lens note: decoration found in Film (grain, orb bobbing, camera sway: `scene.js` lines 56, 147, 207-208), X-ray (grid drift, logo spin), Quest (clouds, bobbing) and Storybook (idle bobbing). The last three are in their own notes.

**R8. Interface motion is short and cheap.**
- Check: UI transitions 100 to 400 ms, none over 500 ms; prefer `transform` and `opacity`; list any other animated property with a reason. Story travel may be longer, because it is content (O), but R6 applies.
- Basis: G ([NN/g durations](https://www.nngroup.com/articles/animation-duration/); [web.dev](https://web.dev/articles/animations-guide): use transform and opacity where possible; [Stripe engineering](https://stripe.com/blog/connect-front-end-experience), mostly under 500 ms; [Emil Kowalski](https://emilkowal.ski/ui/great-animations), usually under 300 ms, ease-out).
- Example (text): https://www.joshwcomeau.com/animation/css-transitions/ (interactive timing demos).

**R9. It answers at once.**
- Check: a visible change within **100 ms** of a click or key press (script). Frame rate is **human-checked** on a real laptop with a GPU, aim 50 frames/s or more (O). Headless software frame rates do not prove this either way.
- Basis: G ([0.1 s, 1 s, 10 s limits](https://www.nngroup.com/articles/response-times-3-important-limits/); related field metric: [INP](https://web.dev/articles/inp), not used as the threshold).
- Example (seen, partial): https://ngrok.com/blog/quantization (arrow key on the first slider changed the numbers; the page content changed 7 ms later; paint time and frame rate not measured).
- Lens note: fps samples run from 1 to 61 and differ between runs; none is a measured GPU result.

### C. Wow, touch and depth

**R10. One signature moment, then calm.**
- Check: exactly 1 effect marked `signature` (the proof); <= 2 s (O); no more than 3 flashes per second (S 2.3.1, A, [W3C](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)); the finding title passes R15 at +0.5 s and +2 s.
- Basis: G ([design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md): one memorable element, quiet around it); S for flashes.
- Example (seen, partial): https://www.kirilv.com/canvas-confetti/ (one click on "Basic Cannon" gave one burst, gone within about 6 s, text stayed readable; it does not show the 2 s limit).
- Lens: Film "BUG PROVEN" is the biggest wow, but its small subtitle sinks into the bloom.

**R11. End with a result card and one "your turn".**
- Check: numbers come from one shared function over the story data; all lenses show equal values for the same story; "requests" means beats of type `look`, `probe`, `try` or `proof` (the rule in the [R2 draft](R2-story-format.md), section 4; this gives 5 on demo-1); exactly 1 next action, and it asks the viewer to **predict or explain**.
- Basis: R for "your turn" only (generative activity such as self-testing, summarising or explaining: 37 of 44, d=0.71, [Mayer summary](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf)). It does not cover any "next" button. The card is O.
- Example (seen, partial): [Learn Git Branching, level 1](https://learngitbranching.js.org/?locale=en_US&command=level%20intro1%20--noIntroDialog%3Bgit%20commit%3Bgit%20commit) (close the welcome box: the end card shows 2 commands used against 2 in the solution, then offers the next level). No example with predict or explain: **none found**.
- Lens fail: Film ends with **5 requests**, which matches the rule on demo-1. Arena shows **4** near the end because it leaves out the proof beat. Film's card layout is the one to copy.

**R12. Depth on demand, never lost.**
- Check: up to **4 levels**: 1 Story, 2 Connections, 3 Parts, 4 Why and fix (as in the R2 draft). Each next level opens with 1 action; the screen names the current level; Esc returns to level 1 (Story) **at the same step** and never restarts the demo. More than 2 levels needs a breadcrumb **and a cold-user trial**: a person who has not seen it goes to the deepest level and back, and says where they are. An agent check is only a stand-in.
- Basis: G, with a tension: [NN/g](https://www.nngroup.com/articles/progressive-disclosure/) says 2 levels work best and 3 or more often lose users. The owner asks to go deeper and deeper. The breadcrumb and trial are O, not proven to solve it.
- Example (text, partial): https://poloclub.github.io/transformer-explainer/ (overview first, more detail on hover).

**R13. The viewer can change something and see it respond.**
- Check: at least 1 direct control **other than** play, pause, step, scrub, speed, depth, theme and calm. For example: switch a fix on or off, compare before and after, pick a part to see its reach, predict a choice. Recorded data only (no traffic); visible change within 100 ms.
- Basis: G ([explorable explanations](https://worrydream.com/ExplorableExplanations/); [learning through play](https://explorabl.es/)); effect on juniors is O.
- Example (seen): https://ngrok.com/blog/quantization (moving a slider from 2 to 2.1 changed the output numbers).

### D. Readable, calm, reachable

**R14. Labels sit on their part and never collide.**
- Check: at every beat, no two `label`, `toast` or button boxes intersect; no text overflows its box; rendered text >= 12 px (O); each label is within 24 px of its `part` or joined to it by a leader line (O). Canvas lenses must export the boxes.
- Basis: R (words next to the picture part, 9 of 9, d=0.82).
- Example (text): https://ciechanow.ski/mechanical-watch/ (part names colour-matched to parts).
- Lens fail: overlaps seen in X-ray, Arena, Storybook (one), Quest and Film. X-ray light (shot 05): text overflows the Form API box, text runs to the Render API box edge, a reach card crosses the container wall. Quest dark (shot 03): a drawer cuts the Now sentence. CSS has sizes down to 7 px (X-ray), 10 to 11 px (Film, Wizard); not measured on screen.

**R15. Readable in every theme and frame; reachable by keyboard.**
- Check: text 4.5:1, large text 3:1 (S 1.4.3, AA); needed graphics and controls 3:1 (S 1.4.11, AA); colour is never the only signal (S 1.4.1, A); whole story by keyboard (S 2.1.1, A); targets >= 24x24 px or a named WCAG exception: spacing, equivalent, inline, user agent control, essential (S 2.5.8, AA). Sample pixels on key screenshots. The automatic scan uses the engine the owner picks in that question.
- Basis: S: [contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [non-text](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [colour](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- Example (seen, partial): [W3C slider example](https://www.w3.org/WAI/ARIA/apg/patterns/slider/examples/slider-color-viewer/) (arrow key moved 128 to 129, Tab moved a visible focus outline, black text on near-white; ratios and target sizes not measured).
- Lens fail (by eye, not measured): Quest dark (shot 03) has a faint "drupal-7600" label on cream. The automatic run was one default load, so it did not cover dark.

**R16. Demos open in light, with a visible switch.**
- Check: fresh profile, with OS set to light and to dark: page opens light (background luminance > 0.7, O); one click gives dark; the choice is remembered. Both themes pass R14 and R15.
- Basis: G ([NN/g](https://www.nngroup.com/articles/dark-mode/): people with normal vision generally do better in light; some, for example with cataracts, do better in dark; offer a switch). Ignoring the OS setting at first load is O, for projector demos.
- Example (seen): https://jestjs.io/docs/getting-started (with a dark OS it opened light; a visible switch changed it to dark; remembered after reload).
- Lens now: Storybook, Quest and X-ray follow the OS setting; Arena, Film and Wizard shots are dark.

**R17. Calm mode keeps all the meaning.**
- Check: a visible Calm switch, and `prefers-reduced-motion: reduce` turns it on; no autoplay and no non-essential movement; sentences, findings and counts equal the normal run. Test with [Playwright emulation](https://playwright.dev/docs/emulation).
- Basis: S 2.3.3 (AAA, [W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)); G (MDN). "No loss of meaning" and no autoplay are O.
- Example (text, partial): [MDN reduced motion, Examples](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) (a scaling animation becomes a dissolve under `reduce`; code read as text in the browser, setting not toggled).

### E. First impression and craft

**R18. Alive in 5 seconds.**
- Check: fresh load, no click. Screenshots at 0.1 s and 5 s differ in something from the story (not decoration), and a cold viewer can say what is happening. Step mode: a short first-beat entrance, then it waits. Calm mode is excepted (still screen with the Now sentence). Motion longer than 5 s can be paused (R6).
- Basis: O; line 1 of the workshop rubric ("Alive in 5 seconds").
- Example (seen, partial): https://ciechanow.ski/mechanical-watch/ (watch on the first screen; its second hand moved with no input; the 5 s limit and a cold viewer not tested).

**R19. It looks designed: type, spacing, hierarchy.**
- Check (script, O): at most 2 font families and 5 text sizes per screen; margins, padding and gaps in 4 or 8 px steps; the largest text is the Now sentence, the page headline or the finding. **Human-judged:** colour, alignment, polish.
- Basis: G ([design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md): one or two type families, a clear type scale); line 7 of the workshop rubric. The numbers 5 and 4/8 are O.
- Example (seen, partial): https://linear.app/ (headline about 64 px, clearly the largest, with a muted subline; family count, sizes and grid not measured).

## ADHD: what the opened sources do and do not say

| Source | Says | Does not say |
|---|---|---|
| [W3C 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) | Blinking content distracts people with attention deficit disorders | That any layout or game element helps them |
| [MDN accessibility media queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using_for_accessibility) | Blinking and flashing can be a problem for people with ADHD | Anything about calm modes helping learning |
| [W3C COGA](https://www.w3.org/TR/coga-usable/) | Design patterns for cognitive and learning disabilities; mentions AD(H)D and attention (first part read) | It is guidance, not a tested effect for this GUI |
| [Review of ADHD therapy games](https://www.frontiersin.org/journals/psychiatry/articles/10.3389/fpsyt.2025.1605744/full) (children) | No game element had convincing evidence of wider transfer; high risk of bias | Anything about XP or badges in a work GUI |

So: **"ADHD-friendly" here is a design aim (O). Prove it with the owner and cold users.** The Mayer results are not ADHD studies.

## What the six lenses teach

Source: `~/Downloads/gui/`. I viewed all 36 screenshots (1440x900). I did not watch the videos or run the lenses.

| Lens | Keep | Fix first | Rules at risk |
|---|---|---|---|
| 1 X-ray | Big Now sentence; "bug proven" and "stops here"; plain-words depth | Text overflow, lines through labels, empty space, legend colour does not match the light theme line | R14, R5 |
| 2 Arena | One map, proof flag, slow motion, "not tested" labels | Small Now sentence at the bottom, about 10 px labels, phase mismatch, 4x autoplay | R3, R5, R14 |
| 3 Storybook | One panel, big sentence, explain + zen view, calm ending | Walker covers a label; blank future card; dark follows OS | R7, R14, R16 |
| 4 Quest | Bright, "step n of 5", clear "your turn" list, list view | Toasts cover content; XP beside story counts; faint dark-theme label | R2, R14, R15, R16 |
| 5 Film | Plain subtitle, giant proof title, end card, Film / Explore switch | Murky 3D, colliding labels, 9 chips, bloom over text, dark only | R7, R10, R14, R15, R16 |
| 6 Wizard | One headline, one button, 3 choices with "Recommended", running summary | Fold cut-off, confetti over text, step totals differ, dark default, quiet start | R1, R3, R10, R16, R18 |

## Self-scores against the rubric and the automatic run

Sources: the workshop copy's `COMPARE.md` (rubric), `SCORE.auto.json` per lens (automatic run, 27 Nov about 11:11 SGT, commit `4690de2`) and each `SCORE.md`. I did not re-run the checker. A later run exists in pentest-gui and is not used in this table; in it Quest ran at 18 fps (checked at `7171785`), which would make Quest's performance self-score generous, not fair.

**Automatic run.** All six pass: 0 external requests, 0 console errors, 0 serious axe violations, 0 payload hits. Limits: one page load at 1440x900, one axe run, no theme switch or reduced motion, one 3 s frame sample in headless Chrome. The existing `check.mjs` imports axe, so it falls under the open owner question.

| Lens | fps | Download kB | Moderate axe | Perf self | Against rubric line 9 (under 30 fps = 0; 55+ and small = 5) |
|---|---|---|---|---|---|
| X-ray | 59 | 262 | none | 2 (its note: 6 to 13 fps) | Harsh on this sample |
| Arena | 25 | 96 | none | 3 (note: 13 to 22) | Generous |
| Storybook | 61 | 72 | heading order 1, region 4 | 3 (note: 36) | Harsh on this sample |
| Quest | 42 | 83 | none | 3 (note: 8 to 10) | Fair |
| Film | 3 | 629 | none | 1 (note: 1 to 4) | Fair to slightly generous |
| Wizard | 61 | 53 | landmark 1 | 5 (note: 59) | Fair |

The samples and the notes differ a lot, so I do **not** put performance into my totals below.

**My view on the other lines** (O, from still pictures and notes). Rubric line 5 asks for a cold-newcomer test saved as `NEWCOMER.md`; I found none, so **no clarity score has the rubric's own test**. Delight is the owner's call and stays as scored.

| Lens | Self | Mine | Changed lines | Why |
|---|---|---|---|---|
| Storybook | 46 | 45 | Clarity 5 to 4 | Clearest, but no cold test |
| X-ray | 43 | 43 | none | Its note already says not cold-tested |
| Arena | 44 | 41 | Now+phase 5 to 4, Clarity 4 to 3, Craft 4 to 3 | Phase mismatch, small crowded text, covered labels, dark only |
| Quest | 43 | 41 | Craft 4 to 3, Clarity 4 to 3 | Covered labels at hero and climax; its note admits some overlap |
| Wizard | 38 | 38 | none | Cleanest screens, but rubric Craft includes light and dark and I saw no light screen |
| Film | 40 | 38 | Clarity 3 to 2 (low confidence), Motion 5 to 4 | Labels collide. Rubric line 4 asks every animation to map to an event; orb bobbing, camera sway and grain do not |

## How an agent applies this every time

One goal, one gate. The builder never judges its own work.

| Step | Who | Do | Pass |
|---|---|---|---|
| 0 Plan | Builder | Write 5 lines: signature moment, main action, depth levels, theme tokens, animation list | Present in the PR |
| 1 Build | Builder | Paste the `WOW.md` snippet; add `data-wow` marks and `player.seek(beat)` | Marks exist |
| 2 Machine gate | Script (Playwright; **proposed, not built**) | H1, H2, H4, H5 scan, H6 second story; every beat in light, dark, reduced motion: R1, R2, R3, R4 (length, glossary), R5, R6, R8, R9 (input to change), R10 (time, title at +0.5 and +2 s), R11 (equal numbers), R13, R14, R15, R16, R17, R18 (two screenshots), R19 (counts) | All pass; H3 reported as the open question says |
| 3 Critic | Fresh agent | R1 and R18 questions; R4 undefined terms; R7; R10 flashes; R11 predict or explain; R12; R13 real control; H5 reading; overlaps and faded text | No open fail |
| 4 Human look | Owner or a junior | First 5 seconds, explain the finding in own words, R12 cold trial, frame rate on a real laptop (R9), polish (R19) | Owner says yes; junior explains it |
| 5 Report | Builder | Table: rule, PASS / FAIL / NOT CHECKED, evidence file | Self-score is information, never the gate |

Until the script exists, step 2 is done by hand or reported NOT CHECKED. Build order (O): R14, R5, R11 first. They are cheap to check and failed visibly here.

## Licence-safe building blocks

Licence read through the GitHub licence API on 27 Nov 2026. Use is optional; plain CSS and Web Animations come first.

| Library | Licence | Allowed (MIT, Apache-2.0, BSD, ISC) |
|---|---|---|
| motiondivision/motion, juliangarnier/anime, mrdoob/three.js | MIT | Yes |
| kamranahmedse/driver.js, rough-stuff/rough-notation | MIT | Yes |
| catdad/canvas-confetti (dropped: [R1](R1-reuse.md) keeps our own confetti) | ISC | Yes, but not picked |
| microsoft/playwright (test tool) | Apache-2.0 | Yes |
| Siteimprove/alfa, Siteimprove/alfa-integrations (test tool; waits for the owner question; licence files read for [R1](R1-reuse.md)) | MIT | Yes |
| dequelabs/axe-core | MPL-2.0 | **Not on the list.** See the open owner question |
| shepherd-pro/shepherd, greensock/GSAP | Not identified by the API | Do not use until checked |

Example sites above are for ideas only. I did not check their page licences; copy no code or art from them.

## Not checked

- Looks and motion of examples marked **text**; the untested parts of examples marked **partial**.
- Lens videos, live behaviour, calm mode, keyboard, GPU speed, re-run of gates.
- Direct evidence that any rule helps people with ADHD in a technical GUI.
- R19 and R18 against any lens by measurement.
- X posts suggested by another search tool: not opened, not used.
- These pages gave only empty shells to the text fetch and are not evidence: ncase.me/trust, bbycroft.net/llm, thesecretlivesofdata.com/raft, flexboxfroggy.com.

## Other pages opened

- https://stripe.com/ (first screen: headline, product text, two start buttons)
- https://developer.chrome.com/docs/web-platform/view-transitions (same-page view transitions: Chrome 111, Firefox 144, Safari 18)
- https://reactnative.dev/docs/getting-started (follows a dark OS setting; not used as an example)
