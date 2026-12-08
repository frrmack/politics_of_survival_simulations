# Politics of Survival: game simulator and bots

A complete engine for the card game, with five computer players. Plain Node.js (18 or newer), no dependencies. Built from Dec 4, 2026 on in chats between Irmak and Claude, for two jobs:

1. Balance work now: launch rates, win rates and the value of each card.
2. A starting point for the computer opponents of the future video game version.

It shares no code with `python-legacy/` in this repository.

## Current state (Dec 8, 2026, night)

- **Setup the simulator plays by default:** starting progress 1, 1, 1, 1, 1 and 6 rounds.
- **Cards:** `cards.yaml` as of Dec 5, 2026 (20 policies, 50 cards). The engine's card keys are the English names of that day; two cards were renamed afterwards in name only: the key `Exploitation` is printed as Imperialism / Emperyalizm, and `Centralization` is Merkeziyetçilik in Turkish.
- **Bots:** Random, Balanced, Cheater, Hostile, Aggressive. Changed on Dec 8, 2026: timing rules for every planning bot, and Aggressive in place of Competitive (see "The five bots" and "Timing rules").
- **Stored tables:** `params_11111.json` (current deck), `params_11111_olddeck1.json` (the deck before Dec 5, 2026), both trained for the bots of Dec 8. `params_11111_before_dec8.json` holds the current deck's tables as trained for the bots before that change.
- **The play page** ("Play Politics of Survival", see `PLAY.md`) runs this engine and these tables since Dec 8, 2026.
- **Launch target:** Irmak's target is about 1 failed launch in 5 games for careful players. Now: 8.5% between two Balanced bots, 12% for Balanced vs Aggressive, 16% between two Aggressive.

### Not in this repository yet

The simulator lived in the Project files of the claude.ai Project "Politics of Survival" (folder `claude/sim/`) until Dec 8, 2026. Moved here: the engine, the tables, training, matchups, the rule checks, the play seat and the scripts written on Dec 8. Still only in the Project files:

- **The results history up to Dec 8, 2026** (`claude/sim/README.md` there): card values by swap-and-replay, the card changes tested on Dec 5, the timing scans, the combination scan. All of it was measured with the bots before the Dec 8 change, so read it as history, not as the current bots' figures.
- **The analysis scripts behind that history:** `cardvalue.js`, `report.js`, `runcv.sh`, `prec_count.js`, `veto_count.js`, `combo_scan.js`, `timing_scan.js`, `timing_report.js`, `state_expect.js`, `reloc_use.js`. Several of them force a card's timing by writing into the hold-value table. For Relocation, Sabotage, Veto and Embargo the late-card rule now overrides that table, so those scripts need a look before they are run on this engine.

## Files

| File | What it is |
|---|---|
| `engine.js` | The rules, the five bots, and the training helpers. One file. |
| `params_11111.json` | Trained tables for the default setup and the current deck. |
| `params_11111_olddeck1.json` | The same for the deck before Dec 5, 2026 (the play page offers that deck). |
| `params_11111_before_dec8.json` | Current deck, trained for the bots before Dec 8, 2026. For reproducing older figures. |
| `calib.js` | Trains the tables by self-play and writes a `params_*.json` file. |
| `match.js` | Plays matchups between bots and prints the result table. |
| `test.js` | Rule checks (about 60 card interactions), card conservation over full games, and the bots' timing rules. |
| `bot_test.js` | Compares variants of a bot on the same deals. A bot can be given as JSON. |
| `stance.js` | How often Aggressive plays for influence only, by round, and the Military each side deploys. |
| `sab_test.js` | Three ways of handling Sabotage on the same deals: got rid of early, kept and never deployed, kept for the last round. |
| `dump_test.js` | Four rules for throwing Sabotage away with Purge or Research, against never throwing it away. |
| `r1_obs.js`, `r1_test.js` | The round-1 Military study of Dec 8, 2026 (see `notes/military-opening.md`). |
| `play.js`, `playtest.js`, `buildpage.js`, `PLAY.md` | A person's seat against a bot, its checks, and the builder of the play page's files. |
| `notes/` | Write-ups of single studies. |

## How to use it

