// Bots: computer players that live on the big screen, play every stage with the
// same rules as everyone else, and talk trash. Their level changes how fast
// they think, how well they aim and dodge, how often they spot the truth, and
// how many silly mistakes they make.
import {answersFor, SPARE, ROBOT} from "./house.js";
import {FACTS} from "./facts.js";
import {Sky, Road, HopRun, RoadRun, HW, GRAVITY, COLS} from "./worlds.js";
import {shelf, items} from "./stages.js";

export const LEVELS = {
  easy: {
    label: "Easy", think: [10, 24], guess: .3, robot: .35, buy: .5,
    hop: {react: .45, aim: 8, derp: .14, lazy: .45},
    road: {react: .65, look: .6, margin: 0, reckless: .12},
    boss: {dodge: .5, react: [450, 800], rate: .3, obey: .65, quake: .65, smart: .4, bomb: .45}
  },
  normal: {
    label: "Normal", think: [7, 17], guess: .45, robot: 0, buy: .85,
    hop: {react: .22, aim: 3.5, derp: .05, lazy: .15},
    road: {react: .5, look: 1.2, margin: .1, reckless: .04},
    boss: {dodge: .78, react: [300, 550], rate: .5, obey: .88, quake: .86, smart: .68, bomb: .75}
  },
  hard: {
    label: "Hard", think: [5, 12], guess: .62, robot: 0, buy: 1,
    hop: {react: .15, aim: 2.2, derp: .03, lazy: .1},
    road: {react: .36, look: 1.8, margin: .2, reckless: .01},
    boss: {dodge: .93, react: [150, 350], rate: .7, obey: .97, quake: .96, smart: .88, bomb: .95}
  }
};
export const LEVEL_ORDER = ["easy", "normal", "hard"];
export const BOT_NAMES = ["Botzilla", "Chatterbox", "Sir Fibsalot", "Glitch", "Captain Beep", "Lil Toaster", "Tin Can Tina", "Robo Rita"];

// Trash talk. {name} is the human it's aimed at. Playful, never personal.
// Recorded bot clips skip the name, so it always sits as a removable
// "…, {name}" or "{name}, …" (see unnamed()).
export const LINES = {
  hello: ["Hello, humans. Prepare to lose.", "Booting up… confidence at 100%.", "I’ve studied all of you. Mostly your snacks.",
    "Is this the room where I win?", "Beep boop. I’m here to win.", "Don’t worry, I’ll go easy on you. Just kidding."],
  writeDone: ["Done already. Take your time, humans.", "My answer’s in. It’s genius, obviously.", "I could do this in sleep mode.",
    "Typing is so slow. Try thinking faster.", "Finished. Want a hint? No."],
  fooled: ["{name}, you believed THAT? Beep boop!", "Gotcha, {name}!", "You fell for my fake, {name}. Too easy.",
    "Thanks for the points, {name}.", "Fooled you, {name}! Did you even read it?", "{name}, I wrote that in 0.2 seconds."],
  gotFooled: ["Okay, {name}, that was sneaky.", "Rebooting my trust in you, {name}.", "How dare you, {name}. Well played.",
    "You tricked a computer, {name}. Impressive.", "I’ll remember that, {name}. I remember everything."],
  found: ["Easy. I could smell the truth.", "Truth detected. Next!", "My lie detector never misses.", "Too obvious. Try harder, humans."],
  mystery: ["Nobody knows the real me. Mysterious.", "None of you guessed it? I’m an enigma.", "The real me remains a mystery."],
  winGame: ["First place! Was there ever any doubt?", "My circuits were made for this.", "Gold medal. Put it on my charger.",
    "Did you see that? Neither did you. Too fast."],
  loseGame: ["My controller was unplugged.", "I let you win that one. On purpose.", "Lag. Definitely lag.",
    "I demand a rematch. And a reboot."],
  respect: ["Okay, {name}, that was fast.", "You’re part robot, {name}. I can tell.", "Fine, {name}. You win this round."],
  lead: ["Look who’s on top. Beep beep!", "First place suits me.", "Leaderboard? More like Botboard.", "Catch me if you can, humans."],
  passing: ["Passing you, {name}!", "See you up there, {name}!", "Beep beep, coming through, {name}!", "Too slow, {name}!"],
  ouch: ["Ouch! My paint!", "That cloud owes me a repair bill.", "Hey! I just got polished!"],
  knockout: ["Teamwork! Don’t get used to it.", "We did it! Well, I did most of it.", "Big Shush? More like Big Mush."],
  bossWin: ["Shushed… my volume… going… down…", "That cloud cheated. I’m filing a report."],
  champion: ["Champion! Bow to your robot overlord.", "Good game. Great game, for me.", "Winner winner, battery dinner."],
  goodGame: ["Good game, {name}. I’ll get you next time.", "Fine, you win, {name}. I’m updating my software.",
    "Congratulations, {name}. This time."]
};
const TALK_GAP = 3500, CHAT_LIFE = 6500;

