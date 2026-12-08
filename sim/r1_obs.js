'use strict';
// What the bots do with the Military they hold, round by round.
//   node r1_obs.js [botA = balanced] [botB = balanced] [games = 20000] [tables = params_11111.json]
// For every round: Military held at the start of the round and Military deployed (both seats pooled), and for round 1
// the split by how many Military the opening hand holds, plus what is deployed in round 1 against what is held.
const E = require('./engine.js'); const fs = require('fs');
const bot = x => (x && x[0] === '{' ? JSON.parse(x) : x || 'balanced');   // a bot name, or a bot as JSON (see BOTS in engine.js)
const A = bot(process.argv[2]), Bb = bot(process.argv[3]), N = +process.argv[4] || 20000;
E.setParams(JSON.parse(fs.readFileSync(process.argv[5] || 'params_11111.json'))); const R = E.getRounds();
const held = Array(R + 1).fill(0), played = Array(R + 1).fill(0), seats = Array(R + 1).fill(0), allIn = Array(R + 1).fill(0), some = Array(R + 1).fill(0);
const byK = {}; const heldT = {}, playedT = {};
E.HOOKS.deployed = (g, d) => {
  for (const p of [0, 1]) {
    const h = g.hands[p], k = h.filter(c => c === 'M').length, j = d[p].filter(c => c === 'M').length;
    held[g.t] += k; played[g.t] += j; seats[g.t]++; if (k > 0) { some[g.t]++; if (j === Math.min(k, 5)) allIn[g.t]++; }
    if (g.t === 1) {
      const b = byK[k] || (byK[k] = { n: 0, j: 0, dist: [0, 0, 0, 0, 0, 0] }); b.n++; b.j += j; b.dist[j]++;
      for (const c of h) heldT[c] = (heldT[c] || 0) + 1; for (const c of d[p]) playedT[c] = (playedT[c] || 0) + 1;
    }
  }
};
for (let s = 1; s <= N; s++) new E.Game([A, Bb], 7000000 + s).play();
console.log(JSON.stringify(A), 'vs', JSON.stringify(Bb), N, 'games, both seats pooled');
console.log('\nround | Military in hand | Military deployed | share of held Military deployed | hands with Military that deploy all of them');
for (let t = 1; t <= R; t++) console.log(String(t).padStart(5), '|', (held[t] / seats[t]).toFixed(2).padStart(16), '|', (played[t] / seats[t]).toFixed(2).padStart(17), '|', (100 * played[t] / held[t]).toFixed(0).padStart(30) + '%', '|', (100 * allIn[t] / some[t]).toFixed(0).padStart(5) + '%');
console.log('\nround 1 by the number of Military in the opening hand: hands, average deployed, and the share deploying 0, 1, 2, 3, 4');
for (const k of Object.keys(byK).sort()) { const b = byK[k]; console.log(' ', k, 'held |', String(b.n).padStart(6), '|', (b.j / b.n).toFixed(2), '|', b.dist.slice(0, 5).map(x => (100 * x / b.n).toFixed(0).padStart(3) + '%').join(' ')); }
console.log('\nround 1: share of each card that is deployed when it is in the opening hand');
const rows = Object.keys(heldT).map(c => [c, heldT[c], (playedT[c] || 0) / heldT[c]]).sort((a, b) => b[2] - a[2]);
for (const r of rows) console.log(' ', r[0].padEnd(15), (100 * r[2]).toFixed(0).padStart(4) + '%');
