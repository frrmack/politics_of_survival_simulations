'use strict';
const E=require('./engine.js'); const assert=require('assert');
// scripted context: fixed targets / picks
function ctx(o={}){return {adjTarget:(r,q,k,a)=>o.t!==undefined?o.t:(r.m>0?r.m-1:1), espPick:()=>o.esp||null, precPick:()=>o.prec||null, inspect(){},purge(){},research(){}};}
function run(c0,c1,opt={}){const B={prog:(opt.prog||[3,3,3,3,3]).slice(),lead:(opt.lead||[0,0,0,0,0]).slice(),race:0};const r=new E.Res(B,opt.m===undefined?2:opt.m,c0,c1,opt.v0!==false,opt.v1!==false,ctx(opt));r.run();return {B,r};}
let x;
// The card checks below were written against the deck as it was before Dec 5, 2026, and still run against it:
// T(o) sets that deck (olddeck: 1) with the settings o on top. The printed deck (the defaults) is checked after them.
const T = o => E.setTune(Object.assign({ olddeck: 1 }, o || {})); T();
x=run('E','E'); assert.deepEqual([x.B.prog[2],x.B.lead[2],x.B.race],[5,0,0]);
x=run('M','E'); assert.deepEqual([x.B.prog[2],x.B.lead[2],x.B.race],[4,2,-1]);
x=run('M','M'); assert.deepEqual([x.B.prog[2],x.B.lead[2],x.B.race],[1,0,0]);
x=run('M','C'); assert.deepEqual([x.B.prog[2],x.B.lead[2]],[3,1]);
x=run('Armistice','M'); assert.deepEqual([x.B.prog[2],x.B.lead[2],x.B.race],[4,2,1]);
x=run('Armistice','C'); assert.deepEqual([x.B.prog[2],x.B.lead[2]],[4,-1]);
x=run('Pact','M'); assert.deepEqual([x.B.lead[1],x.B.lead[2],x.B.lead[3]],[1,0,1]);
x=run('Pact','M',{m:0}); assert.deepEqual([x.B.lead[0],x.B.lead[1]],[0,1]);
x=run('Pact','C'); assert.deepEqual([x.B.lead[1],x.B.lead[2],x.B.lead[3]],[0,0,0]);
x=run('Embargo','M'); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[0,3]);
x=run('M','Embargo'); assert.deepEqual([x.B.lead[2]],[0]);
x=run('Technocracy','M'); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[0,4]);
x=run('Technocracy','Annexation',{t:1}); assert.deepEqual([x.B.lead[2],x.B.prog[2],x.B.lead[1]],[0,2,1]); // +1 -2 progress; their -1 adj applies to them (lead +1 for P0)
x=run('Technocracy','Relocation',{t:3}); assert.deepEqual([x.B.lead[2],x.B.lead[3]],[1,-1]);
x=run('M','M',{v1:false}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[2,3]);   // vetoed Military: no clash
x=run('Armistice','M',{v1:false}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[0,4]);
x=run('Veto','M'); assert.deepEqual(x.r.vnext,[false,true]); assert.equal(x.B.lead[2],-2);
x=run('Embargo','Veto'); assert.deepEqual(x.r.vnext,[false,false]);
x=run('Veto','E',{m:4}); assert.deepEqual(x.r.vnext,[false,false]);
x=run('Espionage','M',{esp:'M'}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[0,1]);  // extra Military meets Military: clash
x=run('Espionage','M',{esp:'Armistice'}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[2,4]);
x=run('Precedent','Propaganda',{prec:'Embargo'}); assert.deepEqual([x.B.lead[2]],[0]);  // Precedent IV before Propaganda X
x=run('Precedent','Technocracy',{prec:'Propaganda'}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[0,4]);
x=run('Centralization','E',{m:1}); assert.deepEqual([x.B.lead,x.B.prog[1],x.B.race],[[0,1,0,-1,-1],6,1]);
x=run('Fusionization','C',{m:0}); assert.deepEqual([x.B.prog,x.B.race,x.B.lead[0]],[[4,4,3,3,3],2,-1]);
x=run('Overtime','E',{prog:[3,3,5,3,3]}); assert.deepEqual([x.B.prog[2],x.B.race],[6,1]);   // capped die, race counts the cards
x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.race],[2,4,0]);
x=run('Concession','C',{t:1}); assert.deepEqual([x.B.prog[1],x.B.lead[2],x.B.race],[5,-2,2]);
x=run('Propaganda','M',{lead:[0,0,3,0,0]}); assert.equal(x.B.lead[2],3);   // net 0, stays at the cap
x=run('Summit','Espionage',{esp:'M'}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[-1,4]);
// card settings for balance tests: Sabotage at -2 / +2, Concession at +3, and back to the printed cards
T({ sabotage: 2 }); x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.race],[1,5,0]);
T({ concession: 3 }); x=run('Concession','C',{t:1}); assert.deepEqual([x.B.prog[1],x.B.lead[2],x.B.race],[6,-2,3]);
x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3]],[2,4]);
T(); x=run('Concession','C',{t:1}); assert.deepEqual([x.B.prog[1],x.B.race],[5,2]);
T({ sabotageMinus: 3, sabotagePlus: 1 }); x=run('Sabotage','C',{t:3,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.race],[2,4,-2]);
T({ centralization: 2 }); x=run('Centralization','E',{m:1}); assert.deepEqual([x.B.lead,x.B.prog[1]],[[0,2,0,-1,-1],6]);
T({ centralization: 2, centralizationProg: 1 }); x = run('Centralization','E',{m:1}); assert.deepEqual([x.B.lead,x.B.prog[1]],[[0,2,0,-1,-1],5]);
// the first trial text of Exploitation: -2 progress here, +1 influence in an adjacent module; it replaces Concession in the deck
T({ exploit: 1 }); assert.equal(E.DECK.includes('Exploitation'),true); assert.equal(E.DECK.includes('Concession'),false); assert.equal(E.DECK.length,50);
x=run('Exploitation','E',{t:1,prog:[3,3,6,3,3]}); assert.deepEqual([x.B.prog[2],x.B.lead[1],x.B.lead[2],x.B.race],[5,1,0,-3]);   // 6 - 2, then the rival's Engineers +1
for(let s=1;s<=100;s++){const g=new E.Game(['balanced','balanced'],s);g.play();const all=[].concat(g.deck,g.discard,g.hands[0],g.hands[1]);assert.equal(all.length,50);assert.equal(all.filter(c=>c==='Exploitation').length,1);assert.equal(all.includes('Concession'),false);}
// Sabotage as "-3 progress. +1 influence in an adjacent module.", Relocation at -1 / +2, Annexation at +4 / -3 / -1
T({ sabotageMinus: 3, sabotagePlus: 0, sabotageInf: 1 }); x=run('Sabotage','E',{t:3,prog:[3,3,6,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.lead[3],x.B.lead[2],x.B.race],[4,3,1,0,-4]);
T({ relocation: 2 }); x=run('Relocation','E',{t:1}); assert.deepEqual([x.B.lead[2],x.B.lead[1]],[-1,2]);
T({ annexInf: 4, annexProg: 3 }); x=run('Annexation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.lead[2],x.B.prog[2],x.B.lead[1]],[3,2,-1]);
// Annexation without the adjacent loss; Relocation as "-1 progress. +2 influence in an adjacent module."; Sabotage at -2 / +2 influence
T({ annexInf: 4, annexProg: 3, annexAdj: 0 }); x=run('Annexation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.lead[2],x.B.prog[2],x.B.lead[1],x.B.lead[3]],[3,2,0,0]);
T({ relocationHere: 0, relocationProg: 1, relocation: 2 }); x=run('Relocation','E',{t:1}); assert.deepEqual([x.B.lead[2],x.B.lead[1],x.B.prog[2],x.B.race],[0,2,3,-2]);
T({ sabotageMinus: 2, sabotagePlus: 0, sabotageInf: 2 }); x=run('Sabotage','C',{t:3,prog:[3,3,6,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.lead[3],x.B.lead[2]],[4,3,2,-1]);
// the second trial text: +1 influence here; +1 influence and -1 progress in one adjacent module
T({ exploit: 2 }); assert.equal(E.DECK.includes('Exploitation'),true);
x=run('Exploitation','E',{t:1,prog:[3,5,3,3,3]}); assert.deepEqual([x.B.lead[2],x.B.lead[1],x.B.prog[1],x.B.prog[2],x.B.race],[1,1,4,4,-2]);
// the third trial text: -1 progress here, +2 influence in an adjacent module
T({ exploit: 3 }); x=run('Exploitation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.prog[2],x.B.lead[1],x.B.lead[2],x.B.race],[4,2,-1,-1]);
// exploit: 5, the printed Exploitation: +1 influence and +2 progress here, -1 progress in an adjacent module
T({ exploit: 5 }); x=run('Exploitation','C',{t:1,prog:[3,3,3,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[1],x.B.lead[2],x.B.race],[5,2,0,1]);
// the fourth trial text: -1 progress here, +2 progress in an adjacent module
T({ exploit: 4 }); x=run('Exploitation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[1],x.B.lead[1],x.B.lead[2],x.B.race],[4,5,0,-1,1]);
T(); assert.equal(E.DECK.includes('Concession'),true); assert.equal(E.DECK.includes('Exploitation'),false);
x=run('Relocation','E',{t:1}); assert.deepEqual([x.B.lead[2],x.B.lead[1]],[-1,1]); x=run('Annexation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.lead[2],x.B.prog[2]],[2,3]);
x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3]],[2,4]); x=run('Centralization','E',{m:1}); assert.equal(x.B.lead[1],1);
// the printed deck (the defaults): Sabotage -2 / +2, Annexation +4 / -3, Relocation -1 / +2, Centralization with +2 influence, Exploitation
E.setTune(); assert.equal(E.DECK.includes('Exploitation'),true); assert.equal(E.DECK.includes('Concession'),false); assert.equal(E.DECK.length,50);
x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3],x.B.race],[1,5,0]);
x=run('Annexation','C',{t:1,prog:[3,3,5,3,3]}); assert.deepEqual([x.B.lead[2],x.B.prog[2],x.B.lead[1],x.B.lead[3]],[3,2,0,0]);
x=run('Relocation','E',{t:1}); assert.deepEqual([x.B.lead[2],x.B.lead[1]],[-1,2]);
x=run('Centralization','E',{m:1}); assert.deepEqual([x.B.lead,x.B.prog[1]],[[0,2,0,-1,-1],6]);
x=run('Exploitation','C',{t:1,prog:[3,3,3,3,3]}); assert.deepEqual([x.B.prog[2],x.B.prog[1],x.B.lead[2],x.B.race],[5,2,0,1]);
// a clash at progress 1 costs no progress and nets to zero on the progress race (the reason for the round-1 Military rule)
x=run('M','M',{prog:[1,1,1,1,1]}); assert.deepEqual([x.B.prog[2],x.B.lead[2],x.B.race],[1,0,0]);
// olddeck: 1 brings back the deck before Dec 5, 2026
E.setTune({ olddeck: 1 }); assert.equal(E.DECK.includes('Concession'),true); assert.equal(E.DECK.includes('Exploitation'),false);
x=run('Sabotage','C',{t:3}); assert.deepEqual([x.B.prog[2],x.B.prog[3]],[2,4]); x=run('Centralization','E',{m:1}); assert.equal(x.B.lead[1],1);
E.setTune();
// full games run and conserve cards
for(const lv of [['random','random'],['balanced','balanced'],['cheater','balanced'],['cheater','cheater'],['balanced','random'],['aggressive','balanced'],['aggressive','hostile']]){
  for(let s=1;s<=200;s++){const g=new E.Game(lv,s,[1,2,4,2,1]);const r=g.play();const n=g.deck.length+g.discard.length+g.hands[0].length+g.hands[1].length;assert.equal(n,50,'cards '+n);
    const cnt={};for(const c of [].concat(g.deck,g.discard,g.hands[0],g.hands[1]))cnt[c]=(cnt[c]||0)+1;assert.equal(cnt.E,10);assert.equal(cnt.M,10);assert.equal(cnt.Pact,1);assert.equal(cnt.Precedent,1);}
}
// ---- the bots' timing rules (Dec 8, 2026)
// Aggressive's test (Game.close): level or ahead, or at most 2 influence short of level
{ const g=new E.Game(['aggressive','balanced'],1); const c=(lead,a,b)=>{g.B.lead=lead;assert.deepEqual([g.close(0),g.close(1)],[a,b],JSON.stringify(lead));};
  c([0,0,0,0,0],true,true); c([-1,-1,0,0,0],true,true); c([-1,-1,-1,0,0],false,true); c([-2,-2,0,0,1],true,true);
  c([-2,-2,-2,1,1],true,true); c([-3,-3,-3,0,0],false,true); c([-1,-2,-3,1,0],true,true); c([-3,-3,1,-3,0],false,true); c([3,3,3,-1,-1],true,false); }
// what each bot deploys, seen through the test hook
{ const seen=[]; E.HOOKS.deployed=(g,d)=>seen.push({t:g.t,prog:g.B.prog.slice(),hands:[g.hands[0].slice(),g.hands[1].slice()],d:[d[0].slice(),d[1].slice()]});
  const cnt=(a,c)=>a.filter(y=>y===c).length, LATE=Object.keys(E.RULES.late);
  for(let s=1;s<=300;s++) new E.Game(['balanced','aggressive'],s).play();
  for(const r of seen) for(const p of [0,1]) {
    const h=r.hands[p], d=r.d[p];
    if(r.t===1) assert.equal(cnt(d,'M'),Math.min(5,cnt(h,'M')),'round 1: every Military in hand is deployed');             // start 1, 1, 1, 1, 1: every module is at progress 1
    if(p===1&&r.t<E.getRounds()) assert.equal(cnt(d,'M'),Math.min(5,cnt(h,'M')),'Aggressive deploys every Military before the last round');
    if(r.t<E.getRounds()) { const free=h.filter(c=>!LATE.includes(c)).length, late=d.filter(c=>LATE.includes(c)).length; assert.equal(late,Math.max(0,5-free),'late cards stay in hand before the last round unless the hand leaves no choice'); }
  }
  // round 1 from another start: Military goes only to the modules at progress 1 by rule
  seen.length=0; for(let s=1;s<=300;s++){ const g=new E.Game(['balanced','balanced'],s,[1,2,4,2,1]); g.playRound(); }
  for(const r of seen) for(const p of [0,1]) { const k=cnt(r.hands[p],'M'); let on1=0; for(const m of [0,4]) if(r.d[p][m]==='M') on1++; assert.equal(on1>=Math.min(2,k),true,'round 1: Military on the modules at progress 1'); }
  E.HOOKS.deployed=null; }
console.log('all tests pass');
const t0=Date.now();let L=0;for(let s=1;s<=2000;s++){const r=new E.Game(['balanced','balanced'],s,[1,2,4,2,1]).play();L+=r.launch;}console.log('2000 balanced games',Date.now()-t0,'ms, launch',L/2000);
