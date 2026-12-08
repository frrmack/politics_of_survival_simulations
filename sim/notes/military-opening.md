# Military in round 1: what the bots do, and whether opening with every Military wins more

Run on Dec 8, 2026 (evening) in a chat between Irmak and Claude. Current deck, start 1, 1, 1, 1, 1, 6 rounds, tables `params_11111.json` (rebuilt with `calib.js` and identical to the stored file). Read with `README.md` in this folder, sections "Military: is it a card to save?" and "Known gaps".

Irmak's question: the bots seem to play few Military in round 1 even when they hold them. Is that true, why, and is his own habit (play every Military in the opening hand in round 1) wrong?

## Answer in short

- **The observation is right.** In round 1 the bots deploy 25% of the Military they hold, against 49 to 76% in later rounds.
- **It is a flaw of the bots, not a finding about the game.** A bot that deploys every Military of its opening hand in round 1 beats the standard bot.
- **Irmak's habit is right** at every hand size tested, also against a rival who expects it and a rival who does the same. Against a rival who throws Armistice and Pact in round 1 to catch it, it is level with the bot's own choice.

## What the bots do (`node r1_obs.js`, Balanced vs Balanced, 20,000 games, both seats pooled)

| Round | Military in hand | Military deployed | Share of held Military deployed | Hands with Military that deploy all of them |
|---|---|---|---|---|
| 1 | 1.60 | 0.40 | 25% | 9% |
| 2 | 2.20 | 1.09 | 49% | 24% |
| 3 | 2.10 | 1.22 | 58% | 35% |
| 4 | 1.89 | 1.28 | 68% | 49% |
| 5 | 1.63 | 1.24 | 76% | 66% |
| 6 | 1.43 | 0.95 | 66% | 60% |

Round 1 by the number of Military in the opening hand (average deployed; share deploying 0 / 1 / 2 / 3):

| Held | Average deployed | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|
| 1 | 0.13 | 87% | 13% | | |
| 2 | 0.42 | 66% | 26% | 8% | |
| 3 | 1.00 | 30% | 44% | 21% | 5% |
| 4 | 1.78 | 0% | 40% | 43% | 15% |

Share of each card deployed in round 1 when it is in the opening hand: Engineers, Research, Relocation, Sabotage, Annexation 100%; Fusionization 98%; Colonists 91%; Inspection 78%; Purge 73%; Overtime 69%; Assistance 65%; Veto 60%; Espionage 55%; Embargo 52%; **Military 25%**; Summit 5%; Pact 3%; Exploitation 2%; Armistice, Propaganda, Precedent, Centralization, Technocracy 0%.

## Why

The bot's score for deploying a card is its value now (table `K`) minus its hold value (table `HB`). In round 1:

| Card | Value now | Hold value | Score |
|---|---|---|---|
| Engineers | 0.014 | −0.042 | +0.056 |
| Colonists | 0.013 | −0.022 | +0.035 |
| Military | 0.027 | +0.033 | −0.005 |

The bot does rate Military as the best of the three in round 1 (0.027). It keeps it because of the hold value. The hold value is a formula, not a measured win rate: 0.7 × (the card's score in its best later round − the deck's average of the same). The bot's scores grow for every card as the game goes on (Military: 0.027, 0.037, 0.060, 0.086, 0.120, 0.197 by round), because a lead near the end is more likely to last. So the "best later round" is the last one for almost every card, and every above-average card gets a positive hold value. In round 1 all values now are small (0.01 to 0.06) against hold values from −0.06 to +0.12, so the bot deploys its five lowest-hold cards and keeps the rest.

The formula ignores what the README measured the same day: a Military moves its module's lead by 1.36 on average in round 1 and by 0.36 in round 6, and meets an Armistice or Pact 0 to 2% of the time in rounds 1 and 2 against 9 to 11% in rounds 4 to 6.

## The test (`node r1_test.js <mode A> <mode B>`, Balanced vs Balanced, 40,000 deals, same seeds)

Seat A's rule is changed through the engine's hold-value hook; seat B is the standard bot unless said. "A wins" is launched and won. Standard vs standard: A 44.8, B 44.5, launch 91.1.

| Seat A's rule (`mode`) | A wins | Change | Launch | B wins |
|---|---|---|---|---|
| Round 1: every Military in hand (`r1all`) | 46.2 | +1.4 ± 0.3 | +0.6 | −0.9 |
| Round 1: no Military (`r1none`) | 43.6 | −1.2 ± 0.2 | −0.2 | +1.0 |
| Every round: every Military in hand (`all`) | 47.1 | +2.3 ± 0.3 | −1.2 | −3.5 |

