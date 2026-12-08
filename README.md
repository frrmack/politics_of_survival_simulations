# Politics of Survival: simulations

Politics of Survival is a two-player card game designed by Irmak Sirer. This repository holds the code that plays it.

There are two separate code bases here. They share no code.

| Folder | What it is | Status |
|---|---|---|
| [`sim/`](sim/) | The JavaScript simulator: game engine, five computer players, table training, balance tests, and the play seat behind the web page "Play Politics of Survival". Plain Node.js, no dependencies. | **Current.** All new work goes here. |
| [`python-legacy/`](python-legacy/) | The first simulator and the pygame prototype, in Python. | **Abandoned in December 2026.** It plays an older version of the rules and deck. Kept for reference only. |
| [`documents/`](documents/) | PDFs of the rulebook, the card designs and the sell sheet as they were when they were added. They may be behind the current game. | Reference |

Start with [`sim/README.md`](sim/README.md).

```
cd sim
node test.js       # rule checks, should print "all tests pass"
node match.js 20000 params_11111.json 1,1,1,1,1 aggressive-balanced
```
