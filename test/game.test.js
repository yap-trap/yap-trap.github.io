import {test} from "node:test";
import assert from "node:assert/strict";
import {Game, points, timers, ANSWERS} from "../src/game.js";
import {houseSize} from "../src/house.js";
import {LEVELS} from "../src/bots.js";
import {items, placePoints, INTRO, TEACH, COUNT} from "../src/stages.js";
import {FACTS} from "../src/facts.js";
import {Boss, HP_PER_PLAYER} from "../src/boss.js";
import {allPrompts, choosePrompt, decks, packs} from "../src/prompts.js";

function room(n = 3, opts = {}) {
  let now = 1000;
  const g = new Game([], () => now);
  g.timer = opts.timer || "off";
  const ids = Array.from({length:n}, (_, i) => g.add("P" + i, i));
  g.advance = s => { now += s * 1000; };
  return {g, ids};
}
// Acts like a phone. Voters skip their Bravo unless a test gives one, and "go"
// on an action game's intro runs through its 3-2-1 countdown.
let autoBravo = true;
const act = (g, id, action, value) => {
  const was = g.phase;
  const result = g.act(id, {action, value, phase:g.phase, revision:g.revision});
  if (action === "pick" && autoBravo && g.phase === "vote" && id !== g.star && g.bravos[id] === undefined)
    g.act(id, {action:"bravo", value:-1, phase:g.phase, revision:g.revision});
  if (action === "go" && was === "intro" && g.phase === "intro") { g.advance(COUNT + .1); g.tick(); }
  return result;
};
// Starts a run with a fixed plan and skips the stage intro.
function begin(g, kinds = ["yap"]) { g.start(kinds); act(g, 0, "go"); }
const others = g => g.players.map(p => p.id).filter(id => id !== g.star);

function writeAll(g) {
  for (const id of g.players.map(p => p.id)) act(g, id, "answer", "Answer from " + id);
}
const indexOf = (g, by) => g.answers.findIndex(a => a.by === by);

test("full round: writing, voting and scoring", () => {
  const {g} = room(3);
  begin(g);
  assert.equal(g.phase, "write");
  writeAll(g);
  assert.equal(g.phase, "vote");
  const [a, b] = others(g);
  act(g, a, "pick", indexOf(g, g.star));   // a finds the truth
  act(g, b, "pick", indexOf(g, a));        // b is fooled by a
  act(g, g.star, "pick", indexOf(g, b));   // star laughs at b
  assert.equal(g.phase, "reveal");
  const score = id => g.player(id).score;
  assert.equal(score(a), points.guess + points.trick);
  // The hot seat's favourite is the Critic's Pick: two stars.
  assert.deepEqual(g.critic, {index: indexOf(g, b), stars: 2, by: b, bonus: 200});
  assert.equal(score(b), points.laugh + 2 * points.star);
  assert.equal(score(g.star), points.recognized);
});

test("players can't vote for their own answer or vote twice", () => {
  const {g} = room(3);
  begin(g);
  writeAll(g);
  const [a] = others(g);
  assert.throws(() => act(g, a, "pick", indexOf(g, a)), /someone else/);
  act(g, a, "pick", indexOf(g, g.star));
  assert.throws(() => act(g, a, "pick", indexOf(g, g.star)), /moved on|Already/);
});

test("duplicate answers are rejected", () => {
  const {g} = room(3);
  begin(g);
  const [a, b] = others(g);
  act(g, a, "answer", "Pickles!");
  assert.throws(() => act(g, b, "answer", "  pickles "), /Great minds/);
});

test("stale actions never apply to a new round", () => {
  const {g} = room(3);
  begin(g);
  const stale = {action:"answer", value:"late", phase:g.phase, revision:g.revision};
  act(g, 0, "swap");
  assert.throws(() => g.act(others(g)[0], stale), /moved on/);
});

test("only the captain or host can run the show", () => {
  const {g, ids} = room(3);
  assert.throws(() => act(g, ids[1], "start"), /captain/);
  act(g, ids[0], "start");
  assert.equal(g.phase, "open");
  act(g, ids[0], "go");
  assert.equal(g.phase, "intro");
  act(g, ids[0], "go");
  assert.ok(["write", "play"].includes(g.phase));
});

