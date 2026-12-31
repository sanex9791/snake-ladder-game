'use strict';

/**
 * Pure game rules. The same functions are used by the browser and Node tests.
 * Links intentionally have unique endpoints, so one roll can trigger one link.
 */
const SnakesLadders = (() => {
  const COLS=10, ROWS=10, FINISH=COLS*ROWS, BOARD_VERSION='10x10-animals-v2', LEGACY_VERSION='10x10-animals-v1';
  const R=typeof module!=='undefined'&&module.exports?require('./rules.js'):globalThis.SLRules;
  const LADDERS=Object.freeze({3:24,8:31,15:46,28:52,41:63,57:77,69:92,74:95});
  const SNAKES=Object.freeze({17:5,33:12,48:26,61:39,71:50,86:65,98:79});
  const LEGACY_BOARD=Object.freeze({ladders:LADDERS,snakes:SNAKES});
  const linksOf=board=>[...Object.entries(board.ladders).map(([from,to])=>({kind:'ladder',from:+from,to})),...Object.entries(board.snakes).map(([from,to])=>({kind:'snake',from:+from,to,type:'cobra'}))];
  const validLayout=b=>!!b&&typeof b.ladders==='object'&&b.ladders!==null&&!Array.isArray(b.ladders)&&typeof b.snakes==='object'&&b.snakes!==null&&!Array.isArray(b.snakes)&&R.validBoard({links:linksOf(b),specials:[]}).ok;
  const boardFor=match=>{if(match.boardVersion===LEGACY_VERSION)return LEGACY_BOARD;if(match.boardVersion!==BOARD_VERSION||!match.board)throw Error('Papan room tidak valid.');return match.board;};
  function generateBoard(rng=Math.random,previous=null){
    const old=previous&&R.layoutSignature({links:linksOf(previous)});
    for(let i=0;i<20;i++){
      const source=R.presetBoard('classic',rng,'medium'),ladders={},snakes={};
      // Retain the classic online balance of eight ladders and seven snakes.
      for(const l of source.links){if(l.kind==='ladder')ladders[l.from]=l.to;else if(l.kind==='snake'&&Object.keys(snakes).length<7)snakes[l.from]=l.to;}
      const b={ladders,snakes};if(validLayout(b)&&R.layoutSignature({links:linksOf(b)})!==old)return b;
    }
    throw Error('Papan baru belum berhasil diacak. Silakan coba lagi.');
  }
  const ANIMALS=Object.freeze({
    cat:{icon:'🐱',name:'Kucing'},dog:{icon:'🐶',name:'Anjing'},
    rabbit:{icon:'🐰',name:'Kelinci'},panda:{icon:'🐼',name:'Panda'},
    fox:{icon:'🦊',name:'Rubah'},lion:{icon:'🦁',name:'Singa'},
    frog:{icon:'🐸',name:'Katak'},turtle:{icon:'🐢',name:'Kura-kura'},
    tiger:{icon:'🐯',name:'Harimau'},bear:{icon:'🐻',name:'Beruang'},
    monkey:{icon:'🐵',name:'Monyet'},elephant:{icon:'🐘',name:'Gajah'}
  });
  const validAnimal=value=>typeof value==='string'&&Object.hasOwn(ANIMALS,value);
  const MODES = Object.freeze({
    pvp: [{name:'Pemain 1',ai:false},{name:'Pemain 2',ai:false}],
    pvc: [{name:'Pemain 1',ai:false},{name:'Komputer',ai:true}],
    cvc: [{name:'Komputer 1',ai:true},{name:'Komputer 2',ai:true}]
  });
  function createMatch(mode='pvp',rng=Math.random,previous=null) {
    if (!Object.hasOwn(MODES, mode)) throw new RangeError('Mode tidak valid');
    return {mode,boardVersion:BOARD_VERSION,board:generateBoard(rng,previous), players:MODES[mode].map(p=>({...p,position:0,animal:null})), turn:0, winner:null, history:[], rolls:0};
  }
  function gridPosition(number) {
    if (!Number.isInteger(number)||number<1||number>FINISH) throw new RangeError('Kotak tidak valid');
    const row=Math.floor((number-1)/COLS), offset=(number-1)%COLS;
    return {row:ROWS-1-row,col:row%2===0?offset:COLS-1-offset};
  }
  function rollDice(random=Math.random) {
    return Math.min(6, Math.max(1, Math.floor(random()*6)+1));
  }
  function planMove(position,dice,board=LEGACY_BOARD) {
    if (!Number.isInteger(dice)||dice<1||dice>6||!Number.isInteger(position)||position<0||position>=FINISH) throw new RangeError('Langkah tidak valid');
    const landing=position+dice;
    if(landing>FINISH) return {from:position,dice,path:[],landing:position,to:position,kind:'overshoot'};
    const path=Array.from({length:dice},(_,i)=>position+i+1);
    const ladder=board.ladders[landing], snake=board.snakes[landing];
    return {from:position,dice,path,landing,to:ladder??snake??landing,kind:ladder?'ladder':snake?'snake':landing===FINISH?'win':'normal'};
  }
  function applyRoll(match,dice) {
    if(match.winner!==null) throw new Error('Permainan telah berakhir');
    const player=match.turn;
    const movement=planMove(match.players[player].position,dice,boardFor(match));
    match.players[player].position=movement.to;
    match.rolls++;
    const entry={...movement,player,number:match.rolls};
    match.history.push(entry);
    if(movement.to===FINISH) match.winner=player;
    else match.turn=1-player;
    return entry;
  }
  return {COLS,ROWS,FINISH,BOARD_VERSION,LEGACY_VERSION,ANIMALS,validAnimal,LADDERS,SNAKES,LEGACY_BOARD,boardFor,validLayout,generateBoard,MODES,createMatch,gridPosition,rollDice,planMove,applyRoll};
})();
if(typeof module!=='undefined' && module.exports) module.exports=SnakesLadders;

