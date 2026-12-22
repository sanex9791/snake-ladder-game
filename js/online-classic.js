'use strict';

/**
 * Pure game rules. The same functions are used by the browser and Node tests.
 * Links intentionally have unique endpoints, so one roll can trigger one link.
 */
const SnakesLadders = (() => {
  const COLS=10, ROWS=10, FINISH=COLS*ROWS, BOARD_VERSION='10x10-animals-v1';
  const LADDERS=Object.freeze({3:24,8:31,15:46,28:52,41:63,57:77,69:92,74:95});
  const SNAKES=Object.freeze({17:5,33:12,48:26,61:39,71:50,86:65,98:79});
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
  function createMatch(mode='pvp') {
    if (!Object.hasOwn(MODES, mode)) throw new RangeError('Mode tidak valid');
    return {mode,boardVersion:BOARD_VERSION, players:MODES[mode].map(p=>({...p,position:0,animal:null})), turn:0, winner:null, history:[], rolls:0};
  }
  function gridPosition(number) {
    if (!Number.isInteger(number)||number<1||number>FINISH) throw new RangeError('Kotak tidak valid');
    const row=Math.floor((number-1)/COLS), offset=(number-1)%COLS;
    return {row:ROWS-1-row,col:row%2===0?offset:COLS-1-offset};
  }
  function rollDice(random=Math.random) {
    return Math.min(6, Math.max(1, Math.floor(random()*6)+1));
  }
  function planMove(position,dice) {
    if (!Number.isInteger(dice)||dice<1||dice>6||!Number.isInteger(position)||position<0||position>=FINISH) throw new RangeError('Langkah tidak valid');
    const landing=position+dice;
    if(landing>FINISH) return {from:position,dice,path:[],landing:position,to:position,kind:'overshoot'};
    const path=Array.from({length:dice},(_,i)=>position+i+1);
    const ladder=LADDERS[landing], snake=SNAKES[landing];
    return {from:position,dice,path,landing,to:ladder??snake??landing,kind:ladder?'ladder':snake?'snake':landing===FINISH?'win':'normal'};
  }
  function applyRoll(match,dice) {
    if(match.winner!==null) throw new Error('Permainan telah berakhir');
    const player=match.turn;
    const movement=planMove(match.players[player].position,dice);
    match.players[player].position=movement.to;
    match.rolls++;
    const entry={...movement,player,number:match.rolls};
    match.history.push(entry);
    if(movement.to===FINISH) match.winner=player;
    else match.turn=1-player;
    return entry;
  }
  return {COLS,ROWS,FINISH,BOARD_VERSION,ANIMALS,validAnimal,LADDERS,SNAKES,MODES,createMatch,gridPosition,rollDice,planMove,applyRoll};
})();
if(typeof module!=='undefined' && module.exports) module.exports=SnakesLadders;