test("a dropped phone doesn't freeze the round", () => {
  const {g} = room(4);
  begin(g);
  const [a, b, c] = others(g);
  act(g, g.star, "answer", "real");
  act(g, a, "answer", "fake a");
  act(g, b, "answer", "fake b");
  assert.equal(g.phase, "write");
  g.player(c).online = false;
  g.settle();
  assert.equal(g.phase, "vote");
});

test("timer moves to voting and then the reveal", () => {
  const {g} = room(3, {timer:"speedy"});
  begin(g);
  assert.equal(g.view().remaining, timers.speedy.write * 1000);
  writeAll(g);
  assert.equal(g.phase, "vote");
  g.advance(timers.speedy.vote + 1);
  assert.ok(g.tick());
  assert.equal(g.phase, "reveal");
});

test("time runs out without the truth: wait for it, then vote with house fakes", () => {
  const {g} = room(4, {timer:"speedy"});
  begin(g);
  const [a] = others(g);
  act(g, a, "answer", "fake a");
  g.advance(timers.speedy.write + 1);
  g.tick();
  assert.equal(g.phase, "write");
  assert.ok(g.view().overtime);
  act(g, g.star, "answer", "real");
  assert.equal(g.phase, "vote");
  assert.equal(g.answers.length, ANSWERS);
  assert.equal(g.answers.filter(x => x.house).length, 2);
});

test("latecomers join mid-game, sit out the current round and get a turn", () => {
  const {g} = room(3);
  begin(g);
  const late = g.add("Late", 5);
  assert.equal(g.order.at(-1), late);
  assert.throws(() => act(g, late, "answer", "hi"), /next round/);
  for (const id of g.players.map(p => p.id)) if (id !== late) act(g, id, "answer", "Answer " + id);
  assert.equal(g.phase, "vote");
  for (const id of g.players.map(p => p.id)) if (id !== late) act(g, id, "pick", g.options(id)[0]);
  assert.equal(g.phase, "reveal");
  act(g, 0, "next");
  assert.equal(g.player(late).late, false);
  assert.equal(g.order.length, 4);
});

test("everyone gets one turn in the hot seat across the run's Yap Trap stages", () => {
  const {g} = room(5);
  g.start(["yap", "hop", "yap"]);
  assert.deepEqual(g.plan.map(s => s.order.length), [3, 0, 2]);
  const seen = new Set();
  while (g.phase !== "final") {
    if (g.phase === "intro") act(g, 0, "go");
    else if (g.phase === "play") act(g, 0, "stop");
    else if (g.phase === "shop") act(g, 0, "go");
    else if (g.phase === "awards") act(g, 0, "go");
    else { seen.add(g.star); act(g, 0, "skip"); }
  }
  assert.equal(seen.size, 5);
  act(g, 0, "lobby");
  assert.equal(g.phase, "lobby");
  assert.ok(g.players.every(p => p.score === 0 && p.coins === 3));
});

test("runs alternate bluffing and action, each game once, boss last", () => {
  const {g} = room(3);
  for (const run of ["short", "full"]) {
    act(g, 0, "run", run);
    for (let i = 0; i < 40; i++) {
      const plan = g.makePlan();
      const shape = plan.map(k => ["hop", "road"].includes(k) ? "A" : k);
      assert.deepEqual(shape, run === "short" ? ["yap", "A", "yap", "A", "boss"] : ["yap", "A", "fact", "A", "yap2", "boss"]);
      assert.deepEqual(plan.filter(k => ["hop", "road"].includes(k)).sort(), ["hop", "road"]);
    }
  }
});

test("intro counts down into the stage", () => {
  const {g} = room(3);
  g.start(["hop", "yap"]);
  assert.equal(g.phase, "intro");
  // The first time, the host teaches the game, then counts down 3-2-1.
  assert.equal(g.view().limit, TEACH + COUNT);
  assert.equal(g.view().count, COUNT);
  g.advance(TEACH + COUNT + 0.1);
  assert.ok(g.tick());
  assert.equal(g.phase, "play");
  assert.equal(g.view().limit, 40);
});

