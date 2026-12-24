// The rest of the night, on top of Confess and Rumors: Off the Scale, Out of Context, The Trap. Rules only, no screens.
import { Round, INTRO, GRACE, key, tidy, fail } from "./round.js";
import { QUESTIONS, kind, scale } from "./questions.js"; import { LINES, TAPES, tear } from "./prompts.js"; import { cleanInk, doodle } from "./ink.js";
// how close you have to be on the 0 to 100 scale, and what it pays
export const BANDS = [[5, 3], [12, 2], [22, 1]];
const WAIT = ["rate", "sketch", "deal", "tell"], PICK = ["place", "funny", "tap"], SHOW = ["opened", "score", "land", "laugh", "board", "caught", "snap"];
const real = (t) => t.replace(/[^\p{L}\p{N}]/gu, "").length >= 2;

export class Night extends Round {
  constructor(o = {}) { super(o); this.old = o.old || null; this.lines = []; this.fresh(); }
  fresh() { Object.assign(this, { cast: [], cases: [], wave: 0, b: -1, pins: {}, told: null, asked: [], scraps: [], o: -1, ooc: null, trap: [], t: -1, tap: null, spots: {}, sealed: null, out: [], from: "" }); }
  // small rooms need more slips each, or there's nothing left for the trap
  get goal() { const n = this.players.length; return n <= 3 ? 5 : n === 4 ? 4 : 3; }
  per(n) { return n === 2 ? 2 : 1; }
  get duo() { return this.cast.length === 2; } get telling() { return this.cast.length <= 3; }
  scored() { return ["reveal", "end", "score", "land", "laugh", "board"].includes(this.phase); }
  timed() { return super.timed() || WAIT.includes(this.phase) || PICK.includes(this.phase); }
  here() { return this.players.filter((p) => this.cast.includes(p.id)); }
  hum(p) { return p && !p.bot; }
  bots(lo, hi, fn) { for (const p of this.players.filter((q) => q.bot)) this.plan(p, lo, hi, () => fn(p)); }

  start() {
    if (this.live().length < 2) return super.start();
    if (this.old) { this.note = this.old; this.old = null; return this.show("opened", 8500); }
    this.begin();
  }
  begin() { this.fresh(); super.start(); this.cast = this.players.map((p) => p.id); this.end += (this.goal - 3) * 25000; for (const p of this.players) Object.assign(p, { read: 0, laughs: 0 }); }
  // anyone who came in while people were still writing is in for the whole night
  toWrite() { this.cast = this.players.map((p) => p.id); for (const p of this.players) (p.read ??= 0), (p.laughs ??= 0); super.toWrite(); }
  finish() { // Rumors is over
    for (const t of this.turns) { const who = this.player(t.who); this.scrap(t.truth, [t.who], this.ask(t.q, who), true); for (const o of t.options || []) if (!o.truth && !o.house) this.scrap(o.text, o.by, o.by.includes(t.who) ? "a lie about themself" : `a lie about ${who?.name || "someone"}`); }
    this.score("rate");
  }
  scrap(text, by, about, fact = false) { if (by.length && !this.scraps.some((s) => key(s.text) === key(text))) this.scraps.push({ id: this.scraps.length + 1, text, by, about, fact, dealt: 0, used: false }); }
  score(next) { this.from = next; this.show("score", 7000); }

