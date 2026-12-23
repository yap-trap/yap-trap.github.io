// Bundles the game into next/dist. Add --site to also write it to docs/, which is the live website once it reaches main.
import { build } from "esbuild"; import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), target = ["safari15.4", "chrome105", "firefox110"], text = (p) => readFileSync(at(p), "utf8");
const lib = (n, f = "LICENSE") => n + "\n\n" + text(`${process.env.YAP_MODULES || findModules()}/${n}/${f}`); function findModules() { for (const p of ["../node_modules", "../../../node_modules"]) { try { readdirSync(at(p)); return p; } catch { /* a worktree borrows the main folder's */ } } throw new Error("Run npm ci first."); }
async function into(dir) {
  mkdirSync(at(dir + "/assets"), { recursive: true });
  await Promise.all([build({ entryPoints: [at("app.js")], bundle: true, minify: !process.env.DEBUG_BUILD, target, outfile: at(dir + "/game.js"), legalComments: "inline" }), build({ entryPoints: [at("style.css")], bundle: true, minify: true, target, outfile: at(dir + "/style.css"), external: ["*.woff2"] })]);
  copyFileSync(at("YapCut.woff2"), at(dir + "/YapCut.woff2")); for (const f of readdirSync(at("assets"))) copyFileSync(at("assets/" + f), at(`${dir}/assets/${f}`)); copyFileSync(at("manifest.webmanifest"), at(dir + "/manifest.webmanifest"));
  const v = (f) => createHash("sha256").update(readFileSync(at(`${dir}/${f}`))).digest("hex").slice(0, 8); // so a browser never pairs a new page with an old file
  writeFileSync(at(dir + "/index.html"), text("index.html").replace('"style.css"', `"style.css?v=${v("style.css")}"`).replace('"game.js"', `"game.js?v=${v("game.js")}"`));
  const mit = lib("peerjs"); writeFileSync(at(dir + "/credits.txt"), ["Yap Cut (lettering)\n\n" + text("YapCut-licence.txt"), ...["peerjs", "peerjs-js-binarypack", "eventemitter3", "@msgpack/msgpack", "sdp"].map((n) => lib(n)), lib("webrtc-adapter", "LICENSE.md"), "qrcode-generator\n\nCopyright (c) 2009 Kazuhiko Arase\n\n" + mit.slice(mit.indexOf("Permission is hereby granted"))].join("\n\n-------------------------------------\n\n"));
}
await into("dist"); if (process.argv.includes("--site")) await into("../docs"); console.log(process.argv.includes("--site") ? "Built the game and the website" : "Built the game");
