'use strict';
// Politics of Survival: full-game engine + five bots (random, balanced, cheater, hostile, aggressive).
// Read README.md (same folder in the Project files) first: it explains the rules implemented, the bots,
// the value tables and how to run everything. No dependencies: plain Node.js (18 or newer).
// Rules: Turkish rulebook as of Dec 4, 2026 (6 rounds, hands of 8 kept between rounds, cards revealed
// module by module, no policy cap) and cards.yaml as of the night of Dec 5, 2026: the deck adopted after the card
// balance pass (Sabotage -2 / +2 progress, Annexation "+4 influence. -3 progress.", Relocation -1 / +2 influence,
// Centralization with +2 influence, Exploitation in place of Concession), Pact with the new Vs Military bonus,
// and the priority-4 card named Precedent (formerly Reinstatement).
// Setup decided Dec 4, 2026: starting progress 1, 1, 1, 1, 1 and 6 rounds. Both are the defaults here.
// Bots as changed on Dec 8, 2026: timing rules for every planning bot (RULES below), and Aggressive in place of Competitive.
// Quick use:
//   const E = require('./engine.js');
//   E.setParams(JSON.parse(require('fs').readFileSync('params_11111.json')));   // trained tables (see README, "The tables")
//   const result = new E.Game(['balanced', 'hostile'], 42 /* seed */).play();    // a third argument sets another start
// A person can play against the bots through play.js (same folder), which drives this engine one module at a time.

const PRIO = { Embargo: 1, Technocracy: 2, Espionage: 3, Precedent: 4, Annexation: 5, Pact: 6, Relocation: 7,
  Sabotage: 8, Summit: 9, Propaganda: 10, Inspection: 11, Purge: 12, Centralization: 13, Assistance: 14,
  Exploitation: 15, Fusionization: 16, Overtime: 17, Research: 18, Armistice: 19, Veto: 20 };
const POLICIES = Object.keys(PRIO);
const DECK = [].concat(Array(10).fill('E'), Array(10).fill('C'), Array(10).fill('M'), POLICIES);
// Concession was retired on Dec 5, 2026 and is not in the deck: Exploitation took its place and priority.
// setTune({ exploit: 0 }) puts it back in that slot, for comparisons with the deck before that date (see TUNE0).
PRIO.Concession = PRIO.Exploitation;
const ALLCARDS = ['E', 'C', 'M'].concat(POLICIES, ['Concession']);
const ADJ = [[1], [0, 2], [1, 3], [2, 4], [3]];
const FAR = [[3, 4], [3, 4], [0, 4], [0, 1], [0, 1]];
let ROUNDS = 6;   // rounds per game. Change with setRounds(n); loading tables trained for another length also sets it.

