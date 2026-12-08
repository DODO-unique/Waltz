import { build } from "esbuild";

await build({
  entryPoints: ["./public/src/form.jsx"],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  minify: true,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  outfile: "public/form.js",
});