test("action games rank players by their best progress", () => {
  const {g, ids} = room(4);
  begin(g, ["hop", "yap"]);
  g.input(ids[0], {x: 10, y: 50, s: 50});
  g.input(ids[0], {x: 10, y: 20, s: 20});  // falling back doesn't lose your best
  g.input(ids[1], {s: 90});
  g.input(ids[2], {s: 90});
  g.input(ids[3], {s: "lots"});
  act(g, 0, "stop");
  assert.equal(g.phase, "shop");
  const gain = i => g.player(ids[i]).gain;
  assert.equal(gain(1), placePoints(0, 4));
  assert.equal(gain(2), placePoints(0, 4));
  assert.equal(gain(0), placePoints(2, 4));
  assert.equal(gain(3), placePoints(3, 4));
  assert.equal(g.player(ids[1]).coins, 3 + 6);
  assert.equal(g.player(ids[3]).coins, 3 + 3 + 2); // last place catch-up
});

test("shop: buy items for the next stage, then everyone readies up", () => {
  const {g, ids} = room(3);
  begin(g, ["road", "hop", "yap"]);
  act(g, 0, "stop");
  assert.equal(g.view(ids[0]).upcoming, "hop");
  assert.ok(g.view(ids[0]).shelf.includes("jetpack"));
  assert.throws(() => act(g, ids[0], "buy", "helmet"), /not in the shop/);
  const before = g.player(ids[0]).coins;
  act(g, ids[0], "buy", "jetpack");
  assert.equal(g.player(ids[0]).coins, before - items.jetpack.cost);
  assert.throws(() => act(g, ids[0], "buy", "jetpack"), /already have/);
  g.player(ids[1]).coins = 1;
  assert.throws(() => act(g, ids[1], "buy", "springs"), /Not enough/);
  for (const id of ids) act(g, id, "ready");
  assert.equal(g.phase, "intro");
  assert.equal(g.kind, "hop");
  assert.deepEqual(g.player(ids[0]).items, ["jetpack"]);
  act(g, 0, "go");
  act(g, 0, "stop");
  assert.deepEqual(g.player(ids[0]).items, []); // items last one stage
});

test("Double Down and Ham It Up boost Yap Trap points", () => {
  const {g} = room(3);
  g.start(["hop", "yap"]);
  act(g, 0, "go"); act(g, 0, "stop");
  const [a, b] = g.plan[1].order.slice(1);
  act(g, a, "buy", "double");
  act(g, b, "buy", "ham");
  act(g, 0, "go"); act(g, 0, "go");
  writeAll(g);
  act(g, a, "pick", indexOf(g, b));
  act(g, b, "pick", indexOf(g, a));
  act(g, g.star, "pick", indexOf(g, a));
  // a's fake fooled b and was the hot seat's favourite: a three-star Critic's Pick.
  assert.equal(g.player(a).gain, (points.trick + points.laugh + 3 * points.star) * 2);
  assert.equal(g.player(b).gain, points.trick * 1.5);
});

test("Peek crosses out a fake that isn't yours", () => {
  const {g} = room(4);
  g.start(["hop", "yap"]);
  act(g, 0, "go"); act(g, 0, "stop");
  const peeker = g.plan[1].order[1]; // not the hot seat
  act(g, peeker, "buy", "peek");
  act(g, 0, "go"); act(g, 0, "go");
  writeAll(g);
  const crossed = g.view(peeker).crossed;
  assert.ok(Number.isInteger(crossed));
  assert.notEqual(g.answers[crossed].by, peeker);
  assert.notEqual(g.answers[crossed].by, g.star);
});

test("phones never see who wrote what before the reveal", () => {
  const {g} = room(3);
  begin(g);
  writeAll(g);
  const view = JSON.stringify(g.view(others(g)[0]));
  assert.ok(!/"by"/.test(view));
});