// The bots. plan: how the five cards are chosen ('random', 'model' = scores cards against a guess of the rival's
// cards, 'see' = looks at the rival's five cards first). goal: what a position is worth to the bot
// ('launch' = chance of launching AND winning; 'lead' = chance of winning as if the launch were certain;
// 'close' = 'launch' in rounds the bot starts level, ahead, or within 2 influence of level (see Game.close), 'lead'
// otherwise; 'ahead' = the rule of the retired Competitive bot: 'launch' only in rounds it starts ahead).
// milNow: deploy every Military in hand in every round but the last (the bot still chooses the modules).
// For tests a bot can also be given to Game as an object with these fields, plus openMil and late (see RULES).
const BOTS = {
  random: { plan: 'random', goal: 'launch' },
  balanced: { plan: 'model', goal: 'launch' },
  cheater: { plan: 'see', goal: 'launch' },
  hostile: { plan: 'model', goal: 'lead' },
  aggressive: { plan: 'model', goal: 'close', milNow: true },
};
// Timing rules of every bot that plans (all but Random). Decided on Dec 8, 2026, because the trained hold values got
// these cards wrong (see README, "Timing rules").
//   openMil: in round 1, deploy every Military in hand on modules at progress 1 (a clash there costs no progress).
//   late: cards kept for the last round. The number is the hold value used for the card in every earlier round, in
//         place of the trained one (1 = not deployed before the last round unless the hand leaves no choice).
const RULES = { openMil: true, late: { Relocation: 1, Sabotage: 1, Veto: 1, Embargo: 1 } };
function setRules(r) { Object.assign(RULES, r); }
// Test hooks, all off by default: hb(game, p, t, card) adds to a card's hold value for one seat; rm(game, p, rl, lead,
// bucket) replaces the rival model for one seat; deployed(game, d) is shown both deployments of every round.
const HOOKS = { hb: null, rm: null, deployed: null };
let CARES = [true, true];   // does each player count the launch in this round? Set by Game.playRound.
// Card settings that balance tests can change. The defaults are the printed cards (cards.yaml: the deck adopted on
// Dec 5, 2026 after the card balance pass).
//   olddeck: 1 plays the deck as it was before that adoption: Sabotage -1 / +1 progress, Annexation "+3 influence.
//                -2 progress. -1 influence in an adjacent module.", Relocation -1 / +1 influence, Centralization with
//                +1 influence, and Concession in Exploitation's place. Other settings given with it apply on top.
//   sabotageMinus, sabotagePlus: Sabotage is "-sabotageMinus progress. +sabotagePlus progress in an adjacent module."
//                ({ sabotage: 1 } is short for both at 1)
//   sabotageInf: influence Sabotage gives in an adjacent module (0 on the printed card)
//   centralization, centralizationProg: the influence and the progress Centralization gives in its own module (2 and
//                2 on the printed card; with centralizationProg 1 the rival model treats the card like a Colonists)
//   relocationHere, relocationProg, relocation: Relocation is "-relocationHere influence. -relocationProg progress.
//                +relocation influence in an adjacent module." (1, 0 and 2 on the printed card)
//   annexInf, annexProg, annexAdj: Annexation is "+annexInf influence. -annexProg progress. -annexAdj influence in an
//                adjacent module." (4, 3 and 0 on the printed card; annexAdj 0 drops the last part)
//   exploit: which card sits at priority 15. 5 (the default) is the printed Exploitation: "+1 influence. +2 progress.
//                -1 progress in an adjacent module." 0 puts the retired Concession there. 1 to 4 are texts that were
//                tried for this slot on Dec 5, 2026 and dropped (see Res.apply); the card key is Exploitation for all.
//   concession: the progress the retired Concession gives in an adjacent module (it only matters with exploit: 0)
// Tables trained with a setting carry it (params.tune), and setParams applies it, so tables and cards always match.
const OLD_DECK = { sabotageMinus: 1, sabotagePlus: 1, centralization: 1, relocation: 1, annexInf: 3, annexProg: 2, annexAdj: 1, exploit: 0 };
const TUNE0 = { sabotageMinus: 2, sabotagePlus: 2, sabotageInf: 0, concession: 2, centralization: 2, centralizationProg: 2, exploit: 5, relocation: 2, relocationHere: 1, relocationProg: 0, annexInf: 4, annexProg: 3, annexAdj: 0 };
let TUNE = Object.assign({}, TUNE0);
function setTune(t) {
  t = Object.assign({}, t || {}); if (t.sabotage !== undefined) { t.sabotageMinus = t.sabotagePlus = t.sabotage; delete t.sabotage; }
  if (t.olddeck) t = Object.assign({}, OLD_DECK, t); delete t.olddeck;
  TUNE = Object.assign({}, TUNE0, t); DECK[30 + POLICIES.indexOf('Exploitation')] = TUNE.exploit ? 'Exploitation' : 'Concession';
  CAT.Centralization = TUNE.centralizationProg >= 2 ? 3 : 1;   // for the rival model: with +1 progress it is like a Colonists
  CAT.Exploitation = TUNE.exploit === 5 ? 3 : TUNE.exploit === 2 ? 1 : 6;   // for the rival model: the printed card is like a Summit, the second trial text like a Colonists
}

