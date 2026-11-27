# WOW.md (draft 2, 27 Nov 2026)

**Wow = one clear scene, one plain "Now" sentence, one big proof moment, and you can touch it.** Useful and readable come first. Reasons, sources and evidence level: `R3-wow.md` (many numbers are opinion until tested).

**Use:** paste the block into the builder's brief. A checker script (**not built yet**; check by hand until then), a fresh critic and a human judge the result. The builder never passes its own work.

## Prompt snippet (paste as is)

```text
Build a desktop web demo (1440x900) that juniors understand at once and that feels like a great consumer
product. Static files, works offline, sample or recorded data only.
BEFORE CODE, write 5 lines: signature moment; one main action; depth levels; light and dark theme tokens;
each animation with the story event or user action it answers.

FIRST SCREEN AND FOCUS
R1  No page scroll at any beat; Now sentence, stage, main button visible. From the first screen alone a
    newcomer can say what it is, what happens now and what to click.
R2  1 main action. At most 1 toast or bubble and 1 attention motion (loop, pulse, flash, scale or glow that
    is not a story object travelling).
R3  One "Now" sentence, fixed place, >=24px, <=20 words. Lit phase = the beat's stage; every step total on
    screen is the same.
R4  Plain words, sentences <=20 words. Story file has a glossary; define each term at first use (visible or
    one click).
R18 Within 5 s, no click, something from the story moves and a newcomer can say what happens. Step mode:
    short first-beat entrance, then wait. Calm mode: may stay still.
R19 Per screen at most 2 font families and 5 text sizes; 4 or 8px spacing steps; largest text is the Now sentence,
    headline or finding. A human judges colour, alignment and polish.

PACE AND MOTION
R5  Default is step or 1x. Hold each beat's text >= max(2 s, characters/17), or wait.
R6  Space pauses everything. A scrubber reaches every beat; replay works.
R7  Every motion shows a story event or answers a user action (also panels, theme). No decoration. Still
    after the end until the viewer acts.
R8  UI motion 100-400 ms, never over 500 ms. Prefer transform and opacity; list any other animated property
    with a reason.
R9  Visible change within 100 ms of input. Frame rate: human check on a real laptop (aim 50+).

WOW AND DEPTH
R10 Exactly 1 signature effect (the proof), <=2 s, max 3 flashes per second; finding title passes R15 at
    +0.5 s and +2 s.
R11 End card: numbers from one shared function over the story data ("requests" = beats of type look,
    probe, try or proof), equal in every lens; 1 "Your turn" that asks to predict or explain.
R12 Up to 4 levels: Story, Connections, Parts, Why and fix. 1 action to the next; screen names the level;
    Esc returns to Story at the same step (no restart). Over 2 levels: breadcrumb and a trial by a person
    who has not seen it.
R13 At least 1 control besides play/pause/step, scrub, speed, depth, theme, calm (fix on/off, pick a part to
    see its reach, predict a choice). Recorded data; responds within 100 ms.

READABLE AND CALM
R14 No overlapping or overflowing text at any beat. Text >=12px. Label within 24px of its part or joined by
    a line.
R15 Contrast 4.5:1 text, 3:1 large text, needed graphics and controls. Never colour alone. All by keyboard.
    Targets >=24x24px unless a WCAG exception applies (name it).
R16 Open in light even on a dark OS (background luminance >0.7); one visible, remembered switch to dark.
    Both themes pass R14 and R15.
R17 Visible Calm switch, on for prefers-reduced-motion: no autoplay or non-essential movement; same
    sentences, findings and counts.

HARD GATES
- Offline, 0 console errors, nothing sent out.
- Accessibility gate (see open question).
- No code, payloads, secrets or raw traffic on screen or in the story file.
- All text, stages and counts come from the story file. A new story needs no lens code change.
Open owner question: "May the accessibility gate use Siteimprove Alfa (MIT) instead of axe-core (MPL-2.0), changing '0 serious issues' to '0 failed and no unchecked cannot-tell results, WCAG 2.2 A and AA'? Recommended: yes. If no: may we use axe-core as a build-time test tool that is never shipped?"
Until answered: the gui-factory manager reads the licence rule as covering what ships (gui-factory#4, 27 Nov): free
test tools that never ship, axe-core included, may run. Report which engine ran and check every cannot-tell result.
A check that was not run is NOT CHECKED, not PASS.
LICENCES: reuse only MIT, Apache-2.0, BSD or ISC; record each. Copy no code or art from example sites.

MAKE IT CHECKABLE: mark data-wow="stage|now|phase|total|level|primary|label|part|toast|signature|finding"
(canvas: export these boxes); provide player.seek(beat).

PROVE IT: screenshot every beat in light, dark and reduced motion. Look for overlaps, faded text, cut-off
buttons, wrong counts. Report: rule, PASS/FAIL/NOT CHECKED, evidence file. Do not claim ADHD benefits. Do
not mark your own work accepted.
```
