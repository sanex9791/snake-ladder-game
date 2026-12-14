'use strict';
const {createRoomService,RoomError}=require('../lib/rooms.cjs');
const {createBlobStore}=require('../lib/blob-store.cjs');
let service;
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Gunakan POST.'});}
  try{
    const origin=req.headers.origin;
    if(origin&&new URL(origin).host!==req.headers.host)return res.status(403).json({error:'Origin tidak diizinkan.'});
    let body=req.body;
    if(typeof body==='string')body=JSON.parse(body);
    if(!body||Buffer.byteLength(JSON.stringify(body))>4096)return res.status(400).json({error:'Permintaan tidak valid.'});
    if(!service)service=createRoomService(createBlobStore(await import('@vercel/blob')));
    const result=await service.dispatch(body);
    return res.status(200).json(result);
  }catch(error){
    if(error instanceof RoomError)return res.status(error.status).json({error:error.message});
    if(error instanceof SyntaxError)return res.status(400).json({error:'JSON tidak valid.'});
    console.error('Room service error',error?.name||'Unknown');
    return res.status(503).json({error:'Layanan room sedang tidak tersedia. Coba lagi sebentar.'});
  }
};
