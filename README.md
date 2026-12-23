# Yap Trap

**▶ Play: [yap-trap.github.io](https://yap-trap.github.io/)**

A lying game for the TV and everybody's phones. 2 to 8 players, no app, no account. Short on people? Add pretend players.

![Yap Trap](docs/assets/social.jpg)

## A night

1. **Make a puppet** from a selfie, a drawing or cut paper. While you wait, add your own question for somebody else to answer.
2. **Confess.** Answer a few questions about yourself. Tell the truth.
3. **Rumors.** Everybody lies about everybody. Find the true one. The lie you liked best stays on your name until next time.
4. **Off the Scale.** You say how bad your story was. Somebody draws a thing that's worse, or not as bad, and the room guesses where it goes.
5. **Out of Context.** First an answer looking for a question. Then your questions, answered with things people wrote earlier.
6. **The Trap.** Who said it? Guess right to move up. Whoever's in front gets out before the mouth shuts.

The TV remembers your family's questions, the rumors, and one saved answer for next time. They're kept in that browser only; **Forget our questions** in the lobby deletes the questions and rumors. Selfies go from the phone to the TV and are never stored online.

## Playing

**Anywhere:** open the page on the TV or a laptop, press **Start a game on this screen**, and scan the code. Phones connect to the TV through the free PeerJS service; there's no game server.

**On your own Wi-Fi:** with [Node.js](https://nodejs.org) installed, double-click `Play on Wi-Fi.cmd`, or run `npm ci && npm start` and open `http://localhost:4310`. Phones need to be on the same Wi-Fi.

## Working on it

```sh
npm ci
npm run build   # next/ → docs/, which is the website once it's on main
npm start       # the same thing over Wi-Fi
npm test        # the rules
node next/play.test.js "" family   # plays a whole night in Edge with pretend phones
```

The game is in `next/`; [its README](next/README.md) says what each file does. To change the questions, edit `next/questions.js` and `next/prompts.js`. `src/net.js` and `server.js` do the connecting. The rest of `src/`, and `test/`, belong to the first version of the game.
