'use strict';
(function(root){
const themes={forest:[261.63,329.63,392,523.25,440],space:[220,261.63,329.63,440,523.25],ocean:[196,246.94,293.66,392,493.88],batik:[261.63,293.66,349.23,392,466.16]};
const files=['roll','ladder','snake','win'];
const sequences={roll:[220,280,330],step:[420],ladder:[392,494,587,784],snake:[330,247,196],gulp:[260,150,95],pop:[420,780],blocked:[660,880],win:[392,523,659,784,1047],portal:[440,880,660],ability:[523,659],trap:[247,196]};
let ctx=null,settings={sound:true,volume:.45,music:false},timer=null,beat=0,loading=false,status='idle',epoch=0,pending=null,resuming=false;
const buffers=new Map(),active=new Set(),listeners=new Set();
const volume=()=>Math.max(0,Math.min(1,Number(settings.volume??.45)||0));
const enabled=()=>settings.sound&&volume()>0;
function report(state){status=state;for(const listener of listeners)listener(message());}
function message(){
 if(!enabled())return 'Efek suara nonaktif atau volume efek nol.';
 return {idle:'Ketuk Uji suara untuk mengaktifkan audio browser.',ready:'Audio browser siap. Gunakan Uji suara untuk memastikan terdengar.',playing:'Efek suara sedang/baru diputar.',blocked:'Audio belum aktif. Ketuk Uji suara dan pastikan tab tidak dibisukan.'}[status];
}
function subscribe(fn){listeners.add(fn);fn(message());return ()=>listeners.delete(fn);}
function track(node,stop){const entry={stop};active.add(entry);node.onended=()=>active.delete(entry);return entry;}
function haltEffects(){epoch++;pending=null;for(const entry of active){try{entry.stop();}catch{}}active.clear();}
function preload(){
 if(loading||!ctx?.decodeAudioData||typeof fetch!=='function')return;
 loading=true;
 for(const name of files)fetch('assets/sounds/'+name+'.wav').then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes)).then(buf=>buffers.set(name,buf)).catch(()=>{});
}
// Called synchronously in a trusted pointer, click or keyboard event. Retry on
// every gesture because browsers may suspend audio again after a tab switch.
function unlock(){
 try{
  const AudioContext=root.AudioContext||root.webkitAudioContext||root.window?.AudioContext||root.window?.webkitAudioContext;
  if(!ctx&&AudioContext){ctx=new AudioContext();ctx.onstatechange=()=>{if(ctx.state==='running')ready();else{clearInterval(timer);timer=null;report('idle');}};preload();}
  if(!ctx){report('idle');return Promise.resolve(false);}
  if(ctx.state==='running'){ready();return Promise.resolve(true);}
  const resumed=ctx.resume();resuming=true;
  return Promise.resolve(resumed).then(()=>{if(ctx.state==='running'){ready();return true;}report('blocked');return false;},()=>{report('blocked');return false;}).finally(()=>{resuming=false;});
 }catch{report('blocked');return Promise.resolve(false);}
}
function ready(){
 if(status!=='playing')report('ready');
 if(settings.music&&!timer)music();
 if(pending){const job=pending;pending=null;if(enabled()&&job.epoch===epoch)playEffect(job.name);}
}
function tone(freq,duration=.18,vol=.4,when=0,type='sine',isEffect=false){
 if(!ctx||ctx.state!=='running'||vol<=0)return;
 const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+when;
 osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,t);
 gain.gain.exponentialRampToValueAtTime(Math.max(.0001,vol*(isEffect?.32:.16)),t+.035);
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(ctx.destination);
 if(isEffect)track(osc,()=>osc.stop());osc.start(t);osc.stop(t+duration+.02);
}
function playEffect(name){
 if(!enabled()||ctx?.state!=='running')return false;
 try{
  if(buffers.has(name)&&ctx.createBufferSource){const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffers.get(name);gain.gain.value=volume()*2.4;source.connect(gain);gain.connect(ctx.destination);track(source,()=>source.stop());source.start();}
  else (sequences[name]||[330]).forEach((f,i)=>tone(f,.16,volume(),i*.075,name==='snake'?'triangle':'sine',true));
  report('playing');return true;
 }catch{return fallback(name);}
}
function fallback(name){
 if(!enabled()||!files.includes(name)){report('blocked');return false;}
 try{
  const Audio=root.Audio||root.window?.Audio;if(!Audio)throw Error('HTML audio unsupported');
  const media=new Audio('assets/sounds/'+name+'.wav');media.volume=Math.min(1,volume()*1.65);
  const entry=track(media,()=>{media.pause();media.currentTime=0;});
  Promise.resolve(media.play()).then(()=>{if(active.has(entry)&&enabled())report('playing');},()=>{active.delete(entry);report('blocked');});
  return true;
 }catch{report('blocked');return false;}
}
function effect(name){
 if(!enabled())return false;
 if(ctx?.state==='running')return playEffect(name);
 // Do not accumulate a backlog of AI step sounds while waiting for activation.
 if(name!=='step'||!pending)pending={name,epoch};
 const job=pending;
 if(!ctx&&!(root.AudioContext||root.webkitAudioContext||root.window?.AudioContext||root.window?.webkitAudioContext)){pending=null;return fallback(name);}
 if(resuming)return true;
 unlock().then(ok=>{if(!ok&&pending===job&&job?.epoch===epoch){pending=null;fallback(job.name);}});
 return true;
}
function music(){
 clearInterval(timer);timer=null;if(!ctx||ctx.state!=='running'||!settings.music)return;
 const notes=themes[settings.theme]||themes.forest,play=()=>{const idx=[0,2,1,3,4,2,1,0][beat++%8];tone(notes[idx],.6,settings.musicVolume??.12,0,'sine');if(beat%4===1)tone(notes[0]/2,1.8,(settings.musicVolume??.12)*.65,0,'triangle');};play();timer=setInterval(play,660);
}
function update(next){const changed=next.music!==settings.music||next.theme!==settings.theme||next.musicVolume!==settings.musicVolume;settings={...settings,...next};if(!enabled())haltEffects();if(changed)music();report(status);}
function bindGestures(doc){
 for(const type of ['pointerdown','click','keydown'])doc.addEventListener(type,e=>{if(e.isTrusted&&(enabled()||settings.music))unlock();},true);
}
function testSound(){if(!enabled()){report(status);return;}unlock();effect('roll');}
root.SLAudio={unlock,effect,update,subscribe,bindGestures,testSound,haltEffects};
})(globalThis);
