// Development-only browser smoke: npm run test:browser, requires Playwright + Chromium.
// No network access is needed; exercises index.html directly.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?debug=1';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const out=[];
 for(const [width,height] of [[360,800],[768,1024],[1366,561],[1366,768]]){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url);await page.locator('#tutorial-skip').click();
  assert.equal(await page.locator('#player-setup .animal-choice').count(),24);
  assert.equal(await page.locator('#player-setup .animal-choice[aria-pressed=true]').count(),2);
  await page.locator('#style').selectOption('strategy');
  await page.locator('#player-setup [data-index="0"] [data-animal="cat"]').click();
  await page.locator('#player-setup [data-index="1"] [data-animal="panda"]').click();
  await page.locator('#settings-btn').click();await page.locator('[data-pref=reduce]').check();await page.locator('#settings-dialog [data-close=settings-dialog]').last().click();
  await page.locator('#setup-form button[type=submit]').click();await page.locator('#play').waitFor({state:'visible'});
  assert.equal(await page.locator('#cells .cell').count(),100);assert.equal(await page.locator('#cells .cell[tabindex="-1"]').count(),99);assert.equal(await page.locator('#cells .cell[tabindex="0"]').count(),1);assert.equal(await page.locator('#cells').getAttribute('role'),'grid');assert.match(await page.locator('#style-label').innerText(),/Aturan: Strategi/);
  await page.evaluate(()=>SLDebug.dice(3,6));await page.locator('#roll-btn').click();await page.locator('[data-die="1"]').waitFor();await page.locator('#cells [tabindex="0"]').press('2');assert.equal(await page.locator('[data-die="1"]').getAttribute('aria-pressed'),'true');await page.locator('#resolve-btn').click();
  await page.waitForFunction(()=>SLDebug.state().players[0].stats.turns===1&&!document.querySelector('#roll-btn').disabled);
  const state=await page.evaluate(()=>SLDebug.state());assert(state.players[0].pos>0);
  const layout=await page.evaluate(()=>{const b=document.querySelector('#board').getBoundingClientRect(),r=document.querySelector('#controls').getBoundingClientRect();return {viewport:[innerWidth,innerHeight],board:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],controlsBottom:Math.round(r.bottom),pageWidth:document.documentElement.scrollWidth,boardBottom:Math.round(b.bottom)};});
  assert(layout.pageWidth<=width+1,JSON.stringify(layout));assert(layout.boardBottom<=height,JSON.stringify(layout));assert(layout.controlsBottom<=height+1,JSON.stringify(layout));
  if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'game-'+width+'.png'),fullPage:false});}
  await page.reload();assert.equal(await page.locator('#style').inputValue(),'strategy');await page.locator('#resume-btn').waitFor({state:'visible'});await page.locator('#resume-btn').click();assert.equal((await page.evaluate(()=>SLDebug.state())).players[0].pos,state.players[0].pos);
  await page.locator('#new-btn').click();await page.locator('#confirm-new').click();await page.locator('#editor-btn').click();page.once('dialog',d=>d.accept());await page.locator('#editor-clear').click();
  await page.locator('#editor-tool').selectOption('ladder');await page.locator('[data-editor-square="3"]').click();await page.locator('[data-editor-square="24"]').click();
  await page.locator('#editor-tool').selectOption('energy');await page.locator('[data-editor-square="24"]').click();assert(await page.locator('#editor-save').isDisabled());await page.locator('#editor-undo').click();assert(await page.locator('#editor-save').isEnabled());await page.locator('#editor-name').fill('Papan Uji');await page.locator('#editor-save').click();await page.locator('#editor-test').click();assert.equal(await page.locator('#preset').inputValue(),'custom');await page.locator('#setup-form button[type=submit]').click();await page.locator('#play').waitFor({state:'visible'});assert.match(await page.locator('#board-name').innerText(),/Papan Uji/);
  assert.deepEqual(errors,[],errors.join('\n'));out.push({width,layout,errors:errors.length});await context.close();
 }
 console.log(JSON.stringify(out,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
