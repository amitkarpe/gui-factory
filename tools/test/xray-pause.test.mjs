// Issue #68: on pause the X-ray stage line must be at its final state at once (a paused screen has nothing left to move; gate R6_STILL).
// A transition on the pause side of the change makes the first still, 250 ms after Space, land inside the fade. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../lenses/xray/src/style.css", import.meta.url), "utf8");
const rule = (sel) => { const m = css.match(new RegExp("(?:^|\\})\\s*" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}", "m")); return m ? m[1] : null; };

test("the stage line has no transition of its own: a paused (chrome on) line is gone at 0 ms", () => {
  const base = rule(".stage-line");
  assert.ok(base, ".stage-line rule found");
  assert.doesNotMatch(base, /transition/);
  assert.match(rule(":root.chrome .stage-line") || "", /opacity:\s*0/);
});

test("the fade-in on play is allowed, and only on the play side (chrome off)", () => {
  assert.match(rule(":root:not(.chrome) .stage-line") || "", /transition:\s*opacity/);
});
