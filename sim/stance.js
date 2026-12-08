'use strict';
// How often Aggressive plays for influence only (ignores the launch), by round, and how many Military it deploys.
//   node stance.js [games = 20000] [rival = balanced] [tables = params_11111.json]
const E = require('./engine.js'); const fs = require('fs');
const N = +process.argv[2] || 20000, rival = process.argv[3] || 'balanced';
E.setParams(JSON.parse(fs.readFileSync(process.argv[4] || 'params_11111.json'))); const R = E.getRounds();
const host = Array(R + 1).fill(0), mil = [Array(R + 1).fill(0), Array(R + 1).fill(0)]; let anyHost = 0, cur = 0;
E.HOOKS.deployed = (g, d) => { if (!g.caresNow(0)) { host[g.t]++; cur = 1; } for (const p of [0, 1]) mil[p][g.t] += d[p].filter(c => c === 'M').length; };
for (let s = 1; s <= N; s++) { cur = 0; new E.Game(['aggressive', rival], 7000000 + s).play(); anyHost += cur; }
console.log('aggressive vs', rival, N, 'games');
console.log('share of games in which Aggressive plays for influence only, by round:', host.slice(1).map(x => (100 * x / N).toFixed(0) + '%').join(' '), '| in at least one round:', (100 * anyHost / N).toFixed(0) + '%');
console.log('Military deployed per round, Aggressive:', mil[0].slice(1).map(x => (x / N).toFixed(2)).join(' '), '| total', (mil[0].reduce((a, b) => a + b, 0) / N).toFixed(2));
console.log('Military deployed per round, ' + rival + ':', mil[1].slice(1).map(x => (x / N).toFixed(2)).join(' '), '| total', (mil[1].reduce((a, b) => a + b, 0) / N).toFixed(2));
