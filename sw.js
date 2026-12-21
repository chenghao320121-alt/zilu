const cacheKey='zilu-b17e23c4bd04';
const assets=['./','./index.html','./app.js','./style.css','./focus.png','./home.png','./app.webmanifest'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheKey);
 for(const asset of assets){
   const response=await fetch(asset,{cache:'reload'});
   if(!response.ok||response.redirected)throw new Error('asset unavailable');
   await cache.put(asset,response);
 }
})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('zilu-')&&k!==cacheKey).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!assets.some(x=>new URL(x,self.registration.scope).href===e.request.url))return;
 e.respondWith(fetch(e.request).catch(async()=>await (await caches.open(cacheKey)).match(e.request)||Response.error()));
});