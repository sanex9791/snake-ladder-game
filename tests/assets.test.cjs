'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),path=require('node:path');
const C=require('../js/config');
const root=path.resolve(__dirname,'..');
test('all four reference-inspired snake heads have matching transparent 192px poses',()=>{
 for(const type of Object.keys(C.TYPES))for(const pose of ['head','bite']){
   const png=fs.readFileSync(path.join(root,'assets/images',type+'-'+pose+'.png'));
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.equal(png.subarray(12,16).toString(),'IHDR');
   assert.equal(png.readUInt32BE(16),192);
   assert.equal(png.readUInt32BE(20),192);
   assert.equal(png[25],6,'PNG uses RGBA');
 }
});
test('local and online art use the normal/bite sprite pair, cached for offline local play',()=>{
 const ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8'),online=fs.readFileSync(path.join(root,'js/online-classic.js'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 const art=fs.readFileSync(path.join(root,'js/serpent.js'),'utf8');
 assert.match(ui,/SLSerpent\.svgBody/);assert.match(online,/SLSerpent\.canvasBody/);assert.match(art,/sprite\(type,'head'/);assert.match(art,/sprite\(type,'bite'/);
 assert.match(online,/\['head','bite'\]/);assert.match(sw,/\['head','bite'\]/);
 assert.doesNotMatch(ui,/-jaw\.png/);
});
test('destination cell highlight and keyboard focus cannot cover connector art',()=>{
 const css=fs.readFileSync(path.join(root,'css/style.css'),'utf8').replace(/\/\*[^]*?\*\//g,'');
 const rule=selector=>[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>m[1].trim()===selector).map(m=>m[2]).join(';');
 for(const selector of ['.cell.target','.cell.target.alt','.cell:focus-visible']){
  const body=rule(selector);assert.ok(body,selector);assert.doesNotMatch(body,/z-index\s*:\s*\d|transform\s*:|opacity\s*:|isolation\s*:/,selector+' must not create a stacking context');
 }
 assert.match(rule('.cell.target'),/box-shadow:inset/);assert.match(rule('#cells .cell'),/z-index:auto/);
 assert.match(rule('#board-art'),/z-index:1/);assert.match(rule('.cell .num'),/z-index:3/);assert.match(rule('.pieces'),/z-index:2\s*$/);
 const online=fs.readFileSync(path.join(root,'css/online.css'),'utf8');assert.match(online,/#board-art\{z-index:1\}/);assert.doesNotMatch(online,/\.cell(?:\.target|:focus-visible)\s*\{[^}]*z-index/);
});
test('the original game soundtrack is present and service-worker cached for music offline',()=>{
 const track=fs.readFileSync(path.join(root,'assets/sounds/jungle-adventure.mp3'));
 assert(track.length>200000&&track.length<500000);
 assert(track.subarray(0,3).toString()==='ID3'||(track[0]===0xff&&(track[1]&0xe0)===0xe0));
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.match(sw,/jungle-adventure\.mp3/);assert.match(sw,/status:206/);
});
