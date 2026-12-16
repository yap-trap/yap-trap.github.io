import {choosePrompt, decks} from "./prompts.js";
import {stages, arcade, runs, items, shelf, START_COINS, INTRO, TEACH, COUNT, FACTS_PER_ROUND, coinsFor, placePoints} from "./stages.js";
import {FACTS, sameAnswer} from "./facts.js";
import {REVEAL, revealSteps} from "./reveal.js";
import {Boss} from "./boss.js";
import {Brains, LEVELS, LEVEL_ORDER, BOT_NAMES} from "./bots.js";
import {answersFor, SPARE} from "./house.js";

export const MIN = 2, MAX = 8, LIMIT = 60;
// Small rooms get extra "house" fakes so every vote has at least this many answers.
export const ANSWERS = 4;
export const points = {guess: 500, trick: 300, laugh: 200, recognized: 100, recall: 250, award: 200, star: 100, prize: 500};
export const AWARD_TIME = 4800;
// Seconds to write, vote and shop. "off" lets the captain move things along by hand.
export const timers = {
  relaxed: {label: "Relaxed", write: 100, vote: 50, shop: 45},
  speedy: {label: "Speedy", write: 60, vote: 30, shop: 30},
  off: {label: "No timer"}
};
export const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const validCode = code => typeof code === "string" && code.length === 5 && [...code].every(c => alphabet.includes(c));
export const clean = s => typeof s === "string" ? s.normalize("NFKC")
  .replace(/[\u0000-\u001f\u007f-\u009f​‪-‮⁦-⁩]/g, "")
  .trim().replace(/\s+/g, " ") : "";
const key = s => clean(s).toLowerCase().replace(/[.!?]+$/, "");
const check = (ok, reason) => { if (!ok) throw new Error(reason); };
const fresh = () => ({score: 0, gain: 0, stageGain: 0, earned: 0, coins: START_COINS, items: [],
  laughs: 0, fooled: 0, caught: 0, bravos: 0, worst: 0, late: false});

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Only the big screen owns an instance. Player IDs are public, reconnect keys
// live in the transport layer. view() is the only game data sent to phones.
export class Game {
  constructor(recent = [], clock = Date.now) {
    this.phase = "lobby";
    this.players = [];
    this.serial = 0;
    this.turn = 0;
    this.revision = 0;
    this.deck = decks[0];
    this.run = "short";
    this.timer = "relaxed";
    this.deadline = 0;
    this.recent = recent;
    this.plan = [];
    this.stage = -1;
    this.order = [];
    this.answers = [];
    this.votes = {};
    this.prompt = "";
    this.clock = clock;
    this.chat = [];
    // Stages already taught to this room, so intros can go short.
    this.taught = new Set();
    this.recentFacts = [];
    this.bravos = {};
    this.chatSerial = 0;
    this.brains = new Brains(this);
  }

  player(id) { return this.players.find(p => p.id === id); }
  // The captain is the first connected human; bots never run the room.
  get captain() { return this.players.find(p => !p.bot && p.online && !p.late)?.id ?? this.players.find(p => !p.bot && p.online)?.id; }
  // The hot seat. Fact or Fib has none: the truth comes from the fact itself.
  get star() { return this.kind === "yap" ? this.order[this.turn] : undefined; }
  get truthBy() { return this.kind === "fact" ? -1 : this.star; }
  get double() { return !!this.plan[this.stage]?.double; }
  get kind() { return this.plan[this.stage]?.kind; }
  get upcoming() { return this.plan[this.stage + 1]?.kind; }
  // Players the room waits for: connected and not waiting for the next round.
  get active() { return this.players.filter(p => p.online && !p.late); }
  has(p, item) { return p.items.includes(item); }

