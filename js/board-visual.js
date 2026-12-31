'use strict';
// Coordinates in a 1000 × 1000 artwork viewBox. Four numbered seats use
// separate slots inside each 100-unit cell, independent of game rules.
(function(root){
 const diameter=32, margin=19;
 const clampPoint=({x,y})=>({x:Math.max(margin,Math.min(1000-margin,x)),y:Math.max(margin,Math.min(1000-margin,y))});
 function tokenPoint(grid,n,seat,count=4){
  const {row,col}=grid(Math.max(1,n));
  const slots=count===2?[[30,50],[70,50]]:[[30,35],[70,35],[30,72],[70,72]];
  const offset=slots[seat]||slots[0];return clampPoint({x:100*col+offset[0],y:100*row+offset[1]});
 }
 const api={diameter,margin,tokenPoint,clampPoint};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SLBoardVisual=api;
})(globalThis);
