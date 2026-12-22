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