  add(name, avatar) {
    check(this.players.length < MAX, "This room is full. Try teaming up on one phone.");
    name = clean(name);
    check(name.length && name.length <= 14, "Pick a nickname with 1–14 characters.");
    check(!this.players.some(p => key(p.name) === key(name)), "Someone has that name. Pick another!");
    check(Number.isInteger(avatar) && avatar >= 0 && avatar < MAX, "Choose a character.");
    // Every player's character is their own. A bot gives way to a person;
    // a person who picked a taken one gets the nearest free one instead.
    const holder = this.players.find(p => p.avatar === avatar);
    if (holder?.bot) holder.avatar = this.freeFace(avatar);
    else if (holder) avatar = this.freeFace(avatar);
    const id = ++this.serial;
    const late = this.phase !== "lobby";
    this.players.push({id, name, avatar, online: true, ...fresh(), late});
    // Latecomers still get a turn in the hot seat, in the next Yap Trap stage.
    if (late && this.phase !== "final") {
      const later = this.plan.slice(this.stage + 1).find(s => s.kind === "yap");
      if (later) later.order.push(id);
      else if (this.kind === "yap") this.order.push(id);
    }
    return id;
  }

  // The free character closest after `prefer`, going round the list.
  freeFace(prefer = 0) {
    const used = new Set(this.players.map(p => p.avatar));
    for (let k = 1; k <= MAX; k++) { const a = (prefer + k) % MAX; if (!used.has(a)) return a; }
    throw new Error("Every character is taken.");
  }

  // Switch characters in the lobby; never to one another person has.
  setFace(id, avatar) {
    check(Number.isInteger(avatar) && avatar >= 0 && avatar < MAX, "Choose a character.");
    const me = this.player(id), holder = this.players.find(p => p.avatar === avatar);
    if (holder === me) return;
    check(!holder || holder.bot, "That character is taken.");
    if (holder) holder.avatar = me.avatar; // the bot takes your old one
    me.avatar = avatar;
  }

  remove(id) {
    check(this.phase === "lobby", "Return to the lobby to remove players.");
    this.players = this.players.filter(p => p.id !== id);
  }

  // Bots join from the lobby and take a free name and face.
  addBot(level = "normal") {
    check(this.phase === "lobby", "Add bots from the lobby.");
    check(this.players.length < MAX, "The room is full.");
    check(Object.hasOwn(LEVELS, level), "Pick a bot level.");
    const name = BOT_NAMES.find(n => !this.players.some(p => key(p.name) === key(n)));
    check(name, "No more bots available.");
    const used = new Set(this.players.map(p => p.avatar));
    const free = [...Array(MAX).keys()].filter(a => !used.has(a));
    const avatar = free[Math.floor(Math.random() * free.length)];
    const id = ++this.serial;
    this.players.push({id, name, avatar, online: true, bot: level, ...fresh(), late: false});
    this.brains.greet(this.player(id), this.clock());
    return id;
  }

  // Easy → Normal → Hard → Easy.
  cycleBot(id) {
    const p = this.player(id);
    check(p?.bot, "That’s not a bot.");
    p.bot = LEVEL_ORDER[(LEVEL_ORDER.indexOf(p.bot) + 1) % LEVEL_ORDER.length];
  }

  say(id, text, line) {
    this.chat = [...this.chat.slice(-5), {n: ++this.chatSerial, id, text, line, at: this.clock()}];
  }

  // Bluffing rounds and action games take turns, each action game once in a
  // random order, and the boss closes the show.
  makePlan() {
    const games = shuffle([...arcade]);
    return runs[this.run].order.map(k => k === "A" ? games.shift() : k);
  }

