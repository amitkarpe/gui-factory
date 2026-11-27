import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { writeFileSync } from "node:fs";

// Record every npm package that ends up in the bundle, for THIRD-PARTY-NOTICES (notices.mjs).
function bundled(): Plugin {
  return {
    name: "bundled-packages",
    writeBundle(o, bundle) {
      const names = new Set<string>();
      for (const c of Object.values(bundle)) if (c.type === "chunk") for (const id of Object.keys(c.modules)) {
        const m = /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(id.replace(/\\/g, "/")); if (m) names.add(m[1]);
      }
      writeFileSync((o.dir || "dist") + "/.bundled.json", JSON.stringify([...names].sort()));
    },
  };
}
export default defineConfig({ base: "./", plugins: [svelte(), bundled()], build: { target: "es2022" } });
