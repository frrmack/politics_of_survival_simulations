'use strict';
// Trains the balanced bot's tables by self-play and writes them to params_<start>.json.
//   node calib.js [games per pass = 20000] [passes = 6] [start = 1,1,1,1,1] [rounds = 6] [card settings = none, e.g. sabotage=2]
// Output file: params_<start>.json for 6 rounds, params_<start>_r<rounds>.json otherwise, plus _<setting> for card settings.
// Each pass plays balanced vs balanced with the current tables, logs what happened, and rebuilds the tables
// from that log (see README.md, "The tables"). Deterministic: same arguments, same file.
const E = require('./engine.js'); const fs = require('fs');
const N = +process.argv[2] || 20000, PASSES = +process.argv[3] || 6;
const START = process.argv[4] ? process.argv[4].split(',').map(Number) : [1, 1, 1, 1, 1];
const R = +process.argv[5] || 6; E.setRounds(R);
// optional fifth argument: card settings to train for, e.g. sabotage=2 or concession=3 (see setTune in engine.js)
const TUNE = {}; if (process.argv[6]) for (const kv of process.argv[6].split(',')) { const [k, v] = kv.split('='); TUNE[k] = +v; }
const TAG = Object.keys(TUNE).map(k => '_' + k + TUNE[k]).join('');
let P = E.defaultParams(); P.tune = TUNE; E.setParams(P);
for (let pass = 0; pass < PASSES; pass++) {
  const log = E.newLog(); let L = 0, w0 = 0, w1 = 0, dr = 0, cl = 0, pol = 0, rdy = 0, byR = 0; const pg = [0, 0, 0, 0, 0];
  for (let s = 1; s <= N; s++) {
    const r = new E.Game(['balanced', 'balanced'], pass * 1000003 + s, START, log).play(); L += r.launch;
    if (r.launch) { if (r.winner === 0) w0++; else if (r.winner === 1) w1++; else dr++; if (r.byRace) byR++; }
    cl += r.clashes; pol += r.pol[0] + r.pol[1]; rdy += r.ready; for (let i = 0; i < 5; i++) pg[i] += r.prog[i];
  }
  const pc = x => (100 * x / N).toFixed(1);
  console.log(`pass ${pass}: launch ${pc(L)}%  P0 ${pc(w0)} P1 ${pc(w1)} draw ${pc(dr)} byRace ${pc(byR)} | clashes/game ${(cl / N).toFixed(2)} policies/game ${(pol / N).toFixed(1)} ready ${(rdy / N).toFixed(2)} final prog ${pg.map(x => (x / N).toFixed(1))}`);
  P = E.paramsFromLog(log, P); P.tune = TUNE; E.setParams(P);
}
const file = `params_${START.join('')}${R === 6 ? '' : '_r' + R}${TAG}.json`; fs.writeFileSync(file, JSON.stringify(P)); console.log('wrote ' + file);
console.log('PR: chance a module ends ready (rows: resolutions left 1..' + R + ', cols: progress 1..6)'); for (let r = 1; r <= R; r++) console.log(r, P.PR[r].slice(1).map(x => x.toFixed(2)).join(' '));
console.log('PM: chance I end up leading a module (rows: resolutions left 1..' + R + ', cols: my lead -3..3)'); for (let r = 1; r <= R; r++) console.log(r, P.PM[r].map(x => x.toFixed(2)).join(' '));
console.log('K: value over a blank at the best module, by round, in win-chance points (the bot\'s own scoring, not a measured card value)');
for (const c of E.ALLCARDS) console.log(c.padEnd(15), Array.from({ length: R }, (_, i) => (100 * P.K[i + 1][c]).toFixed(1).padStart(5)).join(' '));
