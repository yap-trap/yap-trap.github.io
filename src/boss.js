// The finale: a co-op boss fight simulated only on the big screen. Phones send
// taps, the side they stand on and quiz answers; everything else is decided here.
//
// The fight follows a tell → dodge → punish rhythm: every attack is announced,
// and when the whole team gets through one cleanly the boss is dazed and takes
// triple damage. It has three phases with their own moves, a memory blast
// between phases, and ends in a beam clash that everyone mashes to win.
//
//   slam    a fist hits one side: move to the other side
//   traffic a Road Rush car speeds along one side: move to the other side
//   quake   a Sky Hop ground pound hits both sides: keep tapping to stay in the air
//   shush   it hates noise: stop tapping until it's over
//   bomb    an echo bomb lands on one side: half the team must stand under it
export const HP_PER_PLAYER = 600;
export const PHASES = [
  {name: "Grumble", moves: ["slam", "slam", "shush"], warn: 1600, gap: [1300, 2300], chain: 0},
  {name: "Static Storm", moves: ["slam", "traffic", "quake", "bomb", "shush"], warn: 1300, gap: [1000, 1900], chain: .15},
  {name: "Meltdown", moves: ["slam", "traffic", "quake", "bomb", "shush", "traffic"], warn: 1050, gap: [800, 1400], chain: .5}
];
const LENGTH = {slam: 450, traffic: 700, quake: 450, shush: 1600, bomb: 500};
const GRACE = 300;      // taps already in flight when the shush starts don't count
const AIRTIME = 900;    // a tap this recent means you're in the air when the quake lands
const DAZE = 2200, CRIT = 3;
const INTRO = 3000, BANNER = 2200, QUIZ = 13000, BOOST = 7000, OUTRO = 6500;
export const RECALL_HIT = .08; // share of max health each right answer knocks off
const CLASH_BOSS = .12, CLASH_TAP = .045; // beam push per second, and per tap (shared by the team)

export class Boss {
  constructor(players, now, random = Math.random, quiz = []) {
    this.random = random;
    this.quiz = quiz;
    // Bigger groups build bigger combos, so the boss gets a little extra each.
    const n = Math.max(players.length, 1);
    this.max = this.hp = Math.round(HP_PER_PLAYER * n * (1 + .1 * (n - 1)));
    this.players = new Map(players.map((p, i) => [p.id, {
      hearts: p.items.includes("heart") ? 4 : 3, lane: i % 2, ko: 0, safe: 0, hitAt: 0, tapAt: -1e9, dmg: 0, lost: 0,
      power: p.items.includes("glove") ? 1.5 : 1, bounce: p.items.includes("bounce"), pick: null,
      answer: null, right: false, recall: 0
    }]));
    this.state = "intro";
    this.until = now + INTRO;
    this.level = 1;
    this.rally = 1;
    this.combo = 0;
    this.best = 0;
    this.dazed = 0;
    this.attack = null;
    this.serial = 0;
    this.question = null;
    this.banner = {text: "The Big Shush", sub: "Final boss", until: now + INTRO};
  }

  // The stage clock stands still for everything that isn't fighting.
  get paused() { return this.state !== "fight"; }
  get phase() { return PHASES[this.level - 1]; }
  alive(present) { return [...this.players].filter(([id, p]) => present(id) && !p.ko); }

  input(id, {h, l, u, a}, now) {
    const p = this.players.get(id);
    if (!p) return;
    if (l === 0 || l === 1) p.lane = l;
    if (this.state === "quiz" && p.answer === null && Number.isInteger(a) && this.question.choices[a] !== undefined) p.answer = a;
    if (this.state === "boost" && p.right && !p.pick && ["power", "heart", "rally"].includes(u)) {
      p.pick = u;
      if (u === "power") p.power += .5;
      if (u === "heart") p.hearts = Math.min(5, p.hearts + 1);
      if (u === "rally") this.rally += .15;
    }
    const hits = Math.max(0, Math.min(4, h | 0));
    if (!hits || p.ko) return;
    p.tapAt = now;
    if (this.state === "clash") {
      this.push = Math.max(0, this.push - hits * CLASH_TAP / this.size);
      p.dmg += hits;
      if (this.push <= 0) this.win(now);
      return;
    }
    if (this.state !== "fight") return;
    const at = this.attack;
    if (at?.kind === "shush" && now >= at.strike + GRACE && now < at.end) return this.hurt(p, now);
    this.combo += hits;
    this.best = Math.max(this.best, this.combo);
    const crit = now < this.dazed ? CRIT : 1;
    const dmg = hits * p.power * this.rally * crit * (1 + Math.min(this.combo, 100) / 200);
    p.dmg += dmg;
    this.hp = Math.max(0, this.hp - dmg);
    if (this.level < 3 && this.hp <= this.max * (1 - this.level / 3)) this.blast(now);
    else if (!this.hp) this.startClash(now);
  }