  // Memory blasts for the finale, built from what happened earlier in the run.
  recall() {
    const name = id => this.player(id)?.name;
    const names = (id, tied = []) => {
      const others = shuffle(this.players.filter(p => p.id !== id && !tied.includes(p.id)).map(p => p.name)).slice(0, 3);
      const choices = shuffle([name(id), ...others]);
      return {choices, answer: choices.indexOf(name(id))};
    };
    const realOnes = [], writers = [], games = [];
    for (const r of this.history.rounds) {
      const real = r.answers.find(a => a.real), fakes = r.answers.filter(a => !a.real);
      if (real && fakes.length && name(r.star)) {
        const choices = shuffle([real.text, ...shuffle(fakes).slice(0, 3).map(a => a.text)]);
        realOnes.push({text: `What did ${name(r.star)} really say?`, prompt: r.prompt, choices, answer: choices.indexOf(real.text)});
      }
      const best = [...fakes].sort((a, b) => b.voters.length - a.voters.length)[0];
      if (best && name(best.by) && this.players.length > 1) writers.push({text: "Who wrote this fake?", prompt: `“${best.text}”`, ...names(best.by)});
    }
    for (const [kind, best] of Object.entries(this.history.games)) {
      const top = Object.entries(best).sort((a, b) => b[1] - a[1])[0];
      const tied = Object.entries(best).filter(e => e[1] === top?.[1]).map(e => +e[0]);
      if (top && top[1] > 0 && name(+top[0])) games.push({text: kind === "hop" ? "Who climbed highest in Sky Hop?" : "Who went farthest in Road Rush?", ...names(+top[0], tied)});
    }
    // Mix the kinds of question so the two blasts feel different.
    const pools = shuffle([shuffle(realOnes), shuffle(writers), shuffle(games)]).filter(p => p.length);
    const list = [];
    for (let i = 0; list.length < 2 && i < 6; i++) { const q = pools[i % pools.length]?.shift(); if (q) list.push(q); }
    return list;
  }

  // A real show opens on a title card where the hosts say hello; a custom
  // plan (used for practice and tests) goes straight to its first stage.
  start(kinds, opening = !kinds) {
    check(this.players.length >= MIN, `You need at least ${MIN} players. Add a bot!`);
    check(this.players.some(p => !p.bot), "Someone has to play!");
    check(this.players.every(p => p.online), "Wait for everyone to connect or remove offline players.");
    this.awards = [];
    this.plan = (kinds || this.makePlan()).map(k => ({kind: k === "yap2" ? "yap" : k, double: k === "yap2", order: []}));
    // Everyone gets one turn in the hot seat, spread over the About You rounds.
    const yaps = this.plan.filter(s => s.kind === "yap");
    if (yaps.length) shuffle(this.players.map(p => p.id)).forEach((id, i) => yaps[i % yaps.length].order.push(id));
    // Fact or Fib plays a couple of facts nobody has seen lately.
    for (const s of this.plan.filter(s => s.kind === "fact")) {
      const fresh = FACTS.map((_, i) => i).filter(i => !this.recentFacts.includes(i));
      s.order = shuffle(fresh.length >= FACTS_PER_ROUND ? fresh : FACTS.map((_, i) => i)).slice(0, FACTS_PER_ROUND);
      this.recentFacts = [...this.recentFacts, ...s.order].slice(-40);
    }
    for (const p of this.players) Object.assign(p, fresh());
    this.history = {rounds: [], games: {}};
    this.stage = -1;
    if (!opening) return this.nextStage();
    this.phase = "open";
    this.revision++;
    // The first show in a room explains itself; later ones just say hello.
    this.premiere = !this.taught.has("open");
    this.taught.add("open");
    this.setDeadline();
  }

  limit(phase) {
    if (phase === "play") return stages[this.kind].time;
    if (phase === "open") return this.premiere ? 26 : 17;
    if (phase === "intro") return (this.teach ? TEACH : INTRO) + (arcade.includes(this.kind) ? COUNT : 0);
    if (phase === "awards") return (2500 + AWARD_TIME * this.awards.length) / 1000;
    return timers[this.timer]?.[phase] || 0;
  }
  setDeadline() { this.deadline = this.limit(this.phase) ? this.clock() + this.limit(this.phase) * 1000 : 0; }

  nextStage() {
    this.stage++;
    if (this.stage >= this.plan.length) return this.finish();
    this.phase = "intro";
    this.revision++;
    this.result = null;
    // The first time a stage shows up for this room, the host teaches it in full.
    this.teach = !this.taught.has(this.kind);
    this.taught.add(this.kind);
    for (const p of this.players) { p.late = false; p.stageGain = 0; p.gain = 0; }
    this.setDeadline();
  }

