'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../js/rules'),V=require('../js/board-visual'),fs=require('node:fs');
test('all resting token positions fit in the exact cell, including four stacked and every board edge',()=>{
 for(let n=1;n<=100;n++)for(const count of [2,3,4]){
  const {row,col}=R.grid(n),positions=Array.from({length:count},(_,i)=>V.tokenPoint(R.grid,n,i,count));
  for(const p of positions){const radius=V.diameter/2;assert(p.x-radius>=col*100&&p.x+radius<=(col+1)*100);assert(p.y-radius>=row*100&&p.y+radius<=(row+1)*100);}
  for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)assert(Math.hypot(positions[i].x-positions[j].x,positions[i].y-positions[j].y)>=V.diameter);
 }
});
test('animation coordinates are clamped, and desktop layout makes space for board',()=>{
 assert.deepEqual(V.clampPoint({x:-50,y:1100}),{x:19,y:981});
 const css=fs.readFileSync('css/style.css','utf8');assert.match(css,/100dvh - 103px/);assert.match(css,/grid-template-areas:"players board history" "controls board history"/);assert.match(css,/\.pieces\{z-index:2\}/);
});
