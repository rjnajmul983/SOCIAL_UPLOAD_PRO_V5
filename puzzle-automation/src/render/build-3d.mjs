import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const result = await build({
  entryPoints: [path.join(here, "character-3d.js")],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["chrome120"],
  outfile: path.join(here, "character-3d.bundle.js"),
  minify: true,
  legalComments: "none",
  sourcemap: false,
  treeShaking: true
});
console.log(`Built local Three.js character runtime: ${result.errors.length} errors`);