  // ---------- Off the Scale ----------
  // Everyone pins their own story from Rumors on its scale. Then each artist draws something that belongs at a secret spot beside somebody else's story, and the room guesses where.
  mine(id) { return this.turns.map((t, i) => ({ ...t, i })).filter((t) => t.who === id); }
  toRate() {
    this.wave = 0; this.cases = []; this.pins = {}; if (!this.turns.length || this.here().filter((p) => p.online).length < 2) return this.toDeal();
    this.clock("rate", INTRO); this.bots(3, 9, (p) => { for (const t of this.mine(p.id)) this.pin(p, t.i, 15 + Math.floor(this.rand() * 71)); });
  }
  pin(p, i, at) { if (this.turns[i]?.who === p.id && Number.isInteger(at) && at >= 0 && at <= 100) this.pins[i] = Math.max(25, Math.min(75, at)); } // never at the very ends, so there's room to be worse and not as bad
  // a secret spot well away from the pinned story, spread over the whole scale from one drawing to the next
  spot(pin, zone) { const [lo, hi] = [[5, 34], [35, 65], [66, 95]][zone], l = []; for (let x = 5; x <= 95; x++) if (Math.abs(x - pin) >= 15) l.push(x); const z = l.filter((x) => x >= lo && x <= hi), from = z.length ? z : l; return from[Math.floor(this.rand() * from.length)]; }
  toSketch() {
    const ps = this.here().filter((p) => p.online), T = this.turns.map((t, i) => ({ ...t, i })); if (ps.length < 2) return this.toDeal();
    let best = null; const before = (i) => this.cases.filter((c) => c.turn === i).length;
    for (let k = 0; k < 40; k++) { const used = {}, l = []; let bad = 0; for (const p of this.mix(ps)) { const can = this.mix(T.filter((t) => t.who !== p.id)).sort((a, b) => (used[a.i] || 0) + before(a.i) - (used[b.i] || 0) - before(b.i)), t = can[0] || T[0]; bad += (used[t.i] || 0) + before(t.i); used[t.i] = (used[t.i] || 0) + 1; l.push([p.id, t]); } if (!best || bad < best.bad) best = { bad, l }; }
    let zones = []; this.b = this.cases.length - 1; for (const [artist, t] of this.mix(best.l)) { if (!zones.length) zones = this.mix([0, 1, 2]); const pin = this.pins[t.i] ?? 50; this.cases.push({ artist, turn: t.i, who: t.who, q: t.q, truth: t.truth, pin, spot: this.spot(pin, zones.pop()), strokes: null, name: "", marks: {}, drafts: {}, ideas: this.mix(this.Q(t.q)[2].filter((a) => !(this.turns[t.i].options || []).some((o) => key(o.text) === key(a)))).slice(0, 3) }); }
    this.wave++; this.clock("sketch", INTRO); this.bots(12, 32, (p) => { const c = this.job(p.id); if (c) { c.name = this.canned(c.q, [c.truth]); c.strokes = doodle(c.name, this.rand); } });
  }
  job(id) { return this.cases.find((c, i) => i > this.b && c.artist === id); }
  toPlace() {
    this.b++; while (this.cases[this.b] && !this.cases[this.b].strokes) this.cases.splice(this.b, 1); const c = this.case; if (!c) return this.duo && this.wave < 2 && this.cases.length ? this.toSketch() : this.drawn();
    c.room = this.players.filter((p) => p.id !== c.artist).map((p) => p.id); c.done = 0; this.clock("place", this.cast.length > 5 ? -3500 : 3000);
    this.bots(5, 13, (p) => this.place(p, Math.max(0, Math.min(100, Math.round(c.spot + (this.rand() + this.rand() - 1) * 48)))));
  }
  get case() { return this.cases[this.b]; }
  // a marker somebody moved but never locked still counts when time runs out
  place(p, at, lock = true) { const c = this.case; if (!c.room.includes(p.id) || !Number.isInteger(at) || at < 0 || at > 100) return; if (lock || p.id in c.marks) c.marks[p.id] = at; else c.drafts[p.id] = at; }
  toLand() {
    const c = this.case; c.marks = { ...c.drafts, ...c.marks }; const gain = (c.gain = {}), give = (id, n) => { const p = this.player(id); if (p && n) { gain[id] = (gain[id] || 0) + n; p.score += n; } }, far = Object.entries(c.marks).map(([id, at]) => [+id, Math.abs(at - c.spot)]);
    for (const [id, d] of far) give(id, BANDS.find(([w]) => d <= w)?.[1] || 0); const near = far.filter(([, d]) => d <= BANDS[1][0]).length; give(c.artist, near); const a = this.player(c.artist); if (a) a.read += near;
    const min = Math.min(...far.map(([, d]) => d)); c.best = far.filter(([, d]) => d === min && d <= BANDS[2][0]).map(([id]) => id); if (c.name) this.scrap(c.name, [c.artist], "something they drew"); this.show("land", 9000);
  }
  drawn() { this.feed(); this.score("deal"); }
  // Some spare secrets become punchlines. Enough always stay behind for the trap, so nobody can work it out by counting.
  feed() {
    if (this.telling) { if (this.duo) return; } const left = new Map(this.here().map((p) => [p.id, this.mix(this.spare(p.id)).sort((a, b) => (kind(b.q) === "talk") - (kind(a.q) === "talk"))])), n = left.size; let pool = [...left.values()].reduce((a, l) => a + l.length, 0); const keep = (this.telling ? 2 * n : n >= 6 ? 6 : 5) + 2, out = [];
    for (const [id, l] of this.mix([...left]).sort((a, b) => b[1].length - a[1].length)) if (l.length > (this.telling ? 2 : 1) && pool > keep) { l[0].used = "context"; pool--; out.push({ who: id, q: l[0].q, text: l[0].text }); }
    const f = out.filter((s) => s.text.includes(" ")).filter((s) => this.hum(this.player(s.who))).sort((a, b) => (kind(b.q) === "talk") - (kind(a.q) === "talk"))[0] || out.find((s) => s.text.includes(" ")); this.told = f || null; for (const s of out) if (s !== f) this.scrap(s.text, [s.who], this.ask(s.q, this.player(s.who)), true);
  }
  spare(id) { return this.player(id)?.slips.filter((s) => !s.used) || []; }

