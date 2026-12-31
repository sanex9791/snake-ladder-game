'use strict';
(function(root){
const C=typeof module!=='undefined'&&module.exports?require('./config.js'):root.SLConfig;
const clone=x=>JSON.parse(JSON.stringify(x)),rnd=(rng=Math.random)=>Math.floor(rng()*6)+1;
const grid=n=>({row:9-Math.floor((n-1)/10),col:Math.floor((n-1)/10)%2?9-(n-1)%10:(n-1)%10});
const cap=(v,min,max)=>Math.max(min,Math.min(max,v));
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const shuffle=(items,rng)=>{const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const allSquares=Array.from({length:98},(_,i)=>i+2);
function validBoard(board){
 const errors=[],used=new Map(),heads=new Set(),links=new Map(),bad=new Set();
 const err=(message,...at)=>{errors.push(message);at.forEach(x=>bad.add(x));};
 const use=(n,kind)=>{if(!Number.isInteger(n)||n<2||n>99){err('Kotak 1 dan 100 harus kosong; nomor harus 2–99.',n);return false;}if(used.has(n)){err('Kotak '+n+' bertumpuk: '+used.get(n)+' dan '+kind,n);return false;}used.set(n,kind);return true;};
 if(!board||!Array.isArray(board.links)||!Array.isArray(board.specials))return {ok:false,errors:['Format papan tidak valid.'],bad:[]};
 for(const l of board.links){if(!l||!['snake','ladder','portal'].includes(l.kind)){err('Jenis konektor tidak valid.');continue;}use(l.from,l.kind);use(l.to,l.kind);
  if(l.from===l.to||l.kind==='snake'&&l.from<l.to||l.kind==='ladder'&&l.from>l.to)err('Arah '+l.kind+' tidak valid.',l.from,l.to);
  if(l.kind==='snake'){heads.add(l.from);if(!Object.hasOwn(C.TYPES,l.type||''))err('Jenis ular tidak valid.',l.from);}
  links.set(l.from,l.to);
 }
 for(const s of board.specials){if(!s||!['energy','trap','checkpoint'].includes(s.kind)){err('Jenis kotak spesial tidak valid.');continue;}use(s.at,s.kind);}
 for(let n=2;n<=94;n++)if(Array.from({length:6},(_,i)=>n+i).every(x=>heads.has(x)))err('Enam kepala ular berturut-turut.',...Array.from({length:6},(_,i)=>n+i));
 // Reverse reachability graph: every position must have a route to exactly 100.
 if(!errors.length){const good=new Set([100]);let change=true;while(change){change=false;for(let n=0;n<100;n++)if(!good.has(n)){for(let d=1;d<=6;d++){const p=n+d;if(p<=100&&good.has(links.get(p)??p)){good.add(n);change=true;break;}}}}
 for(let n=0;n<100;n++)if(!good.has(n)){err('Kotak '+n+' tidak memiliki jalur ke kotak 100.',n);break;}}
 return {ok:errors.length===0,errors,bad:[...bad]};
}
function makeBoard(preset='classic',rng=Math.random,difficulty='medium',extra=false){
 const kind=preset==='random'?({easy:'relax',medium:'classic',hard:'extreme'}[difficulty]||'classic'):preset;
 const spec=C.PRESETS[kind]||C.PRESETS.classic;
 const types=Object.keys(C.TYPES);
 for(let attempt=0;attempt<120;attempt++){
  const occupied=new Set(),links=[],specials=[];
  const add=(kind,index)=>{const free=shuffle(allSquares.filter(n=>!occupied.has(n)),rng),zone=index%4;
   const preferred=free.filter(n=>Math.floor((n-2)/25)===zone);
   for(const from of [...preferred,...free]){const a=grid(from);let choices=free.filter(to=>to!==from&&(kind==='snake'?from-to>=14&&from-to<=48:kind==='ladder'?to-from>=12&&to-from<=48:Math.abs(to-from)>=12));
    if(!choices.length)continue;
    choices.sort((x,y)=>Math.abs(grid(x).col-a.col)-Math.abs(grid(y).col-a.col));
    const to=choices[Math.floor(rng()*Math.min(5,choices.length))];
    occupied.add(from);occupied.add(to);links.push({kind,from,to,...(kind==='snake'?{type:types[index%4]}:{})});return true;}
   return false;};
  let ok=true;for(let i=0;i<spec[1];i++)ok=add('snake',i)&&ok;for(let i=0;i<spec[2];i++)ok=add('ladder',i)&&ok;
  const amount=preset==='random'?Math.max(4,spec[3]):extra?Math.max(6,spec[3]):spec[3];
  if(amount){ok=add('portal',0)&&ok;const kinds=['energy','trap','checkpoint'];const free=shuffle(allSquares.filter(n=>!occupied.has(n)),rng);for(let i=0;i<amount-1;i++){const at=free.shift();if(!at){ok=false;break;}occupied.add(at);specials.push({kind:kinds[i%3],at});}}
  const board={name:(C.PRESETS[preset]||spec)[0],links,specials,preset};
  if(ok&&validBoard(board).ok)return board;
 }
 throw Error('Papan tidak dapat dibuat. Silakan ulangi.');
}
// The fixed classic variant uses a stable seed; other presets remain shuffled.
// Strategy events still follow the configured rules after the game begins.
const layoutSignature=board=>JSON.stringify((board?.links||[]).filter(l=>l.kind==='snake'||l.kind==='ladder').map(l=>[l.kind,l.from,l.to]).sort((a,b)=>a[1]-b[1]));
function presetBoard(name,rng=Math.random,difficulty='medium',extra=false,previous=null){
 if(name==='classic-fixed'){const board=makeBoard('classic',seeded(0x534c2026),'medium',false);board.preset='classic-fixed';board.name='Klasik · Tetap';return board;}
 const old=previous&&layoutSignature(previous);
 for(let i=0;i<20;i++){const board=makeBoard(name,rng,difficulty,extra);if(layoutSignature(board)!==old){if(name!=='random')board.name+=' · Acak';return board;}}
 throw Error('Papan baru belum berhasil diacak. Silakan coba lagi.');
}
function entry(s,text,kind='info',data={}){s.history.push({round:s.round,kind,text,...data});if(s.history.length>350)s.history.shift();}
function stats(){return {turns:0,snakes:0,ladders:0,abilities:0,portal:0,collisions:0,shields:0};}
function createGame(options,players,board,rng=Math.random){
 const v=validBoard(board);if(!v.ok)throw Error(v.errors.join(' '));
 if(players.length<2||players.length>4)throw Error('Pilih 2–4 pemain.');
 const strategy=options.style==='strategy';
 const s={version:C.VERSION,options:clone(options),board:clone(board),initialBoard:clone(board),turn:0,round:1,phase:'ready',winner:null,rolls:[],selected:null,usedAbility:null,history:[],last:null,completed:false,players:players.map((p,i)=>({...p,id:i,pos:0,checkpoint:0,energy:strategy?((i===0&&options.startEnergy!=null?options.startEnergy:(p.character==='collector'?3:0))):0,shield:false,guard:strategy&&p.character==='guardian',freeAdjust:strategy&&p.character==='designer',skip:false,lastTrap:false,status:{restrict:0,poison:0,noenergy:0},stats:stats()}))};
 entry(s,'Pertandingan dimulai. '+(strategy?'Mode Strategi.':'Mode Klasik.'));
 beginTurn(s);return s;
}
function beginTurn(s){
 const p=s.players[s.turn];s.phase='ready';s.rolls=[];s.selected=null;s.usedAbility=null;s.effect={};
 if(s.options.style==='strategy'){
  for(const k of ['restrict','poison','noenergy']){s.effect[k]=p.status[k]>0;if(p.status[k]>0)p.status[k]--;}
  if(!s.effect.noenergy)p.energy=cap(p.energy+1,0,5);
 }
}
function boardLink(s,n){return s.board.links.find(l=>l.from===n&&(l.kind!=='portal'||s.options.style==='strategy'));}
function special(s,n){return s.options.style==='strategy'?s.board.specials.find(x=>x.at===n):undefined;}
function pathFor(pos,dice,end){const path=[];if(pos+dice>100&&end!=='bounce')return path;for(let i=1;i<=dice;i++){let n=pos+i;if(n>100)n=200-n;path.push(n);}return path;}
function preview(s,dice,player=s.players[s.turn]){
 const strat=s.options.style==='strategy',effective=cap(dice-(strat&&s.effect?.poison?1:0),1,6);
 const path=pathFor(player.pos,effective,s.options.end),from=player.pos,landing=path.at(-1)??from;
 let to=landing,kind=path.length?'normal':'overshoot',link=null,blocked=false,checkpoint=player.checkpoint||0;
 if(strat)for(const at of path)if(special(s,at)?.kind==='checkpoint')checkpoint=Math.max(checkpoint,at);
 if(path.length){link=boardLink(s,landing);if(link){kind=link.kind;
  if(kind==='snake'){blocked=strat&&(player.guard||player.shield);if(!blocked)to=Math.max(link.to,checkpoint);}
  else to=link.to;
 }else if(special(s,landing)){kind=special(s,landing).kind;}
 if(landing===100)kind='win';}
 return {from,dice,effective,path,landing,to,kind,link,blocked,checkpoint};
}
function roll(s,rng=Math.random,forced=null){
 if(s.phase!=='ready'||s.winner!==null)throw Error('Dadu belum dapat dilempar.');
 const n=s.options.style==='strategy'&&!s.effect.restrict?2:1;
 s.rolls=Array.from({length:n},(_,i)=>forced&&Number.isInteger(forced[i])?cap(forced[i],1,6):rnd(rng));
 s.phase='choose';s.selected=s.rolls.length===1?0:null;return s.rolls;
}
function choose(s,i){if(s.phase!=='choose'||!Number.isInteger(i)||i<0||i>=s.rolls.length)throw Error('Pilih dadu yang tersedia.');s.selected=i;}
function cost(s,key){const p=s.players[s.turn];return key==='adjust'&&p.freeAdjust?0:C.ABILITIES[key]?.[1]??Infinity;}
function ability(s,key,arg,rng=Math.random){
 if(s.options.style!=='strategy'||s.phase!=='choose'||s.usedAbility||!Object.hasOwn(C.ABILITIES,key))throw Error('Kemampuan tidak tersedia.');
 const p=s.players[s.turn],price=cost(s,key);if(p.energy<price)throw Error('Energi tidak cukup.');
 let msg='';
 if(key==='reroll'){s.rolls=s.rolls.map(()=>rnd(rng));s.selected=s.rolls.length===1?0:null;msg='melempar ulang dadu';}
 if(key==='adjust'){const i=arg?.index??s.selected,d=arg?.delta;if(!Number.isInteger(i)||i<0||i>=s.rolls.length||![1,-1].includes(d)||s.rolls[i]+d<1||s.rolls[i]+d>6)throw Error('Pilih dadu dan perubahan yang valid.');s.rolls[i]+=d;s.selected=i;if(price===0)p.freeAdjust=false;msg='mengatur dadu '+(d>0?'+1':'−1');}
 if(key==='push'){const target=s.players[arg?.target];if(!target||target===p||target.pos===0||target.pos<=target.checkpoint)throw Error('Pilih lawan yang bisa didorong.');const old=target.pos;target.pos=Math.max(target.checkpoint,target.pos-3,0);msg='mendorong '+target.name+' '+old+' → '+target.pos;}
 if(key==='shield'){if(p.shield)throw Error('Perisai sudah aktif.');p.shield=true;msg='mengaktifkan Perisai';}
 p.energy-=price;p.stats.abilities++;s.usedAbility=key;entry(s,p.name+' '+msg+'.','ability',{player:s.turn});return msg;
}
function event(s,rng){
 const options=shuffle(['snake','ladder','energy','trap'],rng);
 for(const key of options){
  if(key==='energy'){s.players.forEach(p=>p.energy=cap(p.energy+2,0,5));entry(s,'Peristiwa: semua pemain +2 energi.','event');return;}
  const forbidden=new Set([1,100,...s.players.map(p=>p.pos)]),b=clone(s.board);
  if(key==='trap'){
   const blocked=new Set([...forbidden,...b.links.flatMap(l=>[l.from,l.to]),...b.specials.map(x=>x.at)]);
   const at=shuffle(allSquares.filter(x=>!blocked.has(x)),rng)[0];if(!at)continue;
   b.specials.push({kind:'trap',at,expiresRound:s.round+5});if(validBoard(b).ok){s.board=b;entry(s,'Peristiwa: jebakan sementara di '+at+' selama 5 ronde.','event');return;}
  }else{
   const old=shuffle(b.links.filter(l=>l.kind===key&&!forbidden.has(l.from)&&!forbidden.has(l.to)),rng)[0];if(!old)continue;
   const blocked=new Set([...forbidden,...b.links.filter(l=>l!==old).flatMap(l=>[l.from,l.to]),...b.specials.map(x=>x.at),old.from,old.to]);
   const free=shuffle(allSquares.filter(x=>!blocked.has(x)),rng);
   for(const from of free){const to=free.find(y=>key==='snake'?from-y>=12&&from-y<=48:y-from>=12&&y-from<=48);if(!to)continue;
    const candidate=clone(b);const item=candidate.links.find(l=>l.from===old.from);item.from=from;item.to=to;if(validBoard(candidate).ok){s.board=candidate;entry(s,'Peristiwa: '+(key==='snake'?'ular':'tangga')+' berpindah ke '+from+' → '+to+'.','event');return;}}
  }
 }
}
function next(s,rng=Math.random){
 const n=s.players.length;
 function advance(){s.turn=(s.turn+1)%n;if(s.turn===0){s.round++;s.board.specials=s.board.specials.filter(x=>!x.expiresRound||x.expiresRound>s.round);if(s.options.style==='strategy'&&s.options.events&&(s.round-1)%5===0)event(s,rng);}}
 advance();for(let i=0;i<n;i++){const p=s.players[s.turn];if(!(s.options.style==='strategy'&&p.skip))break;p.skip=false;entry(s,p.name+' melewati giliran karena jebakan.','trap',{player:s.turn});advance();}beginTurn(s);
}
function resolve(s,rng=Math.random){
 if(s.phase!=='choose'||s.selected===null||s.winner!==null)throw Error('Pilih satu dadu.');
 const i=s.turn,p=s.players[i],strat=s.options.style==='strategy',m=preview(s,s.rolls[s.selected],p),notes=[];
 p.stats.turns++;p.checkpoint=m.checkpoint;p.pos=m.to;
 if(m.kind==='snake'){
  if(m.blocked){if(p.guard){p.guard=false;notes.push('Penjaga menahan gigitan!');}else{p.shield=false;notes.push('Perisai menahan gigitan!');}p.stats.shields++;}
  else{p.stats.snakes++;notes.push('Ular '+m.landing+' → '+m.to);if(strat){const effect=m.link.type;if(effect==='cobra')p.energy=cap(p.energy-1,0,5);if(effect==='python')p.status.restrict=1;if(effect==='krait')p.status.poison=2;if(effect==='viper')p.status.noenergy=2;notes.push(C.TYPES[effect][2]);}}
 }else if(m.kind==='ladder'){p.stats.ladders++;notes.push('Tangga '+m.landing+' → '+m.to);}
 else if(m.kind==='portal'){p.stats.portal++;notes.push('Portal '+m.landing+' → '+m.to);}
 else if(m.kind==='energy'){const add=p.character==='explorer'?3:2;p.energy=cap(p.energy+add,0,5);notes.push('Energi +'+add);}
 else if(m.kind==='trap'){if(!p.lastTrap){p.skip=true;notes.push('Jebakan: lewati giliran berikutnya.');}else notes.push('Jebakan tidak aktif dua kali berturut-turut.');}
 else if(m.kind==='checkpoint')notes.push('Titik aman '+p.checkpoint+' aktif.');
 if(m.kind!=='overshoot')p.lastTrap=m.kind==='trap';
 if(m.kind==='overshoot')notes.push('Harus tepat 100; bidak tetap.');
 if(strat&&s.options.collision&&p.pos>0&&p.pos!==100&&m.path.length){for(const rival of s.players){if(rival!==p&&rival.pos===p.pos){const old=rival.pos;rival.pos=Math.max(rival.checkpoint,old-3,0);p.stats.collisions++;notes.push(rival.name+' terdorong ke '+rival.pos);}}}
 const result={...m,player:i,notes,round:s.round};s.last=result;
 entry(s,p.name+' · dadu '+m.dice+(m.effective!==m.dice?' (efektif '+m.effective+')':'')+' · '+m.from+' → '+m.to+(notes.length?' · '+notes.join(' · '):''),m.kind,{player:i,move:result});
 if(p.pos===100){s.winner=i;s.phase='finished';entry(s,p.name+' menang!','win');}
 else next(s,rng);
 return result;
}
function achieved(s){const p=s.players[s.winner];if(!p)return [];return [p.stats.snakes===0?'Menang tanpa terkena ular':null,p.stats.ladders>=3?'Pendaki ulung':null,p.stats.abilities>=3?'Ahli strategi':null,p.stats.turns<=15?'Kemenangan cepat':null,p.stats.shields>=1?'Selamat dari gigitan':null].filter(Boolean);}
function passedLevel(s,level){if(s.winner!==0)return false;const l=C.LEVELS[level-1];if(!l)return false;const key=l[3],v=l[4];return !key||(key==='ladders'||key==='abilities'?s.players[0].stats[key]>=v:s.players[0].stats[key]<=v);}
const R={clone,rnd,grid,cap,seeded,shuffle,validBoard,makeBoard,presetBoard,layoutSignature,createGame,preview,roll,choose,ability,cost,resolve,event,achieved,passedLevel,pathFor,entry};
root.SLRules=R;if(typeof module!=='undefined')module.exports=R;
})(typeof globalThis!=='undefined'?globalThis:this);
