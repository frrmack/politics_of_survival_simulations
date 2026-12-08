# Politics of Survival: playing against the bots

A person plays seat 0 against any of the simulator's five bots, on a plain web page (card names in rectangles, no art). Built on Dec 5, 2026; bots updated on Dec 8, 2026.

- **The page:** the artifact "Play Politics of Survival", https://claude.ai/artifact/15fwFovDtf8UEDJaKnmmf3
- **Read first:** `README.md` in this folder. It explains the engine, the bots, the tables and the rulings the engine makes. This file only covers the play seat and the page.

## Files

| File | What it is |
|---|---|
| `play.js` | The person's seat. Drives the engine one module at a time. Works in Node.js and in a browser. |
| `playtest.js` | Checks for `play.js` (see "Checks"). |
| `buildpage.js` | Builds the page's script files from `engine.js`, `play.js` and two tables files. |

The page itself (`index.html`) is kept in the artifact, not in this repository. Read it there with the artifact tools.

## What the page does

- **Rival:** Balanced, Aggressive, Hostile, Random or Cheater. Cheater sees the person's five cards before it chooses.
- **Deck:** the current deck (`cards.yaml`, the deck adopted on Dec 5, 2026; the default) or the deck before that date. Each has its own trained tables.
- **Card text:** English or Turkish names and rules text, from `cards.yaml` and `cards_tr.yaml`. For the old deck the page keeps the old text of the four cards that changed, and Concession.
- **Setup:** start 1, 1, 1, 1, 1 and 6 years. A seed can be typed in to replay the same deal; the log's first line gives the seed of every game.
- **A year:** the person places one card on each module and deploys. The bot deploys at the same time. Modules are revealed and resolved one at a time, M1 to M5. The page stops and asks when a card needs a choice.
- **Choices the page asks for:** the adjacent module (Assistance, Relocation, Sabotage, Exploitation; with the old deck also Concession and Annexation), Espionage's extra card (the rival's hand is shown), Precedent's card from the discard pile, the card the rival discards with Inspection (their hand is shown), and the discards of Purge and Research.
- **The log** lists what each card did, module by module. After the game it shows the rival's last hand and, for Aggressive, which years it played to build and which for influence only.
- **The record** (won, lost, draw, no launch, per rival and deck) is kept in the browser's own storage. It is not shared between devices. A record against the retired Competitive bot stays in storage and is not shown. The record against Balanced runs on across the Dec 8, 2026 change of that bot.

### Names on the page that differ from the engine's card keys

| Engine key | Name on the page |
|---|---|
| `Centralization` | Centralization / Merkeziyetçilik |
| `Exploitation` | Exploitation / Emperyalizm (current deck) |
| `Concession` | Concession / Geri Çekilme (old deck only; the card is retired) |

### Rulings a person will notice

These come from the engine and are listed in `README.md`, "Rulings the engine makes that the rulebook does not spell out".

- In the last year Purge and Research discard nothing (the page skips the question). Research still draws.
- Precedent on an empty discard pile does nothing. This is always the case for a Precedent in M1 of year 1.
- Influence in a card's own module is netted before the limit of 3 is applied. The log shows each card's gain and then the net change.
- The progress race counts what the cards add, blind to the die's limits. The log shows "(die 6 to 6)" when a card's progress did not move the die.
- Which adjacent module a bot picks, and what it discards, is the bot's own judgment, not a rule.

## How play.js works

```js
const E = require('./engine.js'); E.setParams(tables);
const Play = require('./play.js')(E);
const s = new Play.Session({ bot: 'aggressive', seed: 42 });   // the person is seat 0, the bot seat 1
s.submit(['E', 'C', 'M', 'Summit', 'C']);     // five cards from s.hands[0], for M1 to M5
let r = s.step();                              // resolves the next module
while (r.type === 'need') r = s.answer(x);     // r.req.type: adj, esp, prec, inspect, purge, research
// r.type === 'module': { m, cards, invalid, events, before, after }
s.endRound();                                  // after the fifth module: discard, draw back up to 8
// after the last round: s.phase === 'over' and s.result is the same object Game.play() returns
```

- `Session` extends the engine's `Game`. It replaces only the choices of seat 0. The bot's seat and every rule stay in `engine.js`.
- **Stopping to ask.** The engine resolves a module in one go. When seat 0 has to choose, `Session` rewinds the module to its start (hands, piles, board, random numbers), returns the question, and replays the module once the answer is in. A module can ask more than once (Espionage, then the extra card's own choice).
- A question (`r.req`) lists the legal answers in `options` (for Purge and Research: `hand` and `max`). It also carries the table as it stands at that moment: `board`, `events` so far, `handNow`, `discardNow`.
- `events` is the list of what each card did (`LogRes` in `play.js` writes it down). The page turns it into the log lines.
- Phases: `deploy`, `resolve`, `choice`, `cleanup`, `over`.
- `s.cares[1]` says whether the bot counts the launch this round (the engine's `Game.caresNow`). The page logs it for Aggressive.
- For the Cheater, the bot's deployment is computed after the person's. For the other bots the order does not matter: they never see the person's cards.
- The person's seat counts as "wants to launch and win" wherever a bot has to imagine the person's choices. Only the Cheater does that.

## Checks

`node playtest.js [games per pairing = 300] [tables file = params_11111.json]`

1. **Seed for seed.** A bot plays seat 0 through the same stop-and-replay path a person uses. The game must end exactly as the engine's own `Game.play()`: same result, same hands, same piles. 20 pairings: Balanced, Aggressive, Hostile and Cheater in seat 0 against all five bots.
2. **A person who plays at random.** Random legal cards and random legal answers against every bot, with 50 cards accounted for after every module.
3. **The page itself** in a headless browser (not scripted in this folder).

What was run after each change is in the change log of `README.md`.

## Rebuilding the page

```
node calib.js                                   # writes params_11111.json (the current deck)
node calib.js 20000 6 1,1,1,1,1 6 olddeck=1     # writes params_11111_olddeck1.json (the deck before Dec 5, 2026)
node buildpage.js params_11111.json params_11111_olddeck1.json <page folder>   # writes engine.js, play.js, params.js for the page
```

Then publish the page folder (`index.html` from the artifact, plus the three files) to the same artifact. Rebuild after any change to a card, to `engine.js` or to `play.js`. When a card's text changes, also update it in `index.html`: the `CARDS` table holds the current names and texts, and the `OLD` table the old-deck text of the four cards that changed on Dec 5, 2026. When a bot is added or renamed, update the rival list and the `BOTS` table in `index.html`.

## Known limits

- The bots have the gaps listed in `README.md`, "Known gaps". They do not use what Espionage and Inspection show them, and they do not adapt to the person's style.
- One game at a time, one person against one bot. No two-person play, no undo, no saved game (closing the page loses the game in progress).
- The page shows the discard pile's contents on request and logs the rival's hand whenever a card shows it to the person. Both are information the person has at the table.
