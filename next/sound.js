// The big screen's sound: effects on one side, music on the other, each with its own switch. The music ducks under the big moments.
import { kit } from "./instruments.js"; import { E } from "./effects.js"; import { Band, WHERE } from "./music.js"; import { PICKS } from "./picks.js"; import { Records } from "./records.js"; import { unpack, RATE } from "./voice.js";
let ac, all, fx, song, dip, band, tape, shh,  on = true, tunes = true, clips, part = null, level = 1;
const SONG = 0.55, BIG = { thud: 0.7, chomp: 0.7, win: 2.4, yes: 0.9, no: 1, yap: 1.1, rip: 0.5 }, slide = (g, v, s = 0.12) => g && g.gain.setTargetAtTime(v, ac.currentTime, s);
export const muted = () => !on, quiet = () => !tunes; export const mute = (m) => { on = !m; slide(all, on ? 0.8 : 0, 0.03); go(); }; export const hush = (m) => { tunes = !m; go(); };
export function wake() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); const top = ac.createDynamicsCompressor(); top.threshold.value = -12; top.ratio.value = 6; top.attack.value = 0.003; top.release.value = 0.16; top.connect(ac.destination); all = ac.createGain(); all.gain.value = on ? 0.8 : 0; all.connect(top); fx = kit(ac, all);
      song = ac.createGain(); song.gain.value = SONG; dip = ac.createGain(); dip.connect(song).connect(all); const k = kit(ac, dip); band = new Band(ac, () => { const vol = ac.createGain(); vol.connect(dip); return { ...k, out: vol, vol }; }); tape = new Records(ac, dip, band); setInterval(beat, 90); go();
      if (PICKS) fetch(PICKS.file).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => (clips = b)).catch(() => { /* the built-in ones do */ });
    }
    if (ac.state === "suspended") ac.resume();
  } catch { /* silent is fine */ }
}
const beat = () => { if (ac.state === "running") band.tick(document.hidden ? 1.4 : 0.35); };
const go = () => { if (tape) tape.want(on && tunes ? part : null); }, turn = () => song && slide(song, shh ? 0 : SONG * level, shh ? 0.08 : 0.35);
// quiet, please: somebody is recording on their phone
let over; export const listen = (yes) => { shh = yes; clearTimeout(over); if (yes) over = setTimeout(() => listen(false), 9000); turn(); };
// Which screen we are on. When the paper jaws bite, the music stops with them and the next tune starts once they open.
let later; export function scene(phase, wait = 0) { const [p, l] = WHERE[phase]; clearTimeout(later); if (wait && p !== part) { part = null; go(); if (tape && on && tunes) tape.load(p).catch(() => {}); later = setTimeout(() => scene(phase), wait); return; } part = p; level = l; turn(); go(); }
// a recorded one: a different take each time, at a slightly different pitch, with a little of the room on it
let last = {}; const clip = (c, n, t) => { let i = Math.floor(Math.random() * c.takes.length); if (i === last[n]) i = (i + 1) % c.takes.length; last[n] = i; const [at, len] = c.takes[i], s = ac.createBufferSource(), g = ac.createGain(), w = ac.createGain(); s.buffer = clips; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * c.vary; w.gain.value = 0.18; s.connect(g); g.connect(fx.out); g.connect(w).connect(fx.room); s.start(t, at, len); };
export const play = (n, wait = 0) => { if (!ac || !on || ac.state !== "running") return; try { const t = ac.currentTime + 0.01 + wait / 1000; const c = clips && PICKS.cues[n]; if (c) clip(c, n, t); if (!c || c.with) E[n](fx, t); if (BIG[n]) { dip.gain.setTargetAtTime(0.4, t, 0.03); dip.gain.setTargetAtTime(1, t + BIG[n], 0.3); } } catch { /* skip it */ } };

// People's catchphrases, kept only while this page is open. say() gives back how long it talks for, or 0 if there is nothing to say.
const voices = new Map(); export const learn = (id, s) => (s ? voices.set(id, unpack(s)) : voices.delete(id)), knows = (id) => voices.has(id);
export const say = (id) => { const x = voices.get(id); if (!x || !ac || !on || ac.state !== "running") return 0; try { const t = ac.currentTime + 0.02, b = ac.createBuffer(1, x.length, RATE), s = ac.createBufferSource(), g = ac.createGain(), w = ac.createGain(), len = x.length / RATE; b.getChannelData(0).set(x); s.buffer = b; g.gain.value = 0.9; w.gain.value = 0.12; s.connect(g); g.connect(fx.out); g.connect(w).connect(fx.room); s.start(t); dip.gain.cancelScheduledValues(t); dip.gain.setTargetAtTime(0.22, t, 0.04); dip.gain.setTargetAtTime(1, t + len, 0.35); return len * 1000; } catch { return 0; } };
