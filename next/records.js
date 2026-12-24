// The recorded tunes. Each one loops, comes in on the beat, and picks up at a new verse when it returns. If a file won't load, the built-in band plays instead.
import { TUNES, PAD } from "./tunes.js"; import { BEAT } from "./music.js";
const VERSE = 32 * BEAT, LOUD = 0.72; // eight bars; and how loud a recording is next to the built-in band
export class Records {
  constructor(ac, out, spare) { Object.assign(this, { ac, out, spare, files: new Map(), ready: new Map(), verse: {}, name: null }); }
  file(n) { if (!this.files.has(n)) this.files.set(n, fetch(TUNES[n][0]).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch((e) => { this.files.delete(n); throw e; })); return this.files.get(n); }
  // unpacked tunes are big, so only the last three stay in memory
  load(n) { const b = this.ready.get(n) || this.file(n).then((f) => new Promise((ok, no) => this.ac.decodeAudioData(f.slice(0), ok, no))); this.ready.delete(n); this.ready.set(n, b); b.catch(() => this.ready.delete(n)); for (const k of this.ready.keys()) if (this.ready.size > 3 && k !== this.name) this.ready.delete(k); return b; }
  async rest() { if (this.resting) return; this.resting = true; for (const n in TUNES) await this.file(n).catch(() => {}); }
  want(n) {
    if (n === this.name) return; this.name = n; const old = this.now; this.now = null; if (old) { const t = this.ac.currentTime; old.vol.gain.cancelScheduledValues(t); old.vol.gain.setTargetAtTime(0, t + 0.05, 0.28); old.src.stop(t + 3); } this.spare.want(null); if (!n) return;
    this.load(n).then((b) => { if (this.name === n) this.start(n, b); this.rest(); }, () => { if (this.name === n) this.spare.want(n); });
  }
  start(n, b) {
    const now = this.ac.currentTime, first = this.zero === undefined; this.zero ??= now + 0.12; const t = this.zero + Math.max(0, Math.ceil((now + 0.08 - this.zero) / BEAT)) * BEAT, len = TUNES[n][1], v = this.verse[n] ?? 0, src = this.ac.createBufferSource(), vol = this.ac.createGain(); this.verse[n] = (v + 1) % Math.round(len / VERSE);
    src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + len; vol.gain.setValueAtTime(0.0001, now); vol.gain.setTargetAtTime(LOUD, t, first ? 0.9 : 0.05); src.connect(vol).connect(this.out); src.onended = () => vol.disconnect(); src.start(t, PAD + v * VERSE); this.now = { src, vol };
  }
}
