'use strict';
// Does keeping Sabotage for the last round help its keeper? Seat A is Balanced with three ways of handling Sabotage;
// seat B is the standard Balanced. The same deals are played three times.
//   early: Sabotage is not a late card (trained hold value: the bot gets rid of it early)
//   kept:  the standard bot: kept for the last round, deployed then if it is among the best five
//   never: kept, and held back in the last round too (deployed only if the hand leaves no choice)
//   node sab_test.js [deals = 30000] [tables = params_11111.json]
const E = require('./engine.js'); const fs = require('fs');
const N = +process.argv[2] || 30000; E.setParams(JSON.parse(fs.readFileSync(process.argv[3] || 'params_11111.json'))); const R = E.getRounds();
const VAR = { early: { plan: 'model', goal: 'launch', late: { Relocation: 1, Veto: 1, Embargo: 1 } }, kept: 'balanced', never: 'balanced' };
const out = {};
for (const v of Object.keys(VAR)) {
  const o = out[v] = { w: new Uint8Array(N), l: new Uint8Array(N), bw: new Uint8Array(N), held: new Uint8Array(N), at: new Uint8Array(N), lead: new Int8Array(N), prog: new Uint8Array(N), mod: new Int8Array(N), endProg: new Uint8Array(N) };
  let i = 0;
  E.HOOKS.hb = v === 'never' ? (g, p, t, c) => (p === 0 && c === 'Sabotage' && t === R ? 1 : 0) : null;
  E.HOOKS.deployed = (g, d) => { if (g.hands[0].includes('Sabotage')) o.held[i] = 1; const m = d[0].indexOf('Sabotage'); if (m >= 0) { o.at[i] = g.t; o.lead[i] = g.B.lead[m]; o.prog[i] = g.B.prog[m]; o.mod[i] = m; } };
  for (i = 0; i < N; i++) { const g = new E.Game([VAR[v], 'balanced'], 7000000 + i + 1), r = g.play(); o.w[i] = r.launch && r.winner === 0 ? 1 : 0; o.l[i] = r.launch ? 1 : 0; o.bw[i] = r.launch && r.winner === 1 ? 1 : 0; if (o.at[i]) o.endProg[i] = r.prog[o.mod[i]]; }
}
E.HOOKS.hb = null; E.HOOKS.deployed = null;
const pc = x => (100 * x).toFixed(1), sg = x => (x >= 0 ? '+' : '−') + Math.abs(100 * x).toFixed(1);
function tot(v) { const o = out[v]; let w = 0, l = 0, b = 0, h = 0, e = 0, last = 0; for (let i = 0; i < N; i++) { w += o.w[i]; l += o.l[i]; b += o.bw[i]; h += o.held[i]; if (o.at[i] && o.at[i] < R) e++; if (o.at[i] === R) last++; } console.log(v.padEnd(6), 'A wins', pc(w / N), '| B wins', pc(b / N), '| launch', pc(l / N), '| A holds Sabotage at some point', pc(h / N) + '%', '| deploys it before the last round', pc(e / N) + '%', '| in the last round', pc(last / N) + '%'); }
for (const v of Object.keys(VAR)) tot(v);
function diff(a, b, filter, label) {
  const x = out[a], y = out[b]; let n = 0, s = 0, s2 = 0, sl = 0, sb = 0;
  for (let i = 0; i < N; i++) { if (!filter(i)) continue; const d = x.w[i] - y.w[i]; n++; s += d; s2 += d * d; sl += x.l[i] - y.l[i]; sb += x.bw[i] - y.bw[i]; }
  const m = s / n, se = Math.sqrt((s2 / n - m * m) / n);
  console.log(label.padEnd(64), String(n).padStart(6), 'deals | A wins', sg(m), '±', pc(se), '| launch', sg(sl / n), '| B wins', sg(sb / n));
}
console.log('\npaired changes (first minus second, same deals):');
diff('kept', 'early', () => true, 'kept vs early, all deals');
diff('kept', 'early', i => out.early.held[i] === 1, 'kept vs early, deals where A holds Sabotage (early game)');
diff('never', 'early', () => true, 'never vs early, all deals');
diff('never', 'early', i => out.early.held[i] === 1, 'never vs early, deals where A holds Sabotage (early game)');
diff('kept', 'never', () => true, 'kept vs never, all deals');
diff('kept', 'never', i => out.kept.at[i] === R, 'kept vs never, deals where the kept bot deploys it in the last round');
diff('kept', 'never', i => out.kept.held[i] === 1 && out.kept.at[i] !== R, 'kept vs never, deals where it holds it and does not deploy it last');
// what a last-round Sabotage does on the board
const k = out.kept; let n = 0, mine = 0, tied = 0, theirs = 0, wasReady = 0, unready = 0, w = 0, l = 0, b = 0, wn = 0, ln = 0, bn = 0;
for (let i = 0; i < N; i++) if (k.at[i] === R) { n++; if (k.lead[i] > 0) mine++; else if (k.lead[i] < 0) theirs++; else tied++; if (k.prog[i] >= 5) { wasReady++; if (k.endProg[i] < 5) unready++; } w += k.w[i]; l += k.l[i]; b += k.bw[i]; wn += out.never.w[i]; ln += out.never.l[i]; bn += out.never.bw[i]; }
console.log('\nlast-round Sabotage of the kept bot:', n, 'plays. The module it goes on: rival leads', pc(theirs / n) + '%, tied', pc(tied / n) + '%, A leads', pc(mine / n) + '%. It was ready in', pc(wasReady / n) + '% and ends not ready in', pc(unready / n) + '% of plays.');
console.log('in those deals: A wins', pc(w / n), 'B wins', pc(b / n), 'launch', pc(l / n), '| with the card held back instead: A wins', pc(wn / n), 'B wins', pc(bn / n), 'launch', pc(ln / n));
