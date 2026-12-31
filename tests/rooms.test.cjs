'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRoomService,ROOM_LIFETIME}=require('../lib/rooms.cjs');
const {BOARD_VERSION,LEGACY_VERSION,FINISH,LEGACY_BOARD,validLayout,planMove}=require('../js/online-classic.js');
const {createBlobStore}=require('../lib/blob-store.cjs');
function fixture(rolls=[3,1,6,2]){
  const map=new Map();let time=10000,failWrites=0;
  const storage={
    async create(code,room){if(map.has(code))return false;map.set(code,{room:structuredClone(room),etag:0});return true;},
    async read(code){const item=map.get(code);return item?structuredClone(item):null;},
    async cas(code,etag,room){if(failWrites>0){failWrites--;return false;}if(map.get(code)?.etag!==etag)return false;map.set(code,{room:structuredClone(room),etag:etag+1});return true;}
  };
  const service=createRoomService(storage,{dice:()=>rolls.shift()??1,now:()=>time,codeGenerator:()=>'ABCD2345',boardRandom:require('../js/rules').seeded(9816)});
  const dispatch=body=>service.dispatch({boardVersion:BOARD_VERSION,animal:body.action==='create'?'cat':'dog',...body});
  const call=(action,result,revision=result.room.revision)=>dispatch({action,code:result.room.code,token:result.token,revision});
  return {dispatch,call,map,failNextWrite:()=>failWrites++,advance:ms=>time+=ms,async setup(){const host=await dispatch({action:'create',name:'Host'});const guest=await dispatch({action:'join',code:host.room.code,name:'Guest'});return {host,guest};}};
}
test('create room, join two seats, reject third player, never leak token hashes',async()=>{
  const f=fixture(),host=await f.dispatch({action:'create',name:'Host'});
  assert.equal(host.room.status,'waiting');assert.equal(host.room.yourSeat,0);assert.equal(host.token.length,64);
  await assert.rejects(f.call('roll',host),{status:409});
  const guest=await f.dispatch({action:'join',code:'abcd2345',name:'Guest'});
  assert.equal(guest.room.status,'playing');assert.equal(guest.room.yourSeat,1);assert.notEqual(host.token,guest.token);
  assert.deepEqual(guest.room.match.players.map(p=>p.name),['Host','Guest']);
  assert.deepEqual(guest.room.match.players.map(p=>p.animal),['cat','dog']);
  await assert.rejects(f.dispatch({action:'join',code:'ABCD2345'}),{status:409});
  const state=await f.call('state',host);assert(!JSON.stringify(state).includes(host.token));assert(!JSON.stringify(state).includes('hash'));
  await assert.rejects(f.dispatch({action:'state',code:'ABCD2345',token:'a'.repeat(64)}),{status:401});
});
test('server-only dice, correct turn, stale replay, ladder and shared state',async()=>{
  const f=fixture(),{host,guest}=await f.setup();
  await assert.rejects(f.call('roll',guest),{status:403});
  const rev=guest.room.revision;
  const result=await f.dispatch({action:'roll',code:host.room.code,token:host.token,revision:rev,dice:6});
  assert.equal(result.room.match.history[0].dice,3);assert.equal(result.room.match.players[0].position,planMove(0,3,host.room.match.board).to);assert.deepEqual(result.room.match.board,host.room.match.board);
  assert.equal(result.room.match.turn,1);
  await assert.rejects(f.call('roll',host,rev),{status:409});
  const other=await f.call('state',guest);assert.deepEqual(other.room.match,result.room.match);
  assert.equal((await f.call('roll',guest,other.room.revision)).room.match.players[1].position,planMove(0,1,host.room.match.board).to);
});
test('atomic concurrent join and roll permit only one mutation',async()=>{
  const f=fixture(),host=await f.dispatch({action:'create'});
  const joins=await Promise.allSettled([f.dispatch({action:'join',code:host.room.code}),f.dispatch({action:'join',code:host.room.code})]);
  assert.equal(joins.filter(r=>r.status==='fulfilled').length,1);
  const state=await f.call('state',host);
  const rolls=await Promise.allSettled([f.call('roll',host,state.room.revision),f.call('roll',host,state.room.revision)]);
  assert.equal(rolls.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await f.call('state',host)).room.match.rolls,1);
});
test('snake, overshoot, exact winner and host-only rematch',async()=>{
  const f=fixture([1,1,3,1,2]),{host,guest}=await f.setup(),item=f.map.get(host.room.code);
  const snake=Number(Object.keys(item.room.match.board.snakes)[0]);
  item.room.match.players[0].position=snake-1;
  let r=await f.call('roll',host,1);assert.equal(r.room.match.players[0].position,item.room.match.board.snakes[snake]);
  r=await f.call('roll',guest,r.room.revision);
  f.map.get(host.room.code).room.match.players[0].position=FINISH-2;
  r=await f.call('roll',host,r.room.revision);assert.equal(r.room.match.players[0].position,FINISH-2);assert.equal(r.room.match.history.at(-1).kind,'overshoot');
  r=await f.call('roll',guest,r.room.revision);
  r=await f.call('roll',host,r.room.revision);assert.equal(r.room.status,'finished');assert.equal(r.room.match.winner,0);
  await assert.rejects(f.call('roll',guest,r.room.revision),{status:409});
  await assert.rejects(f.call('rematch',guest,r.room.revision),{status:403});
  r=await f.call('rematch',host,r.room.revision);assert.equal(r.room.status,'playing');assert.equal(r.room.epoch,1);assert.equal(r.room.match.rolls,0);assert(validLayout(r.room.match.board));assert.notDeepEqual(r.room.match.board,host.room.match.board);assert.deepEqual((await f.call('state',guest)).room.match.board,r.room.match.board);assert.deepEqual(r.room.match.players.map(p=>p.position),[0,0]);assert.deepEqual(r.room.match.players.map(p=>p.animal),['cat','dog']);
});
test('leave, expire, malformed requests and names',async()=>{
  const f=fixture(),{host,guest}=await f.setup();
  await assert.rejects(f.dispatch({action:'join',code:'????'}),{status:400});
  await assert.rejects(f.dispatch({action:'state',code:'ZZZZZZZZ'}),{status:404});
  const r=await f.call('leave',guest);assert.equal(r.room.status,'closed');
  assert.equal((await f.call('state',host)).room.status,'closed');
  await assert.rejects(f.call('roll',host,r.room.revision),{status:409});
  f.advance(ROOM_LIFETIME+1);await assert.rejects(f.call('state',host),{status:404});
});
test('blob adapter uses private consistent reads and conditional writes',async()=>{
  let options;class BlobPreconditionFailedError extends Error {}
  const sdk={BlobPreconditionFailedError,async get(path,o){assert.equal(path,'rooms/ABCD2345.json');assert.equal(o.access,'private');assert.equal(o.useCache,false);return {statusCode:200,stream:new Response('{"test":1}').body,blob:{etag:'etag'}};},async put(path,body,o){options=o;if(o.ifMatch==='old')throw new BlobPreconditionFailedError();}};
  const adapter=createBlobStore(sdk);
  assert.deepEqual(await adapter.read('ABCD2345'),{room:{test:1},etag:'etag'});
  assert.equal(await adapter.create('ABCD2345',{}),true);assert.equal(options.allowOverwrite,false);assert.equal(options.ttlDays,1);
  assert.equal(await adapter.cas('ABCD2345','etag',{}),true);assert.equal(options.ifMatch,'etag');assert.equal(options.allowOverwrite,true);
  assert.equal(await adapter.cas('ABCD2345','old',{}),false);
});

