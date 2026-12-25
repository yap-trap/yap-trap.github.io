// The rules of the first two rounds: Confess, then Rumors. No screens and no network here, so it can be tested on its own.
import { QUESTIONS, REGULAR, PRETEND, kind, festive } from "./questions.js";
export const COLORS = ["#ffc928", "#12a5a0", "#ff7a1a", "#f0569b", "#7f8cff", "#6cc24a", "#e8504a", "#c9b59a"];
export const TIME = { confess: 150, write: 130, vote: 35, rate: 22, sketch: 85, place: 24, deal: 30, flip: 60, tape: 45, funny: 32, tell: 40, tap: 20 }, INTRO = 2600, GRACE = 1600, GOAL = 2, MAXLEN = 70;
// what each person is asked for, in order: a story for Rumors first, then something about them, then something they'd say
const ORDER = ["story", "me", "talk", "story", "me"], PAIR = ["story", "story", "me", "talk", "me"]; // two people each get two turns in Rumors
export const key = (t) => t.toLowerCase().replace(/^(a|an|the|that|my|in|on)\s+/, "").replace(/[^\p{L}\p{N}]/gu, "");
export const tidy = (t) => String(t ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAXLEN).replace(/(?<!\.)\.$/, "").trim();
export const fail = (m) => { throw new Error(m); };