  begin() {
    if (this.kind === "yap" || this.kind === "fact") {
      this.order = this.plan[this.stage].order;
      this.turn = 0;
      // A stage can be empty if everyone's turn came earlier; skip it.
      if (!this.order.length) return this.endStage();
      return this.write();
    }
    this.phase = "play";
    this.revision++;
    this.seed = Math.floor(Math.random() * 2 ** 31);
    this.started = this.clock();
    this.best = {};
    this.live = {};
    this.boss = this.kind === "boss" ? new Boss(this.active, this.clock(), Math.random, this.recall()) : null;
    this.bossState = this.boss?.state;
    this.lastTick = this.clock();
    this.ending = false;
    this.setDeadline();
  }

  write() {
    this.phase = "write";
    this.revision++;
    if (this.kind === "fact") {
      this.fact = FACTS[this.order[this.turn]];
      this.prompt = this.fact.text;
    } else {
      this.fact = null;
      this.prompt = choosePrompt(this.deck, this.recent);
      this.recent = [...this.recent.filter(q => q !== this.prompt), this.prompt];
    }
    this.answers = [];
    this.votes = {};
    this.bravos = {};
    this.critic = null;
    this.revealDone = false;
    this.peeks = {};
    this.overtime = false;
    for (const p of this.players) { p.gain = 0; p.late = false; }
    this.setDeadline();
  }

  // The hot seat's truth plus at least one fake; the house fills in the rest.
  // Fact or Fib already knows the truth, so one fake is enough.
  get canVote() {
    if (this.kind === "fact") return this.answers.length >= 1;
    return this.answers.some(a => a.by === this.star) && this.answers.length >= 2;
  }

  answer(id, value) {
    check(!this.player(id).late, "You’ll jump in next round!");
    const text = clean(value);
    check(text && text.length <= LIMIT, "Write a short answer first.");
    check(!this.answers.some(a => a.by === id), "Already locked in.");
    check(!this.fact || !sameAnswer(text, this.fact.answer), "That’s the real answer! Write a fake instead.");
    // Two fakes may not match, but matching the hot seat's truth (either way round)
    // is allowed: refusing it would tell a faker what the truth is.
    const clash = this.answers.find(a => key(a.text) === key(text));
    check(!clash || clash.by === this.star || id === this.star, "Great minds think alike! Try a different answer.");
    this.answers.push({by:id, text});
    this.settle();
  }

  // Moves on once everyone connected has finished, so one dropped phone
  // can't freeze the room.
  settle() {
    if (this.phase === "write") {
      const done = this.active.every(p => this.answers.some(a => a.by === p.id));
      if ((done || this.overtime) && this.canVote) this.vote();
    } else if (this.phase === "vote") {
      // Done when everyone has voted and given (or skipped) their Bravo.
      const voters = this.active.filter(p => this.options(p.id).length);
      const done = p => this.votes[p.id] !== undefined && (p.id === this.star || this.bravos[p.id] !== undefined);
      if (voters.every(done) && Object.keys(this.votes).length) this.reveal();
    } else if (this.phase === "shop") {
      if (this.active.every(p => this.shopped.has(p.id))) this.nextStage();
    }
  }

  vote() {
    check(this.canVote, "We need the hot-seat answer and at least two bluffs.");
    this.phase = "vote";
    this.revision++;
    if (this.fact) this.answers.push({by: -1, text: this.fact.answer});
    const truth = this.answers.find(a => a.by === this.truthBy);
    if (truth) this.answers = this.answers.filter(a => a === truth || !sameAnswer(a.text, truth.text));
    // Small rooms: top up with house fakes so nobody faces a coin flip.
    const taken = new Set(this.answers.map(a => key(a.text)));
    const spares = this.fact ? shuffle([...this.fact.fakes]) : shuffle([...answersFor(this.prompt)]).concat(shuffle([...SPARE]));
    for (const text of spares) {
      if (this.answers.length >= ANSWERS) break;
      if (taken.has(key(text)) || this.answers.some(a => sameAnswer(a.text, text))) continue;
      taken.add(key(text));
      this.answers.push({by: 0, text, house: true});
    }
    shuffle(this.answers);
    // Peek crosses out one fake that isn't yours.
    for (const p of this.players) {
      const fakes = this.answers.flatMap((a, i) => a.by !== p.id && a.by !== this.truthBy ? [i] : []);
      if (this.has(p, "peek") && p.id !== this.star && fakes.length > 1) this.peeks[p.id] = fakes[Math.floor(Math.random() * fakes.length)];
    }
    this.setDeadline();
  }

