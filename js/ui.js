'use strict';
(function(root){
const C=root.SLConfig,R=root.SLRules,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const svg=(tag,attrs={},children=[])=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);children.forEach(x=>e.append(x));return e;};
const center=n=>{const {row,col}=R.grid(Math.max(1,n));return {x:col*100+50,y:row*100+54};};
function snakePoints(from,to){const a=center(from),b=center(to),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
 return Array.from({length:81},(_,i)=>{const t=i/80,w=Math.sin(t*Math.PI*2*(l>300?2.1:1.4))*Math.sin(Math.PI*t)**.75*Math.min(40,l*.16);return {x:a.x+dx*t+nx*w,y:a.y+dy*t+ny*w};});}
function artFor(art,board,strategy,id='main'){
 art.replaceChildren();const defs=svg('defs');art.append(defs);
 for(const l of board.links){
  if(l.kind==='portal')continue;
  const a=center(l.from),b=center(l.to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  if(l.kind==='ladder'){
   const g=svg('g',{class:'ladder-art',opacity:'.95'}),line=(ax,ay,bx,by,w,c)=>g.append(svg('line',{x1:ax,y1:ay,x2:bx,y2:by,stroke:c,'stroke-width':w,'stroke-linecap':'round'}));
   for(const side of [-1,1]){line(a.x+nx*side*14+3,a.y+ny*side*14+4,b.x+nx*side*14+3,b.y+ny*side*14+4,11,'#45301f55');line(a.x+nx*side*14,a.y+ny*side*14,b.x+nx*side*14,b.y+ny*side*14,10,'#805127');line(a.x+nx*side*14,a.y+ny*side*14,b.x+nx*side*14,b.y+ny*side*14,6,'#e5aa62');}
   const rungs=Math.max(3,Math.floor(len/35));for(let i=0;i<=rungs;i++){const t=i/rungs,x=a.x+dx*t,y=a.y+dy*t;line(x-14*nx,y-14*ny,x+14*nx,y+14*ny,7,'#805127');line(x-14*nx,y-14*ny,x+14*nx,y+14*ny,4,'#ffdc9c');}art.append(g);continue;
  }
  const type=l.type||'viper',col=C.TYPES[type][1],pts=snakePoints(l.from,l.to),g=svg('g',{class:'snake-shape',id:id+'-snake-'+l.from}),gradId=id+'-grad-'+l.from;
  const gradient=svg('linearGradient',{id:gradId,x1:'0%',y1:'0%',x2:'100%',y2:'100%'},[svg('stop',{offset:'0%','stop-color':col}),svg('stop',{offset:'45%','stop-color':'#f5e4ae'}),svg('stop',{offset:'56%','stop-color':col}),svg('stop',{offset:'100%','stop-color':col})]);defs.append(gradient);
  const normals=pts.map((p,i)=>{const prev=pts[Math.max(0,i-1)],next=pts[Math.min(80,i+1)],x=next.x-prev.x,y=next.y-prev.y,n=Math.hypot(x,y)||1;return {x:-y/n,y:x/n};});
  const width=i=>(type==='python'?21:17)*(1-i/80)**.8+1;
  const edges=pts.map((p,i)=>[p.x+normals[i].x*width(i),p.y+normals[i].y*width(i)]).concat(pts.map((p,i)=>[p.x-normals[i].x*width(i),p.y-normals[i].y*width(i)]).reverse());
  const shape='M'+edges.map((p,i)=>(i?'L':'')+p.join(',')).join(' ')+'Z';
  g.append(svg('path',{d:shape,fill:'#193326',opacity:'.25',transform:'translate(3 5)'}),svg('path',{d:shape,fill:'url(#'+gradId+')',stroke:'#273b31','stroke-width':3,opacity:'.91'}));
  for(let i=8;i<72;i+=6){const p=pts[i],n=normals[i],w=width(i)*.66;
   if(type==='krait')g.append(svg('line',{x1:p.x-n.x*w,y1:p.y-n.y*w,x2:p.x+n.x*w,y2:p.y+n.y*w,stroke:'#fff8e4','stroke-width':Math.max(2,w*.65),'stroke-linecap':'round',opacity:'.85'}));
   else {g.append(svg('ellipse',{cx:p.x,cy:p.y,rx:Math.max(1,w*.45),ry:Math.max(1,w*.35),fill:type==='python'?'#80502d':'#224f3b',opacity:'.5'}));g.append(svg('circle',{cx:p.x-n.x*w*.5,cy:p.y-n.y*w*.5,r:Math.max(1,w*.25),fill:'#fff7d1',opacity:'.5'}));}}
  // Two independently animated PNG layers.
  const x=Math.max(0,Math.min(920,a.x-48)),y=Math.max(0,Math.min(943,a.y-38));
  const head=svg('g',{class:'snake-head'},[svg('image',{href:'assets/images/'+type+'-jaw.png',x,y,width:90,height:63,class:'snake-jaw'}),svg('image',{href:'assets/images/'+type+'-head.png',x,y,width:90,height:63})]);g.append(head);art.append(g);
 }
}
function makeGrid(container,board,strategy,interactive=true){
 container.replaceChildren();for(let row=0;row<10;row++)for(let col=0;col<10;col++){
  const r=9-row,n=r*10+(r%2?10-col:col+1),e=create(interactive?'button':'div','cell t'+((row*3+col*2)%5));if(interactive)e.type='button';e.dataset.square=n;
  const num=create('span','num',n);e.append(num);if(n===100)e.classList.add('finish');if(n===1)e.classList.add('first');
  const l=board.links.find(l=>l.from===n&&(l.kind!=='portal'||strategy)),end=board.links.find(l=>l.to===n&&l.kind==='portal'&&strategy),s=strategy&&board.specials.find(x=>x.at===n);let message='Kotak '+n,marker='';
  if(l){if(l.kind==='snake'){message+=' · '+C.TYPES[l.type][0]+' ke '+l.to+(strategy?' · '+C.TYPES[l.type][2]:'');marker='↓'+l.to;}else if(l.kind==='ladder'){message+=' · Tangga ke '+l.to;marker='↑'+l.to;}else{message+=' · Portal ke '+l.to;marker='✦'+l.to;}}
  else if(end){message+=' · tujuan portal';marker='✧';}else if(s){message+=' · '+C.SPECIAL[s.kind][1]+' · '+C.SPECIAL[s.kind][2];marker=C.SPECIAL[s.kind][0];}
  if(marker)e.append(create('span','effect',marker));e.title=message;e.setAttribute('aria-label',message);container.append(e);
 }
}
let boardSignature='',visual=[],animations=new Set();
function board(s){const sig=JSON.stringify([s.board,s.options.style]);if(sig!==boardSignature){makeGrid($('cells'),s.board,s.options.style==='strategy');artFor($('board-art'),s.board,s.options.style==='strategy');boardSignature=sig;}}
function avatar(p,i){const e=create('span','avatar',C.ANIMALS[p.animal]?.[0]||String(i+1));e.style.setProperty('--player',p.color||C.COLORS[i]);e.title=C.ANIMALS[p.animal]?.[1]||p.name;return e;}
function tokenPos(n,i,count=4){const a=center(n),dx=[-22,22,-22,22][i],dy=[-15,-15,26,26][i];return {x:a.x+dx,y:a.y+dy};}
function setPiece(i,n,coords){const el=$('piece-'+i);if(!el)return;el.hidden=!n&&!coords;if(n||coords){const p=coords||tokenPos(n,i);el.style.left=p.x/10+'%';el.style.top=p.y/10+'%';}visual[i]=n;}
function pieces(s,positions=s.players.map(p=>p.pos)){
 const layer=$('pieces'),dock=$('start-dock');dock.replaceChildren(create('b','', 'MULAI'));
 if(layer.children.length!==s.players.length){layer.replaceChildren();for(const p of s.players){const e=create('div','piece');e.id='piece-'+p.id;layer.append(e);}}
 for(const p of s.players){const e=$('piece-'+p.id);e.style.setProperty('--player',p.color);e.dataset.shape=C.SHAPES[p.id];e.textContent=C.ANIMALS[p.animal]?.[0]||String(p.id+1);e.title=p.name;e.classList.toggle('active',p.id===s.turn&&s.winner===null);setPiece(p.id,positions[p.id]);if(!positions[p.id])dock.append(avatar(p,p.id));}
}
function players(s){const root=$('players');root.replaceChildren();for(const p of s.players){const e=create('div','player-entry'+(s.turn===p.id&&s.winner===null?' active':''));e.style.setProperty('--player',p.color);e.append(avatar(p,p.id));const info=create('div','player-info');info.append(create('strong','',p.name),create('small','', (p.ai?'AI · ':'')+C.ANIMALS[p.animal]?.[1]));if(s.options.style==='strategy'){
  info.append(create('div','energy','⚡'.repeat(p.energy)+'·'.repeat(5-p.energy)+' '+p.energy+'/5'));const tags=create('div','state-tags');if(p.guard)tags.append(create('span','','Penjaga'));if(p.shield)tags.append(create('span','','Perisai'));if(p.checkpoint)tags.append(create('span','','⚑ '+p.checkpoint));if(p.skip)tags.append(create('span','','Jebakan'));for(const [k,v] of Object.entries(p.status))if(v)tags.append(create('span','',({restrict:'Lilitan',poison:'Racun',noenergy:'Lemah'}[k])+' '+v));info.append(tags);
 }e.append(info,create('span','position',p.pos));root.append(e);}}
function history(s){const root=$('history');root.replaceChildren();for(const h of s.history.slice(-90).reverse()){const li=create('li',h.kind);li.append(create('small','','Ronde '+h.round),create('span','',h.text));root.append(li);}}
const face=n=>['','⚀','⚁','⚂','⚃','⚄','⚅'][n]||'⚀';
function previewText(m,strategy){if(m.kind==='snake')return m.blocked?'🛡 '+m.to:'↓ '+m.to+(strategy?' · '+({cobra:'−1⚡',python:'1 dadu',krait:'−1🎲',viper:'0⚡'}[m.link.type]||''):'');if(m.kind==='ladder')return '↑ '+m.to;if(m.kind==='portal')return '✦ '+m.to;if(m.kind==='overshoot')return 'Tetap '+m.to;if(C.SPECIAL[m.kind])return C.SPECIAL[m.kind][0]+' '+m.to;return '→ '+m.to;}
function renderControls(s,flags){
 const p=s.players[s.turn],locked=flags.busy||flags.paused||p.ai||s.winner!==null;
 $('roll-btn').hidden=s.phase==='choose';$('roll-btn').disabled=locked||s.phase!=='ready';$('roll-btn').textContent=flags.busy?'Sedang bergerak…':p.ai?'AI bermain…':'⚄ Roll Dice';
 $('resolve-btn').hidden=s.phase!=='choose';$('resolve-btn').disabled=locked||s.selected===null;
 $('resolve-btn').textContent=flags.busy?'Tunggu…':'Jalankan';
 const dice=$('dice');dice.replaceChildren();document.querySelectorAll('#cells .target').forEach(e=>e.classList.remove('target','alt'));
 const rolls=s.phase==='choose'?s.rolls:[s.last?.dice||1];
 rolls.forEach((d,i)=>{const b=create('button','die');b.type='button';b.dataset.die=i;b.setAttribute('aria-pressed',String(s.selected===i&&s.phase==='choose'));b.disabled=locked||s.phase!=='choose';b.append(create('span','',face(d)));
 if(s.phase==='choose'){const m=R.preview(s,d);b.append(create('small','',previewText(m,s.options.style==='strategy')));b.title=m.kind==='snake'&&s.options.style==='strategy'?C.TYPES[m.link.type][2]:previewText(m,s.options.style==='strategy');const cell=$('cells').querySelector('[data-square="'+m.to+'"]');if(cell){cell.classList.add('target');if(i===1)cell.classList.add('alt');}}dice.append(b);});
 const powers=$('ability-row');powers.replaceChildren();powers.hidden=s.options.style!=='strategy'||s.phase!=='choose';
 if(!powers.hidden){for(const [key,[name,c]] of Object.entries(C.ABILITIES)){
  const cost=R.cost(s,key),disabled=locked||!!s.usedAbility||p.energy<cost;
  if(key==='adjust'){for(const delta of [-1,1]){const b=create('button','subtle','Atur '+(delta>0?'+1':'−1')+' · '+cost+'⚡');b.type='button';b.dataset.power=key;b.dataset.delta=delta;b.disabled=disabled||s.selected===null||s.rolls[s.selected]+delta<1||s.rolls[s.selected]+delta>6;powers.append(b);}}
  else{const b=create('button','subtle',name+' · '+cost+'⚡');b.type='button';b.dataset.power=key;b.disabled=disabled||(key==='shield'&&p.shield)||(key==='push'&&!s.players.some(x=>x.id!==p.id&&x.pos>x.checkpoint));powers.append(b);}
 }if(s.usedAbility)powers.append(create('span','muted','Kemampuan terpakai')); }
 $('pause-btn').textContent=flags.paused?'▶ Resume':'Ⅱ Pause';$('speed-btn').textContent=flags.busy?'⏭ Lewati animasi':'⚡ '+(flags.fast?'Normal':'Percepat');
}
function render(s,flags,positions){board(s);pieces(s,positions);players(s);history(s);renderControls(s,flags);$('round-label').textContent='Ronde '+s.round;$('board-name').textContent='Papan '+s.board.name;$('style-label').textContent='10 × 10 · '+(s.options.style==='strategy'?'Strategi':'Klasik');$('turn-pill').textContent=s.winner!==null?s.players[s.winner].name+' menang':s.players[s.turn].name+' · giliran';$('game-status').textContent=s.winner!==null?'Pertandingan selesai.':s.phase==='choose'?'Pilih dadu dan kemampuan.':s.players[s.turn].name+' mendapat giliran.';$('turn-notice').textContent=flags.notice|| (s.history.at(-1)?.text||'Lempar dadu');}
function animatePiece(i,from,to,ms){const e=$('piece-'+i);if(!e)return Promise.resolve();const a=tokenPos(from||1,i),b=tokenPos(to,i);e.hidden=false;e.classList.add('jumping');setPiece(i,to);if(ms<=0||!e.animate){e.classList.remove('jumping');return Promise.resolve();}const anim=e.animate([{left:a.x/10+'%',top:a.y/10+'%',transform:'translate(-50%,-50%) scale(1)'},{left:(a.x+b.x)/20+'%',top:(a.y+b.y)/20+'%',transform:'translate(-50%,-93%) scale(1.12)'},{left:b.x/10+'%',top:b.y/10+'%',transform:'translate(-50%,-50%) scale(.96)'}],{duration:ms,easing:'ease-in-out'});animations.add(anim);return anim.finished.catch(()=>{}).finally(()=>{animations.delete(anim);e.classList.remove('jumping');});}
function animateCoords(i,coords,ms){const e=$('piece-'+i);if(!e)return Promise.resolve();e.hidden=false;e.classList.add('jumping');const last=coords.at(-1);setPiece(i,visual[i]||1,last);if(ms<=0||!e.animate)return Promise.resolve();const anim=e.animate(coords.map(p=>({left:p.x/10+'%',top:p.y/10+'%',transform:'translate(-50%,-50%) scale(.92)'})),{duration:ms,easing:'linear'});animations.add(anim);return anim.finished.catch(()=>{}).finally(()=>{animations.delete(anim);e.classList.remove('jumping');});}
function pauseAnimations(paused){animations.forEach(a=>paused?a.pause():a.play());}
function skipAnimations(){animations.forEach(a=>a.finish());}
function biteText(text,at){const e=$('bite-text');e.hidden=!text;if(text){const p=center(at);e.style.left=p.x/10+'%';e.style.top=p.y/10+'%';e.textContent=text;}}
function mini(){const el=$('mini-board');const cells=create('div','cells'),art=svg('svg',{viewBox:'0 0 1000 1000',style:'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'});const b=R.presetBoard('classic',Math.random,'medium');el.append(cells,art);makeGrid(cells,b,false,false);artFor(art,b,false,'mini');}
root.SLUI={$,create,svg,center,tokenPos,avatar,board,makeGrid,artFor,render,renderControls,pieces,players,history,setPiece,animatePiece,animateCoords,pauseAnimations,skipAnimations,biteText,snakePoints,mini,face};
})(globalThis);
