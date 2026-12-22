'use strict';
(()=> {
const C=SLConfig,R=SLRules,A=SLAI,U=SLUI,S=SLAudio,$=U.$;
const KEY='ular-tangga-v3-';
const get=(k,def)=>{try{const v=JSON.parse(localStorage.getItem(KEY+k));return v??def;}catch{return def;}};
let storageFailed=false;const put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v));return true;}catch{storageFailed=true;return false;}};
let prefs={...C.DEFAULTS,...get('prefs',{})},overall={...C.STATS,...get('stats',{})},saved=get('match',null),custom=null,s=null,paused=false,busy=false,skip=false,fast=false,notice='',timer=null,serial=0,debugDice=null,editor=null,editorFirst=null,editorUndo=[],editorOriginalName=null,editboards=Object.assign(Object.create(null),get('boards',{})),tutorialStep=0;
let lastLayout=get('last-board',saved?.initialBoard||saved?.board||null);
let drafts=Array.from({length:4},(_,i)=>({name:'Pemain '+(i+1),animal:null,color:C.COLORS[i],character:Object.keys(C.CHARACTERS)[i]}));
const modalOpen=()=>[...document.querySelectorAll('dialog')].some(d=>d.open);
function open(id){clearTimeout(timer);if(!$(id).open)$(id).showModal();}
function close(id){if($(id).open)$(id).close();}
function save(){if(s)put('match',s);else put('match',null);saved=s;}
function settings(){document.body.dataset.theme=prefs.theme;document.body.classList.toggle('dark',!!prefs.dark);document.body.classList.toggle('reduce',!!prefs.reduce);document.querySelectorAll('[data-pref]').forEach(e=>{const k=e.dataset.pref;if(e.type==='checkbox')e.checked=!!prefs[k];else e.value=prefs[k];});$('theme').value=prefs.theme;S.update(prefs);}
function validSaved(x){return x?.version===C.VERSION&&['ready','choose','finished'].includes(x.phase)&&Array.isArray(x.players)&&x.players.length>=2&&x.players.length<=4&&x.players.every(p=>Number.isInteger(p.pos)&&p.pos>=0&&p.pos<=100&&Object.hasOwn(C.ANIMALS,p.animal))&&R.validBoard(x.board).ok;}
function updateResume(){$('resume-btn').hidden=!validSaved(saved)||saved.phase==='finished';}
function modeData(){const m=$('mode').value;return {mode:m,count:m==='pvp'?Number($('count').value):2,style:m==='adventure'?'strategy':$('style').value};}
function readDrafts(){for(const el of document.querySelectorAll('#player-setup .setup-player')){const i=Number(el.dataset.index);drafts[i].name=el.querySelector('.player-name').value;drafts[i].color=el.querySelector('.player-color').value;drafts[i].character=el.querySelector('.player-character').value;}}
function levelOptions(){const old=Number($('level').value)||overall.level;const level=$('level');level.replaceChildren();for(let i=1;i<=10;i++){const opt=U.create('option','',i+(i>overall.level?' 🔒':''));opt.value=i;opt.disabled=i>overall.level;level.append(opt);}level.value=String(Math.min(old,overall.level));}
function refreshDrafts(){
 const {mode,count,style}=modeData();const root=$('player-setup');root.replaceChildren();
 for(let i=0;i<count;i++){
  const d=drafts[i],ai=mode==='cvc'||(mode==='pvc'||mode==='adventure')&&i===1;if(ai&&/^Pemain [1-4]$/.test(d.name))d.name=mode==='cvc'?'Komputer '+(i+1):'Komputer';if(!ai&&/^Komputer( [1-4])?$/.test(d.name))d.name='Pemain '+(i+1);const card=U.create('div','setup-player');card.dataset.index=i;card.style.setProperty('--player',d.color);
  const top=U.create('div','setup-player-top');top.append(U.avatar({...d,color:d.color,name:d.name},i),U.create('strong','',ai?'Komputer '+(mode==='cvc'?i+1:''):('Pemain '+(i+1))));card.append(top);
  const fields=U.create('div','fields'),l1=U.create('label','','Nama'),input=U.create('input','player-name');input.maxLength=24;input.value=d.name;input.placeholder=ai?'Komputer':'Pemain '+(i+1);input.setAttribute('aria-label','Nama pemain '+(i+1));l1.append(input);const l2=U.create('label','','Warna'),color=U.create('input','player-color');color.type='color';color.value=d.color;color.setAttribute('aria-label','Warna pemain '+(i+1));l2.append(color);fields.append(l1,l2);card.append(fields);
  const animals=U.create('div','animal-select');for(const [key,[icon,name]] of Object.entries(C.ANIMALS)){const b=U.create('button','animal-choice',icon);b.type='button';b.dataset.animal=key;b.setAttribute('aria-label',name+' pemain '+(i+1));b.title=name;b.setAttribute('aria-pressed',String(d.animal===key));b.disabled=drafts.slice(0,count).some((v,j)=>j!==i&&v.animal===key);b.addEventListener('click',()=>{readDrafts();drafts[i].animal=key;refreshDrafts();});animals.append(b);}card.append(animals);
  const label=U.create('label','character-label','Karakter'),sel=U.create('select','player-character');for(const [key,[name,description]] of Object.entries(C.CHARACTERS)){let o=U.create('option','',name+(style==='strategy'?' · '+description:''));o.value=key;sel.append(o);}sel.value=d.character;label.append(sel);label.hidden=style!=='strategy';card.append(label);root.append(card);
 }
}
function setupMode(){
 readDrafts();const {mode,style}=modeData();$('count-label').hidden=mode!=='pvp';$('ai-label').hidden=!['pvc','cvc'].includes(mode);$('level-label').hidden=mode!=='adventure';$('style').disabled=mode==='adventure';$('board-label').hidden=mode==='adventure';$('adventure-info').hidden=mode!=='adventure';
 if(mode==='adventure'){$('style').value='strategy';const l=C.LEVELS[Number($('level').value||1)-1];$('adventure-info').textContent='Level '+$('level').value+' · '+C.PRESETS[l[0]][0]+' · '+l[2];}
 refreshDrafts();
}
function getOptions(){
 const {mode,style,count}=modeData();let preset=$('preset').value,ai=$('difficulty').value,events=prefs.events,extra=false,level=null,startEnergy;
 if(mode==='adventure'){level=Number($('level').value);if(level>overall.level||level<1)throw Error('Level belum terbuka.');const l=C.LEVELS[level-1];[preset,ai]=l;extra=!!l[5];events=!!l[6];startEnergy=l[7];}
 return {mode,style,count,preset,ai,events,collision:prefs.collision,end:prefs.end,level,extra,...(startEnergy?{startEnergy}:{})};
}
function newFromSetup(){
 readDrafts();const o=getOptions(),players=drafts.slice(0,o.count).map((d,i)=>({...d,name:d.name.trim().slice(0,24)||'Pemain '+(i+1),ai:o.mode==='cvc'||(['pvc','adventure'].includes(o.mode)&&i===1)}));
 if(players.some(p=>!Object.hasOwn(C.ANIMALS,p.animal)))throw Error('Pilih binatang untuk masing-masing pemain.');
 if(new Set(players.map(p=>p.animal)).size!==players.length)throw Error('Binatang harus berbeda.');
 if(new Set(players.map(p=>p.color.toLowerCase())).size!==players.length)throw Error('Warna harus berbeda.');
 const b=o.preset==='custom'?custom:R.presetBoard(o.preset,Math.random,o.ai,o.extra,lastLayout);if(!b)throw Error('Papan editor belum dipilih.');
 launch(R.createGame(o,players,b));
}
function flags(){return {busy,paused,fast,notice};}
function render(){if(s)U.render(s,flags());}
function renderControls(){if(s)U.renderControls(s,flags());}
function launch(game){serial++;clearTimeout(timer);s=game;lastLayout=R.clone(game.initialBoard||game.board);put('last-board',lastLayout);busy=false;paused=false;skip=false;notice='';$('setup').hidden=true;$('play').hidden=false;save();render();window.scrollTo(0,0);if(s.winner!==null)finish();else schedule();}
function mainMenu(){serial++;clearTimeout(timer);U.skipAnimations();busy=false;paused=false;skip=false;$('play').hidden=true;$('setup').hidden=false;close('win-dialog');saved=s;updateResume();window.scrollTo(0,0);}
function schedule(){clearTimeout(timer);if(!s||busy||paused||modalOpen()||s.winner!==null||$('play').hidden)return;
 const p=s.players[s.turn];if(!p.ai)return;const v=serial;timer=setTimeout(async()=>{if(v!==serial||paused||busy||modalOpen())return;try{if(s.phase==='ready')await doRoll(true);else if(s.phase==='choose'){const plan=A.play(s,Math.random);busy=true;notice=plan.reason;save();render();await wait((fast||prefs.reduce)?50:400);if(v!==serial)return;busy=false;await doResolve(true);}}catch(e){notice=e.message;busy=false;render();}},fast||prefs.reduce?50:270);
}
let previousSpeed='normal';
const scale=()=>prefs.reduce||skip?0:fast||prefs.speed==='fast'?.30:prefs.speed==='slow'?1.35:1;
async function wait(ms){let remaining=ms*scale();while(remaining>0&&!skip&&!prefs.reduce){await new Promise(r=>setTimeout(r,Math.min(30,remaining)));if(!paused)remaining-=30;}while(paused&&!skip)await new Promise(r=>setTimeout(r,30));}
function showNotice(msg){notice=msg;$('turn-notice').textContent=msg;}
async function doRoll(ai=false){
 if(!s||busy||paused||modalOpen()||s.phase!=='ready'||s.players[s.turn].ai!==ai)return;
 busy=true;skip=false;const v=serial;R.roll(s,Math.random,debugDice);debugDice=null;save();S.effect('roll');renderControls();showNotice(s.players[s.turn].name+' melempar dadu…');
 const ds=[...$('dice').querySelectorAll('.die')];ds.forEach(e=>e.classList.add('rolling'));for(let k=0;k<5&&!skip;k++){ds.forEach((e,j)=>e.querySelector('span').textContent=U.face((k+j)%6+1));await wait(80);if(v!==serial)return;}
 busy=false;notice='';render();if(s.options.style==='classic'){await doResolve(ai);}else schedule();
}
function selected(i){if(!s||busy||paused||modalOpen()||s.players[s.turn].ai)return;try{R.choose(s,i);const m=R.preview(s,s.rolls[i]);notice='Dadu '+m.dice+' → '+m.to+(m.kind==='snake'?(m.blocked?' · Gigitan ditahan':' · '+C.TYPES[m.link.type][2]):m.kind==='ladder'?' · Naik tangga':C.SPECIAL[m.kind]?' · '+C.SPECIAL[m.kind][2]:'');save();render();}catch{}}
async function animateMove(m){
 const i=m.player,old=m.from;let here=old;
 if(prefs.reduce||skip){U.setPiece(i,m.to);return;}
 for(const n of m.path){if(skip)break;await U.animatePiece(i,here,n,170*scale());here=n;S.effect('step');if(paused)await wait(0);}
 if(skip){U.setPiece(i,m.to);return;}
 if(m.kind==='ladder'){S.effect('ladder');showNotice('Naik tangga ke '+m.to+'!');const a=U.center(m.landing),b=U.center(m.to),points=Array.from({length:11},(_,k)=>({x:a.x+(b.x-a.x)*k/10,y:a.y+(b.y-a.y)*k/10}));for(const point of points){if(skip)break;U.setPiece(i,m.landing,point);await wait(95);}}
 if(m.kind==='snake'){
  const head=$('main-snake-'+m.landing);
  if(m.blocked){S.effect('blocked');U.biteText('🛡 AMAN!',m.landing);await wait(700);}
  else {
   S.effect('snake');if(prefs.vibrate&&navigator.vibrate)try{navigator.vibrate([90,45,90]);}catch{}
   $('board').classList.add('dramatic');const version=serial,p=s.players[i];
   showNotice('Ular '+C.TYPES[m.link.type][0]+' menerkam!');
   await SLSerpent.attack({board:$('board'),token:$('piece-'+i),type:m.link.type,
    points:U.snakePoints(m.landing,m.link.to),landing:U.tokenPos(m.landing,i),destination:U.tokenPos(m.to,i),
    icon:C.ANIMALS[p.animal][0],color:p.color,wait,cancelled:()=>skip||prefs.reduce||version!==serial,
    notify:msg=>showNotice(msg+' · '+p.name),headVisibility:visible=>{if(head)head.style.visibility=visible?'':'hidden';},
    playSound:phase=>S.effect(phase==='attack'?'snake':phase==='swallow'?'gulp':'pop')});
   if(version!==serial)return;U.setPiece(i,m.to);if(m.to!==m.link.to)showNotice('Checkpoint melindungi '+p.name+' di kotak '+m.to+'.');
  }
  if(head)head.classList.remove('snake-bite','open');$('board').classList.remove('dramatic');U.biteText('',m.to);
 }else if(m.kind==='portal'){S.effect('portal');U.biteText('✦',m.landing);await wait(450);U.setPiece(i,m.to);await wait(250);U.biteText('',m.to);}
 else if(['energy','trap','checkpoint'].includes(m.kind)){S.effect(m.kind==='trap'?'trap':'ability');U.biteText(C.SPECIAL[m.kind][0],m.to);await wait(500);U.biteText('',m.to);}
 U.setPiece(i,m.to);if(m.to>=95&&!prefs.reduce)$('board').classList.add('dramatic');await wait(100);$('board').classList.remove('dramatic');
}
async function doResolve(ai=false){
 if(!s||busy||paused||modalOpen()||s.phase!=='choose'||s.selected===null||s.players[s.turn].ai!==ai)return;
 busy=true;skip=false;const v=serial;renderControls();let move;
 try{move=R.resolve(s);save();showNotice(s.players[move.player].name+' bergerak '+move.from+' → '+move.to);await animateMove(move);}catch(e){showNotice(e.message);}
 if(v!==serial)return;busy=false;notice=move?.notes?.join(' · ')||'';render();if(s.winner!==null)finish();else schedule();
}
function power(key,delta){
 if(!s||busy||paused||s.players[s.turn].ai||s.phase!=='choose')return;
 try{let arg;if(key==='adjust')arg={index:s.selected,delta:Number(delta)};if(key==='push'){const rivals=s.players.filter(p=>p.id!==s.turn&&p.pos>p.checkpoint);if(!rivals.length)return;let target=rivals[0].id;if(rivals.length>1){const answer=prompt('Pilih nomor lawan: '+rivals.map(p=>(p.id+1)+'. '+p.name).join(', '),String(target+1));if(answer===null)return;target=Number(answer)-1;}arg={target};}R.ability(s,key,arg);S.effect('ability');save();render();}catch(e){showNotice(e.message);}
}
function pause(){if(!s||s.winner!==null)return;paused=!paused;U.pauseAnimations(paused);clearTimeout(timer);renderControls();showNotice(paused?'Permainan dijeda.':'Permainan dilanjutkan.');if(!paused)schedule();}
function speed(){if(busy){skip=true;paused=false;U.skipAnimations();U.pauseAnimations(false);renderControls();return;}fast=!fast;renderControls();showNotice(fast?'Animasi dipercepat.':'Kecepatan normal.');schedule();}
function metrics(p){const e=U.create('div','metrics');for(const [label,num] of [['Giliran',p.stats.turns],['Gigitan ular',p.stats.snakes],['Tangga',p.stats.ladders],['Kemampuan',p.stats.abilities]]){const m=U.create('div','metric');m.append(U.create('strong','',num),U.create('span','',label));e.append(m);}return e;}
function finish(){
 const p=s.players[s.winner],ach=R.achieved(s),l=s.options.level,passed=l&&R.passedLevel(s,l);
 if(!s.completed){overall.games++;if(!p.ai)overall.wins++;for(const x of s.players)for(const k of ['turns','snakes','ladders','abilities'])overall[k]+=x.stats[k];overall.achievements=[...new Set([...overall.achievements,...ach])];if(passed)overall.level=Math.max(overall.level,Math.min(10,l+1));put('stats',overall);s.completed=true;save();S.effect('win');}
 $('win-title').textContent=p.name+' menang! '+C.ANIMALS[p.animal][0];$('win-summary').textContent=l?(passed?'Level '+l+' lulus!':'Target level '+l+' belum terpenuhi. Coba lagi.'):'Berhasil mencapai kotak 100.';$('win-stats').replaceChildren(metrics(p));$('win-achievements').replaceChildren(...ach.map(a=>U.create('div','achievement','🏅 '+a)));$('win-next').hidden=!(passed&&l<10);
 if(!prefs.reduce){const conf=$('confetti');conf.replaceChildren();for(let i=0;i<45;i++){const el=U.create('i');el.style.left=Math.random()*100+'%';el.style.setProperty('--delay',Math.random()*.5+'s');el.style.setProperty('--drift',(Math.random()-.5)*140+'px');el.style.setProperty('--c',C.COLORS[i%6]);conf.append(el);}setTimeout(()=>conf.replaceChildren(),4000);}
 open('win-dialog');
}
function rematch(nextLevel=false){if(!s)return;let o=R.clone(s.options);if(nextLevel){const l=o.level+1,a=C.LEVELS[l-1];o={...o,level:l,preset:a[0],ai:a[1],extra:!!a[5],events:!!a[6]};delete o.startEnergy;if(a[7])o.startEnergy=a[7];}try{const b=o.preset==='custom'?R.clone(s.initialBoard):R.presetBoard(o.preset,Math.random,o.ai,o.extra,s.initialBoard);close('win-dialog');launch(R.createGame(o,s.players.map(p=>({name:p.name,animal:p.animal,color:p.color,character:p.character,ai:p.ai})),b));}catch(e){$('win-summary').textContent=e.message;}}
function showStats(){const e=$('stats-content');e.replaceChildren();const rows=U.create('div','metrics');for(const [label,n] of [['Pertandingan',overall.games],['Kemenangan manusia',overall.wins],['Giliran',overall.turns],['Gigitan ular',overall.snakes],['Tangga',overall.ladders],['Kemampuan',overall.abilities]]){const item=U.create('div','metric');item.append(U.create('strong','',n),U.create('span','',label));rows.append(item);}e.append(rows,U.create('p','','Petualangan: level '+overall.level+'/10'),U.create('h3','','Pencapaian'));for(const a of overall.achievements)e.append(U.create('div','achievement','🏅 '+a));if(!overall.achievements.length)e.append(U.create('p','muted','Belum ada pencapaian.'));if(s&& !$('play').hidden){e.append(U.create('h3','','Pertandingan saat ini'));s.players.forEach(p=>{e.append(U.create('strong','',p.name),metrics(p));});}open('stats-dialog');}
const tutorial=[['Mulai dari kotak 1','Lempar dadu, maju zigzag dan naik jika mendarat di kaki tangga. Waspadai kepala ular.','🎲 🐍 🪜'],['Pilih bidak','Setiap pemain memiliki binatang, warna, dan bentuk yang berbeda. Pilih mode Klasik atau Strategi.','🐱 🐢 🐼'],['Dua dadu, satu pilihan','Dalam Strategi, bandingkan tujuan kedua dadu. Gunakan energi untuk mengatur dadu, melempar ulang, mendorong, atau memasang perisai.','⚂ ⚄ ⚡'],['Raih finish','Dapatkan angka tepat untuk mencapai 100, atau aktifkan aturan Pantulan. Spasi untuk lempar, tombol 1 atau 2 untuk memilih.','🏁 🏆']];
function tutorialRender(){const t=tutorial[tutorialStep];$('tutorial-title').textContent=t[0];$('tutorial-body').textContent=t[1];$('tutorial-art').textContent=t[2];if(tutorialStep===0||tutorialStep===2){const b=U.create('button','tutorial-die','🎲 Coba lempar');b.type='button';b.addEventListener('click',()=>{b.textContent=tutorialStep===0?'🎲 '+U.face(1+Math.floor(Math.random()*6)):'Pilih: '+U.face(1+Math.floor(Math.random()*6))+' atau '+U.face(1+Math.floor(Math.random()*6));});$('tutorial-art').append(b);}$('tutorial-progress').style.width=(tutorialStep+1)/tutorial.length*100+'%';$('tutorial-next').textContent=tutorialStep===tutorial.length-1?'Mulai!':'Berikutnya';}
function help(){tutorialStep=0;tutorialRender();open('help-dialog');}
function finishTutorial(){put('tutorial',true);close('help-dialog');}
function editorStart(){editor=custom?R.clone(custom):{name:'Papan saya',links:[],specials:[],preset:'custom'};editorOriginalName=null;editorUndo=[];editorFirst=null;$('editor-name').value=editor.name;editorList();renderEditor();open('editor-dialog');}
function editorList(){const q=$('editor-saved');q.replaceChildren(U.create('option','','Pilih papan'));q.firstElementChild.value='';for(const name of Object.keys(editboards).sort()){const o=U.create('option','',name);o.value=name;q.append(o);}}
function renderEditor(){const check=R.validBoard(editor),e=$('editor-grid');e.replaceChildren();for(let row=0;row<10;row++)for(let col=0;col<10;col++){const r=9-row,n=r*10+(r%2?10-col:col+1),b=U.create('button','editor-cell',n);b.type='button';b.dataset.editorSquare=n;if(n===editorFirst)b.classList.add('selected');if(check.bad.includes(n))b.classList.add('invalid');const l=editor.links.find(x=>x.from===n||x.to===n),x=editor.specials.find(x=>x.at===n);if(l)b.append(U.create('span','',(l.kind==='snake'?'↓':l.kind==='ladder'?'↑':'✦')+(l.from===n?l.to:'←'+l.from)));else if(x)b.append(U.create('span','',C.SPECIAL[x.kind][0]));e.append(b);}
 $('editor-errors').textContent=check.ok?'Papan valid.':check.errors.join(' ');$('editor-errors').className=check.ok?'callout':'error';$('editor-save').disabled=!check.ok;$('editor-test').disabled=!check.ok;$('editor-undo').disabled=!editorUndo.length;$('editor-instruction').textContent=editorFirst?'Dari kotak '+editorFirst+' · pilih tujuan.':'Pilih kotak sesuai alat.';}