test("names are validated", () => {
  const {g} = room(3);
  assert.throws(() => g.add("p0", 1), /has that name/);
  assert.throws(() => g.add("", 1), /nickname/);
  assert.throws(() => g.add("x".repeat(15), 1), /nickname/);
});

test("prompt decks don't repeat until exhausted", () => {
  assert.ok(allPrompts.length >= 100);
  assert.equal(new Set(allPrompts).size, allPrompts.length);
  for (const deck of decks) {
    const pool = packs[deck] || allPrompts;
    let recent = [];
    for (let i = 0; i < pool.length; i++) {
      const q = choosePrompt(deck, recent);
      assert.ok(!recent.includes(q));
      recent.push(q);
    }
    assert.ok(choosePrompt(deck, recent));
  }
});

// Runs the boss forward in 100 ms ticks, like the screen's clock.
function run(boss, from, to) { for (let t = from; t <= to; t += 100) boss.step(t); return to; }
const attackNow = (boss, now, kind, side) => { boss.attack = null; boss.next = 0; boss.dazed = 0; boss.pickAttack = () => kind; boss.random = () => side ? .9 : .1; boss.step(now); };

test("boss: intro, tells, daze and combo", () => {
  const boss = new Boss([{id: 1, items: []}, {id: 2, items: ["glove", "heart"]}], 0, () => .1);
  assert.equal(boss.max, Math.round(HP_PER_PLAYER * 2 * 1.1));
  assert.equal(boss.state, "intro");
  boss.input(1, {h: 4}, 100);
  assert.equal(boss.hp, boss.max, "no damage during the intro");
  run(boss, 0, 3000);
  assert.equal(boss.state, "fight");
  boss.input(1, {h: 2, l: 0}, 3100);
  boss.input(2, {h: 2, l: 0}, 3100);
  assert.ok(boss.view(3100).players[1].dmg > boss.view(3100).players[0].dmg, "the glove hits harder");
  // A slam on the left: player 2 moves right, player 1 stays and gets hit.
  attackNow(boss, 4000, "slam", 0);
  boss.input(2, {l: 1}, 4500);
  run(boss, 4000, 6000);
  assert.equal(boss.view(6000).players[0].hearts, 2);
  assert.equal(boss.view(6000).players[1].hearts, 4);
  assert.equal(boss.combo, 0, "getting hit breaks the combo");
  assert.equal(boss.dazed, 0, "no daze when someone was hit");
  // A clean dodge dazes the boss, and hits do triple damage.
  attackNow(boss, 7000, "slam", 0);
  boss.input(1, {l: 1}, 7100);
  run(boss, 7000, 9500);
  assert.ok(boss.view(9500).dazed > 0, "dazed after a clean dodge");
  const before = boss.hp;
  boss.input(1, {h: 1}, 9500);
  assert.ok(before - boss.hp >= 3, "a dazed hit is a crit");
  assert.equal(boss.combo, 1);
});

test("boss: shush, quake, traffic and the echo bomb", () => {
  const boss = new Boss([{id: 1, items: []}, {id: 2, items: []}, {id: 3, items: []}], 0, () => .1);
  run(boss, 0, 3000);
  const hearts = () => boss.view(0).players.map(p => p.hearts);
  attackNow(boss, 4000, "shush", 0);
  run(boss, 4000, 5700);
  boss.input(1, {h: 1}, 6200);                      // tapping during a shush hurts
  assert.deepEqual(hearts(), [2, 3, 3]);
  run(boss, 5800, 8000);
  // Quake: only players in the air (tapping) dodge it.
  attackNow(boss, 9000, "quake", 0);
  boss.input(2, {h: 1}, 10500);
  run(boss, 9000, 11000);
  assert.deepEqual(hearts(), [1, 3, 2]);
  // Traffic on the right side hits whoever is standing there.
  boss.players.get(2).lane = 1;
  attackNow(boss, 13000, "traffic", 1);
  run(boss, 13000, 15000);
  assert.deepEqual(hearts(), [1, 2, 2]);
  // Echo bomb on the left: needs two of the three underneath.
  for (const p of boss.players.values()) p.lane = 1;
  attackNow(boss, 17000, "bomb", 0);
  assert.deepEqual([boss.view(17000).attack.need, boss.view(17000).attack.under], [2, 0]);
  run(boss, 17000, 20000);
  assert.deepEqual(hearts(), [0, 1, 1], "nobody soaked it: everyone is hit");
  for (const p of boss.players.values()) { p.lane = 0; p.ko = 0; p.hearts = 3; p.safe = 0; }
  attackNow(boss, 22000, "bomb", 0);
  run(boss, 22000, 25000);
  assert.deepEqual(hearts(), [3, 3, 3], "soaked together: nobody is hit");
});

