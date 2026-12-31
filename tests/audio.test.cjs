'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('existing sound engine schedules dice, ladder, snake, win and music; sound-off suppresses effects',()=>{
 const started=[],state={running:false};const audio={state:'running',currentTime:0,destination:{},createOscillator(){return {frequency:{value:0},connect(){},start(){started.push(this.frequency.value)},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 const ctx={window:{AudioContext:function(){return audio}},setInterval(){state.running=true;return 1},clearInterval(){state.running=false}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),ctx);
 const a=ctx.SLAudio;a.update({sound:true,music:false,volume:.5});a.unlock(true);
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
 vm.createContext(context);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),context);const a=context.SLAudio;let status='';a.subscribe(s=>status=s);a.update({music:false});a.testSound();await new Promise(setImmediate);assert.deepEqual(played,['assets/sounds/roll.wav']);assert.match(status,/diputar/);
});

test('new soundtrack plays one looping media instance after a trusted gesture, respects independent volume, mute and background tabs',async()=>{
 const created=[],events={};const document={hidden:false,addEventListener(name,fn){events[name]=fn;}};
 class Audio{
  constructor(src){this.src=src;this.paused=true;this.plays=0;this.pauses=0;this.events={};created.push(this);}
  addEventListener(name,fn){this.events[name]=fn;}
  play(){this.plays++;this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;this.pauses++;}
 }
 const runtime={Audio,document,setInterval(){return 1;},clearInterval(){}};
 vm.createContext(runtime);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),runtime);
 const a=runtime.SLAudio;let status='';a.subscribeMusic(s=>status=s);a.update({sound:false,music:true,musicVolume:.35});a.bindGestures(document);
 assert.equal(created.length,0);assert.match(status,/interaksi/);
 events.pointerdown({isTrusted:false});assert.equal(created.length,0);
 events.pointerdown({isTrusted:true});await new Promise(setImmediate);
 assert.equal(created.length,1);const media=created[0];assert.equal(media.src,'assets/sounds/jungle-adventure.mp3');assert.equal(media.loop,true);assert.equal(media.volume,.35);assert.equal(media.plays,1);assert.match(status,/diputar/);
 events.click({isTrusted:true});a.update({sound:true,volume:.1,musicVolume:.6});assert.equal(media.volume,.6);assert.equal(media.plays,1);
 document.hidden=true;events.visibilitychange();assert(media.paused);assert.match(status,/dijeda/);
 document.hidden=false;events.visibilitychange();await new Promise(setImmediate);assert.equal(media.plays,2);
 a.update({music:false});assert(media.paused);assert.match(status,/nonaktif/);
 a.effect('roll');assert.equal(created.at(-1).src,'assets/sounds/roll.wav');
 a.update({music:true,musicVolume:0});assert(media.paused);
 a.update({musicVolume:.2});await new Promise(setImmediate);assert.equal(media.plays,3);assert.equal(media.volume,.2);
});
test('music autoplay denial is retried on the next gesture, and mute cancels a pending start',async()=>{
 let release,tries=0;class Audio{
  constructor(){this.paused=true;}addEventListener(){}pause(){this.paused=true;}
  play(){tries++;if(tries===1)return Promise.reject(Error('NotAllowedError'));return new Promise(resolve=>{release=()=>{this.paused=false;resolve();};});}
 }
 const runtime={Audio,setInterval(){return 1;},clearInterval(){}};vm.createContext(runtime);vm.runInContext(fs.readFileSync('js/audio.js','utf8'),runtime);
 const a=runtime.SLAudio;let status='';a.subscribeMusic(s=>status=s);a.update({music:true,sound:false});a.unlock(true);await new Promise(setImmediate);assert.match(status,/Ketuk atau klik/);
 a.unlock(true);assert.equal(tries,2);a.update({music:false});release();await new Promise(setImmediate);assert.match(status,/nonaktif/);
});
