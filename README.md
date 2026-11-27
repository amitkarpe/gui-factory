# GUI factory

Turn any technical process into a story people can **watch, pause and explore**: no logs, no slides.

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

1. **Clone** this repo (read only for you): `git clone https://github.com/amitkarpe/gui-factory`.
2. **Write** `stories/<your-name>.story.js`: start from [`stories/ops-change.story.js`](stories/ops-change.story.js)
   (short, no security finding) or [`stories/demo-1.story.js`](stories/demo-1.story.js) (full). Fields: [docs/STORY-FORMAT.md](docs/STORY-FORMAT.md).
3. **Check** it: `cd tools && npm ci && node story-check.mjs ../stories/<your-name>.story.js` (exit 0 = valid; it also
   scans for secrets; a human still reads every text line).
4. **Play** it: from the repo root run any local static server, for example `python3 -m http.server 8000 --bind 127.0.0.1`,
   and open `http://127.0.0.1:8000/lenses/arena/dist/index.html?story=/stories/<your-name>.story.js`
   (swap `arena` for `xray` or `film`). The story must be served under `/stories/` on the same origin.
5. **Ship** it in your repo: copy `lenses/<lens>/dist/` and your story into a static site, keeping the `/stories/` path.
   Keep the lens's `THIRD-PARTY-NOTICES`. Do not change files in `dist/`.

**Rules for a story:** no secrets, real hosts or customer data (private or documentation IPs only); one line per text;
times are play-clock seconds. The checker enforces most of this; a human read is the other net.

**Stuck, or something is missing?** Open an Issue here titled `adopter: <your repo>: <question>`. Say what you tried and
what you expected. That is how this factory learns. Do not send PRs to `lenses/` or `blocks/`; the owning lane does that.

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
