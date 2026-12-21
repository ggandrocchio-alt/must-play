'use strict';
const VERSION='must-play-public-v24';
const SHELL=['./','./index.html','./retro.html','./library.html','./style.css','./retro.css','./library.css','./app.js','./retro.js','./mustplay.js','./content-types.js','./library-model.js','./library.js','./library-page.js','./firebase-config.js','./pwa.js','./pwa.webmanifest','./icons/mustplay-192.png','./icons/mustplay-512.png','./icons/mustplay-maskable.png','./fallback.svg','./games.json','./retro-games.json','./metacritic-snapshot-summary.json','./metacritic-periodic-summary.json','./rating-coverage.json','./metacritic-snapshot-license.txt'];
const base=new URL(self.registration.scope);
const allowed=new Set(SHELL.map(p=>new URL(p,base).pathname));
const pages=new Map(['','index','index.html','retro','retro.html','library','library.html'].map(p=>[new URL(p,base).pathname,new URL(p.replace(/^(index|retro|library)$/, '$1.html'),base).href]));
self.addEventListener('install',event=>event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(SHELL.map(x=>new Request(new URL(x,base),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('must-play-public-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==base.origin)return;
 // Only public catalog assets/pages; no Firebase requests, tokens, or user records.
 const fallback=pages.get(u.pathname), staticPath=allowed.has(u.pathname);
 if(!fallback&&!staticPath)return;
 const key=fallback||new URL(u.pathname,base.origin).href;
 event.respondWith((async()=>{
  const cache=await caches.open(VERSION);
  try{
   const r=await fetch(request);
   if(r.ok&&r.type==='basic'){await cache.put(key,r.clone());return r;}
   return (await cache.match(key))||r;
  }catch{return (await cache.match(key))||Response.error();}
 })());
});