  // Indexes of answers a player may pick: never their own.
  options(id) { return this.answers.flatMap((a, i) => a.by === id ? [] : [i]); }

  pick(id, index) {
    check(!this.player(id).late, "You’ll jump in next round!");
    check(Number.isInteger(index) && this.answers[index] && this.answers[index].by !== id, "Pick someone else’s answer.");
    check(this.votes[id] === undefined, "Already voted.");
    this.votes[id] = index;
    this.settle();
  }

  // A Bravo is a thumbs-up for a favourite answer. -1 skips it.
  bravo(id, index) {
    check(!this.player(id).late, "You’ll jump in next round!");
    check(id !== this.star, "Your vote already picks your favourite.");
    check(this.bravos[id] === undefined, "You already gave your Bravo.");
    check(index === -1 || (Number.isInteger(index) && this.answers[index] && this.answers[index].by !== id), "Bravo someone else’s answer.");
    this.bravos[id] = index;
    this.settle();
  }

  reveal() {
    this.phase = "reveal";
    this.revision++;
    this.deadline = 0;
    const truthBy = this.truthBy;
    this.answers.forEach((answer, i) => {
      const author = this.player(answer.by);
      answer.voters = [];
      answer.bravos = Object.values(this.bravos).filter(b => b === i).length;
      answer.real = answer.by === truthBy;
      answer.laugh = this.votes[this.star] === i && !!author;
      if (answer.laugh) {
        author.gain += points.laugh;
        author.laughs++;
      }
      for (const p of this.players) {
        if (p.id === this.star || this.votes[p.id] !== i) continue;
        answer.voters.push(p.id);
        if (answer.real) {
          p.gain += points.guess;
          p.caught++;
          if (author) author.gain += points.recognized;
        } else if (author) {
          author.gain += this.has(author, "ham") ? points.trick * 1.5 : points.trick;
          author.fooled++;
        }
      }
    });
    this.judge();
    // What each card is worth, as the big screen shows it (items and double rounds included).
    const times = p => (p && this.has(p, "double") ? 2 : 1) * (this.double ? 2 : 1);
    for (const a of this.answers) {
      const author = this.player(a.by);
      a.points = a.real ? points.guess * (this.double ? 2 : 1) :
        author ? a.voters.length * (this.has(author, "ham") ? points.trick * 1.5 : points.trick) * times(author) : 0;
    }
    if (this.critic) this.critic.bonus = this.critic.stars * points.star * times(this.player(this.critic.by));
    for (const p of this.players) {
      if (this.has(p, "double")) p.gain *= 2;
      if (this.double) p.gain *= 2;
      p.score += p.gain;
      p.stageGain += p.gain;
    }
    this.history?.rounds.push({prompt: this.prompt, star: this.star,
      answers: this.answers.map(({by, text, real, voters}) => ({by, text, real, voters: [...voters]}))});
    // The big screen plays the reveal on this schedule; phones follow along.
    this.revealAt = this.clock();
    this.revealLength = revealSteps(this.answers, this.critic).length;
    if (this.timer !== "off") this.deadline = this.revealAt + this.revealLength + REVEAL.linger;
  }

  // The Critic's Pick: the fake the room loved most, rated out of five stars.
  judge() {
    const voters = this.active.filter(p => p.id !== this.star).length;
    const list = this.answers.map((a, i) => ({a, i, author: this.player(a.by)}))
      .filter(x => !x.a.real && x.author)
      .map(x => ({...x, love: x.a.bravos + (x.a.laugh ? 1 : 0), fooled: x.a.voters.length}));
    list.sort((x, y) => y.love - x.love || y.fooled - x.fooled || Math.random() - .5);
    const best = list[0];
    if (!best || (!best.love && !best.fooled)) { this.critic = null; return; }
    const stars = Math.min(5, 1 + (best.fooled >= 1) + (best.fooled >= Math.max(2, Math.ceil(voters / 2))) + (best.a.bravos >= 2) + !!best.a.laugh);
    this.critic = {index: best.i, stars, by: best.author.id};
    best.author.gain += stars * points.star;
    best.author.bravos += best.a.bravos;
    for (const x of list) if (x !== best) x.author.bravos += x.a.bravos;
  }

