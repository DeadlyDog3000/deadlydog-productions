// Drives the crokinole server with scripted players. Usage: node crok-test.mjs PORT
const PORT=process.argv[2],URL_=`ws://127.0.0.1:${PORT}/crok/ws`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,what)=>{console.log((c?'ok   ':'FAIL ')+what);if(!c)fails++};
function mk(name,key,own){
  const ws=new WebSocket(URL_,{headers:{Origin:'http://localhost:1'}}),c={ws,name,got:[],closed:false,waiters:[]};
  ws.onmessage=e=>{const m=JSON.parse(e.data);c.got.push(m);c.waiters=c.waiters.filter(w=>!w(m))};
  ws.onclose=()=>{c.closed=true};
  c.send=o=>ws.send(typeof o==='string'?o:JSON.stringify(o));
  c.wait=(t,ms=5000)=>new Promise((res,rej)=>{const i=c.got.findIndex(m=>m.t===t);if(i>=0)return res(c.got.splice(i,1)[0]);const to=setTimeout(()=>rej(new Error(name+' timed out waiting for '+t)),ms);c.waiters.push(m=>{if(m.t!==t)return false;clearTimeout(to);c.got.splice(c.got.indexOf(m),1);res(m);return true})});
  c.open=new Promise(r=>{ws.onopen=()=>{c.send(own?{t:'hello',key,name,own:1}:{t:'hello',key,name});r()}});
  return c;
}
const A=mk('Ann','k1'.repeat(15)),B=mk('Ben','k2'.repeat(15));await A.open;await B.open;
const ya=await A.wait('you');ok(ya.me.name==='Ann'&&ya.me.r===100,'hello gives a 100 card');
A.send({t:'find'});B.send({t:'find'});
let ma=await A.wait('match'),mb=await B.wait('match');
ok(ma.seat===0&&mb.seat===1&&ma.rated===true,'two queued players are paired and the match is rated');
const P=[A,B];let st=ma.state,shots=0;
B.send({t:'shot',place:0,ang:1,v:20});await sleep(150);ok(!B.got.some(m=>m.t==='shot'),'a shot out of turn is ignored');
A.send({t:'shot',place:'x',ang:null,v:1e9});await sleep(150);ok(!A.got.some(m=>m.t==='shot'),'a malformed shot is ignored');
A.send({t:'chat',text:'  hello <b>there</b>  you retard '});const ca=await A.wait('chat'),cb=await B.wait('chat');
ok(ca.seat===0&&cb.text===ca.text&&!/[<>]/.test(cb.text)&&/hello bthere\/b you \*{6}$/.test(cb.text),'a chat line reaches both, cleaned: '+cb.text);
B.send({t:'react',k:3});const ra=await A.wait('react');await B.wait('react');ok(ra.seat===1&&ra.k===3,'a reaction reaches the other player');
B.send({t:'react',k:99.5});B.send({t:'chat',text:'   '});await sleep(80);ok(!A.got.some(m=>m.t==='react'||m.t==='chat'),'a bad reaction and an empty line are ignored');
async function playOut(){
  for(;;){
    if(st.phase==='matchEnd')break;
    if(st.phase==='roundEnd'){const s=await A.wait('state',4000);await B.wait('state',4000);st=s.state;continue}
    const t=st.turn,base=t===0?-Math.PI/2:Math.PI/2;
    P[t].send({t:'shot',place:(Math.random()-.5)*1.2,ang:base+(Math.random()-.5)*.5,v:11+Math.random()*25});shots++;
    const s=await A.wait('shot'),s2=await B.wait('shot');
    if(JSON.stringify(s.state)!==JSON.stringify(s2.state)){ok(false,'both players got the same board');break}
    if(s.state.n!==st.n+1){ok(false,'state counter advances by one');break}
    st=s.state;
  }
}
await playOut();
const ea=await A.wait('end'),eb=await B.wait('end');
ok(shots===64,'a match is 64 shots ('+shots+')');
const ch=ea.result.change;ok(ea.result.rated&&ch[0]&&ch[1],'the finished match was rated');
ok(st.pts[0]===st.pts[1]?ea.result.winner===-1:ea.result.winner===(st.pts[0]>st.pts[1]?0:1),'winner matches the points '+JSON.stringify(st.pts));
ok((ch[0][1]-ch[0][0])+(ch[1][1]-ch[1][0])===0,'rating changes cancel out '+JSON.stringify(ch));
const top=await (await fetch(`http://127.0.0.1:${PORT}/crok/top`)).json();ok(top.top.length>=2&&top.top[0].r>=top.top[1].r,'leaderboard lists rated players in order');
A.send({t:'again'});await B.wait('again');B.send({t:'again'});
ma=await A.wait('match');await B.wait('match');ok(ma.state.round===1&&ma.state.first===1&&!ma.result,'a rematch starts fresh with the other player shooting first');
// a watcher
const W=mk('Wes','k3'.repeat(15));await W.open;await W.wait('you');
const gl=await (await fetch(`http://127.0.0.1:${PORT}/crok/games`)).json();ok(gl.games.length===1,'the live list shows the match');
W.send({t:'watch',code:gl.games[0].code});const mw=await W.wait('match');ok(mw.seat===-1,'a watcher is seated as -1');
W.send({t:'shot',place:0,ang:1,v:20});await sleep(150);ok(!W.got.some(m=>m.t==='shot'),'a watcher cannot shoot');
st=ma.state;P[st.turn].send({t:'shot',place:0,ang:st.turn?Math.PI/2:-Math.PI/2,v:20});await A.wait('shot');await B.wait('shot');ok(!!(await W.wait('shot')),'a watcher receives shots');
// shot clock
const s1=await A.wait('state',6000);await B.wait('state');ok(/ran out of time/.test(s1.state.note),'an idle player loses a disc: '+s1.state.note);
// drop and return inside the grace time
B.ws.close();await sleep(200);const op=await A.wait('opp');ok(op.here===false,'the opponent is told about a dropped line');
const B2=mk('Ben','k2'.repeat(15));await B2.open;const mb2=await B2.wait('match');ok(mb2.seat===1,'coming back inside the grace time restores the seat');
// drop for good
B2.ws.close();const e2=await A.wait('end',6000);ok(e2.result.winner===0&&/left the match/.test(e2.result.why),'leaving for good forfeits: '+e2.result.why);
// hostile input
const H=mk('<b>Hax</b>"\'','k4'.repeat(15));await H.open;const yh=await H.wait('you');ok(!/[<>"']/.test(yh.me.name),'names are cleaned: '+yh.me.name);
H.send('not json');await sleep(300);ok(H.closed,'garbage closes the line');
const F=mk('Flood','k5'.repeat(15));await F.open;for(let i=0;i<80;i++)try{F.send({t:'ping'})}catch(e){}await sleep(400);ok(F.closed,'a flood closes the line');
const bad=new WebSocket(URL_,{headers:{Origin:'https://evil.example'}});await new Promise(r=>{bad.onclose=bad.onerror=r;bad.onopen=()=>{ok(false,'a foreign origin is refused');r()}});ok(true,'a foreign origin is refused');
{const X=mk('Xan','k8'.repeat(15)),Y=mk('Yul','k9'.repeat(15));await X.open;await Y.open;X.send({t:'find'});Y.send({t:'find'});await X.wait('match');await Y.wait('match');
 for(let i=0;i<8;i++)X.send({t:'chat',text:'spam '+i});await X.wait('hush');await sleep(100);ok(Y.got.filter(m=>m.t==='chat').length===6,'chat is limited to six in twelve seconds');
 const no=await fetch(`http://127.0.0.1:${PORT}/crok/stats`),yes=await fetch(`http://127.0.0.1:${PORT}/crok/stats`,{headers:{Authorization:'Bearer '+'t'.repeat(32)}});
 const j=yes.ok?await yes.json():{},d=j.days?j.days.at(-1):{};ok(no.status===403&&yes.ok&&j.games.length>=1&&d.chat===7&&d.react===1&&d.m>=1&&j.recent.length>=1,'stats open only with the key, and count the day '+JSON.stringify(d));}
// the studio's own browser plays, chats and finishes a match without moving the admin numbers
{const st=async()=>{const j=await(await fetch(`http://127.0.0.1:${PORT}/crok/stats`,{headers:{Authorization:'Bearer '+'t'.repeat(32)}})).json();return JSON.stringify([j.days.at(-1),j.games.length,j.recent.length,j.online])};
 const before=await st();const O=mk('Owner','ko'.repeat(15),1),P=mk('Pat','kp'.repeat(15),1);await O.open;await P.open;O.send({t:'find'});P.send({t:'find'});await O.wait('match');await P.wait('match');
 O.send({t:'chat',text:'hello'});await P.wait('chat');const mid=await st();O.ws.close();P.ws.close();await sleep(2200);ok(before===mid&&mid===await st(),'the studio\'s own play is left out of the stats '+mid);}
console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
