// Cuts recorded sounds into the one file the game loads. The folder holds the recordings and cuts.json, which says which moments of which recording to use.
// node pick.mjs <folder>      node pick.mjs --none goes back to the sounds the game makes itself
import { spawnSync } from "node:child_process"; import { createHash } from "node:crypto"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), RATE = 44100, head = fs.readFileSync(at("picks.js"), "utf8").split("\n")[0], save = (v) => fs.writeFileSync(at("picks.js"), `${head}\nexport const PICKS = ${JSON.stringify(v)};\n`), dir = process.argv[2];
if (dir === "--none") { save(null); fs.rmSync(at("assets/sounds.mp3"), { force: true }); console.log("Back to the built-in sounds"); process.exit(); } if (!dir) { console.log("Which folder?"); process.exit(1); }
const ff = (args, input) => { const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { input, maxBuffer: 1 << 29 }); if (r.error || r.status) throw new Error(r.error ? "ffmpeg isn't installed" : String(r.stderr)); return r.stdout; };
const plan = JSON.parse(fs.readFileSync(path.join(dir, "cuts.json"), "utf8")), gap = new Float32Array(RATE * 0.12), all = [gap], cues = {}; let t = gap.length;
for (const [n, p] of Object.entries(plan)) {
  const f = fs.readdirSync(dir).find((x) => x.includes(p.file) && x !== "cuts.json"); if (!f) throw new Error("No recording called " + p.file);
  const raw = ff(["-i", path.join(dir, f), "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"]), a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3))), up = 2 ** ((p.up || 0) / 12); cues[n] = { takes: [], vary: p.vary ?? 0.06, ...(p.with ? { with: true } : {}) };
  const cuts = p.takes.map(([s, e]) => {
    const from = a.slice(s * RATE, e * RATE), full = Float32Array.from({ length: Math.floor(from.length / up) }, (_, i) => { const x = i * up, j = Math.floor(x); return from[j] + ((from[j + 1] ?? 0) - from[j]) * (x - j); }), top = full.reduce((m, x) => Math.max(m, Math.abs(x)), 0); if (top < 0.005) throw new Error(`${n} has a silent take at ${s}`);
    const c = p.tight ? full.slice(Math.max(0, full.findIndex((x) => Math.abs(x) > top * 0.2) - RATE * 0.012)) : full; let loud = 0; for (let i = 0; i < c.length; i += 1102) { let e = 0; for (const x of c.subarray(i, i + 2205)) e += x * x; loud = Math.max(loud, e); } return { c, top, loud: Math.sqrt(loud / 2205) }; // tight: the hit lands the moment it is asked for
  }), mid = cuts.map((q) => q.loud / q.top).sort((x, y) => x - y)[cuts.length >> 1];
  for (const { c, top, loud } of cuts) { // every take ends up about as loud as the middle one
    const g = Math.min(0.92 / top, (p.loud * mid) / loud), out = Math.min(RATE * 0.12, c.length / 4); for (let i = 0; i < c.length; i++) c[i] *= g * Math.min(1, i / 90) * Math.min(1, (c.length - i) / out);
    cues[n].takes.push([+(t / RATE).toFixed(3), +(c.length / RATE).toFixed(3)]); all.push(c, gap); t += c.length + gap.length;
  } console.log(n.padEnd(6), p.takes.length, "x", f);
}
const whole = new Float32Array(t); let o = 0; for (const c of all) { whole.set(c, o); o += c.length; }
const tmp = path.join(os.tmpdir(), `yap-${process.pid}.mp3`); ff(["-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-b:a", "112k", tmp], Buffer.from(whole.buffer)); const mp3 = fs.readFileSync(tmp); fs.rmSync(tmp); fs.writeFileSync(at("assets/sounds.mp3"), mp3);
save({ file: "assets/sounds.mp3?v=" + createHash("sha256").update(mp3).digest("hex").slice(0, 8), cues }); console.log(`${(t / RATE).toFixed(1)} seconds, ${Math.round(mp3.length / 1024)} KB`);
