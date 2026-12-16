// The reveal is a little show of its own, run to one schedule that the game,
// the big screen and the host's voice all share:
//   start  "Let's see who fell for what"
//   fake   each fake someone fell for flips over, fewest voters first
//   truth  drumroll, then the real answer
//   pick   the Critic's Pick and its stars (when there is one)
//   scores points land and the board reorders
export const REVEAL = {start: 1800, fake: 2600, truth: 3600, pick: 5200, scores: 3400, linger: 9000};

export function revealSteps(answers, critic) {
  const steps = [];
  let at = 0;
  steps.push({type: "start", at});
  at += REVEAL.start;
  const fooled = answers.map((a, i) => ({a, i})).filter(x => !x.a.real && x.a.voters?.length)
    .sort((x, y) => x.a.voters.length - y.a.voters.length);
  fooled.forEach((x, n) => { steps.push({type: "fake", index: x.i, at, first: n === 0}); at += REVEAL.fake; });
  const truth = answers.findIndex(a => a.real);
  steps.push({type: "truth", index: truth, at});
  at += REVEAL.truth;
  if (critic) { steps.push({type: "pick", index: critic.index, at}); at += REVEAL.pick; }
  steps.push({type: "scores", at});
  at += REVEAL.scores;
  return {steps, length: at, nobody: !fooled.length};
}
