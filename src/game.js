import {choosePrompt, decks} from "./prompts.js";

export const MIN = 3, MAX = 8, LIMIT = 60;
export const points = {guess: 500, trick: 300, laugh: 200, recognized: 100};
// Seconds to write and to vote. "off" lets the captain move things along by hand.
export const timers = {
  relaxed: {label: "Relaxed", write: 100, vote: 50},
  speedy: {label: "Speedy", write: 60, vote: 30},
  off: {label: "No timer"}
};
export const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const validCode = code => typeof code === "string" && code.length === 5 && [...code].every(c => alphabet.includes(c));
export const clean = s => typeof s === "string" ? s.normalize("NFKC")
  .replace(/[\u0000-\u001f\u007f-\u009f​‪-‮⁦-⁩]/g, "")
  .trim().replace(/\s+/g, " ") : "";
const key = s => clean(s).toLowerCase().replace(/[.!?]+$/, "");
const check = (ok, reason) => { if (!ok) throw new Error(reason); };

function shuffle(list) {
  for (let i = list.length - 1; i; i--) {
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
    this.laps = 1;
    this.timer = "relaxed";
    this.deadline = 0;
    this.recent = recent;
    this.order = [];
    this.answers = [];
    this.votes = {};
    this.prompt = "";
    this.clock = clock;
  }

  player(id) { return this.players.find(p => p.id === id); }
  get captain() { return this.players.find(p => p.online && !p.late)?.id ?? this.players.find(p => p.online)?.id; }
  get star() { return this.order[this.turn]; }
  // Players the room waits for: connected and not waiting for the next round.
  get active() { return this.players.filter(p => p.online && !p.late); }

  add(name, avatar) {
    check(this.players.length < MAX, "This room is full. Try teaming up on one phone.");
    name = clean(name);
    check(name.length && name.length <= 14, "Pick a nickname with 1–14 characters.");
    check(!this.players.some(p => key(p.name) === key(name)), "Someone has that name. Pick another!");
    check(Number.isInteger(avatar) && avatar >= 0 && avatar < MAX, "Choose a character.");
    const id = ++this.serial;
    const late = this.phase !== "lobby";
    this.players.push({id, name, avatar, online: true, late, score: 0, gain: 0, laughs: 0, fooled: 0, caught: 0});
    // Latecomers still get a turn in the hot seat, at the end of the line.
    if (late && this.phase !== "final") this.order.push(id);
    return id;
  }

  remove(id) {
    check(this.phase === "lobby", "Return to the lobby to remove players.");
    this.players = this.players.filter(p => p.id !== id);
  }

  start() {
    check(this.players.length >= MIN, `You need at least ${MIN} players.`);
    check(this.players.every(p => p.online), "Wait for everyone to connect or remove offline players.");
    const ids = shuffle(this.players.map(p => p.id));
    this.order = this.laps === 2 ? ids.concat(shuffle([...ids])) : ids;
    // Never give someone two turns in a row when the second lap starts.
    if (this.laps === 2 && this.order[ids.length] === this.order[ids.length - 1]) {
      const i = ids.length;
      [this.order[i], this.order[i + 1]] = [this.order[i + 1], this.order[i]];
    }
    this.turn = 0;
    this.write();
  }

  limit(phase) { return timers[this.timer]?.[phase] || 0; }

  write() {
    this.phase = "write";
    this.revision++;
    this.prompt = choosePrompt(this.deck, this.recent);
    this.recent = [...this.recent.filter(q => q !== this.prompt), this.prompt];
    this.answers = [];
    this.votes = {};
    this.overtime = false;
    for (const p of this.players) { p.gain = 0; p.late = false; }
    this.deadline = this.limit("write") ? this.clock() + this.limit("write") * 1000 : 0;
  }

  get canVote() {
    return this.answers.some(a => a.by === this.star) && this.answers.length >= MIN;
  }

  answer(id, value) {
    check(!this.player(id).late, "You’ll jump in next round!");
    const text = clean(value);
    check(text && text.length <= LIMIT, "Write a short answer first.");
    check(!this.answers.some(a => a.by === id), "Already locked in.");
    check(!this.answers.some(a => key(a.text) === key(text)), "Great minds think alike! Try a different answer.");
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
      const voters = this.active.filter(p => this.options(p.id).length);
      if (voters.every(p => this.votes[p.id] !== undefined) && Object.keys(this.votes).length) this.reveal();
    }
  }

  vote() {
    check(this.canVote, "We need the hot-seat answer and at least two bluffs.");
    this.phase = "vote";
    this.revision++;
    shuffle(this.answers);
    this.deadline = this.limit("vote") ? this.clock() + this.limit("vote") * 1000 : 0;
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

  reveal() {
    this.phase = "reveal";
    this.revision++;
    this.deadline = 0;
    this.answers.forEach((answer, i) => {
      const author = this.player(answer.by);
      answer.voters = [];
      answer.real = answer.by === this.star;
      answer.laugh = this.votes[this.star] === i;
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
          author.gain += points.recognized;
        } else {
          author.gain += points.trick;
          author.fooled++;
        }
      }
    });
    for (const p of this.players) p.score += p.gain;
  }

  next() {
    if (this.turn + 1 >= this.order.length) {
      this.phase = "final";
      this.revision++;
      this.deadline = 0;
    } else { this.turn++; this.write(); }
  }

  lobby() {
    this.phase = "lobby";
    this.revision++;
    this.answers = [];
    this.votes = {};
    this.order = [];
    this.turn = 0;
    this.prompt = "";
    this.deadline = 0;
    for (const p of this.players) Object.assign(p, {score:0, gain:0, laughs:0, fooled:0, caught:0, late:false});
  }

  // Called by the screen a few times a second. Returns true if anything changed.
  tick() {
    if (!this.deadline || this.clock() < this.deadline) return false;
    if (this.phase === "vote") { this.reveal(); return true; }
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
    check(id === 0 || id === this.captain, "Only the host or captain can do that.");
    if (action === "lobby") return this.lobby();
    switch (this.phase + "/" + action) {
      case "lobby/start": return this.start();
      case "lobby/deck": if (decks.includes(value)) this.deck = value; return;
      case "lobby/laps": this.laps = value === 2 ? 2 : 1; return;
      case "lobby/timer": if (Object.hasOwn(timers, value)) this.timer = value; return;
      case "write/swap": return this.write();
      case "write/close": return this.vote();
      case "write/skip": case "vote/skip": case "reveal/next": return this.next();
      case "vote/close": return this.reveal();
      default: throw new Error("That action isn’t available now.");
    }
  }

  view(id = 0) {
    const {phase, captain, star, turn, prompt, deck, laps, timer, revision, players} = this;
    const state = {phase, captain, star, round: turn + 1, total: this.order.length, prompt,
      deck, laps, timer, revision, me: id, players: players.map(p => ({...p})),
      remaining: this.deadline ? Math.max(0, this.deadline - this.clock()) : null,
      limit: phase === "write" || phase === "vote" ? this.limit(phase) : 0};
    if (phase === "write") {
      state.ready = this.answers.map(a => a.by);
      state.mine = this.answers.find(a => a.by === id)?.text;
      state.overtime = !!this.overtime;
      state.canVote = this.canVote;
    }
    if (phase === "vote") {
      state.ready = Object.keys(this.votes).map(Number);
      state.picked = this.votes[id];
      state.options = this.answers.map(a => ({text:a.text, mine:a.by === id}));
    }
    if (phase === "reveal") state.results = this.answers;
    return state;
  }
}