test("boss: memory blasts between phases and the beam clash", () => {
  let roll = .5;
  const quiz = [{text: "Q1", choices: ["a", "b", "c"], answer: 1}, {text: "Q2", choices: ["a", "b"], answer: 0}];
  const boss = new Boss([{id: 1, items: []}, {id: 2, items: []}], 0, () => roll, quiz);
  run(boss, 0, 3000);
  while (boss.state === "fight") boss.input(1, {h: 4}, 3100);
  assert.equal(boss.state, "quiz");
  assert.equal(boss.view(3100).question.answer, undefined, "the answer stays hidden");
  boss.input(1, {a: 1}, 3200);                       // right
  boss.input(2, {a: 2}, 3200);                       // wrong
  const before = boss.hp;
  boss.step(3300);
  assert.equal(boss.state, "boost");
  assert.ok(boss.hp < before, "a right answer strikes back");
  assert.ok(boss.hp > boss.max / 3, "but never skips the next phase");
  assert.equal(boss.view(3300).question.answer, 1);
  assert.equal(boss.view(3300).players[1].hearts, 2, "a wrong answer hurts");
  boss.input(2, {u: "power"}, 3400);                 // only right answers get an upgrade
  assert.equal(boss.players.get(2).pick, null);
  boss.input(1, {u: "rally"}, 3400);
  run(boss, 3400, 6000);
  assert.equal(boss.state, "fight");
  assert.equal(boss.level, 2);
  assert.equal(boss.view(6000).banner.text, "Static Storm");
  // On to phase 3, then down to zero: the beam clash.
  while (boss.state === "fight") boss.input(1, {h: 4}, 6100);
  boss.input(1, {a: 0}, 6200); boss.input(2, {a: 0}, 6200);
  boss.step(6300);
  boss.input(1, {u: "power"}, 6400); boss.input(2, {u: "heart"}, 6400);
  run(boss, 6400, 9500);
  assert.equal(boss.level, 3);
  while (boss.state === "fight") boss.input(1, {h: 4}, 9600);
  assert.equal(boss.state, "clash");
  // Nobody pushes: the boss wins the clash, hurts everyone and recovers.
  run(boss, 9600, 20000);
  assert.equal(boss.state, "fight");
  assert.ok(boss.hp > 0);
  while (boss.state === "fight") boss.input(2, {h: 4}, 20100);
  assert.equal(boss.state, "clash");
  for (let t = 20200; boss.state === "clash"; t += 100) { boss.input(1, {h: 4}, t); boss.input(2, {h: 4}, t); boss.step(t); }
  assert.equal(boss.state, "won");
  const awards = boss.view(30000).awards;
  assert.equal(awards.brain, 1, "the only right answers");
  assert.ok([1, 2].includes(awards.hitter));
});

test("boss: a knocked-out player gets back up", () => {
  const boss = new Boss([{id: 1, items: ["bounce"]}, {id: 2, items: []}], 0, () => 0.9);
  const p = boss.players.get(2);
  for (let t = 0; p.hearts > 0; t += 2000) boss.hurt(p, t);
  assert.ok(p.ko);
  boss.step(p.ko + 1);
  assert.equal(p.hearts, 2);
  const q = boss.players.get(1);
  for (let t = 0; t < 8000; t += 2000) boss.hurt(q, t);
  assert.ok(!q.ko, "Bounce Back saved them");
});

// ---------------------------------------------------------------- small rooms and bots
// Ticks the game clock like the big screen does, ten times a second.
function tickFor(g, seconds, each = () => {}) {
  for (let i = 0; i < seconds * 10; i++) { g.advance(.1); g.tick(); each(); }
}

