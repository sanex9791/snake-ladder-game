'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('existing sound engine schedules dice, ladder, snake, win and music; sound-off suppresses effects',()=>{
 const started=[],state={running:false};const audio={state:'running',currentTime:0,destination:{},createOscillator(){return {frequency:{value:0},connect(){},start(){started.push(this.frequency.value)},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 const ctx={window:{AudioContext:function(){return audio}},setInterval(){state.running=true;return 1},clearInterval(){state.running=false}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),ctx);
 const a=ctx.SLAudio;a.update({sound:true,music:false,volume:.5});a.unlock();
 for(const key of ['roll','ladder','snake','win']){const old=started.length;a.effect(key);assert(started.length>old,key);}
 a.update({sound:false,music:false});const old=started.length;a.effect('roll');assert.equal(started.length,old);
 a.update({sound:false,music:true,theme:'forest'});assert(state.running);assert(started.length>old);a.update({sound:false,music:false});assert(!state.running);
});
