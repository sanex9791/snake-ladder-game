const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const enginePath=fs.existsSync(path.join(__dirname,'../js/game.js'))?'../js/game.js':'../dist/js/game.js';
const {COLS,ROWS,FINISH,ANIMALS,validAnimal,LADDERS,SNAKES,MODES,createMatch,gridPosition,rollDice,planMove,applyRoll}=require(enginePath);
test('100 unique board coordinates and zigzag (including all row boundaries)',()=>{
  assert.equal(COLS,10);assert.equal(ROWS,10);assert.equal(FINISH,100);
  const coords=new Set();
  for(let n=1;n<=FINISH;n++){
    const {row,col}=gridPosition(n);coords.add(row+','+col);
    assert(row>=0&&row<ROWS&&col>=0&&col<COLS);
    if(n>1){const prev=gridPosition(n-1);assert.equal(Math.abs(prev.row-row)+Math.abs(prev.col-col),1);}
  }
  assert.equal(coords.size,FINISH);
  assert.deepEqual(gridPosition(1),{row:ROWS-1,col:0});assert.deepEqual(gridPosition(FINISH),{row:0,col:0});
});
test('dice output covers 1-6 and remains within bounds',()=>{
  for(let n=1;n<=6;n++)assert.equal(rollDice(()=>(n-.5)/6),n);
  for(let i=0;i<10000;i++){const d=rollDice();assert(d>=1&&d<=6&&Number.isInteger(d));}
});
test('all 600 valid position × dice outcomes match rules',()=>{
  for(let position=0;position<FINISH;position++)for(let dice=1;dice<=6;dice++){
    const m=planMove(position,dice),target=position+dice;
    if(target>FINISH){assert.equal(m.kind,'overshoot');assert.equal(m.to,position);assert.deepEqual(m.path,[]);}
    else {assert.equal(m.path.length,dice);assert.equal(m.path[0],position+1);assert.equal(m.path.at(-1),target);assert.equal(m.to,LADDERS[target]??SNAKES[target]??target);}
  }
});
test('every ladder and snake triggers only when landing on its starting square',()=>{
  const endpoints=new Set();
  for(const [from,to] of Object.entries(LADDERS)){
    assert(to>+from&&to<FINISH);assert.equal(planMove(+from-1,1).kind,'ladder');assert.equal(planMove(+from-1,1).to,to);
    endpoints.add(+from);endpoints.add(to);
  }
  for(const [from,to] of Object.entries(SNAKES)){
    assert(to<+from&&to>=1);assert.equal(planMove(+from-1,1).kind,'snake');assert.equal(planMove(+from-1,1).to,to);
    endpoints.add(+from);endpoints.add(to);
  }
  assert.equal(endpoints.size,2*(Object.keys(LADDERS).length+Object.keys(SNAKES).length));
  assert.equal(planMove(1,3).to,4); // Passing ladder start 3 does not trigger it.
});
test('PvP starts at zero and alternates turn after every roll, including six',()=>{
  const m=createMatch('pvp');assert.deepEqual(m.players.map(p=>p.position),[0,0]);assert(m.players.every(p=>!p.ai));
  const a=applyRoll(m,6);assert.equal(a.player,0);assert.equal(m.turn,1);assert.equal(m.players[0].position,6);
  const b=applyRoll(m,3);assert.equal(b.kind,'ladder');assert.equal(b.to,LADDERS[3]);assert.equal(m.turn,0);assert.equal(m.history.length,2);
});
test('PvC makes only second player AI, including AI ladder move and human snake',()=>{
  const m=createMatch('pvc');assert.deepEqual(m.players.map(p=>p.ai),[false,true]);
  const snake=Number(Object.keys(SNAKES)[0]);m.players[0].position=snake-1;assert.equal(applyRoll(m,1).to,SNAKES[snake]);assert.equal(m.turn,1);
  assert.equal(applyRoll(m,3).to,LADDERS[3]);assert.equal(m.turn,0);
});
test('exact win, overshoot, and post-win locking',()=>{
  const m=createMatch();m.players[0].position=FINISH-2;
  assert.equal(applyRoll(m,3).kind,'overshoot');assert.equal(m.players[0].position,FINISH-2);assert.equal(m.turn,1);assert.equal(m.winner,null);
  applyRoll(m,1);
  assert.equal(applyRoll(m,2).kind,'win');assert.equal(m.players[0].position,FINISH);assert.equal(m.winner,0);
  assert.throws(()=>applyRoll(m,1),/berakhir/);
  const b=createMatch();b.turn=1;b.players[1].position=FINISH-1;applyRoll(b,1);assert.equal(b.winner,1);
});
test('invalid inputs fail safely',()=>{
  assert.throws(()=>createMatch('other'));assert.throws(()=>gridPosition(0));assert.throws(()=>planMove(0,0));assert.throws(()=>planMove(FINISH,1));assert.throws(()=>planMove(0,7));
});
test('1000 full seeded matches across 3 modes reach valid winners',()=>{
  let seed=12345;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
  for(let game=0;game<1000;game++){
    const m=createMatch(Object.keys(MODES)[game%3]);let turns=0;
    while(m.winner===null&&turns<10000){applyRoll(m,rollDice(random));turns++;}
    assert.notEqual(m.winner,null);
    assert.equal(m.players[m.winner].position,FINISH);
    assert(m.players.every(p=>p.position>=0&&p.position<=FINISH));
    assert.equal(m.history.length,m.rolls);
    if(m.mode==='cvc')assert(m.players.every(p=>p.ai));
  }
});

test('animal catalog has twelve unique choices, rejects invalid IDs',()=>{
  assert.equal(Object.keys(ANIMALS).length,12);
  assert.equal(new Set(Object.values(ANIMALS).map(x=>x.icon)).size,12);
  assert(Object.keys(ANIMALS).every(validAnimal));
  for(const value of [null,undefined,'dragon','__proto__','constructor',42])assert.equal(validAnimal(value),false);
});
