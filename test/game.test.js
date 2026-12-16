import {test} from "node:test";
import assert from "node:assert/strict";
import {Game, points, timers} from "../src/game.js";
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
const others = g => g.players.map(p => p.id).filter(id => id !== g.star);

function writeAll(g) {
  for (const id of g.players.map(p => p.id)) act(g, id, "answer", "Answer from " + id);
}
const indexOf = (g, by) => g.answers.findIndex(a => a.by === by);

test("full round: writing, voting and scoring", () => {
  const {g} = room(3);
  act(g, 0, "start");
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
  act(g, 0, "start");
  writeAll(g);
  const [a] = others(g);
  assert.throws(() => act(g, a, "pick", indexOf(g, a)), /someone else/);
  act(g, a, "pick", indexOf(g, g.star));
  assert.throws(() => act(g, a, "pick", indexOf(g, g.star)), /moved on|Already/);
});

test("duplicate answers are rejected", () => {
  const {g} = room(3);
  act(g, 0, "start");
  const [a, b] = others(g);
  act(g, a, "answer", "Pickles!");
  assert.throws(() => act(g, b, "answer", "  pickles "), /Great minds/);
});

test("stale actions never apply to a new round", () => {
  const {g} = room(3);
  act(g, 0, "start");
  const stale = {action:"answer", value:"late", phase:g.phase, revision:g.revision};
  act(g, 0, "swap");
  assert.throws(() => g.act(others(g)[0], stale), /moved on/);
});

test("only the captain or host can run the show", () => {
  const {g, ids} = room(3);
  assert.throws(() => act(g, ids[1], "start"), /captain/);
  act(g, ids[0], "start");
  assert.equal(g.phase, "write");
});

test("a dropped phone doesn't freeze the round", () => {
  const {g} = room(4);
  act(g, 0, "start");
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
  act(g, 0, "start");
  assert.equal(g.view().remaining, timers.speedy.write * 1000);
  writeAll(g);
  assert.equal(g.phase, "vote");
  g.advance(timers.speedy.vote + 1);
  assert.ok(g.tick());
  assert.equal(g.phase, "reveal");
});

test("time runs out without enough answers: wait, then vote as soon as possible", () => {
  const {g} = room(4, {timer:"speedy"});
  act(g, 0, "start");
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
  act(g, 0, "start");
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

test("the game ends after everyone has been in the hot seat", () => {
  const {g} = room(3);
  act(g, 0, "laps", 2);
  act(g, 0, "start");
  assert.equal(g.order.length, 6);
  for (let i = 0; i < 5; i++) assert.notEqual(g.order[i], g.order[i + 1]);
  const seen = new Set();
  while (g.phase !== "final") {
    seen.add(g.star);
    act(g, 0, "skip");
  }
  assert.equal(seen.size, 3);
  act(g, 0, "lobby");
  assert.equal(g.phase, "lobby");
  assert.ok(g.players.every(p => p.score === 0));
});

test("phones never see who wrote what before the reveal", () => {
  const {g} = room(3);
  act(g, 0, "start");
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
