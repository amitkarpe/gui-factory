# GUI factory

Turn any technical process into a story people can **watch, pause and explore**: no logs, no slides.

![Film lens playing the "more memory in DEV" story: step 5 of 7, with play, speed and four depths](lenses/film/shots/final-ops.jpg)

## Try it in 2 minutes

You need Python 3 and a browser. Nothing is installed and nothing is sent out.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/lenses/arena/dist/index.html?story=/stories/ops-change.story.js`.
Swap `arena` for `xray`, or for `film` (3D, needs a GPU; the picture above), to see the same story in another lens.
Press play, change the speed, then go deeper.

## What it shows

- **One story file, three players.** A process is written once as data. No lens code changes per story.
- **A gate, not an opinion.** One script proves a lens works offline, sends nothing out, has 0 console errors and
  0 serious accessibility issues ([tools/README.md](tools/README.md)).
- **Built by a small team of AI agents** with a written intent, a policy, review rounds and proof pages
  ([docs/proof/](docs/proof/)). Scores and misses are recorded as they are, including where the Film lens fell short.

## Vision

Interns, junior engineers, Ops and test engineers cannot learn a complex process from logs. A GUI that shows what is
happening **now**, and lets the viewer go **deeper and deeper**, makes it easy to learn and easy to demo. This repository
is the one home for that skill, as the video factory is for films. Why and what in the owner's words: [INTENT.md](INTENT.md).

## How it works: one story, many lenses

```
your process  ->  one story file (data, no code)  ->  any lens plays it
                  stories/<name>.story.js             X-ray | Arena | Film
```

- **Story file:** who did what, where, when, why, and the proof. One strict, versioned format: [docs/STORY-FORMAT.md](docs/STORY-FORMAT.md).
- **Lens:** a player for any story. Same controls in every lens: play, pause, speed (1x to 8x), step, scrubber, keys,
  a "Now" line, **4 depths** (Story, Connections, Parts, Why it matters) and **Calm** mode (less motion).
- **Gate:** one script proves a lens is offline, sends nothing out, has 0 console errors and 0 serious accessibility issues.

| Lens | Best for | Tech | Weight (JS gz) | GPU |
|---|---|---|---|---|
| 🩻 X-ray Blueprint | Docs, audits, explaining a change | SVG + text, plain TypeScript | 27 KB | No |
| 🏟️ Live Arena | Dashboards, team demos, live status | SVG, Svelte 5 | 40 KB | No |
| 🎬 Cinema (Film) | Showcase, intros, wow moments | WebGL 3D, three.js | 156 KB | Yes |

## Use it from another project (for example, a Nextflow factory)

You write **one story file**. You write no lens code.

1. **Clone** this repo (read only for you; it is private): `gh repo clone amitkarpe/gui-factory`.
2. **Write** `stories/<your-name>.story.js`. Copy [`stories/nextflow-run.story.js`](stories/nextflow-run.story.js)
   (a pipeline run: 4 actors, 3 steps, one retry, no security finding) and change it. The full example is
   [`stories/demo-1.story.js`](stories/demo-1.story.js). Fields and allowed values: [docs/STORY-FORMAT.md](docs/STORY-FORMAT.md).
   - The big **Now** line is `beat.plain`; `beat.title` is the short step name.
   - `from` and `to` different = a message between two actors; `beat.place` lights that node or part; a part shows only
     with `kind: "part"` and `in` = its node.
   - No `finding` and no `done` beat is fine: the lens hides that panel.
3. **Check** it: `cd tools && npm ci && node story-check.mjs ../stories/<your-name>.story.js` (exit 0 = valid; it also
   scans for secrets; a human still reads every text line). An `ENUM` error: see "Allowed values" in STORY-FORMAT.
   Needs Node (tested with 26) and, for step 4's check, Google Chrome installed.
4. **Play** it: from the repo root run any local static server, for example `python3 -m http.server 8000 --bind 127.0.0.1`,
   and open `http://127.0.0.1:8000/lenses/arena/dist/index.html?story=/stories/<your-name>.story.js`
   (swap `arena` for `xray` or `film`). The story must be served under `/stories/` on the same origin.
   **Check it with no window** (headless, about 30 s): from `tools/`, run
   `node gate.mjs --lens lenses/arena/dist --stories /stories/<your-name>.story.js` (`--lens` is a path from the repo
   root; exit 0 = PASS: 0 console errors, nothing sent out, accessibility clean).
   **To keep it running**, use the shared front door: register it with local-hub
   (`register.py add <factory> <app> <port>`, port from your factory's block) and open `http://<app>.<factory>.localhost/`
   (Agent OS `tools/LOCALHOST.md`).
5. **Ship** it in your repo: copy `lenses/<lens>/dist/` and your story into a static site, keeping the `/stories/` path.
   Keep the lens's `THIRD-PARTY-NOTICES`. Do not change files in `dist/`. Keep your story in **your** repo.
   Local or your tailnet only. Anything a person outside can open is **public** and needs Amit's own yes first
   (Agent OS `services/cloudflare/CLOUDFLARE.md`).

**Rules for a story:** no secrets, real hosts or customer data. IPs only from private ranges (10.x, 172.16-31.x,
192.168.x) or documentation ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24). One line per text. Times are
play-clock seconds. The checker enforces most of this; a human read is the other net.

**Stuck, or something is missing?** Open an Issue here with the label `adopter`, titled
`adopter: <your repo>: <question>`. Say what you tried, what you expected and what you saw. The GUI factory manager
answers on the Issue. Do not push or send PRs here; that is how this factory learns and stays safe.

## Patterns we follow

- **4 depths**: like the [C4 model](https://c4model.com) (context, containers, components, code).
- **Overview first, zoom, details on demand**: Shneiderman's information-seeking mantra (1996).
- **Calm mode**: WCAG 2.3.3 "Animation from Interactions" and the CSS `prefers-reduced-motion` setting.
- Videos (search the title): Simon Brown, "Visualising software architecture with the C4 model"; Bret Victor, "Inventing on Principle".

## Repository map

| Path | What |
|---|---|
| `stories/` | Story files (`test/` holds test variants) |
| `schema/` | The frozen story schema (1.0) |
| `lenses/<name>/` | One lens each: source, `dist/` (the built player), README, SCORE |
| `blocks/` | Shared code: story loader, `stateAt(t)`, player controls |
| `tools/` | Story checker, the gate, capture, tests ([tools/README.md](tools/README.md)) |
| `docs/` | Story format, research, lifecycle |

For agents: start at [AGENTS.md](AGENTS.md). Authority: [POLICY.md](POLICY.md). Live work: [GOALS.md](GOALS.md).

## Licence

Apache License 2.0. See [LICENSE](LICENSE). Each lens keeps its own `THIRD-PARTY-NOTICES`.