  // A memory blast between phases: everyone answers a question about the run.
  blast(now) {
    this.attack = null;
    this.dazed = 0;
    for (const p of this.players.values()) Object.assign(p, {answer: null, right: false, pick: null});
    this.question = this.quiz[this.level - 1] || null;
    if (this.question) { this.state = "quiz"; this.until = now + QUIZ; }
    else {
      // Nothing to ask: everyone simply gets an upgrade.
      for (const p of this.players.values()) p.right = true;
      this.state = "boost"; this.since = now; this.until = now + BOOST; this.strike = 0;
    }
  }

  resolve(now, present) {
    const q = this.question;
    let right = 0;
    for (const [id, p] of this.players) {
      p.right = p.answer === q.answer;
      if (p.right) { right++; p.recall++; }
      else if (present(id)) { p.safe = 0; this.hurt(p, now); }
    }
    // Right answers strike back, but never skip the next phase.
    const floor = this.max * (1 - (this.level + 1) / 3) + 1;
    this.strike = Math.round(Math.min(right * this.max * RECALL_HIT, Math.max(0, this.hp - floor)));
    this.hp -= this.strike;
    this.state = "boost";
    this.since = now;
    this.until = now + (right ? BOOST : 3000);
  }

  nextPhase(now) {
    this.state = "fight";
    this.level++;
    this.question = null;
    this.next = now + BANNER;
    this.banner = {text: this.phase.name, sub: `Phase ${this.level}`, until: now + BANNER};
  }

  // The last word: a beam clash the whole team mashes to win.
  startClash(now, present = () => true) {
    this.attack = null;
    this.dazed = 0;
    this.state = "clash";
    this.push = .5;
    this.size = Math.max(1, this.alive(present).length);
    this.clashes = (this.clashes || 0) + 1;
    this.banner = {text: "Last word!", sub: "Mash to push it back", until: now + 1600};
  }

  win(now) {
    this.state = "won";
    this.hp = 0;
    this.until = now + OUTRO;
    // Awards for the finale. Ties go to whoever did more damage.
    // Spread the awards around: each goes to someone new when there's a fair pick.
    const list = [...this.players].map(([id, p]) => ({id, ...p})), given = new Set();
    const top = (score, min = -Infinity) => {
      const ranked = list.filter(p => score(p) > min).sort((a, b) => score(b) - score(a) || b.dmg - a.dmg);
      const pick = ranked.find(p => !given.has(p.id) && score(p) === score(ranked[0])) || ranked.find(p => !given.has(p.id)) || ranked[0];
      if (pick) given.add(pick.id);
      return pick?.id ?? null;
    };
    const brain = top(p => p.recall, 0), hitter = top(p => p.dmg);
    this.awards = {hitter, untouchable: list.length > 1 ? top(p => -p.lost) : null, brain};
  }

  hurt(p, now) {
    if (now < p.safe || p.ko) return false;
    p.hearts--;
    p.lost++;
    p.safe = now + 1100;
    p.hitAt = now;
    this.combo = 0;
    if (p.hearts <= 0) {
      if (p.bounce) { p.bounce = false; p.hearts = 2; }
      else p.ko = now + 5000;
    }
    return true;
  }

  pickAttack() {
    const moves = this.phase.moves;
    let kind = moves[Math.floor(this.random() * moves.length)];
    // Don't repeat the same move three times running.
    if (kind === this.last && kind === this.last2) kind = moves[(moves.indexOf(kind) + 1) % moves.length];
    this.last2 = this.last; this.last = kind;
    return kind;
  }

