# tools

Test tools for lenses. Nothing here ships in a page. Installed Chrome only (no browser download).

```
cd tools && npm ci
npm test                                     # unit tests: blocks/story stateAt, blocks/player clock
node gate.mjs --lens lenses/xray/dist        # the gate; exit 0 = PASS; --out gate.json for the record
node test-gate.mjs                           # proves the gate: stub lens PASS, every planted fault FAIL
node capture.mjs --name xray --path /lenses/xray/dist/index.html --story /stories/demo-1.story.js --out <folder>   # validator only
```

| File | What |
|---|---|
| `gate.mjs` | One fixed tour per story, listeners in by `addInitScript` before lens code; static checks of the lens folder |
| `test-gate.mjs` | Runs the gate on `fixtures/stub-lens` (must PASS) and each fault in `fixtures/bad-lens` (must FAIL with its code) |
| `static-checks.mjs` | CSP parser and the notices check (unit tested) |
| `sheet.mjs` | The 12-frame contact sheet, built and checked in a fresh page |
| `capture.mjs` | The validator's one capture script for old and new lenses (headed Chrome, fixed 60 s tour, 3 shots, contact sheet, video out of Git) |
| `serve.mjs` | 127.0.0.1 static server, GET and HEAD only, repo root |
| `a11y/axe.mjs` | Accessibility engine plug-in (`--a11y <name>` swaps it; contract in the file) |
| `png.mjs` | Reads screenshots for the light and dark checks |
| `url-allow.txt` | Exact URLs allowed in request places of a `dist/` (the validator reviews it) |
| `fixtures/` | Stub lens, bad lens, 3 small stories (served under `/stories/` for the self-test only) |

## The tour (each story; default demo-1, the shuffled demo-1, the Ops story)

Load in a fresh profile with a **dark OS** → 1 s → 5 s (beat hold at 1x, alive) → Space, 3 still shots, ArrowRight → the whole story at **8x**, paused and sampled every 0.7 s → **seek** to the sampled `t` values → **3 scrubs** with the slider → **depth 1-4** → **calm** → **dark** switch → **end card**. Then a reduced-motion load. At every state: `state()` and the visible Now and phase **equal** `stateAt(t)` (`textContent`, whitespace folded; "contains" is not enough), payload scan, layout and label checks; axe at every state. **Natural play, never paused:** during the first 5 s (1x) and the whole 8x run, an in-page timer reads `state().t` and the visible Now and phase in one task every 20 ms; each must equal `stateAt(t')` for a `t'` in `[t - lag, t]` (lag = 0.1 s + 0.05 s x speed: the screen may trail the clock by about two frames, never lead it). A lens that draws ahead only while playing fails `NOW` or `PHASE` here.

**Visible, not only present:** every `[data-wow="now"]` and `[data-wow="phase"]` that is shown must hold the exact text, and at least one must be shown (opacity of the element and its parents at least 0.5, text not transparent, on top at its centre by `elementFromPoint`). An invisible element with the true text next to a visible stale one fails `NOW` or `PHASE`.

**Caption in a climax anticipation:** `stateAt().now` is the climax `cause` while the anticipation runs (when the story gives one), the beat's `plain` elsewhere. The Now line must equal it at every state, including one extra paused state inside the anticipation (`anticipation`), and while playing (an old line after the switch fails as `NOW`).

**Labelled shapes (`STAGE_EMPTY`):** at every checked state (1x tour states, 8x samples, seeks, scrubs, depths, calm, dark, end card, and a paused state 0.25 s before each climax) the lens's stage element must hold at least `MIN_LABELLED` (2) labelled shapes: visible leaf elements with text (HTML or SVG), opacity 0.3 or more, **inside the first visible `[data-wow="stage"]`** (the scene only: never the header, the footer, the caption bar or the controls; the Now, phase, total, theme and calm marks are not counted). So a blank slab (0) and a lone title over an empty grid (1) fail. A scene that is mid-fade gets one second look after 450 ms. The marked stage element is Arena `.cam`, X-ray `.cam`, Film `main#stage`. Lowest seen on the five stories: Arena 2, Film 2, X-ray 4; the run record has `labelledMin` and `labelledAt` per story. The self-test plants both examples (`blank-slab`, `title-over-grid`) with the header and the caption left in place.

