// Crokinole Online on a phone: keeps one whole copy of the game on the phone, so the app opens with no connection.
// With a connection the newest game always comes from the website; the kept copy is only used when the website can't be
// reached, or is too slow to answer. The copy is replaced as a whole, never file by file, so the page and its rules
// always belong together. Nothing here touches the game server, the desktop app's files or the rest of the site.
'use strict';
const SHELL=['./','rules.js','phone.js','bots.jpg','app.webmanifest','icons/icon-192.png','icons/icon-180.png'];      // './' must stay first
const FONT='https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap';
const WAIT=4000,PRE='crokinole-',META=PRE+'meta',FONTS=PRE+'fonts';
const ROOT=new URL('./',self.location.href).href,full=p=>new URL(p,ROOT).href,KEEP=new Set(SHELL.map(full));
const old=new Set();      // pages that were opened from the kept copy: they get all their files from it

async function current(){const r=await (await caches.open(META)).match(full('current'));return r?r.text():''}
async function kept(url){const id=await current();return id?(await caches.open(PRE+id)).match(url):undefined}
async function keepFonts(){
  const c=await caches.open(FONTS);if(await c.match(FONT))return;
  const css=await fetch(FONT);if(!css.ok)return;
  const text=await css.clone().text(),urls=new Set();
  for(const part of text.split('/*').filter(s=>/^\s*latin\s*\*\//.test(s)))for(const m of part.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g))urls.add(m[1]);
  for(const u of urls){const f=await fetch(u);if(!f.ok)return;await c.put(u,f)}
  await c.put(FONT,css);
}
let busy=null;
function renew(){return busy=busy||take().finally(()=>{busy=null})}
async function take(){      // fetch every file, and only when all of them have arrived make them the kept copy
  const got=await Promise.all(SHELL.map(async p=>{const r=await fetch(full(p),{cache:'no-cache',credentials:'same-origin'});if(!r.ok)throw new Error(p+' '+r.status);return [full(p),await r.blob(),r.headers.get('content-type')||'']}));
  const sums=await Promise.all(got.map(async g=>new Uint8Array(await crypto.subtle.digest('SHA-256',await g[1].arrayBuffer()))));
  const all=new Uint8Array(32*sums.length);sums.forEach((s,i)=>all.set(s,32*i));
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',all)).slice(0,8),b=>b.toString(16).padStart(2,'0')).join('');
  if(id!==await current()){
    const c=await caches.open(PRE+id);
    for(const [u,b,t] of got)await c.put(u,new Response(b,{headers:{'content-type':t}}));
    await (await caches.open(META)).put(full('current'),new Response(id));
    for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==PRE+id&&k!==META&&k!==FONTS)await caches.delete(k);
  }
  keepFonts().catch(()=>{});
  return id;
}
// the website's answer if it comes in time, or else the kept copy; with no kept copy, wait for the website
async function either(url,fromOld){
  const net=fetch(url,{cache:'no-cache',credentials:'same-origin'});
  const good=net.then(r=>{if(!r.ok)throw r;return r});good.catch(()=>{});
  try{return await Promise.race([good,new Promise((_,no)=>setTimeout(no,WAIT))])}
  catch(e){const k=await kept(url);if(k){if(fromOld)fromOld();return k}return net}
}
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(renew())});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET')return;
  const u=new URL(q.url),bare=u.origin+u.pathname;
  if(q.mode==='navigate'){
    if(bare!==ROOT&&bare!==ROOT+'index.html')return;
    e.respondWith(either(ROOT,()=>{if(e.resultingClientId)old.add(e.resultingClientId)}));return;
  }
  if(KEEP.has(bare)){
    if(old.has(e.clientId))e.respondWith(kept(bare).then(k=>k||fetch(q)));
    else e.respondWith(either(bare));
    return;
  }
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com')e.respondWith(caches.open(FONTS).then(c=>c.match(q.url)).then(k=>k||fetch(q)));
});
// the page asks whether a newer game is out: answered with the version it is running and the newest one
self.addEventListener('message',e=>{
  if(!e.data||e.data.t!=='check'||!e.ports[0])return;
  e.waitUntil((async()=>{
    const was=await current();
    try{const now=await renew();e.ports[0].postMessage({now,mine:old.has(e.source&&e.source.id)?was:now})}catch(err){e.ports[0].postMessage({now:'',mine:was})}
  })());
});
