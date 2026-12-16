// The co-op boss fight, simulated only on the big screen. Phones send taps and
// the side they are standing on; everything else is decided here.
export const HP_PER_PLAYER = 150;
const WARN = [1700, 1350, 1050];
const SHUSH = 1700;
const GRACE = 300; // taps already in flight when the shush starts don't count

export class Boss {
  constructor(players, now, random = Math.random) {
    this.random = random;
    this.max = this.hp = HP_PER_PLAYER * Math.max(players.length, 1);
    this.players = new Map(players.map((p, i) => [p.id, {
      hearts: p.items.includes("heart") ? 4 : 3, lane: i % 2, ko: 0, safe: 0, hitAt: 0, dmg: 0,
      power: p.items.includes("glove") ? 1.5 : 1, bounce: p.items.includes("bounce"), pick: null
    }]));
    this.state = "fight";
    this.level = 1;
    this.rally = 1;
    this.next = now + 2600;
    this.attack = null;
    this.serial = 0;
  }

  input(id, {h, l, u}, now) {
    const p = this.players.get(id);
    if (!p) return;
    if (l === 0 || l === 1) p.lane = l;
    if (this.state === "break" && !p.pick && ["power", "heart", "rally"].includes(u)) {
      p.pick = u;
      if (u === "power") p.power += .5;
      if (u === "heart") p.hearts = Math.min(5, p.hearts + 1);
      if (u === "rally") this.rally += .15;
    }
    const hits = Math.max(0, Math.min(4, h | 0));
    if (!hits || this.state !== "fight" || p.ko) return;
    const a = this.attack;
    if (a?.kind === "shush" && now >= a.strike + GRACE && now < a.end) return this.hurt(p, now);
    const dmg = hits * p.power * this.rally;
    p.dmg += dmg;
    this.hp = Math.max(0, this.hp - dmg);
    if (!this.hp) { this.state = "won"; this.attack = null; }
    else if (this.level < 3 && this.hp <= this.max * (1 - this.level / 3)) {
      this.state = "break";
      this.resume = now + 8000;
      this.attack = null;
      for (const q of this.players.values()) q.pick = null;
    }
  }

  hurt(p, now) {
    if (now < p.safe || p.ko) return;
    p.hearts--;
    p.safe = now + 1100;
    p.hitAt = now;
    if (p.hearts > 0) return;
    if (p.bounce) { p.bounce = false; p.hearts = 2; }
    else p.ko = now + 5000;
  }

  step(now, present = () => true) {
    for (const p of this.players.values()) if (p.ko && now >= p.ko) { p.ko = 0; p.hearts = 2; p.safe = now + 1500; }
    if (this.state === "break") {
      const waiting = [...this.players].some(([id, p]) => present(id) && !p.pick);
      if (now >= this.resume || !waiting) { this.state = "fight"; this.level++; this.next = now + 1600; }
      return;
    }
    if (this.state !== "fight") return;
    const a = this.attack;
    if (!a && now >= this.next) {
      const shush = this.random() < [.3, .4, .45][this.level - 1];
      const warn = WARN[this.level - 1];
      this.attack = {kind: shush ? "shush" : "slam", side: this.random() < .5 ? 0 : 1, id: ++this.serial,
        strike: now + warn, end: now + warn + (shush ? SHUSH : 450)};
    } else if (a && !a.done && now >= a.strike) {
      a.done = true;
      if (a.kind === "slam") for (const [id, p] of this.players) if (p.lane === a.side && present(id)) this.hurt(p, now);
    } else if (a && now >= a.end) {
      this.attack = null;
      this.next = now + (1500 + this.random() * 1300) / (1 + (this.level - 1) * .25);
    }
  }

  view(now) {
    const a = this.attack;
    return {
      hp: Math.round(this.hp), max: this.max, state: this.state, level: this.level,
      attack: a && {kind: a.kind, side: a.side, id: a.id, warn: Math.max(0, a.strike - now), live: now >= a.strike},
      resume: this.state === "break" ? Math.max(0, this.resume - now) : 0,
      players: [...this.players].map(([id, p]) => ({id, hearts: p.hearts, lane: p.lane, dmg: Math.round(p.dmg),
        ko: p.ko ? p.ko - now : 0, hit: p.hitAt ? now - p.hitAt : 1e6, pick: p.pick}))
    };
  }
}
