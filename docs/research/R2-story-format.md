# R2: story format v1

Research for [Issue #2](https://github.com/amitkarpe/gui-factory/issues/2), 27 Nov 2026. Source read: `mytestlab123/pentest-gui`, commit `41ed576`, folder `workshop/`.
Status: **proposal**. The critic (M2) reviews it before any lens code changes.

## TL;DR

| Question | Answer |
|---|---|
| What is one story? | One file, one object: **who, where, when, why, proof** |
| Name | **Story format 1.0** (`"storyFormat": "1.0"`). The old demo is "schema 1" |
| Does demo-1 convert? | **Data: yes**, 300 of 300 values. **Lens story texts: 45 features copied** into the story file |
| Does a lens play 1.0 today? | **No. Not proven.** No lens code was changed or run |
| Ops story | The example passes the gate. Lenses hard-code actor ids, so **playback is not proven** |
| Safety | Plain English, connections, module names. A build gate (schema, scan, strict loader) plus a content security policy |
| Main limit | A scan **cannot** prove text is safe. A person still reviews each story |

## Remember it: one picture, five words

```
                         ONE STORY
  WHO     actors  --- stand in --->  a place
  WHERE   places (area / network / outside > node > part)  +  links
  WHEN    stages  >  beats (type = what happens, t = seconds on the play clock)
  WHY     beat.why   place.about   lesson
  PROOF   beat.evidence   beat.finding / result   outcome
```

**Who, Where, When, Why, Proof.** The depth layers read the same object: story (`actors`, `stages`, `beats`), connections (`places`, `links`), parts (`impact`), why and fix (`why`, `about`, `lesson`, `depths`).

## 1. What demo-1 has

| Block | Content |
|---|---|
| Top | `schema: 1`, `run`, `title`, `cve`, `severity`, `goal`, `duration` (119 s) |
| `actors`, `stages` | 5 actors (name, role, color, icon); 5 stages (id, name, start, one sentence) |
| `topology` | host name, 1 network, 5 nodes, 5 links, 6 modules, 1 blast radius |
| `beats` | 18: t, actor, type, stage, from, to, title, plain, why. Some have port, module, sev, finding |

## 2. What each lens reads

X = X-ray, A = Arena, F = Film, Q = Quest, S = Storybook. From reading code and searching field names, not from a running lens.
The **Wizard lens reads no story field**: it plays its own `flows/*.js` data. `shared/player.js` reads `duration`, `stages.t`, `beats.t .type .finding .module`.

| demo-1 fields | X | A | F | Q | S |
|---|:-:|:-:|:-:|:-:|:-:|
| `title duration`, `stages.name .t`, `nodes.name .port .ip .service`, `links`, `modules.name .role .hit`, `blast.entry .reach .limit`, `beats.t .type .from .to .title .plain .why .module .finding` | x | x | x | x | x |
| `actors.name .color`, `nodes.where .note`, `blast.path`, `beats.actor` | | x | x | x | x |
| `topology.host`, `network.name .cidr` | x | x | x | x | |
| `blast.note` | x | | x | x | x |
| `stages.what` | | | x | x | x |
| `actors.role` | | x | x | | x |
| `stages.id` | x | | | x | x |
| `beats.port` | x | x | | x | |
| `cve` | | | x | | x |
| `modules.id .path` | x | | x | | |
| `beats.stage` | | | | x | x |
| `run goal` / `severity` | | | F | | S |

No lens was found that reads `schema`, `actors.icon` or `beats.sev`. They stay in 1.0.

## 3. Hard-coded in lenses, but really story data

### Texts and values the converter moves into the story

"pass" means: the value is in that lens's source file **and** at that path in converted demo-1. It does not mean a lens reads it.
`*` = another lens words the same idea differently; 1.0 keeps one wording.

| Lens | Feature: 1.0 field (values) | Proof | Feature: 1.0 field (values) | Proof |
|---|---|---|---|---|
| Quest | XP label and points per beat: `beats[].reward` (36) | pass | Badges: `beats[].badge` (15) | pass |
| Quest | "Your turn" steps: `lesson.next[]` (12) | pass | Stage icons: `stages[].icon` (5) | pass |
| Quest | Nodes lit per stage: `stages[].places` (14) | pass | "Why it matters" per node: `places.*.why` (5) | pass |
| Quest | Toast lines: `beats[].note` (4) | pass | Win card headline: `outcome.headline` (1) | pass |
| X-ray | Depth names: `depths[].name, short` (8) | pass | Depth "why" texts: `depths[].why` (4) | pass |
| X-ray | "About" text per node and module: `places.*.about` (11) | pass | Picture descriptions for screen readers: `depths[].alt` (3) | pass |
| X-ray | Layer names and notes: `places.target.layers[]` (12) | pass | Layer "about" texts: `places.target.layers[].about` (4) | pass |
| X-ray | Node captions: `places.*.caption` (5) | pass | Proof banner: `beats[].banner` (1) * | pass |
| X-ray | Moving marker word: `beats[].carry` (2) * | pass | Fix: before, after, path: `lesson.fix.*` (10) | pass |
| X-ray | "Why it matters" card: `lesson.matters` (1) * | pass | "The fix" card: `lesson.fix.text` (1) * | pass |
| X-ray | Layers of defence: `lesson.defences[]` (4) | pass | Depth follows the story: `beats[].depth` (5) | pass |
| Arena | "No direct line": `links[] blocked` (4) | pass | Scope banner: `beats[].banner` (1) * | pass |
| Arena | "Not tested" and blast label: `impact.untested, label` (2) * | pass | Clean-up banner: `beats[].banner` (1) * | pass |
| Arena | Zone phrases: `places.*.where` (3) * | pass | Practice copy lead line: `places.target.safe` (1) | pass |
| Film | Act names: `stages[].act` (5) | pass | Bug class under the proof title: `subject.label` (1) | pass |
| Film | End poster numbers and call to action: `outcome.points[], next` (9) * | pass | Lab and network "about": `places.host, docker .about` (2) * | pass |
| Film | Agent "about": `actors.*.about` (2) | pass | "Why this part is safe": `actors.*, places.* .safe` (6) | pass |
| Film | Short part names: `places.*.short` (3) | pass | Zone captions: `places.host, docker .caption` (2) | pass |
| Film | Fix steps: `lesson.fix.steps[]` (3) * | pass |  |  |
| Storybook | Comic title: `subtitle` (1) | pass | Intro line: `intro` (1) | pass |
| Storybook | Quizzes: `beats[].check` (21) | pass | End card: `outcome.text` (1) * | pass |
| Storybook | Glossary: `glossary[]` (14) | pass | Speech line per beat: `beats[].say` (18) | pass |
| Storybook | Scene stamps: `beats[].banner` (3) | pass | Parts intro line: `places.target.partsNote` (1) | pass |

### Facts with a home in 1.0 that need a lens change

| Hard-coded today | Home in 1.0 |
|---|---|
| Actor ids `runner planner worker brain target`, and which node each sits on | `actors.<id>.place`, `focus`; lens must lay out any actors, nodes and parts |
| Key times (3, 42, 46, 58, 63, 103, 114 s; each lens uses some) | beat `type`, `finding`, `depth` |
| Timeline end `119` typed in HTML (Film, Quest) | `duration` |
| Exactly 5 stages, with fixed colors | `stages[]`; lens must take any count |
| Product names, versions, address, CVE typed again | `places`, `subject` |
| Entry chain "User module, Form API, Render API" | `impact.path`, part `hit` |

**Stays in the lens:** positions, 3D shapes, camera, animation, XP levels, button labels, status lines built from state.
I listed lens strings missing from the converted story by script and read them by hand. Text built from pieces can escape that sweep, so **completeness is not proven**.

## 4. Beat types: every lens check

`type` is **required**, from a closed list of 17 words, the same words demo-1 uses. So each check below keeps working with no renaming.

| Lens file | Checks today | Effect of 1.0 |
|---|---|---|
| `shared/player.js`, `game-quest/player.js` | requests = `look probe try proof` | Same words. `outcome.points[].count: "requests"` means this rule |
| X-ray `scenes.tsx`, `story.ts` | `connect cleanup proof`; first finding, else 58 s; first `try`, else 46 s | A story with no `try` silently gets 46 s: **lens fix needed** |
| Arena `App.svelte`, `arena.ts` | requests = `look probe try` (**no** `proof`); `proof`, `cleanup` | Same words. **Pick:** the shared player rule, with `proof`; Arena changes (demo-1: 4 becomes 5) |
| Film `main.js`, `scene.js` | request count; `try proof cleanup`; first `done` and first finding, **throws** if missing | Schema requires exactly one `done` and at least one `finding: true` |
| Quest `app.js` | icon per type; `scope handoff stop done cleanup proof` | Same words |
| Storybook `app.js`, `story-panel.js` | scene and speech line per type; speech falls back to title | Same words. `beat.say` is new; today's lens ignores it |

## 5. What is missing for Ops and a factory pipeline

| Need | In 1.0 |
|---|---|
| Places other than "host, docker, outside"; neutral names | `places` with `kind` and `in`; `subject`, parts, `impact` |
| Meaning of a step | `look` read, `prepare` build, `try` act on the subject, `scope` approval or limit, `handoff` ask or pass on, `review` and `judge` checks and gates, `cleanup` tidy or roll back |
| Who said yes | actor `kind: "person"`, beat type `scope`, `result` |
| Pass, fail, waiting; a failed run | beat `result`; `outcome.result`. `finding` marks the key evidence, pass or fail; `done` means the run ended. Also a failed run marks one beat `finding: true` (the failing one) |
| Real time, long waits, parallel work | `startedAt`, `time`, `dur`, `lane` |
| Retries and loops | more beats marked `fail`; a re-entered stage gets a new stage id |
| Way back, ticket or PR, proof links | `impact.undo`, `subject`, `evidence` |

**Not in 1.0** (add when a story needs it): dependency graph, branches, cost or metrics, free attributes, several runs in one file.

## 6. Proposed v1

| Object | Required | Optional |
|---|---|---|
| top | `storyFormat id title goal duration focus actors places stages beats` | `subtitle intro startedAt subject links impact outcome lesson depths glossary` |
| actor | `name role` | `kind place color icon about safe` |
| place | `kind name` | `in short where caption note about why safe partsNote port ip cidr service software folder hit layers` |
| link, stage | `a b label` / `id name t what` | `blocked` / `act icon color places` |
| beat | `id t type stage actor from to title plain why` | `time dur lane port place result severity finding say banner note carry depth check badge reward evidence` |
| impact, outcome | `entry path reach limit` / `headline` | `note undo label untested` / `result text next points` |

`actors` and `places` are maps; their order is the drawing order. `from`, `to`, `actor` are **actor** ids (self work: `from` = `to`).
`beat.place` is the node or part that lights up. `software` names a whole node (demo-1 says "Drupal core").

**Time.** `t` and `dur` are seconds on the **play clock**, chosen by the author; `time` is the real time. Suggested mapping from logs: start at 0 and add each real gap, limited to 1 to 10 s.
Logs without timestamps: 5 s steps. Parallel beats use different `lane` values; today's player shows one current stage from `t`, so **lanes are not drawn yet**. No log converter was written.

**Gate rules the schema cannot express** (`gate.py`): every id reference exists; no `in` loop; beat and stage ids unique; stages and beats in time order, within `duration`; `beat.depth` has a depth.

**Versioning.**

| Rule | Meaning |
|---|---|
| `"MAJOR.MINOR"` text | One schema file per version. The gate **refuses a version it has no schema for** |
| Minor (1.1) | Only adds optional fields or words. An older lens **warns**, ignores unknown fields, plays an unknown type as a neutral beat |
| Major (2.0) | Rename, removal or new meaning. Ship a converter; a lens refuses a major it does not know |
| Validate before play | "No unknown fields" holds **only** because the build runs the gate. Lens warnings are not built |

## 7. Safety

A story holds **intent in plain English, connections and module names only. No code, payloads, bug lines, credentials or traffic.**

| Guard | Stops | Does not stop |
|---|---|---|
| Schema | unknown fields, `<` `>`, line breaks (also U+2028/2029), control and direction characters, empty or long text, odd links, bad `ip` `cidr` `color` | the meaning of a sentence; quote characters |
| Scan (28 patterns) | known shapes of keys, tokens, passwords with digits or symbols, shell and download commands, SQL tricks | a password made of words, a command written in words, unknown token formats, some commands (`Invoke-WebRequest`, `aws s3 cp`), a key split by a zero-width space (add it to `unsafe` in goal 2) |
| Strict loader | `story.js` that is not exactly `window.STORY = <JSON>;`, duplicate keys, NaN | anything, if the build does not run it |
| Content security policy | requests from a hostile value: image, inline handler, quote break-out, fetch, form (tested) | **script navigation (tested, gets through)**; clicked links (not tested) |
| Human review | the rest | |

**Required in every lens build** (this is the real "nothing sent out" control):

1. Story values reach the page only through `textContent` or `setAttribute`, never `innerHTML` or string-built HTML. Today Film (`main.js`) and Storybook concatenate story values.
2. This policy, with no remote source and never `'unsafe-inline'` for scripts (use hashes for inline scripts):

```text
default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'
```

3. The build runs `gate.py` on every story file and fails if it fails. Evidence links never open by themselves.

## 8. JSON Schema draft (2020-12)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:gui-factory:story:1.0",
  "title": "Story format 1.0", "$ref": "#/$defs/story",
  "$defs": {
    "id": {"type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$", "not": {"pattern": "\\s"}},
    "short": {"type": "string", "minLength": 1, "maxLength": 120, "not": {"$ref": "#/$defs/unsafe"}},
    "text": {"type": "string", "minLength": 1, "maxLength": 300, "not": {"$ref": "#/$defs/unsafe"}},
    "unsafe": {"pattern": "[<>\\u0000-\\u001f\\u007f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]"},
    "shorts": {"type": "array", "items": {"$ref": "#/$defs/short"}}, "ids": {"type": "array", "items": {"$ref": "#/$defs/id"}},
    "secs": {"type": "number", "minimum": 0, "maximum": 86400}, "port": {"type": "integer", "minimum": 0, "maximum": 65535},
    "time": {"type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?(Z|[+-]\\d{2}:\\d{2})$", "not": {"pattern": "\\s"}},
    "severity": {"enum": ["info", "low", "medium", "high", "critical"]}, "color": {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$", "not": {"pattern": "\\s"}},
    "ip": {"type": "string", "pattern": "^(((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)|[0-9a-fA-F]{0,4}(:[0-9a-fA-F]{0,4}){2,7})$", "not": {"pattern": "\\s"}},
    "cidr": {"type": "string", "pattern": "^(((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)/(3[0-2]|[12]?\\d)|[0-9a-fA-F]{0,4}(:[0-9a-fA-F]{0,4}){2,7}/(12[0-8]|1[01]\\d|[1-9]?\\d))$", "not": {"pattern": "\\s"}},
    "href": {"type": "string", "maxLength": 300, "pattern": "^(https://[A-Za-z0-9.-]+(:\\d{1,5})?(/[A-Za-z0-9._~/#-]*)?|[A-Za-z0-9_][A-Za-z0-9._~/#-]*)$", "not": {"pattern": "\\.\\.|\\s"}},
    "story": {"type": "object", "additionalProperties": false,
      "required": ["storyFormat", "id", "title", "goal", "duration", "focus", "actors", "places", "stages", "beats"],
      "properties": {
        "storyFormat": {"const": "1.0"}, "id": {"$ref": "#/$defs/id"}, "focus": {"$ref": "#/$defs/id"},
        "title": {"$ref": "#/$defs/short"}, "subtitle": {"$ref": "#/$defs/short"}, "intro": {"$ref": "#/$defs/text"}, "goal": {"$ref": "#/$defs/text"},
        "duration": {"type": "number", "exclusiveMinimum": 0, "maximum": 86400}, "startedAt": {"$ref": "#/$defs/time"},
        "subject": {"$ref": "#/$defs/subject"}, "impact": {"$ref": "#/$defs/impact"}, "outcome": {"$ref": "#/$defs/outcome"}, "lesson": {"$ref": "#/$defs/lesson"},
        "actors": {"type": "object", "minProperties": 1, "propertyNames": {"$ref": "#/$defs/id"}, "additionalProperties": {"$ref": "#/$defs/actor"}},
        "places": {"type": "object", "minProperties": 1, "propertyNames": {"$ref": "#/$defs/id"}, "additionalProperties": {"$ref": "#/$defs/place"}},
        "links": {"type": "array", "items": {"$ref": "#/$defs/link"}}, "stages": {"type": "array", "minItems": 1, "items": {"$ref": "#/$defs/stage"}},
        "beats": {"type": "array", "minItems": 1, "items": {"$ref": "#/$defs/beat"}, "allOf": [
          {"contains": {"required": ["type"], "properties": {"type": {"const": "done"}}}, "minContains": 1, "maxContains": 1},
          {"contains": {"required": ["finding"], "properties": {"finding": {"const": true}}}}]},
        "depths": {"type": "array", "minItems": 1, "maxItems": 4, "items": {"$ref": "#/$defs/depth"}}, "glossary": {"type": "array", "items": {"$ref": "#/$defs/term"}}}},
    "subject": {"type": "object", "additionalProperties": false, "required": ["kind", "ref"], "properties": {
      "kind": {"$ref": "#/$defs/id"}, "ref": {"$ref": "#/$defs/short"}, "label": {"$ref": "#/$defs/short"}, "severity": {"$ref": "#/$defs/severity"}}},
    "actor": {"type": "object", "additionalProperties": false, "required": ["name", "role"], "properties": {
      "name": {"$ref": "#/$defs/short"}, "role": {"$ref": "#/$defs/short"}, "kind": {"enum": ["person", "agent", "system"]},
      "place": {"$ref": "#/$defs/id"}, "color": {"$ref": "#/$defs/color"}, "icon": {"$ref": "#/$defs/id"},
      "about": {"$ref": "#/$defs/text"}, "safe": {"$ref": "#/$defs/text"}}},
    "place": {"type": "object", "additionalProperties": false, "required": ["kind", "name"], "properties": {
      "kind": {"enum": ["area", "network", "outside", "node", "part"]}, "name": {"$ref": "#/$defs/short"}, "in": {"$ref": "#/$defs/id"},
      "short": {"$ref": "#/$defs/short"}, "where": {"$ref": "#/$defs/short"}, "caption": {"$ref": "#/$defs/short"},
      "note": {"$ref": "#/$defs/text"}, "about": {"$ref": "#/$defs/text"}, "why": {"$ref": "#/$defs/text"}, "safe": {"$ref": "#/$defs/text"}, "partsNote": {"$ref": "#/$defs/text"},
      "port": {"oneOf": [{"$ref": "#/$defs/port"}, {"type": "null"}]}, "ip": {"$ref": "#/$defs/ip"}, "cidr": {"$ref": "#/$defs/cidr"},
      "service": {"$ref": "#/$defs/short"}, "software": {"$ref": "#/$defs/short"}, "folder": {"$ref": "#/$defs/short"}, "hit": {"enum": ["entry", "path", ""]},
      "layers": {"type": "array", "items": {"type": "object", "additionalProperties": false, "required": ["id", "name"], "properties": {
        "id": {"$ref": "#/$defs/id"}, "name": {"$ref": "#/$defs/short"}, "note": {"$ref": "#/$defs/short"}, "about": {"$ref": "#/$defs/text"}}}}}},
    "link": {"type": "object", "additionalProperties": false, "required": ["a", "b", "label"], "properties": { "a": {"$ref": "#/$defs/id"}, "b": {"$ref": "#/$defs/id"}, "label": {"$ref": "#/$defs/short"}, "blocked": {"type": "boolean"}}},
    "stage": {"type": "object", "additionalProperties": false, "required": ["id", "name", "t", "what"], "properties": {
      "id": {"$ref": "#/$defs/id"}, "name": {"$ref": "#/$defs/short"}, "t": {"$ref": "#/$defs/secs"}, "what": {"$ref": "#/$defs/text"},
      "act": {"$ref": "#/$defs/short"}, "icon": {"$ref": "#/$defs/id"}, "color": {"$ref": "#/$defs/color"}, "places": {"$ref": "#/$defs/ids"}}},
    "beat": {"type": "object", "additionalProperties": false,
      "required": ["id", "t", "type", "stage", "actor", "from", "to", "title", "plain", "why"],
      "properties": {
        "id": {"$ref": "#/$defs/id"}, "t": {"$ref": "#/$defs/secs"}, "time": {"$ref": "#/$defs/time"}, "dur": {"$ref": "#/$defs/secs"},
        "type": {"enum": ["start", "connect", "scope", "plan", "handoff", "think", "look", "probe", "prepare", "try", "proof", "record", "stop", "review", "judge", "done", "cleanup"]},
        "stage": {"$ref": "#/$defs/id"}, "lane": {"$ref": "#/$defs/id"},
        "actor": {"$ref": "#/$defs/id"}, "from": {"$ref": "#/$defs/id"}, "to": {"$ref": "#/$defs/id"}, "port": {"$ref": "#/$defs/port"}, "place": {"$ref": "#/$defs/id"},
        "title": {"$ref": "#/$defs/short"}, "plain": {"$ref": "#/$defs/text"}, "why": {"$ref": "#/$defs/text"},
        "say": {"$ref": "#/$defs/short"}, "banner": {"$ref": "#/$defs/short"}, "note": {"$ref": "#/$defs/text"}, "carry": {"$ref": "#/$defs/short"},
        "depth": {"type": "integer", "minimum": 1, "maximum": 4},
        "result": {"enum": ["ok", "fail", "wait", "skip"]}, "severity": {"$ref": "#/$defs/severity"}, "finding": {"type": "boolean"},
        "check": {"$ref": "#/$defs/check"},
        "badge": {"type": "object", "additionalProperties": false, "required": ["name"], "properties": { "name": {"$ref": "#/$defs/short"}, "desc": {"$ref": "#/$defs/text"}, "icon": {"$ref": "#/$defs/id"}}},
        "reward": {"type": "object", "additionalProperties": false, "required": ["label", "points"], "properties": { "label": {"$ref": "#/$defs/short"}, "points": {"type": "integer", "minimum": 0, "maximum": 10000}}},
        "evidence": {"type": "array", "items": {"type": "object", "additionalProperties": false, "required": ["label", "href"], "properties": { "label": {"$ref": "#/$defs/short"}, "href": {"$ref": "#/$defs/href"}}}}}},
    "check": {"type": "object", "additionalProperties": false, "required": ["q", "options", "answer"],
      "properties": {"q": {"$ref": "#/$defs/text"}, "options": {"type": "array", "minItems": 2, "maxItems": 4, "items": {"$ref": "#/$defs/short"}},
        "answer": {"type": "integer", "minimum": 0, "maximum": 3}, "yes": {"$ref": "#/$defs/text"}, "no": {"$ref": "#/$defs/text"}},
      "allOf": [
        {"if": {"properties": {"options": {"maxItems": 2}}}, "then": {"properties": {"answer": {"maximum": 1}}}},
        {"if": {"properties": {"options": {"maxItems": 3}}}, "then": {"properties": {"answer": {"maximum": 2}}}}]},
    "impact": {"type": "object", "additionalProperties": false, "required": ["entry", "path", "reach", "limit"], "properties": {
      "entry": {"$ref": "#/$defs/short"}, "path": {"$ref": "#/$defs/ids"}, "reach": {"$ref": "#/$defs/shorts"}, "limit": {"$ref": "#/$defs/text"},
      "note": {"$ref": "#/$defs/text"}, "undo": {"$ref": "#/$defs/text"}, "label": {"$ref": "#/$defs/short"}, "untested": {"$ref": "#/$defs/short"}}},
    "outcome": {"type": "object", "additionalProperties": false, "required": ["headline"], "properties": {
      "headline": {"$ref": "#/$defs/short"}, "result": {"enum": ["ok", "fail", "partial"]}, "text": {"$ref": "#/$defs/text"}, "next": {"$ref": "#/$defs/text"},
      "points": {"type": "array", "items": {"type": "object", "additionalProperties": false, "required": ["label"], "properties": {
        "label": {"$ref": "#/$defs/short"}, "value": {"$ref": "#/$defs/short"}, "count": {"enum": ["requests", "findTime"]}}}}}},
    "lesson": {"type": "object", "additionalProperties": false, "properties": {
      "matters": {"$ref": "#/$defs/text"}, "defences": {"$ref": "#/$defs/shorts"},
      "fix": {"type": "object", "additionalProperties": false, "required": ["text"], "properties": {
        "text": {"$ref": "#/$defs/text"}, "steps": {"$ref": "#/$defs/shorts"}, "before": {"$ref": "#/$defs/short"}, "after": {"$ref": "#/$defs/short"},
        "beforeNote": {"$ref": "#/$defs/text"}, "afterNote": {"$ref": "#/$defs/text"}, "chain": {"$ref": "#/$defs/shorts"}, "gate": {"$ref": "#/$defs/id"}}},
      "next": {"type": "array", "items": {"type": "object", "additionalProperties": false, "required": ["title", "plain"], "properties": {
        "title": {"$ref": "#/$defs/short"}, "plain": {"$ref": "#/$defs/text"}, "why": {"$ref": "#/$defs/text"}}}}}},
    "depth": {"type": "object", "additionalProperties": false, "required": ["name", "why"], "properties": {
      "name": {"$ref": "#/$defs/short"}, "short": {"$ref": "#/$defs/short"}, "why": {"$ref": "#/$defs/text"}, "alt": {"$ref": "#/$defs/text"}}},
    "term": {"type": "object", "additionalProperties": false, "required": ["term", "means"], "properties": { "term": {"$ref": "#/$defs/short"}, "means": {"$ref": "#/$defs/text"}, "also": {"$ref": "#/$defs/shorts"}}}
  }}
```

## 9. Mapping: demo-1 (schema 1) to 1.0

| Schema 1 | Story format 1.0 | Change |
|---|---|---|
| `schema: 1`; `run` | `storyFormat: "1.0"`; `id` | replaced; rename |
| `title goal duration`; `actors.<id>.name role color icon`; `stages[].id name t what` | same | |
| `cve`, `severity` | `subject.ref`, `subject.severity` (`kind: "cve"`) | move |
| `topology.host`; `topology.network.name .cidr` | `places.host.name` (area); `places.docker` (network) | move |
| `topology.nodes.<id>.name port ip service note`; `.where` | `places.<id>` (node); `.in` | move; rename |
| `topology.links[].a b label` | `links[]` | move |
| `topology.modules[].id name hit`; `.path .role` | `places.<id>` (part, `in: "target"`) `name hit`; `.folder .note` | move; rename |
| `topology.blast.entry reach limit note`; `.path[]` (names) | `impact.*`; `impact.path[]` (ids) | move; re-encode |
| `beats[].t actor type stage from to port title plain why finding` | same | |
| `beats[].module` (name); `.sev` | `beats[].place` (id; "Drupal core" is `target`); `.severity` | re-encode; rename |

**Added by the converter:** `focus`, `subject.kind`, beat ids `b01` to `b18`, actor places, the `outside` place and name, place `kind` and `in`, `software`, `outcome.result`, and the section 3 values.
A back-conversion returns an object equal to demo-1, so today's lenses could use it as a bridge. It drops all new fields.

## 10. Tiny non-pentest example: an Ops change

All names and values are made up.

```json
{
  "storyFormat": "1.0", "id": "ops-memory-1", "title": "Give the demo web service more memory in DEV",
  "goal": "Raise the memory safely, with a person's yes and a way back",
  "duration": 40, "startedAt": "2026-11-27T10:00:00+08:00", "focus": "web", "subject": {"kind": "change", "ref": "CHG-0001", "severity": "low"},
  "actors": {
    "agent":    {"name": "Ops agent", "role": "Checks, plans and applies", "kind": "agent", "place": "console"},
    "approver": {"name": "Ops engineer", "role": "Says yes or no", "kind": "person", "place": "chat"},
    "service":  {"name": "demo-web", "role": "The service being changed", "kind": "system", "place": "web"}
  },
  "places": {
    "tools":   {"kind": "area", "name": "Team tools"},
    "dev":     {"kind": "network", "name": "DEV account"},
    "chat":    {"kind": "node", "name": "Team chat", "in": "tools"},
    "console": {"kind": "node", "name": "Ops console", "in": "tools"},
    "web":     {"kind": "node", "name": "demo-web", "in": "dev"},
    "task":    {"kind": "part", "name": "Task definition", "in": "web", "hit": "entry"}
  },
  "links": [ {"a": "console", "b": "chat", "label": "asks for approval"},
    {"a": "console", "b": "web", "label": "read and update, DEV only"} ],
  "stages": [
    {"id": "check",   "name": "Check",   "t": 0,  "what": "Look first, then plan."},
    {"id": "approve", "name": "Approve", "t": 10, "what": "A person says yes or no."},
    {"id": "change",  "name": "Change",  "t": 20, "what": "Apply, then prove it worked."}
  ],
  "beats": [
    {"id": "b1", "t": 0, "type": "look", "stage": "check", "actor": "agent", "from": "agent", "to": "service", "place": "task",
     "title": "Reads the current setting", "plain": "The agent reads how much memory the service has now.", "why": "Know the starting point, so you can go back."},
    {"id": "b2", "t": 10, "type": "handoff", "stage": "approve", "actor": "agent", "from": "agent", "to": "approver", "result": "wait",
     "title": "Asks for a yes", "plain": "The agent shows the old value, the new value and the way back.", "why": "A person decides before anything changes."},
    {"id": "b3", "t": 15, "time": "2026-11-27T10:42:00+08:00", "type": "scope", "stage": "approve", "actor": "approver",
     "from": "approver", "to": "agent", "result": "ok", "banner": "Approved by a person",
     "title": "Approved", "plain": "The engineer says yes for DEV only.", "why": "The yes sets the limit of the change."},
    {"id": "b4", "t": 20, "type": "try", "stage": "change", "actor": "agent", "from": "agent", "to": "service", "place": "task",
     "result": "ok", "title": "Applies the change", "plain": "The agent sets the new memory value. Tasks restart one at a time.",
     "why": "A rolling restart keeps the service up.", "evidence": [{"label": "Change record", "href": "evidence/CHG-0001.md"}]},
    {"id": "b5", "t": 30, "type": "proof", "stage": "change", "actor": "agent", "from": "agent", "to": "service", "result": "ok",
     "finding": true, "title": "Healthy", "plain": "All tasks are healthy with the new value.", "why": "Done means a real readback."},
    {"id": "b6", "t": 35, "type": "done", "stage": "change", "actor": "agent", "from": "agent", "to": "approver", "result": "ok",
     "title": "Reports done", "plain": "The agent tells the engineer the result.", "why": "The person who said yes hears how it ended."}
  ],
  "impact": {"entry": "The task definition", "path": ["task"], "reach": ["demo-web in DEV"], "limit": "No other service and nothing in PROD.", "undo": "Apply the previous task definition again."},
  "outcome": {"headline": "Change done and healthy", "result": "ok"}
}
```

## 11. Other formats: borrow or not

The choices are this report's judgement. The IEEE XES standard text itself: **not checked**.

| Format | Borrow | Do not borrow, and why | Source opened |
|---|---|---|---|
| OpenTelemetry traces | Stable ids; start plus length; a result status | Spans, parents, free attributes: machine telemetry, hard to write by hand; free values weaken our safety rule | [Traces](https://opentelemetry.io/docs/concepts/signals/traces/) |
| asciinema cast v3 | Version in the file; readers ignore unknown parts; markers as chapters | Relative times are hard to edit; it records raw terminal output, which our rule bans | [asciicast v3](https://docs.asciinema.org/manual/asciicast/v3/) |
| rrweb events | Only `type` plus time | Records a web page snapshot and its changes: content, and replay depends on order | [Events](https://github.com/rrweb-io/rrweb/blob/master/docs/events.md) |
| Mermaid sequence | Participants, `from`, `to`, message | A drawing language: order, no timing, no why or proof. Possible **export** | [Sequence](https://mermaid.js.org/syntax/sequenceDiagram.html) |
| Mermaid gantt | Sections (stages), durations, milestones | Task dependencies: not needed yet | [Gantt](https://mermaid.js.org/syntax/gantt.html) |
| Mermaid flowchart | Nested subgraphs (our `in`) | No story time. Possible export | [Flowchart](https://mermaid.js.org/syntax/flowchart.html) |
| CloudEvents | `major.minor` text; ids; optional timestamp | One envelope per event repeats a lot; open extensions weaken our safety rule | [Spec](https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md) |
| XES event logs | One story is like one trace; shared meaning for key words; time with offset | XML for log analysis; no places or why. Possible export | [Site](https://www.xes-standard.org/), [Concept](https://www.xes-standard.org/concept.xesext), [Time](https://www.xes-standard.org/time.xesext) |

## 12. Proof

Run on 27 Nov 2026 in a scratch folder outside this repo. Node 26.12.1, Python 3.15.2, `jsonschema` 4.26.0, installed Chrome in headless mode.

```
node load.js demo-1.story.js > demo1.json
python convert.py demo1.json demo1.v1.json
python check.py demo1.json demo1.v1.json ops-change.story.json <workshop folder> R2-story-format.md
PASS schema is valid draft 2020-12
PASS converted demo-1 passes the gate: 18 beats; schema, references, 28 scan patterns
PASS Ops example passes the gate: 6 beats; schema, references, 28 scan patterns
PASS round trip deep-equals demo-1
PASS round trip keeps map order: actors, nodes, modules
PASS every demo-1 value survives: 300 values; 292 identical, 8 re-encoded, 0 lost []
PASS round trip notices one changed value
PASS lens texts: in the named source file and at the 1.0 path: 45 features, 268 values
PASS feature check notices damage: wrong quiz answer, dropped badge, invented text
PASS every beat has an XP reward and a speech line: 18 beats
PASS beat depth follows X-ray's time rule except 63-65 s: differs at seconds [63, 64, 65]
PASS every type word the lenses test is in the 1.0 list: 17 words in 11 files, list has 17, unknown []
INFO files that branch on type: arena-svelte/src/App.svelte (3), arena-svelte/src/arena.ts (2), cinema-three/src/main.js (5), cinema-three/src/scene.js (3), game-quest/app.js (17), game-quest/player.js (4), shared/player.js (4), story-book/app.js (2), story-book/components/story-panel.js (17), xray-react/src/scenes.tsx (3), xray-react/src/story.ts (1)
PASS demo-1 types are unchanged and listed
PASS converted demo-1 has the beats Film reads without a guard: done at [103], first finding at [58]
PASS Ops example has the beats Film reads without a guard: done at [35], first finding at [30]
PASS schema rejects bad files: 33/33 rejected []
PASS schema accepts an https and a relative link
PASS reference rules reject bad files: 8/8 rejected []
PASS scan stops known bad text: 13/13 stopped []
INFO scan limit, shown on purpose: 3/3 unwanted sentences pass the whole gate
PASS loader reads a strict story.js
PASS loader refuses anything else: 7/7 refused []
PASS all optional fields accepted
PASS old-shape shim also reads the Ops story: no crash, types kept (this does not prove a lens can play it)
PASS schema block in the report equals the tested schema
PASS Ops block in the report equals the tested Ops example
RESULT: ALL PASS

python csp_proof.py   (a test page opened from a file does what a careless lens does; a local listener counts arrivals)
browser: Google Chrome 158.0.8127.37
PASS no policy: own file:// script ran=True; requests that arrived: form, image, inline-handler, quote-attribute, script-fetch
PASS with policy: own file:// script ran=True; requests that arrived: none
INFO script navigation, no policy: arrived (not stopped)
INFO script navigation, with policy: arrived (not stopped)
RESULT: ALL PASS

reviewer's attack scripts, run on these files
probe.py unchanged (schema only): 26 cases, 19 rejected, 7 accepted
same cases through the full gate: 25 blocked, 1 may play: outcome.result fail (run-level status)
rt.py: roundtrip equal: True / ops back ok / beats have type: ['look', 'handoff', 'scope', 'try', 'proof', 'done']
```

Blocked on purpose: no `t`, no `from`/`to`, result "cancelled" (use `skip`), format 1.1, unknown field, 5 depths, place kind "service". A failed outcome is allowed.

## 13. Not checked, and open points

| Item | State |
|---|---|
| Any lens playing a 1.0 story, converted or Ops | **Not proven** |
| The five built lenses running under the policy | **Not checked** (only the test page ran) |
| Link clicks under the policy; other browsers; 1440x900 visual check of a lens | **Not checked** |
| Factory pipeline example story | Not written; section 5 is a paper check |
| Wizard filled from a story | Idea only |
| How many stages, actors or nodes a lens can draw | Not set. Needs lens tests |
| Converter and gate in the repo | Not committed; they live in the scratch folder |

Questions for the critic (M2):

1. Are the 17 type words, taken from one pentest run, enough for Ops and pipelines?
2. Should teaching extras (`check`, `badge`, `reward`, `say`, `glossary`) stay in the story, or move to a side file per lens? Here they stay, so a new story needs no lens code.
3. Is one wording per idea acceptable? Some lenses would then change their words.
