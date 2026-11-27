// Writes dist/THIRD-PARTY-NOTICES and dist/third-party.json from build metadata: every npm package whose code is bundled into dist.
// The module list comes from the bundler (dist/.bundled.json, written by vite.config.ts).
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
const list = JSON.parse(readFileSync("dist/.bundled.json", "utf8"));
rmSync("dist/.bundled.json");
const pkgs = [];
const out = ["THIRD-PARTY-NOTICES for lenses/arena/dist", "Generated at build time from the modules bundled by Vite (Rollup).", ""];
for (const name of list) {
  const dir = join("node_modules", name), pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const lic = ["LICENSE", "LICENSE.md", "license", "LICENSE.txt"].map((f) => join(dir, f)).find(existsSync);
  pkgs.push({ name: pkg.name, version: pkg.version, license: typeof pkg.license === "string" ? pkg.license : "UNKNOWN" });
  out.push("=".repeat(72), `${pkg.name} ${pkg.version}  (${pkg.license})`, pkg.homepage || "", "", lic ? readFileSync(lic, "utf8").trim() : "(no licence file in the package)", "");
}
// one copy ships in dist/, one sits next to the source for reviewers
for (const f of ["dist/THIRD-PARTY-NOTICES", "THIRD-PARTY-NOTICES"]) writeFileSync(f, out.join("\n") + "\n");
// the machine list the gate cross-checks (name, version, license of every bundled package)
writeFileSync("dist/third-party.json", JSON.stringify(pkgs, null, 2) + "\n");
console.log("THIRD-PARTY-NOTICES:", list.join(", ") || "(none)");
