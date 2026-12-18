"use strict";
const ROOT = new URL("./", self.location.href);
const PREFIX = "kabelnaplo-sync-shell-"+ROOT.pathname+":";
const CACHE = PREFIX+"v3.0";
const SHELL = ["./","./index.html","./sync-json-v3.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
const allowed = new Set(SHELL.map(p=>new URL(p,ROOT).href));
self.addEventListener("install", e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate", e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch", e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  // Never cache any API response, credentials, or cross-origin request.
  if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  if(e.request.mode==="navigate"){
    e.respondWith((async()=>{
      try{const response=await fetch(e.request,{signal:AbortSignal.timeout(3500)});if(response.ok){const c=await caches.open(CACHE);await c.put(new URL("./index.html",ROOT),response.clone());return response;}}catch{}
      return (await caches.match(new URL("./index.html",ROOT)))||Response.error();
    })());return;
  }
  if(!allowed.has(url.href))return;
  // Shell versions are installed together; use cached assets for offline startup.
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
});
