// A player's catchphrase: recorded on their phone, tidied up there, and sent straight to the TV. It is never saved anywhere.
export const RATE = 22050, LONGEST = 3, MAXSAY = Math.ceil(((LONGEST + 0.4) * RATE * 2 * 4) / 3);
export const canRecord = () => !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext));
// Cuts the quiet off both ends and evens out how loud people are. Gives back nothing if nobody spoke.
export function tidy(x, rate = RATE) {
  const n = Math.round(rate * 0.02), f = [], y = new Float32Array(x.length); let a = 0, b = 0; const k = Math.exp((-2 * Math.PI * 90) / rate); for (let i = 0; i < x.length; i++) { b = k * (b + x[i] - a); a = x[i]; y[i] = b; } // no rumble
  for (let i = 0; i + n <= y.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += y[i + j] ** 2; f.push(Math.sqrt(s / n)); }
  const top = Math.max(0, ...f), floor = [...f].sort((p, q) => p - q)[Math.floor(f.length / 5)] || 0, gate = Math.max(top * 0.09, Math.min(floor * 2.2, top * 0.5)), on = f.map((v) => v > gate); if (top < 0.006 || on.filter(Boolean).length < 6) return null;
  const from = Math.max(0, (on.indexOf(true) - 4) * n), to = Math.min(y.length, (on.lastIndexOf(true) + 8) * n), loud = f.filter((v, i) => on[i]), g = Math.min(40, 0.16 / Math.sqrt(loud.reduce((s, v) => s + v * v, 0) / loud.length)), o = y.slice(from, to), e = Math.round(rate * 0.012), z = Math.round(rate * 0.06);
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g) * Math.min(1, i / e, (o.length - i) / z); return o;
}
export const pack = (x) => { const b = new Uint8Array(x.length * 2), d = new DataView(b.buffer); let s = ""; for (let i = 0; i < x.length; i++) d.setInt16(i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); for (let i = 0; i < b.length; i += 8190) s += btoa(String.fromCharCode(...b.subarray(i, i + 8190))); return s; };
export const unpack = (s) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), d = new DataView(b.buffer), o = new Float32Array(b.length >> 1); for (let i = 0; i < o.length; i++) o[i] = d.getInt16(i * 2, true) / 32768; return o; };
// Lets nothing in but a short plain recording.
export const checkSay = (s) => (typeof s === "string" && s.length > 4000 && s.length <= MAXSAY && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s) ? s : null);
export class Mic {
  // Ask on a tap, so the phone lets us both listen and play it back.
  async open() { this.ac ??= new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume?.(); const m = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: false, autoGainControl: true } }); if (this.gone) return m.getTracks().forEach((t) => t.stop()); this.live = m; }
  start(done, level) {
    const r = (this.rec = new MediaRecorder(this.live)), bits = [], an = this.ac.createAnalyser(), w = new Float32Array(512), src = this.ac.createMediaStreamSource(this.live); an.fftSize = 512; src.connect(an); const watch = setInterval(() => { an.getFloatTimeDomainData(w); level(Math.min(1, Math.sqrt(w.reduce((s, v) => s + v * v, 0) / 512) * 7)); }, 50), cap = setTimeout(() => this.stop(), LONGEST * 1000);
    r.ondataavailable = (e) => e.data.size && bits.push(e.data); r.onstop = async () => { clearInterval(watch); clearTimeout(cap); src.disconnect(); this.shut(); if (this.gone) return; let x = null; try { x = tidy(await this.plain(await new Blob(bits, { type: r.mimeType }).arrayBuffer())); } catch { /* nothing usable */ } if (!this.gone) done(x); }; r.start();
  }
  stop() { if (this.rec?.state === "recording") this.rec.stop(); }
  shut() { this.live?.getTracks().forEach((t) => t.stop()); this.live = null; }
  async plain(f) { const b = await new Promise((ok, no) => this.ac.decodeAudioData(f, ok, no)), o = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(Math.min(b.duration, LONGEST + 0.3) * RATE), RATE), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); return new Promise((ok) => { o.oncomplete = (e) => ok(e.renderedBuffer.getChannelData(0)); o.startRendering(); }); }
  play(x) { this.ac.resume?.(); this.src?.stop(); const b = this.ac.createBuffer(1, x.length, RATE), s = (this.src = this.ac.createBufferSource()); b.getChannelData(0).set(x); s.buffer = b; s.connect(this.ac.destination); s.start(); return x.length / RATE; }
  close() { this.gone = true; this.stop(); this.shut(); try { this.src?.stop(); } catch { /* not playing */ } this.ac?.close?.(); }
}
