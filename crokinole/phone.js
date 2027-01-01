// Crokinole Online as an app on a phone or tablet. Loaded by index.html on the website only, never in the desktop app.
// It offers the install, lays the game out as an app once it is installed, and keeps the phone's copy up to date (sw.js).
// Changing this file, sw.js or the manifest needs no new signature for the desktop app; changing index.html or rules.js does.
(()=>{
'use strict';
const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),droid=/Android/.test(ua);
const inApp=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
const phone=ios||droid||matchMedia('(pointer:coarse)').matches&&!matchMedia('(pointer:fine)').matches;
// pages opened inside another app (a video app, a chat app) can't put anything on the home screen
const inside=/FBAN|FBAV|FB_IAB|Instagram|musical_ly|BytedanceWebview|TikTok|Snapchat|Twitter|Line\/|GSA\//i.test(ua)||(droid&&/; wv\)/.test(ua))||(ios&&!/Safari\//.test(ua));

const css=document.createElement('style');css.textContent=`
#phoneSheet{position:fixed;inset:0;background:rgba(0,0,0,.66);display:grid;place-items:center;padding:16px;z-index:30}
#phoneSheet[hidden]{display:none}
#phoneSheet ol{margin:12px 0 0;padding-left:24px}#phoneSheet li{margin:9px 0}
#phoneSheet .top{display:flex;align-items:center;gap:14px}#phoneSheet .top img{width:60px;height:60px;border-radius:14px;flex:none}#phoneSheet .top h2{margin:0}
#phoneSheet .ends{display:flex;flex-wrap:wrap;gap:8px}
#phoneSheet svg{width:20px;height:20px;vertical-align:-4px}
/* any phone: room for the names, and nothing pushed off the edge */
@media (max-width:560px),(orientation:landscape) and (max-height:600px){
  body.touch:has(#menu[hidden]) .brand h1{display:none}
  body.touch .pl{padding:8px 11px;gap:2px 8px}
  body.touch .who{gap:3px 7px;font-size:.96rem}
  body.touch .who .face,body.touch .num.match small{display:none}
  body.touch .who .chip{width:15px;height:15px}
  body.touch .who .nm{flex:1 1 calc(100% - 30px)}
  body.touch .pl:not(.bot) .fl{order:2}body.touch .pl:not(.bot) .rt{order:3;flex:1 1 auto;padding-left:0}
  body.touch .pips{margin-top:5px}
  body.touch #netChip{gap:6px;font-size:.84rem;white-space:nowrap}
}
@media (max-width:400px){body.touch:not(.phone) .brand h1 span{display:none}body.touch header .btn{padding:6px 8px}}
@media (max-width:359px){body.touch .brand h1 span{display:none}body.touch header .btn{padding:6px 7px;font-size:.84rem}}
@media (max-height:640px) and (orientation:portrait){body.touch #touchHow{display:none}}
@media (orientation:landscape) and (max-height:600px){
  /* sideways: the scores and the message on the left, the board gets the whole height */
  body.touch.full:has(#menu[hidden]) main{display:grid;grid-template:"side board" minmax(0,1fr) "msg board" auto / minmax(200px,32%) minmax(0,1fr);gap:8px 10px;padding:8px 10px}
  body.touch.full:has(#menu[hidden]) .table{display:contents}
  body.touch.full:has(#menu[hidden]) aside{grid-area:side;width:auto;align-self:start;max-height:100%}
  body.touch.full:has(#menu[hidden]) #scorebox{gap:6px}body.touch.full:has(#menu[hidden]) aside{padding:6px}body.touch.full .pl{padding:5px 10px}
  body.touch.full:has(#menu[hidden]) #status{grid-area:msg;font-size:.84rem;line-height:1.35;padding:7px 12px}
  body.touch.full:has(#menu[hidden]) #wrap{grid-area:board;min-height:0;margin:0}
  body.touch.full #touchHow{display:none}
}
/* the board gives way to what is above it, and a message never sits on the disc you are about to shoot */
body.touch.full .table{min-height:0}
body.touch #toast{top:calc(env(safe-area-inset-top) + 54px);bottom:auto;width:max-content}
@media (max-width:560px),(max-height:600px){
  body.touch #look{gap:8px;flex-wrap:nowrap;font-size:.78rem;line-height:1.3}body.touch #look span{flex:1 1 0}body.touch #look .btn{min-height:38px;padding:5px 10px;font-size:.8rem;flex:none}
  body.touch.full #scorebox{gap:6px}body.touch.full:has(#menu[hidden]) aside{padding:6px}
}
/* the installed app */
body.phone .about,body.phone #getApp{display:none}
body.phone .screen{padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
body.phone.full:has(#menu:not([hidden])) .brand h1{display:block}
@media (max-width:900px),(max-height:600px){
  /* at the menu the board steps aside and the menu is the whole screen */
  body.phone:has(#menu:not([hidden])) .table{display:none}
  body.phone:has(#menu:not([hidden])) main{flex-direction:column;overflow:auto;overscroll-behavior:contain;padding:10px 14px 18px}
  body.phone:has(#menu:not([hidden])) aside{width:100%;max-width:560px;margin:0 auto;max-height:none;overflow:visible;background:none;padding:0;align-self:center;flex:none}
}`;
document.head.append(css);if(phone)document.body.classList.add('touch');

// ---------- putting it on the phone ----------
const share='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6.500L12 2.500l4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const home$=(()=>{const a=document.createElement('a');a.href='./';return a.href})();
let sheet=null;
function closeSheet(){if(sheet)sheet.hidden=true}
function openSheet(){
  const steps=inside?['Copy the link with the button below.','Open '+(ios?'<b>Safari</b>':'<b>Chrome</b>')+', paste the link and go.','Press <b>Get the app</b> there.']
    :ios?['Press <b>Share</b> '+share+'. On a newer iPhone it is behind the <b>•••</b> button.','Scroll down and choose <b>Add to Home Screen</b>.','Leave <b>Open as Web App</b> on if you see it, then press <b>Add</b>.']
    :droid?['Open your browser\'s menu, the <b>⋮</b> or <b>☰</b> button.','Choose <b>Add to Home screen</b> or <b>Install app</b>.','Press <b>Install</b>.']
    :['Open this page on your phone.','On Android press <b>Get the app</b>, then <b>Install</b>.','On an iPhone press <b>Share</b> '+share+', then <b>Add to Home Screen</b>.'];
  if(!sheet){sheet=document.createElement('div');sheet.id='phoneSheet';sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});document.body.append(sheet)}
  sheet.innerHTML='<div class="sheet" role="dialog" aria-labelledby="phoneTitle"><div class="top"><img src="icons/icon-192.png" alt=""><h2 id="phoneTitle">Crokinole on your phone</h2></div><p>'+(inside?'This page is open inside another app, which can\'t add it to your phone. It takes a moment in your browser:':'Three steps, free, and nothing to sign up for:')+'</p><ol><li>'+steps.join('</li><li>')+'</li></ol>'+(ios&&!inside?'<p class="quiet">The iPhone app keeps its own player, so it starts at 100 Elo even if you have played in Safari.</p>':'')+'<div class="ends"></div></div>';
  const ends=sheet.querySelector('.ends'),b=(t,fn,main)=>{const x=document.createElement('button');x.type='button';x.className='btn'+(main?' main':'');x.textContent=t;x.onclick=fn;ends.append(x);return x};
  if(inside)b('Copy the link',async e=>{try{await navigator.clipboard.writeText(home$);e.target.textContent='Copied'}catch(err){prompt('Copy the link',home$)}},true);
  b('Close',closeSheet,!inside).focus();
  sheet.hidden=false;
}
async function get(){
  const ask=window.__install;
  if(!ask){openSheet();return}
  window.__install=null;
  try{ask.prompt();await ask.userChoice}catch(e){openSheet()}
}
addEventListener('appinstalled',()=>{window.__install=null;closeSheet();$('getApp').hidden=true;toast('Crokinole is on your phone. Look for its icon with your other apps.',null,8000)});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
$('phoneGet').onclick=get;
if(phone&&!inApp){const a=$('getApp');a.hidden=false;a.textContent='Get the app on your phone';a.href='#phone';a.onclick=e=>{e.preventDefault();get()};$('findBtn').after(a)}

