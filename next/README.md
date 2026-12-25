# How the game is put together

`node next/build.js` bundles it into `next/dist`, and `--site` also writes the website in `docs/`. To try a change before it goes live, double-click `Try the new round.cmd` one folder up.

Writing questions: ask about something that really happened, keep it plain, and leave the joke to whoever answers. Spare answers should be dull enough to pass for a real one, and fit the sentence.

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
| `phone-say.js`, `voice.js` | Catchphrases: recorded and tidied on the phone, sent only to the TV, played when you do well or tap your puppet, gone when the TV's page closes. Phones only allow the microphone on https (or localhost), so the button hides anywhere else |
| `app.js` | Starts whichever screen is needed |
| `maker.js`, `faces.js`, `snip.js`, `look.js` | Making a puppet from a selfie, paper pieces or a drawing |
| `kit.js`, `*.css` | Paper look |
| `fest.js` | Christmas: snow, lights, and whether it is on. It comes on by itself in December and the switch is on the main menu. The hats and extras are in `faces.js` (`XMAS`) and the questions in `questions.js` (`XSTORY`, `XME`). Off means none of it is drawn, offered or asked |
| `records.js`, `tunes.js`, `assets/tune-*.mp3` | The music: one recorded tune for each part of the night |
| `music.js`, `instruments.js` | Which tune goes with which screen, and a built-in band that plays them if a recording won't load |
| `sound.js`, `effects.js`, `picks.js` | Noises. The recorded ones are cut into `assets/sounds.mp3` by `pick.mjs`; `effects.js` stands in if that file can't load |

Checks: `node --test next/round.test.js next/night.test.js` for the rules. `node next/play.test.js "" family` (or `solo`, `bot`, `pair`, `trio`, `eight`) plays a night in Edge with simulated phones; add `1` or `2` for just half of it. Put `XMAS=0` in front to play with Christmas switched off. Each half takes one to two and a half minutes. Run at most two at once.
