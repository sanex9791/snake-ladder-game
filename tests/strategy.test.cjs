'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../js/rules'),C=require('../js/config'),A=require('../js/ai');
const p=(i,character='explorer')=>({name:'Pemain '+i,animal:Object.keys(C.ANIMALS)[i],color:C.COLORS[i],character,ai:false});
const empty=()=>({name:'test',preset:'test',links:[],specials:[]});
const opts={mode:'pvp',style:'strategy',ai:'medium',end:'exact',collision:true,events:false};
const mk=(board=empty(),over={},players=[p(0),p(1)])=>R.createGame({...opts,...over},players,board,R.seeded(3));
const turn=(s,die,index=0)=>{R.roll(s,()=>0,[die,die]);R.choose(s,index);return R.resolve(s,()=>.12)};
test('classic and 2–4 seats: exact win, overshoot and bounce',()=>{
 for(let n=2;n<=4;n++){const s=mk(empty(),{style:'classic'},Array.from({length:n},(_,i)=>p(i)));for(let i=0;i<n;i++){assert.equal(s.turn,i);turn(s,1);}assert.equal(s.turn,0);assert.equal(s.round,2);assert.equal(s.players[0].energy,0);}
 let s=mk(empty(),{style:'classic'});s.players[0].pos=97;assert.equal(turn(s,5).kind,'overshoot');assert.equal(s.players[0].pos,97);
 s=mk(empty(),{end:'bounce'});s.players[0].pos=97;assert.deepEqual(R.preview(s,5).path,[98,99,100,99,98]);assert.equal(turn(s,5).to,98);
 s=mk(empty(),{style:'classic'});s.players[0].pos=99;turn(s,1);assert.equal(s.winner,0);assert.equal(s.phase,'finished');assert.throws(()=>R.roll(s));
});
test('all presets, 1000 random boards and all links are valid',()=>{
 for(const [key,[name,snakes,ladders]] of Object.entries(C.PRESETS)){if(key==='random')continue;const b=R.presetBoard(key,Math.random,'medium');assert.equal(b.links.filter(l=>l.kind==='snake').length,snakes);assert.equal(b.links.filter(l=>l.kind==='ladder').length,ladders);}
 for(let i=0;i<1000;i++){const b=R.makeBoard('random',R.seeded(7919+i),['easy','medium','hard'][i%3]);assert(R.validBoard(b).ok,JSON.stringify(b));for(const l of b.links){let s=mk(b);s.players[0].pos=l.from-1;const m=R.preview(s,1);assert.equal(m.to,l.to);assert.equal(m.kind,l.kind);}}
});
test('board validation rejects overlapping endpoints, bad directions, reserved squares, consecutive snake heads and impossible path',()=>{
 const b=empty();b.links=[{kind:'ladder',from:10,to:30},{kind:'snake',from:50,to:30,type:'cobra'}];assert(!R.validBoard(b).ok);b.links=[{kind:'ladder',from:19,to:5}];assert(!R.validBoard(b).ok);b.links=[{kind:'snake',from:100,to:2,type:'viper'}];assert(!R.validBoard(b).ok);
 b.links=Array.from({length:6},(_,i)=>({kind:'snake',from:94+i,to:2+i,type:'cobra'}));assert(!R.validBoard(b).ok);b.links=[];b.specials=[{kind:'energy',at:1}];assert(!R.validBoard(b).ok);
});
test('all four snake types, classic ignores effects, protection precedence and checkpoint',()=>{
 for(const type of Object.keys(C.TYPES)){const b=empty();b.links=[{kind:'snake',from:32,to:7,type}];let s=mk(b);s.players[0].pos=30;s.players[0].energy=3;s.players[0].checkpoint=20;const m=turn(s,2);assert.equal(m.to,20);assert.equal(s.players[0].stats.snakes,1);if(type==='cobra')assert.equal(s.players[0].energy,2);else assert(Object.values(s.players[0].status).some(x=>x>0));
 s=mk(b, {style:'classic'});s.players[0].pos=30;turn(s,2);assert.equal(s.players[0].pos,7);assert.deepEqual(s.players[0].status,{restrict:0,poison:0,noenergy:0});}
 const b=empty();b.links=[{kind:'snake',from:32,to:7,type:'cobra'}];let s=mk(b,{},[p(0,'guardian'),p(1)]);s.players[0].pos=30;s.players[0].shield=true;turn(s,2);assert.equal(s.players[0].pos,32);assert(!s.players[0].guard);assert(s.players[0].shield);assert.equal(s.players[0].stats.snakes,0);
 s=mk(b);s.players[0].pos=30;s.players[0].shield=true;assert.equal(turn(s,2).to,32);assert(!s.players[0].shield);
});
test('energy, trap, portal, checkpoint, collision and no chained effects',()=>{
 const b=empty();b.links=[{kind:'portal',from:18,to:44}];b.specials=[{kind:'energy',at:5},{kind:'trap',at:10},{kind:'checkpoint',at:14}];
 let s=mk(b);s.players[0].energy=1;s.players[0].pos=4;turn(s,1);assert.equal(s.players[0].energy,4);
 s=mk(b);s.players[0].pos=9;turn(s,1);assert(s.players[0].skip);turn(s,1);assert.equal(s.turn,1);assert(!s.players[0].skip);s.turn=0;s.players[0].pos=9;turn(s,1);assert(!s.players[0].skip);
 s=mk(b);s.players[0].pos=13;turn(s,3);assert.equal(s.players[0].checkpoint,14);s=mk(b);s.players[0].pos=17;turn(s,1);assert.equal(s.players[0].pos,44);
 s=mk(empty());s.players[0].pos=10;s.players[1].pos=14;s.players[1].checkpoint=13;turn(s,4);assert.equal(s.players[1].pos,13);
 s=mk(b,{style:'classic'});s.players[0].pos=17;turn(s,1);assert.equal(s.players[0].pos,18);assert.equal(s.players[0].energy,0);
});
test('all abilities, energy bounds, exclusive usage, free adjust, collector and status duration',()=>{
 let s=mk(empty(),{},[p(0,'collector'),p(1)]);assert.equal(s.players[0].energy,4);
 R.roll(s,()=>0,[2,3]);R.ability(s,'reroll',null,()=>.5);assert.deepEqual(s.rolls,[4,4]);assert.equal(s.players[0].energy,3);assert.throws(()=>R.ability(s,'shield'));
 s=mk(empty(),{},[p(0,'designer'),p(1)]);R.roll(s,()=>0,[2,4]);R.choose(s,1);R.ability(s,'adjust',{index:1,delta:1});assert.equal(s.rolls[1],5);assert.equal(s.players[0].energy,1);assert(!s.players[0].freeAdjust);
 s=mk();s.players[0].energy=5;s.players[1].pos=20;s.players[1].checkpoint=18;R.roll(s);R.ability(s,'push',{target:1});assert.equal(s.players[1].pos,18);assert.equal(s.players[0].energy,3);
 s=mk();s.players[0].energy=3;R.roll(s);R.ability(s,'shield');assert(s.players[0].shield);assert.equal(s.players[0].energy,0);
 s=mk();s.players[1].status={restrict:1,poison:2,noenergy:2};turn(s,1);assert.equal(s.players[1].energy,0);R.roll(s,()=>.6);assert.equal(s.rolls.length,1);assert.equal(R.preview(s,4).effective,3);R.resolve(s);turn(s,1);assert.equal(s.effect.poison,true);assert.equal(s.effect.restrict,false);assert.equal(s.players[1].energy,0);
});
test('events preserve validity, avoid occupied cells and temporary traps expire',()=>{
 let s=mk(R.presetBoard('extreme',Math.random,'hard'),{events:true});s.players[0].pos=42;s.players[1].pos=64;for(let i=0;i<120;i++){s.round+=5;R.event(s,R.seeded(i*57));assert(R.validBoard(s.board).ok);}
 s=mk();s.board.specials=[{kind:'trap',at:15,expiresRound:6}];s.round=5;s.turn=1;turn(s,1);assert(!s.board.specials.length);
});
test('all 10 adventure level targets and save/restore mid-choice produce deterministic results',()=>{
 for(let i=1;i<=10;i++){const l=C.LEVELS[i-1],b=R.presetBoard(l[0],R.seeded(i),l[1],!!l[5]),s=mk(b,{mode:'adventure',level:i,ai:l[1],events:!!l[6],startEnergy:l[7]});assert(R.validBoard(b).ok);s.winner=0;s.players[0].stats={turns:10,snakes:0,ladders:3,abilities:3};assert(R.passedLevel(s,i));s.winner=1;assert(!R.passedLevel(s,i));if(l[3]){s.winner=0;s.players[0].stats[l[3]]=l[3]==='turns'||l[3]==='snakes'?l[4]+1:0;assert(!R.passedLevel(s,i));}}
 const s=mk();R.roll(s,()=>0,[3,6]);R.choose(s,1);const loaded=JSON.parse(JSON.stringify(s));assert.deepEqual(R.resolve(s,R.seeded(7)),R.resolve(loaded,R.seeded(7)));assert.deepEqual(s,loaded);
});
test('500 fair AI matches: measure hard vs medium and medium vs easy',()=>{
 const pairs=[['hard','medium'],['medium','easy']],out={};
 for(const [a,b] of pairs){let wins=0;for(let i=0;i<250;i++){const rng=R.seeded(12017+i*7919),board=R.presetBoard(i%2?'extreme':'relax',rng,'medium');let s=mk(board,{mode:'cvc'},[p(0,'collector'),p(1,'collector')]);let t=0;const order=i%2?[a,b]:[b,a];while(s.winner===null&&t++<4000){R.roll(s,rng);A.play(s,rng,order[s.turn]);R.resolve(s,rng);}assert.notEqual(s.winner,null);if(order[s.winner]===a)wins++;}out[a+' vs '+b]=wins;assert(wins>125,JSON.stringify(out));}
 console.log('AI wins out of 250:',out);
});