if(!phone&&!inApp)return;      // a computer's browser needs none of the rest

// ---------- as an app: the whole screen, and the phone's Back button ----------
if(inApp&&phone){
  document.body.classList.add('phone','full');resize();
  document.querySelector('#menu .tag small').textContent='Against other people, the computer or a friend beside you.';
  // Back leaves a sheet or a game against the computer for the menu, and only at the menu leaves the app
  let guard=false,skip=false;
  const open=()=>!$('rules').hidden||!$('ladder').hidden||!!(sheet&&!sheet.hidden);
  setInterval(()=>{const deep=open()||!home;if(deep&&!guard){guard=true;history.pushState({crok:1},'')}else if(!deep&&guard){guard=false;skip=true;history.back()}},300);
  addEventListener('popstate',()=>{
    if(skip){skip=false;return}
    if(!guard)return;guard=false;
    if(open()){$('rules').hidden=true;$('ladder').hidden=true;closeSheet()}
    else if(S.mode==='online'&&N.queue&&!O){$('seekStop').click()}
    else if(O){toast(O.seat<0?'Press Stop watching to leave this match.':O.result?'Press Leave to go back to the menu.':'You are in a match. Press Resign if you want to leave it.')}
    else if(!home)openSetup();
  });
}

// ---------- the screen stays on while a game is being played ----------
if(navigator.wakeLock){
  let lock=null;
  const mind=async()=>{
    const want=!home&&!document.hidden&&Date.now()-actAt<180000;
    if(want&&!lock){try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch(e){}}
    else if(!want&&lock){const l=lock;lock=null;l.release().catch(()=>{})}
  };
  setInterval(mind,5000);document.addEventListener('visibilitychange',mind);
}

// ---------- the copy on the phone, and newer versions of the game ----------
if(!navigator.serviceWorker||location.protocol!=='https:')return;
let mine='',newest='',asked=0,timer=0;
function ask(){
  const sw=navigator.serviceWorker.controller;if(!sw||Date.now()-asked<60000)return;asked=Date.now();
  const ch=new MessageChannel();
  ch.port1.onmessage=e=>{const d=e.data||{};if(!mine)mine=d.mine||'';if(d.now)newest=d.now;if(mine&&newest&&mine!==newest)swap()};
  sw.postMessage({t:'check'},[ch.port2]);
}
// a newer game is used at once at the menu; during a game it waits until you are back there
function swap(){
  clearTimeout(timer);
  const el=document.activeElement,typing=el&&/^(INPUT|SELECT)$/.test(el.tagName),calm=home&&!O&&!N.queue&&!typing&&$('rules').hidden&&$('ladder').hidden&&!(sheet&&!sheet.hidden);
  if(!calm||document.hidden){timer=setTimeout(swap,4000);return}
  try{if(sessionStorage.getItem('crokinole.swap')===newest)return;sessionStorage.setItem('crokinole.swap',newest)}catch(e){return}
  location.reload();
}
navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>setTimeout(ask,3000)).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-asked>600000)ask()});
addEventListener('online',()=>ask());
setInterval(()=>{if(!document.hidden&&Date.now()-asked>1800000)ask()},60000);
})();
