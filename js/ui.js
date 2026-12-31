'use strict';
(function(root){
const C=root.SLConfig,R=root.SLRules,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const svg=(tag,attrs={},children=[])=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);children.forEach(x=>e.append(x));return e;};
const center=n=>{const {row,col}=R.grid(Math.max(1,n));return {x:col*100+50,y:row*100+54};};
const drawnRoutes=new WeakMap();
function snakePoints(from,to,board){
 const shown=drawnRoutes.get($('board-art'))?.get(from),end=center(to);
 // Strategy events may update state before the old board's move animation ends.
 if(shown&&shown.at(-1).x===end.x&&shown.at(-1).y===end.y)return shown;
 const planned=board&&SLSerpent.planRoutes(board.links,center).get(from);
 if(planned&&planned.at(-1).x===end.x&&planned.at(-1).y===end.y)return planned;
 return SLSerpent.route(center(from),end,100,from%2===0?-1:1);
}
function artFor(art,board,strategy,id='main'){
 art.replaceChildren();const defs=svg('defs'),ladders=svg('g'),bodies=svg('g'),heads=svg('g');art.append(defs,bodies,ladders,heads);const routes=SLSerpent.planRoutes(board.links,center);drawnRoutes.set(art,routes);
 for(const l of board.links){
  if(l.kind==='portal')continue;
  const a=center(l.from),b=center(l.to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  if(l.kind==='ladder'){
   const g=svg('g',{class:'ladder-art',opacity:'.98'}),line=(ax,ay,bx,by,w,c)=>g.append(svg('line',{x1:ax,y1:ay,x2:bx,y2:by,stroke:c,'stroke-width':w,'stroke-linecap':'round'}));
   for(const side of [-1,1]){line(a.x+nx*side*11+3,a.y+ny*side*11+4,b.x+nx*side*11+3,b.y+ny*side*11+4,8,'#45301f40');line(a.x+nx*side*11,a.y+ny*side*11,b.x+nx*side*11,b.y+ny*side*11,8,'#805127');line(a.x+nx*side*11,a.y+ny*side*11,b.x+nx*side*11,b.y+ny*side*11,4.5,'#e5aa62');}
   const rungs=Math.max(3,Math.floor(len/35));for(let i=0;i<=rungs;i++){const t=i/rungs,x=a.x+dx*t,y=a.y+dy*t;line(x-11*nx,y-11*ny,x+11*nx,y+11*ny,6,'#805127');line(x-11*nx,y-11*ny,x+11*nx,y+11*ny,3,'#ffdc9c');}ladders.append(g);continue;
  }
  const type=l.type||'viper',pts=routes.get(l.from);
  const g=SLSerpent.svgBody(pts,type,id+'-grad-'+l.from,defs);
  g.classList.add('snake-body');bodies.append(g);
  const head=svg('g',{class:'snake-head'},[SLSerpent.sprite(type,'bite',SLSerpent.headBox(a,86),{class:'snake-mouth-open'})]);
  heads.append(svg('g',{class:'snake-shape',id:id+'-snake-'+l.from},[head]));
 }
}
function makeGrid(container,board,strategy,interactive=true){
 container.replaceChildren();for(let row=0;row<10;row++){const holder=interactive?create('div','grid-row'):container;if(interactive){holder.setAttribute('role','row');holder.setAttribute('aria-rowindex',row+1);container.append(holder);}for(let col=0;col<10;col++){
  const r=9-row,n=r*10+(r%2?10-col:col+1),e=create('div','cell t'+((row*3+col*2)%5));if(interactive){e.setAttribute('role','gridcell');e.setAttribute('aria-colindex',col+1);e.tabIndex=n===1?0:-1;}e.dataset.square=n;
  const num=create('span','num',n);e.append(num);if(n===100)e.classList.add('finish');if(n===1)e.classList.add('first');
  const l=board.links.find(l=>l.from===n&&(l.kind!=='portal'||strategy)),end=board.links.find(l=>l.to===n&&l.kind==='portal'&&strategy),s=strategy&&board.specials.find(x=>x.at===n);let message='Kotak '+n,marker='';
  if(l){if(l.kind==='snake'){message+=' · '+C.TYPES[l.type][0]+' ke '+l.to+(strategy?' · '+C.TYPES[l.type][2]:'');marker='↓'+l.to;}else if(l.kind==='ladder'){message+=' · Tangga ke '+l.to;marker='↑'+l.to;}else{message+=' · Portal ke '+l.to;marker='✦'+l.to;}}
  else if(end){message+=' · tujuan portal';marker='✧';}else if(s){message+=' · '+C.SPECIAL[s.kind][1]+' · '+C.SPECIAL[s.kind][2];marker=C.SPECIAL[s.kind][0];}
  if(marker)e.append(create('span','effect '+(l?.kind||'special'),marker));e.dataset.detail=message;e.setAttribute('aria-label',message);holder.append(e);
 }}
}
let boardSignature='',visual=[],animations=new Set(),seatCount=2;
let pinnedSquare=null,hoveredSquare=null,focusedSquare=null;
function detail(){
 const cell=hoveredSquare||focusedSquare||pinnedSquare,tip=$('board-tooltip');
 tip.hidden=!cell||!cell.isConnected;$('detail-title').textContent=tip.hidden?'':'Detail kotak '+cell.dataset.square;$('detail-body').textContent=tip.hidden?'':cell.dataset.detail.replace(/^Kotak \d+\s*·?\s*/,'')||'Kotak biasa.';
 for(const e of $('cells').querySelectorAll('.inspected'))e.classList.remove('inspected');
 if(!tip.hidden)cell.classList.add('inspected');
}
function rove(cell,focus=false){const prev=$('cells').querySelector('[tabindex="0"]');if(prev)prev.tabIndex=-1;cell.tabIndex=0;if(focus)cell.focus({preventScroll:true});}
function resetSquareDetails(){pinnedSquare=hoveredSquare=focusedSquare=null;const start=$('cells').querySelector('[data-square="1"]');if(start)rove(start);detail();}
function bindBoard(){
 const grid=$('cells'),square=e=>e.target.closest?.('[data-square]');
 grid.addEventListener('pointermove',e=>{const cell=square(e);if(cell!==hoveredSquare){hoveredSquare=cell;detail();}});
 grid.addEventListener('pointerleave',()=>{hoveredSquare=null;detail();});
 grid.addEventListener('focusin',e=>{const cell=square(e);if(cell){focusedSquare=cell;hoveredSquare=null;rove(cell);detail();}});
 grid.addEventListener('focusout',e=>{if(!grid.contains(e.relatedTarget)){focusedSquare=null;detail();}});
 grid.addEventListener('click',e=>{const cell=square(e);if(cell){pinnedSquare=pinnedSquare===cell?null:cell;rove(cell);detail();}});
 document.addEventListener('click',e=>{if(!grid.contains(e.target)){pinnedSquare=null;hoveredSquare=null;detail();}});
 grid.addEventListener('keydown',e=>{
  const cell=square(e);if(!cell)return;
  if(e.key==='Escape'){e.preventDefault();pinnedSquare=hoveredSquare=focusedSquare=null;detail();return;}
  if(e.key==='Enter'){e.preventDefault();pinnedSquare=pinnedSquare===cell?null:cell;focusedSquare=cell;detail();return;}
  const cells=[...grid.querySelectorAll('.cell')],i=cells.indexOf(cell),row=Math.floor(i/10),col=i%10;
  const jump={ArrowLeft:col>0?i-1:i,ArrowRight:col<9?i+1:i,ArrowUp:row>0?i-10:i,ArrowDown:row<9?i+10:i,Home:row*10,End:row*10+9};
  if(!Object.hasOwn(jump,e.key))return;e.preventDefault();rove(cells[jump[e.key]],true);
 });
}
function board(s){const sig=JSON.stringify([s.board,s.options.style]);if(sig!==boardSignature){const active=document.activeElement?.closest?.('#cells .cell'),n=active?.dataset.square;makeGrid($('cells'),s.board,s.options.style==='strategy');artFor($('board-art'),s.board,s.options.style==='strategy');boardSignature=sig;resetSquareDetails();if(n){const next=$('cells').querySelector('[data-square="'+n+'"]');if(next)rove(next,true);}}}
function avatar(p,i){const e=create('span','avatar',C.ANIMALS[p.animal]?.[0]||String(i+1));e.style.setProperty('--player',p.color||C.COLORS[i]);e.title=C.ANIMALS[p.animal]?.[1]||p.name;return e;}
function tokenPos(n,i){return SLBoardVisual.tokenLayout(R.grid,n,i,visual);}
function positionPiece(i,n,coords){const el=$('piece-'+i);if(!el)return;el.hidden=!n&&!coords;if(n||coords){const layout=tokenPos(n||1,i),p=coords?SLBoardVisual.clampPoint(coords):layout;el.style.setProperty('--piece-size',layout.diameter/10+'%');el.style.setProperty('--piece-font',layout.diameter*.68/10+'cqw');el.style.left=p.x/10+'%';el.style.top=p.y/10+'%';}}
function updateOccupancy(){const counts={};for(const at of visual)if(at)counts[at]=(counts[at]||0)+1;for(const e of $('cells').querySelectorAll('.cell'))e.dataset.occupants=counts[e.dataset.square]||0;}
function setPiece(i,n,coords){const old=visual[i];visual[i]=n;visual.forEach((at,j)=>{if(j===i)positionPiece(j,at,coords);else if(at===old||at===n)positionPiece(j,at);});updateOccupancy();}
function pieces(s,positions=s.players.map(p=>p.pos)){
 seatCount=s.players.length;visual=positions.slice();const layer=$('pieces'),dock=$('start-dock');dock.replaceChildren(create('b','', 'MULAI'));
 if(layer.children.length!==s.players.length){layer.replaceChildren();for(const p of s.players){const e=create('div','piece');e.id='piece-'+p.id;layer.append(e);}}
 for(const p of s.players){const e=$('piece-'+p.id);e.style.setProperty('--player',p.color);e.dataset.shape=C.SHAPES[p.id];e.dataset.seat=String(p.id+1);e.textContent=C.ANIMALS[p.animal]?.[0]||String(p.id+1);e.title='Pemain '+(p.id+1)+' · '+p.name;e.setAttribute('aria-label',e.title+' · Kotak '+positions[p.id]);e.classList.toggle('active',p.id===s.turn&&s.winner===null);positionPiece(p.id,positions[p.id]);if(!positions[p.id]){const a=avatar(p,p.id);a.dataset.seat=String(p.id+1);dock.append(a);}}updateOccupancy();
}
function players(s){const root=$('players');root.replaceChildren();for(const p of s.players){const e=create('div','player-entry'+(s.turn===p.id&&s.winner===null?' active':''));e.style.setProperty('--player',p.color);e.append(avatar(p,p.id));const info=create('div','player-info');info.append(create('strong','',p.name),create('small','', (p.ai?'Komputer · ':'')+C.ANIMALS[p.animal]?.[1]));if(s.options.style==='strategy'){
  const cls=C.CHARACTERS[p.character]||['Karakter',''];const identity=create('div','strategy-identity',cls[0]+' · Energi '+p.energy+'/5');identity.title=cls[1];info.append(identity);const tags=create('div','state-tags');if(p.guard)tags.append(create('span','','Penjaga'));if(p.shield)tags.append(create('span','','Perisai'));if(p.checkpoint)tags.append(create('span','','⚑ '+p.checkpoint));if(p.skip)tags.append(create('span','','Jebakan'));for(const [k,v] of Object.entries(p.status))if(v)tags.append(create('span','',({restrict:'Lilitan',poison:'Racun',noenergy:'Lemah'}[k])+' '+v));info.append(tags);
 }e.append(info,create('span','position',p.pos));root.append(e);}}
function history(s){const root=$('history');root.replaceChildren();for(const h of s.history.slice(-90).reverse()){const li=create('li',h.kind);li.append(create('small','','Ronde '+h.round),create('span','',h.text));root.append(li);}}
const face=n=>String(n);
function diceIcon(n){const dots={1:[[21,21]],2:[[11,11],[31,31]],3:[[11,11],[21,21],[31,31]],4:[[11,11],[31,11],[11,31],[31,31]],5:[[11,11],[31,11],[21,21],[11,31],[31,31]],6:[[11,10],[31,10],[11,21],[31,21],[11,32],[31,32]]};
 return svg('svg',{viewBox:'0 0 42 42',class:'dice-icon','aria-hidden':'true',focusable:'false'},[svg('rect',{x:2,y:2,width:38,height:38,rx:8,fill:'#fffdf5',stroke:'#315c4f','stroke-width':2}),...(dots[n]||dots[1]).map(([cx,cy])=>svg('circle',{cx,cy,r:3.4,fill:'#214d40'}))]);}
function previewText(m,strategy){if(m.kind==='snake')return m.blocked?'🛡 '+m.to:'↓ '+m.to+(strategy?' · '+({cobra:'−1⚡',python:'1 dadu',krait:'−1🎲',viper:'0⚡'}[m.link.type]||''):'');if(m.kind==='ladder')return '↑ '+m.to;if(m.kind==='portal')return '✦ '+m.to;if(m.kind==='overshoot')return 'Tetap '+m.to;if(C.SPECIAL[m.kind])return C.SPECIAL[m.kind][0]+' '+m.to;return '→ '+m.to;}
function renderControls(s,flags){
 const active=document.activeElement,focusedDie=active?.dataset.die,focusedPower=active?.dataset.power,focusedDelta=active?.dataset.delta,focusedControl=active&&$('controls').contains(active)&&active.matches(':focus-visible');
 const p=s.players[s.turn],locked=flags.busy||flags.paused||p.ai||s.winner!==null;
 $('roll-btn').hidden=s.phase==='choose';$('roll-btn').disabled=locked||s.phase!=='ready';$('roll-btn').textContent=flags.busy?'Sedang bergerak…':p.ai?'Komputer bermain…':'Lempar Dadu';
 $('resolve-btn').hidden=s.phase!=='choose'||s.options.style==='classic';$('resolve-btn').disabled=locked||s.selected===null;
 $('resolve-btn').textContent=flags.busy?'Tunggu…':'Jalankan';
 const dice=$('dice');dice.replaceChildren();document.querySelectorAll('#cells .target').forEach(e=>e.classList.remove('target','alt'));
 const rolls=s.phase==='choose'?s.rolls:[s.last?.dice||1];
 rolls.forEach((d,i)=>{const b=create('button','die');b.type='button';b.dataset.die=i;b.setAttribute('aria-pressed',String(s.selected===i&&s.phase==='choose'));b.disabled=locked||s.phase!=='choose';b.setAttribute('aria-label','Dadu '+(i+1)+': '+d);b.setAttribute('aria-keyshortcuts',String(i+1));b.append(diceIcon(d));
 if(s.phase==='choose'&&s.options.style==='strategy'){const m=R.preview(s,d);b.append(create('small','',previewText(m,s.options.style==='strategy')));b.title=m.kind==='snake'&&s.options.style==='strategy'?C.TYPES[m.link.type][2]:previewText(m,s.options.style==='strategy');const cell=$('cells').querySelector('[data-square="'+m.to+'"]');if(cell){cell.classList.add('target');if(i===1)cell.classList.add('alt');}}dice.append(b);});
 const powers=$('ability-row');powers.replaceChildren();powers.hidden=s.options.style!=='strategy'||s.phase!=='choose';
 if(!powers.hidden){for(const [key,[name,c]] of Object.entries(C.ABILITIES)){
  const cost=R.cost(s,key),disabled=locked||!!s.usedAbility||p.energy<cost;
  if(key==='adjust'){for(const delta of [-1,1]){const b=create('button','subtle','Atur '+(delta>0?'+1':'−1')+' · '+cost+'⚡');b.type='button';b.dataset.power=key;b.dataset.delta=delta;b.disabled=disabled||s.selected===null||s.rolls[s.selected]+delta<1||s.rolls[s.selected]+delta>6;powers.append(b);}}
  else{const b=create('button','subtle',name+' · '+cost+'⚡');b.type='button';b.dataset.power=key;b.disabled=disabled||(key==='shield'&&p.shield)||(key==='push'&&!s.players.some(x=>x.id!==p.id&&x.pos>x.checkpoint));powers.append(b);}
 }if(s.usedAbility)powers.append(create('span','muted','Kemampuan terpakai')); }
 $('pause-btn').textContent=flags.paused?'Lanjutkan':'Jeda';$('speed-btn').textContent=flags.busy?'Lewati animasi':'Kecepatan animasi: '+({fast:'Cepat',normal:'Normal',slow:'Lambat'}[flags.speed]||'Normal');$('shortcut-hint').textContent=s.options.style==='strategy'?'Spasi: lempar/jalankan · 1/2: pilih dadu · Tab/panah: papan':'Spasi: lempar dadu · Tab/panah: papan';
 const strategy=s.options.style==='strategy';$('ability-hint').hidden=!strategy;$('ability-hint').textContent= strategy?(s.phase==='choose'?'Saat memilih dadu: gunakan maksimal 1 kemampuan sesuai energi.':'Sebelum lempar: efek kelas otomatis. Kemampuan aktif saat memilih dadu.'):'';
 $('energy-hint').hidden=!strategy;$('energy-hint').textContent=strategy?'Energi: Pengumpul mulai +3; setiap awal giliran +1 (kecuali efek ular).'+(s.options.startEnergy!=null?' Level ini memberi energi awal '+s.options.startEnergy+' kepada Pemain 1.':''):'';
 if(focusedControl){let next=focusedDie!=null?dice.querySelector('[data-die="'+focusedDie+'"]'):focusedPower?Array.from(powers.querySelectorAll('[data-power]')).find(b=>b.dataset.power===focusedPower&&b.dataset.delta===focusedDelta):active;
  if(!next?.isConnected||next.hidden||next.disabled||next.closest('[hidden]'))next=[$('roll-btn'),...dice.querySelectorAll('button'),$('resolve-btn')].find(e=>!e.hidden&&!e.disabled)||$('cells').querySelector('[tabindex="0"]');
  next?.focus({preventScroll:true});
 }
}
function render(s,flags,positions){board(s);pieces(s,positions);players(s);history(s);renderControls(s,flags);$('round-label').textContent='Ronde '+s.round;$('board-name').textContent='Papan: '+(s.board.preset==='custom'||s.options.preset==='custom'?s.board.name:s.options.preset==='classic-fixed'?'Klasik · Tetap':s.board.name.includes('Acak')?s.board.name:s.board.name+' · Acak');$('style-label').textContent='10 × 10 · Aturan: '+(s.options.style==='strategy'?'Strategi':'Klasik');$('turn-pill').textContent=s.winner!==null?s.players[s.winner].name+' menang':s.players[s.turn].name+' · giliran';$('game-status').textContent=s.winner!==null?'Pertandingan selesai.':s.phase==='choose'?(s.options.style==='strategy'?'Pilih dadu dan kemampuan.':'Bidak bergerak otomatis.'):s.players[s.turn].name+' mendapat giliran.';$('turn-notice').textContent=flags.notice||(s.phase==='choose'&&s.options.style==='strategy'&&!s.players[s.turn].ai?'Pilih dadu untuk giliranmu.':s.history.at(-1)?.text||'Lempar dadu');}
function animatePiece(i,from,to,ms){const e=$('piece-'+i);if(!e)return Promise.resolve();const a=tokenPos(from||1,i),b=tokenPos(to,i);e.hidden=false;e.classList.add('jumping');setPiece(i,to);if(ms<=0||!e.animate){e.classList.remove('jumping');return Promise.resolve();}const anim=e.animate([{left:a.x/10+'%',top:a.y/10+'%',transform:'translate(-50%,-50%) scale(1)'},{left:(a.x+b.x)/20+'%',top:(a.y+b.y)/20+'%',transform:'translate(-50%,-50%) scale(1.07)'},{left:b.x/10+'%',top:b.y/10+'%',transform:'translate(-50%,-50%) scale(1)'}],{duration:ms,easing:'ease-in-out'});animations.add(anim);return anim.finished.catch(()=>{}).finally(()=>{animations.delete(anim);e.classList.remove('jumping');});}
function animateCoords(i,coords,ms){const e=$('piece-'+i);if(!e)return Promise.resolve();e.hidden=false;e.classList.add('jumping');const last=coords.at(-1);setPiece(i,visual[i]||1,last);if(ms<=0||!e.animate)return Promise.resolve();const anim=e.animate(coords.map(raw=>{const p=SLBoardVisual.clampPoint(raw);return {left:p.x/10+'%',top:p.y/10+'%',transform:'translate(-50%,-50%) scale(.92)'};}),{duration:ms,easing:'linear'});animations.add(anim);return anim.finished.catch(()=>{}).finally(()=>{animations.delete(anim);e.classList.remove('jumping');});}
function pauseAnimations(paused){animations.forEach(a=>paused?a.pause():a.play());}
function skipAnimations(){animations.forEach(a=>a.finish());}
function biteText(text,at){const e=$('bite-text');e.hidden=!text;if(text){const p=center(at);e.style.left=p.x/10+'%';e.style.top=p.y/10+'%';e.textContent=text;}}
function mini(){const el=$('mini-board');const cells=create('div','cells'),art=svg('svg',{viewBox:'0 0 1000 1000',style:'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'});const b=R.presetBoard('classic',Math.random,'medium');el.append(cells,art);makeGrid(cells,b,false,false);artFor(art,b,false,'mini');}
root.SLUI={$,create,svg,center,tokenPos,avatar,board,makeGrid,artFor,render,renderControls,pieces,players,history,setPiece,animatePiece,animateCoords,pauseAnimations,skipAnimations,biteText,snakePoints,mini,face,diceIcon,bindBoard,resetSquareDetails};
})(globalThis);
