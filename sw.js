const CACHE='ular-tangga-v3.13';
const CORE=['index.html','snake-demo.html','js/snake-demo.js','css/style.css','css/serpent.css','js/config.js','js/rules.js','js/ai.js','js/audio.js','js/ui.js','js/board-visual.js','js/serpent.js','js/game.js','manifest.json','assets/sounds/jungle-adventure.mp3',...['roll','ladder','snake','win'].map(x=>'assets/sounds/'+x+'.wav'),'assets/images/icon-192.png','assets/images/icon-512.png',...['cobra','python','krait','viper'].flatMap(x=>['head','bite'].map(y=>'assets/images/'+x+'-'+y+'.png'))];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ular-tangga-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.endsWith('online.html'))return;const path=u.pathname.split('/').slice(1).join('/');if(!CORE.includes(path)&&path!=='')return;
if(path==='assets/sounds/jungle-adventure.mp3'&&event.request.headers.has('range')){
 event.respondWith((async()=>{
  const cached=await caches.match(path);if(!cached)return fetch(event.request);
  const buffer=await cached.arrayBuffer(),size=buffer.byteLength,match=/^bytes=(\d*)-(\d*)$/.exec(event.request.headers.get('range'));
  if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2])),end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(buffer.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
 })());return;
}
event.respondWith(fetch(event.request).then(res=>{if(res.ok&&res.status===200){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy)).catch(()=>{});}return res;}).catch(()=>caches.match(event.request).then(x=>x||(event.request.mode==='navigate'?caches.match('index.html'):Response.error()))));});
