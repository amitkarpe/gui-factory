// Self-test of tools/measure.mjs in a real browser, on a fixture lens with known motion and known flashing. Run: npm run measure:selftest
// Passes only when the tool sees what the fixture is built to show. (The pure parts are in test/measure.test.mjs and test/flash.test.mjs.)
import { execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const run = (mode, what, extra = []) => {
  const dir = mkdtempSync(join(tmpdir(), "measure-st-")), out = join(dir, "r.json");
  try {
    execFileSync("node", [join(TOOLS, "measure.mjs"), "--lens", "tools/fixtures/measure-lens", "--lens-query", "mode=" + mode, "--stories", "/stories/demo-1.story.js", "--what", what, "--out", out, ...extra], { stdio: ["ignore", "ignore", "inherit"], timeout: 400000 });
    return JSON.parse(readFileSync(out, "utf8")).stories["/stories/demo-1.story.js"];
  } finally { rmSync(dir, { recursive: true, force: true }); }
};
let bad = 0;
const check = (name, ok, detail) => { console.log((ok ? "ok   " : "FAIL ") + name + (detail ? "  " + detail : "")); if (!ok) bad++; };

// Motion: still = 0%; quarter = the left quarter changes in every pair; the masked right quarter does not count: 25 / 75 = 33%.
let m = run("still", "motion", ["--runs", "1", "--stretches", "load"]).motion.load;
check("still page: motion 0%", m.median === 0, "median " + m.median);
m = run("quarter", "motion", ["--runs", "2", "--stretches", "before,load"]).motion;
for (const st of ["before", "load"]) check(`quarter flip, ${st}: about 33% (the masked quarter is left out)`, m[st].median > 28 && m[st].median < 38, `median ${m[st].median}, spread ${m[st].min}-${m[st].max}`);

// Flash: a 3 Hz strobe of the whole stage fails (3 a second), 1 Hz passes (1), a still page has none.
const fl = (mode) => run(mode, "flash", ["--speeds", "1", "--themes", "light"]).flash.find((c) => c.segment === "climax");
const s3 = fl("strobe3"), s1 = fl("strobe1"), st = fl("still");
check("3 Hz strobe: 3 general flashes, over the limit of 2", s3.valid && s3.general.worst === 3, "worst " + s3.general?.worst);
check("1 Hz strobe: 1 general flash, passes", s1.valid && s1.general.worst === 1, "worst " + s1.general?.worst);
check("still page: no flash", st.valid && st.general.worst === 0 && st.red.worst === 0, "worst " + st.general?.worst);
console.log(bad ? `${bad} FAILED` : "all passed");
process.exit(bad ? 1 : 0);
