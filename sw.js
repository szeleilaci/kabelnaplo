"use strict";
const ROOT = new URL("./", self.location.href);
const PREFIX = "kabelnaplo-sync-shell-"+ROOT.pathname+":";
const CACHE = PREFIX+"v3.1";
const INDEX = new URL("./index.html",ROOT).href;
const SHELL = ["./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
const allowed = new Set(SHELL.map(p=>new URL(p,ROOT).href));
self.addEventListener("install", e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // One self-contained HTML is all the app needs. Icons are optional.
  await cache.add(new Request(INDEX,{cache:"reload"}));
  await Promise.all(SHELL.slice(1).map(async p=>{try{await cache.add(new Request(new URL(p,ROOT).href,{cache:"reload"}))}catch{}}));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch", e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  // Never cache any cross-origin request, API response, or credentials.
  if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  if(e.request.mode==="navigate"&&(url.pathname===ROOT.pathname||url.pathname===new URL(INDEX).pathname)){
    e.respondWith((async()=>{
      let timer=null;
      try{
        const opts={cache:"no-store"};
        if(typeof AbortController==="function"){
          const controller=new AbortController();opts.signal=controller.signal;
          timer=setTimeout(()=>controller.abort(),4500);
        }
        const response=await fetch(e.request,opts);
        if(response.ok){const c=await caches.open(CACHE);await c.put(INDEX,response.clone());return response}
      }catch{}finally{if(timer!==null)clearTimeout(timer)}
      return (await caches.match(INDEX))||Response.error();
    })());return;
  }
  if(!allowed.has(url.href))return;
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
});