By the number of Military in A's opening hand (A wins):

| Held | No Military in round 1 | The bot's own choice | Every Military in round 1 |
|---|---|---|---|
| 1 | 42.1 | 42.5 | 43.3 |
| 2 | 45.0 | 45.9 | 48.0 |
| 3 | 45.7 | 50.2 | 52.5 |
| 4 or more | 53.0 | 56.4 | 58.6 |

Standard errors of the changes: ±0.5 to 0.8 for 1 to 3 held, ±1.2 to 1.7 for 4 or more.

What A's round-1 Military met under `r1all`: a progress card of the Engineers kind 36%, a +1 influence card of the Colonists kind 36%, a rival Military 7%, Armistice or Pact 0.1%. The lead in its module moved by 1.28 per card, and A's leads over the five modules added up to +1.28 after round 1.

In the engine a clash at progress 1 leaves the die at 1 (progress cannot go below 1) and lowers both players' progress-race counts by 1, which nets to zero. So a round-1 clash leaves the same board as Colonists against Colonists.

### Against rivals who know (`aware = 1`)

With `aware = 1` each seat's guess of the rival's round-1 cards is replaced by what the other seat's rule really deploys in round 1, so nobody gains from surprise.

| A | B | A wins | B wins | Launch |
|---|---|---|---|---|
| Every Military in round 1 | Standard, expects 32% Military in round 1 | 46.2 | 43.4 | 91.6 |
| Every Military in round 1 | The same, both expect it | 44.9 | 44.9 | 91.7 |
| Every Military in round 1 | Deploys Armistice and Pact in round 1 if held (`r1counter`), expects 32% Military | 46.1 | 43.7 | 91.8 |
| Standard | `r1counter` | 45.8 | 43.5 | 91.2 |

- The opening is the better reply to both kinds of rival: against a standard rival 46.2 to 44.8, against a rival who opens the same way 44.9 to 43.4 (the 43.4 is the standard seat of the first row, by seat symmetry).
- When both open this way a round-1 Military meets a Military 30% of the time and moves the lead by 1.06 per card. Clashes rise from 0.71 to 0.94 per game and launches do not fall.
- A rival who throws Armistice and Pact blind in round 1 catches 6% of the opening Military. Against the standard bot that habit costs the rival a point (44.5 to 43.5). Against the opening it is a wash for the rival (43.4 to 43.7, within the error), and it takes most of the opening's gain away: A wins 46.1 with the opening and 45.8 without it against this rival (with 3 Military held 50.9 and 50.2; with 4 or more 54.2 and 55.6, ±1.7). So the opening is never worse than the bot's own choice, and a blind counter does not beat it.

## Limits

- The rival is a bot with the same flaws: it holds its own Military, Armistice and Pact for later. A person who knows the habit and holds Armistice still has to pick the right module out of five.
- `all` (every Military every round, blind) wins more (+2.3) but lowers launches by 1.2 points. The README's gentler change (Military's hold value lowered by 0.05, the bot still choosing where and whether) gave +3.4, so judgment after round 1 is worth something. In round 1 there is nothing to judge: every module is at 1 with no lead.
- The tables were not retrained with the changed rule.

## What was done with it

On Dec 8, 2026 (later the same evening) the opening became a rule of every planning bot (`RULES.openMil` in `engine.js`), together with the late-card rule and the new Aggressive bot. See `README.md`, "Timing rules". Every figure above was measured before that change, on the bots and tables of Dec 5, 2026.

## Files

- `r1_obs.js`: the count of Military held and deployed by round.
- `r1_test.js`: the strategy tests. Arguments and modes are in its header.
- Both use the test hooks of `engine.js` (`HOOKS`), which are in the engine since Dec 8, 2026.
- To run them on the bots this note is about, give the old bot and the old tables:

```
OLD='{"plan":"model","goal":"launch","openMil":false,"late":null}'
node r1_obs.js "$OLD" "$OLD" 20000 params_11111_before_dec8.json
node r1_test.js r1all std 40000 "$OLD" "$OLD" 0 params_11111_before_dec8.json
node r1_test.js r1all r1counter 40000 "$OLD" "$OLD" 1 params_11111_before_dec8.json
```