// Seeded random numbers. getState / setState let play.js rewind a module when it has to stop and ask a person.
function mulberry32(a) {
  const f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.getState = () => a; f.setState = x => { a = x; }; return f;
}
function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function copyB(B) { return { prog: B.prog.slice(), lead: B.lead.slice(), race: B.race }; }
const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x;
function erf(x) { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
const Phi = x => 0.5 * (1 + erf(x / Math.SQRT2));

// ---------------------------------------------------------------- parameters (value tables, rival model, hold values)
const REPS = ['E', 'C', 'M', 'Summit', 'Overtime', 'Propaganda', 'Blank'];
const CAT = { E: 0, Research: 0, Technocracy: 0, Armistice: 0, C: 1, Inspection: 1, Purge: 1, Pact: 1, Assistance: 1, M: 2,
  Summit: 3, Centralization: 3, Overtime: 4, Fusionization: 4, Propaganda: 5, Annexation: 5,
  Embargo: 6, Veto: 6, Espionage: 6, Precedent: 6, Relocation: 6, Sabotage: 6, Concession: 6, Exploitation: 3 };
const PRIOR_CAT = [13 / 50, 14 / 50, 10 / 50, 2 / 50, 2 / 50, 2 / 50, 7 / 50];
const progBucket = g => g <= 3 ? 0 : g === 4 ? 1 : 2;

function defaultParams() {
  const P = { rounds: ROUNDS, TB: 0.5, VAR0: 0.3, gamma: 0.7, PR: [], PM: [], RM: [], HB: [] };
  const mu = 0.5, sg = 1.0, sl = 1.2;
  for (let r = 0; r <= ROUNDS; r++) {
    const pr = [0], pm = [];
    for (let g = 1; g <= 6; g++) pr.push(r === 0 ? (g >= 5 ? 1 : 0) : Phi((g + mu * r - 4.5) / (sg * Math.sqrt(r))));
    for (let L = -3; L <= 3; L++) pm.push(r === 0 ? (L > 0 ? 1 : 0) : Phi((L - 0.5) / (sl * Math.sqrt(r))));
    P.PR.push(pr); P.PM.push(pm);
    const rm = [];
    for (let L = 0; L < 7; L++) { const row = []; for (let b = 0; b < 3; b++) row.push(REPS.map((c, i) => [c, PRIOR_CAT[i]])); rm.push(row); }
    P.RM.push(rm);
  }
  for (let t = 0; t <= ROUNDS; t++) { const h = {}; for (const c of ALLCARDS) h[c] = 0; P.HB.push(h); }
  return P;
}
let P = defaultParams();
// Hold value of card c for player p in round t: what the bot gives up by deploying it now.
// keepVal is the card's worth in hand (a late card's fixed value, or the trained table); it also decides what Purge and
// Research throw away. holdVal adds the milNow rule, which is about deploying, not about worth.
function keepVal(game, p, t, c) { const o = game.opt[p]; return t < ROUNDS && o.late && o.late[c] !== undefined ? o.late[c] : P.HB[t][c]; }
function holdVal(game, p, t, c) { return (t < ROUNDS && c === 'M' && game.opt[p].milNow ? -1 : keepVal(game, p, t, c)) + (HOOKS.hb ? HOOKS.hb(game, p, t, c) : 0); }
function setParams(p) { P = p; ROUNDS = p.rounds || 6; setTune(p.tune); }
function setRounds(n) { ROUNDS = n; P = defaultParams(); }

// What the position is worth to player p. If p cares about the launch (CARES[p]): the estimated chance of launching
// AND winning (a draw counts half). If not: the estimated chance of winning, as if the launch were certain. Either way
// a module only counts for a player to the extent it is expected to end up ready.
// rl[i] = how many more times module i will be resolved (this round included, if still pending).
function V(B, p, rl) {
  const s = p === 0 ? 1 : -1; let mean = 0, vr = 0, rsum = 0;
  const q0 = P.PR[rl[0]][B.prog[0]], q1 = P.PR[rl[1]][B.prog[1]], q2 = P.PR[rl[2]][B.prog[2]], q3 = P.PR[rl[3]][B.prog[3]], q4 = P.PR[rl[4]][B.prog[4]];
  const q = [q0, q1, q2, q3, q4];
  for (let i = 0; i < 5; i++) {
    const r = rl[i], L = s * B.lead[i], pm = P.PM[r];
    const a = q[i] * pm[L + 3], b = q[i] * pm[3 - L], d = a - b;
    mean += d; vr += a + b - d * d; rsum += r;
  }
  const all = q0 * q1 * q2 * q3 * q4;
  const pl = all + (1 - q0) * q1 * q2 * q3 * q4 + q0 * (1 - q1) * q2 * q3 * q4 + q0 * q1 * (1 - q2) * q3 * q4 + q0 * q1 * q2 * (1 - q3) * q4 + q0 * q1 * q2 * q3 * (1 - q4);
  const tb = (0.25 + 0.65 / (1 + 0.3 * rsum)) * Math.tanh(s * B.race * 2 / (1 + 0.25 * rsum));   // progress race only breaks ties: matters most at the end
  const pw = Phi((mean + tb) / Math.sqrt(vr + P.VAR0));
  return CARES[p] ? pl * pw : pw;
}

// ---------------------------------------------------------------- resolving one module
class Res {
  constructor(B, m, c0, c1, v0, v1, ctx) {
    this.B = B; this.m = m; this.cards = [c0, c1]; this.valid = [v0, v1];
    this.eff = [v0 ? c0 : null, v1 ? c1 : null];   // the card each player effectively has here (top card)
    this.dinf = [0, 0]; this.tech = [false, false]; this.done = [false, false]; this.vnext = [false, false];
    this.ctx = ctx; this.k = 0;
    const pa = PRIO[c0], pb = PRIO[c1];
    this.order = (pa === undefined && pb === undefined) ? [0, 1] : pa === undefined ? [1, 0] : pb === undefined ? [0, 1] : (pa < pb ? [0, 1] : [1, 0]);
  }
  clone(ctx) {
    const r = Object.create(Res.prototype);
    r.B = copyB(this.B); r.m = this.m; r.cards = this.cards; r.valid = this.valid.slice(); r.eff = this.eff.slice();
    r.dinf = this.dinf.slice(); r.tech = this.tech.slice(); r.done = this.done.slice(); r.vnext = this.vnext.slice();
    r.ctx = ctx; r.k = this.k; r.order = this.order; return r;
  }
  run() {
    while (this.k < 2) { const p = this.order[this.k++]; if (this.valid[p]) this.apply(this.cards[p], p, 0); this.done[p] = true; }
    const m = this.m; this.B.lead[m] = clamp(this.B.lead[m] + this.dinf[0] - this.dinf[1], -3, 3);
  }
  inf(p, amt) { if (amt > 0 && this.tech[1 - p]) return; this.dinf[p] += amt; }
  infAdj(p, t, amt) { this.B.lead[t] = clamp(this.B.lead[t] + (p === 0 ? amt : -amt), -3, 3); }
  prog(p, t, amt) { const B = this.B; B.prog[t] = clamp(B.prog[t] + amt, 1, 6); B.race = clamp(B.race + (p === 0 ? amt : -amt), -6, 6); }
  apply(card, p, depth) {
    const m = this.m, o = 1 - p, opp = this.eff[o];
    switch (card) {
      case 'E': this.prog(p, m, 1); break;
      case 'C': this.inf(p, 1); break;
      case 'M': this.inf(p, 2); if (opp === 'M') this.prog(p, m, -1); break;
      case 'Blank': break;
      case 'Embargo': if (!this.done[o]) { this.valid[o] = false; this.eff[o] = null; } break;
      case 'Technocracy': this.prog(p, m, 1); this.tech[p] = true; break;
      case 'Espionage': { const c2 = this.ctx.espPick(this, p, depth); if (c2) { this.eff[p] = c2; this.apply(c2, p, depth + 1); } break; }
      case 'Precedent': { const c2 = this.ctx.precPick(this, p, depth); if (c2) { this.eff[p] = c2; this.apply(c2, p, depth + 1); } break; }
      case 'Annexation':
        this.inf(p, TUNE.annexInf); this.prog(p, m, -TUNE.annexProg);
        if (TUNE.annexAdj) this.infAdj(p, this.ctx.adjTarget(this, p, 'inf', -TUNE.annexAdj), -TUNE.annexAdj);
        break;
      case 'Pact': this.inf(p, 1); if (opp === 'M') { this.inf(p, 1); for (const t of ADJ[m]) this.infAdj(p, t, 1); } break;
      case 'Relocation':
        if (TUNE.relocationHere) this.inf(p, -TUNE.relocationHere);
        if (TUNE.relocationProg) this.prog(p, m, -TUNE.relocationProg);
        this.infAdj(p, this.ctx.adjTarget(this, p, 'inf', TUNE.relocation), TUNE.relocation); break;
      case 'Sabotage':
        this.prog(p, m, -TUNE.sabotageMinus);
        if (TUNE.sabotagePlus) this.prog(p, this.ctx.adjTarget(this, p, 'prog', TUNE.sabotagePlus), TUNE.sabotagePlus);
        if (TUNE.sabotageInf) this.infAdj(p, this.ctx.adjTarget(this, p, 'inf', TUNE.sabotageInf), TUNE.sabotageInf);
        break;
      case 'Summit': this.inf(p, 1); this.prog(p, m, 1); break;
      case 'Propaganda': this.inf(p, 2); break;
      case 'Inspection': this.inf(p, 1); this.ctx.inspect(this, p); break;
      case 'Purge': this.inf(p, 1); this.ctx.purge(this, p); break;
      case 'Centralization': this.inf(p, TUNE.centralization); this.prog(p, m, TUNE.centralizationProg); for (const t of FAR[m]) this.infAdj(p, t, -1); break;
      case 'Assistance': this.inf(p, 1); this.prog(p, this.ctx.adjTarget(this, p, 'prog', 1), 1); break;
      case 'Concession': this.inf(p, -1); this.prog(p, this.ctx.adjTarget(this, p, 'prog', TUNE.concession), TUNE.concession); break;
      case 'Exploitation':
        if (TUNE.exploit === 5) { this.inf(p, 1); this.prog(p, m, 2); this.prog(p, this.ctx.adjTarget(this, p, 'prog', -1), -1); }   // the printed card: "+1 influence. +2 progress. -1 progress in an adjacent module."
        else if (TUNE.exploit === 4) { this.prog(p, m, -1); this.prog(p, this.ctx.adjTarget(this, p, 'prog', 2), 2); }   // fourth trial text: "-1 progress. +2 progress in an adjacent module."
        else if (TUNE.exploit === 3) { this.prog(p, m, -1); this.infAdj(p, this.ctx.adjTarget(this, p, 'inf', 2), 2); }   // third trial text: "-1 progress. +2 influence in an adjacent module."
        else if (TUNE.exploit === 2) { this.inf(p, 1); const t = this.ctx.adjTarget(this, p, 'infprog', 1); this.infAdj(p, t, 1); this.prog(p, t, -1); }
        else { this.prog(p, m, -2); this.infAdj(p, this.ctx.adjTarget(this, p, 'inf', 1), 1); }
        break;
      case 'Fusionization': this.prog(p, m, 1); for (const t of ADJ[m]) this.prog(p, t, 1); break;
      case 'Overtime': this.prog(p, m, 2); break;
      case 'Research': this.prog(p, m, 1); this.ctx.research(this, p); break;
      case 'Armistice': this.prog(p, m, 1); if (opp === 'M') this.inf(p, 4); break;
      case 'Veto': if (m < 4) this.vnext[o] = true; break;
      default: throw new Error('unknown card ' + card);
    }
  }
}

function bestAdj(res, q, kind, amt, rl) {
  const ts = ADJ[res.m]; if (ts.length === 1) return ts[0];
  let best = -1, bt = ts[0];
  for (const t of ts) {
    const B = copyB(res.B);
    if (kind === 'inf') B.lead[t] = clamp(B.lead[t] + (q === 0 ? amt : -amt), -3, 3);
    else if (kind === 'infprog') {   // +amt influence and -1 progress in the same module (the second trial text of Exploitation)
      B.lead[t] = clamp(B.lead[t] + (q === 0 ? amt : -amt), -3, 3); B.prog[t] = clamp(B.prog[t] - 1, 1, 6); B.race = clamp(B.race + (q === 0 ? -1 : 1), -6, 6);
    } else { B.prog[t] = clamp(B.prog[t] + amt, 1, 6); B.race = clamp(B.race + (q === 0 ? amt : -amt), -6, 6); }
    const v = V(B, q, rl); if (v > best) { best = v; bt = t; }
  }
  return bt;
}
// value to player q of forcing card c as q's extra card in a copy of the current resolution
function tryExtra(res, q, c, depth, ctx, rl) {
  const r2 = res.clone(ctx); r2.eff[q] = c; r2.apply(c, q, depth + 1); r2.done[q] = true; r2.run(); return V(r2.B, q, rl);
}

// Planning context: used when a bot imagines a module being resolved. Never touches hands or piles.
class PlanCtx {
  constructor(game, p, rl, cand) { this.game = game; this.p = p; this.rl = rl; this.cand = cand; }
  adjTarget(res, q, kind, amt) { return bestAdj(res, q, kind, amt, this.rl); }
  espPick(res, q, depth) {
    if (q !== this.p) return 'Propaganda';           // a rival's extra card is unknown: assume about +2 influence
    if (depth >= 2) return null;
    let best = -1, bc = null;
    for (const c of this.cand) { if (c === 'Espionage') continue; const v = tryExtra(res, q, c, depth, this, this.rl); if (v > best) { best = v; bc = c; } }
    return bc;
  }
  precPick(res, q, depth) {
    const d = this.game.discard; if (!d.length) return null;
    if (q !== this.p) return 'Propaganda';
    if (depth >= 2) return null;
    let best = -1, bc = null; const seen = new Set();
    for (const c of d) { if (seen.has(c) || c === 'Precedent' || c === 'Espionage') continue; seen.add(c); const v = tryExtra(res, q, c, depth, this, this.rl); if (v > best) { best = v; bc = c; } }
    return bc;
  }
  inspect() { } purge() { } research() { }
}

// ---------------------------------------------------------------- the game
class Game {
  constructor(levels, seed, start, log) {
    for (const l of levels) if (typeof l === 'string' && !BOTS[l]) throw new Error('unknown bot ' + l + ' (use ' + Object.keys(BOTS).join(', ') + ')');
    const spec = levels.map(l => (typeof l === 'string' ? BOTS[l] : l));
    this.levels = levels; this.plan = spec.map(b => b.plan); this.goal = spec.map(b => b.goal);
    this.opt = spec.map(b => (b.plan === 'random' ? { openMil: false, late: null, milNow: false } : Object.assign({ openMil: RULES.openMil, late: RULES.late, milNow: false }, b)));
    this.rand = mulberry32(seed); this.log = log || null;
    this.B = { prog: (start || [1, 1, 1, 1, 1]).slice(), lead: [0, 0, 0, 0, 0], race: 0 };
    this.deck = shuffle(DECK.slice(), this.rand); this.discard = []; this.hands = [[], []];
    for (let i = 0; i < 8; i++) { this.hands[0].push(this.deck.pop()); this.hands[1].push(this.deck.pop()); }
    this.t = 1; this.extra = []; this.curM = 0; this.snap = []; this.stats = { clashes: 0, pol: [0, 0] };
  }
  // "Would I win if we launched now?": leads more modules than the rival; if equal, leads the progress race.
  ahead(p) { const s = p === 0 ? 1 : -1; let d = 0; for (let i = 0; i < 5; i++) d += Math.sign(this.B.lead[i]); d *= s; return d > 0 || (d === 0 && s * this.B.race > 0); }
  // Aggressive's test: is p level or ahead in modules led, or could at most 2 more influence, put in the right modules,
  // make it level? Counts all five modules, ready or not. The progress race is not looked at.
  close(p) {
    const s = p === 0 ? 1 : -1, L = this.B.lead.map(x => s * x), cnt = a => a.reduce((d, x) => d + Math.sign(x), 0);
    if (cnt(L) >= 0) return true;
    for (let i = 0; i < 5; i++) for (let j = i; j < 5; j++) { const a = L.slice(); a[i] = Math.min(3, a[i] + 1); a[j] = Math.min(3, a[j] + 1); if (cnt(a) >= 0) return true; }
    return false;
  }
  // does p count the launch this round?
  caresNow(p) { const g = this.goal[p]; return g === 'launch' || (g === 'ahead' && this.ahead(p)) || (g === 'close' && this.close(p)); }
  rlNow(m) { const R = ROUNDS - this.t, a = []; for (let i = 0; i < 5; i++) a.push(i <= m ? R : R + 1); return a; }
  draw(p) { if (!this.deck.length) { if (!this.discard.length) return false; this.deck = shuffle(this.discard, this.rand); this.discard = []; } this.hands[p].push(this.deck.pop()); return true; }
  // ---- choices made while a module resolves (real ones: they move cards)
  adjTarget(res, q, kind, amt) { const ts = ADJ[res.m]; if (this.plan[q] === 'random') return ts[Math.floor(this.rand() * ts.length)]; return bestAdj(res, q, kind, amt, this.rlNow(res.m)); }
  takeFrom(arr, c) { const i = arr.indexOf(c); arr.splice(i, 1); return c; }
  espPick(res, q, depth) {
    const hand = this.hands[q]; if (!hand.length) return null; let c;
    if (this.plan[q] === 'random') c = hand[Math.floor(this.rand() * hand.length)];
    else {
      const rl = this.rlNow(res.m), types = [...new Set(hand)], ctx = new PlanCtx(this, q, rl, types); let best = -1e9;
      for (const x of types) { const v = tryExtra(res, q, x, depth, ctx, rl) - holdVal(this, q, this.t, x); if (v > best) { best = v; c = x; } }
    }
    this.takeFrom(hand, c); this.extra.push(c); return c;
  }
  precPick(res, q, depth) {
    const d = this.discard; if (!d.length) return null; let c;
    if (this.plan[q] === 'random') c = d[Math.floor(this.rand() * d.length)];
    else {
      const rl = this.rlNow(res.m), ctx = new PlanCtx(this, q, rl, [...new Set(this.hands[q])]); let best = -1e9; const seen = new Set();
      for (const x of d) { if (seen.has(x)) continue; seen.add(x); const v = tryExtra(res, q, x, depth, ctx, rl); if (v > best) { best = v; c = x; } }
    }
    this.takeFrom(d, c); this.extra.push(c); return c;
  }
  inspect(res, q) {
    const h = this.hands[1 - q]; if (!h.length) return; let c;
    if (this.plan[q] === 'random') c = h[Math.floor(this.rand() * h.length)];
    else { const hb = P.HB[this.t]; c = h[0]; for (const x of h) if (hb[x] > hb[c]) c = x; }
    this.takeFrom(h, c); this.discard.push(c);
  }
  dump(q, maxN) {   // discard weak cards from hand (Purge: any number, Research: up to 3)
    const h = this.hands[q]; if (this.t >= ROUNDS) return;
    if (this.plan[q] === 'random') { let n = 0; for (let i = h.length - 1; i >= 0 && n < maxN; i--) if (this.rand() < 0.5) { this.discard.push(h.splice(i, 1)[0]); n++; } return; }
    const kv = c => keepVal(this, q, this.t, c); const weak = h.filter(c => kv(c) < 0).sort((a, b) => kv(a) - kv(b)).slice(0, maxN);
    for (const c of weak) { this.takeFrom(h, c); this.discard.push(c); }
  }
  purge(res, q) { this.dump(q, 99); }
  research(res, q) { for (let i = 0; i < 3; i++) this.draw(q); this.dump(q, 3); }

  playRound() {
    const pl = this.plan, t = this.t, B = this.B, log = this.log;
    CARES = [0, 1].map(p => this.caresNow(p));
    if (log) this.snap.push({ rl: ROUNDS - t + 1, prog: B.prog.slice(), lead: B.lead.slice() });
    let d = [null, null];
    if (pl[0] === 'see' && pl[1] === 'see') { const s0 = deploy(this, 0, 'model', null), s1 = deploy(this, 1, 'model', null); d = [deploy(this, 0, 'see', s1), deploy(this, 1, 'see', s0)]; }
    else { for (const p of [0, 1]) if (pl[p] !== 'see') d[p] = deploy(this, p, pl[p], null); for (const p of [0, 1]) if (pl[p] === 'see') d[p] = deploy(this, p, 'see', d[1 - p]); }
    if (HOOKS.deployed) HOOKS.deployed(this, d);
    for (const p of [0, 1]) for (const c of d[p]) { this.takeFrom(this.hands[p], c); if (PRIO[c]) this.stats.pol[p]++; }
    if (log) for (let m = 0; m < 5; m++) for (const q of [0, 1]) { const L = (q === 0 ? -1 : 1) * B.lead[m]; log.rm[ROUNDS - t + 1][L + 3][progBucket(B.prog[m])][CAT[d[q][m]]]++; }
    this.extra = []; let vet = [false, false];
    for (let m = 0; m < 5; m++) {
      const res = new Res(B, m, d[0][m], d[1][m], !vet[0], !vet[1], this); this.curM = m; res.run(); vet = res.vnext;
      if (res.eff[0] === 'M' && res.eff[1] === 'M') this.stats.clashes++;
    }
    for (const c of d[0]) this.discard.push(c); for (const c of d[1]) this.discard.push(c); for (const c of this.extra) this.discard.push(c);
    if (t < ROUNDS) { const f = this.rand() < 0.5 ? 0 : 1; let ok = true; while (ok && (this.hands[0].length < 8 || this.hands[1].length < 8)) { for (const q of [f, 1 - f]) if (this.hands[q].length < 8) ok = this.draw(q) && ok; } }
    this.t++;
  }
  play() {
    while (this.t <= ROUNDS) this.playRound();
    const B = this.B; let ready = 0, diff = 0; for (let i = 0; i < 5; i++) if (B.prog[i] >= 5) { ready++; diff += Math.sign(B.lead[i]); }
    const launch = ready >= 4; let winner = -1, byRace = false;
    if (launch) { if (diff > 0) winner = 0; else if (diff < 0) winner = 1; else if (B.race !== 0) { winner = B.race > 0 ? 0 : 1; byRace = true; } }
    if (this.log) for (const s of this.snap) for (let i = 0; i < 5; i++) {
      const pr = this.log.pr[s.rl][s.prog[i]]; pr[0]++; if (B.prog[i] >= 5) pr[1]++;
      const a = this.log.pm[s.rl][s.lead[i] + 3]; a[0]++; if (B.lead[i] > 0) a[1]++;
      const b = this.log.pm[s.rl][-s.lead[i] + 3]; b[0]++; if (B.lead[i] < 0) b[1]++;
    }
    return { launch, winner, byRace, race: Math.sign(B.race), ready, clashes: this.stats.clashes, pol: this.stats.pol, prog: B.prog.slice(), lead: B.lead.slice() };
  }
}

// ---------------------------------------------------------------- deployment
function evalPair(game, p, m, mine, theirs, myValid, oppValid, rl, cand) {
  const B = copyB(game.B), ctx = new PlanCtx(game, p, rl, cand);
  const res = p === 0 ? new Res(B, m, mine, theirs, myValid, oppValid, ctx) : new Res(B, m, theirs, mine, oppValid, myValid, ctx);
  res.run(); return V(B, p, rl);
}
// best one-card-per-module assignment. score(i, m) for hand index i; mods = modules to fill; used = bitmask of taken cards
function assign(n, score, mods, used) {
  const memo = new Map();
  function go(k, mask) {
    if (k === mods.length) return [0, null];
    const key = k * 512 + mask; const hit = memo.get(key); if (hit) return hit;
    let best = -1e18, bi = -1;
    for (let i = 0; i < n; i++) { if (mask & (1 << i)) continue; const v = score(i, mods[k]) + go(k + 1, mask | (1 << i))[0]; if (v > best) { best = v; bi = i; } }
    const out = [best, bi]; memo.set(key, out); return out;
  }
  const total = go(0, used)[0]; const pick = []; let mask = used;
  for (let k = 0; k < mods.length; k++) { const i = go(k, mask)[1]; pick.push(i); mask |= 1 << i; }
  return { total, pick };
}
function deploy(game, p, plan, opp) {
  const hand = game.hands[p], rand = game.rand;
  if (plan === 'random') return shuffle(hand.slice(), rand).slice(0, 5);
  const t = game.t, R = ROUNDS - t, B = game.B, s = p === 0 ? 1 : -1, n = hand.length;
  const types = [...new Set(hand)], ti = hand.map(c => types.indexOf(c));
  const dist = [], rls = [], myValid = [];
  for (let m = 0; m < 5; m++) {
    const rl = [R + 1, R + 1, R + 1, R + 1, R + 1]; rl[m] = R; rls.push(rl);
    if (opp) { dist.push([[opp[m], 1]]); myValid.push(!(m > 0 && opp[m - 1] === 'Veto')); }
    else { const d0 = HOOKS.rm && HOOKS.rm(game, p, R + 1, s * B.lead[m], progBucket(B.prog[m])); dist.push(d0 || P.RM[R + 1][s * B.lead[m] + 3][progBucket(B.prog[m])]); myValid.push(true); }
  }
  const ev = (m, c, oppValid, cand) => { let x = 0; for (const rw of dist[m]) if (rw[1] > 0) x += rw[1] * evalPair(game, p, m, c, rw[0], myValid[m], oppValid, rls[m], cand || types); return x; };
  const ref = [], raw = types.map(() => []), hasVeto = types.includes('Veto'), rawInv = types.map(() => []);
  for (let m = 0; m < 5; m++) {
    ref.push(ev(m, 'Blank', true));
    for (let k = 0; k < types.length; k++) {
      if (types[k] === 'Espionage') { raw[k].push(0); continue; }   // Espionage is scored in place(), against the leftover cards
      raw[k].push(ev(m, types[k], true) - ref[m]); if (hasVeto && m > 0) rawInv[k][m] = ev(m, types[k], false) - ref[m];
    }
  }
  const hb = types.map(c => holdVal(game, p, t, c)), noise = hand.map(() => [0, 0, 0, 0, 0].map(() => rand() * 1e-7));
  const open = t === 1 && game.opt[p].openMil;   // round 1: every Military goes down on a module at progress 1
  const adj = (i, m) => noise[i][m] - hb[ti[i]] + (open && hand[i] === 'M' && B.prog[m] === 1 ? 1 : 0);
  const sc = (i, m) => raw[ti[i]][m] + adj(i, m);
  // Fills the modules in mods with the best cards not yet used. Espionage's extra card can only come from the cards
  // left in hand after the five are placed, so Espionage is planned last: for each module it could go in, the other
  // modules are filled first and Espionage is scored with the leftovers as its only candidates. (Until Dec 5, 2026 it
  // was scored as if it could carry any card in the hand, including cards deployed elsewhere, and so was overrated.)
  // inv = the module where the rival's card will not count (Veto), or -1.
  const ei = hand.indexOf('Espionage'); let espBest = -1e9;
  const place = (scf, mods, used, inv) => {
    if (ei < 0) { const a = assign(n, scf, mods, used); return { total: a.total, mods, pick: a.pick }; }
    const a0 = assign(n, scf, mods, used | 1 << ei); let out = { total: a0.total, mods, pick: a0.pick };
    for (const me of mods) {
      const rest = mods.filter(m => m !== me), a = assign(n, scf, rest, used | 1 << ei);
      let mask = used | 1 << ei; for (const i of a.pick) mask |= 1 << i;
      const left = [...new Set(hand.filter((c, i) => !(mask & (1 << i))))];
      const v = ev(me, 'Espionage', me !== inv, left) - ref[me];
      if (inv < 0 && used === 0 && v > espBest) espBest = v;
      const tot = a.total + v + adj(ei, me);
      if (tot > out.total) out = { total: tot, mods: [me].concat(rest), pick: [ei].concat(a.pick) };
    }
    return out;
  };
  let best = place(sc, [0, 1, 2, 3, 4], 0, -1);
  if (game.log && plan === 'model') for (let k = 0; k < types.length; k++) {
    let bv = -1e9;
    if (types[k] === 'Espionage') bv = espBest;
    else for (let m = 0; m < 5; m++) { let v = raw[k][m]; if (types[k] === 'Veto' && m < 4) v += ev(m + 1, 'Blank', false) - ref[m + 1]; if (v > bv) bv = v; }
    const a = game.log.k[t][types[k]]; a[0]++; a[1] += bv;
  }
  if (hasVeto) {
    const vi = hand.indexOf('Veto');
    for (let mv = 0; mv < 4; mv++) {   // Veto in module mv: the rival's card in mv+1 will not count
      const mods = [0, 1, 2, 3, 4].filter(m => m !== mv);
      const sc2 = (i, m) => (m === mv + 1 ? rawInv[ti[i]][m] : raw[ti[i]][m]) + adj(i, m);
      const a = place(sc2, mods, 1 << vi, mv + 1); const tot = a.total + sc(vi, mv);
      if (tot > best.total) best = { total: tot, mods: [mv].concat(a.mods), pick: [vi].concat(a.pick) };
    }
  }
  const out = Array(5); for (let k = 0; k < 5; k++) out[best.mods[k]] = hand[best.pick[k]];
  return out;
}

// ---------------------------------------------------------------- calibration helpers
function newLog() {
  const log = { pr: [], pm: [], rm: [], k: [] };
  for (let r = 0; r <= ROUNDS; r++) {
    log.pr.push(Array.from({ length: 7 }, () => [0, 0])); log.pm.push(Array.from({ length: 7 }, () => [0, 0]));
    log.rm.push(Array.from({ length: 7 }, () => Array.from({ length: 3 }, () => Array(7).fill(0))));
    const k = {}; for (const c of ALLCARDS) k[c] = [0, 0]; log.k.push(k);
  }
  return log;
}
function paramsFromLog(log, old) {
  const N = defaultParams(); N.TB = old.TB; N.VAR0 = old.VAR0; N.gamma = old.gamma; const D = defaultParams();
  for (let r = 1; r <= ROUNDS; r++) {
    for (let g = 1; g <= 6; g++) { const [n, k] = log.pr[r][g]; N.PR[r][g] = (k + 4 * D.PR[r][g]) / (n + 4); }
    for (let g = 2; g <= 6; g++) if (N.PR[r][g] < N.PR[r][g - 1]) N.PR[r][g] = N.PR[r][g - 1];
    for (let i = 0; i < 7; i++) { const [n, k] = log.pm[r][i]; N.PM[r][i] = (k + 4 * D.PM[r][i]) / (n + 4); }
    for (let i = 1; i < 7; i++) if (N.PM[r][i] < N.PM[r][i - 1]) N.PM[r][i] = N.PM[r][i - 1];
    let tot = Array(7).fill(0); for (let L = 0; L < 7; L++) for (let b = 0; b < 3; b++) for (let c = 0; c < 7; c++) tot[c] += log.rm[r][L][b][c];
    const ts = tot.reduce((a, b) => a + b, 0) || 1; const glob = tot.map(x => x / ts);
    for (let L = 0; L < 7; L++) for (let b = 0; b < 3; b++) { const cnt = log.rm[r][L][b], n = cnt.reduce((a, b) => a + b, 0); N.RM[r][L][b] = REPS.map((c, i) => [c, (cnt[i] + 20 * glob[i]) / (n + 20)]); }
  }
  // hold values: K[t][c] = average value over a blank of card c at its best module in round t
  const K = []; for (let t = 0; t <= ROUNDS; t++) { const k = {}; for (const c of ALLCARDS) { const a = log.k[t][c]; k[c] = a[0] ? a[1] / a[0] : 0; } K.push(k); }
  for (let t = 1; t < ROUNDS; t++) {
    const fut = {}; let avg = 0;
    for (const c of ALLCARDS) { let x = -1e9; for (let u = t + 1; u <= ROUNDS; u++) if (K[u][c] > x) x = K[u][c]; fut[c] = x; }
    for (const c of DECK) avg += fut[c] / DECK.length;
    for (const c of ALLCARDS) N.HB[t][c] = N.gamma * (fut[c] - avg);
  }
  N.K = K; return N;
}
function mergeLog(a, b) {
  for (let r = 0; r <= ROUNDS; r++) {
    for (let g = 0; g < 7; g++) { a.pr[r][g][0] += b.pr[r][g][0]; a.pr[r][g][1] += b.pr[r][g][1]; a.pm[r][g][0] += b.pm[r][g][0]; a.pm[r][g][1] += b.pm[r][g][1]; for (let x = 0; x < 3; x++) for (let c = 0; c < 7; c++) a.rm[r][g][x][c] += b.rm[r][g][x][c]; }
    for (const c of ALLCARDS) { a.k[r][c][0] += b.k[r][c][0]; a.k[r][c][1] += b.k[r][c][1]; }
  }
  return a;
}
module.exports = { BOTS, Game, Res, PlanCtx, V, deploy, defaultParams, setParams, setRounds, setTune, getTune: () => TUNE, getRounds: () => ROUNDS, newLog, paramsFromLog, mergeLog, DECK, ALLCARDS, POLICIES, PRIO, ADJ, FAR, copyB, mulberry32, getParams: () => P,
  setCares: c => { CARES = c; }, getCares: () => CARES, HOOKS, CAT, REPS, RULES, setRules, keepVal, holdVal };