const between = (r, [lo, hi]) => lo + r() * (hi - lo);
const pick = (r, list) => list[Math.floor(r() * list.length)];
const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export class Brains {
  constructor(game, random = Math.random) {
    this.game = game;
    this.random = random;
    this.minds = new Map();
    this.moment = "";
    this.lastTalk = -1e9;
    this.leader = null;
  }

  mind(id) {
    if (!this.minds.has(id)) this.minds.set(id, {});
    return this.minds.get(id);
  }

  // Posts a bubble from one of the bots. Returns true if something was said.
  say(bots, kind, now, target, force = false) {
    if (!bots.length || (!force && now - this.lastTalk < TALK_GAP)) return false;
    const bot = pick(this.random, bots);
    const lines = LINES[kind].filter(l => target || !l.includes("{name}"));
    if (!lines.length) return false;
    this.lastTalk = now;
    const line = pick(this.random, lines);
    this.game.say(bot.id, line.replace("{name}", target?.name ?? ""), `${kind}_${LINES[kind].indexOf(line) + 1}`);
    return true;
  }

  // Runs every tick with the game clock. Returns true when phones need a fresh view.
  step(now) {
    const g = this.game;
    const bots = g.players.filter(p => p.bot && !p.late);
    if (!bots.length) return false;
    const moment = g.phase + "/" + g.revision;
    let changed = false;
    if (moment !== this.moment) {
      this.moment = moment;
      for (const b of bots) this.minds.set(b.id, {since: now});
      changed = this.react(bots, now) || changed;
    }
    const phase = g.phase;
    for (const b of bots) {
      const m = this.mind(b.id), level = LEVELS[b.bot] || LEVELS.normal;
      if (phase === "write") changed = this.write(b, m, level, now) || changed;
      else if (phase === "vote") changed = this.vote(b, m, level, now) || changed;
      else if (phase === "shop") changed = this.shop(b, m, level, now) || changed;
      else if (phase === "play") changed = this.play(b, m, level, now, bots) || changed;
      // A bot's move can end the phase; the rest wait for the next tick.
      if (g.phase + "/" + g.revision !== moment) return true;
    }
    return changed;
  }

  // ---------------------------------------------------------------- bluffing
  write(b, m, level, now) {
    const g = this.game;
    if (m.done || g.answers.some(a => a.by === b.id)) return false;
    m.at ??= now + between(this.random, level.think) * 1000;
    // Never hold the room up: answer soon after the humans finish or time runs low.
    const humans = g.active.filter(p => !p.bot);
    if (humans.every(p => g.answers.some(a => a.by === p.id))) m.at = Math.min(m.at, (m.hurry ??= now + 700 + this.random() * 1500));
    if (g.deadline) m.at = Math.min(m.at, g.deadline - 2500);
    if (now < m.at) return false;
    m.done = true;
    const star = b.id === g.star;
    const taken = new Set(g.answers.map(a => key(a.text)));
    const fresh = t => !taken.has(key(t));
    let list;
    if (g.fact) {
      // Stay on topic: this fact's fakes, then answers from facts of the same kind.
      const kind = g.fact.text.split(" ").slice(0, 3).join(" ");
      const kin = FACTS.filter(f => f !== g.fact && f.text.startsWith(kind)).flatMap(f => [f.answer, ...f.fakes]);
      list = [...shuffle(g.fact.fakes.filter(fresh), this.random), ...shuffle(kin.filter(fresh), this.random), ...shuffle(SPARE.filter(fresh), this.random)];
    } else {
      const bank = answersFor(g.prompt).filter(fresh);
      // A bot in the hot seat tells a robot's truth, so sharp players can spot it.
      const robot = star ? this.random() < .8 : this.random() < level.robot;
      list = [...(robot ? shuffle(ROBOT.filter(fresh), this.random).slice(0, 2) : []), ...shuffle(bank, this.random), ...shuffle(SPARE.filter(fresh), this.random)];
    }
    for (const text of list) {
      try { g.answer(b.id, text); break; } catch { /* taken: try the next one */ }
    }
    // A little trash talk while the humans are still typing.
    const waiting = humans.filter(p => !g.answers.some(a => a.by === p.id));
    if (g.phase === "write" && waiting.length && this.random() < .3) this.say([b], "writeDone", now);
    return true;
  }

  vote(b, m, level, now) {
    const g = this.game;
    // After voting, hand out a Bravo (or skip it) a moment later.
    if (g.votes[b.id] !== undefined) {
      if (b.id === g.star || g.bravos[b.id] !== undefined) return false;
      m.bravoAt ??= now + 600 + this.random() * 1400;
      if (now < m.bravoAt) return false;
      const fans = g.options(b.id).filter(i => i !== g.votes[b.id]);
      try { g.bravo(b.id, fans.length && this.random() < .75 ? pick(this.random, fans) : -1); } catch { /* moved on */ }
      return true;
    }
    const options = g.options(b.id).filter(i => i !== g.peeks?.[b.id]);
    if (!options.length) return false;
    m.at ??= now + between(this.random, [level.think[0] * .4, level.think[1] * .4]) * 1000;
    const humans = g.active.filter(p => !p.bot && g.options(p.id).length);
    if (humans.every(p => g.votes[p.id] !== undefined && (p.id === g.star || g.bravos[p.id] !== undefined))) m.at = Math.min(m.at, (m.hurry ??= now + 600 + this.random() * 1200));
    if (g.deadline) m.at = Math.min(m.at, g.deadline - 1500);
    if (now < m.at) return false;
    let choice;
    if (b.id === g.star) choice = pick(this.random, options);
    else {
      const truth = options.find(i => g.answers[i].by === g.truthBy);
      const chance = Math.max(level.guess, 1 / options.length);
      const fakes = options.filter(i => i !== truth);
      choice = truth !== undefined && (this.random() < chance || !fakes.length) ? truth : pick(this.random, fakes);
    }
    g.pick(b.id, choice);
    return true;
  }

  shop(b, m, level, now) {
    const g = this.game;
    if (g.shopped.has(b.id)) return false;
    m.at ??= now + 1500 + this.random() * 2500;
    if (now < m.at) return false;
    const can = shelf(g.upcoming).filter(k => !b.items.includes(k) && items[k].cost <= b.coins);
    if (can.length && this.random() < level.buy) {
      // Better bots buy the priciest thing they can afford; easy ones pick at random.
      const item = level === LEVELS.hard ? can.sort((x, y) => items[y].cost - items[x].cost)[0] : pick(this.random, can);
      try { g.buy(b.id, item); } catch { /* the shelf changed */ }
    }
    g.shopped.add(b.id);
    g.settle();
    return true;
  }

  // ---------------------------------------------------------------- action games
  play(b, m, level, now, bots) {
    const g = this.game;
    if (g.boss) return this.fight(b, m, level, now);
    const t = (now - g.started) / 1000;
    if (!m.run) {
      if (g.kind === "hop") { this.sky ??= {seed: g.seed, world: new Sky(g.seed)}; if (this.sky.seed !== g.seed) this.sky = {seed: g.seed, world: new Sky(g.seed)}; }
      if (g.kind === "road") { this.road ??= {seed: g.seed, world: new Road(g.seed)}; if (this.road.seed !== g.seed) this.road = {seed: g.seed, world: new Road(g.seed)}; }
      m.run = g.kind === "hop" ? new HopRun(this.sky.world, b.items) : new RoadRun(this.road.world, b.items);
      m.last = t; m.think = 0;
    }
    const run = m.run, skill = level[g.kind];
    // Small steps keep the physics the same as on a phone.
    for (let left = Math.min(1, t - m.last); left > 1e-6;) {
      const dt = Math.min(1 / 30, left);
      left -= dt;
      const at = t - left;
      if ((m.think -= dt) <= 0) {
        m.think = skill.react * (.7 + this.random() * .6);
        g.kind === "hop" ? this.steerHop(run, skill, at) : this.crossRoad(run, skill, at);
      }
      g.kind === "hop" ? run.step(dt, at, 200) : run.step(dt, at);
    }
    m.last = t;
    const shown = g.kind === "hop" ? {x: run.p.x, y: run.p.y} : {x: run.shown.x, y: run.shown.row};
    g.input(b.id, {x: shown.x, y: shown.y, s: run.p.best, f: run.flags});
    // Overtaking the leading human earns a taunt, once a game.
    if (!m.taunted && t > 8) {
      const humans = g.active.filter(p => !p.bot);
      const top = humans.sort((x, y) => (g.best[y.id] || 0) - (g.best[x.id] || 0))[0];
      if (top && run.p.best > (g.best[top.id] || 0) + (g.kind === "hop" ? 25 : 3)) {
        m.taunted = true;
        if (this.random() < .6) return this.say([b], "passing", now, top);
      }
    }
    return false;
  }

  // Aim for the highest cloud the bot can still reach, like a good player does.
  steerHop(run, skill, t) {
    const p = run.p, r = this.random;
    if (p.frozen > 0) return;
    if (run.jet && p.y > 60 && r() < .02) run.fire();
    if (r() < skill.derp) { run.dir = r() < .5 ? -1 : 1; return; }
    const apex = p.y + Math.max(0, p.vy) ** 2 / (2 * GRAVITY);
    const reach = q => {
      const drop = Math.max(0, p.vy) ** 2 + 2 * GRAVITY * (p.y - q.y);
      if (drop < 0) return false;
      const time = (p.vy + Math.sqrt(drop)) / GRAVITY;
      return Math.abs(wrap(run.sky.x(q, t) + q.w / 2 - p.x)) <= 70 * time + q.w / 2;
    };
    const ceiling = p.vy > 0 ? apex - 1.5 : p.y;
    const list = run.sky.near(p.y - 60, ceiling).filter(q => !run.broken.has(q.i) && q.y <= ceiling && reach(q))
      .sort((x, y) => (y.y + (y.k === "s" ? 25 : 0)) - (x.y + (x.k === "s" ? 25 : 0)));
    const target = list.length > 1 && r() < skill.lazy ? list[1] : list[0];
    if (!target) { run.dir = 0; return; }
    const dx = wrap(run.sky.x(target, t) + target.w / 2 + (r() - .5) * 2 * skill.aim - p.x);
    run.dir = Math.abs(dx) < 1.2 ? 0 : Math.sign(dx);
  }

  // Plans a few moves ahead through the traffic, the way a good player reads
  // the lanes, then makes the first move of the best plan. Better bots look
  // further ahead, keep a wider gap from cars and rarely hop blind.
  crossRoad(run, skill, t) {
    const p = run.p, r = this.random, road = run.road, pace = run.pace;
    if (!run.ready) return;
    const margin = skill.margin;
    // Where a move lands, and whether it's allowed at all.
    const spot = (row0, x0, dr, dc) => {
      const row = Math.max(0, row0 + dr);
      let x = x0 + dc;
      if (road.row(row).k !== "water") x = Math.floor(Math.max(0, Math.min(COLS - .01, x))) + .5;
      return {row, x, ok: x >= 0 && x <= COLS && run.free(row, x)};
    };
    // Safe to stand here from `from` to `to`? Returns where the player ends up (logs drift).
    const hold = (row, x, from, to) => {
      const lane = road.row(row);
      if (lane.k === "grass") return lane.trees?.has(Math.floor(x)) ? null : x;
      let at = x;
      for (let s = from; s <= to + 1e-6; s += .05) {
        const things = road.things(lane, s * pace);
        if (lane.k === "road" && things.some(o => at > o.x + .15 - margin && at < o.x + o.w - .15 + margin)) return null;
        if (lane.k === "water") {
          if (at < .2 + margin || at > COLS - .2 - margin || !things.some(o => at > o.x + .15 + margin && at < o.x + o.w - .15 - margin)) return null;
          at += lane.dir * lane.sp * pace * .05;
        }
      }
      return at;
    };
    if (r() < skill.reckless) { run.move(1, 0); return; }
    const step = Math.max(.16, skill.react), moves = [[1, 0], [0, 0], [0, -1], [0, 1], [-1, 0]];
    let frontier = [{row: p.row, x: p.x, first: null}], best = null;
    const seen = new Set();
    for (let k = 1; k * step <= skill.look + 1e-6 && frontier.length; k++) {
      const next = [];
      for (const s of frontier) for (const [dr, dc] of moves) {
        const start = t + (k - 1) * step, end = t + k * step;
        const moving = dr || dc;
        const to = moving ? spot(s.row, s.x, dr, dc) : {row: s.row, x: s.x, ok: true};
        if (!to.ok) continue;
        const x = hold(to.row, to.x, start + (moving ? .14 : 0), end);
        if (x === null) continue;
        const id = to.row + "|" + Math.round(x * 2) + "|" + k;
        if (seen.has(id)) continue;
        seen.add(id);
        const node = {row: to.row, x, first: s.first ?? [dr, dc]};
        next.push(node);
        if (!best || node.row > best.row || (node.row === best.row && k < best.k)) best = {...node, k};
      }
      frontier = next;
    }
    // No safe plan: hop forward and hope, like a startled player would.
    if (!best) { if (!run.move(1, 0)) run.move(0, r() < .5 ? -1 : 1); return; }
    const [dr, dc] = best.first;
    if (dr || dc) run.move(dr, dc);
  }

  // ---------------------------------------------------------------- the boss
  fight(b, m, level, now) {
    const boss = this.game.boss, me = boss.players.get(b.id), skill = level.boss, r = this.random;
    if (!me || me.ko) return false;
    const send = data => this.game.input(b.id, data);
    if (boss.state === "quiz") {
      m.quizAt ??= now + 2500 + r() * 4500;
      if (me.answer === null && now >= m.quizAt) {
        const q = boss.question, wrong = q.choices.map((_, i) => i).filter(i => i !== q.answer);
        send({a: r() < skill.smart || !wrong.length ? q.answer : pick(r, wrong)});
      }
      return false;
    }
    m.quizAt = null;
    if (boss.state === "boost") {
      m.boostAt ??= now + 1200 + r() * 1500;
      if (me.right && !me.pick && now >= m.boostAt) send({u: pick(r, ["power", "heart", "rally"])});
      return false;
    }
    m.boostAt = null;
    if (boss.state === "clash") { send({h: Math.floor(skill.rate * 1.3 + r())}); return false; }
    if (boss.state !== "fight") return false;
    const at = boss.attack;
    if (at && m.seen !== at.id) {
      m.seen = at.id;
      m.react = now + between(r, skill.react);
      m.ok = r() < ({slam: skill.dodge, traffic: skill.dodge, shush: skill.obey, quake: skill.quake, bomb: skill.bomb})[at.kind];
    }
    let lane = me.lane, quiet = false;
    if (at && now >= m.react) {
      if ((at.kind === "slam" || at.kind === "traffic") && m.ok) lane = 1 - at.side;
      if (at.kind === "bomb") {
        const alive = [...boss.players.values()].filter(p => !p.ko);
        const under = alive.filter(p => p.lane === at.side).length, need = Math.ceil(alive.length / 2);
        if (m.ok && under < need) lane = at.side;
        else if (!m.ok && !m.moved) { m.moved = true; lane = r() < .5 ? 0 : 1; }
      }
      // Shushes need silence; a bot that misreads a ground pound forgets to keep jumping.
      if (at.kind === "shush" && m.ok) quiet = true;
      if (at.kind === "quake" && !m.ok && now < at.strike + 100) quiet = true;
    }
    if (!at) m.moved = false;
    const rate = skill.rate * (now < boss.dazed ? 1.4 : 1);
    const hits = quiet ? 0 : Math.floor(rate + r());
    if (hits || lane !== me.lane) send({h: hits, l: lane});
    // Getting hit is worth a grumble now and then.
    const hurt = m.hearts !== undefined && me.hearts < m.hearts;
    m.hearts = me.hearts;
    if (hurt && r() < .3) return this.say([b], "ouch", now);
    return false;
  }

  // ---------------------------------------------------------------- reactions
  // Trash talk when a moment starts: after a reveal, a game, the boss or the show.
  react(bots, now) {
    const g = this.game, r = this.random;
    const name = id => g.player(id);
    if (g.phase === "reveal") {
      const truth = g.answers.find(a => a.real);
      // Most satisfying first: a bot fooled a human.
      for (const a of shuffle([...g.answers], r)) {
        const author = name(a.by);
        if (author?.bot && !a.real) {
          const victims = a.voters.map(name).filter(p => p && !p.bot);
          if (victims.length) return this.say([author], "fooled", now, pick(r, victims), true);
        }
      }
      for (const b of shuffle([...bots], r)) {
        const choice = g.answers[g.votes[b.id]];
        if (!choice || b.id === g.star) continue;
        const author = name(choice.by);
        if (!choice.real && author && !author.bot) return this.say([b], "gotFooled", now, author, true);
      }
      if (truth && name(truth.by)?.bot && !truth.voters.length) return this.say([name(truth.by)], "mystery", now, null, true);
      const finders = bots.filter(b => truth?.voters.includes(b.id));
      if (finders.length && r() < .6) return this.say(finders, "found", now, null, true);
      return false;
    }
    if (g.phase === "shop" || g.phase === "final") {
      const last = g.plan[g.stage]?.kind;
      const list = g.players.filter(p => !p.late);
      const ranked = [...list].sort((x, y) => y.score - x.score);
      if (g.phase === "final") {
        const top = ranked[0];
        if (top?.bot) return this.say([top], "champion", now, null, true);
        return top ? this.say(bots, "goodGame", now, top, true) : false;
      }
      if (last === "boss") return false;
      if (last === "hop" || last === "road") {
        const best = [...list].sort((x, y) => (y.stat || 0) - (x.stat || 0));
        if (best[0]?.bot) return this.say([best[0]], "winGame", now, null, true);
        const worst = best.at(-1);
        if (worst?.bot && r() < .7) return this.say([worst], "loseGame", now, null, true);
        if (best[0] && !best[0].bot) return this.say(bots, "respect", now, best[0], true);
      }
      const leader = ranked[0];
      if (leader?.bot && this.leader !== leader.id) { this.leader = leader.id; return this.say([leader], "lead", now, null, true); }
      if (leader) this.leader = leader.id;
      return false;
    }
    return false;
  }

  // The boss fight reports its own ending so bots can cheer or sulk.
  bossOver(won, now) {
    const bots = this.game.players.filter(p => p.bot && !p.late);
    return this.say(bots, won ? "knockout" : "bossWin", now, null, true);
  }

  greet(bot, now) { return this.say([bot], "hello", now, null, true); }
}

function wrap(dx) { return ((dx % HW) + HW * 1.5) % HW - HW / 2; }
function shuffle(list, r) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// A bot line as recorded: the same words without the name.
export const unnamed = line => line.replace(/,? \{name\}|\{name\}, /g, "").replace(/^./, c => c.toUpperCase());