function editorClick(n){const kind=$('editor-tool').value;if(kind==='delete'){editorUndo.push(R.clone(editor));editor.links=editor.links.filter(l=>l.from!==n&&l.to!==n);editor.specials=editor.specials.filter(l=>l.at!==n);editorFirst=null;}
 else if(['snake','ladder','portal'].includes(kind)){if(editorFirst===null){editorFirst=n;renderEditor();return;}editorUndo.push(R.clone(editor));editor.links.push({kind,from:editorFirst,to:n,...(kind==='snake'?{type:Object.keys(C.TYPES)[editor.links.filter(x=>x.kind==='snake').length%4]}:{})});editorFirst=null;}
 else{editorUndo.push(R.clone(editor));editor.specials.push({kind,at:n});}renderEditor();}
function editorSave(){if(!R.validBoard(editor).ok)return;const name=$('editor-name').value.trim().slice(0,40)||'Papan saya';if(Object.hasOwn(editboards,name)&&name!==editorOriginalName&&!confirm('Ganti papan dengan nama ini?'))return;if(editorOriginalName&&name!==editorOriginalName)delete editboards[editorOriginalName];editor.name=name;editor.preset='custom';editboards[name]=R.clone(editor);editorOriginalName=name;put('boards',editboards);editorList();$('editor-saved').value=name;$('editor-instruction').textContent='Papan '+name+' tersimpan.';}
function editorTest(){if(!R.validBoard(editor).ok)return;editor.name=$('editor-name').value.trim()||'Papan saya';custom=R.clone(editor);const opt=$('preset').querySelector('[value=custom]');opt.hidden=false;opt.textContent='Editor: '+custom.name;$('mode').value='pvp';$('style').value='strategy';$('preset').value='custom';setupMode();close('editor-dialog');$('setup-status').textContent='Papan editor siap dimainkan.';}
function bind(){
 $('setup-form').addEventListener('submit',e=>{e.preventDefault();S.unlock();$('setup-error').hidden=true;try{if(validSaved(saved)&&saved.phase!=='finished'&&!confirm('Mulai baru dan ganti permainan tersimpan?'))return;newFromSetup();}catch(e){$('setup-error').textContent=e.message;$('setup-error').hidden=false;}});
 ['mode','style','count','level'].forEach(k=>$(k).addEventListener('change',setupMode));
 $('theme').addEventListener('change',e=>{prefs.theme=e.target.value;put('prefs',prefs);settings();});
 $('resume-btn').addEventListener('click',()=>{if(validSaved(saved)){S.unlock();launch(R.clone(saved));}});
 $('roll-btn').addEventListener('click',()=>doRoll());$('resolve-btn').addEventListener('click',()=>doResolve());$('dice').addEventListener('click',e=>{const b=e.target.closest('[data-die]');if(b)selected(Number(b.dataset.die));});
 $('ability-row').addEventListener('click',e=>{const b=e.target.closest('[data-power]');if(b)power(b.dataset.power,b.dataset.delta);});
 $('pause-btn').addEventListener('click',pause);$('speed-btn').addEventListener('click',speed);$('new-btn').addEventListener('click',async()=>{if(busy){skip=true;paused=false;U.skipAnimations();while(busy)await new Promise(r=>setTimeout(r,30));}if(!modalOpen())open('confirm-dialog');});
 $('confirm-new').addEventListener('click',()=>{close('confirm-dialog');mainMenu();s=null;saved=null;put('match',null);updateResume();});
 $('win-home').addEventListener('click',()=>{mainMenu();levelOptions();});$('win-rematch').addEventListener('click',()=>rematch());$('win-next').addEventListener('click',()=>rematch(true));
 $('settings-btn').addEventListener('click',()=>{settings();open('settings-dialog');});document.querySelectorAll('[data-pref]').forEach(e=>e.addEventListener('change',()=>{const k=e.dataset.pref;prefs[k]=e.type==='checkbox'?e.checked:e.type==='range'?Number(e.value):e.value;put('prefs',prefs);settings();if(prefs.reduce&&busy){skip=true;U.skipAnimations();}}));
 $('help-btn').addEventListener('click',help);$('tutorial-next').addEventListener('click',()=>{if(tutorialStep===tutorial.length-1)finishTutorial();else{tutorialStep++;tutorialRender();}});$('tutorial-skip').addEventListener('click',finishTutorial);
 $('stats-btn').addEventListener('click',showStats);$('game-stats-btn').addEventListener('click',showStats);
 $('cells').addEventListener('click',e=>{const b=e.target.closest('[data-square]');if(b)$('board-tooltip').textContent=b.title;});$('cells').addEventListener('mouseover',e=>{const b=e.target.closest('[data-square]');if(b)$('board-tooltip').textContent=b.title;});
 $('mobile-history').addEventListener('click',()=>$('history-panel').classList.toggle('open'));$('history-close').addEventListener('click',()=>$('history-panel').classList.remove('open'));
 document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>close(b.dataset.close)));document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',schedule));$('win-dialog').addEventListener('cancel',e=>{e.preventDefault();});
 $('editor-btn').addEventListener('click',editorStart);$('editor-grid').addEventListener('click',e=>{const b=e.target.closest('[data-editor-square]');if(b)editorClick(Number(b.dataset.editorSquare));});$('editor-tool').addEventListener('change',()=>{editorFirst=null;renderEditor();});$('editor-undo').addEventListener('click',()=>{if(editorUndo.length)editor=editorUndo.pop();editorFirst=null;renderEditor();});$('editor-clear').addEventListener('click',()=>{if(!confirm('Kosongkan seluruh papan editor?'))return;editorUndo.push(R.clone(editor));editor={name:'Papan saya',links:[],specials:[],preset:'custom'};editorFirst=null;renderEditor();});$('editor-save').addEventListener('click',editorSave);$('editor-test').addEventListener('click',editorTest);$('editor-load').addEventListener('click',()=>{const key=$('editor-saved').value;if(key&&Object.hasOwn(editboards,key)){editor=R.clone(editboards[key]);editorOriginalName=key;editorFirst=null;editorUndo=[];$('editor-name').value=key;renderEditor();}});
 $('editor-delete').addEventListener('click',()=>{const key=$('editor-saved').value;if(key&&Object.hasOwn(editboards,key)&&confirm('Hapus papan '+key+' dari penyimpanan?')){delete editboards[key];if(editorOriginalName===key)editorOriginalName=null;put('boards',editboards);editorList();$('editor-instruction').textContent='Papan tersimpan dihapus.';}});
 document.addEventListener('keydown',e=>{if(!s||$('play').hidden||modalOpen()||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)||busy||paused||s.players[s.turn].ai)return;if(e.code==='Space'){e.preventDefault();if(s.phase==='ready')doRoll();else if(s.selected!==null)doResolve();}else if(e.key==='1'||e.key==='2')selected(Number(e.key)-1);});
 document.addEventListener('pointerdown',S.unlock,{once:true});
}
function initialize(){
 // Old invite links are still supported by the unchanged, separate online version.
 if(new URLSearchParams(location.search).has('room')&&location.protocol!=='file:'){location.replace('online.html'+location.search);return;}
 if(location.protocol==='file:')$('online-link').title='Online membutuhkan hosting HTTPS.';
 settings();U.mini();levelOptions();refreshDrafts();setupMode();bind();updateResume();
 if(!get('tutorial',false))help();
 if(storageFailed)$('setup-status').textContent='Penyimpanan lokal tidak tersedia.';
 if(new URLSearchParams(location.search).get('debug')==='1')window.SLDebug={dice:(...v)=>{if(v.some(x=>!Number.isInteger(x)||x<1||x>6))throw Error('Dadu 1–6');debugDice=v;},state:()=>R.clone(s)};
 if(location.protocol==='https:'&&'serviceWorker'in navigator){const manifest=document.createElement('link');manifest.rel='manifest';manifest.href='manifest.json';document.head.append(manifest);navigator.serviceWorker.register('sw.js').catch(()=>{});let installEvent;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install-btn').hidden=false;});$('install-btn').addEventListener('click',async()=>{if(installEvent){await installEvent.prompt();installEvent=null;$('install-btn').hidden=true;}});}
}
initialize();
})();