  // ---------- Out of Context ----------
  toDeal() {
    this.o++; if (this.o > 2) return this.score("board"); if (this.o === 0 && this.told && this.players.filter((p) => p.online).length > 2) return this.toFlip(); const tape = this.o === 2, ps = this.players.filter((p) => p.online), all = tape ? TAPES : LINES;
    let pool = this.lines.length > all.length - 3 ? all : all.filter((x) => !this.lines.includes(x)); if (!pool.length) pool = all; const mine = this.asked.shift(), raw = mine?.text || pool[Math.floor(this.rand() * pool.length)]; if (!mine) this.lines.push(raw); // the questions people just made up come first
    const need = ps.length * 2 + 4; for (let i = 0; this.scraps.filter((s) => !s.used && (!tape || tear(s.text))).length < need && i < 90; i++) { const q = Math.floor(this.rand() * QUESTIONS.length), t = QUESTIONS[q][2][Math.floor(this.rand() * QUESTIONS[q][2].length)]; if ((!tape || tear(t)) && !this.scraps.some((s) => key(s.text) === key(t))) this.scraps.push({ id: this.scraps.length + 1, text: t, by: [], about: "something the game made up", dealt: 0, used: false }); }
    const x = (this.ooc = { tape, line: raw.replaceAll("{n}", this.mix(ps)[0]?.name || "Somebody"), asker: mine?.by, hands: {}, plays: [], votes: {}, room: ps.map((p) => p.id), done: 0 });
    const deal = (p, n, side) => { const l = this.mix(this.scraps.filter((s) => !s.used && (!tape || tear(s.text)) && (this.duo || !s.by.includes(p.id)))).sort((a, b) => (tape ? !a.by.length - !b.by.length : 0) || a.dealt - b.dealt || !a.by.length - !b.by.length).slice(0, n); for (const s of l) s.dealt++; if (!tape && !this.duo && !l.some((s) => s.fact)) { const f = this.mix(this.scraps.filter((s) => s.fact && !s.used && !s.by.includes(p.id))).sort((a, b) => a.dealt - b.dealt)[0]; if (f) { f.dealt++; l[Math.floor(this.rand() * l.length)] = f; } } return l.map((s) => ({ id: s.id, text: tape ? tear(s.text)[side] : s.text })); };
    if (this.duo) { const h = tape ? { a: deal(ps[0], 4, 0), b: deal(ps[0], 4, 1) } : { a: deal(ps[0], 5) }; for (const p of ps) x.hands[p.id] = h; } else for (const p of ps) x.hands[p.id] = tape ? { a: deal(p, 4, 0), b: deal(p, 4, 1) } : { a: deal(p, 4) };
    x.pile = this.mix(this.scraps.map((s) => s.text)).slice(0, 15); this.clock("deal", this.o ? 1200 : INTRO); if (tape) this.end += 15000; this.bots(6, 16, (p) => { const h = x.hands[p.id], one = (l) => l[Math.floor(this.rand() * l.length)]?.id; if (!h) return; const a = one(h.a); this.lay(p, a, one((h.b || []).filter((s) => s.id !== a))); });
  }
  // Backwards: here's what somebody really wrote. What on earth was the question?
  toFlip() {
    const f = this.told, ps = this.players.filter((p) => p.online), l = this.mix(LINES.filter((s) => !this.lines.includes(s))), who = () => this.mix(ps.filter((p) => p.id !== f.who))[0]?.name || "Somebody"; this.ooc = { flip: f, line: f.text, hands: {}, ideas: {}, plays: [], votes: {}, room: ps.map((p) => p.id), done: 0, pile: this.mix(this.scraps.map((s) => s.text).filter((t) => t !== f.text)).slice(0, 15) };
    for (const p of ps) this.ooc.ideas[p.id] = [0, 1].map(() => l.pop()).filter(Boolean).map((s) => s.replaceAll("{n}", who())); this.clock("flip", INTRO); this.phase = "deal"; this.bots(8, 20, (p) => this.wonder(p, this.ooc.ideas[p.id][0]));
  }
  wonder(p, text) { const x = this.ooc; if (!x.flip || !text || !x.room.includes(p.id)) return; x.plays = x.plays.filter((q) => q.p !== p.id); x.plays.push({ p: p.id, a: text, ids: [], from: [], about: [], votes: [] }); }
  lay(p, a, b) {
    const x = this.ooc; if (x.flip) return; const h = x.hands[p.id], A = h?.a.find((s) => s.id === a), B = x.tape ? h?.b.find((s) => s.id === b) : null; if (!A || (x.tape && !B)) fail("Pick one of yours."); const src = [a, ...(B ? [b] : [])].map((id) => this.scraps.find((s) => s.id === id)); if (B && a === b) fail("Those two go together. Mix it up!");
    x.plays = x.plays.filter((q) => q.p !== p.id); x.plays.push({ p: p.id, a: A.text, b: B?.text, ids: [a, b], from: [...new Set(src.flatMap((s) => s.by))], about: src.map((s) => ({ by: s.by, about: s.about, text: s.text })), votes: [] });
  }
  toFunny() {
    const x = this.ooc; for (const q of x.plays) for (const i of q.ids) { const s = this.scraps.find((z) => z.id === i); if (s) s.used = true; }
    if (this.duo && x.plays.length === 2) return this.toLaugh(); if (x.plays.length < 2 && !x.flip) return this.toDeal(); x.plays = this.mix(x.plays).map((q, id) => ({ ...q, id })); x.done = 0; if (x.plays.length < 2) return this.toLaugh(); // nobody had a question, but everyone still gets the real one
    this.clock("funny", 700); this.bots(3, 12, (p) => { const l = x.plays.filter((q) => q.p !== p.id); this.laugh(p, l[Math.floor(this.rand() * l.length)].id); });
  }
  laugh(p, id) { const q = this.ooc.plays.find((z) => z.id === id); if (!q || q.p === p.id) fail("You can't pick that one."); this.ooc.votes[p.id] = id; }
  toLaugh() {
    const x = this.ooc, gain = (x.gain = {}), give = (id, n) => { const p = this.player(id); if (!p) return; gain[id] = (gain[id] || 0) + n; p.score += n; };
    if (this.duo) { const [m, n] = x.plays; x.same = x.tape ? +(m.ids[0] === n.ids[0]) + +(m.ids[1] === n.ids[1]) : m.ids[0] === n.ids[0] ? 2 : 0; if (x.same) for (const q of x.plays) give(q.p, x.same); x.win = null; return this.show("laugh", 7500); }
    for (const q of x.plays) { q.votes = Object.entries(x.votes).filter(([, v]) => v === q.id).map(([p]) => +p); if (!q.votes.length) continue; give(q.p, q.votes.length); for (const f of q.from) if (f !== q.p) give(f, q.votes.length); const p = this.player(q.p); if (p) p.laughs += q.votes.length; }
    const top = Math.max(0, ...x.plays.map((q) => q.votes.length)); x.win = top ? this.mix(x.plays.filter((q) => q.votes.length === top))[0].id : null; if (x.flip) { this.asked = [...x.plays].filter((q) => !x.ideas[q.p]?.includes(q.a)).sort((a, b) => b.votes.length - a.votes.length).map((q) => ({ text: q.a, by: q.p })); if (top && x.plays[x.win].p !== x.flip.who) give(x.flip.who, top); this.scrap(x.flip.text, [x.flip.who], this.ask(x.flip.q, this.player(x.flip.who)), true); } this.show("laugh", x.flip ? (top ? 10500 : 7000) : x.win === null ? 4000 : x.tape ? 10500 : 9000);
  }

