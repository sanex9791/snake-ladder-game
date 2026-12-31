'use strict';
/* Shared snake silhouette and non-graphic bite animation. The engine determines
 * the final square; these drawing functions never change rules or room state. */
(function(root){
const NS='http://www.w3.org/2000/svg';
const PALETTES={
 cobra:{edge:'#48246c',back:'#9753ce',light:'#d1a0fc',patch:'#6d359d',belly:'#f9e5b1'},
 python:{edge:'#784012',back:'#e6a13c',light:'#ffdc8e',patch:'#a66a23',belly:'#ffe6ae'},
 krait:{edge:'#10192c',back:'#26344e',light:'#536482',patch:'#142037',belly:'#e9d3a0',band:'#e4d6ae'},
 viper:{edge:'#245a19',back:'#75c532',light:'#c2ef6b',patch:'#3b8b26',belly:'#f8e6ae'}
};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const PI=Math.PI;
function route(a,b,steps=100,flip=1,size=1000,options={}){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
 const cycles=options.cycles??(len>540?1.55:len>280?1.12:0.92),amplitude=Math.min(78,len*.20)*(options.wave??1),bow=options.bow??0;
 return Array.from({length:steps+1},(_,i)=>{
  if(i===0)return {...a};if(i===steps)return {...b};
  const t=i/steps,x=a.x+dx*t,y=a.y+dy*t;
  let w=(flip*Math.sin(t*2*PI*cycles)*amplitude+bow)*Math.sin(PI*t)**.8;
  // Constrain the body away from board edges without changing either endpoint.
  const limit=(p,n)=>Math.abs(n)<.0001?Infinity:n*w>0?(size-33-p)/Math.abs(n):(p-33)/Math.abs(n);
  w=Math.sign(w)*Math.min(Math.abs(w),Math.max(0,limit(x,nx)),Math.max(0,limit(y,ny)));
  return {x:x+nx*w,y:y+ny*w};
 });
}
// Route all snakes together, so nearby snakes do not merge into one shape.
// Exact rule endpoints are immutable. Candidate curves only change illustration.
const routeCache=new Map();
function pointSegmentSquared(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,v=dx*dx+dy*dy;
 const t=v?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/v,0,1):0;
 return (p.x-a.x-dx*t)**2+(p.y-a.y-dy*t)**2;
}
function pointSquared(a,b){return (a.x-b.x)**2+(a.y-b.y)**2;}
function penalty(d2,r){return d2>=r*r?0:(1-Math.sqrt(d2)/r)**2;}
// A small grid detour is only needed for remaining crossings in dense layouts.
// It follows free channels around the other illustrations, then smooths the
// corners and re-samples the curve. No gameplay positions are changed.
function detourRoute(link,snakes,ladders,chosen){
 const step=20,n=50,ox=link.a.x%step,oy=link.a.y%step;
 const at=i=>({x:ox+(i%n)*step,y:oy+Math.floor(i/n)*step});
 const index=p=>Math.round((p.y-oy)/step)*n+Math.round((p.x-ox)/step);
 const start=index(link.a),goal=index(link.b),count=n*n;
 const dist=new Float64Array(count).fill(Infinity),previous=new Int32Array(count).fill(-1),weights=new Float64Array(count).fill(-1);
 const obstacles=[...chosen].filter(([from])=>from!==link.from).map(([,c])=>c.samples);
 function weight(i){
  if(weights[i]>=0)return weights[i];const p=at(i);
  if(p.x<27||p.x>973||p.y<27||p.y>973)return 1e6;
  let cost=1;
  for(const samples of obstacles){
   let d=Infinity;for(let j=1;j<samples.length;j++)d=Math.min(d,pointSegmentSquared(p,samples[j-1],samples[j]));
   cost+=30*penalty(d,48)+100*penalty(d,30);
  }
  for(const s of snakes)if(s.from!==link.from){
   cost+=65*penalty(pointSquared(p,{x:s.a.x,y:s.a.y-13}),63);
   cost+=70*penalty(pointSquared(p,s.b),39);
  }
  for(const l of ladders)cost+=6*penalty(pointSegmentSquared(p,l.a,l.b),43);
  return weights[i]=cost;
 }
 const heap=[];
 function push(value){let i=heap.length;heap.push(value);while(i>0){const p=(i-1)>>1;if(heap[p][1]<=value[1])break;heap[i]=heap[p];i=p;}heap[i]=value;}
 function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;}heap[i]=last;}return first;}
 const h=i=>Math.sqrt(pointSquared(at(i),link.b))/step;
 const closed=new Uint8Array(count);dist[start]=0;push([start,h(start)]);
 while(heap.length){
  const [i]=pop();if(closed[i])continue;closed[i]=1;if(i===goal)break;
  const row=Math.floor(i/n),col=i%n;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy||row+dy<0||row+dy>=n||col+dx<0||col+dx>=n)continue;
   const j=(row+dy)*n+col+dx;if(closed[j])continue;
   const w=weight(j);if(w>=1e6)continue;
   const d=dist[i]+Math.hypot(dx,dy)*(weight(i)+w)/2;
   if(d<dist[j]){dist[j]=d;previous[j]=i;push([j,d+h(j)]);}
  }
 }
 if(!closed[goal])return null;
 let path=[];for(let i=goal;i!==-1;i=previous[i])path.push(at(i));path.reverse();path[0]=link.a;path[path.length-1]=link.b;
 // Remove collinear grid nodes and round corners while preserving endpoints.
 path=path.filter((p,i)=>i===0||i===path.length-1||Math.abs((p.x-path[i-1].x)*(path[i+1].y-p.y)-(p.y-path[i-1].y)*(path[i+1].x-p.x))>1e-6);
 for(let k=0;k<2;k++){const smooth=[path[0]];for(let i=1;i<path.length;i++){smooth.push(blend(path[i-1],path[i],.23),blend(path[i-1],path[i],.77));}smooth.push(path.at(-1));path=smooth;}
 const lengths=[0];for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+Math.sqrt(pointSquared(path[i],path[i-1])));
 const total=lengths.at(-1);if(total>Math.sqrt(pointSquared(link.a,link.b))*2.8)return null;
 let j=1;return Array.from({length:101},(_,i)=>{if(i===0)return {...link.a};if(i===100)return {...link.b};const d=total*i/100;while(j<lengths.length-1&&lengths[j]<d)j++;return blend(path[j-1],path[j],(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1));});
}
function planRoutes(links,center){
 const snakes=links.filter(l=>l.kind==='snake').map(l=>({...l,a:center(l.from),b:center(l.to)})).sort((x,y)=>x.from-y.from||x.to-y.to);
 const ladders=links.filter(l=>l.kind==='ladder').map(l=>({a:center(l.from),b:center(l.to)}));
 const key=JSON.stringify([snakes.map(l=>[l.from,l.to,l.type,l.a,l.b]),ladders]);
 if(routeCache.has(key))return routeCache.get(key);
 const candidates=new Map(),chosen=new Map();
 for(const l of snakes){
  const len=Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y),flip=l.from%2?1:-1,bow=Math.min(155,len*.48);
  const variants=[{wave:1,flip},{wave:1,flip:-flip}];
  for(const f of [flip,-flip]){
   for(const wave of [.62,.32])variants.push({wave,flip:f});
   for(const scale of [.52,1])for(const wave of [.24,.68])variants.push({wave,flip:f,bow:f*bow*scale});
   variants.push({wave:.42,flip:f,bow:f*bow,cycles:.55});
  }
  const list=variants.map((v,i)=>scoreCandidate(l,route(l.a,l.b,100,v.flip,1000,v),i*.035+Math.abs(v.bow||0)*.004));
  candidates.set(l.from,list);
 }
 function scoreCandidate(l,points,base=0){
   // Points sampled every 3 vertices catch crossings even on long diagonals.
   const samples=points.filter((_,j)=>j%3===0||j===100);
   let cost=0;
   for(let j=0;j<samples.length;j++){
    const p=samples[j],t=j/(samples.length-1);
    for(const other of snakes)if(other.from!==l.from){
     // The head sprite extends upward beyond its square centre.
     cost+=25*penalty(pointSquared(p,{x:other.a.x,y:other.a.y-13}),64);
     cost+=16*penalty(pointSquared(p,other.b),39);
    }
    for(const ladder of ladders){
     cost+=3.5*penalty(pointSegmentSquared(p,ladder.a,ladder.b),45);
     cost+=7*(penalty(pointSquared(p,ladder.a),40)+penalty(pointSquared(p,ladder.b),40));
    }
    // Account for a snake's silhouette near a board edge (tail can taper safely).
    const r=19*(1-t)+4;
    if(p.x<r||p.x>1000-r||p.y<r||p.y>1000-r)cost+=2;
   }
   return {points,samples,cost:cost+base};
 }
 const interaction=(candidate,other)=>{
  let cost=0;
  for(const p of candidate.samples){
   let nearest=Infinity;
   for(let j=1;j<other.samples.length;j++)nearest=Math.min(nearest,pointSegmentSquared(p,other.samples[j-1],other.samples[j]));
   cost+=13*penalty(nearest,48)+16*penalty(nearest,25);
  }
  return cost;
 };
 // Longer snakes get a lane first, then two refinement passes allow shorter
 // snakes to push the longer ones out of their way, without moving rule cells.
 const ordered=snakes.slice().sort((x,y)=>pointSquared(y.a,y.b)-pointSquared(x.a,x.b)||x.from-y.from);
 for(let pass=0;pass<3;pass++)for(const l of ordered){
  let best=null,bestCost=Infinity;
  for(const cand of candidates.get(l.from)){
   let cost=cand.cost;
   for(const [from,other] of chosen)if(from!==l.from)cost+=interaction(cand,other)+interaction(other,cand)*.6;
   if(cost<bestCost){bestCost=cost;best=cand;}
  }
  chosen.set(l.from,best);
 }
 // Only attempt a detour when the smooth curve set still intersects a
 // neighbour. Accept it only if it eliminates a collision without introducing
 // another, or makes the nearest pair visibly farther apart.
 const near=(a,b)=>{let d=Infinity;for(const p of a.samples)for(let j=1;j<b.samples.length;j++)d=Math.min(d,pointSegmentSquared(p,b.samples[j-1],b.samples[j]));return d;};
 const proximity=(from,cand)=>{let count=0,worst=Infinity,cost=cand.cost;for(const [id,other] of chosen)if(id!==from){const d=near(cand,other);if(d<35**2){count++;worst=Math.min(worst,d);}cost+=interaction(cand,other)+interaction(other,cand)*.6;}return {count,worst,cost};};
 for(let pass=0;pass<2;pass++)for(const l of ordered){
  const current=chosen.get(l.from),before=proximity(l.from,current);if(!before.count)continue;
  const points=detourRoute(l,snakes,ladders,chosen);if(!points)continue;
  const candidate=scoreCandidate(l,points,4),after=proximity(l.from,candidate);
  if(after.count<before.count&&after.cost<before.cost+24||after.count===before.count&&after.worst>before.worst+18**2&&after.cost<before.cost+12)chosen.set(l.from,candidate);
 }
 const result=new Map([...chosen].map(([from,v])=>[from,v.points]));routeCache.set(key,result);
 if(routeCache.size>8)routeCache.delete(routeCache.keys().next().value);
 return result;
}
function bodyWidth(t,type){return (type==='python'?18:15)*(1-t**2.15)+1.5;}
function shape(pts,type,bulge=null){
 const end=pts.length-1,p=PALETTES[type]||PALETTES.viper;
 const normals=pts.map((v,i)=>{let a=pts[Math.max(0,i-1)],b=pts[Math.min(end,i+1)],dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1;return {x:-dy/n,y:dx/n};});
 const widths=pts.map((_,i)=>{const t=i/end,w=bodyWidth(t,type);return bulge===null?w:w+25*Math.exp(-((t-bulge)**2)/.0032)*Math.sin(PI*clamp(t+.05,0,1))**.38;});
 const at=(i,f)=>({x:pts[i].x+normals[i].x*widths[i]*f,y:pts[i].y+normals[i].y*widths[i]*f});
 const strip=(a,b,first=0,last=end)=>{const l=[],r=[];for(let i=first;i<=last;i++){l.push(at(i,a));r.push(at(i,b));}return l.concat(r.reverse());};
 // The krait sprite has a navy back and cream cross-bands. Measure the
 // bands along the curved centerline, rather than the box around the snake.
 const bandRanges=[];let arc=0,first=0,wasBand=false;
 for(let i=1;i<=end;i++){
  arc+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
  const isBand=type==='krait'&&arc%54>=34;
  if(isBand&&!wasBand)first=Math.max(0,i-1);
  if((wasBand&&!isBand)||(isBand&&i===end))bandRanges.push([first,i]);
  wasBand=isBand;
 }
 const bands=bandRanges.map(([a,b])=>poly(strip(.42,-1,a,b)));
 const scales=[];let distance=0,lastDist=-100,row=0;
 for(let i=3;bulge===null&&i<end-4;i++){
  distance+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
  const w=widths[i];if(distance-lastDist<Math.max(5,w*.30))continue;lastDist=distance;row++;
  const tangent={x:normals[i].y,y:-normals[i].x},n=normals[i],r=Math.max(1.3,w*.22);
  // Tiny overlapping diamond scales echo the lattice visible in the reference.
  for(let j=0;j<4;j++){
   const f=-.84+j*.32+(row%2?.12:0),c=at(i,f),a={x:c.x-tangent.x*r,y:c.y-tangent.y*r},b={x:c.x+n.x*r*.66,y:c.y+n.y*r*.66},d={x:c.x+tangent.x*r,y:c.y+tangent.y*r},e={x:c.x-n.x*r*.66,y:c.y-n.y*r*.66};
   const spotted=Math.sin(row*.73+j*1.82)>.72;
   scales.push({d:poly([a,b,d,e]),fill:spotted?p.patch:p.light,opacity:type==='krait'?(spotted?.46:.19):(spotted?.87:.23)});
  }
  const a=at(i,.43),b=at(i,.99),cx=(a.x+b.x)/2+tangent.x*w*.16,cy=(a.y+b.y)/2+tangent.y*w*.16;
  scales.push({d:'M'+pt(a)+' Q'+cx+' '+cy+' '+pt(b),fill:'none',opacity:.78,belly:true});
 }
 const body=poly(strip(1,-1)),belly=poly(strip(1,.42)),shine=poly(strip(-.89,-.60));
 return {body,belly,shine,scales,bands,bandRanges,palette:p,widths,normals};
}
const pt=p=>p.x.toFixed(2)+' '+p.y.toFixed(2);
const poly=ps=>'M'+ps.map(pt).join(' L')+' Z';
function headBox(a,size=110,dx=0,dy=0){return {x:clamp(a.x-size/2+dx,0,1000-size),y:clamp(a.y-size*.70+dy,0,1000-size),size};}
function mouth(box){return {x:box.x+box.size*.43,y:box.y+box.size*.56};}
function svgEl(tag,attrs={},children=[]){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.append(...children);return e;}
function sprite(type,pose,box,extra={}){const {x,y,size}=box;return svgEl('image',{href:'assets/images/'+type+'-'+pose+'.png',x,y,width:size,height:size,transform:'translate('+(2*x+size)+' 0) scale(-1 1)',...extra});}
function svgBody(pts,type,id,defs){
 const g=svgEl('g',{'data-snake-type':type}),s=shape(pts,type),p=s.palette,grad=id+'-skin',a=pts[0],b=pts.at(-1);
 defs.append(svgEl('linearGradient',{id:grad,gradientUnits:'userSpaceOnUse',x1:a.x,y1:a.y,x2:b.x,y2:b.y},[svgEl('stop',{offset:'0%','stop-color':p.back}),svgEl('stop',{offset:'35%','stop-color':p.light}),svgEl('stop',{offset:'70%','stop-color':p.back}),svgEl('stop',{offset:'100%','stop-color':p.edge})]));
 g.append(svgEl('path',{d:s.body,fill:'#352b21',opacity:'.25',transform:'translate(5 7)'}),svgEl('path',{d:s.body,fill:'none',stroke:'#fff4d9','stroke-width':7.5,'stroke-linejoin':'round','stroke-opacity':'.92'}),svgEl('path',{d:s.body,fill:'url(#'+grad+')',stroke:p.edge,'stroke-width':2.7,'stroke-linejoin':'round'}));
 for(const d of s.bands)g.append(svgEl('path',{d,fill:p.band,'data-snake-band':'true'}));
 g.append(svgEl('path',{d:s.belly,fill:p.belly}),svgEl('path',{d:s.shine,fill:p.light,opacity:type==='krait'?'.25':'.52'}));
 for(const sc of s.scales)g.append(svgEl('path',{d:sc.d,fill:sc.fill,opacity:sc.opacity,stroke:sc.belly?'#bca46b':p.edge,'stroke-width':sc.belly?'.9':'.6','stroke-linejoin':'round'}));
 return g;
}
function canvasBody(ctx,pts,type){
 const s=shape(pts,type),p=s.palette,draw=(d,fill,stroke,w=1)=>{const path=new Path2D(d);if(fill&&fill!=='none'){ctx.fillStyle=fill;ctx.fill(path);}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.lineJoin='round';ctx.stroke(path);}};
 ctx.save();ctx.save();ctx.translate(5,7);ctx.globalAlpha=.25;draw(s.body,'#352b21');ctx.restore();
 const a=pts[0],b=pts.at(-1),grad=ctx.createLinearGradient(a.x,a.y,b.x,b.y);grad.addColorStop(0,p.back);grad.addColorStop(.35,p.light);grad.addColorStop(.70,p.back);grad.addColorStop(1,p.edge);ctx.globalAlpha=.92;draw(s.body,'none','#fff4d9',7.5);ctx.globalAlpha=1;draw(s.body,grad,p.edge,2.7);for(const d of s.bands)draw(d,p.band);draw(s.belly,p.belly);ctx.globalAlpha=type==='krait'?.25:.52;draw(s.shine,p.light);ctx.globalAlpha=1;
 for(const sc of s.scales){ctx.globalAlpha=sc.opacity;draw(sc.d,sc.fill,sc.belly?'#bca46b':p.edge,sc.belly?.9:.6);}ctx.restore();
}
const TIMELINE=Object.freeze([['recoil',600],['attack',650],['chew',900],['swallow',500],['travel',2400],['release',650]]);
const labelFor={recoil:'!',attack:'TERKAM!',chew:'NYAM!',swallow:'GLUP!',travel:'DITELAN…',release:'PLUP!'};
function sample(pts,t){const f=clamp(t,0,1)*(pts.length-1),i=Math.floor(f);return blend(pts[i],pts[Math.min(i+1,pts.length-1)],f-i);}
function bulgeShape(pts,type,t){
 const s=shape(pts,type,t),i=Math.round(t*(pts.length-1)),span=Math.max(2,Math.round(pts.length*.10)),a=Math.max(0,i-span),b=Math.min(pts.length-1,i+span);
 const strip=(f,g,first=a,last=b)=>{const l=[],r=[];for(let j=first;j<=last;j++){let p=pts[j],n=s.normals[j],w=s.widths[j];l.push({x:p.x+n.x*w*f,y:p.y+n.y*w*f});r.push({x:p.x+n.x*w*g,y:p.y+n.y*w*g});}return poly(l.concat(r.reverse()));};
 const bands=s.bandRanges.map(([x,y])=>[Math.max(a,x),Math.min(b,y)]).filter(([x,y])=>x<y).map(([x,y])=>strip(.42,-1,x,y));
 return {skin:strip(1,-1),belly:strip(1,.42),gloss:strip(-.9,-.53),bands,point:sample(pts,t)};
}
/* A pawn-shaped animal token is pulled into the open mouth, briefly chewed,
 * then disappears completely. A moving body bulge (not an exposed token)
 * follows the same centerline, finally releasing the token at the rule target. */
