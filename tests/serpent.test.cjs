'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),S=require('../js/serpent'),R=require('../js/rules');
const center=n=>{const {row,col}=R.grid(n);return {x:col*100+50,y:row*100+54};};
test('snake geometry stays on the board, ends exactly at the rule squares and tapers',()=>{
 for(let from=2;from<=99;from++)for(let to=1;to<from;to++){
  const a=center(from),b=center(to),p=S.route(a,b,100,from%2?1:-1);
  assert.deepEqual(p[0],a);assert(Math.hypot(p.at(-1).x-b.x,p.at(-1).y-b.y)<1e-8);
  assert(p.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>=0&&v.y>=0&&v.x<=1000&&v.y<=1000));
 }
 for(const type of Object.keys(S.PALETTES)){
  const p=S.route(center(86),center(25)),s=S.shape(p,type);
  assert(s.body.startsWith('M'));assert(s.scales.length>20);assert(s.widths[0]>s.widths.at(-1));
  const b=S.bulgeShape(p,type,.5);assert(b.skin.startsWith('M'));assert.deepEqual(b.point,S.sample(p,.5));assert(S.shape(p,type,.5).widths[50]>s.widths[50]+10);
 }
});
class El{
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.style={};this.dataset={};}
 setAttribute(k,v){this.attributes[k]=String(v);}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 querySelector(cls){return this.children.find(n=>n.attributes.class===cls.slice(1))||null;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
function fixture(){
 const board=new El('div'),token=new El('div');
 global.document={createElementNS:(_ns,tag)=>new El(tag),createTextNode:text=>({text})};
 return {board,token,points:S.route(center(85),center(24)),destination:center(24),icon:'🐱',color:'#d74339'};
}
test('attack includes recoil, capture, chewing, swallowing, internal bulge and release; real pawn remains hidden',async()=>{
 const f=fixture(),phases=[],sounds=[],visibility=[];let travelled=false;
 const result=await S.attack({...f,notify:p=>phases.push(p),headVisibility:v=>visibility.push(v),playSound:p=>sounds.push(p),wait:async()=>{
  const fx=f.board.children[0];assert.equal(f.token.style.visibility,'hidden');
  if(fx.dataset.phase==='travel'){assert.equal(fx.children[4].attributes.opacity,'0');assert.equal(fx.children[2].attributes.opacity,'1');assert(fx.children[2].children[0].attributes.d);travelled=true;}
 }});
 assert.equal(result,true);assert.deepEqual(phases,['!','TERKAM!','NYAM!','GLUP!','DITELAN…','PLUP!']);assert(travelled);assert.deepEqual(sounds,['attack','swallow','release']);assert.equal(f.board.children.length,0);assert.equal(f.token.style.visibility,undefined);assert.equal(visibility.at(-1),true);
});
test('skip or cancellation removes overlay, restores token and head',async()=>{
 const f=fixture();let stop=false,visible=true;
 const result=await S.attack({...f,cancelled:()=>stop,headVisibility:v=>{visible=v;},wait:async()=>{stop=true;}});
 assert.equal(result,false);assert.equal(f.board.children.length,0);assert.equal(f.token.style.visibility,undefined);assert(visible);
});
test('krait uses dark-blue scales and cream bands in the board, canvas and moving bulge',()=>{
 fixture();const points=S.route(center(91),center(12)),s=S.shape(points,'krait'),p=S.PALETTES.krait;
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 assert(rgb(p.back).every(v=>v<100));assert(rgb(p.band).every(v=>v>150));assert(s.bands.length>4);
 const defs=new El('defs'),body=S.svgBody(points,'krait','krait-test',defs);
 assert.equal(body.attributes['data-snake-type'],'krait');assert.equal(body.children.filter(c=>c.attributes['data-snake-band']==='true').length,s.bands.length);
 assert.equal(defs.children[0].children[0].attributes['stop-color'],p.back);
 assert.equal(S.sprite('krait','bite',S.headBox(points[0])).attributes.href,'assets/images/krait-bite.png');
 const colors=[],gradient=[];const oldPath=global.Path2D;global.Path2D=class{};
 const canvas={save(){},restore(){},translate(){},fill(){colors.push(this.fillStyle);},stroke(){},createLinearGradient(){return {addColorStop(_,c){gradient.push(c);}}}};
 try{S.canvasBody(canvas,points,'krait');}finally{global.Path2D=oldPath;}
 assert(colors.includes(p.band));assert.equal(gradient[0],p.back);assert(S.bulgeShape(points,'krait',.5).bands.length>0);
 for(const type of ['cobra','viper','python'])assert.equal(S.shape(points,type).bands.length,0);
});
