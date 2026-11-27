// Vite build for the Film lens. Relative base: dist/ is served from /lenses/film/dist/ at the repo root.
// The notices plugin writes THIRD-PARTY-NOTICES from the build's own module list (build metadata).
import { defineConfig } from "vite";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, sep, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
// The shared blocks live at the repo root. BLOCKS_DIR may point at a local checkout of an unmerged contract branch.
const blocks = process.env.BLOCKS_DIR || resolve(here, "../../blocks");

function notices() {
  return {
    name: "third-party-notices",
    generateBundle(_, bundle) {
      const pkgs = new Map();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const id of Object.keys(chunk.modules)) {
          const i = id.lastIndexOf(sep + "node_modules" + sep);
          if (i < 0) continue;
          const rest = id.slice(i + 14).split(sep);
          const name = rest[0].startsWith("@") ? rest[0] + "/" + rest[1] : rest[0];
          const dir = id.slice(0, i + 14) + name;
          if (!pkgs.has(name)) pkgs.set(name, dir);
        }
      }
      // Transitive packages: follow each bundled package's own dependencies in node_modules.
      const queue = [...pkgs];
      while (queue.length) {
        const [, dir] = queue.pop();
        const deps = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).dependencies || {};
        for (const d of Object.keys(deps)) {
          if (pkgs.has(d)) continue;
          const dd = [join(dir, "node_modules", d), join(dir, "..", d)].find((x) => existsSync(join(x, "package.json")));
          if (dd) { pkgs.set(d, dd); queue.push([d, dd]); }
        }
      }
      const list = [];
      let out = "THIRD-PARTY-NOTICES for the Film lens (lenses/film/dist).\n" +
        "Made at build time from the bundle's module list. Every bundled package is listed with its licence text.\n\n";
      for (const [name, dir] of [...pkgs].sort()) {
        const pj = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
        list.push({ name, version: pj.version, license: typeof pj.license === "string" ? pj.license : (pj.license && pj.license.type) || "UNKNOWN" });
        const lic = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
        out += "=".repeat(72) + "\n" + name + " " + pj.version + "\nLicence: " + pj.license + "\n" +
          (pj.homepage ? "Home: " + pj.homepage + "\n" : "") + "\n" +
          (lic && existsSync(join(dir, lic)) ? readFileSync(join(dir, lic), "utf8").trim() : "(no licence file in the package)") + "\n\n";
      }
      this.emitFile({ type: "asset", fileName: "THIRD-PARTY-NOTICES", source: out });
      this.emitFile({ type: "asset", fileName: "third-party.json", source: JSON.stringify(list, null, 2) + "\n" });
    },
  };
}

export default defineConfig({
  base: "./",
  build: { outDir: "dist", emptyOutDir: true, target: "es2022", modulePreload: { polyfill: false }, assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  resolve: { alias: { "@blocks": blocks } },
  plugins: [notices()],
});