async function attack({board,token,type='viper',points,landing,destination,icon='🐱',color='#e24c44',wait,cancelled=()=>false,notify=()=>{},focus=()=>{},headVisibility=()=>{},playSound=()=>{}}){
 if(!board||!token||!points?.length||cancelled())return false;
 type=PALETTES[type]?type:'viper';const p=PALETTES[type],a=points[0],tail=points.at(-1),dest=destination||tail,start=landing||a;
 board.querySelector('.serpent-fx')?.remove();
 const fx=svgEl('svg',{class:'serpent-fx',viewBox:'0 0 1000 1000','aria-hidden':'true','data-phase':'recoil'});
 const defs=svgEl('defs'),grad=svgEl('radialGradient',{id:'swallow-pawn-light',cx:'32%',cy:'20%'},[svgEl('stop',{offset:'0%','stop-color':'#fff7c6'}),svgEl('stop',{offset:'38%','stop-color':color}),svgEl('stop',{offset:'100%','stop-color':'#343026'})]);defs.append(grad);fx.append(defs);
 const halo=svgEl('circle',{r:92,fill:'#fff1a6',opacity:0});
 const bulk=svgEl('g',{opacity:0},[svgEl('path',{fill:p.back,stroke:p.edge,'stroke-width':3}),svgEl('g'),svgEl('path',{fill:p.belly}),svgEl('path',{fill:p.light,opacity:type==='krait'?.35:.8})]);
 const head=svgEl('g'),closed=sprite(type,'head',headBox(a)),opened=sprite(type,'bite',headBox(a));head.append(closed,opened);
 const pawn=svgEl('g',{class:'serpent-pawn'},[
  svgEl('ellipse',{cx:0,cy:28,rx:25,ry:7,fill:'#171c1677'}),
  svgEl('path',{d:'M-16 19 Q-12 9 -9 -7 L9 -7 Q12 9 16 19 Q26 20 24 27 Q0 36 -24 27 Q-26 20 -16 19Z',fill:'url(#swallow-pawn-light)',stroke:'#f5f2d2','stroke-width':2}),
  svgEl('circle',{cx:0,cy:-15,r:20,fill:'url(#swallow-pawn-light)',stroke:'#fff4ce','stroke-width':2}),
  svgEl('text',{x:0,y:-7,'text-anchor':'middle','font-size':29},[document.createTextNode(icon)])
 ]);
 const caption=svgEl('text',{class:'serpent-caption','text-anchor':'middle','font-size':47,'font-weight':900,stroke:'#392712','stroke-width':8,'paint-order':'stroke',fill:'#ffe984','stroke-linejoin':'round'});
 fx.append(halo,bulk,head,pawn,caption);board.append(fx);const previousVisibility=token.style.visibility;token.style.visibility='hidden';headVisibility(false);
 const setHead=(box,isOpen)=>{for(const node of [closed,opened]){node.setAttribute('x',box.x);node.setAttribute('y',box.y);node.setAttribute('width',box.size);node.setAttribute('height',box.size);node.setAttribute('transform','translate('+(2*box.x+box.size)+' 0) scale(-1 1)');}closed.setAttribute('opacity',isOpen?0:1);opened.setAttribute('opacity',isOpen?1:0);};
 const setPawn=(point,sc,rotation=0,opacity=1)=>{pawn.setAttribute('transform','translate('+pt(point)+') rotate('+rotation+') scale('+Math.max(.001,sc)+')');pawn.setAttribute('opacity',opacity);};
 const label=(text,point)=>{caption.textContent=text;caption.setAttribute('x',clamp(point.x,115,885));caption.setAttribute('y',clamp(point.y-90,54,945));};
 const ease=t=>t*t*(3-2*t);
 const big=headBox(a,214,18,-16);const caught=mouth(big);
 try{
  for(const [phase,ms] of TIMELINE){
   if(cancelled())return false;fx.dataset.phase=phase;notify(labelFor[phase]);
   if(['attack','swallow','release'].includes(phase))playSound(phase);
   const frames=Math.ceil(ms/42);
   for(let f=0;f<=frames;f++){
    if(cancelled())return false;const t=f/frames,e=ease(t);
    if(phase==='recoil'){const box=headBox(a,mix(110,190,e),mix(0,26,e),mix(0,-34,e));setHead(box,true);setPawn(start,mix(1,.90,e),Math.sin(t*PI*6)*7);label('!',a);halo.setAttribute('cx',a.x);halo.setAttribute('cy',a.y);halo.setAttribute('opacity',.10+e*.12);focus(a);}
    else if(phase==='attack'){const box=headBox(a,mix(190,214,e),mix(26,18,e),mix(-34,-16,e));setHead(box,true);setPawn(blend(start,mouth(box),e),mix(.90,.72,e),Math.sin(t*PI)*-18);label('TERKAM!',a);focus(a);}
    else if(phase==='chew'){const isOpen=Math.floor(t*7)%2===0,box=headBox(a,214+Math.sin(t*PI*7)*11,18+Math.sin(t*PI*8)*5,-16);setHead(box,isOpen);setPawn(mouth(box),mix(.72,.36,t),Math.sin(t*PI*9)*16,isOpen?1:.12);label('NYAM!',a);}
    else if(phase==='swallow'){setHead(headBox(a,mix(214,132,e),18*(1-e),-16*(1-e)),false);setPawn(blend(caught,a,e),mix(.36,0,e),0,1-e);label('GLUP!',a);halo.setAttribute('opacity',.22*(1-e));}
    else if(phase==='travel'){if(f===0){head.setAttribute('opacity',0);headVisibility(true);pawn.setAttribute('opacity',0);caption.textContent='';}const b=bulgeShape(points,type,e);bulk.setAttribute('opacity',1);bulk.children[0].setAttribute('d',b.skin);const bands=bulk.children[1];while(bands.firstChild)bands.removeChild(bands.firstChild);for(const d of b.bands)bands.append(svgEl('path',{d,fill:p.band}));bulk.children[2].setAttribute('d',b.belly);bulk.children[3].setAttribute('d',b.gloss);focus(b.point);if(t<.20)label('DITELAN…',b.point);else caption.textContent='';}
    else {bulk.setAttribute('opacity',0);const bounce=Math.sin(PI*t)*.32,point=blend(tail,dest,e);point.y=Math.max(32,point.y-Math.sin(PI*t)*25);setPawn(point,Math.max(.08,mix(.12,1,e)+bounce),Math.sin(PI*t)*-15,e>.02?1:0);label('PLUP!',dest);focus(point);}
    if(f<frames){const ok=await wait(ms/frames);if(ok===false)return false;}
   }
  }
  return true;
 }finally{fx.remove();token.style.visibility=previousVisibility;headVisibility(true);}
}
const api={PALETTES,route,planRoutes,shape,bodyWidth,headBox,mouth,sprite,svgBody,canvasBody,attack,TIMELINE,sample,bulgeShape};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SLSerpent=api;
})(globalThis);