if(typeof document!=='undefined') {
  (() => {
    const {COLS,ROWS,FINISH,BOARD_VERSION,ANIMALS,validAnimal,LADDERS,SNAKES,createMatch,gridPosition,rollDice,planMove,applyRoll}=SnakesLadders;
    const $=id=>document.getElementById(id);
    const SPEEDS={slow:{step:400,roll:1100,link:1200,ai:1100},normal:{step:225,roll:750,link:800,ai:700},fast:{step:90,roll:360,link:400,ai:220}};
    let preferences={sound:true,speed:'normal'};
    try {
      const saved=JSON.parse(localStorage.getItem('ular-tangga-settings-v1')||'{}');
      if(typeof saved.sound==='boolean')preferences.sound=saved.sound;
      if(Object.hasOwn(SPEEDS,saved.speed))preferences.speed=saved.speed;
    } catch { /* localStorage can be unavailable for local files / privacy mode. */ }
    let localReady=false, localAnimals=[null,null], roomAnimal=null;
    let match=createMatch(), busy=false, paused=false, generation=0, aiTimer=null;
    let displayPositions=[0,0], activeMessage='Pilih bidak binatang untuk kedua pemain, lalu mulai permainan.';
    let audio=null;
    let roomSession=null, roomState=null, roomAction='create', roomPending=false, roomRequest=false, roomTimer=null, roomConnection='', roomLastActivity=Date.now(), roomPaused=false;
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
    function sound(name){
      if(!preferences.sound)return;
      try{
        const effect=new Audio('assets/sounds/'+name+'.wav');
        if(audio){audio.pause();}
        audio=effect; effect.volume=.6;
        effect.play().catch(()=>{});
      }catch{}
    }
    function haltSound(){if(audio){audio.pause();audio=null;}}
    function center(number) {
      const {row,col}=gridPosition(number);
      return {x:col*100+50,y:row*100+53};
    }
    function boardCells(){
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
      const nx=-dy/length,ny=dx/length,half=15, rungs=Math.max(3,Math.floor(length/35));
      ctx.save();
      for(let side of [-1,1]){
        const x=nx*half*side,y=ny*half*side;
        line(ctx,a.x+x,a.y+y,b.x+x,b.y+y,11,'#86552b');
        line(ctx,a.x+x,a.y+y,b.x+x,b.y+y,6,'#e5ae5d');
      }
      for(let k=0;k<=rungs;k++){
        const t=k/rungs, x=a.x+dx*t, y=a.y+dy*t;
        line(ctx,x-nx*half,y-ny*half,x+nx*half,y+ny*half,8,'#86552b');
        line(ctx,x-nx*half,y-ny*half,x+nx*half,y+ny*half,4,'#f6ce88');
      }
      ctx.restore();
    }
    function snakePoints(from,to,index){
      const a=center(from),b=center(to),dx=b.x-a.x,dy=b.y-a.y;
      const length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length;
      const amplitude=Math.min(45,length*.15,Math.min(a.x,b.x,a.y,b.y,ART_W-a.x,ART_W-b.x,ART_H-a.y,ART_H-b.y)-21),waves=length>340?2.8:2;
      return Array.from({length:101},(_,i)=>{
        const t=i/100;
        const w=Math.sin(t*Math.PI*waves*2)*(Math.sin(Math.PI*t)**.6)*amplitude*(index%2===0?1:-1);
        return {x:a.x+dx*t+nx*w,y:a.y+dy*t+ny*w};
      });
    }
    function drawSnake(ctx,from,to,index){
      const colors=[['#4a2b80','#9f70dc','#d5b4ff'],['#185b20','#69b938','#d4f38d'],['#97511d','#eba63b','#ffe0a3'],['#202632','#626f8a','#bfc8d4']];
      const type=snakeTypes[index%snakeTypes.length], [edge,fill,highlight]=colors[index%colors.length];
      const pts=snakePoints(from,to,index);snakeArt.set(from,pts);
      const normals=pts.map((p,i)=>{
        const prev=pts[Math.max(0,i-1)],next=pts[Math.min(100,i+1)],dx=next.x-prev.x,dy=next.y-prev.y,length=Math.hypot(dx,dy)||1;
        return {x:-dy/length,y:dx/length};
      });
      const width=i=>16*(1-i/100)**.72+1.5;
      ctx.save();
      ctx.beginPath();
      pts.forEach((p,i)=>{let w=width(i);const x=p.x+normals[i].x*w,y=p.y+normals[i].y*w;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
      for(let i=100;i>=0;i--){const p=pts[i],w=width(i);ctx.lineTo(p.x-normals[i].x*w,p.y-normals[i].y*w);}
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=edge;ctx.stroke();
      // Cream underside with ribs follows the original body path.
      ctx.beginPath();
      pts.forEach((p,i)=>{const w=width(i);const x=p.x+normals[i].x*w,y=p.y+normals[i].y*w;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
      for(let i=100;i>=0;i--){const p=pts[i],w=width(i)*.40;ctx.lineTo(p.x+normals[i].x*w,p.y+normals[i].y*w);}
      ctx.closePath();ctx.fillStyle='#f4df9f';ctx.fill();
      let last=-100,distance=0;
      for(let i=1;i<96;i++){
        const p=pts[i],n=normals[i],r=width(i);
        distance+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);
        if(distance-last<Math.max(8,r*.58)||i<6)continue;last=distance;
        line(ctx,p.x+n.x*r*.42,p.y+n.y*r*.42,p.x+n.x*r*.98,p.y+n.y*r*.98,Math.max(.7,r*.075),'#b39b60');
        if(type==='krait'){line(ctx,p.x-n.x*r*.85,p.y-n.y*r*.85,p.x+n.x*r*.3,p.y+n.y*r*.3,Math.max(1,r*.35),'#f3edd8');}
        else for(const f of [-.65,-.12]){
          const x=p.x+n.x*r*f,y=p.y+n.y*r*f;
          ctx.beginPath();ctx.ellipse(x,y,Math.max(1,r*.24),Math.max(1,r*.18),Math.atan2(n.x,-n.y),0,Math.PI*2);ctx.fillStyle=highlight;ctx.globalAlpha=.4;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=edge;ctx.lineWidth=.7;ctx.stroke();
        }
      }
      ctx.restore();
    }
    function drawSnakeHead(ctx,from,index){
      const pts=snakeArt.get(from);if(!pts)return;
      const type=snakeTypes[index%snakeTypes.length],colors=[['#4a2b80','#9f70dc'],['#185b20','#69b938'],['#97511d','#eba63b'],['#202632','#626f8a']];
      const [edge,fill]=colors[index%colors.length];ctx.save();
      const head=pts[0],size=103,x=Math.max(0,Math.min(ART_W-size,head.x-size/2)),y=Math.max(0,Math.min(ART_H-size,head.y-size*.68));
      const pose=activeSnake?.from===from&&activeSnake.version===generation?'bite':'head';
      const img=snakeSprites.get(type+'-'+pose);
      if(img?.complete&&img.naturalWidth){ctx.drawImage(img,x,y,size,size);}
      else{
        ctx.beginPath();ctx.ellipse(head.x,head.y,20,18,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=3;ctx.stroke();
        for(const side of [-1,1]){ctx.beginPath();ctx.arc(head.x+side*8,head.y-4,5.4,0,Math.PI*2);ctx.fillStyle='#fff9e4';ctx.fill();ctx.beginPath();ctx.arc(head.x+side*8+2,head.y-4,2.4,0,Math.PI*2);ctx.fillStyle='#19382d';ctx.fill();}
      }
      ctx.restore();
    }
    function drawBoard(){
      const canvas=$('board-art'),ctx=canvas.getContext('2d');
      if(!ctx)return;
      ctx.clearRect(0,0,ART_W,ART_H);
      Object.entries(SNAKES).forEach(([from,to],index)=>drawSnake(ctx,+from,to,index));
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
    function moveToken(index,number,animate=true){
      displayPositions[index]=number;
      const token=$('token-'+index);
      $('start-'+index).hidden=number!==0;
      $('start-empty').hidden=displayPositions.some(p=>p===0);
      if(number===0){token.hidden=true;return;}
      const p=center(number);
      token.style.transition=animate?'left '+Math.min(timings().step*.85,190)+'ms ease-out, top '+Math.min(timings().step*.85,190)+'ms ease-out':'none';
      token.style.left=(p.x+(index===0?-17:17))/ART_W*100+'%';
      token.style.top=(p.y+15)/ART_H*100+'%';
      token.hidden=false; 
      $('pos-'+index).textContent=number;$('progress-'+index).style.width=number/FINISH*100+'%';
      if(animate)focusPoint(p);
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
      $('start-game').disabled=!localAnimals.every(validAnimal)||localAnimals[0]===localAnimals[1];
    }
    function chooseLocal(index,key){
      if(onlineMode()||localReady||key===localAnimals[1-index])return;
      localAnimals[index]=key;match.players[index].animal=key;render();
    }
    function startLocal(){
      if(onlineMode()||localReady||!localAnimals.every(validAnimal)||localAnimals[0]===localAnimals[1])return;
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
      $('mode-select').value=onlineMode()?'online':match.mode;
      const winner=match.winner!==null;
      const player=match.players[match.turn];
      $('current-player').textContent=winner?match.players[match.winner].name+' menang!':player.name;
      $('roll-button').disabled=winner||busy||blocked()||player.ai||!localReady;
      $('roll-label').textContent=winner?'Permainan selesai':!localReady?'Pilih bidak dahulu':paused?'Dijeda':busy?'Sedang bergerak…':player.ai?'Komputer bermain…':'Roll Dice';
      $('pause-button').disabled=winner||!localReady;
      $('pause-label').textContent=paused?'Resume':'Pause';
      $('pause-icon').textContent=paused?'▶':'Ⅱ';
      $('game-tag').textContent=winner?'Selesai':!localReady?'Pilih bidak':paused?'Dijeda':busy?'Berjalan':match.rolls?'Sedang bermain':'Siap bermain';
      $('game-tag').className='live-tag'+(winner?' won':paused?' paused':'');
      $('board-message').textContent=paused&&!winner?'Permainan dijeda. Tekan Resume untuk melanjutkan.':activeMessage;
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
      const snake=move.kind==='snake';
      if(snake){activeSnake={from:move.landing,version};drawBoard();}
      token.style.transition='none';
      for(let i=1;i<=steps;i++){
        if(!await waitActive(timings().link/steps,version)){
          if(activeSnake?.version===version){activeSnake=null;drawBoard();}
          return false;
        }
        const t=i/steps;
        const p=move.kind==='snake'&&pts?pts[Math.round(t*100)]:{x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
        token.style.left=(p.x+(index===0?-17:17))/ART_W*100+'%';token.style.top=(p.y+15)/ART_H*100+'%';focusPoint(p);
      }
      if(snake&&activeSnake?.version===version){activeSnake=null;drawBoard();}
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
      const move=planMove(player.position,result);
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
      match=createMatch(mode);localReady=false;localAnimals=[null,null];displayPositions=[0,0];busy=false;paused=false;
      $('dice').classList.remove('rolling');renderDice(1);$('dice').setAttribute('aria-label','Dadu belum dilempar');$('dice-result').textContent='Lempar untuk mulai';
      $('history-list').replaceChildren();$('history-empty').hidden=false;$('history-count').textContent='0 lemparan';
      for(let i=0;i<2;i++){$('token-'+i).classList.remove('teleport');moveToken(i,0,false);}
      activeMessage='Pilih bidak binatang untuk kedua pemain, lalu mulai permainan.';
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
        let data;try{data=await response.json();}catch{throw Error('Layanan room belum tersedia. Coba lagi.');}
        if(!response.ok){const error=Error(data.error||'Koneksi bermasalah.');error.status=response.status;throw error;}
        return data;
      }catch(error){if(error.name==='AbortError')throw Error('Koneksi terlalu lama. Coba sinkronkan.');throw error;}
      finally{clearTimeout(timeout);}
    }
    function rememberRoom(){try{if(roomSession)sessionStorage.setItem(ROOM_SESSION_KEY,JSON.stringify(roomSession));else sessionStorage.removeItem(ROOM_SESSION_KEY);}catch{}}
    function lobby(action,code=''){
      if(onlineMode())return;
      roomAction=action;roomAnimal=null;updatePicker($('room-animal-picker'),null);$('room-selected-animal').textContent='Belum memilih';$('room-dialog-title').textContent=action==='create'?'Create Room':'Join Room';
      $('room-code-field').hidden=action!=='join';$('room-input').required=action==='join';
      if(code)$('room-input').value=code;
      $('tab-create').classList.toggle('selected',action==='create');$('tab-join').classList.toggle('selected',action==='join');
      $('room-submit').textContent=action==='create'?'Buat room':'Gabung room';$('room-submit').disabled=true;
      $('room-hint').textContent=action==='create'?'Bagikan kode room ke teman setelah room dibuat.':'Masukkan kode undangan dari teman Anda.';
      $('room-error').hidden=true;
      if(!$('room-dialog').open)showDialog('room-dialog');
    }
    function renderRoom(){
      const online=onlineMode(),state=roomState;
      $('lobby-actions').hidden=online;$('room-actions').hidden=!online;
      $('online-title').textContent=online?'Multiplayer Online':'Main bersama teman dari mana saja';
      $('online-status').textContent=online?(roomConnection||(state?.status==='waiting'?'Menunggu teman bergabung… bagikan kode undangan.':state?.status==='closed'?'Room ditutup. Keluar untuk bermain lagi.':state?.status==='finished'?'Pertandingan selesai. Host dapat memulai ulang.':state?'Terhubung · '+(state.yourSeat===0?'Host':'Tamu')+' · 2 pemain':'Menghubungkan ke room…')):'Buat room atau gabung dengan kode undangan.';
      $('new-label').textContent=online?'Main lagi':'New Game';
      $('new-button').disabled=online&&(!state||state.status!=='finished'||state.yourSeat!==0||roomRequest||busy);
      if(!online)return;
      $('room-code').textContent=roomSession.code;
      const ready=state?.status==='playing',myTurn=ready&&match.turn===state.yourSeat;
      $('roll-button').disabled=!myTurn||busy||roomRequest||!!roomConnection||roomPaused||openModal();
      $('roll-label').textContent=busy?'Sedang bergerak…':roomRequest?'Menghubungkan…':roomPaused||roomConnection?'Sinkronkan room':state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Room ditutup':state?.status==='finished'?'Permainan selesai':myTurn?'Roll Dice':'Giliran teman';
      $('pause-button').disabled=true;
      $('pause-label').textContent='Online';
      $('game-tag').textContent=state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Ditutup':state?.status==='finished'?'Selesai':'Online';
      $('sync-room').disabled=roomRequest||busy;
      $('leave-room').disabled=roomRequest;
      $('current-player').textContent=state?.status==='waiting'?'Menunggu teman':state?.status==='closed'?'Room ditutup':match.winner!==null?match.players[match.winner].name+' menang!':match.players[match.turn].name;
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
      if(state.status==='waiting')return 'Room siap. Tunggu teman bergabung.';
      if(state.status==='closed')return 'Room telah ditutup oleh salah satu pemain.';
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
      roomState=state;match=state.match;busy=false;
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
      const session=roomSession;roomRequest=true;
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
      restart('pvp');roomSession=session;roomState=null;roomConnection='';roomPaused=false;roomRequest=false;roomLastActivity=Date.now();rememberRoom();
      if(state){adoptRoom(state,false);scheduleRoom();}else{render();syncRoom(true);}
      if(location.protocol!=='file:'){const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(null,'',url);}
    }
    async function onlineMove(action){
      if(!roomSession||!roomState||roomRequest||busy)return;
      if(action==='roll'&&(roomState.status!=='playing'||roomState.yourSeat!==match.turn))return;
      if(action==='rematch'&&(roomState.status!=='finished'||roomState.yourSeat!==0))return;
      const session=roomSession;clearTimeout(roomTimer);roomRequest=true;roomLastActivity=Date.now();render();
      try{const result=await requestRoom(action,{...session,revision:roomState.revision});if(roomSession===session)await adoptRoom(result.room);}
      catch(error){if(roomSession===session){roomConnection=error.message;}}
      finally{if(roomSession===session){roomRequest=false;render();scheduleRoom(roomConnection?1000:undefined);}}
    }
    async function leaveRoom(nextMode='pvp'){
      if(!onlineMode()||roomRequest||!confirm('Keluar dari room? Room akan ditutup untuk kedua pemain.'))return;
      const session=roomSession;clearTimeout(roomTimer);roomRequest=true;render();
      try{await requestRoom('leave',session);}
      catch(error){if(![401,404,409].includes(error.status)){roomConnection=error.message;roomRequest=false;render();scheduleRoom();return;}}
      roomSession=null;roomState=null;roomRequest=false;roomPaused=false;roomConnection='';rememberRoom();restart(nextMode);
    }
    async function copyRoom(invite){
      const code=roomSession?.code;if(!code)return;
      const url=new URL(location.href);url.searchParams.set('room',code);
      const value=invite?url.href:code;
      try{await navigator.clipboard.writeText(value);const original=$('online-status').textContent;$('online-status').textContent=invite?'Link undangan disalin!':'Kode room disalin!';setTimeout(()=>{if(onlineMode()&&$('online-status').textContent!==original)renderRoom();},1800);}
      catch{window.prompt('Salin '+(invite?'link undangan':'kode room')+':',value);}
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
      $('pause-button').addEventListener('click',()=>{paused=!paused;clearTimeout(aiTimer);aiTimer=null;if(paused)haltSound();render();scheduleAI();});
      $('new-button').addEventListener('click',()=>onlineMode()?onlineMove('rematch'):openNew());
      $('mode-select').addEventListener('change',event=>{const mode=event.target.value;event.target.value=onlineMode()?'online':match.mode;if(mode==='online'){if(!onlineMode())lobby('create');}else if(onlineMode())leaveRoom(mode);else if(mode!==match.mode)openNew(mode);});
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
      $('speed-setting').value=preferences.speed;
      $('sound-setting').addEventListener('change',event=>{preferences.sound=event.target.checked;if(!preferences.sound)haltSound();saveSettings();});
      $('speed-setting').addEventListener('change',event=>{if(Object.hasOwn(SPEEDS,event.target.value)){preferences.speed=event.target.value;saveSettings();}});
      document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
      modalIds.forEach(id=>$(id).addEventListener('close',()=>{render();scheduleAI();}));
    }
    boardCells();drawBoard();bind();render();setZoom('fit');
    const invitation=new URLSearchParams(location.search).get('room');
    let savedRoom;try{savedRoom=JSON.parse(sessionStorage.getItem(ROOM_SESSION_KEY)||'null');}catch{}
    if(savedRoom&&typeof savedRoom.code==='string'&&typeof savedRoom.token==='string'&&(!invitation||invitation.toUpperCase()===savedRoom.code))startRoom(savedRoom);
    else if(invitation)lobby('join',invitation.toUpperCase().slice(0,8));
  })();
}