test('reject legacy clients and old board rooms',async()=>{
  const f=fixture(),host=await f.dispatch({action:'create'});
  await assert.rejects(f.dispatch({action:'create',boardVersion:undefined}),{status:409});
  delete f.map.get(host.room.code).room.match.boardVersion;
  await assert.rejects(f.call('state',host),{status:404});
});

test('room requires valid distinct animal selection before play',async()=>{
  const f=fixture();
  await assert.rejects(f.dispatch({action:'create',animal:undefined}),{status:400});
  await assert.rejects(f.dispatch({action:'create',animal:'__proto__'}),{status:400});
  const host=await f.dispatch({action:'create',animal:'panda'});
  assert.equal(host.room.match.players[0].animal,'panda');
  assert.equal(host.room.match.players[1].animal,null);
  await assert.rejects(f.dispatch({action:'join',code:host.room.code,animal:'panda'}),{status:409});
  await assert.rejects(f.dispatch({action:'join',code:host.room.code,animal:'invalid'}),{status:400});
  const guest=await f.dispatch({action:'join',code:host.room.code,animal:'turtle'});
  assert.equal(guest.room.status,'playing');
  assert.deepEqual(guest.room.match.players.map(p=>p.animal),['panda','turtle']);
  assert.deepEqual((await f.call('state',host)).room.match.players.map(p=>p.animal),['panda','turtle']);
});

