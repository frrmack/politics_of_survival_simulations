'use strict';
// Politics of Survival: a person's seat for the engine. Read README.md, "Playing against the bots".
// The engine plays a whole round at once. A Session plays it in steps, so that a person can choose
// the five cards of seat 0 and make the choices that come up while a module resolves.
//   const E = require('./engine.js'); E.setParams(tables);
//   const Play = require('./play.js')(E);
//   const s = new Play.Session({ bot: 'aggressive', seed: 42 });
//   s.submit(['E', 'C', 'M', 'Summit', 'C']);       // five cards from s.hands[0], for M1 to M5
//   let r = s.step();                                // resolves the next module
//   while (r.type === 'need') r = s.answer(x);       // r.req says what is asked and lists the legal answers
//   ...after the fifth module: s.endRound(); after the last round s.result holds the outcome.
// How the stop works: when the person has to choose, the module is rewound to its start (cards, piles,
// board and random numbers), and replayed once the answer is in. The rules stay in engine.js alone.
// In a browser the file defines POSPlay (the same function).
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make;
  else root.POSPlay = make;
})(typeof self !== 'undefined' ? self : this, function (E) {
  const ADJ = E.ADJ, PRIO = E.PRIO;
  class NeedInput { constructor(req) { this.req = req; } }

  // A module resolution that writes down what each card did (for the log on screen). Same rules as E.Res.
  class LogRes extends E.Res {
    constructor(B, m, c0, c1, v0, v1, ctx) { super(B, m, c0, c1, v0, v1, ctx); this.ev = []; this.cur = null; }
    apply(card, p, depth) {
      const o = 1 - p, wasValid = this.valid[o], wasDone = this.done[o];
      this.ev.push({ k: 'card', p, card, depth }); this.cur = card;
      super.apply(card, p, depth);
      if (card === 'Embargo') this.ev.push({ k: 'embargo', p, hit: wasValid && !wasDone, late: wasValid && wasDone, target: this.cards[o] });
      else if (card === 'Veto') this.ev.push({ k: 'veto', p, last: this.m === 4 });
      else if (card === 'Technocracy') this.ev.push({ k: 'tech', p });
    }
    inf(p, amt) { this.ev.push({ k: amt > 0 && this.tech[1 - p] ? 'blocked' : 'inf', p, amt }); super.inf(p, amt); }
    infAdj(p, t, amt) { const a = this.B.lead[t]; super.infAdj(p, t, amt); this.ev.push({ k: 'infAdj', p, t, amt, from: a, to: this.B.lead[t] }); }
    prog(p, t, amt) { const a = this.B.prog[t]; super.prog(p, t, amt); this.ev.push({ k: 'prog', p, t, amt, from: a, to: this.B.prog[t] }); }
  }

  // opts: bot (the rival, seat 1), seed, start (five starting progress values), and for checks only:
  // script = a bot name that makes every decision of seat 0 through the same stop-and-replay path a person uses.
  class Session extends E.Game {
    constructor(opts) {
      super([opts.script || 'balanced', opts.bot], opts.seed, opts.start);
      this.script = !!opts.script;
      if (this.script && this.plan[0] === 'random') throw new Error('a random bot cannot script seat 0');
      if (!this.script) { this.levels = ['human', opts.bot]; this.plan[0] = 'human'; this.goal[0] = 'launch'; }
      this.seed = opts.seed; this.rounds = E.getRounds();
      this.phase = 'deploy';   // deploy -> resolve (<-> choice) -> cleanup -> deploy ... -> over
      this.d = null; this.m = 0; this.vet = [false, false]; this.answers = []; this.ai = 0; this.pending = null;
      this.result = null; this.shuffled = false; this.beginRound();
    }
    beginRound() { this.cares = [0, 1].map(p => this.caresNow(p)); E.setCares(this.cares); }
    draw(p) { if (!this.deck.length && this.discard.length) this.shuffled = true; return super.draw(p); }

    // ---- the five cards
    scriptDeploy() {   // what the scripted seat 0 and the rival deploy, in the engine's own order
      const pl = this.plan; let d = [null, null];
      if (pl[0] === 'see' && pl[1] === 'see') { const s0 = E.deploy(this, 0, 'model', null), s1 = E.deploy(this, 1, 'model', null); d = [E.deploy(this, 0, 'see', s1), E.deploy(this, 1, 'see', s0)]; }
      else { for (const p of [0, 1]) if (pl[p] !== 'see') d[p] = E.deploy(this, p, pl[p], null); for (const p of [0, 1]) if (pl[p] === 'see') d[p] = E.deploy(this, p, 'see', d[1 - p]); }
      return d;
    }
    submit(mine) {
      if (this.phase !== 'deploy') throw new Error('not the time to deploy');
      E.setCares(this.cares); let d;
      if (this.script) d = this.scriptDeploy();
      else {
        if (!Array.isArray(mine) || mine.length !== 5) throw new Error('deploy exactly five cards');
        const left = this.hands[0].slice(); for (const c of mine) { const i = left.indexOf(c); if (i < 0) throw new Error('card not in hand: ' + c); left.splice(i, 1); }
        d = [mine.slice(), null]; d[1] = this.plan[1] === 'see' ? E.deploy(this, 1, 'see', d[0]) : E.deploy(this, 1, this.plan[1], null);
      }
      for (const p of [0, 1]) for (const c of d[p]) { this.takeFrom(this.hands[p], c); if (PRIO[c]) this.stats.pol[p]++; }
      this.d = d; this.extra = []; this.vet = [false, false]; this.m = 0; this.answers = []; this.phase = 'resolve';
      return d[0].slice();
    }

    // ---- one module at a time
    save() { return { B: E.copyB(this.B), hands: [this.hands[0].slice(), this.hands[1].slice()], deck: this.deck.slice(), discard: this.discard.slice(), extra: this.extra.slice(), rs: this.rand.getState(), clashes: this.stats.clashes, shuffled: this.shuffled }; }
    load(s) { this.B = E.copyB(s.B); this.hands = [s.hands[0].slice(), s.hands[1].slice()]; this.deck = s.deck.slice(); this.discard = s.discard.slice(); this.extra = s.extra.slice(); this.rand.setState(s.rs); this.stats.clashes = s.clashes; this.shuffled = s.shuffled; }
    step() {
      if (this.phase !== 'resolve') throw new Error('nothing to resolve');
      E.setCares(this.cares);
      const m = this.m, d = this.d, snap = this.save(), before = E.copyB(this.B), invalid = this.vet.slice();
      this.ai = 0; this.curM = m;
      const res = new LogRes(this.B, m, d[0][m], d[1][m], !this.vet[0], !this.vet[1], this);
      try { res.run(); } catch (e) {
        if (!(e instanceof NeedInput)) throw e;
        const req = e.req; req.m = m; req.cards = [d[0][m], d[1][m]]; req.invalid = invalid; req.events = res.ev.slice();
        req.board = E.copyB(this.B); req.pending = res.dinf.slice(); req.before = before;
        this.load(snap); this.pending = req; this.phase = 'choice'; return { type: 'need', req };
      }
      this.vet = res.vnext; if (res.eff[0] === 'M' && res.eff[1] === 'M') this.stats.clashes++;
      this.answers = []; this.m++; if (this.m === 5) this.phase = 'cleanup';
      return { type: 'module', m, cards: [d[0][m], d[1][m]], invalid, events: res.ev, before, after: E.copyB(this.B), top: res.eff.slice() };
    }
    answer(a) {
      if (this.phase !== 'choice') throw new Error('nothing was asked');
      const q = this.pending;
      if (q.type === 'purge' || q.type === 'research') {
        if (!Array.isArray(a) || a.length > q.max) throw new Error('discard at most ' + q.max + ' cards');
        const left = q.hand.slice(); for (const c of a) { const i = left.indexOf(c); if (i < 0) throw new Error('card not in hand: ' + c); left.splice(i, 1); }
        a = a.slice();
      } else if (!q.options.includes(a)) throw new Error('not one of the choices: ' + a);
      this.answers.push(a); this.pending = null; this.phase = 'resolve'; return this.step();
    }
    ask(req) {
      if (this.ai < this.answers.length) return this.answers[this.ai++];
      req.handNow = this.hands[0].slice(); req.rivalCount = this.hands[1].length; req.discardNow = this.discard.slice(); req.deckCount = this.deck.length;   // the table as it stands at the question
      throw new NeedInput(req);
    }
    open() { return this.script && this.ai >= this.answers.length; }   // scripted seat: the bot's own answer is needed now

    // ---- choices made while a module resolves. Seat 1 (the bot) uses the engine's methods unchanged.
    adjTarget(res, q, kind, amt) {
      if (q !== 0) return super.adjTarget(res, q, kind, amt);
      const ts = ADJ[res.m]; if (ts.length === 1) return ts[0];
      const req = { type: 'adj', card: res.cur, kind, amt, options: ts.slice() };
      if (this.open()) req.auto = super.adjTarget(res, q, kind, amt);
      return this.ask(req);
    }
    espPick(res, q, depth) {
      if (q !== 0) { res.ev.push({ k: 'look', p: q }); return super.espPick(res, q, depth); }
      const hand = this.hands[0]; res.ev.push({ k: 'look', p: 0, hand: this.hands[1].slice() });
      if (!hand.length) { res.ev.push({ k: 'none', p: 0, why: 'hand' }); return null; }
      const req = { type: 'esp', card: 'Espionage', options: [...new Set(hand)], hand: hand.slice(), rivalHand: this.hands[1].slice() };
      if (this.open()) req.auto = super.espPick(res, q, depth);   // moves cards; the rewind undoes it
      const c = this.ask(req); this.takeFrom(hand, c); this.extra.push(c); return c;
    }
    precPick(res, q, depth) {
      if (q !== 0) { const c = super.precPick(res, q, depth); if (!c) res.ev.push({ k: 'none', p: q, why: 'discard' }); return c; }
      const d = this.discard; if (!d.length) { res.ev.push({ k: 'none', p: 0, why: 'discard' }); return null; }
      const req = { type: 'prec', card: 'Precedent', options: [...new Set(d)], discard: d.slice() };
      if (this.open()) req.auto = super.precPick(res, q, depth);
      const c = this.ask(req); this.takeFrom(d, c); this.extra.push(c); return c;
    }
    inspect(res, q) {
      if (q !== 0) { const n = this.discard.length; super.inspect(res, q); res.ev.push({ k: 'look', p: q }); res.ev.push({ k: 'inspect', p: q, card: this.discard.length > n ? this.discard[n] : null }); return; }
      const h = this.hands[1]; res.ev.push({ k: 'look', p: 0, hand: h.slice() });
      if (!h.length) { res.ev.push({ k: 'inspect', p: 0, card: null }); return; }
      const req = { type: 'inspect', card: 'Inspection', options: [...new Set(h)], rivalHand: h.slice() };
      if (this.open()) { const n = this.discard.length; super.inspect(res, q); req.auto = this.discard[n]; }
      const c = this.ask(req); this.takeFrom(h, c); this.discard.push(c); res.ev.push({ k: 'inspect', p: 0, card: c });
    }
    dumpAsk(res, type, maxN, drawn) {   // the person's discard for Purge (any number) and Research (up to 3)
      const h = this.hands[0];
      if (this.t >= this.rounds) { res.ev.push({ k: 'dump', p: 0, cards: [], last: true }); return; }   // last round: the engine discards nothing, and nothing would come of it
      if (!h.length) { res.ev.push({ k: 'dump', p: 0, cards: [] }); return; }
      const req = { type, card: type === 'purge' ? 'Purge' : 'Research', max: Math.min(maxN, h.length), hand: h.slice(), drawn: drawn || [] };
      if (this.open()) { const n = this.discard.length; super.dump(0, maxN); req.auto = this.discard.slice(n); }
      const cards = this.ask(req); for (const c of cards) { this.takeFrom(h, c); this.discard.push(c); }
      res.ev.push({ k: 'dump', p: 0, cards: cards.slice() });
    }
    purge(res, q) {
      if (q !== 0) { const n = this.discard.length; super.purge(res, q); res.ev.push({ k: 'dump', p: q, cards: this.discard.slice(n), last: this.t >= this.rounds }); return; }
      this.dumpAsk(res, 'purge', 99);
    }
    research(res, q) {
      const h = this.hands[q], n0 = h.length; for (let i = 0; i < 3; i++) this.draw(q);
      res.ev.push({ k: 'drew', p: q, n: h.length - n0, cards: q === 0 ? h.slice(n0) : null });
      if (q !== 0) { const n = this.discard.length; this.dump(q, 3); res.ev.push({ k: 'dump', p: q, cards: this.discard.slice(n), last: this.t >= this.rounds }); return; }
      this.dumpAsk(res, 'research', 3, h.slice(n0));
    }

    // ---- end of the round: cards to the discard pile, draw back up to 8, and the result after the last round
    endRound() {
      if (this.phase !== 'cleanup') throw new Error('the round is not over');
      const d = this.d, t = this.t, n0 = this.hands[0].length, n1 = this.hands[1].length; this.shuffled = false;
      for (const c of d[0]) this.discard.push(c); for (const c of d[1]) this.discard.push(c); for (const c of this.extra) this.discard.push(c);
      if (t < this.rounds) { const f = this.rand() < 0.5 ? 0 : 1; let ok = true; while (ok && (this.hands[0].length < 8 || this.hands[1].length < 8)) { for (const q of [f, 1 - f]) if (this.hands[q].length < 8) ok = this.draw(q) && ok; } }
      this.t++; this.d = null; this.extra = [];
      const out = { type: 'round', round: t, drawn: this.hands[0].slice(n0), rivalDrew: this.hands[1].length - n1, shuffled: this.shuffled };
      if (this.t > this.rounds) { this.phase = 'over'; this.result = out.result = this.outcome(); }
      else { this.phase = 'deploy'; this.beginRound(); }
      return out;
    }
    outcome() {   // the same count as Game.play()
      const B = this.B; let ready = 0, diff = 0; for (let i = 0; i < 5; i++) if (B.prog[i] >= 5) { ready++; diff += Math.sign(B.lead[i]); }
      const launch = ready >= 4; let winner = -1, byRace = false;
      if (launch) { if (diff > 0) winner = 0; else if (diff < 0) winner = 1; else if (B.race !== 0) { winner = B.race > 0 ? 0 : 1; byRace = true; } }
      return { launch, winner, byRace, race: Math.sign(B.race), ready, clashes: this.stats.clashes, pol: this.stats.pol, prog: B.prog.slice(), lead: B.lead.slice() };
    }
  }
  return { Session, LogRes };
});