  // ---------- The Trap ----------
  toBoard() {
    const ps = this.here(), sc = ps.map((p) => p.score), lo = Math.min(...sc), hi = Math.max(...sc); this.spots = Object.fromEntries(ps.map((p) => [p.id, hi > lo ? Math.round((3 * (p.score - lo)) / (hi - lo)) : 1]));
    const pool = this.mix(ps.flatMap((p) => p.slips.filter((s) => !s.used).map((s) => ({ who: p.id, q: s.q, truth: s.text })))), n = ps.length; this.trap = [];
    if (this.telling) { const by = ps.map((p) => pool.filter((s) => s.who === p.id)), k = Math.min(Math.min(...by.map((l) => l.length)), n === 2 ? 3 : 2), full = pool.length > k * n ? k : k - 1; for (let i = 0; i < Math.max(1, full); i++) for (const l of by) if (l.length) this.trap.push(l.shift()); }
    else { const want = Math.min(n >= 6 ? 6 : 5, Math.max(1, pool.length - 1)), used = {}; for (let cap = 1; cap < 9 && this.trap.length < want; cap++) for (const s of pool) if (this.trap.length < want && !this.trap.includes(s) && (used[s.who] || 0) < cap) { this.trap.push(s); used[s.who] = (used[s.who] || 0) + 1; }
      this.trap = this.mix(this.trap); for (let i = 1; i < this.trap.length; i++) if (this.trap[i].who === this.trap[i - 1].who) { const j = this.trap.findIndex((s, m) => m > i && s.who !== this.trap[i].who); if (j > 0) [this.trap[i], this.trap[j]] = [this.trap[j], this.trap[i]]; } }
    const rest = pool.filter((s) => !this.trap.includes(s)), mine = rest.filter((s) => this.hum(this.player(s.who))), s = mine[0]; this.sealed = s ? { q: this.ask(s.q, this.player(s.who)), text: s.truth, name: this.player(s.who).name, who: s.who, at: this.now() } : null;
    this.t = -1; this.tap = null; if (!this.trap.length) return this.toSnap(); this.show("board", 8600);
  }
  far() { return 3 + 2 * Math.max(0, this.trap.length - 1) + 4; }
  // no ready-made lies are offered for a question the family wrote: none would fit
  toTell() {
    this.t++; const s = this.trap[this.t]; if (!s) return this.toSnap(); const last = this.t === this.trap.length - 1; this.tap = { ...s, step: last && this.t ? 4 : 2, last: last && this.t > 0, said: null, straight: true, picks: {}, room: this.players.filter((p) => p.id !== s.who).map((p) => p.id), done: 0 };
    if (!this.telling) return this.toTap(); const a = s.q >= 1000 ? null : this.canned(s.q, [s.truth]); this.tap.ideas = a ? [a, this.canned(s.q, [s.truth, a])] : []; this.clock("tell", 700); const p = this.player(s.who);
    if (p?.bot) this.plan(p, 3, 7, () => this.tell(p, this.rand() < 0.5 ? null : a)); else if (!p?.online) this.end = this.now() + 1500;
  }
  tell(p, text) { const x = this.tap; if (p.id !== x.who || x.said !== null) return; const t = text == null ? x.truth : tidy(text); if (!real(t)) fail("Write a little more."); x.said = t; x.straight = key(t) === key(x.truth); }
  toTap() {
    const x = this.tap; if (this.telling && x.said === null) x.said = x.truth; this.clock("tap", 1400);
    this.bots(3, 12, (p) => { if (p.id === x.who) { if (!this.telling) this.point(p, this.mix(this.here().filter((q) => q.id !== p.id))[0].id); return; } const right = this.rand() < 0.45; this.point(p, this.telling ? (right ? +x.straight : +!x.straight) : right ? x.who : this.mix(this.here().filter((q) => q.id !== p.id))[0].id); });
  }
  point(p, id) { const x = this.tap; if (this.telling ? p.id === x.who || ![0, 1].includes(id) : id === p.id || !this.cast.includes(id)) fail("You can't pick that one."); if (p.id !== x.who && !x.room.includes(p.id)) fail("Next one."); x.picks[p.id] = id; }
  toCaught() {
    const x = this.tap, seen = x.room.filter((id) => id in x.picks), ans = this.telling ? +x.straight : x.who; x.right = seen.filter((id) => x.picks[id] === ans); x.free = seen.length > 0 && x.right.length < seen.length / 2; x.blamed = this.telling ? null : (x.picks[x.who] ?? null); x.before = { ...this.spots };
    for (const id of [...x.right, ...(x.free ? [x.who] : [])]) if (id in this.spots) this.spots[id] += x.step; for (const id of x.right) { const p = this.player(id); if (p) p.found++; } this.show("caught", x.last ? 5600 : 6400);
  }
  toSnap() { const top = Math.max(...Object.values(this.spots)); this.out = Object.keys(this.spots).filter((id) => this.spots[id] === top).map(Number); this.show("snap", 5200); }