test("every prompt has house answers", () => {
  assert.equal(houseSize, allPrompts.length);
  const g = new Game();
  for (const q of allPrompts) {
    g.prompt = q;
    assert.ok(g.prompt && allPrompts.includes(q));
  }
});

test("two players: house fakes make a real vote and score nothing", () => {
  const {g} = room(2);
  begin(g);
  const [other] = others(g);
  act(g, g.star, "answer", "the real one");
  act(g, other, "answer", "my fake");
  assert.equal(g.phase, "vote");
  assert.equal(g.answers.length, ANSWERS);
  assert.equal(g.options(other).length, ANSWERS - 1);
  const house = g.answers.findIndex(a => a.house);
  act(g, other, "pick", house);
  act(g, g.star, "pick", indexOf(g, other));
  assert.equal(g.phase, "reveal");
  assert.equal(g.player(other).score, points.laugh + 2 * points.star);
  assert.equal(g.player(g.star).score, 0);
});

test("bots join from the lobby, change level and never captain", () => {
  const {g, ids} = room(1);
  const bot = act(g, ids[0], "bot", "easy");
  assert.equal(g.player(bot).bot, "easy");
  assert.equal(g.captain, ids[0]);
  act(g, ids[0], "level", bot);
  assert.equal(g.player(bot).bot, "normal");
  assert.ok(g.view().chat.some(c => c.id === bot), "bots say hello");
  assert.throws(() => act(g, ids[0], "kick", ids[0]), /Only bots/);
  act(g, ids[0], "kick", bot);
  assert.equal(g.players.length, 1);
  assert.throws(() => g.start(["yap"]), /Add a bot/);
});

test("a whole run with one person and three bots", () => {
  const {g, ids} = room(1, {timer: "speedy"});
  const me = ids[0];
  for (const level of Object.keys(LEVELS)) act(g, me, "bot", level);
  g.start(["yap", "hop", "yap", "road", "boss"]);
  const seen = new Set();
  let said = 0;
  for (let guard = 0; g.phase !== "final" && guard < 6000; guard++) {
    g.advance(.1);
    g.tick();
    seen.add(g.kind);
    said = Math.max(said, g.chatSerial);
    const view = g.view(me);
    if (g.phase === "write" && !view.mine) act(g, me, "answer", "My answer " + g.turn + g.stage);
    if (g.phase === "vote" && view.picked === undefined && g.options(me).length) act(g, me, "pick", g.options(me)[0]);
    if (g.phase === "reveal") act(g, me, "next");
    if (g.phase === "shop" && !g.shopped.has(me)) act(g, me, "ready");
  }
  assert.equal(g.phase, "final");
  assert.deepEqual([...seen].filter(Boolean).sort(), ["boss", "hop", "road", "yap"]);
  const bots = g.players.filter(p => p.bot);
  assert.ok(bots.every(b => b.score > 0), "every bot scored");
  assert.equal(g.history.rounds.length, 4, "every hot seat had a turn");
  assert.ok(g.history.games.hop && bots.every(b => g.history.games.hop[b.id] > 20), "bots climb in Sky Hop");
  assert.ok(g.history.games.road && bots.every(b => g.history.games.road[b.id] > 3), "bots cross in Road Rush");
  assert.ok(said >= 3, "bots talked trash");
});

test("harder bots climb and cross farther", () => {
  const totals = {hop: {easy: 0, hard: 0}, road: {easy: 0, hard: 0}};
  for (const kind of ["hop", "road"]) for (let round = 0; round < 4; round++) {
    const {g, ids} = room(1);
    act(g, ids[0], "bot", "easy");
    act(g, ids[0], "bot", "hard");
    begin(g, [kind]);
    tickFor(g, 40);
    for (const b of g.players.filter(p => p.bot)) totals[kind][b.bot] += g.best[b.id] || 0;
  }
  assert.ok(totals.hop.hard > totals.hop.easy * 1.15, JSON.stringify(totals));
  assert.ok(totals.road.hard > totals.road.easy * 1.15, JSON.stringify(totals));
});

