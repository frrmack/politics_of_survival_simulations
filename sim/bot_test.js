'use strict';
// Seat A plays a bot given as JSON (fields of a bot: plan, goal, openMil, late, milNow); seat B plays another one.
// The same deals are played for every seat-A variant, and each is compared with the first one.
//   node bot_test.js <tables> <games> <bot B as JSON or name> <label=bot A as JSON or name> [more label=bot ...]
const E = require('./engine.js'); const fs = require('fs');
E.setParams(JSON.parse(fs.readFileSync(process.argv[2]))); const N = +process.argv[3];
const parse = x => (x[0] === '{' ? JSON.parse(x) : x), B = parse(process.argv[4]);
const vars = process.argv.slice(5).map(a => { const i = a.indexOf('='); return [a.slice(0, i), parse(a.slice(i + 1))]; });
let mil = 0; E.HOOKS.deployed = (g, d) => { if (g.t === 1) mil += d[0].filter(c => c === 'M').length; };
let base = null;
for (const [label, A] of vars) {
  const w = new Uint8Array(N); let W = 0, BW = 0, L = 0; mil = 0;
  for (let s = 1; s <= N; s++) { const r = new E.Game([A, B], 7000000 + s).play(); if (r.launch) { L++; if (r.winner === 0) { W++; w[s - 1] = 1; } else if (r.winner === 1) BW++; } }
  let line = label.padEnd(34) + ' A wins ' + (100 * W / N).toFixed(1) + ' | B wins ' + (100 * BW / N).toFixed(1) + ' | launch ' + (100 * L / N).toFixed(1) + ' | A Military in round 1 ' + (mil / N).toFixed(2);
  if (base) { let s = 0, s2 = 0; for (let i = 0; i < N; i++) { const d = w[i] - base[i]; s += d; s2 += d * d; } const m = s / N; line += ' | change ' + (m >= 0 ? '+' : '') + (100 * m).toFixed(1) + ' ± ' + (100 * Math.sqrt((s2 / N - m * m) / N)).toFixed(1); } else base = w;
  console.log(line);
}
