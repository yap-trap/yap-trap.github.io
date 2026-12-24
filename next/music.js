// The game's music: one little band, with its own tune for each part of the night. It is played live, so it never loops the same way twice, and changes part on the beat.
import { I } from "./instruments.js";
export const BEAT = 60 / 102; const SWING = 0.62, NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => NAMES[n[0]] + (n[1] === "#" ? 1 : n[1] === "b" ? -1 : 0) + 12 * (Number(n.at(-1)) + 1);
const CH = { F: "F2 A3 C4 D4", F2: "F2 A3 C4 G4", D7: "D3 F#3 C4 E4", Gm: "G2 Bb3 D4 F4", C7: "C3 Bb3 D4 E4", Dm: "D3 F3 A3 C4", Bb: "Bb2 F3 G3 D4", A7: "A2 G3 C#4 E4", G7: "G2 F3 B3 D4", Am: "A2 G3 C4 E4", Eb: "Eb3 G3 Bb3 C4" };
const chord = Object.fromEntries(Object.entries(CH).map(([k, v]) => [k, v.split(" ").map(midi)]));
// Eight half-beats to a bar. In a tune, a dot is a rest. In a bass line, 1 is the chord's note, 5 the fifth, 8 the octave, 3 the third. In a rhythm, x is loud and o is soft.
const P = (o) => ({ ...o, chords: o.chords.split(" "), tunes: o.tunes.map((t) => t.split("|").map((b) => b.trim().split(/\s+/))) }), REST = " . . . . . . . . ", quiet = (n) => Array(n).fill(REST).join("|");
export const PARTS = {
  // waiting for everyone: an easy stroll
  lobby: P({ chords: "F D7 Gm C7 F D7 C7 F", bass: ["1...5...", "1...5..3"], comp: "..x...xo", by: "pluck", lead: "marimba", v: 0.2, snap: "..x...x.", shake: "x.oxx.ox", kick: "x...o...", tunes: [
    "A4 . C5 . D5 C5 . A4 | F#4 . A4 . C5 . . . | G4 . Bb4 . D5 Bb4 . G4 | E4 . G4 . Bb4 . . . | A4 . C5 . D5 C5 . F5 | . D5 . C5 A4 . F#4 . | G4 . Bb4 . A4 . G4 . | F4 . . . . . . .", quiet(8),
    ". . . C5 . C5 A4 . | . . . . A4 . C5 . | . . . D5 . D5 Bb4 . | . . . . G4 . E4 . | . . . C5 . C5 F5 . | . . D5 . . . C5 . | Bb4 A4 G4 . E4 . G4 . | F4 . . . . . . .", quiet(4) + "| C5 . A4 . F4 . . . | . . . . . . . . | D5 . Bb4 . G4 . E4 . | F4 . . . . . . ."] }),
  // writing your own answers: up to something
  confess: P({ chords: "Dm Dm G7 G7 Bb A7 Dm A7", bass: ["1..5..8.", "1..5.3.."], comp: "....x...", by: "pluck", lead: "pluck", v: 0.2, wood: "x..o..x.", shake: "..o...o.", tunes: [
    "D4 . F4 . A4 . . G#4 | A4 . . . . . . . | B4 . D5 . B4 . G4 . | F4 . . . . . . . | Bb4 . A4 . F4 . D4 . | C#4 . E4 . G4 . . . | F4 . E4 . D4 . . . |" + REST, quiet(8), ". . . . D5 . C5 . | A4 . . . . . . . | . . . . D5 . B4 . | G4 . . . . . . . | D5 . . Bb4 . . F4 . | E4 . G4 . C#5 . . . | D5 . . . . . . . |" + REST, quiet(8)] }),
  // writing about each other: room to think
  write: P({ chords: "Gm C7 F2 F Gm C7 Am D7", bass: ["1.......", "1.....5."], pad: 0.03, roll: "kalimba", v: 0.14, lead: "kalimba", shake: "x.o.x.o.", tunes: [quiet(8), ". . D5 . . . F5 . | E5 . . . . . . . | . . C5 . . . E5 . | D5 . . . . . . . | . . D5 . . . Bb4 . | G4 . . . . . . . | . . C5 . . . G4 . | F#4 . . . . . . .", quiet(8)] }),
  // which one is true? tiptoes
  fake: P({ chords: "Dm Dm Gm A7 Dm Bb Gm A7", bass: ["1.5.8.5.", "1.5.3.5."], bv: 0.8, wood: "x.o.x.o.", v: 0.15, lead: "marimba", comp: "......o.", by: "pluck", tunes: [quiet(8), "A4 . . . G#4 . . . | A4 . . . . . . . | Bb4 . . . A4 . . . | G4 . . . . . . . | F4 . . . E4 . . . | D4 . . . . . . . | G4 . . . Bb4 . . . | A4 . . . . . . ."] }),
  // drawing and guessing: a wind-up toy
  scale: P({ chords: "F2 Bb F2 C7 Am Bb Gm C7", bass: ["1...5...", "1...8.5."], comp: "..x...x.", by: "marimba", v: 0.17, lead: "kalimba", shake: "o.x.o.x.", wood: "....o..o", tunes: [
    "A5 . F5 . C5 . F5 . | D5 . F5 . Bb5 . . . | A5 . F5 . C5 . E5 . | G5 . . . . . . . | C5 . E5 . G5 . E5 . | F5 . D5 . Bb4 . . . | D5 . G5 . F5 . D5 . | E5 . . . . . . .", quiet(8), quiet(2) + "| F5 G5 A5 . F5 . . . | E5 . G5 . . . . . |" + quiet(2) + "| D5 E5 F5 . D5 . . . | C5 . E5 . . . . ."] }),
  // out of context: a very small, very silly parade
  ooc: P({ chords: "F F C7 C7 Gm C7 F F", tuba: ["1...5...", "1...5.3."], comp: "..x...x.", by: "pluck", v: 0.07, lead: "reed", kick: "x...x...", brush: "..x...x.", tunes: [
    "C5 . A4 . F4 . A4 . | C5 . C5 D5 C5 . . . | Bb4 . G4 . E4 . G4 . | Bb4 . Bb4 C5 Bb4 . . . | D5 . Bb4 . G4 . Bb4 . | E5 . D5 . C5 . Bb4 . | A4 . C5 . F5 . E5 . | F5 . . . . . . .", quiet(8), quiet(1) + "| . . . . C5 B4 C5 . |" + quiet(1) + "| . . . . Bb4 A4 Bb4 . |" + quiet(1) + "| . . . . E4 F4 G4 . | A4 . . . F4 . . . |" + REST] }),
  // the trap: something is down there
  trap: P({ chords: "Dm Dm Bb A7 Dm Dm Eb A7", bass: ["1..1..5.", "1..1.8.."], tom: "x..x..o.", v: 0.17, lead: "marimba", shake: "xoxoxoxo", pad: 0.022, tunes: [
    "D4 . F4 D4 . A4 . F4 | D4 . F4 D4 . G4 F4 . | D4 . F4 D4 . Bb4 . F4 | C#4 . E4 C#4 . G4 E4 . | D4 . F4 D4 . A4 . F4 | D4 . F4 D4 . C5 A4 . | Eb4 . G4 Eb4 . Bb4 . G4 | A4 . . . . . . .", quiet(8)] }),
  // who won: everybody back in, with bells on
  end: P({ chords: "F Bb F C7 F Bb C7 F", bass: ["1.5.8.5.", "1.3.5.8."], comp: "..x.x.xo", by: "pluck", pad: 0.028, v: 0.2, lead: "marimba", snap: "..x...x.", shake: "xoxoxoxo", kick: "x...x...", tunes: [
    "C5 . F5 . A5 . F5 . | G5 F5 . D5 . . . . | C5 . F5 . A5 . F5 . | G5 . . . E5 . . . | C5 . F5 . A5 . C6 . | Bb5 . G5 . F5 . D5 . | E5 . G5 . Bb5 . G5 . | F5 . . . . . . .", quiet(4) + "| A5 . . F5 . . C5 . | D5 . . F5 . . . . | G5 . . E5 . . Bb4 . | A4 . . . . . . ."] }),
};
// Which tune each screen gets, and how loud. It drops right back whenever there is something to read out or laugh at.
export const WHERE = { lobby: ["lobby", 1], opened: ["confess", 0.45], confess: ["confess", 0.9], write: ["write", 1], vote: ["fake", 1], reveal: ["fake", 0.4], score: ["lobby", 0.8], rate: ["scale", 0.85], sketch: ["scale", 1], place: ["scale", 0.8], land: ["scale", 0.35], deal: ["ooc", 0.9], funny: ["ooc", 0.6], laugh: ["ooc", 0.35], board: ["trap", 0.9], tell: ["trap", 0.8], tap: ["trap", 0.8], caught: ["trap", 0.35], snap: ["trap", 0.5], end: ["end", 1] };
const STEP = { 1: 0, 3: null, 5: 7, 8: 12 }, loud = { x: 1, o: 0.45 };
export const when = (s) => (Math.floor(s / 2) + (s % 2 ? SWING : 0)) * BEAT; // the off-beats lean back a little
// play half-beat s of bar n
export function step(k, name, n, s, t) {
  const p = PARTS[name], bars = p.chords.length, c = chord[p.chords[n % bars]], round = Math.floor(n / bars), hum = () => 0.88 + Math.random() * 0.2, line = (l) => l?.[(n + round) % l.length][s], hit = (r) => loud[r?.[s]];
  const low = (f, l) => { const b = line(l); if (!b || b === ".") return; const third = [3, 4].map((i) => c[0] + i).find((m) => c.some((x) => (x - m) % 12 === 0)) ?? c[0]; let m = b === "3" ? third : c[0] + STEP[b]; while (m > 53) m -= 12; f(k, t, m, 0.3 * (p.bv || 1) * hum()); };
  low(I.bass, p.bass); low((...a) => I.tuba(a[0], a[1], a[2], a[3] * 0.6), p.tuba);
  if (hit(p.comp)) c.slice(1).forEach((m, i) => I[p.by](k, t + i * 0.012, m, 0.075 * hit(p.comp) * hum(), [-0.35, 0, 0.35][i]));
  if (p.roll && !(s % 2 && round % 2)) { const a = [c[1], c[2], c[3], c[1] + 12]; I[p.roll](k, t, a[[0, 1, 2, 3, 2, 1, 3, 2][s]] + 12, 0.07 * hum() * (s % 4 ? 0.75 : 1), s % 2 ? 0.4 : -0.4); }
  if (p.pad && s === 0) c.slice(1).forEach((m, i) => I.pad(k, t, m, p.pad, [-0.5, 0.2, 0.5][i], BEAT * 4.2));
  const m = p.tunes[round % p.tunes.length][n % bars][s]; if (m !== ".") I[p.lead](k, t, midi(m), p.v * hum(), 0.1);
  const h = (r, f, v) => { const l = hit(r); if (l) f(k, t, v * l * hum()); }; h(p.shake, I.shake, 0.05); h(p.brush, I.brush, 0.07); h(p.kick, I.kick, 0.24); h(p.snap, I.snap, 0.11); if (hit(p.wood)) I.wood(k, t, 0.07 * hit(p.wood) * hum(), s % 4 === 0); if (hit(p.tom)) I.tom(k, t, [38, 38, 38, 41, 38, 38, 45, 38][s], 0.2 * hit(p.tom) * hum());
}
// Plays a part until it is told about another one. bus() gives each part its own volume, so the old one can fade under the new one.
export class Band {
  constructor(ac, bus) { this.ac = ac; this.bus = bus; this.name = null; }
  want(name, now = this.ac.currentTime) {
    if (name === this.name) return; const old = this.k; if (old) { old.vol.gain.setTargetAtTime(0, now + 0.05, 0.28); setTimeout(() => old.vol.disconnect(), 3500); }
    this.name = name; if (!name) { this.k = null; return; } this.k = this.bus(); this.k.vol.gain.setValueAtTime(0.0001, now); this.k.vol.gain.setTargetAtTime(1, now + 0.05, this.zero === undefined ? 0.9 : 0.1);
    const b = this.zero === undefined ? 0 : Math.ceil((now + 0.08 - this.zero) / BEAT); this.zero = this.zero === undefined ? now + 0.12 : this.zero + b * BEAT; this.i = 0; // the new part comes in on the next beat
  }
  tick(ahead) { if (!this.k) return; const now = this.ac.currentTime; for (;;) { const n = Math.floor(this.i / 8), t = this.zero + n * 4 * BEAT + when(this.i % 8); if (t > now + ahead) return; if (t > now - 0.03) step(this.k, this.name, n, this.i % 8, Math.max(t, now)); this.i++; } }
}