test('every standard local preset generates a fresh validated board (including rematches)',()=>{
 for(const name of Object.keys(C.PRESETS)){
  const rng=R.seeded(12600);let previous=null;const seen=new Set();
  for(let i=0;i<50;i++){const b=R.presetBoard(name,rng,'medium',false,previous);assert(R.validBoard(b).ok);assert.notEqual(R.layoutSignature(b),previous&&R.layoutSignature(previous));seen.add(R.layoutSignature(b));previous=b;}
  assert.equal(seen.size,50);
 }
 const b=R.presetBoard('classic',R.seeded(8));const rebuilt=R.presetBoard('classic',R.seeded(8),'medium',false,b);assert.notEqual(R.layoutSignature(b),R.layoutSignature(rebuilt));
});

test('six does not award an extra turn in classic; same-square classic does not push',()=>{
 const s=mk(empty(),{style:'classic'});s.players[1].pos=6;turn(s,6);assert.equal(s.turn,1);assert.equal(s.players[0].pos,6);assert.equal(s.players[1].pos,6);
});
test('full adventure games, all 10 levels from start to winner, with actual moves and AI',()=>{
 const results=[];
 for(let i=1;i<=10;i++){
  const l=C.LEVELS[i-1],rng=R.seeded(44312+i),b=R.presetBoard(l[0],rng,l[1],!!l[5]),s=mk(b,{mode:'adventure',level:i,ai:l[1],events:!!l[6],startEnergy:l[7]},[p(0,'collector'),{...p(1,'guardian'),ai:true}]);let n=0;
  while(s.winner===null&&n++<5000){R.roll(s,rng);A.play(s,rng,s.turn===0?'hard':l[1]);R.resolve(s,rng);}
  assert.notEqual(s.winner,null);assert.equal(s.players[s.winner].pos,100);assert.equal(s.phase,'finished');results.push([i,n,s.winner,R.passedLevel(s,i)]);
 }
 console.log('Adventure full games [level,turns,winner,passed]:',results);
});
test('custom board round-trip JSON, validation and real ladder/snake play',()=>{
 const b=JSON.parse(JSON.stringify({name:'Uji Editor',preset:'custom',links:[{kind:'ladder',from:3,to:24},{kind:'snake',from:29,to:9,type:'cobra'}],specials:[]}));
 assert(R.validBoard(b).ok);const s=mk(b,{style:'classic'});assert.equal(turn(s,3).to,24);turn(s,1);assert.equal(turn(s,5).to,9);assert.equal(s.players[0].stats.ladders,1);assert.equal(s.players[0].stats.snakes,1);
});

test('fixed classic is stable across new games, rematches, and RNGs while random remains fresh',()=>{
 const a=R.presetBoard('classic-fixed',R.seeded(1)),b=R.presetBoard('classic-fixed',R.seeded(2),'hard',false,a);
 assert(R.validBoard(a).ok);assert.deepEqual(a,b);assert.equal(a.preset,'classic-fixed');assert.equal(a.links.filter(l=>l.kind==='snake').length,8);assert.equal(a.links.filter(l=>l.kind==='ladder').length,8);
 assert.notEqual(R.layoutSignature(a),R.layoutSignature(R.presetBoard('classic',R.seeded(3),'medium',false,a)));
});
