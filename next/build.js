// Bundles the new round into next/dist. Nothing in docs/ (the live site) is touched.
import { build } from "esbuild"; import { copyFileSync, mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)); mkdirSync(at("dist"), { recursive: true }); const target = ["safari15.4", "chrome105", "firefox110"];
await Promise.all([build({ entryPoints: [at("app.js")], bundle: true, minify: !process.env.DEBUG_BUILD, target, outfile: at("dist/game.js"), legalComments: "inline" }), build({ entryPoints: [at("style.css")], bundle: true, minify: true, target, outfile: at("dist/game.css"), external: ["*.woff2"] })]);
for (const f of ["index.html", "YapCut.woff2"]) copyFileSync(at(f), at("dist/" + f)); console.log("Built the new round");