test("bots fight the boss: they dodge, hit and answer", () => {
  const {g, ids} = room(1);
  act(g, ids[0], "bot", "hard");
  act(g, ids[0], "bot", "normal");
  begin(g, ["boss"]);
  tickFor(g, 130);
  assert.ok(["won", "lost"].includes(g.result) || g.phase !== "play");
  const dmg = g.players.filter(p => p.bot).map(p => p.stat);
  assert.ok(dmg.every(d => d > 50), "bots dealt damage: " + dmg);
});

// ---------------------------------------------------------------- the show
test("Fact or Fib: everyone fakes the blank, the real answer can't be typed", () => {
  const {g, ids} = room(3);
  begin(g, ["fact"]);
  assert.equal(g.phase, "write");
  assert.equal(g.star, undefined);
  const fact = g.fact;
  assert.ok(FACTS.includes(fact) && g.prompt.includes("_____"));
  assert.throws(() => act(g, ids[0], "answer", "The " + fact.answer.toUpperCase()), /real answer/);
  for (const id of ids) act(g, id, "answer", "Fake " + id);
  assert.equal(g.phase, "vote");
  const truth = g.answers.findIndex(a => a.by === -1);
  assert.equal(g.answers[truth].text, fact.answer);
  assert.equal(g.answers.length, 4); // three fakes and the fact
  autoBravo = false;
  act(g, ids[0], "pick", truth);
  act(g, ids[0], "bravo", indexOf(g, ids[2]));
  act(g, ids[1], "pick", indexOf(g, ids[2]));
  act(g, ids[1], "bravo", indexOf(g, ids[2]));
  act(g, ids[2], "pick", truth);
  assert.equal(g.phase, "vote", "waits for the last Bravo");
  act(g, ids[2], "bravo", -1);
  autoBravo = true;
  assert.equal(g.phase, "reveal");
  // ids[2]'s fake fooled one and got two Bravos: a three-star Critic's Pick.
  assert.equal(g.critic.by, ids[2]);
  assert.equal(g.critic.stars, 3);
  assert.equal(g.player(ids[0]).score, points.guess);
  assert.equal(g.player(ids[2]).score, points.guess + points.trick + 3 * points.star);
  assert.ok(g.view().length > 0 && g.view(ids[0]).critic.stars === 3);
});

test("the last About You round of a full run is worth double", () => {
  const {g} = room(3);
  g.start(["yap2"]);
  act(g, 0, "go");
  assert.ok(g.view().double);
  writeAll(g);
  const [a] = others(g);
  for (const id of g.players.map(p => p.id)) act(g, id, "pick", id === a ? indexOf(g, g.star) : g.options(id).find(i => g.answers[i].by !== g.star && !g.answers[i].house) ?? g.options(id)[0]);
  assert.equal(g.player(a).gain % 2, 0);
  assert.ok(g.player(a).gain >= points.guess * 2);
});

test("intros teach once, then go short", () => {
  const {g} = room(3);
  g.start(["yap", "yap"]);
  assert.equal(g.view().limit, TEACH);
  act(g, 0, "go");
  while (g.phase !== "shop") act(g, 0, "skip");
  act(g, 0, "go");
  assert.equal(g.phase, "intro");
  assert.equal(g.view().limit, INTRO);
});

test("the Critic's awards come before the podium and can change the winner", () => {
  const {g, ids} = room(4);
  g.start(["hop"]);
  act(g, 0, "go");
  g.input(ids[0], {s: 10}); g.input(ids[1], {s: 5});
  Object.assign(g.player(ids[2]), {fooled: 4});
  Object.assign(g.player(ids[3]), {caught: 2, worst: 3});
  act(g, 0, "stop");
  assert.equal(g.phase, "awards");
  const titles = g.view().awards.map(a => a.title);
  assert.deepEqual(titles, ["Master Faker", "Mind Reader", "Comeback"]);
  assert.equal(g.player(ids[3]).score, placePoints(2, 4) + 2 * points.prize);
  g.advance(g.limit("awards") + .1);
  g.tick();
  assert.equal(g.phase, "final");
});

