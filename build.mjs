import { build, context } from "esbuild";
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const watch = process.argv.includes("--watch");
const opts = {
  entryPoints: { app: "src/main.tsx" },
  bundle: true,
  outdir: "dist/assets",
  format: "esm",
  target: "es2020",
  jsx: "automatic",
  minify: !watch,
  sourcemap: watch,
  loader: { ".md": "text", ".woff": "file", ".woff2": "file", ".ttf": "file", ".svg": "file" },
  assetNames: "[name]-[hash]",
  define: { "process.env.NODE_ENV": watch ? '"development"' : '"production"' },
  logLevel: "info",
};

function copyPublic() {
  cpSync("public", "dist", { recursive: true });
}

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
copyPublic();

if (watch) {
  const ctx = await context(opts);
  await ctx.watch();
  console.log("watching…");
} else {
  await build(opts);
  console.log("built → dist/");
}