  next() {
    if (this.turn + 1 < this.order.length) { this.turn++; this.write(); }
    else this.endStage();
  }

  // Action games: phones report their own progress; the boss lives here.
  input(id, data) {
    if (this.phase !== "play" || !data || typeof data !== "object") return;
    const p = this.player(id);
    if (!p || p.late) return;
    if (this.boss) return this.boss.input(id, data, this.clock());
    const num = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;
    const s = Math.max(0, Math.min(9999, Math.floor(num(data.s))));
    this.live[id] = [num(data.x), num(data.y), s, Number(data.f) | 0];
    this.best[id] = Math.max(this.best[id] || 0, s);
  }

  liveView() {
    if (this.phase !== "play") return null;
    if (this.boss) return {kind: "boss", ...this.boss.view(this.clock())};
    return {kind: this.kind, players: this.live, best: this.best};
  }

  endPlay() {
    const list = this.players.filter(p => !p.late);
    if (this.boss) {
      const view = this.boss.view(this.clock());
      const top = Math.max(1, ...view.players.map(p => p.dmg));
      const won = view.state === "won";
      this.result = won ? "won" : "lost";
      if (!won) this.brains.bossOver(false, this.clock());
      for (const p of list) {
        const mine = view.players.find(q => q.id === p.id);
        const dmg = mine?.dmg || 0;
        const awards = Object.values(view.awards || {}).filter(id => id === p.id).length;
        p.gain = (won ? 500 : 150) + Math.round(900 * dmg / top / 50) * 50 + (mine?.recall || 0) * points.recall + awards * points.award;
        p.stat = dmg;
        if (!p.online && !dmg && !mine?.recall) p.gain = 0;
      }
    } else {
      if (this.history) this.history.games[this.kind] = {...this.best};
      for (const p of list) {
        p.stat = this.best[p.id] || 0;
        const rank = list.filter(q => (this.best[q.id] || 0) > p.stat).length;
        p.gain = !p.online && !p.stat ? 0 : placePoints(rank, list.length);
      }
    }
    for (const p of list) {
      if (this.has(p, "double")) p.gain *= 2;
      p.score += p.gain;
      p.stageGain = p.gain;
    }
    this.boss = null;
    this.endStage();
  }

  endStage() {
    const list = this.players.filter(p => !p.late);
    // Track everyone's lowest place for the Comeback award.
    const order = [...list].sort((a, b) => b.score - a.score);
    for (const p of list) p.worst = Math.max(p.worst, order.findIndex(q => q.score === p.score));
    const low = Math.min(...list.map(p => p.stageGain));
    for (const p of this.players) {
      const rank = list.filter(q => q.stageGain > p.stageGain).length;
      p.earned = p.late || (!p.online && !p.stageGain) ? 0 : coinsFor(rank, list.length, p.stageGain === low);
      p.coins += p.earned;
      p.items = [];
    }
    if (this.stage + 1 >= this.plan.length) return this.giveAwards();
    this.phase = "shop";
    this.revision++;
    this.shopped = new Set();
    this.setDeadline();
  }

  buy(id, item) {
    const p = this.player(id);
    check(shelf(this.upcoming).includes(item), "That’s not in the shop right now.");
    check(!this.has(p, item), "You already have that.");
    check(!this.shopped.has(id), "You’re already set. Wait for the next stage.");
    check(p.coins >= items[item].cost, "Not enough coins.");
    p.coins -= items[item].cost;
    p.items.push(item);
  }

