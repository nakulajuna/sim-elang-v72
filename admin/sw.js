const CACHE_PREFIX="simguru-v71-admin-"+encodeURIComponent(self.registration.scope)+"-";
const CACHE=CACHE_PREFIX+"7";
const assets=["./","./index.html","./style.css?v=7.2.4","./config.js","./app.js?v=7.2.4","./test-data.js?v=7.2.4","./export-schema.js?v=7.2.4","./export-core.js?v=7.2.4","./export-page.js?v=7.2.4","../js/session.js?v=7.2.1","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(assets))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||event.request.url.startsWith(self.location.origin)===false)return;
 if(!assets.some(a=>new URL(a,self.registration.scope).href===event.request.url))return;
 event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)));
});
