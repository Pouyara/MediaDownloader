// Offline support: network first for this site's own files, cached copy when offline.
// Requests to other sites (the Supabase server) are never cached.
const C='aifit-v12';
const F=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','supabase.js','config.js','cloud.js','hub.js','ios-install.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET' || u.origin!==location.origin) return;
  e.respondWith(fetch(e.request).then(res=>{ if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp));} return res; })
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
