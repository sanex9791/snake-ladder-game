'use strict';
(function(root){
let ctx=null,settings={},timer=null,beat=0;const themes={forest:[261.63,329.63,392,523.25,440],space:[220,261.63,329.63,440,523.25],ocean:[196,246.94,293.66,392,493.88],batik:[261.63,293.66,349.23,392,466.16]};
function unlock(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().then(music).catch(()=>{});music();}catch{}}
function tone(freq,duration=.18,vol=.4,when=0,type='sine'){if(!ctx||ctx.state!=='running'||vol<=0)return;const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+when;osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,vol*.16),t+.035);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+duration+.02);}
function effect(name){if(!settings.sound)return;const v=settings.volume??.45;const seq={roll:[220,280,330],step:[420],ladder:[392,494,587,784],snake:[330,247,196],gulp:[260,150,95],pop:[420,780],blocked:[660,880],win:[392,523,659,784,1047],portal:[440,880,660],ability:[523,659],trap:[247,196]}[name]||[330];seq.forEach((f,i)=>tone(f,.16,v,i*.075,name==='snake'?'triangle':'sine'));}
function music(){clearInterval(timer);timer=null;if(!ctx||ctx.state!=='running'||!settings.music)return;const notes=themes[settings.theme]||themes.forest,play=()=>{const idx=[0,2,1,3,4,2,1,0][beat++%8];tone(notes[idx],.6,settings.musicVolume??.12,0,'sine');if(beat%4===1)tone(notes[0]/2,1.8,(settings.musicVolume??.12)*.65,0,'triangle');};play();timer=setInterval(play,660);}
function update(next){const changed=next.music!==settings.music||next.theme!==settings.theme||next.musicVolume!==settings.musicVolume;settings={...next};if(changed)music();}
root.SLAudio={unlock,effect,update};
})(globalThis);
