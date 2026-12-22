'use strict';
(function(root){
const R=typeof module!=='undefined'&&module.exports?require('./rules.js'):root.SLRules;
const C=typeof module!=='undefined'&&module.exports?require('./config.js'):root.SLConfig;
function score(s,m,hard=false){
 const p=s.players[s.turn];if(m.to===100)return 10000;
 let score=m.to-p.pos;
 if(hard){
  if(m.kind==='snake'&&!m.blocked)score-=m.link?.type==='python'?5:3;
  if(m.kind==='trap'&&!p.lastTrap)score-=8;
  if(m.kind==='energy')score+=Math.min(5-p.energy,p.character==='explorer'?3:2)*2;
  if(m.checkpoint>p.checkpoint)score+=3;
  if(m.blocked)score-=2;
  // Next-turn hazard estimate, without sampling or modifying the dice RNG.
  const virtual={...p,pos:m.to,checkpoint:m.checkpoint,guard:false,shield:false};
  const evalState={...s,effect:{}};
  let future=0;for(let d=1;d<=6;d++){const n=R.preview(evalState,d,virtual);future+=n.to===100?18:n.to-m.to+(n.kind==='trap'?-5:0);}
  score+=future/6*.42;
  if(s.options.collision&&s.players.some(x=>x!==p&&x.pos===m.to&&x.pos>0))score+=2.5;
 }
 return score;
}
function pick(s,hard=false){return s.rolls.map((d,i)=>({i,score:score(s,R.preview(s,d),hard),m:R.preview(s,d)})).sort((a,b)=>b.score-a.score)[0];}
function play(s,rng=Math.random,difficulty=s.options.ai||'medium'){
 if(s.phase!=='choose')throw Error('AI belum punya dadu');
 const p=s.players[s.turn],hard=difficulty==='hard',easy=difficulty==='easy';let action=null;
 const can=k=>!s.usedAbility&&p.energy>=R.cost(s,k),use=(key,arg)=>{try{R.ability(s,key,arg,rng);action=C.ABILITIES[key][0];return true;}catch{return false;}};
 const strat=s.options.style==='strategy';
 if(strat&&easy&&rng()<.08&&can('shield')&&!p.shield)use('shield');
 if(strat&&!easy&&!s.usedAbility){
  const best=pick(s,hard);
  if(can('shield')&&!p.shield&&!p.guard){
   const nearby=s.rolls.some(d=>R.preview(s,d).kind==='snake')||Array.from({length:6},(_,i)=>R.preview(s,i+1).kind).includes('snake');
   if(best.m.kind==='snake'||(!hard&&nearby)||(hard&&nearby&&p.energy>=4))use('shield');
  }
  if(hard&&!s.usedAbility&&can('adjust')){
   let candidate=null;for(let i=0;i<s.rolls.length;i++)for(const delta of [-1,1]){const v=s.rolls[i]+delta;if(v<1||v>6)continue;const m=R.preview(s,v),value=score(s,m,true);if(!candidate||value>candidate.value)candidate={index:i,delta,value};}
   if(candidate&&candidate.value>best.score+(R.cost(s,'adjust')===0?.01:2.2))use('adjust',candidate);
  }
  if(hard&&!s.usedAbility&&can('reroll')){const best=pick(s,true);if(best.score<2.5||best.m.kind==='snake'&&!best.m.blocked||best.m.kind==='trap')use('reroll');}
  if(hard&&!s.usedAbility&&can('push')&&p.energy>=3){const rival=s.players.filter(x=>x!==p&&x.pos>x.checkpoint&&x.pos>Math.max(p.pos+2,75)).sort((a,b)=>b.pos-a.pos)[0];if(rival&&pick(s,true).m.to!==100)use('push',{target:rival.id});}
 }
 let index;if(easy)index=Math.floor(rng()*s.rolls.length);else index=pick(s,hard).i;
 R.choose(s,index);const m=R.preview(s,s.rolls[index]),reason=p.name+' memilih '+s.rolls[index]+' → '+m.to+(m.kind==='ladder'?' untuk naik tangga':m.kind==='snake'?(m.blocked?' dengan perlindungan':' meski terkena ular'):m.kind==='win'?' untuk menang':!easy?' untuk posisi terbaik':' secara acak')+(action?' · '+action:'')+'.';R.entry(s,reason,'ai',{player:s.turn});return {index,reason,action};
}
const A={score,play,pick};root.SLAI=A;if(typeof module!=='undefined')module.exports=A;
})(typeof globalThis!=='undefined'?globalThis:this);