test('a waiting room keeps its server-generated board from create through join, poll and refresh',async()=>{
 const f=fixture(),host=await f.dispatch({action:'create'});assert(validLayout(host.room.match.board));
 const same=await f.call('state',host);assert.deepEqual(same.room.match.board,host.room.match.board);
 const guest=await f.dispatch({action:'join',code:host.room.code});assert.deepEqual(guest.room.match.board,host.room.match.board);
 await assert.rejects(f.dispatch({action:'state',boardVersion:LEGACY_VERSION,code:host.room.code,token:host.token}),{status:409});
 await assert.rejects(f.dispatch({action:'create',boardVersion:LEGACY_VERSION}),{status:409});
});
test('existing v1 rooms retain old layout; rematch by new client upgrades to randomized board',async()=>{
 const f=fixture(),{host,guest}=await f.setup();const m=f.map.get(host.room.code).room.match;m.boardVersion=LEGACY_VERSION;delete m.board;
 let r=await f.call('state',host);assert.equal(r.room.match.boardVersion,LEGACY_VERSION);
 r=await f.dispatch({action:'roll',boardVersion:LEGACY_VERSION,code:host.room.code,token:host.token,revision:r.room.revision});assert.equal(r.room.match.players[0].position,LEGACY_BOARD.ladders[3]);
 const room=f.map.get(host.room.code).room;room.status='finished';room.match.winner=0;
 r=await f.call('rematch',host,r.room.revision);assert.equal(r.room.match.boardVersion,BOARD_VERSION);assert(validLayout(r.room.match.board));assert.notDeepEqual(r.room.match.board,LEGACY_BOARD);
 assert.deepEqual((await f.call('state',guest)).room.match.board,r.room.match.board);
});

test('a full online match through create, join, alternating authenticated rolls, state sync and winner',async()=>{
 const rng=require('../js/rules').seeded(812),f=fixture(Array.from({length:3000},()=>1+Math.floor(rng()*6))),{host,guest}=await f.setup();
 let current=guest.room;const seats=[host,guest];let n=0;
 while(current.status==='playing'&&n++<3000){
  const before=current.match.turn,result=await f.call('roll',seats[before],current.revision);current=result.room;
  const synced=await f.call('state',seats[1-before]);assert.deepEqual(synced.room.match,current.match);
 }
 assert.equal(current.status,'finished');assert.equal(current.match.players[current.match.winner].position,100);assert.equal(current.match.history.length,n);
 console.log('Full room match:',n,'rolls');
});

test('a transient conditional write conflict safely retries the identical roll, without rerolling or duplicating',async()=>{
 const f=fixture([3,6]),{host,guest}=await f.setup();f.failNextWrite();
 const r=await f.call('roll',host,guest.room.revision);
 assert.equal(r.room.match.rolls,1);assert.equal(r.room.match.history[0].dice,3);assert.equal(r.room.match.turn,1);
 const next=await f.call('roll',guest,r.room.revision);assert.equal(next.room.match.history[1].dice,6);
});
