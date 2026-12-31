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

test('suspended context waits for user activation, plays queued effects and respects mute',async()=>{
 let activate,contextState='suspended';const notes=[];
 const audio={get state(){return contextState;},currentTime:0,destination:{},resume(){return new Promise(resolve=>{activate=()=>{contextState='running';resolve();};});},createOscillator(){return {frequency:{value:0},connect(){},start(){notes.push(this.frequency.value)},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 const context={window:{AudioContext:function(){return audio}},setInterval(){return 1;},clearInterval(){}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),context);
 const a=context.SLAudio;let status='';a.subscribe(msg=>status=msg);a.update({sound:true,music:false,volume:.7});
 a.effect('roll');assert.equal(notes.length,0);activate();await new Promise(setImmediate);assert.equal(notes.length,3);assert.match(status,/diputar/);
 contextState='suspended';a.effect('win');a.update({sound:false});activate();await new Promise(setImmediate);assert.equal(notes.length,3);assert.match(status,/nonaktif/);
});
test('WAV assets decode and play using the selected volume; unavailable assets use synthesizer',async()=>{
 const urls=[],played=[],notes=[],stopped=[];const audio={state:'running',currentTime:0,destination:{},decodeAudioData:async bytes=>({bytes}),createBufferSource(){return {connect(g){this.gain=g;},start(){played.push([this.buffer.bytes,this.gain.gain.value]);},stop(){stopped.push(this.buffer.bytes);}}},createOscillator(){return {frequency:{value:0},connect(){},start(){notes.push(this.frequency.value);},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 const context={window:{AudioContext:function(){return audio}},fetch:async url=>{urls.push(url);return {ok:!url.includes('ladder'),arrayBuffer:async()=>url};},setInterval(){return 1;},clearInterval(){}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),context);
 const a=context.SLAudio;a.update({sound:true,volume:.5,music:false});await a.unlock();await new Promise(setImmediate);
 a.effect('roll');a.effect('snake');a.effect('win');a.effect('ladder');assert.equal(urls.length,4);assert.equal(played.length,3);assert(played.every(([url,gain])=>url.endsWith('.wav')&&gain===1.2));assert.equal(notes.length,4);
 a.update({sound:false});assert.equal(stopped.length,3);a.effect('win');assert.equal(played.length,3);
});
test('without WebAudio, a user gesture can play a core WAV using HTML audio',async()=>{
 const played=[];const context={Audio:function(url){this.play=()=>{played.push(url);return Promise.resolve();};this.pause=()=>{};},setInterval(){return 1;},clearInterval(){}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),context);const a=context.SLAudio;let status='';a.subscribe(s=>status=s);a.testSound();await new Promise(setImmediate);assert.deepEqual(played,['assets/sounds/roll.wav']);assert.match(status,/diputar/);
});
