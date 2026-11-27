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
| `capture.mjs` | The validator's one capture script for old and new lenses (headed Chrome, fixed 60 s tour, 3 shots, contact sheet, video out of Git) |
| `serve.mjs` | 127.0.0.1 static server, GET and HEAD only, repo root |
| `a11y/axe.mjs` | Accessibility engine plug-in (`--a11y <name>` swaps it; contract in the file) |
| `png.mjs` | Reads screenshots for the light and dark checks |
| `url-allow.txt` | Exact URLs allowed in request places of a `dist/` (the validator reviews it) |
| `fixtures/` | Stub lens, bad lens, 3 small stories (served under `/stories/` for the self-test only) |

## The tour (each story; default demo-1, the shuffled demo-1, the Ops story)

Load in a fresh profile with a **dark OS** → 1 s → 5 s (beat hold at 1x, alive) → Space, 3 still shots, ArrowRight → the whole story at **8x**, paused and sampled every 0.7 s → **seek** to the sampled `t` values → **3 scrubs** with the slider → **depth 1-4** → **calm** → **dark** switch → **end card**. Then a reduced-motion load. At every state: `state()` and the visible Now and phase **equal** `stateAt(t)` (`textContent`, whitespace folded; "contains" is not enough), payload scan, layout and label checks; axe at most states. **Natural play, never paused:** during the first 5 s (1x) and the whole 8x run, an in-page timer reads `state().t` and the visible Now and phase in one task every 20 ms; each must equal `stateAt(t')` for a `t'` in `[t - lag, t]` (lag = 0.1 s + 0.05 s x speed: the screen may trail the clock by about two frames, never lead it). A lens that draws ahead only while playing fails `NOW` or `PHASE` here.

**Nothing sent out:** every request not GET to the exact served origin is aborted and fails; init-script watchers fail any WebSocket, EventSource, `sendBeacon`, `RTCPeerConnection`, form submit, `window.open`, off-origin or non-GET `fetch`/XHR, off-origin `preconnect`/`dns-prefetch`/`prefetch`/`preload` link, CSP violation, and any navigation after load; Chrome's host resolver resolves nothing; the static scan checks request places in the folder against `url-allow.txt`; `index.html` needs a CSP meta tag with `default-src` and no remote source.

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
| R14 R16 R17 R18 | `R14_OVERLAP` `R14_OVERFLOW` `R14_SMALL_TEXT`; `R16_LIGHT` `R16_DARK`; `R17_CALM` `R17_PREF`; `R18_ALIVE` |
| notices, fps | `NOTICES_MISSING` `NOTICES_INCOMPLETE`; `FPS_LOW` (only with `--headed`) |

The JSON marks R7, R10-R13 as `CRITIC` and R2, R4, R8, R9, R12's cold-user trial, R15 beyond the engine and R19 as `NOT CHECKED`, never PASS.

## Honest limits

- The payload scan knows known shapes only; a person still reads the text (H5).
- `FOREIGN_TEXT` looks for demo-1 sentences and names (8+ characters with a space); a hard-coded single word or number is not caught.
- R5 hold is measured on the beats that start and end in the first 5 s at 1x; the player's unit tests cover the rest: the 2 s floor and the hold divided by speed, exactly (`npm test`).
- Headless fps means nothing: the gate reports it as NOT CHECKED unless `--headed`; the validator's `capture.mjs` gives the real median.
- `--headed` runs and the capture need an idle machine.