  // ---------- keeping it moving ----------
  step() {
    const ph = this.phase; if (ph === "opened") this.begin(); else if (ph === "score") ({ rate: () => this.toRate(), deal: () => this.toDeal(), board: () => this.toBoard() })[this.from]();
    else if (ph === "rate") this.toSketch(); else if (ph === "sketch" || ph === "land") this.toPlace(); else if (ph === "place") this.toLand();
    else if (ph === "deal") this.toFunny(); else if (ph === "funny") this.toLaugh(); else if (ph === "laugh") this.toDeal();
    else if (ph === "board" || ph === "caught") this.toTell(); else if (ph === "tell") this.toTap(); else if (ph === "tap") this.toCaught(); else if (ph === "snap") super.finish();
  }
  ok(p) {
    switch (this.phase) {
      case "rate": return this.mine(p.id).every((t) => t.i in this.pins); case "sketch": { const c = this.job(p.id); return !c || !!c.strokes; }
      case "place": return !this.case.room.includes(p.id) || p.id in this.case.marks; case "deal": return (this.ooc.flip ? !this.ooc.room.includes(p.id) : !this.ooc.hands[p.id]) || this.ooc.plays.some((q) => q.p === p.id); case "funny": return !this.ooc.plays.some((q) => q.p !== p.id) || p.id in this.ooc.votes;
      case "tell": return p.id !== this.tap.who || this.tap.said !== null; case "tap": return p.id === this.tap.who ? this.telling || p.id in this.tap.picks : !this.tap.room.includes(p.id) || p.id in this.tap.picks;
    }
    return true;
  }
  settle() {
    const ph = this.phase, t = this.now(); if (SHOW.includes(ph)) { if (t < this.end) return false; this.step(); return true; }
    const all = this.live().length > 0 && this.live().every((p) => this.ok(p));
    if (WAIT.includes(ph)) { if (!all && t < this.end + GRACE) return false; this.step(); return true; }
    if (PICK.includes(ph)) { const x = ph === "place" ? this.case : ph === "funny" ? this.ooc : this.tap; if (all) x.done ||= t + 1100; else x.done = 0; if (t < this.end && !(x.done && t >= x.done)) return false; this.step(); return true; }
    return super.settle();
  }
  play(p, m) {
    const ph = this.phase, write = (t) => { t = tidy(t); if (!real(t)) fail("Write a little more."); return t; };
    if (ph === "rate" && m.do === "pin") this.pin(p, m.turn, m.at); if (ph === "place" && m.do === "place" && m.stage === this.stage) this.place(p, m.at, m.lock !== false);
    if (ph === "sketch" && m.do === "sketch") { const c = this.job(p.id), s = cleanInk(m.strokes); if (!s) fail("That drawing didn't come through. Try again."); if (c) { c.strokes = s; const t = tidy(m.name).slice(0, 44); c.name = real(t) ? t : ""; } }
    if (ph === "deal" && m.do === "lay") this.lay(p, m.a, m.b); if (ph === "deal" && m.do === "wonder" && m.stage === this.stage) this.wonder(p, write(m.text)); if (ph === "funny" && m.do === "vote") this.laugh(p, m.id);
    if (ph === "tell" && m.do === "tell") this.tell(p, m.straight ? null : write(m.text)); if (ph === "tap" && m.do === "vote" && m.stage === this.stage) this.point(p, m.id);
  }
  act(who, m) { if (m.do === "burn") { if (who === 0 || who === this.sealed?.who) { this.sealed = null; if (who === 0) this.old = null; } return; } super.act(who, m); }
  doing(p) { return [...WAIT, ...PICK].includes(this.phase) ? { ok: this.ok(p), n: 0 } : super.doing(p); }

