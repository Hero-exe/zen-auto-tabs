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
for (const file of ["manifest.json", "icon.svg", "options.html", "style.css"]) {
  await cp(`public/${file}`, `dist/${file}`);
}
await cp("LICENSE", "dist/LICENSE");
