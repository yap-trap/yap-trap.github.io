// Every sound is played by these few instruments, made on the spot. k = { ac, out, room, noise }: where to play, and how much echo is about.
export function kit(ac, out) {
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = Math.floor(ac.sampleRate * 1.1), wet = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const w = wet.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * 0.35; w[i] = low * (1 - i / n) ** 3.2; } }
  const room = ac.createConvolver(); room.buffer = wet; const back = ac.createGain(); back.gain.value = 0.5; room.connect(back).connect(out); return { ac, out, room, noise };
}
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const route = (k, g, pan, wet) => { let last = g; if (pan && k.ac.createStereoPanner) { const p = k.ac.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p; } last.connect(k.out); if (wet) { const s = k.ac.createGain(); s.gain.value = wet; last.connect(s).connect(k.room); } };
// one note: starts fast or slow (a), then fades (len)
export function note(k, t, f, len, v, o = {}) {
  const { ac } = k, g = ac.createGain(), a = o.a ?? 0.004, osc = ac.createOscillator(); osc.type = o.type || "sine"; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || len));
  if (o.wob) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.wob[0]; lg.gain.value = f * o.wob[1]; l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t + len + 0.05); }
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); if (o.hold) g.gain.setValueAtTime(v, t + Math.max(a, len * o.hold)); g.gain.exponentialRampToValueAtTime(0.0004, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.03);
  if (o.cut) { const q = ac.createBiquadFilter(); q.type = "lowpass"; q.Q.value = o.q || 0.7; q.frequency.setValueAtTime(o.cut, t); if (o.cutTo) q.frequency.exponentialRampToValueAtTime(o.cutTo, t + len); osc.connect(q).connect(g); } else osc.connect(g);
  route(k, g, o.pan, o.wet ?? 0.15); osc.start(t); osc.stop(t + len + 0.05);
}
// one puff of noise: paper, brushes, clicks
export function puff(k, t, len, f0, f1, v, o = {}) {
  const { ac } = k, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = k.noise; s.loop = true; q.type = o.type || "bandpass"; q.Q.value = o.q || 1.1; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.002)); g.gain.exponentialRampToValueAtTime(0.0004, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.02); s.connect(q).connect(g); route(k, g, o.pan, o.wet ?? 0.1); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.03);
}
export const I = {
  marimba(k, t, m, v, pan) { const f = hz(m); note(k, t, f, 0.55, v, { pan, wet: 0.3 }); note(k, t, f * 3.98, 0.12, v * 0.28, { pan }); note(k, t, f * 9.6, 0.035, v * 0.12, { pan }); },
  kalimba(k, t, m, v, pan) { const f = hz(m); note(k, t, f, 1.1, v, { pan, wet: 0.45 }); note(k, t, f * 2.01, 0.5, v * 0.22, { pan }); note(k, t, f * 5.4, 0.06, v * 0.16, { pan }); },
  bass(k, t, m, v) { const f = hz(m); note(k, t, f, 0.5, v, { type: "triangle", cut: 900, cutTo: 160, wet: 0.05 }); note(k, t, f, 0.34, v * 0.6, { wet: 0 }); puff(k, t, 0.03, 900, 500, v * 0.18, { wet: 0 }); },
  tuba(k, t, m, v) { const f = hz(m); note(k, t, f * 0.97, 0.36, v, { type: "sawtooth", to: f, glide: 0.05, a: 0.02, hold: 0.55, cut: 420, cutTo: 240, wet: 0.1 }); note(k, t, f, 0.36, v * 0.7, { a: 0.02, hold: 0.5, wet: 0 }); },
  pluck(k, t, m, v, pan) { note(k, t, hz(m), 0.24, v, { type: "triangle", cut: 2400, cutTo: 500, pan, wet: 0.22 }); },
  reed(k, t, m, v, pan, len = 0.3) { const f = hz(m); note(k, t, f * 0.98, len, v, { type: "square", to: f, glide: 0.04, a: 0.025, hold: 0.6, cut: 1300, wob: [5.6, 0.007], pan, wet: 0.3 }); },
  pad(k, t, m, v, pan, len) { const f = hz(m); note(k, t, f * 1.003, len, v, { type: "triangle", a: len * 0.3, hold: 0.6, cut: 900, pan, wet: 0.5 }); note(k, t, f * 0.997, len, v * 0.8, { a: len * 0.35, hold: 0.6, pan: -pan, wet: 0.5 }); },
  shake(k, t, v) { puff(k, t, 0.05, 6800, 5200, v, { a: 0.012, q: 0.8, pan: 0.3, wet: 0.06 }); }, brush(k, t, v) { puff(k, t, 0.15, 2600, 3900, v, { a: 0.03, q: 0.6, pan: -0.2 }); },
  kick(k, t, v) { note(k, t, 118, 0.2, v, { to: 46, glide: 0.09, wet: 0.04 }); }, snap(k, t, v) { puff(k, t, 0.07, 2100, 1700, v, { q: 3.2, pan: 0.15, wet: 0.35 }); puff(k, t, 0.012, 3600, 3000, v * 0.8, { pan: 0.15 }); },
  wood(k, t, v, hi) { note(k, t, hi ? 940 : 700, 0.07, v, { to: hi ? 900 : 670, pan: hi ? 0.35 : -0.35, wet: 0.35 }); note(k, t, hi ? 2300 : 1720, 0.025, v * 0.4, {}); }, tom(k, t, m, v) { const f = hz(m); note(k, t, f * 1.35, 0.32, v, { to: f, glide: 0.08, wet: 0.25 }); puff(k, t, 0.04, 700, 300, v * 0.35); },
};
