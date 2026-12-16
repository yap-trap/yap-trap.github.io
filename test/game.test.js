import {test} from "node:test";
import assert from "node:assert/strict";
import {Game, points, timers} from "../src/game.js";
import {items, placePoints, INTRO} from "../src/stages.js";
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
const act = (g, id, action, value) => g.act(id, {action, value, phase:g.phase, revision:g.revision});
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
  assert.equal(score(b), points.laugh);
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

test("time runs out without enough answers: wait, then vote as soon as possible", () => {
  const {g} = room(4, {timer:"speedy"});
  begin(g);
  const [a, b] = others(g);
  act(g, a, "answer", "fake a");
  g.advance(timers.speedy.write + 1);
  g.tick();
  assert.equal(g.phase, "write");
  assert.ok(g.view().overtime);
  act(g, g.star, "answer", "real");
  assert.equal(g.phase, "write");
  act(g, b, "answer", "fake b");
  assert.equal(g.phase, "vote");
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
    else { seen.add(g.star); act(g, 0, "skip"); }
  }
  assert.equal(seen.size, 5);
  act(g, 0, "lobby");
  assert.equal(g.phase, "lobby");
  assert.ok(g.players.every(p => p.score === 0 && p.coins === 3));
});

test("runs mix stages without two Yap Trap stages in a row", () => {
  const {g} = room(3);
  for (const run of ["short", "full"]) {
    act(g, 0, "run", run);
    for (let i = 0; i < 40; i++) {
      const plan = g.makePlan();
      assert.equal(plan.length, run === "short" ? 4 : 6);
      assert.ok(!plan.some((k, j) => k === "yap" && plan[j + 1] === "yap"));
      assert.equal(new Set(plan.filter(k => k !== "yap")).size, plan.length / 2);
    }
  }
});

test("intro counts down into the stage", () => {
  const {g} = room(3);
  g.start(["hop", "yap"]);
  assert.equal(g.phase, "intro");
  g.advance(INTRO + 0.1);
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
  assert.equal(g.player(a).gain, (points.trick + points.laugh) * 2);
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

test("boss: hits, slams, shushes, upgrades and victory", () => {
  let now = 0;
  const fixed = () => 0.1; // always a slam on the left at level 1
  const boss = new Boss([{id: 1, items: []}, {id: 2, items: ["glove", "heart"]}], now, fixed);
  assert.equal(boss.max, HP_PER_PLAYER * 2);
  boss.input(1, {h: 3, l: 0}, now);
  boss.input(2, {h: 2, l: 1}, now);
  assert.equal(boss.view(now).players[0].dmg, 3);
  assert.equal(boss.view(now).players[1].dmg, 3);
  now = 3000; boss.step(now);            // wind up
  assert.equal(boss.view(now).attack.kind, "shush");
  now = 5000; boss.step(now);            // shush starts
  now = 5500; boss.input(1, {h: 1}, now); // tapping during a shush hurts
  assert.equal(boss.view(now).players[0].hearts, 2);
  boss.input(2, {h: 0, l: 1}, now);      // staying still is safe
  assert.equal(boss.view(now).players[1].hearts, 4);
  // Knock it to two thirds: everyone picks an upgrade.
  boss.input(2, {h: 4}, 9000);
  while (boss.state === "fight") boss.input(2, {h: 4}, 9000);
  assert.equal(boss.state, "break");
  boss.input(1, {u: "rally"}, 9100);
  boss.input(2, {u: "heart"}, 9100);
  boss.step(9200);
  assert.equal(boss.state, "fight");
  assert.equal(boss.level, 2);
  assert.equal(boss.view(9200).players[1].hearts, 5);
  for (let i = 0; i < 500 && boss.state !== "won"; i++) {
    boss.input(1, {h: 4}, 9300);
    if (boss.state === "break") { boss.input(1, {u: "power"}, 9300); boss.input(2, {u: "power"}, 9300); boss.step(9300); }
  }
  assert.equal(boss.state, "won");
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
