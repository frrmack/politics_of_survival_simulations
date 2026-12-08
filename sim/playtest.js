'use strict';
// Checks for play.js.
//   node playtest.js [games per pairing = 300] [tables file = params_11111.json]
// 1. Seed for seed: seat 0 is scripted by a bot, and every one of its decisions goes through the same
//    stop-and-replay path a person uses. The game must end exactly as the engine's own Game.play() does:
//    same result, same hands, same piles.
// 2. A "person" who plays random legal cards and gives random legal answers: no errors, 50 cards at all times.
const E = require('./engine.js'); const fs = require('fs'); const assert = require('assert');
const N = +process.argv[2] || 300; const pf = process.argv[3] || 'params_11111.json';
E.setParams(JSON.parse(fs.readFileSync(pf)));
const Play = require('./play.js')(E);

const asked = {};
function runScripted(s0, s1, seed) {
  const s = new Play.Session({ bot: s1, seed, script: s0 });
  while (s.phase !== 'over') {
    s.submit();
    while (s.phase === 'resolve') { let r = s.step(); while (r.type === 'need') { asked[r.req.type] = (asked[r.req.type] || 0) + 1; r = s.answer(r.req.auto); } }
    s.endRound();
  }
  return s;
}
let games = 0;
for (const s0 of ['balanced', 'aggressive', 'hostile', 'cheater']) for (const s1 of ['random', 'balanced', 'cheater', 'hostile', 'aggressive']) {
  for (let seed = 1; seed <= N; seed++) {
    const s = runScripted(s0, s1, 900000 + seed);
    const g = new E.Game([s0, s1], 900000 + seed); const r = g.play();
    assert.deepStrictEqual(s.result, r, `result differs: ${s0} vs ${s1}, seed ${900000 + seed}`);
    assert.deepStrictEqual([s.hands, s.deck, s.discard], [g.hands, g.deck, g.discard], `cards differ: ${s0} vs ${s1}, seed ${900000 + seed}`);
    games++;
  }
}
console.log(`seed for seed: ${games} games identical to the engine. Questions answered through stop-and-replay:`, JSON.stringify(asked));

// a person who plays at random
function rnd(n) { return Math.floor(Math.random() * n); }
function pickSome(arr, max) { const a = arr.slice(), out = []; const k = rnd(max + 1); for (let i = 0; i < k && a.length; i++) out.push(a.splice(rnd(a.length), 1)[0]); return out; }
function count(s) {
  const all = [].concat(s.deck, s.discard, s.hands[0], s.hands[1], s.extra || []); if (s.d) for (const p of [0, 1]) for (const c of s.d[p]) all.push(c);
  const cnt = {}; for (const c of all) cnt[c] = (cnt[c] || 0) + 1; return { n: all.length, cnt };
}
const types = {}; let rg = 0, launches = 0;
for (const bot of ['random', 'balanced', 'cheater', 'hostile', 'aggressive']) for (let seed = 1; seed <= N; seed++) {
  const s = new Play.Session({ bot, seed: 500000 + seed });
  while (s.phase !== 'over') {
    assert.equal(s.hands[0].length, 8); assert.equal(s.hands[1].length, 8);
    const h = s.hands[0].slice(), mine = []; for (let i = 0; i < 5; i++) mine.push(h.splice(rnd(h.length), 1)[0]);
    s.submit(mine);
    while (s.phase === 'resolve') {
      let r = s.step();
      while (r.type === 'need') {
        const q = r.req; types[q.type] = (types[q.type] || 0) + 1;
        const a = (q.type === 'purge' || q.type === 'research') ? pickSome(q.hand, q.max) : q.options[rnd(q.options.length)];
        r = s.answer(a);
      }
      const c = count(s); assert.equal(c.n, 50, 'cards ' + c.n); assert.equal(c.cnt.E, 10); assert.equal(c.cnt.C, 10); assert.equal(c.cnt.M, 10);
      for (const k of Object.keys(c.cnt)) if (k.length > 1) assert.equal(c.cnt[k], 1, k);
      for (let i = 0; i < 5; i++) { assert.ok(s.B.prog[i] >= 1 && s.B.prog[i] <= 6); assert.ok(Math.abs(s.B.lead[i]) <= 3); }
    }
    s.endRound();
  }
  rg++; launches += s.result.launch;
}
console.log(`random person: ${rg} games without an error, launch ${(100 * launches / rg).toFixed(0)}%. Questions asked:`, JSON.stringify(types));