  view(id = 0) {
    const v = super.view(id), tv = id === 0, me = this.player(id), ph = this.phase, some = { name: "somebody" }; v.cast = this.cast.length; v.telling = this.telling; v.duo = this.duo; if (tv) { v.old = !!this.old; v.goal = this.goal; v.saved = this.family.length + Object.keys(this.rumors).length; }
    if (ph === "opened" && tv) v.note = this.note;
    if (ph === "rate" && me) v.rate = this.mine(id).map((t) => ({ turn: t.i, ask: this.Q(t.q)[0], text: t.truth, ends: scale(t.q).ends, at: this.pins[t.i] ?? null }));
    if (ph === "sketch" && me) { const c = this.job(id); if (c) v.sketch = { ...scale(c.q), who: c.who, text: c.truth, pin: c.pin, spot: c.spot, ideas: c.ideas, done: !!c.strokes }; }
    if (["place", "land"].includes(ph)) {
      const c = this.case, s = scale(c.q); v.case = { artist: c.artist, who: c.who, text: c.truth, pin: c.pin, ...s, no: this.b + 1, of: this.duo && this.wave < 2 ? this.cases.length * 2 : this.cases.length }; if (tv) v.case.strokes = c.strokes; if (me && ph === "place") Object.assign(v.case, { can: c.room.includes(id), mark: c.marks[id] ?? null });
      if (ph === "land") Object.assign(v.case, { spot: c.spot, name: c.name, marks: c.marks, best: c.best, gain: c.gain, truthAt: 900 + 160 * Object.keys(c.marks).length, long: 9000 });
    }
    if (["deal", "funny", "laugh"].includes(ph)) {
      const x = this.ooc, open = ph !== "deal"; v.ooc = { no: this.o + 1, line: x.line, tape: !!x.tape, flip: !!x.flip, asker: x.asker || 0 }; if (x.flip && me && ph === "deal") { v.ooc.ideas = x.ideas[id] || null; v.ooc.wrote = x.plays.find((q) => q.p === id)?.a ?? null; v.ooc.yours = x.flip.who === id; } if (x.flip && ph === "laugh") Object.assign(v.ooc, { real: this.ask(x.flip.q, this.player(x.flip.who)), owner: x.flip.who }); if (tv) v.ooc.pile = x.pile; if (me && ph === "deal") { v.ooc.hand = x.hands[id] || null; v.ooc.mine = x.plays.find((q) => q.p === id)?.ids || null; }
      if (open) v.ooc.plays = x.plays.map((q) => ({ id: q.id, a: q.a, b: q.b, ...(me ? { mine: q.p === id } : {}), ...(ph === "laugh" ? { p: q.p, from: q.from, about: q.about, votes: q.votes } : {}) })); if (me && ph === "funny") v.ooc.pick = x.votes[id] ?? null; if (ph === "laugh") Object.assign(v.ooc, { win: x.win, gain: x.gain, same: x.same });
    }
    if (["board", "tell", "tap", "caught", "snap"].includes(ph)) { v.spots = this.spots; v.far = this.far(); }
    if (["tell", "tap", "caught"].includes(ph)) {
      const x = this.tap, show = ph === "caught", self = id === x.who; v.tap = { no: this.t + 1, of: this.trap.length, last: x.last, step: x.step, ask: this.ask(x.q, this.telling ? this.player(x.who) : some), text: ph === "tell" ? null : this.telling ? x.said : x.truth };
      if (this.telling || self || show) v.tap.who = x.who; if (self && ph === "tell") Object.assign(v.tap, { truth: x.truth, ask: this.Q(x.q)[0], ideas: x.ideas, said: x.said }); if (me && ph === "tap") v.tap.pick = x.picks[id] ?? null;
      if (show) { Object.assign(v.tap, { truth: x.truth, straight: x.straight, right: x.right, free: x.free, blamed: x.blamed, picks: x.picks }); if (tv) v.tap.before = x.before; }
    }
    if (ph === "snap") v.out = this.out;
    if (ph === "end") { const best = (k) => { const m = Math.max(...this.players.map((p) => p[k])); return { n: m, ids: m > 0 ? this.players.filter((p) => p[k] === m).map((p) => p.id) : [] }; }; Object.assign(v.end, { out: this.out, best: { liar: best("fooled"), nose: best("found"), hand: best("read"), laugh: best("laughs") }, sealed: this.sealed ? (tv ? true : id === this.sealed.who) : false }); if (me) { const c = this.cases.find((x) => x.artist === id && x.strokes); if (c) v.end.keep = { strokes: c.strokes, text: c.name || scale(c.q).draw }; } }
    return v;
  }
}
