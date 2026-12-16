# Yap Trap!

**▶ Play now: [yap-trap.github.io](https://yap-trap.github.io/)**

**A game show for 3–8 players**: one big screen (TV, laptop, tablet) and a phone each. No app or account needed. Phones join by scanning a QR code.

Each game is one **run**: Yap Trap bluffing rounds mixed with action games in a random order, a shop between stages, and points that carry all the way through.

![Yap Trap! logo](docs/assets/social.jpg)

## The run

| Stage | What happens |
|---|---|
| **Yap Trap** | The bluffing game below. Everyone gets one turn in the hot seat across the run. |
| **Sky Hop** | Hold left or right to bounce up through the clouds. Springs launch you, grey clouds crumble, aqua clouds drift. Highest climber wins. |
| **Road Rush** | Tap to hop forward, swipe to sidestep. Dodge traffic and ride the logs. Farthest wins. |
| **Big Shush** | The finale, always last. A team boss fight in three phases (Grumble, Static Storm, Meltdown). Dodge its tells: move away from a slam or a car, tap to jump a ground pound, freeze when it shushes, and pile half the team under an echo bomb. A clean team dodge leaves it dazed for triple damage, and a team combo builds while nobody gets hit. Between phases a memory blast asks about earlier in the run; right answers strike back and earn an upgrade. At zero health everyone mashes to win a beam clash. Awards: Heavy Hitter, Untouchable, Big Brain. |

The TV shows every player's game at once, and phones show the others as ghosts. Action games pay 1200 points for first down to 300 for last; beating the boss pays everyone, plus a share for damage dealt, 250 per memory blast answered right, and 200 per award.

**Coins and the shop.** After every stage, players earn coins (more for placing higher, with a boost for last place) and shop for the next stage: Double Down, Peek (cross out a fake), Ham It Up, Springs, Jetpack, Parachute, Helmet, Slow-Mo, Big Leap, Power Glove, Extra Heart and Bounce Back. Items last one stage.

**Runs:** every run plays Sky Hop and Road Rush once each in a random order between Yap Trap stages, and ends with the Big Shush. *Short* has 2 Yap Trap stages, *Full* has 3.

## How a Yap Trap round works

1. **The hot seat.** One player gets a silly question about themselves ("What would I name a pet potato?") and answers it for real, in secret.
2. **Everyone else bluffs.** The rest of the room writes what they think that person would say.
3. **Spot the real one.** All answers appear on the TV. Everyone votes on their phone for the one they think is real, and the hot-seat player picks the funniest bluff.
4. **The reveal.** The TV flips each bluff one at a time, then saves the real answer for last.

| | Points |
|---|---|
| You picked the real answer | **+500** |
| Someone fell for your bluff | **+300** each |
| The hot-seat player loved your bluff | **+200** |
| Hot seat: someone recognized your real answer | **+100** each |

Highest score at the end of the run wins. The final screen also hands out awards for the best faker, the best mind reader and the funniest player.

## Playing

### Online (anywhere)
Open the game's web page on the big screen and press **Host a game**. Phones scan the QR code, or go to the same page and enter the 5-letter room code. Phones connect directly to the big screen over WebRTC via the free public PeerJS broker. There's no game server to run.

### On your Wi-Fi (no internet needed)
On a Windows PC with [Node.js](https://nodejs.org) installed, double-click **`Play on Wi-Fi.cmd`**. It opens the game in your browser, and the QR code points phones to your PC's local address. Allow Node.js through Windows Firewall on **private** networks when asked. Phones must be on the same Wi-Fi.

From a terminal on any OS: `npm ci && npm start`, then open `http://localhost:4310`.

### Room options (captain or host)
- **Prompts:** Mixed bag, Home turf, Snack attack, Wild ideas or Showtime (120 prompts, no repeats until a deck runs out).
- **Run:** Short or Full.
- **Timer:** Relaxed (100 s to write, 50 s to vote, 45 s to shop), Speedy (60 s / 30 s / 30 s) or off. Action games always run on a clock.

The first phone to join becomes the **captain** and can run the game from the couch. The TV can run it too. Mid-round, the captain can swap the prompt, close writing or voting early, or skip the round.

### Things that are handled for you
- **Dropped phones:** reload the page and you get your seat back. If a phone disconnects, the round goes on without waiting for it.
- **Latecomers:** players can join mid-game. They sit out the current round or game and get a turn in the hot seat in a later Yap Trap stage.
- **Time's up:** voting starts as soon as there are enough answers, and the TV shows who it's still waiting on.

## Hosting it for free on GitHub Pages

The built game lives in `docs/`, so GitHub Pages can serve it directly: in the repo, go to **Settings → Pages → Deploy from a branch → `main` / `docs`**.

## Development

```sh
npm ci              # install
npm run build       # bundle src/ → docs/game.js and docs/style.css
npm start           # Wi-Fi server on http://localhost:4310
npm test            # game-rule unit tests
npm run test:browser  # full game: TV + 3 phones in Edge/Chrome (PLAYERS=8 for a full room,
                      # BASE=<deployed url> to test a live copy)
```

Pass a folder to the browser test to save screenshots of every phase: `node test/browser.js shots`.

| File | What it does |
|---|---|
| `src/game.js` | Rules, scoring and timers. Only the big screen runs this. |
| `src/session.js` | Connects the TV and phones, handles reconnects and heartbeats. |
| `src/net.js` | Two transports with one interface: PeerJS (online) or the Wi-Fi relay. |
| `src/views.js` | Every screen, for both the TV and the phones. |
| `src/app.js` | Wires up clicks, sounds, the countdown and page state. |
| `src/prompts.js` | The question decks. Add your own family's inside jokes here! |
| `src/style.css` | All styling. Sizes are in `em`, so the TV layout scales with the screen. |
| `server.js` | Optional Wi-Fi server: serves `docs/` and relays messages. |
