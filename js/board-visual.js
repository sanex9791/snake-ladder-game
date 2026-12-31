'use strict';
// Board coordinates use a 1000 × 1000 viewBox. Grow single tokens and
// arrange stacked seats within their own cell, never across a cell edge.
(function(root){
 const diameter=56, margin=32;
 const clampPoint=({x,y})=>({x:Math.max(margin,Math.min(1000-margin,x)),y:Math.max(margin,Math.min(1000-margin,y))});
 function tokenLayout(grid,n,seat,positions){
  const {row,col}=grid(Math.max(1,n));
  const occupants=positions.map((p,i)=>i===seat||p===n?i:-1).filter(i=>i>=0);
  const size=occupants.length<=1?56:occupants.length===2?42:32;
  const slots=occupants.length<=1?[[50,50]]:occupants.length===2?[[27,50],[73,50]]:[[28,45],[72,45],[28,79],[72,79]];
  const offset=slots[occupants.indexOf(seat)]||slots[0];
  // Resting positions already fit their cell; only traveling artwork needs clamping.
  return {x:100*col+offset[0],y:100*row+offset[1],diameter:size};
 }
 function tokenPoint(grid,n,seat,count=4){return tokenLayout(grid,n,seat,Array(count).fill(n));}
 const api={diameter,margin,tokenPoint,tokenLayout,clampPoint};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SLBoardVisual=api;
})(globalThis);
