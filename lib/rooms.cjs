'use strict';
const {randomBytes,randomInt,createHash,timingSafeEqual}=require('node:crypto');
const {BOARD_VERSION,LEGACY_VERSION,boardFor,validLayout,validAnimal,createMatch,applyRoll}=require('../js/online-classic.js');
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_LIFETIME=6*60*60*1000;
const hash=token=>createHash('sha256').update(token).digest('hex');
const makeToken=()=>randomBytes(32).toString('hex');
const makeCode=()=>Array.from({length:8},()=>ALPHABET[randomInt(ALPHABET.length)]).join('');
class RoomError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new RoomError(status,message);};
function normalizeCode(value){
  const code=typeof value==='string'?value.trim().toUpperCase():'';
  if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))fail(400,'Kode room harus berisi 8 karakter.');
  return code;
}
function nameOf(value,fallback){
  if(typeof value!=='string')return fallback;
  return value.replace(/[\x00-\x1F\x7F]/g,'').trim().slice(0,24)||fallback;
}
function authenticate(room,token){
  if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))fail(401,'Sesi tidak valid. Gabung ulang.');
  const digest=Buffer.from(hash(token),'hex');
  const seat=room.seats.findIndex(s=>s&&timingSafeEqual(Buffer.from(s.hash,'hex'),digest));
  if(seat<0)fail(401,'Sesi tidak valid. Gabung ulang.');
  return seat;
}
function snapshot(room,seat){
  return {code:room.code,revision:room.revision,epoch:room.epoch,status:room.status,yourSeat:seat,match:room.match,expiresAt:room.expiresAt};
}
function newMatch(seats,rng,previous=null){
  const match=createMatch('pvp',rng,previous);
  match.players.forEach((p,i)=>{p.name=seats[i]?.name||'Menunggu teman';p.animal=seats[i]?.animal||null;});
  return match;
}
// The adapter must implement atomic compare-and-swap across concurrent requests.
function createRoomService(storage,{now=Date.now,dice=()=>randomInt(1,7),codeGenerator=makeCode,boardRandom=()=>randomInt(2**32)/2**32}={}){
  async function create(name,animal){
    if(!validAnimal(animal))fail(400,'Pilih bidak binatang yang valid.');
    const token=makeToken(),seats=[{name:nameOf(name,'Pemain 1'),animal,hash:hash(token)},null];
    for(let attempt=0;attempt<6;attempt++){
      const code=codeGenerator();
      const room={code,revision:0,epoch:0,status:'waiting',seats,match:newMatch(seats,boardRandom),expiresAt:now()+ROOM_LIFETIME};
      if(await storage.create(code,room))return {token,room:snapshot(room,0)};
    }
    fail(503,'Tidak bisa membuat room. Silakan coba lagi.');
  }
  async function dispatch(body){
    if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'Permintaan tidak valid.');
    if(![BOARD_VERSION,LEGACY_VERSION].includes(body.boardVersion))fail(409,'Versi papan telah berubah. Muat ulang halaman.');
    if(body.action==='create'){if(body.boardVersion!==BOARD_VERSION)fail(409,'Muat ulang halaman untuk membuat papan acak baru.');return create(body.name,body.animal);}
    if(!['join','state','roll','rematch','leave'].includes(body.action))fail(400,'Aksi tidak dikenal.');
    const code=normalizeCode(body.code), existing=await storage.read(code);
    if(!existing||existing.room.expiresAt<=now())fail(404,'Room tidak ditemukan atau telah kedaluwarsa.');
    const {room,etag}=existing;
    if(![BOARD_VERSION,LEGACY_VERSION].includes(room.match?.boardVersion))fail(404,'Room versi lama tidak lagi tersedia. Buat room baru.');
    if(room.match.boardVersion===BOARD_VERSION){if(body.boardVersion!==BOARD_VERSION)fail(409,'Muat ulang halaman agar papan acak tersinkronisasi.');if(!validLayout(room.match.board))fail(409,'Papan room tidak valid.');}
    if(body.action==='join'){
      if(room.status!=='waiting'||room.seats[1])fail(409,'Room sudah penuh atau telah ditutup.');
      if(!validAnimal(body.animal))fail(400,'Pilih bidak binatang yang valid.');
      if(body.animal===room.seats[0].animal)fail(409,'Binatang ini sudah dipilih host. Pilih binatang lain.');
      const token=makeToken(),name=nameOf(body.name,'Pemain 2');
      room.seats[1]={name,animal:body.animal,hash:hash(token)};room.match.players[1].name=name;room.match.players[1].animal=body.animal;room.status='playing';
      await commit(room,etag);return {token,room:snapshot(room,1)};
    }
    const seat=authenticate(room,body.token);
    if(body.action==='state')return {room:snapshot(room,seat)};
    if(room.status==='closed')fail(409,'Room telah ditutup.');
    if(body.action!=='leave'&&body.revision!==room.revision)fail(409,'Giliran telah berubah. Sinkronkan permainan dan coba lagi.');
    if(body.action==='roll'){
      if(room.status!=='playing')fail(409,'Permainan belum dimulai atau telah berakhir.');
      if(room.match.turn!==seat)fail(403,'Belum giliran Anda.');
      applyRoll(room.match,dice());
      room.match.history=room.match.history.slice(-250);
      if(room.match.winner!==null)room.status='finished';
    }else if(body.action==='rematch'){
      if(seat!==0)fail(403,'Hanya pembuat room yang dapat memulai ulang.');
      if(room.status!=='finished')fail(409,'Selesaikan permainan terlebih dahulu.');
      if(body.boardVersion!==BOARD_VERSION)fail(409,'Muat ulang halaman untuk membuat papan acak baru.');
      room.match=newMatch(room.seats,boardRandom,boardFor(room.match));room.epoch++;room.status='playing';
    }else{room.status='closed';}
    await commit(room,etag);return {room:snapshot(room,seat)};
  }
  async function commit(room,etag){
    room.revision++;room.expiresAt=now()+ROOM_LIFETIME;
    if(await storage.cas(room.code,etag,room))return;
    // Retry the SAME proposed move only if the authoritative revision has not advanced.
    // A competing successful move must never be overwritten or roll a second die.
    await new Promise(resolve=>setTimeout(resolve,100));
    const latest=await storage.read(room.code);
    if(latest&&latest.room.revision===room.revision-1&&await storage.cas(room.code,latest.etag,room))return;
    if(latest&&latest.room.revision>=room.revision)fail(409,'Giliran telah berubah. Sinkronkan permainan dan coba lagi.');
    console.warn('Room storage conditional write rejected without a visible revision change');
    fail(409,'Penyimpanan ruang menolak perubahan. Sinkronkan dan coba lagi.');
  }
  return {dispatch};
}
module.exports={createRoomService,RoomError,ROOM_LIFETIME};
