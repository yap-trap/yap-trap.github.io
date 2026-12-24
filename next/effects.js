// Paper, scissors and mumbling. Each one comes out a little different every time, so a pile of slaps doesn't sound like a machine.
import { note, puff, hz, I } from "./instruments.js";
const r = (a, b) => a + Math.random() * (b - a), VOWEL = [[730, 1090], [530, 1840], [300, 2300], [570, 850], [440, 1020], [640, 1200]];
const crumbs = (k, t, len, n, f0, f1, v) => { for (let i = 0; i < n; i++) { const x = i / n, f = f0 + (f1 - f0) * x; puff(k, t + x * len + r(0, len / n), r(0.012, 0.035), f * r(0.8, 1.3), f * r(0.6, 1.1), v * r(0.4, 1), { q: 1.6, pan: r(-0.3, 0.3) }); } };
function mumble(k, t, f, len, v) { // a buzzy little throat through a moving mouth
  const { ac } = k, a = VOWEL[Math.floor(Math.random() * VOWEL.length)], b = VOWEL[Math.floor(Math.random() * VOWEL.length)], o = ac.createOscillator(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * r(0.8, 1.35), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.018); g.gain.setValueAtTime(v, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len); [0, 1].forEach((i) => { const q = ac.createBiquadFilter(), m = ac.createGain(); q.type = "bandpass"; q.Q.value = 5 + i * 3; q.frequency.setValueAtTime(a[i], t); q.frequency.linearRampToValueAtTime(b[i], t + len); m.gain.value = i ? 1.1 : 1.8; o.connect(q).connect(m).connect(g); });
  g.connect(k.out); const s = ac.createGain(); s.gain.value = 0.2; g.connect(s).connect(k.room); o.start(t); o.stop(t + len + 0.02);
}
let tock = 0;
export const E = {
  pop(k, t) { const f = r(330, 470); note(k, t, f, 0.1, 0.42, { to: f * 2.1, glide: 0.06 }); puff(k, t, 0.018, 3200, 1800, 0.35); },
  slap(k, t) { const p = r(0.85, 1.2); puff(k, t, 0.02, 5200 * p, 3000 * p, 0.8, { q: 0.7 }); puff(k, t + 0.003, 0.085, 1500 * p, 420 * p, 0.9, { q: 0.8, wet: 0.25 }); note(k, t, 185 * p, 0.12, 0.55, { to: 72, glide: 0.07 }); crumbs(k, t + 0.05, 0.1, 4, 4200, 2600, 0.12); },
  thud(k, t, v = 0.9) { note(k, t, 128, 0.5, v, { to: 40, glide: 0.13, wet: 0.2 }); note(k, t, 256, 0.12, 0.3, { to: 90 }); puff(k, t, 0.12, 900, 160, v, { q: 0.7, wet: 0.35 }); crumbs(k, t + 0.07, 0.22, 7, 3600, 1800, 0.16); },
  rip(k, t) { const len = r(0.34, 0.44); puff(k, t, len, 1500, 4600, 0.4, { a: len * 0.5, q: 0.6, wet: 0.2 }); crumbs(k, t, len, 30, 1600, 5200, 0.75); puff(k, t + len, 0.05, 5200, 2400, 0.55); },
  chomp(k, t) { I.wood(k, t, 0.4, 0); I.wood(k, t + 0.012, 0.3, 1); E.thud(k, t, 0.75); crumbs(k, t + 0.03, 0.2, 14, 2600, 1100, 0.55); },
  tick(k, t) { I.wood(k, t, 0.34, tock++ % 2); },
  swish(k, t) { puff(k, t, 0.24, 600, 3400, 0.85, { a: 0.1, q: 0.9, pan: r(-0.4, 0.4), wet: 0.2 }); crumbs(k, t + 0.06, 0.14, 5, 5200, 3800, 0.07); },
  yes(k, t) { [72, 77, 81, 84].forEach((m, i) => I.marimba(k, t + i * 0.075, m, 0.34, i * 0.15 - 0.2)); I.pluck(k, t + 0.225, 65, 0.3, 0); I.shake(k, t + 0.225, 0.2); I.shake(k, t + 0.3, 0.3); },
  no(k, t) { [[61, 0.2], [60, 0.2], [58, 0.5]].forEach(([m, l], i) => note(k, t + i * 0.2, hz(m), l, 0.26, { type: "sawtooth", to: hz(m) * (i > 1 ? 0.84 : 0.97), a: 0.025, hold: 0.7, cut: 700, cutTo: 420, wob: i > 1 ? [6, 0.02] : null, wet: 0.3 })); },
  yap(k, t) { let x = t; const f = r(120, 270), n = 5 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const l = r(0.07, 0.14); mumble(k, x, f * r(0.85, 1.25) * (i === n - 1 ? 1.2 : 1), l, 0.42); x += l + (Math.random() < 0.2 ? 0.06 : 0.012); } },
  win(k, t) { const q = 0.147, L = [[0, 72], [1, 72], [2, 72], [3, 77], [5, 76], [6, 77], [7, 81], [9, 84]]; for (const [b, m] of L) { const l = b === 9 ? 0.95 : 0.2; I.reed(k, t + b * q, m, 0.1, -0.2, l); I.reed(k, t + b * q, m - (b === 5 ? 6 : b === 9 ? 7 : 5), 0.075, 0.25, l); I.marimba(k, t + b * q, m, 0.18, 0); } [0, 3, 6, 9].forEach((b, i) => I.tuba(k, t + b * q, [41, 41, 36, 41][i], 0.22)); [2, 5, 8, 9].forEach((b) => I.snap(k, t + b * q, 0.3)); crumbs(k, t + 9 * q, 1, 26, 5400, 3000, 0.2); },
};
