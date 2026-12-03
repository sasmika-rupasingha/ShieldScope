import { resolve } from "node:path";
import { defineConfig } from "vite";

// The optional "warn me on every site" script, registered only after the user turns it on.
export default defineConfig({
  build: {
    outDir: "build",
    emptyOutDir: false,
    target: "chrome116",
    lib: {
      entry: resolve(__dirname, "src/content/guard.ts"),
      formats: ["iife"],
      name: "ShieldScopeGuard",
      fileName: () => "guard.js",
    },
  },
});
