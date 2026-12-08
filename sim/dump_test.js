'use strict';
// Should Sabotage be thrown away with Purge or Research? Seat A is Balanced (Sabotage kept for the last round, never
// thrown away); the variants let seat A's own Purge and Research discard it under a condition. Seat B is Balanced.
//   node dump_test.js <deals> <variant> [variant ...]      variants: always, until4, behind5, far5
//   always:  discard it whenever Purge or Research gives the chance
//   until4:  discard it in rounds 1 to 4, keep it from round 5 on
//   behind5: discard it unless it is round 5 and seat A leads fewer modules than the rival
//   far5:    discard it unless it is round 5 and seat A is more than 2 influence short of level (Game.close is false)
// (In the last round Purge and Research discard nothing in the engine, so round 5 is the last chance to discard.)
const E = require('./engine.js'); const fs = require('fs');
const N = +process.argv[2] || 30000, VARS = process.argv.slice(3); E.setParams(JSON.parse(fs.readFileSync('params_11111.json'))); const R = E.getRounds();
const behind = g => g.B.lead.reduce((d, x) => d + Math.sign(x), 0) < 0;
const COND = { always: () => true, until4: g => g.t <= 4, behind5: g => !(g.t >= 5 && behind(g)), far5: g => !(g.t >= 5 && !g.close(0)) };
const dump0 = E.Game.prototype.dump; let cur = null, mode = null;
E.Game.prototype.dump = function (q, maxN) {
  if (q === 0 && mode && this.t < R && maxN > 0 && this.hands[0].includes('Sabotage') && COND[mode](this)) { this.takeFrom(this.hands[0], 'Sabotage'); this.discard.push('Sabotage'); cur.dumped = this.t; maxN--; }
  return dump0.call(this, q, maxN);
};
function run(m) {
  mode = m; const o = { w: new Uint8Array(N), l: new Uint8Array(N), bw: new Uint8Array(N), dumped: new Uint8Array(N), chance: new Uint8Array(N), last: new Uint8Array(N) };
  E.HOOKS.deployed = (g, d) => { if (g.t === R && d[0].includes('Sabotage')) cur.last = 1; };
  for (let i = 0; i < N; i++) { cur = { dumped: 0, last: 0 }; const r = new E.Game(['balanced', 'balanced'], 7000000 + i + 1).play(); o.w[i] = r.launch && r.winner === 0 ? 1 : 0; o.l[i] = r.launch ? 1 : 0; o.bw[i] = r.launch && r.winner === 1 ? 1 : 0; o.dumped[i] = cur.dumped; o.last[i] = cur.last; }
  return o;
}
const pc = x => (100 * x).toFixed(1), sg = x => (x >= 0 ? '+' : '−') + Math.abs(100 * x).toFixed(1);
const base = run(null); let bw = 0, bl = 0, bb = 0, blast = 0; for (let i = 0; i < N; i++) { bw += base.w[i]; bl += base.l[i]; bb += base.bw[i]; blast += base.last[i]; }
console.log('kept, never discarded'.padEnd(10), '| A wins', pc(bw / N), '| B wins', pc(bb / N), '| launch', pc(bl / N), '| deploys Sabotage in the last round', pc(blast / N) + '%');
for (const v of VARS) {
  const o = run(v); let n = 0, s = 0, s2 = 0, sl = 0, sb = 0, nd = 0, sd = 0, sd2 = 0, sld = 0, sbd = 0, last = 0; const byR = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) { const d = o.w[i] - base.w[i]; n++; s += d; s2 += d * d; sl += o.l[i] - base.l[i]; sb += o.bw[i] - base.bw[i]; last += o.last[i]; if (o.dumped[i]) { nd++; sd += d; sd2 += d * d; sld += o.l[i] - base.l[i]; sbd += o.bw[i] - base.bw[i]; byR[o.dumped[i]]++; } }
  const m = s / n, se = Math.sqrt((s2 / n - m * m) / n), md = sd / nd, sed = Math.sqrt((sd2 / nd - md * md) / nd);
  console.log(v.padEnd(8), '| all deals: A wins', sg(m), '±', pc(se), 'launch', sg(sl / n), 'B wins', sg(sb / n), '| discarded in', pc(nd / N) + '% of games (by round', byR.slice(1, 6).map(x => pc(x / N)).join(' ') + ')', '| in those deals: A wins', sg(md), '±', pc(sed), 'launch', sg(sld / nd), 'B wins', sg(sbd / nd), '| still deploys it in the last round', pc(last / N) + '%');
}