export class Round {
  constructor({ rand = Math.random, now = Date.now, recent = [], family = [], rumors = {}, xmas = false } = {}) { Object.assign(this, { xmas, family, rumors, rand, now, phase: "lobby", players: [], seq: 0, decks: {}, recent: [...recent], turns: [], at: -1, end: 0, stage: 0 }); }
  mix(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  player(id) { return this.players.find((p) => p.id === id); }
  get captain() { return (this.players.find((p) => !p.bot && p.online) || {}).id; }
  get turn() { return this.turns[this.at]; }
  get goal() { return GOAL; } per(n) { return n <= 3 ? 2 : 1; } scored() { return ["reveal", "end"].includes(this.phase); } timed() { return ["confess", "write", "vote"].includes(this.phase); }
  live() { return this.players.filter((p) => p.online); }
  add(name, bot = false) {
    if (this.players.length >= 8) fail("This room is full. Eight is the most.");
    name = tidy(name).slice(0, 12).trim(); if (!name) fail("Type a name first.");
    if (this.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) fail(`There's already a ${name}. Try another name.`);
    const p = { id: ++this.seq, name, bot, online: true, color: COLORS.find((c) => !this.players.some((q) => q.color === c)), score: 0, puppet: null, rev: 0, slips: [], tasks: [], fooled: 0, found: 0, asked: 0, rumor: bot ? null : this.rumors[name.toLowerCase()] || null };
    this.players.push(p); if (this.phase === "confess") this.draw(p); return p.id;
  }
  remove(id) { if (this.phase !== "lobby") fail("Wait for the round to finish."); this.players = this.players.filter((p) => p.id !== id); }
  setPuppet(id, puppet) { const p = this.player(id); p.puppet = puppet; p.rev++; }
  // ---- questions
  nextQ(k = "story", xmas = false) {
    const d = k + (xmas ? "+" : ""); if (!this.decks[d]?.length) { const all = this.mix(QUESTIONS.map((_, i) => i).filter((i) => kind(i) === k && festive(i) === xmas)); this.decks[d] = [...all.filter((i) => !this.recent.includes(i)), ...this.recent.filter((i) => all.includes(i))]; }
    const q = this.decks[d].shift(); this.recent = [...this.recent.filter((x) => x !== q), q]; return q; // the whole list is remembered, so nothing repeats until everything has been asked, and then the oldest comes back first
  }
  // questions the family wrote themselves are numbered from 1000. They go to people who didn't write them, least asked first.
  Q(q) { const f = this.family[q - 1000]; return f ? [f.text, f.text, []] : QUESTIONS[q]; }
  asker(q) { return this.family[q - 1000]?.by || ""; }
  theirs(p) {
    if (p.bot) return null; // a pretend player has nothing sensible to say to these
    const had = [p.q, ...p.slips.map((s) => s.q)], now = (i) => this.players.filter((o) => o.q === i || o.slips.some((s) => s.q === i)).length, me = p.name.toLowerCase();
    const l = this.mix(this.family.map((f, i) => [f, i + 1000])).filter(([f, i]) => f.by.toLowerCase() !== me && !had.includes(i) && now(i) < 2).sort(([a, i], [b, j]) => a.n - b.n || now(i) - now(j))[0]; if (!l) return null; l[0].n++; return l[1];
  }
  wondering(p, text) {
    text = tidy(text); if (text.replace(/[^\p{L}\p{N}]/gu, "").length < 4) fail("Write a little more."); if (p.asked >= 3) fail("Three each. Save some for next time."); if (this.family.some((f) => key(f.text) === key(text))) fail("Somebody already asked that.");
    this.family.push({ text, by: p.name, n: 0 }); p.asked = (p.asked || 0) + 1; if (this.family.length > 60 && this.phase === "lobby") this.family.splice(this.family.findIndex((f) => f.n === Math.max(...this.family.map((x) => x.n))), 1);
  }
  // At Christmas everybody gets one or two Christmas questions. Swap one away and you won't see another.
  draw(p, swap) { const n = p.slips.length, o = this.players.length === 2 ? PAIR : ORDER, k = o[n % o.length]; if (swap && festive(p.q)) p.plain = true; p.q = (k !== "story" ? this.theirs(p) : null) ?? this.nextQ(k, this.xmas && !p.plain && k !== "talk" && n % 3 === p.id % 2); }
  canned(q, taken) { const seen = new Set(taken.map(key)); return this.mix(this.Q(q)[2]).find((a) => !seen.has(key(a))) || this.mix(REGULAR.flatMap((x) => x[2])).find((a) => !seen.has(key(a))); }
  clock(phase, extra = 0) { this.phase = phase; this.stage++; this.end = this.now() + TIME[phase] * 1000 + extra; this.plans = []; }
  plan(p, lo, hi, fn) { this.plans.push({ t: this.now() + INTRO + (lo + this.rand() * (hi - lo)) * 1000, id: p.id, fn }); }
  // ---- moving on
  start() {
    if (this.live().length < 2) fail("You need two people, or one and a pretend player.");
    for (const p of this.players) Object.assign(p, { score: 0, slips: [], tasks: [], fooled: 0, found: 0, enough: false, plain: false, helps: 0 }), this.draw(p);
    this.turns = []; this.at = -1; this.clock("confess", INTRO);
    for (const p of this.players.filter((q) => q.bot)) for (let i = 0; i < this.goal; i++) this.plan(p, 5 + i * 9, 13 + i * 11, () => this.slip(p, this.canned(p.q, p.slips.map((s) => s.text))));
  }
  slip(p, text) {
    text = tidy(text); if (text.replace(/[^\p{L}\p{N}]/gu, "").length < 2) fail("Write a little more.");
    p.slips.push({ q: p.q, text }); this.draw(p); if (p.slips.length === this.goal) p.enough = true;
  }
  confessed(p) { return p.enough && p.slips.length > 0; }
  toWrite() {
    if (!this.players.some((p) => p.slips.length)) { this.end = this.now() + 45000; return; }
    const ps = this.players.filter((p) => p.online || p.slips.length), n = ps.length, per = this.per(n);
    for (const p of ps) p.tasks = [];
    let list = []; for (let k = 0; k < per; k++) list.push(...this.mix(ps.filter((p) => p.slips.length > k)).map((p) => ({ who: p.id, k })));
    for (let i = 1; i < list.length; i++) if (list[i].who === list[i - 1].who) { const j = list.findIndex((x, m) => m > i && x.who !== list[i].who); if (j > 0) [list[i], list[j]] = [list[j], list[i]]; }
    const picks = new Map(ps.map((p) => [p.id, this.mix(p.slips).sort((a, b) => (kind(b.q) === "story") - (kind(a.q) === "story"))]));
    this.turns = list.map(({ who, k }) => { const s = picks.get(who)[k]; s.used = "fake"; return { who, k, q: s.q, truth: s.text, lies: [], votes: {}, wish: null }; });
    // everyone lies about other people first, then about themselves
    const others = n === 2 ? 0 : n === 3 ? 1 : 2, ring = this.mix(ps), base = Math.floor(this.rand() * 99);
    this.turns.forEach((t, i) => { const from = ring.findIndex((p) => p.id === t.who); for (let j = 0; j < others; j++) ring[(from + 1 + ((base + t.k * others + j) % (n - 1))) % n].tasks.push({ turn: i, text: null, ghost: 0 }); });
    this.turns.forEach((t, i) => { const p = this.player(t.who); for (let k = 0; k < (n === 2 ? 2 : 1); k++) p.tasks.push({ turn: i, self: true, text: null, ghost: 0 }); });
    this.clock("write", INTRO);
    for (const p of ps.filter((q) => q.bot)) p.tasks.forEach((t, i) => this.plan(p, 5 + i * 7, 12 + i * 9, () => { t.text = this.canned(this.turns[t.turn].q, this.used(t.turn)); }));
  }
  used(i) { return [this.turns[i].truth, ...this.players.flatMap((p) => p.tasks.filter((t) => t.turn === i && t.text).map((t) => t.text))]; }
  task(p) { return p.tasks.find((t) => t.text === null && !t.ghost); }
  // quick writers cover for whoever has the most left; the points still go to the slow writer
  help(p) {
    const mine = this.players.flatMap((o) => o.tasks).find((t) => t.ghost === p.id && t.text === null); if (mine) return mine;
    if (this.players.length === 2) return null; // the only one who could help is the one who has to guess
    if (p.bot || p.enoughHelp || p.helps >= 2 || this.task(p)) return null;
    const slow = this.players.filter((o) => o !== p && !o.bot).map((o) => [o, o.tasks.filter((t) => t.text === null && !t.ghost)]).filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length);
    for (const [, l] of slow) { const t = [...l].reverse().find((x) => this.turns[x.turn].who !== p.id && !p.tasks.some((m) => m.turn === x.turn)); if (t) { t.ghost = p.id; p.helps++; return t; } }
    return null;
  }
  owner(task) { return this.players.find((p) => p.tasks.includes(task)); }
  // more: with two people, both lies about yourself come in together
  lie(p, text, turn, more) {
    const l = [text, ...(more === undefined ? [] : [more])].map(tidy); if (l.some((x) => x.replace(/[^\p{L}\p{N}]/gu, "").length < 2)) fail("Write a little more.");
    const t = this.task(p) || this.help(p); if (!t) return; if (turn !== undefined && t.turn !== turn) return; const x = this.turns[t.turn], had = p.tasks.filter((k) => k.turn === t.turn && k.text).map((k) => k.text);
    if (x.who === p.id) { if (l.some((a) => key(a) === key(x.truth))) fail("That's your real answer. Write a lie."); if (new Set([...had, ...l].map(key)).size < had.length + l.length) fail("Make them two different lies."); }
    t.text = l[0]; if (l[1]) { const b = this.blanks(p, t.turn)[0]; if (b) b.text = l[1]; } if (!this.task(p)) this.help(p);
  }
  blanks(p, turn) { return p.tasks.filter((k) => k.turn === turn && k.text === null && !k.ghost); }
  written(p) { return !p.tasks.some((t) => t.text === null && !t.ghost); }
  // a helper never holds up the room: once the owner has caught up, an unfinished favour goes back to them
  reclaim() { for (const p of this.players) if (!this.task(p)) for (const t of p.tasks) if (t.text === null) t.ghost = 0; }
  toVote() {
    this.at++; const t = this.turn; if (!t) return this.finish();
    this.lineup(t, this.players.flatMap((p) => p.tasks.filter((k) => k.turn === this.at && k.text).map((k) => ({ p: p.id, text: k.text, help: k.ghost }))), t.who);
    this.clock("vote", this.at === 0 ? INTRO : 700);
    for (const p of this.players.filter((q) => q.bot)) this.plan(p, 1, 9, () => { const l = this.choices(p); if (!l.length) return; const right = l.find((o) => o.truth); this.vote(p, right && this.rand() < 0.42 ? right.id : l[Math.floor(this.rand() * l.length)].id); });
  }
  choices(p) { const t = this.turn, mine = (o) => o.by.includes(p.id) || o.help.includes(p.id); if (!t?.options || !t.room.includes(p.id)) return []; if (p.id === t.who) return t.options.filter((o) => !o.truth && !o.house && !mine(o)); return t.lucky.includes(p.id) ? [] : t.options.filter((o) => !mine(o)); }
  vote(p, id) { const o = this.choices(p).find((x) => x.id === id); if (!o) fail("You can't pick that one."); if (p.id === this.turn.who) this.turn.wish = id; else this.turn.votes[p.id] = id; }
  voted(p) { return !this.choices(p).length || (p.id === this.turn.who ? this.turn.wish !== null : p.id in this.turn.votes); }
  toReveal() {
    const t = this.turn, give = this.tally(t); if (t.wish !== null) { const o = t.options[t.wish], me = this.player(t.who); for (const w of o.by) give(w, 1); if (me) { me.rumor = { ask: this.ask(t.q, me), text: o.text }; if (!me.bot) this.rumors[me.name.toLowerCase()] = me.rumor; } } // the lie you liked best sticks to you, tonight and next time
    t.long = t.truthAt + 5200 + (t.wish !== null ? 1700 : 0); this.show("reveal", t.long);
  }
  finish() { this.phase = "end"; this.stage++; this.plans = []; this.end = 0; }
  // moves on when everyone's finished. Called after every action, every tick and every dropped phone.
  settle() {
    const all = (f) => this.live().length > 0 && this.live().every(f), t = this.now(), late = this.end && t >= this.end + GRACE;
    if (this.phase === "confess" && (late || all((p) => this.confessed(p)))) return this.toWrite(), true;
    if (this.phase === "write") this.reclaim();
    if (this.phase === "write" && (late || all((p) => this.written(p)))) return this.toVote(), true;
    if (this.phase === "vote") { if (all((p) => this.voted(p))) { if (!this.turn.done) this.turn.done = t + 1100; } else this.turn.done = 0; if (t >= this.end || (this.turn.done && t >= this.turn.done)) return this.toReveal(), true; }
    if (this.phase === "reveal" && t >= this.end) return this.toVote(), true;
    return false;
  }
  tick() {
    let moved = false; const t = this.now();
    if (this.plans?.length) for (const p of [...this.plans]) if (t >= p.t) { this.plans = this.plans.filter((x) => x !== p); const b = this.player(p.id); if (b) { try { p.fn(); } catch { /* the pretend player sits this one out */ } moved = true; } }
    return this.settle() || moved;
  }
  addPretend() { const n = this.mix(PRETEND.filter((x) => !this.players.some((p) => p.name === x)))[0]; return this.add(n, true); }
  // who = 0 is the TV
  act(who, m) {
    const boss = who === 0 || who === this.captain, p = this.player(who), only = () => boss || fail("Only the first person to join can do that.");
    if (m.do === "start") { only(); if (this.phase !== "lobby") return; this.start(); }
    else if (m.do === "pretend") { only(); if (this.phase !== "lobby") return; this.addPretend(); }
    else if (m.do === "drop") { only(); const b = this.player(m.id); if (b?.bot) this.remove(b.id); }
    else if (m.do === "wondering") { if (p && ["lobby", "end"].includes(this.phase)) this.wondering(p, m.text); }
    else if (m.do === "forget") { if (who === 0) { this.family.length = 0; for (const k of Object.keys(this.rumors)) delete this.rumors[k]; for (const o of this.players) o.rumor = null; } }
    else if (m.do === "again") { only(); if (this.phase !== "end") return; this.phase = "lobby"; this.stage++; for (const o of this.players) o.asked = 0; this.players = this.players.filter((q) => q.online); }
    else if (m.do === "more") { only(); if (this.timed()) this.end = Math.max(this.end, this.now()) + 30000; }
    else if (m.do === "next") { only(); if (m.stage !== undefined && m.stage !== this.stage) return; if (this.phase === "confess") this.toWrite(); else if (this.phase === "write") this.toVote(); else if (this.phase === "vote") this.toReveal(); else if (this.phase === "reveal") this.toVote(); else this.step?.(); }
    else if (!p) return;
    else if (this.phase === "confess") { if (m.do === "slip" && m.q === p.q) this.slip(p, m.text); if (m.do === "swap" && m.q === p.q) this.draw(p, true); if (m.do === "enough") p.slips.length ? (p.enough = true) : fail("Write one first."); if (m.do === "extra") p.enough = false; }
    else if (this.phase === "write") { if (m.do === "lie") this.lie(p, m.text, m.turn, m.more); if (m.do === "nohelp") { p.enoughHelp = true; for (const o of this.players) for (const t of o.tasks) if (t.ghost === p.id && t.text === null) t.ghost = 0; } }
    else if (this.phase === "vote") { if (m.do === "vote") this.vote(p, m.id); } else this.play?.(p, m);
    this.settle();
  }
  // counts one question's votes: who fell for what, who gets points, and how long the TV needs to show it
  tally(t, finder = 2) {
    const who = (id) => Object.entries(t.votes).filter(([, v]) => v === id).map(([p]) => +p), gain = {}, give = (id, n) => { gain[id] = (gain[id] || 0) + n; const p = this.player(id); if (p) p.score += n; };
    for (const o of t.options) { o.votes = who(o.id); if (o.truth) for (const id of [...o.votes, ...t.lucky]) { give(id, finder); const p = this.player(id); if (p) p.found++; } else for (const w of o.by) { if (o.votes.length) give(w, o.votes.length); const p = this.player(w); if (p) p.fooled += o.votes.length; } }
    t.gain = gain; t.order = [...t.options.filter((o) => !o.truth && !o.votes.length), ...t.options.filter((o) => !o.truth && o.votes.length).sort((a, b) => a.votes.length - b.votes.length)].map((o) => o.id);
    const hits = t.order.filter((id) => t.options[id].votes.length).length; t.truthAt = 1100 + (t.order.length - hits) * 420 + hits * 2700; return give;
  }
  show(phase, long) { this.phase = phase; this.stage++; this.plans = []; this.end = this.now() + long; }
  // one truth among the lies people typed. Matching lies share a slip, and typing the truth by accident counts as finding it.
  lineup(t, typed, who) {
    const T = key(t.truth), opts = [{ text: t.truth, truth: true, by: [], help: [] }]; Object.assign(t, { lucky: [], votes: {}, wish: null, stars: {}, done: 0 });
    for (const { p, text, help, decoy } of typed) { const k = key(text), same = opts.find((o) => key(o.text) === k); if (k === T) { if (p !== who && !t.lucky.includes(p)) t.lucky.push(p); } else if (same) { if (!same.by.includes(p)) same.by.push(p); } else opts.push({ text, by: [p], help: help ? [help] : [], decoy }); }
    while (opts.length < 4) opts.push({ text: this.canned(t.q, opts.map((o) => o.text)), by: [], help: [], house: true });
    t.options = this.mix(opts).map((o, id) => ({ ...o, id })); t.room = this.players.map((p) => p.id);
  }
  ask(q, p) { return this.Q(q)[1].replaceAll("{n}", p?.name || "someone").replace(/^\p{Ll}/u, (c) => (p?.name && !p.id ? c.toUpperCase() : c)); }
  doing(p) { return this.phase === "confess" ? { n: p.slips.length, ok: this.confessed(p) } : this.phase === "write" ? { n: p.tasks.filter((t) => t.text).length, of: p.tasks.length, ok: this.written(p) } : this.phase === "vote" ? { ok: this.voted(p), n: +this.voted(p) } : { n: 0, ok: true }; }
  // What one screen may know. Nobody's phone gets an answer it shouldn't have.
  view(id = 0) {
    const tv = id === 0, me = this.player(id), t = this.turn, v = { phase: this.phase, stage: this.stage, left: this.end ? this.end - this.now() : 0, captain: this.captain, me: id, at: this.at, of: this.turns.length,
      players: this.players.map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.online, rev: p.rev, has: !!p.puppet, rumor: p.rumor, asked: p.asked, said: !!p.said, ...(this.scored() || tv ? { score: p.score } : {}), ...this.doing(p) })) };
    if (this.xmas) v.xmas = true; if (tv) v.puppets = Object.fromEntries(this.players.map((p) => [p.id, p.puppet]));
    if (me && this.phase === "confess") Object.assign(v, { q: me.q, ask: this.Q(me.q)[0], asker: this.asker(me.q), count: me.slips.length, goal: this.goal, resting: this.confessed(me) });
    if (me && this.phase === "write") { const own = this.task(me), k = own || this.help(me), asks = [...new Set(me.tasks.map((z) => z.turn))]; if (k) { const x = this.turns[k.turn], mine = !!own && !!k.self; v.task = { turn: k.turn, key: me.tasks.filter((z) => z.text).length + "-" + k.turn + "-" + me.helps, self: mine, ...(mine ? { real: x.truth, blanks: this.blanks(me, k.turn).length } : {}), who: x.who, ask: own && k.self ? this.Q(x.q)[0] : this.ask(x.q, this.player(x.who)), n: asks.filter((i) => !me.tasks.some((z) => z.turn === i && z.text === null)).length + 1, of: asks.length, help: own ? 0 : this.owner(k).id }; } v.covered = me.tasks.filter((z) => z.ghost).map((z) => z.ghost); }
    if (t && ["vote", "reveal"].includes(this.phase)) {
      const show = this.phase === "reveal"; v.turn = { who: t.who, ask: this.ask(t.q, this.player(t.who)), options: t.options.map((o) => ({ id: o.id, text: o.text, ...(me ? { mine: o.by.includes(id) || o.help.includes(id) } : {}), ...(show ? { truth: !!o.truth, by: o.by, help: o.help, house: !!o.house, votes: o.votes } : {}) })) };
      if (me && !show) Object.assign(v.turn, { can: this.choices(me).map((o) => o.id), pick: id === t.who ? t.wish : (t.votes[id] ?? null), lucky: t.lucky.includes(id) });
      if (show) Object.assign(v.turn, { order: t.order, wish: t.wish, gain: t.gain, lucky: t.lucky, truthAt: t.truthAt, long: t.long, votes: t.votes });
    }
    if (this.phase === "end") { const best = (k) => { const m = Math.max(...this.players.map((p) => p[k])); return m > 0 ? this.players.filter((p) => p[k] === m).map((p) => p.id) : []; }; v.end = { top: best("score"), liar: best("fooled"), nose: best("found"), fooled: Math.max(0, ...this.players.map((p) => p.fooled)), found: Math.max(0, ...this.players.map((p) => p.found)) }; }
    return v;
  }
}
