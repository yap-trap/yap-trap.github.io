// What a run is made of: bluffing rounds mixed with action games, and the
// shop items that change how the next one plays.
export const stages = {
  yap:  {name: "About You", how: "Hot seat: answer for real. Everyone else: fake it!"},
  fact: {name: "Fact or Fib", how: "The fact is real, but a word is missing. Fake it, then find it!"},
  hop:  {name: "Sky Hop",   how: "Hold left or right to steer. Climb the highest!", time: 40},
  road: {name: "Road Rush", how: "Tap to hop forward. Swipe to sidestep. Go the farthest!", time: 40},
  boss: {name: "Big Shush", how: "The final boss! Dodge its attacks, then hit it while it’s dazed.", time: 95}
};
export const arcade = ["hop", "road"];
export const FINALE = "boss";
// Bluffing rounds alternate with action games, like the acts of a show. "A" is
// an action game (each one once, in a random order); "yap2" is the last About
// You round, worth double. The boss always closes the show.
export const runs = {
  short: {label: "Short run", order: ["yap", "A", "yap", "A", "boss"]},
  full: {label: "Full run", order: ["yap", "A", "fact", "A", "yap2", "boss"]}
};
export const START_COINS = 3;
// Seconds the intro card stays up; longer the first time a stage is taught,
// plus a 3-2-1 countdown before the action games.
export const INTRO = 6, TEACH = 10, COUNT = 3;
export const FACTS_PER_ROUND = 2;

export const items = {
  double:    {name: "Double Down", cost: 5, for: "any",  text: "Double points next stage"},
  peek:      {name: "Peek",        cost: 3, for: "yap",  text: "Cross out one fake when you vote"},
  ham:       {name: "Ham It Up",   cost: 3, for: "yap",  text: "+50% for every player you fool"},
  springs:   {name: "Springs",     cost: 3, for: "hop",  text: "Jump 25% higher"},
  jetpack:   {name: "Jetpack",     cost: 4, for: "hop",  text: "Tap to blast upward once"},
  parachute: {name: "Parachute",   cost: 2, for: "hop",  text: "Saves your first fall"},
  helmet:    {name: "Helmet",      cost: 3, for: "road", text: "Shrug off one crash"},
  slowmo:    {name: "Slow-Mo",     cost: 4, for: "road", text: "Traffic moves slower for you"},
  leap:      {name: "Big Leap",    cost: 3, for: "road", text: "Jump two rows at once, 3 times"},
  glove:     {name: "Big Mitt",    cost: 3, for: "boss", text: "Hit 50% harder"},
  heart:     {name: "Extra Heart", cost: 2, for: "boss", text: "Start with 4 hearts"},
  bounce:    {name: "Bounce Back", cost: 3, for: "boss", text: "Get straight back up once"}
};
export const shelf = kind => Object.keys(items).filter(k => items[k].for === "any" || items[k].for === (kind === "fact" ? "yap" : kind));

// Boss fight upgrades offered at each third of its health.
export const boosts = {
  power: {name: "Power", text: "Hit 50% harder"},
  heart: {name: "Heart", text: "+1 heart"},
  rally: {name: "Rally", text: "Whole team hits 15% harder"}
};

// Coins after each stage: the top three earn the most, last place gets a boost.
export function coinsFor(rank, n, last) {
  return [6, 5, 4][rank] ?? 3 + (last && n > 3 ? 2 : 0);
}
// Points for placing in an action game, from 1200 for first down to 300 for last.
export function placePoints(rank, n) {
  return n < 2 ? 1200 : Math.round((1200 - 900 * rank / (n - 1)) / 50) * 50;
}

// Small deterministic random generator so every phone builds the same level.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
