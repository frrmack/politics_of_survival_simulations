'use strict';
// Does opening with every Military in hand win more? Seat A is a Balanced bot with one change to how it treats
// Military; seat B is a Balanced bot. The same deals are played with and without the change.
//   node r1_test.js <modeA> <modeB> [games = 40000] [botA = balanced] [botB = balanced] [aware = 0] [tables]
// Modes (applied to that seat only, through the engine's hold-value hook):
// The modes were written for the bots as they were before Dec 8, 2026. To run them on those bots, give both seats
// as '{"plan":"model","goal":"launch","openMil":false,"late":null}' and use params_11111_before_dec8.json.
//   std      the bot as given
//   r1all    round 1: deploy every Military in hand (hold value -1). Other rounds as trained.
//   r1none   round 1: deploy no Military (hold value +1). Other rounds as trained.
//   all      every round: deploy every Military in hand.
//   r12all   rounds 1 and 2: deploy every Military in hand.
//   r1counter round 1: deploy Armistice and Pact if held (a rival trying to catch the opening Military).
//   shift=x  add x to Military's hold value in every round (the README's test).
// aware = 1: each seat's guess of the rival's round-1 cards is replaced by what a rival playing the other seat's mode
// really deploys in round 1 (measured in a first pass over the same deals), so nobody is helped by surprise.
// Output: seat A's results, the paired change against std vs std on the same deals, and the split by the number of
// Military in seat A's opening hand.
const E = require('./engine.js'); const fs = require('fs');
const modeA = process.argv[2] || 'r1all', modeB = process.argv[3] || 'std', N = +process.argv[4] || 40000;
const bot = x => (x && x[0] === '{' ? JSON.parse(x) : x || 'balanced');   // a bot name, or a bot as JSON (see BOTS in engine.js)
const botA = bot(process.argv[5]), botB = bot(process.argv[6]), aware = +process.argv[7] || 0;
E.setParams(JSON.parse(fs.readFileSync(process.argv[8] || 'params_11111.json'))); const R = E.getRounds();
function hbFor(mode) {
  if (mode === 'std') return () => 0;
  if (mode === 'r1all') return (t, c) => (c === 'M' && t === 1 ? -1 : 0);
  if (mode === 'r12all') return (t, c) => (c === 'M' && t <= 2 ? -1 : 0);
  if (mode === 'r1none') return (t, c) => (c === 'M' && t === 1 ? 1 : 0);
  if (mode === 'r1counter') return (t, c) => ((c === 'Armistice' || c === 'Pact') && t === 1 ? -1 : 0);   // round 1: deploy Armistice and Pact if held
  if (mode === 'all') return (t, c) => (c === 'M' ? -1 : 0);
  if (mode.startsWith('shift=')) { const x = +mode.slice(6); return (t, c) => (c === 'M' && t < R ? x : 0); }
  throw new Error('unknown mode ' + mode);
}
let ST = null;   // per-game stats collector
E.HOOKS.deployed = (g, d) => {
  if (!ST) return; const t = g.t;
  for (const p of [0, 1]) { const j = d[p].filter(c => c === 'M').length; ST.mil[p][t] += j; if (t === 1) for (const c of d[p]) ST.r1cat[p][E.CAT[c]]++; }
  if (t === 1) { ST.kA = g.hands[0].filter(c => c === 'M').length; for (let m = 0; m < 5; m++) if (d[0][m] === 'M') { ST.met[E.CAT[d[1][m]]]++; if (d[1][m] === 'Armistice' || d[1][m] === 'Pact') ST.caught++; ST.r1mods.push(m); } }
};
const round0 = E.Game.prototype.playRound;
E.Game.prototype.playRound = function () { const t = this.t; round0.call(this); if (ST && t === 1) { for (const m of ST.r1mods) ST.r1lead += this.B.lead[m]; ST.leadSum = this.B.lead.reduce((a, b) => a + b, 0); } };
function run(mA, mB, rmDist) {
  const fa = hbFor(mA), fb = hbFor(mB);
  E.HOOKS.hb = (g, p, t, c) => (p === 0 ? fa(t, c) : fb(t, c));
  E.HOOKS.rm = rmDist ? (g, p, rl, L, b) => (rl === R ? rmDist[p] : null) : null;
  const out = [], agg = { mil: [Array(R + 1).fill(0), Array(R + 1).fill(0)], r1cat: [Array(7).fill(0), Array(7).fill(0)], met: Array(7).fill(0), caught: 0, r1lead: 0, r1n: 0, leadSum: 0, clashes: 0 };
  for (let s = 1; s <= N; s++) {
    ST = { mil: agg.mil, r1cat: agg.r1cat, met: agg.met, caught: 0, r1mods: [], r1lead: 0, kA: 0, leadSum: 0 };
    const r = new E.Game([botA, botB], 7000000 + s).play();
    agg.caught += ST.caught; agg.r1lead += ST.r1lead; agg.r1n += ST.r1mods.length; agg.leadSum += ST.leadSum; agg.clashes += r.clashes;
    out.push({ w: r.launch && r.winner === 0 ? 1 : 0, l: r.launch ? 1 : 0, bw: r.launch && r.winner === 1 ? 1 : 0, k: ST.kA });
  }
  ST = null; return { out, agg };
}
function r1dist(agg, p) { const tot = agg.r1cat[p].reduce((a, b) => a + b, 0); return E.REPS.map((c, i) => [c, agg.r1cat[p][i] / tot]); }
const base = run('std', 'std', null);
let rm = null;
if (aware) { const pre = run(modeA, modeB, null); rm = [r1dist(pre.agg, 1), r1dist(pre.agg, 0)]; }   // seat 0 guesses with seat 1's real round-1 cards, and the other way round
const test = run(modeA, modeB, rm);
const pc = x => (100 * x).toFixed(1);
function summary(name, x) {
  const n = x.out.length, w = x.out.reduce((a, o) => a + o.w, 0) / n, l = x.out.reduce((a, o) => a + o.l, 0) / n, bw = x.out.reduce((a, o) => a + o.bw, 0) / n, a = x.agg;
  console.log(name.padEnd(26), 'A wins', pc(w), '| B wins', pc(bw), '| launch', pc(l), '| A Military per round', a.mil[0].slice(1).map(v => (v / n).toFixed(2)).join(' '), '| total', (a.mil[0].reduce((p, q) => p + q, 0) / n).toFixed(2), '| B total', (a.mil[1].reduce((p, q) => p + q, 0) / n).toFixed(2), '| clashes', (a.clashes / n).toFixed(2));
  console.log(''.padEnd(26), 'A round-1 Military: lead moved', (a.r1lead / Math.max(1, a.r1n)).toFixed(2), 'per card | met', E.REPS.map((c, i) => c + ' ' + (100 * a.met[i] / Math.max(1, a.r1n)).toFixed(0) + '%').join(', '), '| Armistice or Pact', (100 * a.caught / Math.max(1, a.r1n)).toFixed(1) + '%', '| A lead over 5 modules after round 1', (a.leadSum / n).toFixed(2));
}
console.log(JSON.stringify(botA), '(' + modeA + ') vs', JSON.stringify(botB), '(' + modeB + '),', N, 'deals', aware ? ', each seat knows the other\'s round-1 habits' : '');
summary('std vs std', base); summary(modeA + ' vs ' + modeB, test);
function paired(filter, label) {
  let n = 0, s = 0, s2 = 0, sl = 0, sb = 0, w0 = 0;
  for (let i = 0; i < N; i++) { if (!filter(base.out[i].k)) continue; const d = test.out[i].w - base.out[i].w; n++; s += d; s2 += d * d; sl += test.out[i].l - base.out[i].l; sb += test.out[i].bw - base.out[i].bw; w0 += base.out[i].w; }
  const m = s / n, se = Math.sqrt((s2 / n - m * m) / n);
  console.log(label.padEnd(34), String(n).padStart(6), 'deals | A wins', pc(w0 / n), '->', pc(w0 / n + m), '| change', (m >= 0 ? '+' : '') + pc(m), '±', pc(se), '| launch', (sl >= 0 ? '+' : '') + pc(sl / n), '| B wins', (sb >= 0 ? '+' : '') + pc(sb / n));
}
console.log('change against std vs std on the same deals:');
paired(() => true, 'all deals');
for (const k of [0, 1, 2, 3]) paired(x => x === k, k + ' Military in A\'s opening hand');
paired(x => x >= 4, '4 or more');
if (rm) console.log('round-1 guesses used: A expects', rm[0].map(r => r[0] + ' ' + (100 * r[1]).toFixed(0) + '%').join(', '), '| B expects', rm[1].map(r => r[0] + ' ' + (100 * r[1]).toFixed(0) + '%').join(', '));
