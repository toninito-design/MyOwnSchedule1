const CACHE='bitacora-shell-v9';
const files=['./','./manifest.webmanifest','./icon.svg','./equilibrio.js','./diario.js','./seguridad.js','./vendor/supabase-2.49.4.js','./seguridad.css','./habitos.js','./habitos.css','./art/habitos.webp','./equilibrio.css',
 './art/manrope.ttf','./art/7b12.webp','./art/b2a6.webp','./art/405f.webp'];
self.addEventListener('install',e=>e.waitUntil(
 caches.open(CACHE).then(c=>c.addAll(files)).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 const page=e.request.mode==='navigate';
 if(!page&&!files.some(f=>new URL(f,self.registration.scope).href===url.href))return;
 e.respondWith(fetch(e.request).catch(async()=>{
   const cache=await caches.open(CACHE);
   return cache.match(page?'./':e.request);
 }));
});
