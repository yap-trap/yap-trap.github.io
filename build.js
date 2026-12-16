import {build} from "esbuild";
import {copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync} from "node:fs";

// The host and the Critic speak from the show script, kept in show/ (not
// published). Without it, the last compiled src/cues.js is used as is.
if (existsSync("show/script.md")) {
  const {compile} = await import("./show/cues.mjs");
  const cues = compile(readFileSync("show/script.md", "utf8"));
  writeFileSync("src/cues.js", "// Built from the show script by build.js. Edit the script, not this file.\n" +
    "export const cues = " + JSON.stringify(cues) + ";\n");
}
// Recorded clips in docs/voice are used when present; anything missing is spoken live.
const recorded = existsSync("docs/voice") ? readdirSync("docs/voice").filter(f => f.endsWith(".mp3")).map(f => f.slice(0, -4)).sort() : [];
writeFileSync("src/recorded.js", "// Built by build.js from the clips in docs/voice.\nexport const recorded = new Set(" + JSON.stringify(recorded) + ");\n");

const targets = ["safari15", "chrome95", "firefox94"];
await build({
  entryPoints: ["src/app.js"], bundle: true, minify: !process.env.DEBUG_BUILD,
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
