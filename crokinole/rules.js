// Crokinole: the board, the physics and the rules. Loaded by the page and by the game server, so both agree on every shot.
(function(root){
'use strict';
// ---------- board, in inches ----------
const R=0.625, HOLE=0.6875, PEG=0.19, R15=4, R10=8, R5=12, EDGE=13, VIEW=16.2;
const DECEL=6.5, DT=1/200, SPAN=0.70, WIDE=1.5, ROUNDS=4, TARGET=100, MAXROUNDS=40, PER=8, MAXPULL=7, VMAX=63;
// a soft start to the pull gives fine control over gentle shots
function speedOf(l){return VMAX*Math.pow(l/MAXPULL,1.6)}
function pullFor(v){return MAXPULL*Math.pow(Math.min(1,v/VMAX),1/1.6)}
const PEGS=Array.from({length:8},(_,k)=>{const a=Math.PI/8+k*Math.PI/4;return [R15*Math.cos(a),R15*Math.sin(a)]});
const BASE=[Math.PI/2,-Math.PI/2];           // player 0 sits at the bottom, player 1 at the top
// two boards: 'quarter' (the classic, shoot from your quarter of the line) and 'half' (shoot from anywhere on your half)
function spanOf(G){return G&&G.board==='half'?WIDE:SPAN}

// ---------- physics (shared by the live game and the computer's trial shots) ----------
// Each tick: every disc slides under steady friction, then contacts are settled. A fast disc can be well inside another
// (or a peg) by the time the overlap shows, so each hit is wound back to the instant of touching before it is bounced;
// that keeps cut angles true at any speed. Discs rub a little as they collide, and a few passes settle crowded groups.
const REST=0.94, RUB=0.02, PEGREST=0.8;
function back(dx,dy,vx,vy,m){      // how long ago two centres dx,dy apart, closing at vx,vy, were exactly m apart
  const a=vx*vx+vy*vy,b=dx*vx+dy*vy,c=dx*dx+dy*dy-m*m;
  if(a<1e-9||b>=0||c>=0)return 0;
  const t=(b+Math.sqrt(b*b-a*c))/a;
  return t>0&&t<=DT*1.01?t:0;
}
// cornstarch: a dusted board (slick 1) is far more slippery, and the dust wears off a little with every shot until the board is
// back to normal (slick 0). Only games against the computer use it; online boards are never dusted.
const SLICK=0.45, WEAR=1/14;
function slideOf(w){return DECEL*(1-SLICK*Math.max(0,Math.min(1,w.slick||0)))}
function dust(G){G.slick=1}
// the lip of the 20: within MOUTH of the centre a disc can drop; one that crosses within LIP of it slower than GLIDE but too fast
// to drop is thrown off. Where it goes is worked out from the disc itself, so the page and the game server always agree.
// DROP: how slow a disc must be to fall in (speed/DROP is how far short of the mouth's edge it has to be). It was 28, which
// let a 20 in across so wide a band of power that a pull measured against the rings scored every time.
const MOUTH=0.42, LIP=0.3, GLIDE=30, DROP=15;
function toss(d){
  let h=Math.imul(Math.round(d.x*1e5)|0,0x9E3779B1)^Math.imul(Math.round(d.y*1e5)|0,0x85EBCA6B)^Math.imul(Math.round(d.vx*1e4)|0,0xC2B2AE35)^Math.imul(Math.round(d.vy*1e4)|0,0x27D4EB2F);
  h^=h>>>15;h=Math.imul(h,0x2C1B3C6D);h^=h>>>12;h=Math.imul(h,0x297A2D39);h^=h>>>15;
  return [(h>>>16)/65536,(h&65535)/65536];
}
function step(w,on){
  const ds=w.discs,DECEL=slideOf(w);let moving=false;
  for(const d of ds){
    if(d.vx||d.vy){
      const sp=Math.hypot(d.vx,d.vy),ns=sp-DECEL*DT;
      if(ns<=0){const t=sp/DECEL/2;d.x+=d.vx*t;d.y+=d.vy*t;d.vx=0;d.vy=0}
      else{const k=ns/sp,h=DT*(1+k)/2;d.x+=d.vx*h;d.y+=d.vy*h;d.vx*=k;d.vy*=k;moving=true}
    }
  }
  const c=w.ctx,m=R+PEG;
  for(let pass=0;pass<3;pass++){
    let touched=false;
    for(const d of ds){
      if(!(d.vx||d.vy))continue;
      const r=Math.hypot(d.x,d.y);
      if(r>R15-m&&r<R15+m)for(const p of PEGS){
        let dx=d.x-p[0],dy=d.y-p[1];const q=dx*dx+dy*dy;
        if(q<m*m&&q>0){
          touched=true;
          const t=back(dx,dy,d.vx,d.vy,m);
          if(t){d.x-=d.vx*t;d.y-=d.vy*t;dx=d.x-p[0];dy=d.y-p[1]}
          const l=Math.hypot(dx,dy),nx=dx/l,ny=dy/l;
          if(!t){d.x=p[0]+nx*m;d.y=p[1]+ny*m}
          const vn=d.vx*nx+d.vy*ny;
          if(vn<0){d.vx-=(1+PEGREST)*vn*nx;d.vy-=(1+PEGREST)*vn*ny;if(on)on('peg',-vn)}
          if(t){d.x+=d.vx*t;d.y+=d.vy*t}
        }
      }
    }
    for(let i=0;i<ds.length;i++){
      const a=ds[i];
      for(let j=i+1;j<ds.length;j++){
        const b=ds[j];
        if(!(a.vx||a.vy||b.vx||b.vy))continue;
        let dx=b.x-a.x,dy=b.y-a.y;const q=dx*dx+dy*dy;
        if(q>=4*R*R||q===0)continue;
        touched=true;
        const t=back(dx,dy,b.vx-a.vx,b.vy-a.vy,2*R);
        if(t){a.x-=a.vx*t;a.y-=a.vy*t;b.x-=b.vx*t;b.y-=b.vy*t;dx=b.x-a.x;dy=b.y-a.y}
        const l=Math.hypot(dx,dy),nx=dx/l,ny=dy/l;
        if(!t){const o=(2*R-l)/2;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o}
        const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(rv<0){
          const im=-(1+REST)/2*rv;a.vx-=im*nx;a.vy-=im*ny;b.vx+=im*nx;b.vy+=im*ny;
          // the rims rub: a little of the sideways slip is shared out, never more than the grip of the hit allows
          const tx=-ny,ty=nx,tv=(b.vx-a.vx)*tx+(b.vy-a.vy)*ty,jt=Math.max(-RUB*im,Math.min(RUB*im,-tv/2));
          a.vx-=jt*tx;a.vy-=jt*ty;b.vx+=jt*tx;b.vy+=jt*ty;
          if(on)on('disc',-rv);
        }
        if(t){a.x+=a.vx*t;a.y+=a.vy*t;b.x+=b.vx*t;b.y+=b.vy*t}
        if(a.o!==b.o)c.hit=true;
        else if(a.o===c.s){
          const other=a.id===c.id?b.id:b.id===c.id?a.id:null;
          if(other!==null&&!c.struck.includes(other))c.struck.push(other);
        }
      }
    }
    if(!touched)break;
  }
  for(const d of ds)if(d.vx||d.vy)moving=true;
  let dead=false;
  for(const d of ds){
    const r=Math.hypot(d.x,d.y),sp=Math.hypot(d.vx,d.vy);
    // the 20: a slow disc drops in, a medium one catches the far lip and is thrown off somewhere, a fast one glides straight over
    if(d.lip){if(r>MOUTH||!sp)d.lip=0}
    else if(r<MOUTH-sp/DROP){d.dead=1;dead=true;w.tw[d.o]++;if(d.id===c.id)c.s20=true;if(on)on('hole',d)}
    else if(r<MOUTH&&d.x*d.vx+d.y*d.vy>=0){      // just past its closest point to the centre, and it did not drop
      d.lip=1;
      if(r<LIP&&sp<GLIDE){
        const u=toss(d),a=u[0]*2*Math.PI,v=4.5+u[1]*5.5;
        d.vx=Math.cos(a)*v;d.vy=Math.sin(a)*v;moving=true;if(on)on('lip',d);
      }
    }
    else if(r>EDGE){d.dead=2;dead=true;if(w.ditch)toDitch(w,d);if(on)on('ditch',d)}
  }
  if(dead)w.discs=ds.filter(d=>!d.dead);
  return moving;
}
// Applies the rules once everything has stopped. Returns what came off the board.
function resolve(w){
  const c=w.ctx,out={foul:null,off:[]};
  if(c.opp){
    if(!c.hit){
      out.foul='nohit';
      w.discs=w.discs.filter(d=>{if(d.id===c.id||c.struck.includes(d.id)){out.off.push(d);return false}return true});
      if(c.s20)w.tw[c.s]--;
    }
  }
  w.discs=w.discs.filter(d=>{if(Math.hypot(d.x,d.y)+R>=R5){out.off.push(d);return false}return true});
  return out;
}
function ringValue(d){const r=Math.hypot(d.x,d.y)+R;return r<R15?15:r<R10?10:5}
function score(w,o){let s=w.tw[o]*20;for(const d of w.discs)if(d.o===o)s+=ringValue(d);return s}
function shotPos(o,place){const a=BASE[o]+place;return [R5*Math.cos(a),R5*Math.sin(a)]}


// ---------- a match, as plain data (the page and the game server both run this) ----------
function toDitch(w,d){const a=Math.atan2(d.y,d.x);w.ditch.push({x:13.78*Math.cos(a),y:13.78*Math.sin(a),o:d.o})}
function startRound(G){G.discs=[];G.ditch=[];G.tw=[0,0];G.left=[PER,PER];G.turn=G.first;G.place=0;G.phase='aim';G.ctx=null;G.note='';return G}
// mode: 'rounds' (round winner takes 2 points, four rounds) or 'classic' (round winner scores the difference, first to 100)
function freshMatch(match,first,mode,board){return startRound({mode:mode==='classic'?'classic':'rounds',board:board==='half'?'half':'quarter',round:1,pts:[0,0],hist:[],first:first?1:0,nid:1,n:0,match:match||1,note:'',msg:''})}
function fire(G,place,ang,speed){
  const s=G.turn,p=shotPos(s,place),id=G.nid++;
  G.ctx={s,id,opp:G.discs.some(d=>d.o!==s),hit:false,struck:[],s20:false,tw0:G.tw.slice()};
  G.discs.push({id,o:s,x:p[0],y:p[1],vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed});
  G.left[s]--;G.phase='moving';
  if(G.slick){G.slick-=WEAR;if(G.slick<1e-6)G.slick=0}
}
function closeRound(G){
  const a=score(G,0),b=score(G,1);G.hist.push([a,b]);
  if(G.mode==='classic'){
    // the round winner's difference comes off the other player's match score first; only what is left over is added
    if(a!==b){const w=a>b?0:1,d=Math.abs(a-b),cut=Math.min(d,G.pts[1-w]);G.pts[1-w]-=cut;G.pts[w]+=d-cut}
    G.phase=Math.max(G.pts[0],G.pts[1])>=TARGET||G.round>=MAXROUNDS?'matchEnd':'roundEnd';
    return;
  }
  if(a>b)G.pts[0]+=2;else if(b>a)G.pts[1]+=2;else{G.pts[0]++;G.pts[1]++}
  G.phase=G.round>=ROUNDS?'matchEnd':'roundEnd';
}
// Call once everything has stopped: applies the rules, writes the note, and passes the turn or closes the round.
function finish(G,nm){
  const c=G.ctx,s=c.s,res=resolve(G),parts=[];
  for(const d of res.off)toDitch(G,d);
  for(const o of [0,1]){const n=G.tw[o]-c.tw0[o];if(n>0)parts.push(n>1?n+' twenties for '+nm[o]+'.':'A 20 for '+nm[o]+'.')}
  if(res.foul==='nohit')parts.push('The shot touched no '+(s===0?'black':'red')+' disc, so it comes off the board.');
  G.ctx=null;G.place=0;G.note=parts.join(' ');
  if(G.left[0]+G.left[1]===0)closeRound(G);
  else{G.turn=G.left[1-s]>0?1-s:s;G.phase='aim'}
  return res;
}
function nextRoundState(G){G.round++;G.first=1-G.first;return startRound(G)}
function runOut(G){let n=0;while(step(G)&&n++<8000);}
function snap(G){
  return {mode:G.mode==='classic'?'classic':'rounds',board:G.board==='half'?'half':'quarter',round:G.round,pts:G.pts.slice(),hist:G.hist.map(h=>h.slice()),first:G.first,nid:G.nid,n:G.n,match:G.match||1,note:G.note||'',slick:G.slick||0,
    discs:G.discs.map(d=>({id:d.id,o:d.o,x:d.x,y:d.y,vx:0,vy:0})),ditch:G.ditch.map(d=>({x:d.x,y:d.y,o:d.o})),
    tw:G.tw.slice(),left:G.left.slice(),turn:G.turn,place:0,phase:G.phase==='moving'?'aim':G.phase};
}

const api={R,HOLE,PEG,R15,R10,R5,EDGE,VIEW,DECEL,DT,SPAN,WIDE,spanOf,slideOf,dust,ROUNDS,TARGET,PER,MAXPULL,VMAX,speedOf,pullFor,PEGS,BASE,step,resolve,ringValue,score,shotPos,toDitch,startRound,freshMatch,fire,closeRound,finish,nextRoundState,runOut,snap};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