  // The Critic's awards, worth points before the podium. Ties share.
  giveAwards() {
    const list = this.players.filter(p => !p.late);
    const order = [...list].sort((a, b) => b.score - a.score);
    const rank = p => order.findIndex(q => q.score === p.score);
    const best = (title, stat) => {
      const top = Math.max(0, ...list.map(stat));
      const ids = top > 0 ? list.filter(p => stat(p) === top).map(p => p.id) : [];
      // An award most of the room shares isn't much of an award.
      return ids.length && ids.length <= Math.max(1, Math.floor(list.length / 2)) ? {title, ids, stat: top} : null;
    };
    this.awards = [
      best("Master Faker", p => p.fooled),
      best("Mind Reader", p => p.caught),
      best("Class Clown", p => p.bravos + p.laughs),
      list.length > 2 ? best("Comeback", p => p.worst - rank(p)) : null
    ].filter(Boolean);
    for (const a of this.awards) for (const id of a.ids) this.player(id).score += points.prize;
    if (!this.awards.length) return this.finish();
    this.phase = "awards";
    this.revision++;
    this.setDeadline();
  }

  finish() {
    this.phase = "final";
    this.revision++;
    this.deadline = 0;
    this.finalAt = this.clock();
  }

  lobby() {
    this.phase = "lobby";
    this.revision++;
    this.answers = [];
    this.votes = {};
    this.order = [];
    this.plan = [];
    this.stage = -1;
    this.turn = 0;
    this.prompt = "";
    this.deadline = 0;
    this.boss = null;
    for (const p of this.players) Object.assign(p, fresh());
  }

  // Called by the screen several times a second. Returns true if the phase or
  // anything phones show changed.
  tick() {
    const now = this.clock();
    let changed = false;
    if (this.phase === "play" && this.boss) {
      // The clock stops while everyone answers a memory blast.
      if (this.boss.paused && this.boss.state !== "won") this.deadline += now - this.lastTick;
      this.lastTick = now;
      this.boss.step(now, id => this.player(id)?.online);
      // After the knockout, leave time for the awards before the final scores.
      if (this.boss.state === "won" && !this.ending) { this.ending = true; this.deadline = this.boss.until; this.brains.bossOver(true, now); changed = true; }
      // Phones resync their clocks whenever the fight pauses or resumes.
      if (this.boss.state !== this.bossState) { this.bossState = this.boss.state; changed = true; }
    }
    // Bots think on the same clock and may answer, vote, shop or talk.
    if (this.brains.step(now)) changed = true;
    // Phones learn when the reveal show is over so the captain can move on.
    if (this.phase === "reveal" && !this.revealDone && now >= this.revealAt + this.revealLength) { this.revealDone = true; changed = true; }
    if (!this.deadline || now < this.deadline) return changed;
    if (this.phase === "open") { this.nextStage(); return true; }
    if (this.phase === "intro") { this.begin(); return true; }
    if (this.phase === "awards") { this.finish(); return true; }
    if (this.phase === "reveal") { this.next(); return true; }
    if (this.phase === "play") { this.endPlay(); return true; }
    if (this.phase === "shop") { this.nextStage(); return true; }
    if (this.phase === "vote") { this.reveal(); return true; }
    // The hot seat left without answering: skip the round rather than wait forever.
    if (this.phase === "write" && this.kind !== "fact" && !this.answers.some(a => a.by === this.star) && !this.player(this.star)?.online) { this.next(); return true; }
    if (this.phase === "write" && !this.overtime) {
      // Time's up: vote if we can, otherwise wait on the missing answers.
      if (this.canVote) this.vote();
      else this.overtime = true;
      return true;
    }
    return false;
  }

