'use strict';
// Development-only visual regression: run with Playwright + Chromium installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const R=require('../js/rules'),C=require('../js/config');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?debug=1';
const board={name:'Regresi lapisan',preset:'custom',links:[{kind:'snake',from:23,to:4,type:'cobra'},{kind:'ladder',from:24,to:36}],specials:[]};
const fixture=()=>{const s=R.createGame({mode:'pvp',style:'strategy',count:2,preset:'custom',events:false,collision:false,end:'exact'},[{name:'Uji',animal:'cat',character:'explorer',color:C.COLORS[0],ai:false},{name:'Lawan',animal:'dog',character:'explorer',color:C.COLORS[1],ai:false}],board);s.players[0].pos=20;return s;};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const scenario of [{kind:'snake',index:0,to:4},{kind:'ladder',index:1,to:36}]){
   const context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(({s,prefs})=>{localStorage.setItem('ular-tangga-v3-match',JSON.stringify(s));localStorage.setItem('ular-tangga-v3-prefs',JSON.stringify(prefs));localStorage.setItem('ular-tangga-v3-tutorial','true');},{s:fixture(),prefs:{...C.DEFAULTS,sound:false,speed:'normal',vibrate:false}});
   await page.goto(url);await page.locator('#resume-btn').click();await page.evaluate(()=>SLDebug.dice(3,4));await page.locator('#roll-btn').click();await page.locator('[data-die="0"]').waitFor({state:'visible'});await page.locator('[data-die="0"]').isEnabled();await page.waitForFunction(()=>!document.querySelector('[data-die="0"]').disabled);
   const target=page.locator('#cells [data-square="'+scenario.to+'"]');
   assert.match(await target.getAttribute('class'),/\btarget\b/);
   const checkLayer=async()=>{
    const z=await target.evaluate(e=>({cell:getComputedStyle(e).zIndex,art:getComputedStyle(document.querySelector('#board-art')).zIndex,label:getComputedStyle(e.querySelector('.num')).zIndex,shadow:getComputedStyle(e).boxShadow}));
    assert.equal(z.cell,'auto',scenario.kind+' target cell must not create a stacking context above artwork');assert.equal(z.art,'1');assert.equal(z.label,'3');assert.notEqual(z.shadow,'none','destination remains highlighted');
   };
   await checkLayer();await target.focus();await target.press('Tab');await target.focus();await checkLayer();
   await page.locator('[data-die="'+scenario.index+'"]').click();await page.locator('#resolve-btn').click();
   if(scenario.kind==='snake')await page.locator('.serpent-fx[data-phase="travel"]').waitFor({state:'attached',timeout:15000});else await page.waitForFunction(()=>document.querySelector('#turn-notice').textContent.includes('Naik tangga ke 36'));
   await checkLayer();
   if(process.env.SCREENSHOT_DIR){require('node:fs').mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.locator('#board').screenshot({path:path.join(process.env.SCREENSHOT_DIR,scenario.kind+'-during.png')});}
   await page.waitForFunction(()=>!document.querySelector('#roll-btn').disabled,{},{timeout:20000});const state=await page.evaluate(()=>SLDebug.state());assert.equal(state.players[0].pos,scenario.to);assert.equal(state.players[0].stats[scenario.kind==='snake'?'snakes':'ladders'],1);assert.deepEqual(errors,[]);console.log('PASS '+scenario.kind+' (destination '+scenario.to+'): highlight, focus, active animation, resolved position');await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