```
node test.js                                   # should print "all tests pass"
node match.js                                  # every pair of the five bots (15 matchups, about 25 minutes)
node match.js 50000 params_11111.json 1,1,1,1,1 aggressive-balanced,balanced-balanced     # chosen matchups only
node calib.js                                  # retrain the default tables: writes params_11111.json (about 6 minutes)
node calib.js 20000 6 1,1,1,1,1 6 olddeck=1    # tables for the deck before Dec 5, 2026
node calib.js 20000 6 1,1,2,1,1                # tables for another start: writes params_11211.json
node bot_test.js params_11111.json 30000 balanced "Balanced=balanced" "Aggressive=aggressive" 'No late cards={"plan":"model","goal":"launch","late":null}'
node stance.js 20000 balanced
```

In code:

```js
const E = require('./engine.js');
E.setParams(JSON.parse(require('fs').readFileSync('params_11111.json')));
const r = new E.Game(['balanced', 'aggressive'], 42).play();
// r = { launch, winner (0, 1, or -1 for a draw or a failed launch), byRace, race, ready, clashes, pol, prog [5], lead [5] }
```

- `new E.Game(bots, seed, start, log)`: `bots` is two of `'random'`, `'balanced'`, `'cheater'`, `'hostile'`, `'aggressive'`, or objects with a bot's fields (see `BOTS` and `RULES` in `engine.js`). The same seed gives the same game.
- About 3 ms per game on one core.
- **Retrain after any change to a card, the start, the number of rounds or a bot's rules.** The tables describe how games go, so old tables make the bots misjudge a changed game. `calib.js` is deterministic: the same command gives the same file.
- When this folder changes, update "Current state" above and add a line to the change log at the end.

## Rules implemented

Sources: the Turkish rulebook ("Ölüm Kalım Politikası - Kural Kitapçığı") as of Dec 4, 2026 and `cards.yaml` as of Dec 5, 2026.

- 50 cards: 10 Engineers (`E`), 10 Colonists (`C`), 10 Military (`M`), 20 policies. Hands of 8, kept between rounds. Each round both players put one card on each of the five modules, then draw back up to 8.
- 6 rounds. Modules resolve M1 to M5, and their two cards are revealed module by module.
- A policy resolves before personnel. Two policies resolve in priority order.
- Progress per module stays between 1 and 6. The influence lead per module is capped at 3. The progress race is capped at 6 and counts what each player's cards add, blind to the 1 to 6 cap.
- When the draw pile runs out, the discard pile is shuffled into a new one (during the draw of round 4).
- End: the ship launches if at least four modules are at progress 5 or 6. If not, both lose. If it launches, each ready module goes to whoever leads it; more modules wins; a tie goes to the leader of the progress race; if that is tied too, a draw.

### Rulings the engine makes that the rulebook does not spell out

Each is one place in `Res.apply` or `Res.run`.

- **"Vs Military" looks at the card on top.** If a player's Espionage or Precedent puts a Military on the module, the rival's Armistice, Pact and Military treat it as a Military.
- **A vetoed or embargoed card does nothing and triggers nothing.**
- **Embargo only stops a card that has not resolved yet** (it matters only when Embargo arrives late through Precedent).
- **Influence inside one module is netted before the cap is applied.** Influence sent to another module is capped as it lands.
- **Progress is capped effect by effect, in resolution order.**
- **A card taken by Precedent goes back to the discard pile at cleanup.**
- **Who draws first** at the end of a round is random.
- **Technocracy** removes only the influence the rival's card (and any extra card they add there) would gain in that module.

## The five bots

Each bot is a line in `BOTS` in `engine.js`: how it picks its five cards (`plan`), what a position is worth to it (`goal`), and for Aggressive the Military rule (`milNow`).

| Bot | Picks cards by | Wants |
|---|---|---|
| Random | chance | nothing |
| Balanced | scoring against a guess of the rival's cards | to launch and win |
| Cheater | scoring against the rival's actual cards | to launch and win |
| Hostile | scoring against a guess of the rival's cards | to win, ignoring the launch |
| Aggressive | as Balanced, and it deploys every Military at once | to launch and win while it is level, ahead or close behind; otherwise as Hostile |

### Balanced

