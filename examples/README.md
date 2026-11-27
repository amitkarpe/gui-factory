# Examples

- `cloudflare-static/`: an optional static Worker starter (see its README).
- Story example (not pentest): `stories/deploy-rollback.story.js`, a release fails its health checks and an agent rolls it back. It shows the moment kit (`moment: "climax"` and `"found"`, `blocks/story/moment.mjs`). Play it with `?story=/stories/deploy-rollback.story.js`. The loader only reads `/stories/`, so the file lives there.
