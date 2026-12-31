'use strict';
(()=>{
const $=SLUI.$,from=85,to=24;
let busy=false,skip=false;
const place=n=>{const p=SLUI.center(n),e=$('demo-piece');e.style.left=p.x/10+'%';e.style.top=p.y/10+'%';};
function draw(){const type=$('demo-type').value,b={name:'Simulasi',links:[{kind:'snake',from,to,type}],specials:[]};SLUI.makeGrid($('cells'),b,false,false);SLUI.artFor($('board-art'),b,false);place(from);$('demo-status').textContent='Kotak '+from+' → '+to;}
async function play(){if(busy)return;busy=true;skip=false;for(const id of ['demo-play','demo-type','demo-speed'])$(id).disabled=true;$('demo-skip').disabled=false;place(from);const type=$('demo-type').value,head=$('main-snake-'+from),factor=Number($('demo-speed').value);
try{await SLSerpent.attack({board:$('board'),token:$('demo-piece'),type,points:SLUI.snakePoints(from,to,{links:[{kind:'snake',from,to,type}]}),landing:SLUI.center(from),destination:SLUI.center(to),icon:'🐱',color:'#d74339',
 wait:ms=>new Promise(resolve=>setTimeout(resolve,ms*factor)),cancelled:()=>skip,notify:msg=>$('demo-status').textContent=msg,headVisibility:visible=>{head.style.visibility=visible?'':'hidden';}});
}finally{place(to);$('demo-status').textContent='PLUP! Bidak kembali di kotak '+to+'.';busy=false;for(const id of ['demo-play','demo-type','demo-speed'])$(id).disabled=false;$('demo-skip').disabled=true;}}
$('demo-type').addEventListener('change',draw);$('demo-play').addEventListener('click',play);$('demo-skip').addEventListener('click',()=>{skip=true;});draw();
})();
