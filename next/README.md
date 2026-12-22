# Yap Trap: the new round

The rebuilt game, one round so far: lobby, puppets, Confess, Fake It, winner. The live game in `docs/` is untouched.

**Play it:** double-click `Try the new round.cmd` one folder up, press the big red button, and scan the code with a phone on the same Wi-Fi. Playing alone? Tap "Add a pretend player" a few times.

| File | What it does |
| --- | --- |
| `questions.js` | The questions, spare answers and pretend players' names |
| `round.js` | The rules, scoring and timing. No screen code. |
| `session.js` | Connects the TV and the phones |
| `tv.js`, `phone.js`, `app.js` | The screens |
| `maker.js`, `faces.js`, `snip.js`, `look.js` | Making a puppet from a selfie, paper pieces or a drawing |
| `kit.js`, `sound.js`, `*.css` | Paper look and noises |

Checks: `node --test next/round.test.js` for the rules, and `node next/play.test.js "" family` (or `solo`, `pair`, `eight`) to play a round with simulated phones. Run at most two of those at once.