  // A stale submission must never apply to a new question, even after a skip.
  act(id, msg) {
    check(id === 0 || this.player(id)?.online, "Reconnect to the room first.");
    const {action, value, revision, phase} = msg;
    check(revision === this.revision && phase === this.phase, "The room has moved on.");
    if (action === "answer" && this.phase === "write" && id) return this.answer(id, value);
    if (action === "pick" && this.phase === "vote" && id) return this.pick(id, value);
    if (action === "bravo" && this.phase === "vote" && id) return this.bravo(id, value);
    if (action === "buy" && this.phase === "shop" && id) return this.buy(id, value);
    if (action === "ready" && this.phase === "shop" && id) { this.shopped.add(id); return this.settle(); }
    if (action === "face" && this.phase === "lobby" && id) return this.setFace(id, value);
    check(id === 0 || id === this.captain, "Only the host or captain can do that.");
    if (action === "lobby") return this.lobby();
    switch (this.phase + "/" + action) {
      case "lobby/start": return this.start();
      case "lobby/deck": if (decks.includes(value)) this.deck = value; return;
      case "lobby/run": if (Object.hasOwn(runs, value)) this.run = value; return;
      case "lobby/timer": if (Object.hasOwn(timers, value)) this.timer = value; return;
      case "lobby/bot": return this.addBot(value || "normal");
      case "lobby/level": return this.cycleBot(value);
      case "lobby/kick": check(this.player(value)?.bot, "Only bots can be removed here."); return this.remove(value);
      case "intro/go":
        // Action games still get their 3-2-1.
        if (arcade.includes(this.kind)) { if (this.deadline - this.clock() > COUNT * 1000) this.deadline = this.clock() + COUNT * 1000; return; }
        return this.begin();
      case "awards/go": return this.finish();
      case "open/go": return this.nextStage();
      case "play/stop": return this.endPlay();
      case "shop/go": return this.nextStage();
      case "write/swap":
        if (this.kind === "fact") {
          const used = new Set([...this.order, ...this.recentFacts]);
          const spare = FACTS.map((_, i) => i).filter(i => !used.has(i));
          const pickFrom = spare.length ? spare : FACTS.map((_, i) => i).filter(i => i !== this.order[this.turn]);
          this.order[this.turn] = pickFrom[Math.floor(Math.random() * pickFrom.length)];
          this.recentFacts = [...this.recentFacts, this.order[this.turn]].slice(-40);
        }
        return this.write();
      case "write/close": return this.vote();
      case "write/skip": case "vote/skip": case "reveal/next": return this.next();
      case "vote/close": return this.reveal();
      default: throw new Error("That action isn’t available now.");
    }
  }

  view(id = 0) {
    const {phase, captain, star, turn, prompt, deck, run, timer, revision, players, stage, kind, upcoming} = this;
    const state = {phase, captain, star, round: turn + 1, total: this.order.length, prompt, teach: !!this.teach, double: this.double,
      deck, run, timer, revision, me: id, stage, kind, upcoming, plan: this.plan.map(s => s.kind),
      players: players.map(({id, name, avatar, online, late, bot, score, gain, stageGain, earned, coins, items, stat, laughs, fooled, caught}) =>
        ({id, name, avatar, online, late, bot, score, gain, stageGain, earned, coins, items, stat, laughs, fooled, caught})),
      chat: this.chat.filter(c => this.clock() - c.at < 6500).map(({n, id, text, line}) => ({n, id, text, line})),
      remaining: this.deadline && phase !== "reveal" ? Math.max(0, this.deadline - this.clock()) : null,
      premiere: !!this.premiere,
      limit: ["write", "vote", "shop", "play", "intro", "awards", "open"].includes(phase) ? this.limit(phase) : 0};
    if (phase === "intro") state.count = arcade.includes(kind) ? COUNT : 0;
    if (phase === "write") {
      state.ready = this.answers.map(a => a.by);
      state.mine = this.answers.find(a => a.by === id)?.text;
      state.overtime = !!this.overtime;
      state.canVote = this.canVote;
    }
    if (phase === "vote") {
      state.ready = Object.keys(this.votes).map(Number);
      state.picked = this.votes[id];
      state.bravo = this.bravos[id];
      state.crossed = this.peeks[id];
      state.options = this.answers.map(a => ({text:a.text, mine:a.by === id}));
    }
    if (phase === "reveal") {
      state.results = this.answers;
      state.critic = this.critic;
      state.shown = this.clock() - this.revealAt;
      state.length = this.revealLength;
      state.done = !!this.revealDone;
    }
    if (phase === "awards") { state.awards = this.awards; state.shown = this.clock() - (this.deadline - this.limit("awards") * 1000); }
    if (phase === "final") { state.shown = this.clock() - this.finalAt; state.awards = this.awards; }
    if (phase === "play") state.seed = this.seed;
    if (phase === "shop") { state.ready = [...this.shopped]; state.shelf = shelf(upcoming); state.result = this.result; }
    return state;
  }
}
