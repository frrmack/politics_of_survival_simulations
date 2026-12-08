'use strict';
// Plays matchups between bots and prints one JSON line per matchup.
//   node match.js [games = 50000] [params file = params_11111.json] [start = 1,1,1,1,1] [matchups = all pairs]
// The number of rounds comes from the params file (the tables are trained for one game length).
// matchups: comma-separated pairs such as hostile-balanced,aggressive-aggressive. Default: every pair of the five bots.
// Columns (% of games): launch; Awin / Bwin = launched and that player won; draw; byRace = won on the progress-race
// tiebreak; fail; failAahead / failBahead / failTied = no launch, and who led the progress race.
const E = require('./engine.js'); const fs = require('fs');
const N = +process.argv[2] || 50000; const pf = process.argv[3] || 'params_11111.json';
const start = process.argv[4] ? process.argv[4].split(',').map(Number) : [1, 1, 1, 1, 1];
E.setParams(JSON.parse(fs.readFileSync(pf)));
const names = Object.keys(E.BOTS); let MU = [];
if (process.argv[5]) MU = process.argv[5].split(',').map(x => x.split('-'));
else for (let i = 0; i < names.length; i++) for (let j = 0; j <= i; j++) MU.push([names[i], names[j]]);
for (const lv of MU) {
  let L = 0, wa = 0, wb = 0, dr = 0, fa = 0, fb = 0, ft = 0, cl = 0, byR = 0, rdy = 0, tp = 0; const pol = [0, 0], t0 = Date.now();
  for (let s = 1; s <= N; s++) {
    const r = new E.Game(lv, 7000000 + s, start).play();
    if (r.launch) { L++; if (r.winner === 0) wa++; else if (r.winner === 1) wb++; else dr++; if (r.byRace) byR++; } else { if (r.race > 0) fa++; else if (r.race < 0) fb++; else ft++; }
    cl += r.clashes; rdy += r.ready; pol[0] += r.pol[0]; pol[1] += r.pol[1]; for (const g of r.prog) tp += g;
  }
  const pc = x => (100 * x / N).toFixed(1);
  console.log(JSON.stringify({ A: lv[0], B: lv[1], start: start.join(''), rounds: E.getRounds(), games: N, launch: pc(L), Awin: pc(wa), Bwin: pc(wb), draw: pc(dr), byRace: pc(byR), fail: pc(N - L), failAahead: pc(fa), failBahead: pc(fb), failTied: pc(ft), clashes: (cl / N).toFixed(2), ready: (rdy / N).toFixed(2), totalProgress: (tp / N).toFixed(1), polA: (pol[0] / N).toFixed(1), polB: (pol[1] / N).toFixed(1), sec: ((Date.now() - t0) / 1000).toFixed(0) }));
}
