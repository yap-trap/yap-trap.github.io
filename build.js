import {build} from "esbuild";
import {copyFileSync, readFileSync, writeFileSync} from "node:fs";

const targets = ["safari15", "chrome95", "firefox94"];
await build({
  entryPoints: ["src/app.js"], bundle: true, minify: true,
  target: targets, outfile: "docs/game.js", legalComments: "inline"
});
await build({
  entryPoints: ["src/style.css"], bundle: true, minify: true,
  target: targets, outfile: "docs/style.css", external: ["./assets/*"]
});

for (const [face, weight] of [["lilita-one",400],["nunito",800],["nunito",900]]) {
  copyFileSync(`node_modules/@fontsource/${face}/files/${face}-latin-${weight}-normal.woff2`,
    `docs/assets/${face}-${weight}.woff2`);
}
const notices = ["@fontsource/lilita-one", "@fontsource/nunito", "peerjs", "peerjs-js-binarypack",
  "eventemitter3", "@msgpack/msgpack", "webrtc-adapter", "sdp"].map(name =>
    name + "\n\n" + readFileSync("node_modules/" + name + (name === "webrtc-adapter" ? "/LICENSE.md" : "/LICENSE"), "utf8"));
const mit = readFileSync("node_modules/peerjs/LICENSE","utf8");
notices.push("qrcode-generator\n\nCopyright (c) 2009 Kazuhiko Arase\n\n" + mit.slice(mit.indexOf("Permission is hereby granted")));
writeFileSync("docs/credits.txt", notices.join("\n\n-------------------------------------\n\n"));
console.log("Built docs/game.js and docs/style.css");
