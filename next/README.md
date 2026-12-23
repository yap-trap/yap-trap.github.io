# Yap Trap: the new game

The rebuilt game, a whole night: make a puppet, Confess, Rumors, Off the Scale, Out of Context, then The Trap. The live game in `docs/` is untouched.

**Play it:** double-click `Try the new round.cmd` one folder up, press the big red button, and scan the code with a phone on the same Wi-Fi. Playing alone? Tap "Add a pretend player" a few times.

| File | What it does |
| --- | --- |
| `questions.js` | The questions, spare answers and pretend players' names |
| `prompts.js` | The lines and headlines for Out of Context |
| `round.js` | Rules, scoring and timing for the lobby, Confess and Rumors. No screen code. |
| `night.js` | The same for everything after that |
| `ink.js` | Finger drawings: cleaning, replaying, and pretend players' doodles |
| `session.js` | Connects the TV and the phones |
| `tv.js`, `tv-night.js` | The TV: first half, second half |
| `phone.js`, `phone-night.js` | The phones: first half, second half and the drawing pad |
| `app.js` | Starts whichever screen is needed |
| `maker.js`, `faces.js`, `snip.js`, `look.js` | Making a puppet from a selfie, paper pieces or a drawing |
| `kit.js`, `sound.js`, `*.css` | Paper look and noises |

Checks: `node --test next/round.test.js next/night.test.js` for the rules. `node next/play.test.js "" family` (or `solo`, `pair`, `trio`, `eight`) plays a night in Edge with simulated phones; add `1` or `2` for just half of it. Each half takes one to two and a half minutes. Run at most two at once.
