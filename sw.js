const VERSION='v0.27.5a';
const ROOT=self.registration.scope;
// CacheStorage is shared by same-origin paths. Keep each install isolated.
const PREFIX='freqraft-'+encodeURIComponent(ROOT)+'-';
const CACHE=PREFIX+'v0275a';
const FILES=["index.html", "manifest.webmanifest", "icon.png", "icon-512.png", "apple-touch-icon.png", "brand-symbol.png", "brand-wordmark.png", "brand-wordmark-light.png", "brand-stacked.png", "brand-stacked-light.png"];
const urls=FILES.map(f=>new URL(f,ROOT).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const responses=await Promise.all(urls.map(async u=>{const r=await fetch(new Request(u,{cache:'reload'}));if(!r.ok)throw Error('Cannot cache '+u);return r}));
  if(!(await responses[0].clone().text()).includes('<title>FreQRAFT '+VERSION+'</title>'))throw Error('Deployment version mismatch');
  const c=await caches.open(CACHE);
  try{await Promise.all(urls.map((u,i)=>c.put(u,responses[i])))}catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k!==CACHE&&(k.startsWith(PREFIX)||k.startsWith('sfx-generator-'))).map(async k=>{
    if(k.startsWith(PREFIX)){await caches.delete(k);return;}
    // Retire legacy caches only if all entries belong to this installation.
    const old=await caches.open(k), entries=await old.keys();
    if(entries.length&&entries.every(r=>r.url.startsWith(ROOT)))await caches.delete(k);
  }));
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data?.type==='ACTIVATE016')event.waitUntil(self.skipWaiting());
  if(event.data?.type==='STATUS016'&&event.ports[0])event.waitUntil((async()=>{
    const c=await caches.open(CACHE);const ready=(await Promise.all(urls.map(u=>c.match(u)))).every(Boolean);
    event.ports[0].postMessage({ready,version:VERSION});
  })());
});
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);if(r.method!=='GET'||!r.url.startsWith(ROOT))return;
  const key=r.mode==='navigate'&&[ROOT,new URL('index.html',ROOT).href].includes(u.origin+u.pathname)?urls[0]:urls.find(x=>x===u.origin+u.pathname);
  if(!key)return;
  event.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(key);return hit||fetch(r)})());
});