**Nothing sent out (blocked, not only flagged):** every request not GET to the exact served origin is aborted and fails. In the page, `WebSocket`, `EventSource` and `RTCPeerConnection` throw (every frame, hidden iframes too) and fail `WEBSOCKET`, `EVENTSOURCE`, `RTC`. A Worker has no init script, so Chrome itself is launched with a dead proxy for everything except the served origin, `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`, and a host resolver that resolves nothing. `test-gate.mjs` proves it: a local TCP listener and a UDP socket must receive nothing from the `ws-sink`, `ws-worker` and `rtc-sink` faults. Other watchers fail `sendBeacon`, form submit, `window.open`, off-origin or non-GET `fetch`/XHR, a `<link>` that is, or later becomes (rel or href changed), `preconnect`/`dns-prefetch`/`prefetch`/`preload`, CSP violation, and any navigation after load. The reduced-motion load has the same watchers. The static scan checks request places and static `import ... from "https://..."` against `url-allow.txt`.

**CSP:** `static-checks.mjs` parses every `<meta http-equiv="Content-Security-Policy">` in full (quotes, both quote styles, comments skipped). `default-src` and `form-action` are required, and every source of every directive must be `'self'`, `'none'`, `data:`, `blob:` or a keyword, nonce or hash. A host, `*`, `https:` or `'unsafe-eval'` after `'self'` fails `CSP_WEAK`. The gate also reads the CSP of the live page (a meta in `<head>`).

**Notices:** the lens build writes `dist/third-party.json`, a list of `{name, version, license}` for every package in the bundle (transitive too). The gate cross-checks that list against the lock file's production closure, the `.map` sources and `node_modules/<pkg>/` strings in the JS. Every shipped package must be in `THIRD-PARTY-NOTICES` with MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC or 0BSD (SPDX `OR` is fine, `AND` needs both). GPL, AGPL, LGPL or an unknown licence fails `NOTICES_LICENSE`; an unlisted or hidden package fails `NOTICES_INCOMPLETE`; no list fails `NOTICES_MISSING`.

**Self-test options:** `--static-only` (gate: static checks only, no browser), `--gate <file>` (test-gate: run it against a mutated copy of the gate; every mutant must turn it red).

**capture.mjs:** `sheet.mjs` builds the contact sheet in a fresh blank page and checks 12 frames, each decoding, in the 4 x 3 grid; otherwise `capture.mjs` prints `CAPTURE FAILED` and exits 1.

## Fail codes and rules

| Rule | Codes |
|---|---|
| H1 Offline | `OFFSITE_REQUEST` `URL_IN_REQUEST_PLACE` |
| H2 Clean | `CONSOLE_ERROR` |
| H3 Accessible | `A11Y` (serious or critical) |
| H4 Private | `NON_GET` `FETCH_OFFSITE` `WEBSOCKET` `EVENTSOURCE` `BEACON` `RTC` `FORM_SUBMIT` `NAVIGATION` `PRECONNECT` `WINDOW_OPEN` `CSP_MISSING` `CSP_WEAK` `CSP_VIOLATION` |
| H5 Safe screen | `PAYLOAD` |
| H6 Story-driven | `FOREIGN_TEXT` (a demo-1 sentence or name in another story's run), `STORY_LOAD` |
| contract | `CONTRACT` `STATE` `NOW` `PHASE` `SEEK_VS_PLAY` `DEPTH` |
| R1 R3 R5 R6 | `R1_FIT`; `R3_NOW_SIZE` `R3_NOW_MOVES`; `R5_DEFAULT` `R5_HOLD`; `R6_PAUSE` `R6_STILL` `R6_KEYS` `R6_SCRUB` |
| R14 R16 R17 R18 | `R14_OVERLAP` `R14_OVERFLOW` `R14_SMALL_TEXT` `STAGE_EMPTY`; `R16_LIGHT` `R16_DARK`; `R17_CALM` `R17_PREF`; `R18_ALIVE` |
| notices, fps | `NOTICES_MISSING` `NOTICES_INCOMPLETE` `NOTICES_LICENSE`; `FPS_LOW` (only with `--headed`) |

The JSON marks R7, R10-R13 as `CRITIC` and R2, R4, R8, R9, R12's cold-user trial, R15 beyond the engine and R19 as `NOT CHECKED`, never PASS.

## Honest limits

- The payload scan knows known shapes only; a person still reads the text (H5).
- `FOREIGN_TEXT` looks for demo-1 sentences and names (8+ characters with a space); a hard-coded single word or number is not caught.
- R5 hold is measured on the beats that start and end in the first 5 s at 1x; the player's unit tests cover the rest: the 1 s floor and the hold divided by speed, exactly (`npm test`).
- Headless fps means nothing: the gate reports it as NOT CHECKED unless `--headed`; the validator's `capture.mjs` gives the real median.
- `--headed` runs and the capture need an idle machine.