  step(now, present = () => true) {
    for (const p of this.players.values()) if (p.ko && now >= p.ko) { p.ko = 0; p.hearts = 2; p.safe = now + 1500; }
    if (this.state === "intro") {
      if (now >= this.until) { this.state = "fight"; this.next = now + 600; }
      return;
    }
    if (this.state === "quiz") {
      const waiting = [...this.players].some(([id, p]) => present(id) && p.answer === null);
      if (now >= this.until || !waiting) this.resolve(now, present);
      return;
    }
    if (this.state === "boost") {
      const waiting = [...this.players].some(([id, p]) => present(id) && p.right && !p.pick);
      if (now >= this.until || (!waiting && now - this.since >= 2500)) this.nextPhase(now);
      return;
    }
    if (this.state === "clash") {
      this.push = Math.min(1, this.push + CLASH_BOSS * (1 + (this.clashes - 1) * .3) / 10);
      if (this.push >= 1) {
        // The team lost the clash: the beam hits everyone and the boss recovers a little.
        for (const [id, p] of this.players) if (present(id)) { p.safe = 0; this.hurt(p, now); }
        this.hp = Math.round(this.max * .12);
        this.state = "fight";
        this.next = now + 1800;
        this.banner = {text: "It got back up!", sub: "", until: now + 1600};
      }
      return;
    }
    if (this.state !== "fight") return;
    const at = this.attack;
    if (!at && now >= this.next && now >= this.dazed) {
      const kind = this.pickAttack(), warn = this.phase.warn + (kind === "bomb" ? 500 : 0);
      this.attack = {kind, side: this.random() < .5 ? 0 : 1, id: ++this.serial, strike: now + warn, end: now + warn + LENGTH[kind], hurt: 0};
    } else if (at && !at.done && now >= at.strike) {
      at.done = true;
      const alive = this.alive(present);
      if (at.kind === "bomb") {
        const under = alive.filter(([, p]) => p.lane === at.side).length;
        if (under < Math.ceil(alive.length / 2)) for (const [, p] of alive) if (this.hurt(p, now)) at.hurt++;
      }
      for (const [, p] of alive) {
        if ((at.kind === "slam" || at.kind === "traffic") && p.lane === at.side && this.hurt(p, now)) at.hurt++;
        if (at.kind === "quake" && now - p.tapAt > AIRTIME && this.hurt(p, now)) at.hurt++;
      }
    } else if (at && now >= at.end) {
      if (at.kind === "shush") at.hurt += [...this.players.values()].filter(p => p.hitAt >= at.strike).length;
      this.attack = null;
      // A clean dodge by the whole team leaves the boss dazed: punish it!
      if (!at.hurt && this.alive(present).length) { this.dazed = now + DAZE; this.next = this.dazed + 400; }
      else {
        const [lo, hi] = this.phase.gap;
        this.next = this.random() < this.phase.chain ? now + 300 : now + lo + this.random() * (hi - lo);
      }
    }
  }

  view(now) {
    const at = this.attack, q = this.question;
    const bomb = at?.kind === "bomb" ? (() => {
      const alive = [...this.players.values()].filter(p => !p.ko);
      return {need: Math.max(1, Math.ceil(alive.length / 2)), under: alive.filter(p => p.lane === at.side).length};
    })() : null;
    return {
      hp: Math.round(this.hp), max: this.max, state: this.state, level: this.level, combo: this.combo,
      dazed: Math.max(0, this.dazed - now), push: this.state === "clash" ? this.push : null,
      banner: this.banner && now < this.banner.until ? {text: this.banner.text, sub: this.banner.sub} : null,
      attack: at && {kind: at.kind, side: at.side, id: at.id, warn: Math.max(0, at.strike - now), live: now >= at.strike, ...bomb},
      left: this.paused && this.until ? Math.max(0, this.until - now) : 0,
      // The right answer stays hidden until everyone has answered.
      question: q && {text: q.text, prompt: q.prompt, choices: q.choices, answer: this.state === "boost" ? q.answer : undefined},
      strike: this.state === "boost" ? this.strike : 0,
      awards: this.state === "won" ? this.awards : null,
      players: [...this.players].map(([id, p]) => ({id, hearts: p.hearts, lane: p.lane, dmg: Math.round(p.dmg),
        ko: p.ko ? p.ko - now : 0, hit: p.hitAt ? now - p.hitAt : 1e6, air: now - p.tapAt < AIRTIME, tap: now - p.tapAt,
        pick: p.pick, answered: p.answer !== null, right: this.state === "boost" ? p.right : undefined,
        answer: this.state === "boost" ? p.answer : undefined, recall: p.recall}))
    };
  }
}
