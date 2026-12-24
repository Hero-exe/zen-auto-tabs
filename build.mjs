import { cp } from "node:fs/promises";
import { build } from "esbuild";

await build({
  entryPoints: ["src/background.ts", "src/options.ts"],
  bundle: true,
  outdir: "dist",
  target: "es2022",
  format: "iife",
  charset: "utf8",
});
await cp("public", "dist", { recursive: true });
