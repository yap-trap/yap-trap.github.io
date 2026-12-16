# Yap Trap!

**▶ Play now: [ethanstirnemann.com/yap-trap](https://ethanstirnemann.com/yap-trap/)**

**How well can you fake your friends?** A party bluffing game for 3–8 players: one big screen (TV, laptop, tablet) and a phone each. No app or account needed — phones join by scanning a QR code.

![Yap Trap! logo](docs/assets/social.jpg)

## How a round works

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

Everyone takes a turn in the hot seat (or two turns, if you choose). Highest score wins. The final screen also hands out awards for the best faker, the best mind reader and the funniest player.

## Playing

### Online (anywhere)
Open the game's web page on the big screen and press **Host a game**. Phones scan the QR code, or go to the same page and enter the 5-letter room code. Phones connect directly to the big screen over WebRTC via the free public PeerJS broker. There's no game server to run.

### On your Wi-Fi (no internet needed)
On a Windows PC with [Node.js](https://nodejs.org) installed, double-click **`Play on Wi-Fi.cmd`**. It opens the game in your browser, and the QR code points phones to your PC's local address. Allow Node.js through Windows Firewall on **private** networks when asked. Phones must be on the same Wi-Fi.

From a terminal on any OS: `npm ci && npm start`, then open `http://localhost:4310`.

### Room options (captain or host)
- **Prompts:** Mixed bag, Home turf, Snack attack, Wild ideas or Showtime (120 prompts, no repeats until a deck runs out).
- **Hot seat:** once or twice per player.
- **Timer:** Relaxed (100 s to write, 50 s to vote), Speedy (60 s / 30 s) or off.

The first phone to join becomes the **captain** and can run the game from the couch. The TV can run it too. Mid-round, the captain can swap the prompt, close writing or voting early, or skip the round.

### Things that are handled for you
- **Dropped phones:** reload the page and you get your seat back. If a phone disconnects, the round goes on without waiting for it.
- **Latecomers:** players can join mid-game. They sit out the current round and get their own turn in the hot seat at the end.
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
                      # BASE=https://ethanstirnemann.com/yap-trap/ to test the live site)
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
