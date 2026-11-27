import { defineConfig, type Plugin } from "vite";
import { readFileSync, existsSync, writeFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";

// Writes THIRD-PARTY-NOTICES from the build itself: every package that has a module in the bundle,
// with its name, version, licence and full licence text; and third-party.json, the same list for the gate.
function notices(): Plugin {
  return {
    name: "third-party-notices",
    generateBundle(_opts, bundle) {
      const roots = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const id of Object.keys(chunk.modules)) {
          const i = id.lastIndexOf(sep + "node_modules" + sep);
          if (i < 0) continue;
          const rest = id.slice(i + 14).split(sep);
          const name = rest[0].startsWith("@") ? rest[0] + "/" + rest[1] : rest[0];
          roots.add(id.slice(0, i + 14) + name.split("/").join(sep));
        }
      }
      // A package's own dist file can inline its dependencies (dagre inlines graphlib), so list those too.
      const nm = (dir: string) => dir.slice(0, dir.lastIndexOf(sep + "node_modules" + sep) + 14);
      for (const dir of [...roots]) {
        const deps = Object.keys(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).dependencies || {});
        for (const d of deps) { const p = join(nm(dir), ...d.split("/")); if (existsSync(p) && !roots.has(p)) roots.add(p); }
      }
      const list: { name: string; version: string; license: string }[] = [];
      const parts = ["THIRD-PARTY-NOTICES for lens X-ray Blueprint (made by the build from the bundled modules).", ""];
      for (const dir of [...roots].sort()) {
        const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
        list.push({ name: pkg.name, version: pkg.version, license: String(pkg.license) });
        const lic = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
        parts.push("=".repeat(72), `${pkg.name} ${pkg.version}  (${pkg.license})`, "=".repeat(72));
        parts.push(lic && existsSync(join(dir, lic)) ? readFileSync(join(dir, lic), "utf8").trim() : `Licence: ${pkg.license}. No licence file in the package.`, "");
      }
      const text = parts.join("\n") + "\n";
      this.emitFile({ type: "asset", fileName: "THIRD-PARTY-NOTICES", source: text });
      // The gate reads this list and checks it against the lock file and the built files.
      this.emitFile({ type: "asset", fileName: "third-party.json", source: JSON.stringify(list, null, 2) + "\n" });
      writeFileSync(new URL("./THIRD-PARTY-NOTICES", import.meta.url), text);
    },
  };
}

// Served from the repo root at /lenses/xray/dist/, so assets use relative paths.
export default defineConfig({
  base: "./",
  plugins: [notices()],
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false, modulePreload: false, rollupOptions: { external: [/^\/blocks\//] } },
});
