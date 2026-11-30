# Story format 1.0

One story file is one recorded process (a pentest run, an Ops change, a factory pipeline). Any lens plays it. A new topic is a new story file, not new code. Goal 2, [Issue #6](https://github.com/amitkarpe/gui-factory/issues/6). Research and history: [R2](research/R2-story-format.md).

**Frozen.** `schema/story-1.0.schema.json` sha256: `42b43cf3a5c6a3649db3cd940ec390d0e63b8089d527e3957913001e31f3da70`. A test fails if the file changes. A new version is a new file. (Goal 4, Amit's direction in Issue #33: one optional beat field, `moment`, was added without a new version, and later its optional `cause` and the type `rescue`; every old story stays valid.)

## Remember it: five words

```
WHO     actors (name, role) --- stand in ---> a place (actor.place, required)
WHERE   places: area / network / outside > node > part  (place.in)   +  links (a, b, label)
WHEN    stages (t) > beats (t, type, title, plain); t = seconds on the play clock
WHY     beat.why   place.about   lesson (matters, fix, defences)
PROOF   beat.finding / result / evidence   outcome (result, points, next)
```

## The fields

`R` = required. Lens columns: X = X-ray, A = Arena, F = Film, O = needed by the Ops story. Every other field is optional.

| Object | Fields | Read by |
|---|---|---|
| top | `storyFormat` R (`"1.0"`), `id` R, `title` R, `goal` R, `duration` R, `focus` R (a place id), `actors` R, `places` R, `stages` R, `beats` R, `startedAt`, `subject` (`kind ref` R, `label severity`), `links`, `impact`, `outcome`, `lesson`, `depths` | X A F O |
| actor | `name role place` R; `kind` (person, agent, system), `color icon about safe` | X A F O |
| place | `kind name` R; `in short where caption note about safe port ip cidr service software folder hit layers[] (id name R; note about)` | X A F O |
| link | `a b label` R; `blocked` | X A F |
| stage | `id name t what` R; `act color` | X A F O |
| beat | `id t type stage actor from to title plain why` R; `time dur lane count port place banner carry depth result severity finding moment evidence[] (label href)` | X A F O |
| impact | `entry path reach limit` R; `note undo label untested` | X A F O |
| outcome | at least one of `headline result next points[] (label R; value count)` | F O |
| lesson | `matters defences fix (text R; steps before after beforeNote afterNote chain gate)` | X F |
| depths | 1 to 4 of `name why` R; `short alt` | X |

**Rules.** Ids match `^[a-z][a-z0-9_-]{0,63}$` (start with a letter, so map order stays drawing order) and are never `constructor`-like names. Unknown fields are refused. Text is one line: `short` up to 120, `text` up to 300 characters, no `<` `>`, control, zero-width, invisible or direction characters. `href` is `https://` or relative only. `ip` and `cidr` are private (RFC 1918) or documentation ranges only. `from`, `to`, `actor` are actor ids (self work: `from` = `to`). `beat.place` is the node or part that lights up. A link ends on a node or the outside. A part sits in a node.

**Time.** `t` and `dur` are play-clock seconds chosen by the author; `time` is the real clock. Stages and beats are in `t` order; beats may share a `t`; `t + dur ≤ duration`; a beat's `t` lies inside its stage (`stage.t ≤ t <` next `stage.t`). `time` never goes down, is not before `startedAt`, and must be a real date.

**Not in 1.0** (Quest and Storybook fields wait for 1.1, when those lenses move in): `reward badge check say glossary note intro subtitle stages.places stages.icon places.why partsNote outcome.text lesson.next`, `beat.technique` (Storylines). Also not: dependency graph, branches, metrics, free attributes, several runs in one file.

**Allowed values** (an `ENUM` error from the checker means a value is not in this list; the source is `schema/story-1.0.schema.json`):

| Field | Values |
|---|---|
| `actor.kind` | person, agent, system |
| `place.kind` | area, network, outside, node, part |
| `place.hit` | entry, path |
| `beat.type` | start, connect, scope, plan, handoff, think, look, probe, prepare, try, proof, record, stop, review, judge, done, cleanup |
| `beat.result` | ok, fail, wait, skip |
| `moment.type` | climax, found, rescue |
| `severity` | info, low, medium, high, critical |
| `outcome.result` | ok, fail, partial |
| `points[].count` | requests, findTime |

A process with no `finding` and no `done` beat is valid; lenses hide those panels.

## Moments

A beat may carry `moment` so every lens can make it a highlight (kit: `blocks/story/moment.mjs`). It works for any story, not only pentest.

`moment: { type, actor, target, path, effect, title, cause, aftermath, items }`

| Field | Rule |
|---|---|
| `type` R | `"climax"`: the one beat the story is about (at most ONE per story). `"found"`: a smaller "found something" beat (any number). `"rescue"`: the good news after trouble, such as a rollback or a fix (any number): like found, but the token and the rings are green and there is no flash |
| `target` R | The place the cause reaches (a place id) |
| `title` R | Shown over the scene, at most 3 words |
| `cause` | One plain sentence, at most 16 words, that tells HOW it happened (for example "Our request went in through the sign-up form and reached the page builder."). The caption (`stateAt(story, t).now`) shows it during a climax anticipation instead of the beat's `plain`. A lens shows it during the moment too. Default: the beat's `plain` |
| `aftermath` | One plain sentence an intern can repeat, at most 16 words. Required for a climax |
| `actor` | The actor id that causes it. Default: the beat's `actor` |
| `path` | Place ids in order, from the actor's place to the target: the way the cause travels. Default: just `target` |
| `effect` | Short text that comes back to the actor (for example "the server ran our command") |
| `items` | `{ total, failing, label }`: how many things there are and how many are red, for a story that counts them (`total` 1 to 20, `failing` 0 to `total`, `label` the plural word, for example `"servers"`). Put it on the climax and the rescue, with the same numbers (checker: `MOMENT_ITEMS`). A lens draws exactly `total` things and never invents a count |

The kit gives numbers only. Climax phases: `anticipation` (2 wall s before, slow-mo, the cause travels the path), `impact` (the beat; the player holds still 0.3 s), `reveal` (2 wall s after, slow-mo, the effect travels back), `aftermath` (the next 2 s at normal speed). Found: `impact` (0.15 s) then `reveal` (1 s), short, no slow-mo. Rescue: the same, but `impact` lasts 0.6 s, so `p` is the green token travelling the path (constant `RESCUE` in the kit), then `reveal` 1.4 s; `momentAt(...).type === "rescue"` means green, no flash, no shake. `momentAt(story, t)` returns the phase, `p` (0..1 inside the phase), `k` (overall strength), `hot` and the ids to focus. `hot` is `false` in the anticipation and `true` from the impact on (always `true` for found): **until `hot`, the target and the token must not show the effect colour (red)**, because the caption of the beat before still speaks and the picture must not contradict it; `momentRate(story, t)` is the story-time rate (0.25 in anticipation and reveal, easing to 1); `pulsesAt(story, t)` lists the real request beats near `t`, so a lens can show activity without inventing any. The player applies the rate and the freeze; the lens draws focus, camera, token, title and aftermath. Calm mode: no shake or glitch. Plain words: `title`, `effect`, `cause` and `aftermath` must not contain a word of `JARGON` (exported by `tools/story-check.mjs`; whole words and their plurals, any case): marker, payload, RCE, exploit, PoC, CVE, shell, injection, deserialization, 0day. **Counted items.** For a moment with `items`, `momentAt(story, t)` also returns `items` (`{ total, failing, label }`), `failingNow` (the red items now) and `titleOn`. Climax: `failingNow` is 0 in the anticipation and `failing` from the impact on. Rescue: `failing` through the impact (the green token travels), then one fewer at a time over the reveal, 0 from 70 percent of the reveal on (`ITEMS.fixedBy`). `titleOn` is the rule for the moment title: **a rescue title waits for the last red item to turn green** (`titleOn` is `false` while `failingNow > 0`); for any other moment it is `true` from the impact on. Without `items`, `items`, `failingNow` and `titleOn` are `null` and nothing changes. `itemsAt(story, t)` gives `{ total, failing, label }` at any time, also between moments where `momentAt` is `null` (0 before the climax, `failing` until the rescue, 0 after), or `null` for a story without `items`. **The gate reads the title** from the page: a lens marks its moment title with a `data-moment-title` attribute on the element that shows it (present and visible = the title is on screen; remove it, or hide it, when it is not). While a rescue has `failingNow > 0`, a visible `[data-moment-title]` fails the gate (`RESCUE_TITLE_EARLY`). A lens that has no such element passes; the gate does not require it. **Beat before a climax.** The `plain` line of the beat just before a climax is on screen during the anticipation (2 wall s). It must build tension and never say the opposite of the moment (not "the first answers are fine" before a failure). While a climax has a `cause`, the caption shows the cause during the anticipation (`stateAt().now`), so the old line is hidden then. **Beat before a climax.** The approach is the last 4 wall seconds before the climax beat (`player.approach(t)`; shorter when the story starts later or a found or rescue moment is still showing). Every beat that is on screen in the lead-in, from the start of the approach to the start of the anticipation (the one running when the approach starts, and any that begins inside it), must not hold one of fine, healthy, ok, okay, safe, pass, passes, passed, clear, good, normal, stable, green (`MOMENT_ANTICIPATION`), with or without a `cause`: the caption of that beat is on screen while the camera and the countdown start to build. In the anticipation itself (the last 0.5 story s, 2 wall s), the same check applies to a climax without a `cause`; with a `cause` the caption shows the cause there. The word check is a net; the person who reads every text line is the other. The `cause` must not only repeat the `title` (not every title word may sit inside it). Checker codes: `MOMENT_COUNT MOMENT_TITLE MOMENT_AFTERMATH MOMENT_CAUSE MOMENT_JARGON MOMENT_ANTICIPATION MOMENT_ITEMS` (and `REF` for a missing actor or place).

## The 4 X-ray depths

| Depth | Shows | Fields |
|---|---|---|
| 1 Story | who does what, now | `actors`, `stages`, `beats` (`title plain`), the now line |
| 2 Connections | where things are and what talks to what | `places` (area, network, node, outside), `links`, beat `from to port` |
| 3 Parts and what is touched | inside the focus node | `places` kind `part` with `hit`, `layers`, `beat.place`, `impact` (`entry path reach limit`) |
| 4 Why it matters | the meaning and the fix | `beat.why`, `place.about`, `lesson`, `outcome`, `depths[].why` |

## How a lens loads a story

- The lens loads the story named by `?story=<path>`. Default: `/stories/demo-1.story.js`. The page is **served from the repo root**, never opened as `file://`. No copy of a story inside `dist/`.
- It reads the story **only** through `blocks/story/load.mjs` (`loadStory(storyPathFrom(location.search))`). The loader accepts only a same-origin path `/stories/…/<id>.story.js`, reads the text with one GET, **never evaluates it**, and accepts only exactly `window.STORY = <JSON>;`. So the lens policy needs `connect-src 'self'`.
- Story values reach the page only through `textContent` or `setAttribute`, never `innerHTML`.
- **A missing optional field means: hide that panel.** No `finding` beat: no proof panel. No `done` beat: the end card opens at `duration`. No parts: no depth-3 parts view.

## State at time t

One rule set, so all lenses agree (lane 0 puts it in `blocks/story` as `stateAt(t)`):

1. **Now beat** = the last beat with `beat.t ≤ t` (ties: the later one in the file). Before the first beat: none.
2. **Stage** = the last stage with `stage.t ≤ t`, from `stage.t` (not from `beat.stage`).
3. **Requests so far** = the sum of `count` (default 1) over beats with `t ≤ t` and `type` in `look probe try proof`. One rule for every lens.
4. **Actors** stand in `actor.place`. A beat with `from ≠ to` draws one message from the `from` actor's place to the `to` actor's place. `beat.place` lights up during its beat.
5. **`focus`** is a place id: the place the lens is about (the centre of depth 3).
6. **Lanes**: beats with a `lane` may overlap. A 1.0 lens shows one now beat (rule 1) and may ignore `lane`.

## The 17 type words

`type` is required and comes from this closed list (the same words demo-1 uses, so no lens check breaks). One neutral meaning each:

| Word | Meaning | Word | Meaning |
|---|---|---|---|
| `start` | the run begins | `prepare` | build something before acting |
| `connect` | a link opens between two actors | `try` | act on the subject (Ops: apply the change) |
| `scope` | set the limit, or approve (Ops: a person's yes) | `proof` | show the result with evidence |
| `plan` | decide what to do | `record` | write a result down |
| `handoff` | pass work on or ask someone | `stop` | halt at a limit |
| `think` | reason; no outside effect | `review` | check the work |
| `look` | a read-only check | `judge` | decide pass or fail |
| `probe` | a closer read-only check of one thing | `done` | the run is marked finished |
| | | `cleanup` | tidy up or roll back |

`finding: true` marks key evidence (pass or fail). `result` is `ok fail wait skip`; `outcome.result` is `ok fail partial`.

**Fallback for every list** (a 1.0 lens reading a newer 1.x story): unknown `type` → a neutral beat that shows its title; `place.kind` → node; `actor.kind` → system; `result` and `outcome.result` → no badge; `severity` → info; `hit` → not hit; `point.count` → show `value`, else hide the point.

## Versions and owners

- `storyFormat` is `"MAJOR.MINOR"`. **Minor** (1.1) only adds optional fields or words. **Major** (2.0) renames, removes or changes a meaning, and ships a converter. The loader refuses an unknown major; the checker refuses a version it has no schema for.
- **gui-factory owns story 1.0.** pentest-gui's demo format is "schema 1". A pentest-lab fixture (`schema_version`, semver) is **input to a converter**, never a story. A proposal Issue asks pentest-gui's importer to emit 1.0.

## Proof tools

| Tool | Does |
|---|---|
| `tools/story-check.mjs <file>...` | strict load, schema (Ajv), the rules above, safety scan (`tools/story/patterns.json`). Prints `CODE path: message`; exit 0 = may be played |
| `cd tools && npm ci && npm run test:story` | all checker, loader, converter and shuffle tests |
| `tools/story/convert-demo1.mjs` | demo-1 schema 1 → 1.0 (and back, for the round trip) |
| `tools/story/shuffle.mjs` | makes `stories/test/demo-1-shuffled.story.js` |

Rule codes: `WRAPPER JSON DUP_KEY VERSION PATH READ` (loader), `UNKNOWN_FIELD MISSING_FIELD MULTILINE UNSAFE_CHAR HREF ID ENUM LENGTH TYPE FORMAT RANGE COUNT` (schema), `REF LOOP DUP_ID RESERVED_ID MOMENT_COUNT MOMENT_TITLE MOMENT_AFTERMATH MOMENT_ANTICIPATION MOMENT_ITEMS TIME_ORDER TIME_RANGE CLOCK IP_RANGE LINK_END PLACE_KIND DEPTH FILE_NAME` (rules), `SCAN` (patterns). The scan is a second net of per-string patterns with known limits (a secret can be reworded past any regex): it **cannot** prove a text is safe, so **a person reads every text line** of each story; that read is the other net.

## Stories

| File | What |
|---|---|
| `stories/demo-1.story.js` | pentest-gui demo-1, converted (300 of 300 values; round trip and mutation round trip equal) |
| `stories/test/demo-1-shuffled.story.js` | every id renamed, times ×1.5, 6 stages, one more actor, `Alt · ` before every text. A lens that hard-codes demo-1 shows it here |
| `stories/deploy-rollback.story.js` | a release fails its health checks and an agent rolls it back (a non-pentest story: ten servers, a climax, found moments and a rescue, with `items`) |
| `stories/ops-change.story.js` | a short Ops change; `t` and `time` agree; no `finding` and no `done`, so "hide the panel" is used |

## Sources (read only, pentest-gui at 29adb95)

| File | sha256 |
|---|---|
| `workshop/data/demo-1.story.js` | `585fae8cd0873f72c0cf10c6242f90cfc52cbc275d3e1101b274e6f453554bbb` |
| `kit/fixture-import/fixture-import.js` | `23d277074a302dc47284d27ac4171cbe8bf3449466ca0f4e20bee67fc3b3f920` |
| `workshop/storylines/app.js` | `bbc29a434669bba9fe2760977f2a2196c1d5c511bb39c7f9ac4a03341d240f81` |

**Fixture importer fields → 1.0:** `n` (merged events) → `beat.count`. `outcome` (text) → `outcome.result`: `done ok pass` → `ok`, `fail failed error` → `fail`, `partial` → `partial`, anything else is left out. `stage: null` → the stage from `stage.t` (the importer's own fallback; 1.0 requires `beat.stage`). `module` (name) → `beat.place` (id); `sev` → `severity`. `capabilities.modules` → left out: a story with no `part` places has no parts panel. `technique` → left out of 1.0: only Storylines reads it (with `technique_id`, `tactic`); it comes as `beat.technique` in the minor version that moves Storylines in.

**Converter constants.** The demo-1 converter adds only: actor places (`runner` → runner, `planner` and `worker` → artex, `brain` → brain, `target` → target), `focus: "target"`, the places `host` (area), `docker` (network) and `outside` ("Outside the lab"), place kinds `node` and `part`, `subject.kind: "cve"`, `outcome.result: "ok"`, beat ids `b01` to `b18`, the moments (`b08` found, `b12` climax), and the 105 X-ray, Arena and Film texts in `tools/story/demo-1-lens-texts.json`. It leaves out an empty `hit`. A module name that is no module ("Drupal core") becomes `software` of the focus node, by rule. A test proves no other value appears.