1. **Position value.** `V(board, player, rl)` estimates the player's chance of launching and winning: for each module the chance it ends ready and the chance the player ends up leading it, combined into a launch chance and a win chance, multiplied. A failed launch is worth 0, the same as losing.
2. **Card scores.** For each card in hand and each module, the bot imagines the module resolving against each kind of card the rival might have put there and averages the resulting position value, minus the same for a blank card.
3. **What the rival might play** comes from a table of how often each kind of card was seen in that situation (rounds left, the lead, the module's progress). Rival cards are grouped into seven kinds: Engineers, Colonists, Military, Summit, Overtime, Propaganda, and a blank.
4. **Choosing the five.** The one-card-per-module assignment with the highest total score. Veto is handled separately (the next module is re-scored with the rival's card cancelled), and Espionage is planned last, scored with the leftover cards as its only candidates.
5. **Holding cards.** Each card has a hold value per round, subtracted from the score of playing it now. It comes from the trained tables, except where a timing rule replaces it (below).
6. **Choices during resolution** (adjacent target, Espionage's extra card, Precedent's pick) are made by trying each option on a copy of the module.

### Timing rules (Dec 8, 2026)

The trained hold values come from a formula, not from win rates, and they got three things wrong. Irmak asked for these to be fixed by rule. Every bot that plans (Balanced, Cheater, Hostile, Aggressive) follows them; `RULES` in `engine.js` holds them.

1. **Round 1: every Military in hand goes down, on modules at progress 1** (`openMil`). At progress 1 a clash costs no progress, and the progress race nets to zero. Before the rule the bots deployed 25% of the Military they held in round 1. Measured before the change, a bot with this opening beat the old Balanced 46.2% to 43.4%, also when the rival expected it (`notes/military-opening.md`).
2. **Relocation, Sabotage, Veto and Embargo are kept for the last round** (`late`). They are deployed earlier only when the hand leaves no other choice (fewer than five other cards). Purge and Research do not throw them away. Measured before the change (30,000 deals, the changed bot against the old Balanced, which won 44.9%):

| Bot | Wins | Rival wins | Launch |
|---|---|---|---|
| Old Balanced | 44.9 | 44.3 | 91.1 |
| + Military opening | 46.1 | 43.5 | 91.6 |
| + Relocation kept | 51.5 | 38.0 | 91.4 |
| + Relocation, Veto, Embargo kept | 53.6 | 35.5 | 91.1 |
| + Relocation, Sabotage kept | 52.0 | 34.9 | 88.8 |
| + all four kept (the rule) | 53.4 | 33.4 | 88.6 |

   - **Relocation is most of it.** A bot that keeps it deploys it in the last round in 53% of its games and wins 52.3% of those, against 44.5% on the same deals without the rule.
   - **Keeping Sabotage is worth about a point to its keeper, and it is a card for a player who is behind.** The table above cannot show this: its rows are separate runs, each good to about half a point. The paired test is `sab_test.js` (30,000 deals, the current bots and tables, seat A against Balanced, three ways of handling Sabotage on the same deals):

| Seat A's Sabotage | A wins | Rival wins | Launch |
|---|---|---|---|
| Got rid of early (the trained hold value) | 44.3 | 46.7 | 92.9 |
| Kept, and never deployed | 44.2 | 47.2 | 93.2 |
| Kept for the last round (the rule) | 45.3 | 44.2 | 91.5 |

     - Kept against early: +1.0 ± 0.2 over all deals, and +2.2 ± 0.5 in the deals where the keeper holds the card. The rival loses 5.0 in those deals and the launch 2.8.
     - Holding it without ever deploying it is the same as getting rid of it early (−0.1 ± 0.2). The gain comes from the last-round play, not from avoiding the early one.
     - The keeper deploys it in the last round in 18% of games (36% of the games in which it holds it). In those deals it wins 21.3% with the play and 16.2% with the card held back (+5.1 ± 0.5). The rival falls from 75.6% to 60.1% and the launch from 92.7% to 82.9%. Of the 15.5 points the rival loses, 5 go to the keeper and 10 become failed launches.
     - It goes on a module the rival leads in 88% of plays. That module was ready in 69% of plays, and ends not ready in 52%.
     - **Throwing it away with Purge or Research is as good for the keeper as keeping it** (`dump_test.js`, 30,000 deals, against the rule, which never throws it away). Discarding it whenever possible: 0.0 ± 0.2 over all deals, −0.1 ± 0.6 in the 31% of games where a discard happens. Discarding only in rounds 1 to 4: +0.2 ± 0.2. Discarding unless it is round 5 and the keeper leads fewer modules: +0.1 ± 0.2. Discarding unless it is round 5 and the keeper is more than 2 influence short of level: 0.0 ± 0.2. In the games with a discard the launch rate is 2.2 to 2.6 points higher and the rival wins 1.6 to 2.5 points more. So the two bad uses are deploying it early and holding it without ever deploying it (each about a point below keeping it); keeping it and discarding it are level.
   - The single-card timing scan of the same morning (in the Project's README) had Relocation at +3.3. It understated the gain, because there the saved card was still thrown away by its holder's own Purge and Research.
3. **Aggressive deploys every Military it holds in every round but the last** (`milNow`). It still chooses the modules. This rule is Aggressive's alone.

### Cheater

The same as Balanced, but it sees the rival's five cards before choosing its own. It marks the upper limit of reading the rival.

### Hostile

The same as Balanced, with the launch chance left out of the position value.

### Aggressive (Dec 8, 2026, in place of Competitive)

At the start of each round it asks: am I level or ahead in modules led, or could at most 2 more influence, put in the right modules, make me level? If yes, it plays that round as Balanced. If no, it plays that round as Hostile. When it comes back within 2 influence, it is Balanced again.

- "Level" counts modules led, over all five modules, ready or not. The progress race is not looked at (`Game.close`).
- One influence turns a tied module into a led one, or a module the rival leads by 1 into a tied one. A module the rival leads by 2 needs both points to become tied.
- At the start of a game it is level, so it opens as Balanced. Against Balanced it plays for influence only in 10% of games in round 2, rising to 20% in rounds 5 and 6, and in at least one round in 36% of games.
- The retired Competitive bot built only in rounds it started ahead (a tie counted as not ahead, so it opened as Hostile). Its rule is still available as `{ plan: 'model', goal: 'ahead' }`.

### The tables (`params_*.json`)

| Key | Meaning |
|---|---|
| `rounds` | The game length the tables were trained for. |
| `PR[r][g]` | Chance a module at progress `g` ends ready, with `r` resolutions left. |
| `PM[r][L+3]` | Chance the player ends up leading a module where their lead is `L`, with `r` resolutions left. |
| `RM[r][L+3][b]` | How often the rival plays each of the seven kinds, by rounds left, the player's lead `L`, and progress bucket `b` (3 or less, 4, 5 or more). |
| `HB[t][card]` | Trained hold value of a card in round `t`. |
| `K[t][card]` | The bot's own average score for the card at its best module in round `t`. For inspection only. |
| `TB`, `VAR0`, `gamma` | Hand-set constants. |

`calib.js` builds the tables by self-play of Balanced vs Balanced, six passes of 20,000 games. All bots use the same tables. With the Dec 8 bots the tables expect a Military in a round-1 module 32% of the time (7% before).

## Results with the current bots (Dec 8, 2026)

Start 1, 1, 1, 1, 1, 6 rounds, the current deck. % of games, 50,000 games per matchup, each figure good to about half a point. "Wins" means the ship launched and that player won.

| A vs B | A wins | B wins | Draw | Launch | No launch, A ahead | No launch, B ahead |
|---|---|---|---|---|---|---|
| Balanced vs Balanced | 45.1 | 44.5 | 1.9 | 91.5 | 4.0 | 3.9 |
| Aggressive vs Balanced | 44.9 | 41.1 | 1.9 | 88.0 | 6.5 | 4.5 |
| Balanced vs Aggressive | 41.1 | 44.8 | 1.9 | 87.8 | 4.8 | 6.5 |
| Aggressive vs Aggressive | 40.8 | 41.0 | 1.9 | 83.7 | 7.5 | 7.5 |

"My chance of winning", by my attitude and the rival's:

| I am | vs Balanced | vs Aggressive |
|---|---|---|
| Balanced | 44.8 | 41.1 |
| Aggressive | 44.9 | 40.9 |

What each part of Aggressive does (`bot_test.js`, 30,000 deals, the bot in seat A against Balanced; the change is seat A's wins against a Balanced seat A on the same deals):

| Seat A | A wins | Balanced wins | Launch | Change |
|---|---|---|---|---|
| Balanced | 45.3 | 44.2 | 91.5 | |
| Aggressive | 44.7 | 41.2 | 87.9 | −0.6 ± 0.3 |
| Aggressive without the Military rule | 45.1 | 41.0 | 88.0 | −0.2 ± 0.1 |
| Balanced with the Military rule | 44.8 | 44.5 | 91.3 | −0.5 ± 0.3 |
| The old Competitive rule, with the timing rules | 44.3 | 36.1 | 82.2 | −1.0 ± 0.3 |
| Hostile | 39.1 | 29.2 | 69.8 | −6.2 ± 0.3 |

- **Aggressive beats Balanced in their own game, 44.9 to 41.1,** and the launch fails in 12% of those games.
- **Being Aggressive does not raise the player's own chance.** Against the same rival an Aggressive player wins as often as a Balanced one (44.9 and 44.8 against Balanced, 40.9 and 41.1 against Aggressive). It lowers the rival's wins by 3 to 4 points and the launch rate by about 4.
- **The play-every-Military rule does nothing measurable** once the tables expect it (−0.5 ± 0.3 on Balanced, −0.4 on Aggressive). Aggressive deploys 7.0 Military a game against Balanced's 6.8. The whole difference between Aggressive and Balanced comes from the rounds it ignores the launch.
- **Aggressive is far milder than Competitive was.** Against Balanced, Competitive failed to launch in 18% of games and held Balanced to 36%.

Not rerun with the current bots: the other eleven pairings (Hostile, Cheater, Random) and every card value.

## Known gaps

- **Hold values still come from a formula.** The timing rules fix the cases that were measured. Other cards may be mistimed too.
- **Balanced fears a failed launch as much as a loss.** Where real players sit between Balanced, Aggressive and Hostile is not known.
- **What Espionage and Inspection show about the rival's hand is not used** for later rounds.
- **The bots overrate Annexation** (measured before Dec 8).
- **No bot reacts to a card the rival might hold,** to the rival's style, or to what the rival believes. No bluffing, talk or deals.
- **Combinations across modules** are only partly seen, because scores are added per module. The planned ones are Veto with the card behind it, Espionage with the card it carries, and Precedent with the card it copies.

## Changing things

- **Change a card's effect:** edit its case in `Res.apply` in `engine.js`, add or fix a check in `test.js`, retrain with `calib.js`.
- **Try a card change without editing the printed card:** `E.setTune({...})`; the settings are listed above `TUNE0` in `engine.js`. `calib.js` takes them as its fifth argument and stores them in the tables file.
- **Change a timing rule:** `RULES` in `engine.js`, or `E.setRules({...})` before the games. For one seat only, give that bot as an object: `{ plan: 'model', goal: 'launch', late: null }`.
- **Add a bot:** add a line to `BOTS`. A new `goal` needs a line in `Game.caresNow` and, if it values positions differently, a branch in `V`. Add it to the play page's rival list (`PLAY.md`).
- **Test hooks** (`E.HOOKS`, all off by default): `hb` adds to a card's hold value for one seat, `rm` replaces the rival model for one seat, `deployed` is shown both deployments of every round.

## Change log

- Dec 4 to Dec 8, 2026 (morning): built and extended in the Project files. The full log is in the Project's `claude/sim/README.md`.
- Dec 8, 2026 (evening): round-1 Military study (`r1_obs.js`, `r1_test.js`, `notes/military-opening.md`). `engine.js` gained the test hooks.
- Dec 8, 2026 (night): timing rules for every planning bot (Military opening, late cards). Competitive replaced by Aggressive. Bots can be given to `Game` as objects. `Game.close` and `Game.caresNow` added; `play.js` uses `caresNow`. Tables retrained for both decks. `test.js` gained checks for the new rules; `playtest.js` passed with 30 seeds per pairing (600 scripted games identical to the engine, 150 random-person games); the play page was rebuilt, played through in a headless browser (40 games, phone and desktop width, both decks, both languages, every rival, no script error) and published. The simulator was moved into this repository beside the abandoned Python code (`python-legacy/`).
- Dec 8, 2026 (late night): `sab_test.js` added. It corrected a wrong reading in this file: keeping Sabotage for the last round is worth +1.0 ± 0.2 to its keeper (+5.1 in the deals where it is deployed then), not nothing.
- Dec 9, 2026: `dump_test.js` added (throwing Sabotage away with Purge or Research is level with keeping it). No change to the bots.