if(typeof document!=='undefined') {
  (() => {
    const {COLS,ROWS,FINISH,BOARD_VERSION,ANIMALS,validAnimal,boardFor,createMatch,gridPosition,rollDice,planMove,applyRoll}=SnakesLadders;
    const $=id=>document.getElementById(id);
    const SPEEDS={slow:{step:400,roll:1100,link:1200,ai:1100},normal:{step:225,roll:750,link:800,ai:700},fast:{step:90,roll:360,link:400,ai:220}};
    let preferences={sound:true,music:true,musicVolume:.35,speed:'normal'};
    try {
      const saved=JSON.parse(localStorage.getItem('ular-tangga-settings-v1')||'{}');
      if(typeof saved.sound==='boolean')preferences.sound=saved.sound;
      if(typeof saved.music==='boolean')preferences.music=saved.music;
      if(Number.isFinite(saved.musicVolume))preferences.musicVolume=Math.max(0,Math.min(1,saved.musicVolume));
      if(Object.hasOwn(SPEEDS,saved.speed))preferences.speed=saved.speed;
    } catch { /* localStorage can be unavailable for local files / privacy mode. */ }
    let roomLobby=true,localReady=false, localAnimals=['cat','panda'], roomAnimal=null;
    let match=createMatch(), busy=false, paused=false, generation=0, aiTimer=null;
    let displayPositions=[0,0], activeMessage='Bidak awal siap. Buat ruang atau gabung dengan kode undangan.';
    const S=SLAudio;S.update({...preferences,volume:.65});
    let roomSession=null, roomState=null, roomAction='create', roomPending=false, roomRequest=false, roomTimer=null, roomConnection='', roomActionError='', roomLastActivity=Date.now(), roomPaused=false;
    const ROOM_SESSION_KEY='ular-tangga-online-10x10-animals-v1';
    const ART_W=COLS*100, ART_H=ROWS*100;
    let zoomMode='fit', autoFollow=true;
    const onlineMode=()=>roomSession!==null;
    const snakeArt=new Map();
    // Shared reference-inspired art; room rules and server dice remain untouched.
    const snakeTypes=['cobra','viper','python','krait'];
    const snakeSprites=new Map();
    let activeSnake=null;
    for(const type of snakeTypes)for(const pose of ['head','bite']){
      const img=new Image();
      img.addEventListener('load',()=>drawBoard());
      img.src='assets/images/'+type+'-'+pose+'.png';
      snakeSprites.set(type+'-'+pose,img);
    }
    const modalIds=['settings-dialog','help-dialog','new-dialog','win-dialog','room-dialog'];
    const openModal=()=>modalIds.some(id=>$(id).open);
    const blocked=()=>!onlineMode()&&(paused||openModal());
    const timings=()=>SPEEDS[preferences.speed];
    const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    // Cancellation prevents old animations and asynchronous AI from changing a new match.
    async function waitActive(ms,version) {
      let remaining=ms;
      while(remaining>0||blocked()){
        if(version!==generation)return false;
        const interval= Math.min(remaining||35,35);
        await delay(interval);
        if(!blocked())remaining-=interval;
      }
      return version===generation;
    }
    function saveSettings(){
      try {localStorage.setItem('ular-tangga-settings-v1',JSON.stringify(preferences));} catch {}
    }
    function sound(name){S.effect(name);}
    function haltSound(){S.haltEffects();}
    function center(number) {
      const {row,col}=gridPosition(number);
      return {x:col*100+50,y:row*100+53};
    }
    function boardCells(){
      const {ladders:LADDERS,snakes:SNAKES}=boardFor(match);
      $('cells').replaceChildren();
      const frag=document.createDocumentFragment();
      const byCoordinate=Array(FINISH);
      for(let n=1;n<=FINISH;n++){
        const {row,col}=gridPosition(n);
        byCoordinate[row*COLS+col]=n;
      }
      byCoordinate.forEach((n,index)=>{
        const cell=document.createElement('div');
        cell.className='cell tone-'+((Math.floor(index/COLS)*3+(index%COLS)*2)%5);
        if(n===FINISH)cell.classList.add('finish');
        if(n===1)cell.classList.add('first');
        cell.dataset.number=n;
        const num=document.createElement('span');num.className='cell-num';num.textContent=n;cell.append(num);
        if(n===FINISH){const star=document.createElement('span');star.className='finish-star';star.textContent='★';star.setAttribute('aria-hidden','true');cell.append(star);}
        let label='Kotak '+n;
        if(LADDERS[n])label+=': tangga ke '+LADDERS[n];
        if(SNAKES[n])label+=': ular ke '+SNAKES[n];
        cell.title=label;cell.setAttribute('aria-label',label);
        if(LADDERS[n]||SNAKES[n]){
          const tag=document.createElement('span');tag.className='link-marker '+(LADDERS[n]?'up':'down');
          tag.textContent=(LADDERS[n]?'↑':'↓')+(LADDERS[n]||SNAKES[n]);cell.append(tag);
        }
        frag.append(cell);
      });
      $('cells').append(frag);
    }
    function line(ctx,x1,y1,x2,y2,width,color){
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.stroke();
    }
    // Draw original board illustrations relative to actual grid coordinates.
    function drawLadder(ctx,from,to){
      const a=center(from), b=center(to), dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
      const nx=-dy/length,ny=dx/length,half=11, rungs=Math.max(3,Math.floor(length/35));
      ctx.save();
      for(let side of [-1,1]){
        const x=nx*half*side,y=ny*half*side;
        line(ctx,a.x+x,a.y+y,b.x+x,b.y+y,7,'#86552b');
        line(ctx,a.x+x,a.y+y,b.x+x,b.y+y,4.5,'#e5ae5d');
      }
      for(let k=0;k<=rungs;k++){
        const t=k/rungs, x=a.x+dx*t, y=a.y+dy*t;
        line(ctx,x-nx*half,y-ny*half,x+nx*half,y+ny*half,7,'#86552b');
        line(ctx,x-nx*half,y-ny*half,x+nx*half,y+ny*half,3,'#f6ce88');
      }
      ctx.restore();
    }
    function drawSnake(ctx,from,to,index,routes){
      const type=snakeTypes[index%snakeTypes.length],pts=routes.get(from);snakeArt.set(from,pts);
      SLSerpent.canvasBody(ctx,pts,type);
    }
    function drawSnakeHead(ctx,from,index){
      if(activeSnake?.from===from&&activeSnake.version===generation)return;
      const pts=snakeArt.get(from);if(!pts)return;
      const type=snakeTypes[index%snakeTypes.length],head=pts[0],box=SLSerpent.headBox(head,86);
      const img=snakeSprites.get(type+'-bite');ctx.save();
      if(img?.complete&&img.naturalWidth){ctx.translate(box.x*2+box.size,0);ctx.scale(-1,1);ctx.drawImage(img,box.x,box.y,box.size,box.size);}
      else{ctx.beginPath();ctx.ellipse(head.x,head.y,20,18,0,0,Math.PI*2);ctx.fillStyle=SLSerpent.PALETTES[type].back;ctx.fill();ctx.strokeStyle=SLSerpent.PALETTES[type].edge;ctx.lineWidth=3;ctx.stroke();}
      ctx.restore();
    }
    function drawBoard(){
      const canvas=$('board-art'),ctx=canvas.getContext('2d');
      if(!ctx)return;
      ctx.clearRect(0,0,ART_W,ART_H);snakeArt.clear();
      const {ladders:LADDERS,snakes:SNAKES}=boardFor(match);
      const links=[...Object.entries(SNAKES).map(([from,to],i)=>({kind:'snake',from:+from,to,type:snakeTypes[i%snakeTypes.length]})),...Object.entries(LADDERS).map(([from,to])=>({kind:'ladder',from:+from,to}))];
      const routes=SLSerpent.planRoutes(links,center);
      Object.entries(SNAKES).forEach(([from,to],index)=>drawSnake(ctx,+from,to,index,routes));
      Object.entries(LADDERS).forEach(([from,to])=>drawLadder(ctx,+from,to));
      Object.keys(SNAKES).forEach((from,index)=>drawSnakeHead(ctx,+from,index));
    }
    function focusPoint(p,force=false){
      if(!autoFollow&&!force)return;
      const view=$('board-viewport'), board=$('board');
      const x=p.x/ART_W*board.clientWidth,y=p.y/ART_H*board.clientHeight;
      const pad=Math.min(75,view.clientWidth*.18,view.clientHeight*.18);
      if(force||x<view.scrollLeft+pad||x>view.scrollLeft+view.clientWidth-pad||y<view.scrollTop+pad||y>view.scrollTop+view.clientHeight-pad){
        view.scrollTo({left:Math.max(0,x-view.clientWidth/2),top:Math.max(0,y-view.clientHeight/2),behavior:'instant'});
      }
    }
    function focusPlayer(index,force=false){focusPoint(center(displayPositions[index]||1),force);}
    function setZoom(mode){
      zoomMode=mode;
      const view=$('board-viewport'),board=$('board');
      const size=mode==='fit'?Math.max(24,Math.floor((view.clientWidth-1)/COLS)):mode==='large'?100:mode==='small'?48:76;
      board.style.setProperty('--cell-size',size+'px');view.style.setProperty('--board-cell-size',size+'px');
      board.classList.toggle('overview',mode==='fit');
      $('zoom-select').value=mode;
      const target=busy?match.turn:match.winner??match.turn;
      focusPlayer(target,true);
    }
    function onlineTokenPoint(number,index){return SLBoardVisual.tokenLayout(gridPosition,number,index,displayPositions);}
    function placeOnlineToken(index,animate=false){
      const number=displayPositions[index],token=$('token-'+index);
      $('start-'+index).hidden=number!==0;token.hidden=!number;
      if(!number)return;
      const p=onlineTokenPoint(number,index);
      token.style.setProperty('--piece-size',p.diameter/10+'%');token.style.setProperty('--piece-font',p.diameter*.68/10+'cqw');
      token.style.transition=animate?'left '+Math.min(timings().step*.85,190)+'ms ease-out, top '+Math.min(timings().step*.85,190)+'ms ease-out':'none';
      token.style.left=p.x/ART_W*100+'%';token.style.top=p.y/ART_H*100+'%';
      if(animate)focusPoint(p);
    }
    function moveToken(index,number,animate=true){
      const old=displayPositions[index];displayPositions[index]=number;
      $('start-empty').hidden=displayPositions.some(p=>p===0);
      displayPositions.forEach((at,i)=>{if(i===index||at===old||at===number)placeOnlineToken(i,animate&&i===index);});
      $('pos-'+index).textContent=number;$('progress-'+index).style.width=number/FINISH*100+'%';
    }
    function renderDice(value){
      $('dice').dataset.value=value;
      $('dice').setAttribute('aria-label','Dadu: '+value);
    }
    function animalIcon(animal,fallback='?'){return validAnimal(animal)?ANIMALS[animal].icon:fallback;}
    function animalLabel(animal){return validAnimal(animal)?ANIMALS[animal].name:'Belum memilih';}
    function updatePiece(index,animal){
      const icon=animalIcon(animal,String(index+1)),name=animalLabel(animal);
      $('token-'+index).querySelector('span').textContent=icon;
      $('token-'+index).title=name;
      $('start-'+index).textContent=icon;$('start-'+index).title=name;
      $('avatar-'+index).textContent=icon;$('avatar-'+index).title=name;
      $('find-player-'+index).querySelector('.mini-token').textContent=icon;
      $('animal-name-'+index).textContent=name;
    }
    function fillAnimalPicker(container,callback){
      for(const [key,animal] of Object.entries(ANIMALS)){
        const button=document.createElement('button');
        button.type='button';button.className='animal-option';button.dataset.animal=key;button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',animal.name);
        const icon=document.createElement('span');icon.className='animal-emoji';icon.textContent=animal.icon;
        const label=document.createElement('span');label.textContent=animal.name;button.append(icon,label);
        button.addEventListener('click',()=>callback(key));container.append(button);
      }
    }
    function updatePicker(container,selected,unavailable=null){
      for(const button of container.querySelectorAll('button')){
        button.setAttribute('aria-pressed',String(button.dataset.animal===selected));
        button.disabled=button.dataset.animal===unavailable;
      }
    }
    function renderSelection(){
      $('animal-setup').hidden=onlineMode()||localReady;
      if(onlineMode()||localReady)return;
      for(let i=0;i<2;i++){
        $('pick-label-'+i).textContent=match.players[i].name;
        $('pick-summary-'+i).textContent=animalLabel(localAnimals[i]);
        updatePicker($('pick-'+i),localAnimals[i],localAnimals[1-i]);
      }
      $('animal-heading').textContent=roomLobby?'Bidak awal':'Pilih bidak binatang';$('animal-setup-note').textContent=roomLobby?'Bidak siap untuk membuat atau bergabung ke ruang. Anda dapat menggantinya.':'Pilih dua binatang berbeda. Bidak bawaan sudah siap.';
      $('start-game').hidden=roomLobby;$('start-game').disabled=!localAnimals.every(validAnimal)||localAnimals[0]===localAnimals[1];
    }
    function chooseLocal(index,key){
      if(onlineMode()||localReady||key===localAnimals[1-index])return;
      localAnimals[index]=key;match.players[index].animal=key;render();
    }
    function startLocal(){
      if(roomLobby||onlineMode()||localReady||!localAnimals.every(validAnimal)||localAnimals[0]===localAnimals[1])return;
      localReady=true;
      match.players.forEach((p,i)=>p.animal=localAnimals[i]);
      activeMessage=match.players[0].name+' mendapat giliran pertama. '+(match.players[0].ai?'Komputer akan melempar otomatis.':'Lempar dadu untuk mulai!');
      render();scheduleAI();
    }
    function render(){
      match.players.forEach((p,i)=>{
        $('name-'+i).textContent=p.name;updatePiece(i,p.animal);
        $('type-'+i).textContent=onlineMode()?(i===roomState?.yourSeat?'Anda · Online':roomState?.status==='waiting'?'Menunggu pemain':'Teman · Online'):p.ai?'Komputer · otomatis':'Manusia';
        const isActive=match.winner===null&&match.turn===i&&(onlineMode()?roomState?.status==='playing':localReady);
        $('turn-'+i).hidden=!isActive;
        $('player-'+i).classList.toggle('active',isActive);
        $('token-'+i).classList.toggle('active',isActive);
        $('pos-'+i).textContent=displayPositions[i];$('progress-'+i).style.width=displayPositions[i]/FINISH*100+'%';
      });
      $('round-number').textContent='Ronde '+(Math.floor(match.rolls/2)+1);
      $('mode-select').value=onlineMode()||roomLobby?'online':match.mode;
      const winner=match.winner!==null;
      const player=match.players[match.turn];
      $('current-player').textContent=winner?match.players[match.winner].name+' menang!':player.name;
      $('roll-button').disabled=winner||busy||blocked()||player.ai||!localReady;
      $('roll-label').textContent=winner?'Permainan selesai':!localReady?(roomLobby?'Buat / gabung ruang':'Mulai permainan'):paused?'Dijeda':busy?'Sedang bergerak…':player.ai?'Komputer bermain…':'Lempar Dadu';
      $('pause-button').disabled=winner||!localReady;
      $('pause-label').textContent=paused?'Lanjutkan':'Jeda';
      $('pause-icon').textContent=paused?'▶':'Ⅱ';
      $('game-tag').textContent=winner?'Selesai':!localReady?(roomLobby?'Siap membuat ruang':'Bidak siap'):paused?'Dijeda':busy?'Berjalan':match.rolls?'Sedang bermain':'Siap bermain';
      $('game-tag').className='live-tag'+(winner?' won':paused?' paused':'');
      $('board-message').textContent=paused&&!winner?'Permainan dijeda. Tekan Lanjutkan untuk melanjutkan.':activeMessage;
      $('dice').style.animationPlayState=blocked()?'paused':'running';
      renderSelection();renderRoom();
    }
    function addHistory(entry){
      const item=document.createElement('li');
      const circle=document.createElement('span');circle.className='history-player token-'+(entry.player?'b':'a');circle.textContent=animalIcon(match.players[entry.player].animal,String(entry.player+1));
      const detail=document.createElement('div');detail.className='history-detail';
      const title=document.createElement('strong');title.textContent=match.players[entry.player].name;detail.append(title);
      const text=document.createElement('span');
      if(entry.kind==='ladder'){text.textContent=entry.from+' → '+entry.landing+' · Tangga ke '+entry.to;text.className='ladder-text';}
      else if(entry.kind==='snake'){text.textContent=entry.from+' → '+entry.landing+' · Ular ke '+entry.to;text.className='snake-text';}
      else if(entry.kind==='overshoot'){text.textContent='Tetap di '+entry.from+' · harus tepat 100';}
      else{text.textContent=entry.from+' → '+entry.to+(entry.kind==='win'?' · Menang!':'');}
      detail.append(text);
      const die=document.createElement('span');die.className='history-die';die.textContent=entry.dice;die.setAttribute('aria-label','Dadu '+entry.dice);
      item.append(circle,detail,die);$('history-list').prepend(item);$('history-empty').hidden=true;$('history-count').textContent=match.rolls+' lemparan';
    }
    function scheduleAI(){
      clearTimeout(aiTimer);aiTimer=null;
      if(onlineMode()||!localReady||busy||blocked()||match.winner!==null||!match.players[match.turn].ai)return;
      const version=generation;
      aiTimer=setTimeout(()=>{if(version===generation&&!blocked())takeTurn(true);},timings().ai);
    }
    async function animateLink(index,move,version){
      const token=$('token-'+index);
      token.classList.add('teleport');
      sound(move.kind==='ladder'?'ladder':'snake');
      activeMessage=match.players[index].name+(move.kind==='ladder'?' naik tangga':' terkena ular')+' dari '+move.landing+' ke '+move.to+'!';
      $('board-message').textContent=activeMessage;
      const from=center(move.landing),to=center(move.to),pts=snakeArt.get(move.landing),steps=16;
      if(move.kind==='snake'&&pts){
        const type=snakeTypes[Object.keys(boardFor(match).snakes).indexOf(String(move.landing))%snakeTypes.length],reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if(!reduced){
          const factor=preferences.speed==='fast'?.30:preferences.speed==='slow'?1.25:1;
          const player=match.players[index];
          const completed=await SLSerpent.attack({board:$('board'),token,type,points:pts,
            landing:onlineTokenPoint(move.landing,index),destination:onlineTokenPoint(move.to,index),
            icon:animalIcon(player.animal),color:index===0?'#3486dd':'#e88938',
            wait:ms=>waitActive(ms*factor,version),cancelled:()=>version!==generation,
            notify:message=>{$('board-message').textContent=message+' · '+player.name;},focus:focusPoint,
            headVisibility:visible=>{if(!visible){activeSnake={from:move.landing,version};}else if(activeSnake?.version===version){activeSnake=null;}drawBoard();},
            playSound:phase=>{if(phase==='attack')sound('snake');}
          });
          if(!completed&&version!==generation){token.classList.remove('teleport');return false;}
        }
      }else{
        token.style.transition='none';
        for(let i=1;i<=steps;i++){
          if(!await waitActive(timings().link/steps,version))return false;
          const t=i/steps,p={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
          token.style.left=p.x/ART_W*100+'%';token.style.top=p.y/ART_H*100+'%';focusPoint(p);
        }
      }
      moveToken(index,move.to,false);token.classList.remove('teleport');
      return true;
    }
    // One roll is exclusively responsible for the entire movement, including a ladder or snake.
    async function takeTurn(isAI=false) {
      if(onlineMode()||!localReady||busy||blocked()||match.winner!==null||match.players[match.turn].ai!==isAI)return;
      const version=generation,index=match.turn,player=match.players[index];
      busy=true;clearTimeout(aiTimer);aiTimer=null;
      activeMessage=player.name+' sedang melempar dadu…';render();
      $('dice-result').textContent='Mengocok…';$('dice').classList.add('rolling');sound('roll');
      const result=rollDice();
      const count=9;
      for(let i=0;i<count;i++){
        renderDice(rollDice());
        if(!await waitActive(timings().roll/count,version))return;
      }
      $('dice').classList.remove('rolling');
      renderDice(result);$('dice-result').textContent='Hasil dadu: '+result;
      const move=planMove(player.position,result,boardFor(match));
      if(move.kind==='overshoot'){
        activeMessage=player.name+' perlu angka tepat untuk mencapai 100. Bidak tetap di '+move.from+'.';
        $('board-message').textContent=activeMessage;
        if(!await waitActive(timings().step*2,version))return;
      }else{
        activeMessage=player.name+' maju '+result+' langkah…';$('board-message').textContent=activeMessage;
        for(const step of move.path){
          if(!await waitActive(timings().step,version))return;
          moveToken(index,step);
        }
        if(!await waitActive(timings().step,version))return;
        if(move.kind==='snake'||move.kind==='ladder'){
          if(!await animateLink(index,move,version))return;
        }
      }
      if(version!==generation)return;
      const entry=applyRoll(match,result);displayPositions[index]=entry.to;addHistory(entry);busy=false;
      if(match.winner!==null){
        activeMessage=player.name+' menang! Berhasil mencapai kotak 100.';
        render();showWin();return;
      }
      const event=entry.kind==='snake'||entry.kind==='ladder'?player.name+(entry.kind==='ladder'?' naik tangga':' turun karena ular')+' '+entry.landing+' → '+entry.to+'. ':entry.kind==='overshoot'?player.name+' tetap di '+entry.from+'. ':player.name+' tiba di kotak '+entry.to+'. ';
      activeMessage=event+' Giliran '+match.players[match.turn].name+'.';
      render();scheduleAI();
    }
    function clearConfetti(){$('confetti').replaceChildren();}
    function showWin(){
      sound('win');$('winner-name').textContent=match.players[match.winner].name+' menang!';
      $('win-new').hidden=onlineMode()&&roomState?.yourSeat!==0;
      $('win-description').textContent='Mencapai kotak 100 setelah '+match.rolls+' lemparan dalam permainan.';
      clearConfetti();const colors=['#f6bf4e','#4dab83','#68a9f5','#e88268','#b9e079'];
      for(let i=0;i<65;i++){
        const c=document.createElement('i');c.style.left=Math.random()*100+'%';c.style.background=colors[i%colors.length];c.style.setProperty('--duration',2+Math.random()*2+'s');c.style.setProperty('--delay',Math.random()*.5+'s');c.style.setProperty('--drift',(Math.random()-.5)*200+'px');$('confetti').append(c);
      }
      const version=generation;setTimeout(()=>{if(version===generation)clearConfetti();},5000);
      if(!$('win-dialog').open)$('win-dialog').showModal();
    }
    function restart(mode){
      generation++;clearTimeout(aiTimer);aiTimer=null;haltSound();clearConfetti();
      roomLobby=mode==='online';match=createMatch(roomLobby?'pvp':mode,Math.random,boardFor(match));activeSnake=null;boardCells();drawBoard();localReady=false;localAnimals=['cat','panda'];match.players.forEach((p,i)=>p.animal=localAnimals[i]);displayPositions=[0,0];busy=false;paused=false;
      $('dice').classList.remove('rolling');renderDice(1);$('dice').setAttribute('aria-label','Dadu belum dilempar');$('dice-result').textContent='Lempar untuk mulai';
      $('history-list').replaceChildren();$('history-empty').hidden=false;$('history-count').textContent='0 lemparan';
      for(let i=0;i<2;i++){$('token-'+i).classList.remove('teleport');moveToken(i,0,false);}
      activeMessage=roomLobby?'Bidak awal siap. Buat ruang atau gabung dengan kode undangan.':'Bidak siap. Tekan Mulai permainan.';
      focusPlayer(0,true);render();scheduleAI();
    }
    function showDialog(id){
      clearTimeout(aiTimer);aiTimer=null;$(id).showModal();render();
    }
    function openNew(mode=match.mode){
      $('new-mode').value=mode;
      $('new-description').textContent=match.rolls||busy?'Mulai permainan baru? Progres permainan saat ini akan dihapus.':'Pilih lawan bermain dan mulai pertandingan baru.';
      showDialog('new-dialog');
    }
    // Online clients never decide the dice or modify the authoritative match.
    async function requestRoom(action,fields={}){
      if(location.protocol==='file:')throw Error('Mode online tersedia pada situs Vercel, bukan file HTML lokal.');
      const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,boardVersion:BOARD_VERSION,...fields}),signal:controller.signal,cache:'no-store'});
        let data;try{data=await response.json();}catch{throw Error('Layanan ruang belum tersedia. Coba lagi.');}
        if(!response.ok){const error=Error(data.error||'Koneksi bermasalah.');error.status=response.status;throw error;}
        return data;
      }catch(error){if(error.name==='AbortError')throw Error('Koneksi terlalu lama. Coba sinkronkan.');throw error;}
      finally{clearTimeout(timeout);}
    }
    function rememberRoom(){try{if(roomSession)sessionStorage.setItem(ROOM_SESSION_KEY,JSON.stringify(roomSession));else sessionStorage.removeItem(ROOM_SESSION_KEY);}catch{}}
    function lobby(action,code=''){
      if(onlineMode())return;
      roomAction=action;roomAnimal=localAnimals[action==='create'?0:1];updatePicker($('room-animal-picker'),roomAnimal);$('room-selected-animal').textContent=animalLabel(roomAnimal);$('room-dialog-title').textContent=action==='create'?'Buat ruang':'Gabung ruang';
      $('room-code-field').hidden=action!=='join';$('room-input').required=action==='join';
      if(code)$('room-input').value=code;
      $('tab-create').classList.toggle('selected',action==='create');$('tab-join').classList.toggle('selected',action==='join');
      $('room-submit').textContent=action==='create'?'Buat ruang':'Gabung ruang';$('room-submit').disabled=!validAnimal(roomAnimal);
      $('room-hint').textContent=action==='create'?'Bagikan kode ruang ke teman setelah ruang dibuat.':'Masukkan kode undangan dari teman Anda.';
      $('room-error').hidden=true;
      if(!$('room-dialog').open)showDialog('room-dialog');
    }
    function renderRoom(){
      const online=onlineMode(),state=roomState;
      $('lobby-actions').hidden=online;$('room-actions').hidden=!online;
      $('online-title').textContent=online?'Multiplayer Online':'Main bersama teman dari mana saja';
      $('online-status').textContent=online?(roomConnection||roomActionError||(state?.status==='waiting'?'Menunggu teman bergabung… bagikan kode undangan.':state?.status==='closed'?'Ruang ditutup. Keluar untuk bermain lagi.':state?.status==='finished'?'Pertandingan selesai. Pembuat ruang dapat memulai ulang.':state?'Terhubung · '+(state.yourSeat===0?'Pembuat ruang':'Tamu')+' · 2 pemain':'Menghubungkan ke ruang…')):'Buat ruang atau gabung dengan kode undangan.';
      $('new-label').textContent=online?'Main lagi':'Permainan Baru';
      $('new-button').disabled=online&&(!state||state.status!=='finished'||state.yourSeat!==0||roomRequest||busy);
      if(!online)return;
      $('room-code').textContent=roomSession.code;
      const ready=state?.status==='playing',myTurn=ready&&match.turn===state.yourSeat;
      $('roll-button').disabled=!myTurn||busy||roomRequest||!!roomConnection||roomPaused||openModal();
      $('roll-label').textContent=busy?'Sedang bergerak…':roomRequest?'Menghubungkan…':roomPaused||roomConnection?'Sinkronkan ruang':state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Ruang ditutup':state?.status==='finished'?'Permainan selesai':myTurn?'Lempar Dadu':'Giliran teman';
      $('pause-button').disabled=true;
      $('pause-label').textContent='Online';
      $('game-tag').textContent=state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Ditutup':state?.status==='finished'?'Selesai':'Online';
      $('sync-room').disabled=roomRequest||busy;
      $('leave-room').disabled=roomRequest;
      $('current-player').textContent=state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Ruang ditutup':match.winner!==null?match.players[match.winner].name+' menang!':match.players[match.turn].name;
    }
    function scheduleRoom(delayMs){
      clearTimeout(roomTimer);
      if(!onlineMode()||document.hidden||roomPaused||roomState?.status==='closed')return;
      const wait=delayMs??(roomState?.status==='waiting'?5000:roomState?.status==='finished'?7500:roomState?.yourSeat===match.turn?10000:2500);
      roomTimer=setTimeout(()=>syncRoom(),wait);
    }
    function syncHistory(){
      $('history-list').replaceChildren();$('history-empty').hidden=!match.history.length;$('history-count').textContent=match.rolls+' lemparan';
      for(const entry of match.history)addHistory(entry);
    }
    function roomMessage(state){
      if(state.status==='waiting')return 'Ruang siap. Tunggu teman bergabung.';
      if(state.status==='closed')return 'Ruang telah ditutup oleh salah satu pemain.';
      if(state.status==='finished')return match.players[match.winner].name+' menang! Berhasil mencapai kotak 100.';
      return match.turn===state.yourSeat?'Giliran Anda! Lempar dadu untuk bermain.':'Menunggu '+match.players[match.turn].name+' melempar dadu…';
    }
    async function adoptRoom(state,animate=true){
      if(!onlineMode()||state.code!==roomSession.code||roomState&&state.revision<roomState.revision)return;
      const previous=roomState,entry=state.match.history.at(-1),version=generation;
      const single=animate&&previous&&state.epoch===previous.epoch&&state.match.rolls===match.rolls+1&&entry;
      if(single){
        busy=true;activeMessage=match.players[entry.player].name+' melempar dadu…';render();
        $('dice').classList.add('rolling');sound('roll');
        for(let i=0;i<5;i++){renderDice(rollDice());if(!await waitActive(timings().roll/5,version))return;}
        $('dice').classList.remove('rolling');renderDice(entry.dice);$('dice-result').textContent='Hasil dadu: '+entry.dice;
        for(const step of entry.path){if(!await waitActive(timings().step,version))return;moveToken(entry.player,step);}
        if(entry.kind==='ladder'||entry.kind==='snake'){if(!await animateLink(entry.player,entry,version))return;}
      }
      if(version!==generation)return;
      const layoutChanged=JSON.stringify(boardFor(match))!==JSON.stringify(boardFor(state.match));
      roomState=state;match=state.match;busy=false;if(!previous||previous.revision!==state.revision)roomActionError='';
      if(layoutChanged){activeSnake=null;boardCells();drawBoard();}
      if(!previous||state.revision!==previous.revision)roomLastActivity=Date.now();
      match.players.forEach((p,i)=>moveToken(i,p.position,false));syncHistory();
      if(!previous||previous.revision!==state.revision)focusPlayer(entry?.player??state.match.turn);
      renderDice(entry?.dice||1);$('dice-result').textContent=entry?'Hasil dadu: '+entry.dice:'Lempar untuk mulai';
      activeMessage=roomMessage(state);roomConnection='';render();
      if(previous&&previous.status!=='finished'&&state.status==='finished')showWin();
      if(state.status==='playing'&&$('win-dialog').open)$('win-dialog').close();
    }
    async function syncRoom(manual=false){
      if(!onlineMode())return;
      if(manual){roomPaused=false;roomLastActivity=Date.now();roomConnection='';}
      if(roomRequest||busy){scheduleRoom(1000);return;}
      if(!manual&&Date.now()-roomLastActivity>5*60*1000){roomPaused=true;roomConnection='Sinkronisasi dijeda karena tidak aktif. Tekan Sinkronkan untuk melanjutkan.';render();return;}
      const session=roomSession;roomRequest=true;render();
      try{const data=await requestRoom('state',session);if(roomSession===session)await adoptRoom(data.room);}
      catch(error){if(roomSession===session){roomConnection=error.message;if(error.status===401||error.status===404)roomPaused=true;}}
      finally{if(roomSession===session){roomRequest=false;render();scheduleRoom();}}
    }
    async function submitRoom(event){
      event.preventDefault();if(roomPending||onlineMode())return;
      roomPending=true;$('room-submit').disabled=true;$('tab-create').disabled=true;$('tab-join').disabled=true;$('room-error').hidden=true;
      try{
        if(!validAnimal(roomAnimal))throw Error('Pilih bidak binatang terlebih dahulu.');
        const fields={name:$('room-name').value,animal:roomAnimal};if(roomAction==='join')fields.code=$('room-input').value.trim().toUpperCase();
        const result=await requestRoom(roomAction,fields);
        if($('room-dialog').open)$('room-dialog').close();
        startRoom({code:result.room.code,token:result.token},result.room);
      }catch(error){$('room-error').textContent=error.message;$('room-error').hidden=false;}
      finally{roomPending=false;$('room-submit').disabled=!validAnimal(roomAnimal);$('tab-create').disabled=false;$('tab-join').disabled=false;}
    }
    function startRoom(session,state){
      restart('pvp');roomSession=session;roomState=null;roomConnection='';roomActionError='';roomPaused=false;roomRequest=false;roomLastActivity=Date.now();rememberRoom();
      if(state){adoptRoom(state,false);scheduleRoom();}else{render();syncRoom(true);}
      if(location.protocol!=='file:'){const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(null,'',url);}
    }
    async function onlineMove(action){
      if(!roomSession||!roomState||roomRequest||busy)return;
      if(action==='roll'&&(roomState.status!=='playing'||roomState.yourSeat!==match.turn))return;
      if(action==='rematch'&&(roomState.status!=='finished'||roomState.yourSeat!==0))return;
      const session=roomSession;clearTimeout(roomTimer);roomRequest=true;roomActionError='';roomLastActivity=Date.now();render();
      try{const result=await requestRoom(action,{...session,revision:roomState.revision});if(roomSession===session)await adoptRoom(result.room);}
      catch(error){if(roomSession===session){roomConnection=error.message;roomActionError='Aksi belum terkonfirmasi: '+error.message+' Sinkronkan atau coba lagi.';}}
      finally{if(roomSession===session){roomRequest=false;render();scheduleRoom(roomConnection?1000:undefined);}}
    }
    async function leaveRoom(nextMode='online'){
      if(!onlineMode()||roomRequest||!confirm('Keluar dari ruang? Ruang akan ditutup untuk kedua pemain.'))return;
      const session=roomSession;clearTimeout(roomTimer);roomRequest=true;render();
      try{await requestRoom('leave',session);}
      catch(error){if(![401,404,409].includes(error.status)){roomConnection=error.message;roomRequest=false;render();scheduleRoom();return;}}
      roomSession=null;roomState=null;roomRequest=false;roomPaused=false;roomConnection='';roomActionError='';rememberRoom();restart(nextMode);
    }
    async function copyRoom(invite){
      const code=roomSession?.code;if(!code)return;
      const url=new URL(location.href);url.searchParams.set('room',code);
      const value=invite?url.href:code;
      try{await navigator.clipboard.writeText(value);const original=$('online-status').textContent;$('online-status').textContent=invite?'Tautan undangan disalin!':'Kode ruang disalin!';setTimeout(()=>{if(onlineMode()&&$('online-status').textContent!==original)renderRoom();},1800);}
      catch{window.prompt('Salin '+(invite?'tautan undangan':'kode ruang')+':',value);}
    }
    function bind(){
      fillAnimalPicker($('pick-0'),key=>chooseLocal(0,key));
      fillAnimalPicker($('pick-1'),key=>chooseLocal(1,key));
      fillAnimalPicker($('room-animal-picker'),key=>{if(roomPending)return;roomAnimal=key;updatePicker($('room-animal-picker'),key);$('room-selected-animal').textContent=animalLabel(key);$('room-submit').disabled=false;$('room-error').hidden=true;});
      $('start-game').addEventListener('click',startLocal);
      $('zoom-select').addEventListener('change',e=>setZoom(e.target.value));
      $('follow-token').addEventListener('change',e=>{autoFollow=e.target.checked;if(autoFollow)focusPlayer(match.turn,true);});
      $('find-player-0').addEventListener('click',()=>focusPlayer(0,true));
      $('find-player-1').addEventListener('click',()=>focusPlayer(1,true));
      $('find-finish').addEventListener('click',()=>focusPoint(center(FINISH),true));
      window.addEventListener('resize',()=>{if(zoomMode==='fit')setZoom('fit');});
      $('roll-button').addEventListener('click',()=>onlineMode()?onlineMove('roll'):takeTurn(false));
      document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!openModal()&&!$('roll-button').disabled&&!/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(e.target.tagName)&&!e.target.isContentEditable){e.preventDefault();$('roll-button').click();}});
      $('pause-button').addEventListener('click',()=>{paused=!paused;clearTimeout(aiTimer);aiTimer=null;if(paused)haltSound();render();scheduleAI();});
      $('new-button').addEventListener('click',()=>onlineMode()?onlineMove('rematch'):roomLobby?lobby('create'):openNew());
      $('mode-select').addEventListener('change',event=>{const mode=event.target.value;event.target.value=onlineMode()||roomLobby?'online':match.mode;if(mode==='online'){if(!onlineMode()){if(!localReady&&!busy)restart('online');else lobby('create');}}else if(onlineMode())leaveRoom(mode);else if(roomLobby||!localReady&&!busy)restart(mode);else if(mode!==match.mode)openNew(mode);});
      $('confirm-new').addEventListener('click',()=>{const mode=$('new-mode').value;$('new-dialog').close();if(mode==='online')lobby('create');else restart(mode);});
      $('win-new').addEventListener('click',()=>{$('win-dialog').close();if(onlineMode())onlineMove('rematch');else openNew();});
      $('create-room').addEventListener('click',()=>lobby('create'));
      $('join-room').addEventListener('click',()=>lobby('join'));
      $('tab-create').addEventListener('click',()=>lobby('create'));
      $('tab-join').addEventListener('click',()=>lobby('join'));
      $('room-form').addEventListener('submit',submitRoom);
      $('copy-code').addEventListener('click',()=>copyRoom(false));
      $('copy-invite').addEventListener('click',()=>copyRoom(true));
      $('sync-room').addEventListener('click',()=>syncRoom(true));
      $('leave-room').addEventListener('click',()=>leaveRoom());
      document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(roomTimer);else if(onlineMode())syncRoom(true);});
      $('settings-button').addEventListener('click',()=>showDialog('settings-dialog'));
      $('help-button').addEventListener('click',()=>showDialog('help-dialog'));
      $('sound-setting').checked=preferences.sound;
      $('music-setting').checked=preferences.music;$('music-volume').value=preferences.musicVolume;
      $('speed-setting').value=preferences.speed;
      S.bindGestures(document);S.subscribe(message=>{$('sound-status').textContent=message;});S.subscribeMusic(message=>{$('music-status').textContent=message;});$('sound-test').addEventListener('click',S.testSound);
      $('sound-setting').addEventListener('change',event=>{preferences.sound=event.target.checked;S.update({sound:preferences.sound});if(preferences.sound)S.unlock(true);saveSettings();});
      $('music-setting').addEventListener('change',event=>{preferences.music=event.target.checked;S.update({music:preferences.music});if(preferences.music)S.unlock(true);saveSettings();});
      $('music-volume').addEventListener('input',event=>{preferences.musicVolume=Number(event.target.value);S.update({musicVolume:preferences.musicVolume});saveSettings();});
      $('speed-setting').addEventListener('change',event=>{if(Object.hasOwn(SPEEDS,event.target.value)){preferences.speed=event.target.value;saveSettings();}});
      document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
      modalIds.forEach(id=>$(id).addEventListener('close',()=>{render();scheduleAI();}));
    }
    match.players.forEach((p,i)=>p.animal=localAnimals[i]);boardCells();drawBoard();bind();render();setZoom('fit');
    const invitation=new URLSearchParams(location.search).get('room');
    let savedRoom;try{savedRoom=JSON.parse(sessionStorage.getItem(ROOM_SESSION_KEY)||'null');}catch{}
    if(savedRoom&&typeof savedRoom.code==='string'&&typeof savedRoom.token==='string'&&(!invitation||invitation.toUpperCase()===savedRoom.code))startRoom(savedRoom);
    else if(invitation)lobby('join',invitation.toUpperCase().slice(0,8));
  })();
}