test("a real show opens on a title card, longer the first time", () => {
  const {g} = room(3);
  act(g, 0, "start");
  assert.equal(g.phase, "open");
  assert.equal(g.view().premiere, true);
  g.advance(g.limit("open") + .1);
  g.tick();
  assert.equal(g.phase, "intro");
  assert.equal(g.kind, "yap");
  act(g, 0, "lobby");
  act(g, 0, "start");
  assert.equal(g.view().premiere, false);
  act(g, 0, "go");
  assert.equal(g.phase, "intro");
});

test("the hot seat leaving before answering skips the round instead of hanging", () => {
  const {g} = room(3, {timer: "speedy"});
  begin(g, ["yap"]);
  const star = g.star, round = g.turn;
  for (const id of others(g)) act(g, id, "answer", "fake " + id);
  g.player(star).online = false;
  g.advance(500); g.tick();
  assert.ok(g.turn !== round || g.phase !== "write", "moved on from the round");
});

test("Peek never crosses out the real fact", () => {
  for (let k = 0; k < 60; k++) {
    const {g, ids} = room(3);
    begin(g, ["fact"]);
    g.player(ids[0]).items = ["peek"];
    for (const id of ids) act(g, id, "answer", "Fake " + id);
    const crossed = g.view(ids[0]).crossed;
    if (crossed !== undefined) assert.notEqual(g.answers[crossed].by, -1);
  }
});

test("pressing Go twice on an action game keeps its 3-2-1", () => {
  const {g} = room(3);
  g.start(["hop"]);
  g.act(0, {action: "go", phase: g.phase, revision: g.revision});
  g.act(0, {action: "go", phase: g.phase, revision: g.revision});
  assert.equal(g.phase, "intro");
});

test("New prompt in Fact or Fib brings a different fact", () => {
  const {g} = room(3);
  begin(g, ["fact"]);
  const before = g.fact;
  act(g, 0, "swap");
  assert.notEqual(g.fact, before);
});

test("typing the hot seat's answer doesn't give it away", () => {
  const {g} = room(3);
  begin(g);
  const [a, b] = others(g);
  act(g, g.star, "answer", "Pizza");
  act(g, a, "answer", "pizza"); // accepted: refusing would leak the truth
  act(g, b, "answer", "Tacos");
  assert.equal(g.phase, "vote");
  assert.equal(g.answers.filter(x => x.text.toLowerCase() === "pizza").length, 1);
  assert.ok(g.answers.some(x => x.by === g.star));
});

test("every player has their own character", () => {
  let now = 1000;
  const g = new Game([], () => now);
  const a = g.add("Ann", 3), b = g.add("Ben", 3); // Ben asked for Ann's
  assert.equal(g.player(a).avatar, 3);
  assert.notEqual(g.player(b).avatar, 3);
  const bot = g.addBot();
  const botFace = g.player(bot).avatar;
  const c = g.add("Cat", botFace); // a bot gives way to a person
  assert.equal(g.player(c).avatar, botFace);
  assert.notEqual(g.player(bot).avatar, botFace);
  for (let i = 0; i < 4; i++) g.add("P" + i, 0);
  const faces = g.players.map(p => p.avatar);
  assert.equal(new Set(faces).size, faces.length, "no two players share a face");
});

test("switching characters in the lobby never takes a person's", () => {
  let now = 1000;
  const g = new Game([], () => now);
  const a = g.add("Ann", 0), b = g.add("Ben", 1), bot = g.addBot();
  const send = (id, value) => g.act(id, {action: "face", value, phase: g.phase, revision: g.revision});
  assert.throws(() => send(b, 0), /taken/);
  send(b, 5 === g.player(bot).avatar ? 6 : 5);
  const botFace = g.player(bot).avatar, old = g.player(a).avatar;
  send(a, botFace); // swap with the bot
  assert.equal(g.player(a).avatar, botFace);
  assert.equal(g.player(bot).avatar, old);
  const faces = g.players.map(p => p.avatar);
  assert.equal(new Set(faces).size, faces.length);
});
