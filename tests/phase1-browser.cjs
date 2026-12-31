'use strict';
// Real Chromium, exact viewports requested in round 2. The saved game fixture
// does not alter production logic; it puts pawns on hard-to-reproduce squares.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const R=require('../js/rules'),C=require('../js/config');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?debug=1';
const fixture=(positions)=>{
 const s=R.createGame({mode:'pvp',style:'classic',count:positions.length,preset:'classic',events:false,collision:false,end:'exact'},positions.map((_,i)=>({name:'Pemain '+(i+1),animal:['cat','panda','fox','rabbit'][i],character:'guardian',color:C.COLORS[i],ai:false})),R.presetBoard('extreme',R.seeded(123),'hard'));
 s.players.forEach((p,i)=>p.pos=positions[i]);return s;
};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{for(const [width,height] of [[1366,561],[360,800]]){
  const context=await browser.newContext({viewport:{width,height}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('ular-tangga-v3-tutorial','true');localStorage.setItem('ular-tangga-v3-prefs',JSON.stringify({music:false,sound:false,reduce:true}));});
  await page.goto(url);await page.locator('#mode').selectOption('pvc');await page.locator('#setup-form button[type=submit]').click();
  const rects=()=>page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,board:rect(document.querySelector('#board')),dock:rect(document.querySelector('#start-dock')),turn:rect(document.querySelector('#turn-pill')),roll:rect(document.querySelector('#roll-btn')),start:document.querySelectorAll('#start-dock .avatar').length,labels:[...document.querySelectorAll('#cells .effect')].map(e=>({rect:rect(e),cell:rect(e.parentElement),font:parseFloat(getComputedStyle(e).fontSize),z:getComputedStyle(e).zIndex})),artZ:getComputedStyle(document.querySelector('#board-art')).zIndex};});
  const layout=await rects();assert.equal(layout.start,2);assert(layout.scrollWidth<=width+1);for(const k of ['board','dock','turn','roll']){assert(layout[k].bottom<=height+1,JSON.stringify({width,k,rect:layout[k]}));assert(layout[k].right<=width+1);}
  assert(Math.abs(layout.board.w-layout.board.h)<1);assert(layout.board.w>= (width===1366?440:338));
  assert(layout.labels.every(l=>l.z==='3'&&l.rect.bottom<=l.cell.bottom+.1&&l.rect.right<=l.cell.right+.1&&l.rect.x>=l.cell.x-.1&&l.font>=(width===1366?10:8.5)),JSON.stringify(layout.labels));
  if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'phase1-start-'+width+'.png')});}
  await page.reload();await page.locator('#resume-btn').waitFor({state:'visible'});assert((await page.locator('#resume-btn').boundingBox()).y+(await page.locator('#resume-btn').boundingBox()).height<=height);
  for(const positions of [[2,10,11,21],[4,5,45,55],[45,45,55,55],[10,10,10,10]]){
   await page.evaluate(s=>localStorage.setItem('ular-tangga-v3-match',JSON.stringify(s)),fixture(positions));await page.reload();await page.locator('#resume-btn').click();
   const tokens=await page.evaluate(positions=>[...document.querySelectorAll('#pieces .piece')].map((e,i)=>{let r=e.getBoundingClientRect(),c=document.querySelector('#cells [data-square="'+positions[i]+'"]').getBoundingClientRect();return {w:r.width,h:r.height,x:r.x,y:r.y,right:r.right,bottom:r.bottom,cell:{x:c.x,y:c.y,right:c.right,bottom:c.bottom},ring:parseFloat(getComputedStyle(e).borderWidth),seat:e.dataset.seat};}),positions);
   for(const t of tokens){assert(t.x>=t.cell.x-.6&&t.y>=t.cell.y-.6&&t.right<=t.cell.right+.6&&t.bottom<=t.cell.bottom+.6,JSON.stringify(t));assert(t.ring>=2);assert(t.w>=(width===1366?14:10.5));}
   for(let i=0;i<tokens.length;i++)for(let j=i+1;j<tokens.length;j++){const a=tokens[i],b=tokens[j];assert(a.right<=b.x+.6||b.right<=a.x+.6||a.bottom<=b.y+.6||b.bottom<=a.y+.6,JSON.stringify({a,b}));}
   if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'phase1-'+positions.join('-')+'-'+width+'.png')});
   console.log(width+'×'+height,positions,'pion px',tokens.map(t=>+t.w.toFixed(1)));
  }
  assert.deepEqual(errors,[]);console.log('PASS',width+'×'+height,JSON.stringify({...layout,labels:layout.labels.length}));await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
