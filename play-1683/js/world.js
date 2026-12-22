// The picture: land, river, woods, weather, streets, buildings, people, trains and light.
import * as THREE from "../lib/three.module.min.js";
import { mergeGeometries } from "../lib/utils/BufferGeometryUtils.js";
import { bakeMatter } from "./matter.js";
import { N, TILE, HALF, WATER_Y, RAIL_Z, idx, inside, tx, tz, hash, smooth, rng } from "./land.js";
import { G, shapesFor, S, apex, HUB } from "./build.js";
import { Ruins } from "./ruins.js";
import { HARVEST, WINTER, PAINT, KINDS, jobsOf } from "./sim.js";
import { linesOpen } from "./rails.js";
import { CELL, dims, storey } from "./plan.js";
import { Crowd, F as FIG, act, LEN, HIT, HAND } from "./figures.js";
import { Brollies } from "./brolly.js";
import { Crops } from "./crops.js";
import { BOARD } from "./folk.js";
import { Wild } from "./wild.js";
import { Weather } from "./weather.js";
import { Boats } from "./boats.js";
import { Battle } from "./battle.js";
const CHUNK = 16;
const SOFT = { farm: 1, garden: 1, lot: 1, rubble: 1 };              // what a company can march across
import { BASE, PLATE } from "./raise.js";
import { Look } from "./look.js";
import { decorate, innSign } from "./decor.js";
import { doorOf, wayOut } from "./plan.js";
import { Builder } from "./shape.js";
import { nationOf, uniformOf } from "./cities.js";
import { banner } from "./flags.js";
import { Undertakings } from "./undertakings.js";
const SFX = { Hammer: ["hammer", 0.34], Saw: ["saw", 0.2], Dig: ["dig", 0.3], Chop: ["chop", 0.3] };            // (what a blow sounds like when it lands)
const SIT0 = act("Sit", 0);            // (the sitting figure is modelled on a seat at hip height, feet hanging: it is let down until the thighs are on the bench)
const CHORES = { d_bench: ["Sit", "sitting on the bench by the door"], d_woodpile: ["Chop", "splitting firewood"], d_flowerpots: ["Gather", "seeing to the flowers"], d_rose: ["Reach", "tying in the roses"], d_vine: ["Reach", "tying in the vine"], d_butt: ["Reach", "fetching water from the butt"], d_pump: ["Reach", "working the pump"], d_ladder: ["Hammer", "knocking in a nail"], d_trough: ["Gather", "scrubbing out the trough"] };
const STILL = { market: ["Talk", "Point", "Reach", "ArmsCrossed", "", "Hold"], inn: ["Eat", "Talk", "Eat", "ArmsCrossed"], well: ["Reach", "", "Talk", "Reach"], monument: ["Point", "ArmsCrossed", "", "Talk"], garden: ["ArmsCrossed", "Talk", "", "Gather"] };

const fbmish = (i, j) => { const a = Math.floor(i / 5), b = Math.floor(j / 5), u = smooth(0, 1, i / 5 - a), v = smooth(0, 1, j / 5 - b), h = (x, y) => hash(x, y, 61); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; };
const up01 = v => Math.max(0, Math.min(1, (v - 1) / 2.4));
const V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t;
const U = {                                   // shared by every shader here
  uTime: { value: 0 }, uNight: { value: 0 }, uFlame: { value: 0.4 }, uArc: { value: 0 }, uSnow: { value: 0 }, uAutumn: { value: 0 }, uBare: { value: 0 }, uSpring: { value: 0 }, uCrop: { value: 0 }, uPave: { value: null }, uSetts: { value: 0 },
  uGrid: { value: 0 }, uVeg: { value: 0 }, uBloom: { value: 0 }, uCursor: { value: new THREE.Vector4() }, uReach: { value: new THREE.Vector4() }, uMask: { value: null }, uPh: { value: 0 }, uRivA: { value: new THREE.Vector4(96, 24, 0.0085, 1) }, uRivB: { value: new THREE.Vector4(9, 0.021, 0, 0) }, uLakes: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uWet: { value: 0 }, uLight: { value: 0 }, tCol: { value: null }, tLie: { value: null },
};
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.13+7.)*.3+vn(p*4.7+3.)*.15;}
`;

// one material for every building, reading what each face is made of
// what a building under way throws for a shadow: only what has been built of it
export function cutDepth() {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute vec2 aBuild; varying vec2 vCutD;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\n vec4 wB=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wB=instanceMatrix*wB;\n#endif\n wB=modelMatrix*wB; vCutD=vec2(wB.y-aBuild.x,aBuild.y);"); sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying vec2 vCutD;\nvoid main() {\n if(vCutD.y>0.&&vCutD.x>.25) discard;"); };
  return d;
}
const V3UP = new THREE.Vector3(0, 1, 0);
export function townMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    // a building going up: whole below the line the work has reached, a bare frame of posts and rafters for a little above it, nothing above that
    sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute vec2 aBuild; varying vec3 vCut;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\n vec4 wB=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wB=instanceMatrix*wB;\n#endif\n wB=modelMatrix*wB; vCut=vec3(wB.y-aBuild.x,aBuild.y,wB.y);");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `varying vec3 vCut; bool bFrame=false;
      void main() {
      if(vCut.y>0.){ float hB=vO.x+vO.z; float jag=floor(fract(sin(floor(hB*.8)*91.7)*43758.5)*3.)*.13+floor(fract(sin(floor(hB*3.1)*17.3)*4358.5)*2.)*.07; float dB=vCut.x-jag; if(dB>0.){ if(vCut.x>vCut.y) discard; bool rf=abs(vWN.y)>.3; float pa=fract(hB/(rf?.6:1.3)), pb=fract(vCut.z/1.2); if(!(pa<(rf?.2:.11)||(!rf&&pb<.1)||(rf&&fract(vCut.z/.55)<.16))) discard; bFrame=true; } }`)
      .replace("#include <roughnessmap_fragment>", "if(bFrame){ float gB=fract(sin(floor((vO.x+vO.z)*7.)*12.9)*437.5); diffuseColor.rgb=vec3(.47,.35,.21)*(.78+.3*gB); }\n#include <roughnessmap_fragment>");
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
      attribute float aSurf; attribute vec4 aWall,aRoof,aTrim; varying vec4 vPaint; varying float vSurf; varying vec3 vO; varying vec3 vON; varying vec3 vWN; varying float vRnd; uniform float uTime,uVeg,uBloom;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      vSurf=aSurf; vPaint=(aSurf>1.5&&aSurf<2.5||aSurf>4.5&&aSurf<5.5)?aWall:(aSurf>2.5&&aSurf<3.5||aSurf>6.5&&aSurf<7.5)?aRoof:(aSurf>3.5&&aSurf<4.5||aSurf>8.5&&aSurf<9.5)?aTrim:vec4(0.,0.,0.,1.); if(normal.y>.9&&(aSurf>1.5&&aSurf<2.5||aSurf>4.5&&aSurf<5.5)) vPaint=vec4(0.,0.,0.,aWall.w<-.5||aWall.w>1.5?2.:1.); vO=position; vON=normal; vec4 iw=vec4(0.);
      #ifdef USE_INSTANCING
        iw=instanceMatrix[3]; vWN=mat3(instanceMatrix)*normal;
      #else
        vWN=mat3(modelMatrix)*normal;
      #endif
      vRnd=fract(sin(dot(iw.xz,vec2(12.9898,78.233)))*43758.5);
      if(aSurf>23.5){ float r=aSurf>24.5?.66:.46, cz=aSurf>24.5?-1.25:1.35; vec3 fw=vWN; 
        #ifdef USE_INSTANCING
          fw=instanceMatrix[2].xyz;
        #endif
        float t=dot(iw.xyz,fw)/r, c=cos(t), s2=sin(t); vec2 q=vec2(transformed.y-r,transformed.z-cz); transformed.y=r+q.x*c-q.y*s2; transformed.z=cz+q.x*s2+q.y*c; vSurf=4.; }
      else if(aSurf>22.5){ transformed.y*=uBloom; vSurf=0.; }
      else if(aSurf>21.5){ transformed.y*=uVeg; vSurf=10.; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec4 vPaint; varying float vSurf; varying vec3 vO; varying vec3 vON; varying vec3 vWN; varying float vRnd; uniform float uNight,uFlame,uArc,uSnow,uTime,uAutumn,uWet; uniform highp sampler2DArray tCol,tLie; vec3 mN=vec3(0.,0.,1.); vec2 mUV=vec2(0.); float mR=-1.;` + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
      vec3 an=abs(vON); vec2 q=an.y>.8?vO.xz:(an.x>an.z?vO.zy:vO.xy); float far=max(smoothstep(45.,130.,length(vViewPosition)),smoothstep(.022,.06,max(fwidth(q.x),fwidth(q.y)))); int sf=int(vSurf+.5);
      float n1=vn(q*1.3+vRnd*9.), n2=vn(q*7.);
      bool painted=vPaint.a<.5;                  // (an unpainted building has no such attribute, and reads as w = 1)
      if(sf==2&&!painted) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.45,.15)))*vec3(1.25,1.,.8),.42);
      if(painted){ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=vPaint.rgb*clamp(.8+l*.5,.8,1.15); }
      float hz=an.x>an.z?vO.z:vO.x, L=-1.; vec2 uv=q; vec3 jc=vec3(-1.);          // which sheet this face is cut from, how it is laid, and the colour of its joints
      if(sf==2){ L=0.; uv=q/vec2(2.5,2.4); jc=painted?vPaint.rgb*.66:vec3(.56,.52,.45); } else if(sf==3){ L=1.; uv=(an.y>.8?q:vec2(hz,vO.y))*vec2(.4,.46); } else if(sf==4){ L=2.; uv=q*.5; }
      else if(sf==5){ L=3.; uv=q*.25+vRnd*vec2(7.3,3.1); } else if(sf==6){ L=4.; uv=q/3.; jc=vec3(.5,.47,.41); } else if(sf==7){ L=5.; uv=vec2(q.x*.5,q.y*.525); }
      else if(sf==9){ L=11.; uv=q*1.6; } else if(sf==10){ L=13.; uv=q/1.5; } else if(sf==11){ L=6.; uv=q*.5+vRnd*3.; } else if(sf==12){ L=7.; uv=q*.5; }
      else if(sf==13){ L=8.; uv=q*vec2(.3225,.485); jc=vec3(.42,.4,.35); } else if(sf==14){ L=9.; uv=q*.5; } else if(sf==16){ L=15.; uv=q/1.5; } else if(sf==0){ L=12.; uv=q/3.; }
      vec4 wz=texture(tCol,vec3(q/vec2(7.,9.)+vRnd*vec2(5.,2.),14.));          // the weather on it: runs of wet, blotches, lichen, soot
      if(L>-.5){ vec4 tc=texture(tCol,vec3(uv,L)), tl=texture(tLie,vec3(uv,L)); vec3 c=diffuseColor.rgb*tc.rgb*2.;
        if(jc.x>=0.) c=mix(jc*(.85+.6*tc.a),c,tl.a); else c*=mix(.58,1.,tl.a);
        mN=vec3(tl.xy*2.-1.,1.); mN.z=sqrt(max(.05,1.-dot(mN.xy,mN.xy))); mUV=uv; mR=tl.b; diffuseColor.rgb=c*(.9+.2*wz.g)*(.92+.16*n1)*(1.-uWet*.14); }
      if((sf==2||sf==5||sf==6||sf==4)&&an.y<.5){ float damp=1.-smoothstep(.1,.9+wz.g*1.5,vO.y), run=smoothstep(.5,.85,wz.r)*(.35+.65*wz.a);          // walls draw damp from the ground and streak below every ledge
        diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.64,.58),clamp(damp*.75+run*(sf==5?.75:.45),0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.95,.7),damp*wz.g*.5); mR-=damp*.12; }
      if(sf==3||sf==6||sf==13||sf==7){ float li=wz.b*(.25+.6*(.5+.5*normalize(vWN).z))*(sf==7?.6:1.); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.5,.5,.3),vec3(.3,.36,.2),wz.g),li*.5); }          // lichen, thickest on the side away from the sun
      if(sf==1){ diffuseColor.rgb*=.8+.5*n1; }
      else if(sf==10){ diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.9,1.2,.6),uAutumn*.35); }
      else if(sf==11){ diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.05,.75),uAutumn*.5); }
      else if(sf==15){ diffuseColor.rgb*=.8+.4*vn(q*1.5+uTime*.15); }
      if(vPaint.a>1.5||vPaint.a<-.5){ float st=vn(vec2(q.x*2.2,q.y*.35)+vRnd*5.), bl=vn(q*.8+vRnd*3.);          // nobody has the money to keep this one up
        if(sf==5||sf==2||sf==6){ float damp=1.-smoothstep(.0,1.8,vO.y+n2*.6); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.47,.4),clamp(smoothstep(.45,.75,st)*.7+damp*.6,0.,.85)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.3),smoothstep(.62,.8,bl)*.55); }
        else if(sf==7){ diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.22,.28,.15),smoothstep(.45,.75,bl)*.65); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.11,.08),smoothstep(.66,.8,vn(q*.5+vRnd*7.))*.6); }          // thatch rots: green, then black and sunk
        else if(sf==3){ vec2 b2=vec2(an.x>an.z?vO.z:vO.x,vO.y)*vec2(3.2,4.6); b2.x+=.5*mod(floor(b2.y),2.); vec2 c2=floor(b2); float gone=step(.9-.34*smoothstep(.5,.78,vn(c2*.3+vRnd*9.)),h21(c2+vRnd*17.))*(1.-far*.45);          // tiles and slates do not rot: they slip, and leave the battens showing
          diffuseColor.rgb=mix(diffuseColor.rgb*.9,mix(vec3(.13,.1,.07),vec3(.3,.23,.16),step(.8,fract(b2.y))),gone); }
        else if(sf==4) diffuseColor.rgb*=vec3(.7,.68,.66); else if(sf==1) diffuseColor.rgb*=.55; else if(sf==11||sf==10) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.36,.18),.25+.5*bl); }
      float up=normalize(vWN).y; float sn=uSnow*smoothstep(.27,.5,up+.14*(n1-.5))*(sf==1||sf==16?0.:1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.94),sn*.94);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      if(mR>-.5) roughnessFactor=clamp(mR*mix(1.,.5,uWet),.06,1.); if(sf==1) roughnessFactor=.18; if(sf==15) roughnessFactor=.08;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if(mR>-.5){ vec3 e0=dFdx(-vViewPosition), e1=dFdy(-vViewPosition); vec2 s0=dFdx(mUV), s1=dFdy(mUV); vec3 p1=cross(e1,normal), p0=cross(normal,e0); vec3 Tn=p1*s0.x+p0*s1.x, Bn=p1*s0.y+p0*s1.y; float iv=inversesqrt(max(max(dot(Tn,Tn),dot(Bn,Bn)),1e-12))*faceDirection; normal=normalize(Tn*(mN.x*iv)+Bn*(mN.y*iv)+normal*mN.z); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      if(sf==1){ float on=step(.34,h21(floor(vO.xz*.45+vec2(floor(vO.y/2.6)*3.1,vRnd*17.)))); float room=h21(floor(vO.xz*.45+vec2(floor(vO.y/2.6)*5.7,vRnd*9.))), dim=.45+.55*room, flick=1.-.12*(1.-uFlame)*vn(vec2(uTime*2.3+room*40.,vRnd*7.)); vec3 fl=mix(mix(vec3(1.,.36,.075),vec3(1.,.47,.14),uFlame),vec3(1.,.58,.25),uArc); totalEmissiveRadiance+=fl*uNight*on*uFlame*dim*flick*(.7+.45*vn(q*2.2+room*9.)); }      // a candle or two behind old glass: dim, uneven, and no two rooms alike; gas is steadier and brighter
      if(sf==8) totalEmissiveRadiance+=mix(mix(vec3(1.,.55,.2),vec3(1.,.8,.5),uFlame),vec3(.86,.94,1.),uArc)*uNight*(.35+.75*uFlame+.5*uArc);`);
  };
  m.customProgramCacheKey = () => "town"; return m;
}

// ---- trees ------------------------------------------------------------------------------------
function treeGeo(kind, dens = 1) {
  const R = rng(kind === "spruce" ? 5 : 9), P = [], Nn = [], Uv = [], K = [], C = [];
  const quad = (c, a, b, nrm, k, sh) => {      // centre, half-axes, normal, kind of face, shade
    const v = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [s, t] of v) { P.push(c.x + a.x * s + b.x * t, c.y + a.y * s + b.y * t, c.z + a.z * s + b.z * t); Nn.push(nrm.x, nrm.y, nrm.z); Uv.push(s * 0.5 + 0.5, t * 0.5 + 0.5); K.push(k); C.push(sh); }
  };
  const trunk = (r, h, n, r1 = 0.3) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, A = new V3(Math.cos(a), 0, Math.sin(a)), B = new V3(Math.cos(b), 0, Math.sin(b)); for (const [d, y] of [[A, 0], [B, 1], [B, 0], [A, 0], [A, 1], [B, 1]]) { const q = y ? r * r1 : r; P.push(d.x * q, y * h - 0.3, d.z * q); Nn.push(d.x, 0.1, d.z); Uv.push(0, 0); K.push(0); C.push(0.7); } } };
  if (kind === "spruce") {
    trunk(0.24, 10, 5, 0.1); const T = 8;
    for (let t = 0; t < T; t++) {
      const f = t / (T - 1), y = 1.4 + f * 8.4, r = lerp(2.9, 0.65, Math.pow(f, 0.85)), m = Math.max(4, Math.round(lerp(9, 5, f) * dens));
      for (let i = 0; i < m; i++) {
        const a = (i + (t % 2) * 0.5 + R() * 0.3) / m * 6.283, d = new V3(Math.cos(a), 0, Math.sin(a)), droop = lerp(0.42, 0.15, f), out = d.clone().multiplyScalar(r * 0.52).add(new V3(0, -droop * r * 0.5, 0)), side = new V3(-d.z, 0.0, d.x).multiplyScalar(r * 0.42 + 0.2);
        quad(new V3(d.x * r * 0.5, y - droop * r * 0.4, d.z * r * 0.5), out, side, d.clone().multiplyScalar(0.65).add(new V3(0, 0.75, 0)).normalize(), 1, 0.72 + f * 0.28);
      }
    }
  } else {
    trunk(0.28, 5.4, 5, 0.5);
    for (let i = 0; i < 13; i += dens < 1 ? 2 : 1) {                // boughs, seen when the leaves are down
      const a = i * 2.4, y = 2.6 + i * 0.34, r = 2.9 - i * 0.12, d = new V3(Math.cos(a), 0.55 + i * 0.07, Math.sin(a)).normalize(), side = new V3(-d.z, 0, d.x).normalize(), up = new V3().crossVectors(d, side);
      for (const ax of dens < 1 ? [side] : [side, up]) { const c = d.clone().multiplyScalar(r * 0.5).add(new V3(0, y, 0)); quad(c, d.clone().multiplyScalar(r * 0.5), ax.clone().multiplyScalar(0.075), new V3(d.x, 0.5, d.z).normalize(), 0, 0.7); if (ax === side && dens === 1) for (const w of [0.5, 0.85]) { const e = d.clone().applyAxisAngle(up, w > 0.6 ? 0.8 : -0.8); quad(d.clone().multiplyScalar(r * w).add(new V3(0, y, 0)).addScaledVector(e, 0.7), e.multiplyScalar(0.7), ax.clone().multiplyScalar(0.04), new V3(d.x, 0.5, d.z).normalize(), 0, 0.7); } }
    }
    const lobes = [[0, 6.2, 0, 2.7], [1.5, 5.1, 0.7, 1.9], [-1.3, 5.3, -0.9, 2], [0.2, 4.8, -1.6, 1.7], [-0.6, 4.9, 1.6, 1.8], [0.3, 7.9, 0.1, 1.5]];
    for (const [x, y, z, r] of lobes) { const m = Math.round(r * 5.2 * dens); for (let i = 0; i < m; i++) { const u = 1 - 2 * (i + 0.5) / m, a = i * 2.4 + x, s = Math.sqrt(1 - u * u), d = new V3(s * Math.cos(a), u, s * Math.sin(a)), c = d.clone().multiplyScalar(r * 0.72).add(new V3(x, y, z)), q = new V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), A = new V3().crossVectors(d, q).normalize(), B = new V3().crossVectors(d, A), sz = 1.25 + R() * 0.5; quad(c, A.multiplyScalar(sz), B.multiplyScalar(sz), c.clone().sub(new V3(0, 4.6, 0)).normalize(), 2 + R() * 0.98, 0.6 + 0.4 * smooth(3.2, 8, c.y)); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute("aK", new THREE.Float32BufferAttribute(K, 1)); g.setAttribute("aShade", new THREE.Float32BufferAttribute(C, 1)); return g;
}
function treeMaterial(tex, kind) {
  const leaf = kind !== "spruce";
  const hook = (sh, depth) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aK,aShade; varying float vK,vShade,vR; varying vec3 vUp; uniform float uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vK=aK; vShade=aShade; vUp=normal; vec3 ip=vec3(0.);
        #ifdef USE_INSTANCING
          ip=instanceMatrix[3].xyz;
        #endif
        vR=fract(sin(dot(ip.xz,vec2(12.98,78.23)))*43758.5);
        float w=position.y*.012; transformed.x+=sin(uTime*1.1+ip.x*.07+ip.z*.05)*w; transformed.z+=cos(uTime*.8+ip.x*.05)*w;`);
    const cut = `float al=texture2D(map,vTreeUv).a; if(vK>.5){ ${leaf ? "if(fract(vK)<uBare) discard;" : ""} if(al<.4) discard; }`;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTreeUv;").replace("#include <begin_vertex>", "vTreeUv=uv;\n#include <begin_vertex>");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vTreeUv; varying float vK,vShade,vR; varying vec3 vUp; uniform float uSnow,uAutumn,uBare,uSpring;" + (depth ? "uniform sampler2D map;" : "") + NOISE);
    if (depth) sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "").replace("#include <alphatest_fragment>", cut.replace("map,", "map,"));
    else sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `${cut}
      vec3 tc=texture2D(map,vTreeUv).rgb; vec3 col;
      if(vK<.5) col=vec3(.20,.15,.11);
      else { ${leaf ? "vec3 gr=mix(vec3(.13,.24,.06),vec3(.27,.34,.09),vR); gr=mix(gr,vec3(.34,.44,.10),uSpring*.6); vec3 au=mix(vec3(.62,.30,.06),vec3(.55,.42,.09),fract(vR*7.)); au=mix(au,vec3(.42,.14,.06),step(.8,fract(vR*13.))); col=mix(gr,au,smoothstep(0.,1.,uAutumn*1.5-vR*.5));" : "col=mix(vec3(.08,.16,.085),vec3(.13,.21,.10),vR);"} col*=tc*1.75*vShade; ${leaf ? "float bl=uSpring*step(.7,fract(vR*5.3))*smoothstep(.42,.78,vn(vTreeUv*5.+vR*40.))*smoothstep(.25,.7,vShade); col=mix(col,mix(vec3(.86,.82,.72),vec3(.84,.66,.68),step(.5,fract(vR*17.)))*(.45+.5*vShade)*(.75+.45*tc.g),bl*.5);" : ""} }
      col=mix(col,vec3(.84,.88,.93),uSnow*smoothstep(.15,.85,vUp.y+.25*(tc.g-.5))*(vK<.5?0.:${leaf ? "0." : ".85"})); diffuseColor.rgb*=col;`);
  };
  const m = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.95 }); m.onBeforeCompile = sh => hook(sh, false); m.customProgramCacheKey = () => "tree" + kind;
  // (both faces of a leaf card lit as one: the crown's round, not its cards)
  m.onBeforeCompile = sh => { hook(sh, false); sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;"); };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map: tex, alphaTest: 0.4 }); d.onBeforeCompile = sh => hook(sh, false) || (sh.fragmentShader = sh.fragmentShader); d.customProgramCacheKey = () => "treed" + kind;
  d.onBeforeCompile = sh => { hook(sh, true); sh.fragmentShader = sh.fragmentShader.replace("#include <map_pars_fragment>", "").replace("uniform sampler2D map;", "uniform sampler2D map;"); };
  return [m, d];
}

// about how tall a building stands, for aiming at it and seeing past it
// the washes a street of late stucco fronts comes in when nobody has chosen a paint: five in eleven keep the plain stuff
const DOGS = [0x5f4630, 0x25211e, 0xb9a988, 0x7d5c3c, 0xe8e2d4].map(c => new THREE.Color(c));
// the colours a builder of each period would reach for when nobody has chosen any: [walls, roof, woodwork]; 0 is "as built"
const NATURAL = {
  1: [[0, 0, 0xe2dccb, 0xd9c9a3, 0xcdb48a, 0xd6bfae, 0xc4c7bd, 0xdccfb8], [0, 0, 0x8a7a55, 0xa79462, 0x8a8163, 0x857a58, 0xb29c66], [0, 0, 0x2a221c, 0x5e4a36, 0x77746c, 0x6e2620, 0x3b2a1e]],
  2: [[0, 0, 0xe6e0d0, 0xd2b98c, 0xc99a4b, 0xc08a78, 0xb9c0b0, 0xd8d0c0, 0xcdbf9f], [0, 0, 0xa5502f, 0x7c3a2a, 0x8f4a30, 0x6d4436, 0x5d4534, 0x9a5a3c], [0, 0, 0x231d19, 0x6e2620, 0x2c4634, 0x77746c, 0x3b2a1e, 0x27384f]],
  3: [[0, 0, 0x9a4e36, 0x7d3f30, 0xa65d3e, 0x86503c, 0x6f3a30, 0xa3704a, 0x8f5a48], [0, 0x7c3a2a, 0xa5502f, 0x3f4349, 0x54352c, 0x6a4a3a, 0x8a4630], [0, 0x2c4634, 0x27384f, 0x6e2620, 0x231d19, 0xd9cfb4, 0x4b3626]],
  4: [[0xe3ddcd, 0xd9c79c, 0xcfa58f, 0xa9b393, 0xb9c0c2, 0xd3bb82, 0xe8d9b5, 0xc9b7a5, 0xd6cfc0, 0xc3ccb4, 0], [0, 0x4a525b, 0x59616a, 0x6b4a3c, 0x3c4046, 0x7a4a38], [0, 0x2c4634, 0x27384f, 0x231d19, 0x5a2a22, 0x4b3626]],
  5: [[0, 0x8f5440, 0x7a4636, 0x9c6a4a, 0xb89a62, 0xa78c5c, 0x6b3d34, 0x93513f, 0x84604a], [0, 0x4d545c, 0x3f454c, 0x5a4640, 0x6a4a3c], [0, 0x2c4634, 0x27384f, 0x5a2a22, 0x231d19, 0xd9cfb4, 0x3a3f2c]],
  6: [[0, 0x74412f, 0x6a3a2c, 0x83503a, 0x5f3a30, 0x8c7a56, 0x7a4a38], [0, 0x4d545c, 0x3f454c, 0x565a5f], [0, 0x231d19, 0x3a2f28]],
  7: [[0, 0x9a7a52, 0xb08f63, 0x8c6f4c, 0xb59a72, 0xc2a67c, 0xd2c3a2, 0xa88560], [0, 0x8a774c, 0x77704f, 0x9a8a58, 0x857c5a], [0, 0x5e4a36, 0x77746c, 0x3b2a1e]],
};
const styleOf = (name, o) => name.startsWith("P|") ? (o.sheets ? 0 : +name.split("|")[2] || 0) : name.startsWith("farm_") ? (name.startsWith("farm_3") ? 3 : 1) : name === "school_0" || name === "press_0" ? 2 : name === "school_1" || name === "press_1" ? 5 : 0;
const natural = (name, o, k) => { const st = styleOf(name, o), P = NATURAL[st]; if (!P || !o || o.i === undefined) return 0; if (name.startsWith("P|") && name.split("|")[3].length > 1) { const nm = name.split("|"); if (+nm[5] >= 2 || !["england", "france", "austria"].includes(nm[3].replace(/^s/, ""))) return 0; } if (!k && name.startsWith("P|") && (st === 1 && name.endsWith("|4") || st === 2 && name.endsWith("|3"))) return 0; const L = P[k]; return L[Math.floor(hash(o.i * 3 + k, o.j * 5 + k * 7, 41 + k * 13) * L.length) % L.length]; };
const roofOf = o => o.kind === "wall" ? 5.6 : o.kind === "farm" ? 9 : o.kind === "church" ? 15 : tallOf(o) + 2.5;      // (with the roof on)
// a point of a farm laid out on the grid, turned with the farm when it stands square to a slanting street
const spin = (o, x, z) => { if (!o.skew) return [x, z]; const cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, c = Math.cos(o.skew), s = Math.sin(o.skew), u = x - cx, v = z - cz; return [cx + u * c + v * s, cz - u * s + v * c]; };
const turnOf = o => o.rot * Math.PI / 2 + (o.skew || 0);      // which way a building is turned, on the grid or square to a slanting street
const tallOf = o => o.kind === "lot" ? 0.4 : o.plan ? o.plan.f.length * storey(o.kind) + 2.5 : o.kind === "house" ? ([0, 5, 9, 12, 13, 14][o.look?.front || o.level || 1] || 12) * (1 + (o.ext || 0) * 0.14) : ({ farm: 1.5, well: 3, garden: 1, woodcutter: 4, quay: 4, workshop: 6, market: 10, church: 13, station: 13, gasworks: 8, powerhouse: 14, cathedral: 26, louvre: 15, versailles: 12, estate: 11, arch: 15, crystal: 15, opera: 20, liberty: 30, customs: 15, college: 13, clothhall: 14, arsenal: 11 })[o.kind] ?? 11;
const D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], WORKS = { farm: 1, woodcutter: 1, workshop: 1, brickworks: 1, mill: 1, gasworks: 1, powerhouse: 1, factory: 1 };
export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; { const mt = bakeMatter(r); U.tCol.value = mt.col; U.tLie.value = mt.lie; } r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xb9c4c9, 300, 1300);
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 3000);
    this.view = { x: 0, z: -20, yaw: 0.5, dist: 130, pitch: 0.72 }; this.want = { ...this.view };
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(3072, 3072); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.35; this.sun.shadow.radius = 2.2; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd0e2, 0x6a5f45, 1); this.scene.add(this.hemi);
    this.mat = townMaterial(); this.mat.shadowSide = THREE.DoubleSide; this.inst = new Map(); this.grow = new Map(); this.visSnow = 0; this.clock = 0.25; this.drop = 0.2;
    this.tint = new THREE.Color(); this.post = new Look(r); this.resize();
  }
  // 0 plain, 1 good, 2 best
  // when the drawing can't keep up the picture is drawn a little smaller and stretched, and let back up when there is time to spare
  pacing(real) { if (!real || real > 0.4 || document.hidden) { this.pcT = this.pcN = 0; return; } this.pcT = (this.pcT || 0) + real; this.pcN = (this.pcN || 0) + 1; if (this.pcT < 1.5) return; const fps = this.pcN / this.pcT, d0 = this.dyn ?? 1; this.pcT = this.pcN = 0; this.pcAge = (this.pcAge || 0) + 1.5; let d = d0;
    if (fps < 30) { if (this.pcUp && this.pcAge < 12) this.dynTop = Math.max(0.86, d0 - 0.05); d = Math.max(0.86, d0 - 0.05); this.pcCalm = 0; this.pcUp = false; }      // (never far: a soft picture is worse than a slow one)
    else if (fps > 57 && d0 < (this.dynTop ?? 1) && (this.pcCalm = (this.pcCalm || 0) + 1) >= 4) { d = Math.min(this.dynTop ?? 1, d0 + 0.06); this.pcCalm = 0; this.pcUp = true; this.pcAge = 0; }
    if (d !== d0) { this.dyn = d; this.quality(this.q); } }
  quality(q) { this.q = q; const r = this.r; r.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 1.75][q]) * (this.dyn ?? 1)); const n = [1024, 2048, 4096][q], sh = this.sun.shadow; if (sh.mapSize.x !== n) { sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null; } this.post.plain = q === 0; this.resize(); }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.post.size(w, h); this.cam.clearViewOffset(); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  async load() {
    const tl = new THREE.TextureLoader(), tex = async (f, srgb = true) => { const t = await tl.loadAsync("art/tex/" + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const [meadow, floor, dirt, cobbles, leaf, needle] = await Promise.all([tex("meadow.jpg"), tex("forestfloor.jpg"), tex("dirt.jpg"), tex("cobbles.jpg"), tex("leaf.png"), tex("needle.png")]);
    this.T = { meadow, floor, dirt, cobbles, leaf, needle };
    this.sky(); this.smokeInit(); this.lampsInit();
  }
  sky() {
    const g = new THREE.SphereGeometry(1800, 24, 16); this.skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunD: { value: new V3() }, glow: { value: new THREE.Color() }, night: U.uNight, duskD: { value: new V3(1, 0, 0) }, duskK: { value: 0 }, duskS: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: "varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d; uniform vec3 top,low,sunD,glow,duskD; uniform float night,duskK,duskS; ${NOISE} void main(){ vec3 n=normalize(d); float h=max(n.y,0.); vec3 c=mix(low,top,pow(h,.5)); float s=max(dot(n,normalize(vec3(sunD.x,sunD.y*mix(1.,.3,duskS),sunD.z))),0.); // sunset and sunrise: fire along the horizon under the sun, rose above it, violet higher, and a pink belt on the far side
      float az=dot(normalize(n.xz+vec2(1e-4)),normalize(duskD.xz))*.5+.5, band=pow(az,2.5); vec3 fire=mix(vec3(.95,.2,.03),vec3(.95,.45,.12),smoothstep(0.,.1,n.y));
      vec3 gl=mix(fire,vec3(.78,.24,.34),smoothstep(.05,.24,n.y)); gl=mix(gl,vec3(.2,.14,.4),smoothstep(.2,.55,n.y)); float ex=.8/(1.+night*1.3); gl*=ex;
      c=mix(c,vec3(.1,.13,.3)*ex,duskK*.55*smoothstep(.15,.8,n.y)); c=mix(c,gl,duskK*(1.-smoothstep(0.,.62,n.y))*(.3+.7*band)); c=mix(c,vec3(.8,.5,.6)*ex,duskK*.4*pow(1.-az,3.)*smoothstep(.02,.1,n.y)*(1.-smoothstep(.1,.3,n.y)));
      c+=vec3(1.,.4,.08)*ex*duskS*(pow(s,4.)*.22+pow(s,40.)*.5+pow(s,600.)*1.5+smoothstep(.9994,.9997,s)*6.);
      c+=glow*(pow(s,8.)*.35+pow(s,900.)*4.);
      vec2 q=n.xz/(n.y+.18); float cl=smoothstep(.48-.1*duskK,.78-.08*duskK,fb(q*1.6)); vec3 lit=mix(vec3(1.,.42,.1),vec3(.95,.36,.42),smoothstep(.08,.5,n.y))*(.3+.9*band)*ex, cd=mix(vec3(.12,.09,.2)*ex,lit,clamp(band*band*1.2+(1.-cl)*.5-.15,0.,1.));
      c=mix(c,mix(mix(low,vec3(1.),.35)*(1.-night*.8),cd,min(1.,duskK*1.4)),cl*(.6+.35*duskK)*smoothstep(0.,.2,n.y));
      float an=atan(n.x,n.z), sf=fb(vec2(an*2.2,n.y*15.+3.)), ci=smoothstep(.46,.7,sf)*smoothstep(.015,.07,n.y)*(1.-smoothstep(.3,.52,n.y)), rim=smoothstep(.46,.56,sf)*(1.-smoothstep(.56,.72,sf));
      c=mix(c,mix(vec3(.13,.08,.2)*ex,vec3(1.,.38,.1)*ex*1.5,clamp(band*band*(.35+rim*1.1),0.,1.)),ci*min(1.,duskK*1.5)*.9); float st=step(.9975,h21(floor(n.xy*260.)+floor(n.z*260.))); c+=st*night*(1.-cl)*.7; gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    m.fragmentShader = m.fragmentShader.replace("gl_FragColor=vec4(c,1.); #include", "gl_FragColor=vec4(c,1.);\n#include");
    this.dome = new THREE.Mesh(g, m); this.dome.renderOrder = -1; this.scene.add(this.dome);
    // what windows and water mirror: a plain overcast sky, dimmed at night
    const es = new THREE.Scene(), em = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 d; void main(){float h=normalize(d).y; gl_FragColor=vec4(h>0.?mix(vec3(.75,.8,.85),vec3(.28,.42,.62),pow(h,.6)):vec3(.2,.19,.15),1.);}" })); es.add(em);
    this.scene.environment = new THREE.PMREMGenerator(this.r).fromScene(es).texture;
  }

  setSim(sim) {
    this.sim = sim; this.land = sim.land;
    for (const k of ["ground", "water", "rail", "treeG"]) if (this[k]) { this.scene.remove(this[k]);
      if (k === "ground" || k === "water") { this[k].geometry.dispose(); this[k].material.dispose(); }        // (each town makes its own; the textures they sample are shared and kept)
      else if (k === "rail") { if (this.train) { this[k].remove(this.train); this.train = null; } this[k].traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); }      // (the train's shapes are shared: taken off first)
      else this[k].traverse?.(o => o.isInstancedMesh && o.dispose());
      this[k] = null; }
    if (this.mask) { this.mask.dispose(); this.mask = null; }
    // nothing of the last town carries over: its company, its fires, the carts' ways through its streets, the men of its last fight
    this.coy = null; this.under?.clear(); this.floodKey = this.chalkKey = null; this.fires = []; this.boom = null; this.flameKey = null; this.trafKey = null; this.traf = null; this.fleeKey = null; this.fleePaths = null; this.frontKey = null; this.fsKey = null; this.wallKey = null; this.wallPosts = null; this.fieldKey = null; this.fieldAt = null; this.raidAt = null;
    if (this.boomL) { this.boomL.intensity = 0; this.fireM.visible = this.sparkM.visible = this.bits.visible = false; }
    if (this.battle) { const B = this.battle; B.clear(); B.guns.count = B.blades.count = B.pole.count = B.blood.count = 0; B.flag.visible = false; }
    this.boats?.by.clear(); this.grow.clear(); this.felling = []; this.buildGround(); this.buildTrees(); this.folk = null; this.refresh(true);
    sim.dirty = false; this.fresh = true;
  }
  buildGround() {
    const L = this.land, R = 1250, pts = [], step = 2 * TILE / 2;      // fine over the town, coarser as it runs out to the hills
    let x = 0, s = 3; const half = [0]; while (x < R) { if (x > HALF + 40) s = Math.min(60, s * 1.16); x += s; half.push(x); }
    const ax = [...half.slice(1).reverse().map(v => -v), ...half], n = ax.length, P = new Float32Array(n * n * 3), I = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; P[k] = ax[i]; P[k + 1] = L.height(ax[i], ax[j]); P[k + 2] = ax[j]; }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    this.M = 16; const w = N * this.M; this.maskD = new Uint8Array(w * w * 4); this.mask = new THREE.DataTexture(this.maskD, w, w); this.maskSrc = null; this.mask.magFilter = this.mask.minFilter = THREE.LinearFilter; U.uMask.value = this.mask; this.paveD = new Uint8Array(N * N * 4); this.paveT = new THREE.DataTexture(this.paveD, N, N); this.paveT.magFilter = this.paveT.minFilter = THREE.LinearFilter; this.paveT.needsUpdate = true; U.uPave.value = this.paveT;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.97 }), T = this.T;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { tMeadow: { value: T.meadow }, tFloor: { value: T.floor }, tDirt: { value: T.dirt }, tCob: { value: T.cobbles } });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vNw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=position; vNw=normal;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vW,vNw; vec3 gLit=vec3(0.); uniform float uFlame,uArc; uniform sampler2D tMeadow,tFloor,tDirt,tCob,uMask,uPave; uniform highp sampler2DArray tCol; uniform float uWet; uniform float uSpring,uSnow,uAutumn,uCrop,uSetts,uGrid,uNight,uTime; uniform vec4 uCursor,uReach;` + NOISE + `
        vec3 twice(sampler2D t,vec2 p,float s){ return mix(texture2D(t,p*s,1.2).rgb,texture2D(t,p.yx*s*.61+.3,1.6).rgb,.5); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p=vW.xz; float H=${HALF.toFixed(1)}; vec2 mu=(p+H)/(2.*H); float big=fb(p*.018), mid=fb(p*.11), wob=(fb(p*.55)-.5);
        float pav=smoothstep(.42,.58,texture2D(uPave,mu).r+wob*.12), setts=uSetts*pav; vec4 mk=vec4(0.); if(mu.x>0.&&mu.x<1.&&mu.y>0.&&mu.y<1.) mk=texture2D(uMask,mu+wob*.0022*(1.-setts*.88));
        vec3 g=twice(tMeadow,p,.11); float lum=dot(g,vec3(.3,.6,.1)); g=mix(vec3(.17,.175,.1),g,.62); lum=dot(g,vec3(.3,.6,.1)); g=mix(vec3(lum),g,.45)*mix(vec3(1.02,1.04,.55),vec3(.86,1.12,.46),uSpring*.7); float dry=smoothstep(.46,.72,big)*(1.-uSpring*.6), clo=smoothstep(.5,.3,fb(p*.045+40.)); g=mix(g,vec3(lum)*vec3(1.42,1.2,.66),dry*.55); g=mix(g,g*vec3(.72,.86,.74),clo*.6); g*=.78+.42*mid; g=mix(g,vec3(lum)*vec3(1.3,1.02,.55),uAutumn*.6); { vec3 sw=texture(tCol,vec3(p*.41,6.)).rgb*2., sw2=texture(tCol,vec3(p.yx*.093+.3,6.)).rgb*2.; g*=mix(vec3(1.),sw,.75)*mix(vec3(1.),sw2,.5); }
        vec3 fl=twice(tFloor,p,.13)*vec3(.55,.55,.42); float wd=smoothstep(.25,.75,mk.a+wob*.5); vec3 c=mix(g,mix(g*.6,fl,.55),wd);
        vec3 dr=twice(tDirt,p,.16); vec3 mud=mix(dr,vec3(dot(dr,vec3(.33))),.7)*vec3(4.5,3.95,3.05)*(.75+.4*mid);
        float slope=1.-normalize(vNw).y; c=mix(c,mud*.8,smoothstep(.1,.28,slope+wob*.08)*.7); float sh=smoothstep(.75,-.4,vW.y+wob*.9); c=mix(c,mud*vec3(1.05,1.,.9),sh);
        // ploughland: furrows, green corn, gold corn, stubble
        float fd=smoothstep(.45,.6,mk.g); if(fd>0.){ float row=.5+.5*sin(p.x*5.2+wob*2.); vec3 so=dr*vec3(2.1,1.8,1.5)*(.7+.45*row); vec3 gn=vec3(.17,.26,.07)*(.7+.6*row)*(.8+.4*mid), go=vec3(.62,.46,.17)*(.8+.3*row)*(.85+.3*mid), st=vec3(.5,.4,.22)*(.6+.5*row);
          vec3 f=uCrop<1.?mix(so,gn,uCrop):uCrop<2.?mix(gn,go,uCrop-1.):mix(go,mix(st,so,smoothstep(2.6,3.,uCrop)),smoothstep(2.,2.2,uCrop)); c=mix(c,f,fd*.95); }
        float yd=smoothstep(.2,.8,mk.b+wob*.6); vec3 cb=texture2D(tCob,p*.28).rgb*vec3(.82,.78,.7)*(.72+.4*mid); c=mix(c,mix(mud*.95,cb,pav*.8),yd*.8);
        float rd=smoothstep(.3,.62,mk.r+wob*.34); float rut=.86+.2*vn(p*vec2(1.4,1.4)); float trod=smoothstep(.02,.3,mk.r+wob*.2)*(1.-rd); c=mix(c,mix(c*.8,mud*.9,.45),trod*.55); c=mix(c,mix(mud*1.12*rut,cb*1.05,pav),rd); float kerb=smoothstep(.3,.47,mk.r+wob*.12)*smoothstep(.66,.5,mk.r+wob*.12); c=mix(c,c*.62,kerb*pav*.7*(1.-setts));
        if(setts>0.){ float pr=smoothstep(.36,.4,mk.r); vec2 sb=p*vec2(2.1,3.6); sb.x+=.5*mod(floor(sb.y),2.); vec2 sf=fract(sb); float sp=fwidth(sb.x)+fwidth(sb.y), sj=smoothstep(.1+sp,0.,min(min(sf.x,1.-sf.x),min(sf.y,1.-sf.y)))*clamp(1.-sp*.9,0.,1.); vec3 gr=mix(vec3(.3,.295,.285),vec3(.37,.355,.33),mid)*(.82+.34*h21(floor(sb))*clamp(1.-sp*.5,0.,1.))*(1.-.5*sj);
          float gut=smoothstep(.40,.44,mk.r)*smoothstep(.56,.5,mk.r), kb=smoothstep(.31,.34,mk.r)*smoothstep(.43,.4,mk.r); gr*=1.-.42*gut; c=mix(c,gr,pr*setts); c=mix(c,vec3(.47,.45,.41)*(.85+.3*mid),kb*setts); } c*=1.-.1*smoothstep(.62,1.,mk.r)*vn(p*vec2(.5,2.2)+7.)*(1.-pav);
        c*=1.-uWet*(.16+.2*rd); float pud=smoothstep(.63,.7,vn(p*1.25+3.)+.12*vn(p*5.))*rd*uWet; c=mix(c,mix(c*.55,vec3(.24,.27,.29),.3+.15*vn(p*9.+uTime*2.)),pud*.75);      // wet earth darkens, and the ruts hold water
        float sn=uSnow*smoothstep(.5,.85,normalize(vNw).y)*(1.-sh*.8); sn*=1.-rd*.62-.12*mid; sn*=1.-fd*.35*(.5+.5*sin(p.x*5.2)); c=mix(c,vec3(.83,.87,.93)*(.93+.1*mid),sn);
        if(uGrid>0.){ vec2 gl=abs(fract(p/8.)-.5); float ln=smoothstep(.47,.495,max(gl.x,gl.y)); float near=1.-smoothstep(14.,70.,distance(p,uCursor.xy)); if(abs(p.x)<H&&abs(p.y)<H) c=mix(c,vec3(.95,.9,.75),ln*near*.42*uGrid); }
        if(uReach.z>0.){ float d=distance(p,uReach.xy); c=mix(c,vec3(.95,.82,.5),(smoothstep(.9,.0,abs(d-uReach.z))*.75+step(d,uReach.z)*.1)*uGrid); }
        gLit=mix(c,vec3(dot(c,vec3(.34,.5,.16))),.6)*smoothstep(.04,.62,texture2D(uPave,mu).g)*(.86+.14*mid); diffuseColor.rgb=c;`)
        .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance+=gLit*mix(mix(vec3(1.,.6,.25),vec3(1.,.72,.4),uFlame),vec3(.4,.44,.5),uArc)*uNight*(.16+.85*uFlame+.12*uArc);`)
    };
    this.ground = new THREE.Mesh(g, m); this.ground.receiveShadow = true; this.scene.add(this.ground);
    const wm = new THREE.MeshStandardMaterial({ color: 0x2c4440, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.9, envMapIntensity: 1 });
    wm.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform float uTime,uSnow,uPh; uniform vec4 uRivA,uRivB; uniform vec3 uLakes[2];" + NOISE + "float wv(vec2 p){ return vn(p*.55+vec2(uTime*.5,uTime*.06))*.6+vn(p*1.5+vec2(uTime*.75,-uTime*.2))*.3+vn(p*3.7-vec2(uTime*.4,uTime*.3))*.12; }")
        .replace("#include <normal_fragment_maps>", "float e=.25, k=.5*exp(-length(vViewPosition)*.004); float w0=wv(vW.xz); vec3 nw=normalize(vec3((w0-wv(vW.xz+vec2(e,0.)))/e*k,1.,(w0-wv(vW.xz+vec2(0.,e)))/e*k)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz);")
        .replace("#include <color_fragment>", `#include <color_fragment>
          diffuseColor.rgb*=.8+.4*vn(vW.xz*.05);
          float rc=uRivA.x+uRivA.y*sin(vW.x*uRivA.z+uPh)+uRivB.x*sin(vW.x*uRivB.y+uPh*2.), dd=abs(vW.z-rc)/uRivA.w; for(int li=0;li<2;li++) if(uLakes[li].z>0.) dd=min(dd,max(0.,distance(vW.xz,uLakes[li].xy)-uLakes[li].z+22.)); float edge=smoothstep(14.,23.,dd+(vn(vW.xz*.4+uTime*.3)-.5)*3.), open=1.-uSnow*.85;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.42,.36),edge*.5);                                                                      // the shallows
          float lap=smoothstep(.5,.8,vn(vec2(vW.x*.8-uTime*1.5,vW.z*2.)+sin(uTime*.8+vW.x*.2)))*smoothstep(14.5,17.5,dd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.9,.87),lap*.55*open);   // water lapping the bank
          float run=smoothstep(.62,.95,vn(vec2(vW.x*.1-uTime*.4,vW.z*1.2))*(.7+.6*vn(vW.xz*.9+uTime*.2)))*(1.-edge); diffuseColor.rgb+=run*.06*open;                           // the current's long streaks
          vec2 cl=floor(vW.xz/24.); float fp=fract((uTime+h21(cl)*40.)/11.); vec2 fo=(cl+.3+.4*vec2(h21(cl+3.),h21(cl+7.)))*24.; float fr=length(vW.xz-fo);
          diffuseColor.rgb+=(smoothstep(.14,0.,abs(fr-fp*6.))+.6*smoothstep(.11,0.,abs(fr-fp*6.+.6)))*(1.-fp*2.2>0.?1.-fp*2.2:0.)*step(dd,17.)*step(.55,h21(cl+11.))*.2*open;   // a fish rises`);
    };
    const wg = new THREE.PlaneGeometry(2500, 1100).rotateX(-Math.PI / 2); this.water = new THREE.Mesh(wg, wm); this.water.position.set(0, WATER_Y, 0); this.water.receiveShadow = true; this.scene.add(this.water);
  }
  buildTrees() {
    const L = this.land, grp = this.treeG = new THREE.Group(); this.scene.add(grp);
    if (!this.treeGeo) { this.treeGeo = { spruce: [treeGeo("spruce"), treeGeo("spruce", 0.36)], oak: [treeGeo("oak"), treeGeo("oak", 0.26)] }; this.treeMat = { spruce: treeMaterial(this.T.needle, "spruce"), oak: treeMaterial(this.T.leaf, "oak") }; }
    const kindAt = (x, z) => hash(Math.floor(x / 60), Math.floor(z / 60), 4) * 0.6 + hash(Math.round(x * 3), Math.round(z * 3), 8) * 0.4 < 0.5 ? "spruce" : "oak";
    const M = (x, z, h) => { const s = 0.75 + h * 0.6, y = L.height(x, z); return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), h * 40), new V3(s, s * (0.9 + (h * 7 % 1) * 0.25), s)); };
    // the town's own woods: every tree that could stand, worked out once, drawn as they come and go
    this.slots = { spruce: [], oak: [] };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let q = 0; q < Math.max(3, L.wood[idx(i, j)]); q++) {      // (three places on every plot, wooded or not: trees can be planted anywhere)
      const x = tx(i) + ((q % 2) - 0.5) * 4 + (hash(i, j, q * 3 + 1) - 0.5) * 3.4, z = tz(j) + ((q >> 1) - 0.5) * 4 + (hash(i, j, q * 3 + 2) - 0.5) * 3.4, k = kindAt(x, z); this.slots[k].push({ c: Math.floor(i / CHUNK) + Math.floor(j / CHUNK) * Math.ceil(N / CHUNK), t: idx(i, j), q, m: M(x, z, hash(i, j, q + 50)), i, j, ox: x - tx(i), oz: z - tz(j) });
    }
    { const NCq = Math.ceil(N / CHUNK); this.slotBy = {}; for (const k of ["spruce", "oak"]) { const by = this.slotBy[k] = Array.from({ length: NCq * NCq }, () => []); for (const sl of this.slots[k]) by[sl.c].push(sl); } }
    // the woods in squares of sixteen plots: a square out of sight is not drawn at all, and one a long way off is drawn in few strokes and casts no shadow
    const NC = Math.ceil(N / CHUNK), ball = c => new THREE.Sphere(new V3((c % NC + 0.5) * CHUNK * TILE - HALF, 8, (Math.floor(c / NC) + 0.5) * CHUNK * TILE - HALF), CHUNK * TILE * 0.72 + 26);
    this.plTrees = this.plRoad = this.turfOcc = null; this.near = {}; this.chunks = []; for (const k of ["spruce", "oak"]) { const cnt = new Int32Array(NC * NC); for (const sl of this.slots[k]) cnt[sl.c]++; this.near[k] = [];
      for (let c = 0; c < NC * NC; c++) { if (!cnt[c]) { this.near[k].push(null); continue; } const im = new THREE.InstancedMesh(this.treeGeo[k][0], this.treeMat[k][0], cnt[c]); im.customDepthMaterial = this.treeMat[k][1]; im.castShadow = true; im.receiveShadow = true; im.boundingSphere = ball(c); im.userData = { k, tree: 1 }; this.near[k].push(im); this.chunks.push(im); grp.add(im); } }
    // and the country beyond, which nobody fells
    const far = { spruce: [], oak: [] };
    for (let z = -620; z < 560; z += 7.5) for (let x = -640; x < 640; x += 7.5) {
      if (Math.abs(x) < HALF + 2 && Math.abs(z) < HALF + 2) continue; const h = hash(x * 2, z * 2, 77), X = x + (h - 0.5) * 8, Z = z + (hash(x * 2, z * 2, 78) - 0.5) * 8;
      if (Math.abs(X) < HALF + 3 && Math.abs(Z) < HALF + 3 || L.wet(X, Z) < 34 || Math.abs(Z - RAIL_Z) < 14 || L.forest(X, Z) < 1 + h * 2.4) continue; far[kindAt(X, Z)].push(M(X, Z, h));
    }
    for (const k of ["spruce", "oak"]) { const im = new THREE.InstancedMesh(this.treeGeo[k][1], this.treeMat[k][0], Math.max(1, far[k].length)); far[k].forEach((m, i) => im.setMatrixAt(i, m)); im.count = far[k].length; im.frustumCulled = false; grp.add(im); }
    const R = rng(3), P = [], C = [], Nn = []; for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * 0.5, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, h = 0.4 + R() * 0.5, w = 0.07, lx = Math.cos(a) * 0.28, lz = Math.sin(a) * 0.28; P.push(x - Math.sin(a) * w, -0.05, z + Math.cos(a) * w, x + Math.sin(a) * w, -0.05, z - Math.cos(a) * w, x + lx, h, z + lz); for (const t of [0, 0, 1]) { C.push(t); Nn.push(0, 1, 0); } }
    if (!this.turfG) {
      const g = this.turfG = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("aTip", new THREE.Float32BufferAttribute(C, 1));
      const m = this.turfM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aTip; varying float vT,vQ; uniform float uTime,uSnow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec3 ip=instanceMatrix[3].xyz; vT=aTip; vQ=fract(sin(dot(ip.xz,vec2(12.98,78.23)))*43758.5); transformed.x+=sin(uTime*1.7+ip.x*.2+ip.z*.13)*.09*aTip; transformed*=(1.-smoothstep(90.,190.,distance(ip,cameraPosition)))*(1.-uSnow);"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vT,vQ; uniform float uAutumn,uSpring,uBare;").replace("#include <color_fragment>", "vec3 gc=mix(vec3(.085,.12,.03),mix(vec3(.21,.25,.07),vec3(.31,.29,.11),vQ),vT); gc=mix(gc,vec3(.33,.26,.1)*(.5+vT*.6),uAutumn*.7); float fl=step(.9,vQ)*step(.5,vT)*(1.-uAutumn)*(1.-uBare); gc=mix(gc,vQ>.965?vec3(.8,.78,.7):vQ>.93?vec3(.75,.55,.08):vec3(.55,.12,.07),fl*smoothstep(.7,1.,vT)); diffuseColor.rgb=gc;").replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal)*(gl_FrontFacing?1.:1.); vec3 nonPerturbedNormal=normal;"); };
    }
    this.turf = []; this.bush = []; for (let c = 0; c < NC * NC; c++) { const t = new THREE.InstancedMesh(this.turfG, this.turfM, CHUNK * CHUNK * 4); t.receiveShadow = true; t.boundingSphere = ball(c); t.userData = { grass: 1 }; const b = new THREE.InstancedMesh(this.treeGeo.oak[1], this.treeMat.oak[0], CHUNK * CHUNK); b.customDepthMaterial = this.treeMat.oak[1]; b.castShadow = b.receiveShadow = true; b.boundingSphere = ball(c); b.userData = { bush: 1 }; this.turf.push(t); this.bush.push(b); this.chunks.push(t, b); grp.add(t, b); }
    this.placeTrees();
  }
  // long grass, wild flowers and scrub, wherever nothing has been built
  placeTurf() {       // (only the squares where a plot has been taken or given back since they were last set out)
    const s = this.sim, L = this.land, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), p = new V3(), k = new V3(), NC = Math.ceil(N / CHUNK);
    const occ = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) occ[idx(i, j)] = s.grid[idx(i, j)] || s.isWater(i, j) ? 1 : 0;
    const was = this.turfOcc; this.turfOcc = occ;
    for (let c = 0; c < NC * NC; c++) { const ci = c % NC, cj = (c - ci) / NC, i1 = Math.min(N, (ci + 1) * CHUNK), j1 = Math.min(N, (cj + 1) * CHUNK);
      if (was) { let same = true; for (let j = cj * CHUNK; j < j1 && same; j++) for (let i = ci * CHUNK; i < i1; i++) if (occ[idx(i, j)] !== was[idx(i, j)]) { same = false; break; } if (same) continue; }
      let nT = 0, nB = 0; const T = this.turf[c], B = this.bush[c];
      for (let j = cj * CHUNK; j < j1; j++) for (let i = ci * CHUNK; i < i1; i++) {
        if (occ[idx(i, j)]) continue; const thick = fbmish(i, j);
        for (let e = 0; e < 4; e++) { const h = hash(i, j, 90 + e); if (h > 0.25 + thick * 0.75) continue; p.set(tx(i) + (hash(i, j, 94 + e) - 0.5) * 7.6, 0, tz(j) + (hash(i, j, 98 + e) - 0.5) * 7.6); p.y = L.height(p.x, p.z); if (p.y < 0.5) continue; k.setScalar(0.7 + h * 1.3); T.setMatrixAt(nT++, m.compose(p, q.setFromAxisAngle(up, h * 60), k)); }
        const h = hash(i, j, 71); if (thick > 0.62 && h < (thick - 0.6) * 0.8) { p.set(tx(i) + (hash(i, j, 72) - 0.5) * 5, 0, tz(j) + (hash(i, j, 73) - 0.5) * 5); const z = 0.24 + hash(i, j, 74) * 0.24; p.y = L.height(p.x, p.z) - 3.5 * z; if (p.y + 3.5 * z < 0.6) continue; k.set(z * 1.15, z, z * 1.15); B.setMatrixAt(nB++, m.compose(p, q.setFromAxisAngle(up, h * 99), k)); }
      }
      T.count = nT; B.count = nB; T.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; }
  }
  // each square of the woods drawn as its distance deserves
  treeLod() { const cam = this.cam.position; for (const im of this.chunks || []) { const b = im.boundingSphere, d = Math.hypot(b.center.x - cam.x, b.center.z - cam.z, cam.y * 0.5) - b.radius * 0.6, u = im.userData; if (u.tree) { const far = d > 240; im.geometry = this.treeGeo[u.k][far ? 1 : 0]; im.castShadow = d < 420; } else if (u.grass) im.visible = d < 300; else { im.visible = d < 520; im.castShadow = d < 260; } } }
  placeTrees() {       // (only the squares of woods where a tree or a street beside one has changed since they were last set out)
    const S = this.sim, t = S.trees, NC = Math.ceil(N / CHUNK), n2 = N * N, rd = new Uint8Array(n2); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) rd[j * N + i] = S.isRoad(i, j) ? 1 : 0;
    const R = (i, j) => i >= 0 && j >= 0 && i < N && j < N && rd[j * N + i] === 1, wt = this.plTrees, wr = this.plRoad; let only = null; if (wt && wt.length === n2) { only = new Set(); const mark = (i, j) => { if (i >= 0 && j >= 0 && i < N && j < N) only.add(Math.floor(i / CHUNK) + Math.floor(j / CHUNK) * NC); }; for (let k = 0; k < n2; k++) { const i = k % N, j = (k - i) / N; if (t[k] !== wt[k]) mark(i, j); if (rd[k] !== wr[k]) { mark(i, j); mark(i - 1, j); mark(i + 1, j); mark(i, j - 1); mark(i, j + 1); } } }
    // nothing grows on the way to a door
    const lane = new Map(); for (const [o, L] of this.doorWays || []) if (o.kind !== "farm") for (let q = 1; q < L.length; q++) { const [ax, az] = L[q - 1], [bx, bz] = L[q], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2)); for (let h = 0; h <= n; h++) { const x = ax + (bx - ax) * h / n, z = az + (bz - az) * h / n; for (let j = Math.floor(z - 0.25); j <= Math.floor(z + 0.25); j++) for (let i = Math.floor(x - 0.25); i <= Math.floor(x + 0.25); i++) { if (!inside(i, j) || !t[j * N + i]) continue; const k = j * N + i; if (!lane.has(k)) lane.set(k, []); lane.get(k).push(x, z); } } }
    if (only) for (const k of new Set([...lane.keys(), ...(this.plLane?.keys() || [])])) if (String(lane.get(k)) !== String(this.plLane?.get(k))) only.add(Math.floor(k % N / CHUNK) + Math.floor(Math.floor(k / N) / CHUNK) * NC);
    this.plLane = lane; const onWay = s => { const l = lane.get(s.j * N + s.i); if (!l) return false; const x = s.i + 0.5 + s.ox / TILE, z = s.j + 0.5 + s.oz / TILE; for (let h = 0; h < l.length; h += 2) if (Math.hypot(l[h] - x, l[h + 1] - z) < 0.24) return true; return false; };
    this.plTrees = t.slice(); this.plRoad = rd; if (only && !only.size) return;
    for (const k of ["spruce", "oak"]) { const L = this.near[k], by = this.slotBy[k]; for (let c = 0; c < L.length; c++) { const im = L[c]; if (!im || only && !only.has(c)) continue; let n = 0; for (const s of by[c]) if (s.q < t[s.t] && !(Math.abs(s.ox) > 2.1 && R(s.i + Math.sign(s.ox), s.j)) && !(Math.abs(s.oz) > 2.1 && R(s.i, s.j + Math.sign(s.oz))) && !onWay(s)) im.setMatrixAt(n++, s.m); im.count = n; im.instanceMatrix.needsUpdate = true; } }
  }
  // the woods grew or were thinned and nothing else changed: both of these set out only what differs
  growTrees() { this.placeTrees(); this.paintMask(); }

  // redraw whatever the town's plan says; called when something is built, felled or pulled down
  refresh(all) {
    const s = this.sim, L = this.land, lists = new Map(), smoke = [], lamps = [], lit = this.litSq = []; this.sitesNew = new Map(); const wickets = this.wickets = [];
    const mills = this.mills = [];
    const add = (name, m, o) => { if (!lists.has(name)) lists.set(name, []); lists.get(name).push([m, o]); };
    this.baseY = this.baseY || new Map();
    for (const o of s.b) {
      const cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, a = o.kind === "wall" ? 0 : o.rot * Math.PI / 2 + (o.skew || 0); let y = -1e9;
      if (o.kind === "farm") y = L.height(cx - 5, cz - 7); else if (o.kind === "quay" || o.kind === "fishport") y = 0.35; else { for (const [u, v] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) y = Math.max(y, L.height(cx + u * o.w * 3, cz + v * o.d * 3)); y -= 0.12; if ((o.draft || o.plan)?.g) { for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) y = Math.max(y, L.height(cx + u * o.w * 1.95, cz + v * o.d * 1.95)); y += 0.03; } }
      o.y = y; o.cx = cx; o.cz = cz;
      o.top = null; o.pn = null; for (const [name, dx, dz, t] of shapesFor(o, hash)) { o.pn ||= name;
        if (name === "sails") { if (!o.rise) mills.push([cx, y, cz, a, o.id]); continue; }      // (no sails until the mill under them is built)
        const g = G[name]; if (!g) continue; const p = new V3(dx, 0, dz).applyAxisAngle(new V3(0, 1, 0), a), drawn = name.startsWith("P|"), sc = drawn ? 1 : (o.kind === "house" ? 0.95 + hash(o.i, o.j, 6) * 0.1 : 1) * (1 + (o.ext || 0) * 0.02), tall = drawn ? 1 : sc * (1 + Math.min(3, o.ext || 0) * 0.1);      // (extended: another half-storey each time)
        const m = new THREE.Matrix4().compose(new V3(cx + p.x, y, cz + p.z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a + t), new V3(sc, tall, sc)); add(name, m, o); if (!o.top) o.top = new V3(...apex(name)).applyMatrix4(m); if (o.rise) this.siteBox(o, g, m, cx, y, cz, a);
        if (!o.rise) for (const e of g.userData.smoke || []) { const q = new V3(e[0], e[1], e[2]).applyMatrix4(m); smoke.push([q.x, q.y, q.z, e[3], o.kind === "house" || o.kind === "farm" ? 0 : 1]); }
      }
      for (const [wi, wj] of o.wings || []) { const X = (wi + 0.5) * TILE - HALF, Z = (wj + 0.5) * TILE - HALF; add("wing_" + ((o.tier || 1) >= 3 ? 1 : 0), new THREE.Matrix4().compose(new V3(X, L.height(X, Z) - 0.1, Z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a), new V3(1, 1, 1)), o); }
      if (o.kind === "inn" && !o.pn?.startsWith("P|")) { const d = innSign(o), p = new V3(3.06, 0, 3.3).applyAxisAngle(new V3(0, 1, 0), a); add("d_" + d.n, new THREE.Matrix4().compose(new V3(cx + p.x, y + 3.44, cz + p.z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a - Math.PI / 2), new V3(1.3, 1.3, 1.3)), { id: o.id, tints: d.t }); }
      o.dw = o.props = null; { const dr = !o.draft && !o.sheets && o.kind !== "lot" && doorOf(o); if (dr) { const hg = new V3(-0.5, 0, 0.15).applyAxisAngle(new V3(0, 1, 0), dr[2] || 0), p = new V3(dr[0] + hg.x, 0, dr[1] + hg.z).applyAxisAngle(new V3(0, 1, 0), a), c = new V3(dr[0], 0, dr[1]).applyAxisAngle(new V3(0, 1, 0), a), big = o.kind === "factory" || o.kind === "brickworks"; o.dw = { x: cx + p.x, y: y + 0.35, z: cz + p.z, a: a + (dr[2] || 0), side: !!dr[2], sx: cx + c.x, sz: cz + c.z, w: big ? 1.3 : 1, h: big ? 2.7 : 1.72 }; } }
      if (o.pn?.startsWith("P|") && !o.sheets && !o.draft && o.kind !== "lot") for (const d of decorate(o, s, +o.pn.split("|")[2] || 0)) { const p = new V3(d.x, 0, d.z).applyAxisAngle(new V3(0, 1, 0), a); { const ch = CHORES[d.n]; if (ch && o.kind === "house") { const out = ch[0] === "Sit" ? 0.66 : 0.95, w = a + d.ry; (o.props ||= []).push([ch[0], cx + p.x + Math.sin(w) * out, cz + p.z + Math.cos(w) * out, ch[0] === "Sit" ? w : w + Math.PI, ch[1]]); } } add(d.n, new THREE.Matrix4().compose(new V3(cx + p.x, y + d.y, cz + p.z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a + d.ry), new V3(d.k, d.k, d.k)), { id: o.id, tints: d.t || [0, 0, 0] }); }
      const gp = o.draft || o.plan; if (gp?.g) { const [W, D] = dims(o.kind, gp), up = new V3(0, 1, 0);
        // garden gates: each leaf hung on its post, to swing when somebody comes up to it
        gp.g.forEach((t, i) => { if (t !== "g") return; const u = i % W, v = Math.floor(i / W), G = (x, z) => x < 0 || z < 0 || x >= W || z >= D ? "" : gp.g[z * W + x], along = G(u - 1, v) === "h" || G(u + 1, v) === "h" || !(G(u, v - 1) === "h" || G(u, v + 1) === "h"), e = CELL / 2 - 0.2, c = new V3((u + 0.5 - W / 2) * CELL, 0, (v + 0.5 - D / 2) * CELL), h = c.clone().add(new V3(along ? -e : 0, 0, along ? 0 : -e)); c.applyAxisAngle(up, a); h.applyAxisAngle(up, a); wickets.push({ x: cx + h.x, z: cz + h.z, y: y + 0.12, a: a + (along ? 0 : -Math.PI / 2), mx: cx + c.x, mz: cz + c.z, v: 0, sg: 1 }); }); gp.g.forEach((t, i) => { if (t !== "t") return; const u = i % W, v = Math.floor(i / W), h = hash(o.i * 31 + u, o.j * 31 + v, 12), p = new V3((u + 0.5 - W / 2) * CELL, 0, (v + 0.5 - D / 2) * CELL).applyAxisAngle(up, a), k = 0.4 + h * 0.16; add("limes", new THREE.Matrix4().compose(new V3(cx + p.x, y, cz + p.z), new THREE.Quaternion().setFromAxisAngle(up, h * 40), new V3(k, k * (0.9 + h * 0.2), k)), null); }); }
      const ex = o.sheets ? null : o.look?.extras; if (ex) {
        const odd = o.rot % 2, W = (odd ? o.d : o.w) * TILE / 2, D = (odd ? o.w : o.d) * TILE / 2, up = new V3(0, 1, 0), plan = o.draft || o.plan, gf = plan?.f[0].c, pw = gf && dims(o.kind, plan)[0], full = gf && gf.slice(-pw).some(Boolean), E = full ? 0.5 : 0;      // (a drawn building may come right up to the street: what stands before it stands clear of the wall)
        const at = (n, x, z, t = 0, k = 1, own = true) => { const p = new V3(x, 0, z).applyAxisAngle(up, a), X = cx + p.x, Z = cz + p.z; add(n, new THREE.Matrix4().compose(new V3(X, o.kind === "quay" || o.kind === "fishport" ? y : Math.max(y - 0.4, L.height(X, Z)), Z), new THREE.Quaternion().setFromAxisAngle(up, a + t), new V3(k, k, k)), own ? o : null); return [X, Z]; };
        if (ex.flowers) for (let x = -W + 1.1; x < W - 0.6; x += 1.95) if (Math.abs(x) > 0.9) at("x_flowers", x, D - 0.12 + E * 0.6);
        if (ex.fence) { for (let x = -W + 1; x < W; x += 2) { at("x_fence", x, -D + 0.1); if (Math.abs(x) > 1.6) at("x_fence", x, D + 0.2 + E); } for (let z = -D + 1; z < D; z += 2) for (const q of [-1, 1]) at("x_fence", q * (W - 0.08), z, Math.PI / 2); }
        if (ex.tree) { const q = gf ? gf.findIndex(v => !v) : -1; if (!gf) at("limes", -W + 0.7, -D + 0.7, 1, 0.42, false); else if (q >= 0) at("limes", (q % pw + 0.5) * CELL - W + 0.12, (Math.floor(q / pw) + 0.5) * CELL - D + 0.12, 1, 0.42, false); } if (ex.barrels) at("x_barrels", W - 1.3, D - 0.35 + E, 0.2); if (ex.sign) at("x_sign", -W + 0.45, D - 0.05 + E); if (ex.flag) at("x_flag", W - 0.35, D - 0.2 + E);
        if (ex.lantern) { const [X, Z] = at("lamp_1", W - 0.7, D - 0.4 + E); lamps.push([X, L.height(X, Z), Z, 0.6, 2.7]); } if (ex.vane && o.top) add("x_vane", new THREE.Matrix4().compose(o.top, new THREE.Quaternion().setFromAxisAngle(up, o.id), new V3(1, 1, 1)), o);
      }
      // steps down to the street where the plot stands above it
      if (o.dw && !o.dw.side && !["farm", "quay", "fishport"].includes(o.kind)) { const nx = Math.sin(a), nz = Math.cos(a), half = (Math.abs(nx) > 0.5 ? o.w : o.d) * TILE / 2 - (gp?.g ? 0.1 : o.kind === "house" ? 1.1 : 0.8), dC = (o.dw.sx - cx) * nx + (o.dw.sz - cz) * nz, ex = o.dw.sx + nx * (half - dC), ez = o.dw.sz + nz * (half - dC), hs = Math.max(0.2, this.land.height(ex + nx * 2.2, ez + nz * 2.2)), drop = y - hs;
        if (drop > 0.32) { const n = Math.min(16, Math.ceil(drop / 0.19)), rise = drop / n, tread = Math.min(0.34, 3.2 / n), q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a); for (let k = 0; k < n; k++) { const top = y - (k + 1) * rise, base = hs - 0.4, d = (k + 0.5) * tread; add("footing", new THREE.Matrix4().compose(new V3(ex + nx * d, base, ez + nz * d), q, new V3(1.7, top - base, tread + 0.02)), o); } } }
      // a footing under anything on a slope
      // (open ground has none across it, or the stone shows through the grass where the land falls: only what stands there is footed)
      const FEET = { cemetery: [[-7.7, 0, 0.46, 15.9], [7.7, 0, 0.46, 15.9], [0, -7.7, 15.9, 0.46], [-4.45, 7.7, 6.6, 0.46], [4.45, 7.7, 6.6, 0.46], [-1.35, 7.7, 0.7, 0.7], [1.35, 7.7, 0.7, 0.7], [0, -4.6, 4.1, 5.1]], monument: [[0, 0, 4.3, 4.3]] }[o.kind];
      if (FEET) { const up = new V3(0, 1, 0), q = new THREE.Quaternion().setFromAxisAngle(up, a); for (const [fx, fz, fw, fd] of FEET) { const v = new V3(fx, 0, fz).applyAxisAngle(up, a); add("footing", new THREE.Matrix4().compose(new V3(cx + v.x, y - 2.48, cz + v.z), q, new V3(fw, 2.5, fd)), o); } }
      if (!["farm", "quay", "fishport", "garden", "well", "wall", "cemetery", "monument"].includes(o.kind) && !gp?.g) { const ch = o.kind === "church" && !o.plan, p = ch ? new V3(-1, 0, 0).applyAxisAngle(new V3(0, 1, 0), a) : new V3(), m = new THREE.Matrix4().compose(new V3(cx + p.x, y - 1.58, cz + p.z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ch ? a : 0), ch ? new V3(7.2, 1.5, 14.6) : new V3(o.w * TILE - (o.kind === "house" ? 2 : 1.6), 1.5, o.d * TILE - (o.kind === "house" ? 2.4 : 1.6))); add("footing", m, o); }
      if (o.kind === "garden") for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]]) add("limes", new THREE.Matrix4().compose(new V3(cx + u * 6.2, y, cz + v * 6.2), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), u + v * 2), new V3(0.55, 0.6, 0.55)), null);
    }
    // streets, bridges, lamps
    const late = s.age >= 2 ? 3 : 1, spanWas = this.span, railOn = [], fixedOn = []; this.span = new Map(); this.spanFresh = true;
    s.shutAt = (x, z) => { const lf = this.span.get(idx(Math.floor((x + HALF) / TILE), Math.floor((z + HALF) / TILE)))?.leaf; return !!lf && (lf.want || lf.p > 0.004); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (s.grid[idx(i, j)] === -1) {
      if (s.isWater(i, j)) { const ew = s.isRoad(i - 1, j) || s.isRoad(i + 1, j), sk = s.spanK ?? 1, di = ew ? 1 : 0, dj = ew ? 0 : 1, wet = (a, b) => inside(a, b) && s.grid[idx(a, b)] === -1 && s.isWater(a, b);
        // the roadway climbs from either bank as far as a cart can be asked to, so that small craft pass beneath; what is taller has the middle hauled up for it
        let k0 = 0; while (wet(i - di * (k0 + 1), j - dj * (k0 + 1))) k0++; let nt = k0 + 1; while (wet(i + di * (nt - k0), j + dj * (nt - k0))) nt++;
        const Lt = nt * TILE, RR = Math.min(Lt / 2, 24), HH = Math.min(6.5, RR * 0.3), lift = t => HH * smooth(0, RR, Math.min(t, Lt - t)), y0 = lift(k0 * TILE), y1 = lift((k0 + 1) * TILE), ym = (y0 + y1) / 2;
        const tile = (x, y, z, a, b) => new THREE.Matrix4().makeBasis(new V3(di, (b - a) / TILE, dj), new V3(0, 1, 0), new V3(-dj, 0, di)).setPosition(x, y, z);
        const fairAt = (x, z) => !L.closed(x, z) && (Math.abs(z - L.lane(x, 4)) < 7.5 || Math.abs(z - L.lane(x, -4)) < 7.5), fair = fairAt(tx(i), tz(j)), sp = { ew, y0, y1, cx: tx(i), cz: tz(j), under: 0.4 + Math.min(y0, y1), refs: [], g: idx(i, j), k: k0, run: idx(i - di * k0, j - dj * k0), fair, hung: nt >= 5 && s.age >= 4 }; this.span.set(idx(i, j), sp);
        const bare = sk < 0.8 && s.age >= 4 && nt >= 5;       // (a hung bridge being built: no roadway yet)
        sp.bare = bare; if (!bare) { const M0 = tile(tx(i), 0.1 + ym, tz(j), y0, y1); add("bridge_" + late, M0, null); sp.refs.push(["bridge_" + late, lists.get("bridge_" + late).length - 1, M0]); }
        if (!bare && !fair) add("pier_" + late, new THREE.Matrix4().compose(new V3(tx(i), 0.42 + ym, tz(j)), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ew ? 0 : Math.PI / 2), new V3(1, 5.6 + ym, 1)), null);
        // a long bridge in the age of iron is hung from two granite towers: cables down from their tops to either shore and in a curve between them
        if (s.age >= 4) { if (!wet(i - di, j - dj)) { let L = 1; while (wet(i + di * L, j + dj * L)) L++;
          if (L >= 5) { const at = k => [tx(i) + di * k * TILE, tz(j) + dj * k * TILE], fairK = k => k >= 0 && k < L && fairAt(...at(k)); let ta = Math.max(1, Math.round(L * 0.24)), tb = L - 1 - ta; while (ta > 0 && fairK(ta)) ta--; while (tb < L - 1 && fairK(tb)) tb++;       // (the towers stand clear of the fairway)
            const top = 22.9, deck = 1.3, dm = deck + HH, lowc = Math.max(dm + 2.2, 17.2), dk = k => deck + lift((k + 0.5) * TILE), yaw = ew ? 0 : -Math.PI / 2, qy = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw), one = new V3(1, 1, 1);
            const hgt = k => k <= ta ? deck + (top - deck) * (k + 0.5) / (ta + 0.5) : k >= tb ? deck + (top - deck) * (L - 0.5 - k) / (L - 0.5 - tb) : lowc + (top - lowc) * Math.pow(2 * (k - ta) / (tb - ta) - 1, 2);
            const tk = Math.min(1, sk / 0.55), rk = Math.min(1, Math.max(0, (sk - 0.62) / 0.3));
            for (const k of [ta, tb]) { const [x, z] = at(k); add("span_tower", new THREE.Matrix4().compose(new V3(x, 0.1, z), qy, new V3(1, Math.max(0.03, tk), 1)), null); fixedOn.push(idx(i + di * k, j + dj * k)); }
            if (sk > 0.9) for (const k0 of [ta, tb]) for (const sd of [-1, 1]) for (const n of [0.7, 1.3, 1.9, 2.5]) { const k1 = k0 + sd * n; if (k1 < -0.4 || k1 > L - 0.6 || fairK(Math.round(k1)) || fairK(Math.round((k0 + k1) / 2))) continue; const [x0, z0] = at(k0), [x1, z1] = at(k1), dx = n * TILE, d1 = dk(k1), dy = top - 1.2 - d1, len = Math.hypot(dx, dy), qz = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.atan2(-dy * sd, dx) * 1); add("span_stay", new THREE.Matrix4().compose(new V3((x0 + x1) / 2, (top - 1.2 + d1) / 2, (z0 + z1) / 2), qy.clone().multiply(qz), new V3(len, 1, 1)), null); }
            if (sk > 0.58) for (let k = -0.5; k < L - 0.5; k += 0.5) { const [x, z] = at(k), h = hgt(k), rl = Math.max(0.1, h - dk(k) + 0.2) * rk; if (k > -0.5 && k !== ta && k !== tb && rk > 0 && !fairK(Math.floor(k)) && !fairK(Math.ceil(k))) add("span_rod", new THREE.Matrix4().compose(new V3(x, h - rl, z), qy, new V3(1, rl, 1)), null);
              if (sk >= 0.8 && Number.isInteger(k + 0.5) && k + 0.5 !== ta && k + 0.5 !== tb && k + 0.5 < L) { const kk = k + 0.5, [rx, rz] = at(kk), ya = lift(kk * TILE), yb = lift((kk + 1) * TILE), Mr = tile(rx, deck + 0.1 + (ya + yb) / 2, rz, ya, yb); add("span_rail", Mr, null); railOn.push([idx(i + di * kk, j + dj * kk), ["span_rail", lists.get("span_rail").length - 1, Mr]]); }
              const k2 = k + 0.5, h2 = hgt(k2), [x2, z2] = at(k2), len = Math.hypot(TILE / 2, h2 - h), qz = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.atan2(h2 - h, TILE / 2)); add("span_cable", new THREE.Matrix4().compose(new V3((x + x2) / 2, (h + h2) / 2, (z + z2) / 2), qy.clone().multiply(qz), new V3(len, 1, 1)), null); } } } }
        continue; }
      if (s.age >= 2 && (i + j * 2) % 3 === 0) {
        const open = [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([a, b]) => !s.isRoad(i + a, j + b)); if (open < 0) continue; const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][open], by = s.at(i + d[0], j + d[1]), al = by && by.kind !== "wall" ? (q => (q[0] - tx(i)) * Math.abs(d[1]) + (q[1] - tz(j)) * Math.abs(d[0]))(by.dw ? [by.dw.sx, by.dw.sz] : [by.cx, by.cz]) : 9, sh = Math.abs(al) < 2.4 ? (al > 0 ? al - 2.7 : al + 2.7) : 0,        // (a lamp stands to one side of a door, never square in front of it)
          x = tx(i) + d[0] * 3.3 + Math.abs(d[1]) * sh, z = tz(j) + d[1] * 3.3 + Math.abs(d[0]) * sh, arc = s.has("powerhouse"), gas = arc || s.age >= 4 && s.has("gasworks");
        add(arc ? "lamp_5" : gas || s.age >= 4 ? "lamp_4" : "lamp_1", new THREE.Matrix4().compose(new V3(x, L.height(x, z), z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.atan2(-d[0], -d[1])), new V3(1.1, 1.1, 1.1)), null);
        lit.push(idx(i, j)); lamps.push([x - d[0] * 0.9, L.height(x, z), z - d[1] * 0.9, gas ? 1.6 : 0.8, arc ? 5.7 : s.age >= 4 ? 4.2 : 2.7]);
      }
    }
    if (!G.footing) { G.footing = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); const n = 24, c = new Float32Array(n * 3).map((_, i) => [0.24, 0.21, 0.165][i % 3]), q = new Float32Array(n).fill(S.stone); G.footing.setAttribute("color", new THREE.BufferAttribute(c, 3)); G.footing.setAttribute("aSurf", new THREE.BufferAttribute(q, 1)); }
    for (const [name, im] of this.inst) if (!lists.has(name)) { im.count = 0; im.userData.list = []; if (name.startsWith("P|")) { this.scene.remove(im); im.geometry.dispose(); im.dispose(); this.inst.delete(name); } }
    for (const name in G) if (name.startsWith("P|") && !lists.has(name)) { G[name].dispose(); delete G[name]; }                     // (a plan nobody lives in any more)
    for (const [g, ref] of railOn) this.span.get(g)?.refs.push(ref); for (const g of fixedOn) { const sp = this.span.get(g); if (sp) sp.fixed = true; }
    // the part of each bridge that opens: the squares over the fairway, as two leaves hinged at their outer ends (one, if a single square will do)
    { const leafWas = this.draws; this.draws = new Map(); const runs = new Map(); for (const sp of this.span.values()) { if (!runs.has(sp.run)) runs.set(sp.run, []); runs.get(sp.run).push(sp); }
      for (const [rid, list] of runs) { list.sort((a, b) => a.k - b.k); let best = [], cur = []; for (const sp of list) { if (!sp.fair || sp.fixed || sp.bare) { cur = []; continue; } cur.push(sp); if (cur.length > best.length) best = cur.slice(); } if (!best.length) continue;
        const nL = best.length === 1 ? (best[0].k < list.length / 2 ? 1 : 0) : Math.floor(best.length / 2), e0 = best[0], e1 = best.at(-1), di = e0.ew ? 1 : 0, dj = e0.ew ? 0 : 1;
        const blk = { ew: e0.ew, cx: (e0.cx + e1.cx) / 2, cz: (e0.cz + e1.cz) / 2, half: best.length * TILE / 2, under: Math.min(...best.map(sp => sp.under)) };
        [[best.slice(0, nL), -1], [best.slice(nL), 1]].forEach(([tiles, h], n) => { if (!tiles.length) return; const T = h < 0 ? tiles[0] : tiles.at(-1), E = h < 0 ? tiles.at(-1) : tiles[0], ux = -h * di, uz = -h * dj, len = tiles.length * TILE;
          const H = new V3(T.cx + di * h * TILE / 2, 0.4 + (h < 0 ? T.y0 : T.y1), T.cz + dj * h * TILE / 2), tipY = 0.4 + (h < 0 ? E.y1 : E.y0), sl = (tipY - H.y) / len, key = rid * 2 + n, was = leafWas?.get(key);
          const lf = { key, tiles, blk, H, ax: new V3(-uz, 0, ux), P: 5.6, p: was?.p || 0, a: -1, want: false, keep: 0, bump: 0, cr: 0, slow: n ? 0.9 : 1, first: !n || nL === 0, refs: [] }; this.draws.set(key, lf);
          for (const sp of tiles) { sp.leaf = lf; for (const r of sp.refs) lf.refs.push([0, ...r]); }
          if (!T.hung) { const up = new V3(0, 1, 0), Z = lf.ax, d = len * 7.5 / 8; lf.v = new V3(ux * d, sl * d, uz * d);
            add("draw_gate", new THREE.Matrix4().makeBasis(new V3(ux, 0, uz), up, Z).setPosition(H), null);
            const Mb = new THREE.Matrix4().makeBasis(new V3(ux, sl, uz).multiplyScalar(len / TILE), up, Z).setPosition(H.x, H.y + lf.P, H.z); add("draw_beam", Mb, null); lf.refs.push([1, "draw_beam", lists.get("draw_beam").length - 1, Mb]);
            const Mc = new THREE.Matrix4().makeBasis(new V3(ux, 0, uz), new V3(0, lf.P, 0), Z).setPosition(H.x + lf.v.x, H.y + lf.v.y + 0.3, H.z + lf.v.z); add("draw_chain", Mc, null); lf.refs.push([2, "draw_chain", lists.get("draw_chain").length - 1, Mc]); } }); } }
    this.joins(); this.siteSync();
    for (const [name, list] of lists) {
      let im = this.inst.get(name);
      if (!im || im.instanceMatrix.count < list.length) {
        if (im) { this.scene.remove(im); const og = im.geometry; if (og !== this.treeGeo.oak[0]) { for (const k of Object.keys(og.attributes)) if (!og.attributes[k].isInstancedBufferAttribute) og.deleteAttribute(k); og.setIndex(null); og.dispose(); } im.dispose(); }        // (its shape is shared, so that is let go of first and only its own per-house colours are freed)
        const lime = name === "limes"; let g = lime ? this.treeGeo.oak[0] : G[name]; const room = Math.ceil(list.length * 1.5) + 4;
        if (!lime) { const src = g; g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); if (src.index) g.setIndex(src.index); for (const k of ["aWall", "aRoof", "aTrim"]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); g.setAttribute("aBuild", new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2)); }
        im = new THREE.InstancedMesh(g, lime ? this.treeMat.oak[0] : this.mat, room); if (lime) im.customDepthMaterial = this.treeMat.oak[1]; else im.customDepthMaterial = this.cutD ||= cutDepth();
        im.castShadow = name !== "footing" && !name.startsWith("d_"); im.receiveShadow = true; im.frustumCulled = false; this.inst.set(name, im); this.scene.add(im);
      }
      im.count = list.length; im.userData.list = list; list.forEach(([m], i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
      { const ab = im.geometry.attributes.aBuild; if (ab) { const rs = im.userData.rise = []; list.forEach(([, o], i) => { const st = o && this.sites.get(o.id); if (st) { rs.push([i, st]); ab.setXY(i, st.cut, o.draft ? 0 : st.B); } else ab.setXY(i, 0, 0); }); ab.needsUpdate = true; } }
      const at = im.geometry.attributes; if (at.aWall) for (const [k, q, K] of [["wall", at.aWall, 0], ["roof", at.aRoof, 1], ["trim", at.aTrim, 2]]) { list.forEach(([, o], i) => { const v = o?.look?.[k], worn = o?.kind === "house" && !o.draft && o.inc === 0, ov = this.overlay && o?.kind === "house" && !o.draft ? this.overlay(o) : null; if (ov !== null) { const c = this.tint.set(ov); if (k === "trim") c.multiplyScalar(0.6); q.setXYZW(i, c.r, c.g, c.b, 0); } else if (o?.tints) { const t = o.tints[K]; if (t) { const c = this.tint.set(t); q.setXYZW(i, c.r, c.g, c.b, 0); } else q.setXYZW(i, 0, 0, 0, 1); } else if (v === undefined) { const wash = o ? natural(name, o, K) : 0; if (wash) { const c = this.tint.set(wash); q.setXYZW(i, c.r, c.g, c.b, worn ? -1 : 0); } else q.setXYZW(i, 0, 0, 0, worn ? 2 : 1); } else { const c = this.tint.set(PAINT[k][v][1]); q.setXYZW(i, c.r, c.g, c.b, worn ? -1 : 0); } }); q.needsUpdate = true; }
    }
    this.bunting(); this.setSmoke(smoke); this.setLamps(lamps); this.doorWays = new Map(); for (const o of s.b) { const P = this.pathOf(o); if (P) this.doorWays.set(o, P); } this.placeTrees(); this.placeTurf(); this.paintMask(); this.lightStreets(); this.layCrops(s); U.uPh.value = L.ph; { const P = L.P; U.uRivA.value.set(P.z0, P.a1, P.f1, P.w); U.uRivB.value.set(P.a2, P.f2, 0, 0); U.uLakes.value.forEach((v, k) => { const l = P.lakes[k]; if (l) v.set(l[0], l[1], l[2]); else v.set(0, 0, 0); }); } this.boats ||= new Boats(this.scene); { const cols = new Map(); for (const sp of this.span.values()) if (!sp.ew) { const c = cols.get(sp.cx) || [sp.cx, 1e9, -1e9]; c[1] = Math.min(c[1], sp.cz - TILE / 2); c[2] = Math.max(c[2], sp.cz + TILE / 2); cols.set(sp.cx, c); } this.boats.sync(s, L, [...cols.values()]); const spans = [...this.span.values()]; this.boats.lowAt = (x, z, r, top) => { for (const sp of spans) if (sp.under < top && Math.abs(sp.cx - x) < r && Math.abs(sp.cz - z) < r) return true; return false; }; } this.markJobs(); this.dots(this.dotsOn); this.folk?.changed(); this.bays();
    if (s.age >= 4 && !this.rail) this.buildRail();
    this.growing();
  }
  // the way from a building's door to its street, in plots: straight out where the street is before it, and otherwise round by open ground to the nearest
  pathOf(o) {
    const s = this.sim, K = KINDS[o.kind]; if (o.draft || K.prop || o.cx == null || ["lot", "road", "wall", "rubble"].includes(o.kind)) return null;
    const P = (x, z) => [(x + HALF) / TILE, (z + HALF) / TILE], a = o.dw ? o.dw.a : turnOf(o), nx = Math.sin(a), nz = Math.cos(a), t = turnOf(o); let sx, sz;
    if (o.dw) { sx = o.dw.sx; sz = o.dw.sz; } else { const h = ((o.rot % 2 ? o.w : o.d) / 2) * TILE - (o.kind === "farm" ? 3 : 2); sx = o.cx + nx * h; sz = o.cz + nz * h; }
    const L = [P(sx, sz)], plan = o.plan, way = plan?.g && wayOut(o.kind, plan)?.way; let [x, z] = L[0], dx = nx, dz = nz;
    if (way?.length) { const [W, D] = dims(o.kind, plan), c = Math.cos(t), n = Math.sin(t); let u = 0, v = 0; for (const q of way) { u = (q % W + 0.5 - W / 2) * CELL; v = (Math.floor(q / W) + 0.5 - D / 2) * CELL; L.push(P(o.cx + u * c + v * n, o.cz - u * n + v * c)); } [x, z] = L.at(-1); const e = [[D * CELL / 2 - v, 0, 1], [W * CELL / 2 - u, 1, 0], [W * CELL / 2 + u, -1, 0], [D * CELL / 2 + v, 0, -1]].sort((p, q) => p[0] - q[0])[0]; dx = e[1] * c + e[2] * n; dz = -e[1] * n + e[2] * c; }
    // out over the edge of the plot
    let i, j, n = 0; do { x += dx * 0.1; z += dz * 0.1; i = Math.floor(x); j = Math.floor(z); } while (++n < 60 && inside(i, j) && s.at(i, j) === o); if (!inside(i, j)) return null;
    if (s.isRoad(i, j)) { L.push([x + dx * 0.3, z + dz * 0.3]); return L; }
    const free = (p, q) => inside(p, q) && !s.isWater(p, q) && s.grid[idx(p, q)] <= 0; if (!free(i, j)) { let b = null, bd = 1e9; for (const [p, q] of s.edge(o.i, o.j, o.w, o.d)) if (inside(p, q) && s.isRoad(p, q)) { const d = Math.hypot(p + 0.5 - L[0][0], q + 0.5 - L[0][1]); if (d < bd) { bd = d; b = [p + 0.5, q + 0.5]; } } if (!b) return null; const [ex, ez] = L[0], cx = Math.max(o.i + 0.12, Math.min(o.i + o.w - 0.12, b[0])), cz = Math.max(o.j + 0.12, Math.min(o.j + o.d - 0.12, b[1])); return [[ex, ez], b[0] < o.i || b[0] > o.i + o.w ? [ex, cz] : [cx, ez], b]; }      // (built in on that side: along the plot to a side that has a street)
    L.push([x, z]);
    const k0 = idx(i, j), from = new Map([[k0, -1]]), Q = [k0]; let end = -1; for (let h = 0; h < Q.length && h < 260; h++) { const k = Q[h], p = k % N, q = (k - p) / N; if (s.isRoad(p, q)) { end = k; break; } for (const [c, d] of D4) if (free(p + c, q + d) && !from.has(idx(p + c, q + d))) { from.set(idx(p + c, q + d), k); Q.push(idx(p + c, q + d)); } }
    if (end < 0) return null; const R = []; for (let k = end; k >= 0; k = from.get(k)) R.unshift([k % N + 0.5, Math.floor(k / N) + 0.5]); return [...L, ...R];
  }
  // lamplight on the ground: every square of street a lamp can reach is lit from side to side, evenly, and fades only where the lamps give out
  lightStreets() {
    const s = this.sim, D = this.paveD, n = N * N, far = new Uint8Array(n).fill(99), q = [...(this.litSq || [])]; for (const k of q) far[k] = 0;
    for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k - i) / N; if (far[k] >= 5) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N || !s.isRoad(x, y)) continue; const m = idx(x, y); if (far[m] > far[k] + 1) { far[m] = far[k] + 1; q.push(m); } } }
    let ch = false; for (let k = 0; k < n; k++) { const v = far[k] > 5 ? 0 : [255, 250, 235, 190, 120, 50][far[k]]; if (D[k * 4 + 1] !== v) { D[k * 4 + 1] = v; ch = true; } } if (ch) this.paveT.needsUpdate = true;
  }
  paintMask() {
    // which streets are paved, a dot to a plot. The ground beside a paved street has the dot too, so that the stone runs to the kerb; where it meets a dirt lane it stops half way
    { const s = this.sim, key = s.paved.size + ":" + s.roads + ":" + [...s.paved].reduce((a, k) => (a * 31 + k) | 0, 7); if (key !== this.paveKey || this.paveSim !== s) { this.paveKey = key; this.paveSim = s; const D = this.paveD, on = (i, j) => s.isPaved(i, j) && s.isRoad(i, j); D.fill(0);
      for (const k of s.paved) { const i = k % N, j = (k - i) / N; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(i + a, j + b) && (!a && !b || !s.isRoad(i + a, j + b) && on(i, j))) D[((j + b) * N + i + a) * 4] = 255; } this.paveT.needsUpdate = true; this.lightStreets(); } }
    const s = this.sim, D = this.maskD, M = this.M, w = N * M, A = new Uint32Array(D.buffer), n2 = N * N, NC = Math.ceil(N / CHUNK);
    // one stretch of the sheet, in plots: wiped and painted again from everything that reaches into it
    const paint = (a0, b0, a1, b1) => {
      const px0 = a0 * M, pz0 = b0 * M, px1 = a1 * M, pz1 = b1 * M; for (let z = pz0; z < pz1; z++) A.fill(0, z * w + px0, z * w + px1);
      const rect = (x0, z0, x1, z1, ch, v) => { const za = Math.max(pz0, Math.round(z0 * M)), zb = Math.min(pz1, Math.round(z1 * M)), xa = Math.max(px0, Math.round(x0 * M)), xb = Math.min(px1, Math.round(x1 * M)); for (let z = za; z < zb; z++) for (let x = xa; x < xb; x++) { const k = (z * w + x) * 4 + ch; if (D[k] < v) D[k] = v; } };
      // a street bends round a corner, it doesn't turn square
      const road = (i, j) => { const nb = [[1, 0], [0, 1], [-1, 0], [0, -1]].filter(([a, b]) => s.isRoad(i + a, j + b)), hw = 0.38, bend = nb.length === 2 && nb[0][0] * nb[1][0] + nb[0][1] * nb[1][1] === 0 && !s.isRoad(i + nb[0][0] + nb[1][0], j + nb[0][1] + nb[1][1]), cx = bend ? (nb[0][0] + nb[1][0]) * 0.5 : 0, cz = bend ? (nb[0][1] + nb[1][1]) * 0.5 : 0, sq = [[1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) => s.isRoad(i + a, j) && s.isRoad(i, j + b) && s.isRoad(i + a, j + b));
        for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) { const x = (u + 0.5) / M - 0.5, z = (v + 0.5) / M - 0.5; let d; if (bend) d = Math.abs(Math.hypot(x - cx, z - cz) - 0.5); else { d = Math.hypot(x, z); for (const [a, b] of nb) { const t = Math.max(0, Math.min(0.5, x * a + z * b)); d = Math.min(d, Math.hypot(x - a * t, z - b * t)); }
          // (four streets round a corner make a square: paved right across, with no grass left in the middle)
          for (const [a, b] of sq) if (x * a >= 0 && z * b >= 0) d = 0; } if (d < hw) D[((j * M + v) * w + i * M + u) * 4] = Math.min(255, (hw - d) * M * 255); } };
      for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) { const k = idx(i, j); if (s.trees[k]) { const v = (70 + s.trees[k] * 46) << 24 >>> 0; for (let z = j * M; z < (j + 1) * M; z++) A.fill(v, z * w + i * M, z * w + (i + 1) * M); } if (s.grid[k] === -1) road(i, j); }
      // a street from corner to corner: one straight band across the block, as wide as any other street
      for (const k of s.diag) { const c = k >> 1, i = c % N, j = (c - i) / N, t = k & 1, ax = t ? i + 1.5 : i + 0.5, az = j + 0.5, bx = t ? i + 0.5 : i + 1.5, bz = j + 1.5, hw = 0.38, ex = bx - ax, ez = bz - az;
        for (let v = Math.max(pz0, j * M); v < Math.min(pz1, (j + 2) * M); v++) for (let u = Math.max(px0, i * M); u < Math.min(px1, (i + 2) * M); u++) { const x = (u + 0.5) / M, z = (v + 0.5) / M, q = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / 2)), d = Math.hypot(x - ax - ex * q, z - az - ez * q); if (d < hw) { const g = (v * w + u) * 4, val = Math.min(255, (hw - d) * M * 255); if (D[g] < val) D[g] = val; } } }
      for (const o of s.b) {
        if ((o.draft || o.plan)?.g) continue;
        if (o.kind === "farm") { const fr = o.skew ? (x0, z0, x1, z1, ch, v) => { const cx = o.i + 1.5, cz = o.j + 1.5, c = Math.cos(o.skew), sn = Math.sin(o.skew); for (let z = Math.max(pz0, Math.round((cz - 2.2) * M)); z < Math.min(pz1, Math.round((cz + 2.2) * M)); z++) for (let x = Math.max(px0, Math.round((cx - 2.2) * M)); x < Math.min(px1, Math.round((cx + 2.2) * M)); x++) { const U = (x + 0.5) / M - cx, V = (z + 0.5) / M - cz, lx = cx + U * c - V * sn, lz = cz + U * sn + V * c; if (lx < x0 || lx >= x1 || lz < z0 || lz >= z1) continue; const k = (z * w + x) * 4 + ch; if (D[k] < v) D[k] = v; } } : rect; fr(o.i + 0.15, o.j + 1.15, o.i + 2.85, o.j + 2.9, 1, 255); fr(o.i + 0.2, o.j + 0.1, o.i + 2.8, o.j + 1.05, 2, 170); for (const [fi, fj] of o.fields || []) rect(fi, fj, fi + 1, fj + 1, 1, 255); }
        else if (o.kind === "cemetery" && !(o.rot % 2)) rect(o.i + 0.88, o.j + 0.1, o.i + 1.12, o.j + 1.95, 2, 190); else if (o.kind === "cemetery") rect(o.i + 0.1, o.j + 0.88, o.i + 1.95, o.j + 1.12, 2, 190);
        else if (o.kind === "garden") { rect(o.i + 0.1, o.j + 0.8, o.i + 1.9, o.j + 1.2, 2, 200); rect(o.i + 0.8, o.j + 0.1, o.i + 1.2, o.j + 1.9, 2, 200); }
        else if (o.kind === "house" || o.kind === "church" || o.kind === "infirmary") { const f = [[0, 1], [1, 0], [0, -1], [-1, 0]][o.rot], x = o.i + o.w / 2, z = o.j + o.d / 2; rect(x - 0.32 + f[0] * o.w * 0.35, z - 0.32 + f[1] * o.d * 0.35, x + 0.32 + f[0] * o.w * 0.4, z + 0.32 + f[1] * o.d * 0.4, 2, 190); rect(o.i + 0.1, o.j + 0.1, o.i + o.w - 0.1, o.j + o.d - 0.1, 2, 60); }
        else if (o.kind !== "wall") rect(o.i + 0.05, o.j + 0.05, o.i + o.w - 0.05, o.j + o.d - 0.05, 2, 235);
      }
      // the path from every door, trodden or paved like the street it comes out on
      for (const L of paths.values()) for (let q = 1; q < L.length; q++) { const [ax, az] = L[q - 1], [bx, bz] = L[q], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1e-6, hw = 0.18, x0 = Math.max(px0, Math.floor((Math.min(ax, bx) - hw) * M)), x1 = Math.min(px1, Math.ceil((Math.max(ax, bx) + hw) * M)), z0 = Math.max(pz0, Math.floor((Math.min(az, bz) - hw) * M)), z1 = Math.min(pz1, Math.ceil((Math.max(az, bz) + hw) * M));
        for (let v = z0; v < z1; v++) for (let u = x0; u < x1; u++) { const x = (u + 0.5) / M, z = (v + 0.5) / M, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d >= hw) continue; const k = (v * w + u) * 4 + 2, val = Math.min(250, (hw - d) * M * 320); if (D[k] < val) D[k] = val; } }
    };
    let paths = this.doorWays; if (!paths) { paths = new Map(); for (const o of s.b) { const L = this.pathOf(o); if (L) paths.set(o, L); } }
    // what the sheet was painted from last time, so that only the plots that differ are painted again and sent to the card: a tree grown or a house built is a few squares of a very large sheet
    const rd = new Uint8Array(n2); for (let k = 0; k < n2; k++) rd[k] = s.grid[k] === -1 ? 1 : 0;
    const sig = new Map(), rects = new Map(); for (const o of s.b) { sig.set(o, [o.kind, o.i, o.j, o.w, o.d, o.rot, o.skew || 0, (o.draft || o.plan)?.g ? 1 : 0, (o.fields || []).join(";"), (paths.get(o) || []).map(q => q[0].toFixed(2) + "/" + q[1].toFixed(2)).join(" ")].join(",")); rects.set(o, [[o.i - 1, o.j - 1, o.i + Math.max(o.w || 1, 3) + 1, o.j + Math.max(o.d || 1, 3) + 1], ...(o.fields || []).map(([fi, fj]) => [fi, fj, fi + 1, fj + 1]), ...(paths.has(o) ? [paths.get(o).reduce((b, [x, z]) => [Math.min(b[0], Math.floor(x) - 1), Math.min(b[1], Math.floor(z) - 1), Math.max(b[2], Math.floor(x) + 2), Math.max(b[3], Math.floor(z) + 2)], [N, N, 0, 0])] : [])]); }
    const was = this.maskSrc; this.maskSrc = { t: s.trees.slice(), rd, diag: new Set(s.diag), sig, rects };
    if (!was || was.t.length !== n2) { paint(0, 0, N, N); this.mask.needsUpdate = true; return; }
    const dirty = new Uint8Array(n2), mark = (x0, z0, x1, z1) => { for (let j = Math.max(0, z0); j < Math.min(N, z1); j++) for (let i = Math.max(0, x0); i < Math.min(N, x1); i++) dirty[j * N + i] = 1; }, dg = k => { const c = k >> 1, i = c % N, j = (c - i) / N; mark(i, j, i + 2, j + 2); };
    for (let k = 0; k < n2; k++) { if (s.trees[k] !== was.t[k]) dirty[k] = 1; if (rd[k] !== was.rd[k]) { const i = k % N, j = (k - i) / N; mark(i - 1, j - 1, i + 2, j + 2); } }
    for (const k of s.diag) if (!was.diag.has(k)) dg(k); for (const k of was.diag) if (!s.diag.has(k)) dg(k);
    for (const [o, g] of sig) if (was.sig.get(o) !== g) { for (const q of rects.get(o)) mark(...q); for (const q of was.rects.get(o) || []) mark(...q); }
    for (const o of was.sig.keys()) if (!sig.has(o)) for (const q of was.rects.get(o)) mark(...q);
    const bb = new Map(); let cnt = 0; for (let k = 0; k < n2; k++) if (dirty[k]) { cnt++; const i = k % N, j = (k - i) / N, c = Math.floor(i / CHUNK) + Math.floor(j / CHUNK) * NC, b = bb.get(c); if (!b) bb.set(c, [i, j, i + 1, j + 1]); else { if (i < b[0]) b[0] = i; if (j < b[1]) b[1] = j; if (i >= b[2]) b[2] = i + 1; if (j >= b[3]) b[3] = j + 1; } }
    if (!cnt) return; if (cnt > n2 * 0.3) { paint(0, 0, N, N); this.mask.needsUpdate = true; return; }
    for (const [a0, b0, a1, b1] of bb.values()) { paint(a0, b0, a1, b1); const pw = (a1 - a0) * M, ph = (b1 - b0) * M, sub = new Uint8Array(pw * ph * 4); for (let y = 0; y < ph; y++) { const at = ((b0 * M + y) * w + a0 * M) * 4; sub.set(D.subarray(at, at + pw * 4), y * pw * 4); }
      const part = new THREE.DataTexture(sub, pw, ph); part.needsUpdate = true; this.r.copyTextureToTexture(part, this.mask, null, new THREE.Vector2(a0 * M, b0 * M)); part.dispose(); }
  }
  buildRail() {
    const g = this.rail = new THREE.Group(), y = this.land.height(0, RAIL_Z), W = 1900, box = (w, h, d, c, z, yy) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: c === 0x77746d ? 0.6 : 0 })); m.position.set(0, yy, z); m.receiveShadow = true; g.add(m); };
    box(W, 0.5, 4.4, 0x6f695e, RAIL_Z, y - 0.05); for (const s of [-1, 1]) box(W, 0.16, 0.12, 0x77746d, RAIL_Z + s * 0.75, y + 0.42);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.14, 2.5), new THREE.MeshStandardMaterial({ color: 0x40352b, roughness: 1 }), 1000), m = new THREE.Matrix4(); for (let i = 0; i < 1000; i++) sl.setMatrixAt(i, m.makeTranslation(-600 + i * 1.2, y + 0.26, RAIL_Z)); g.add(sl);
    this.train = new THREE.Group(); const e = new THREE.Mesh(G.loco, this.mat); this.train.add(e); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(G.coach, this.mat); c.position.x = -8.6 - i * 8.8; this.train.add(c); }
    this.train.traverse(o => { o.castShadow = true; }); this.train.position.set(-1200, y + 0.42, RAIL_Z); g.add(this.train);
    // the telegraph beside the line: a pole every so often, two cross-pieces, and four wires that sag between them
    { const at = []; for (let x = -910; x <= 910; x += 27) { const z = RAIL_Z - 4.6; if (this.land.height(x, z) > WATER_Y + 0.4) at.push([x, this.land.height(x, z), z]); } const pole = mergeGeometries([new THREE.CylinderGeometry(0.09, 0.13, 7.4, 6).translate(0, 3.7, 0), new THREE.BoxGeometry(0.1, 0.12, 1.5).translate(0, 6.9, 0), new THREE.BoxGeometry(0.1, 0.12, 1.5).translate(0, 6.2, 0)].map(q => q.toNonIndexed())), P = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 1 }), at.length); at.forEach(([x, yy, z], i) => P.setMatrixAt(i, m.makeTranslation(x, yy, z))); P.castShadow = true; P.frustumCulled = false; g.add(P);
      const L = []; for (let i = 1; i < at.length; i++) { const [ax, ay, z] = at[i - 1], [bx, by] = at[i], sag = Math.min(2.2, (bx - ax) * 0.028); for (const h of [6.3, 7]) for (const s of [-0.65, 0.65]) for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) L.push(ax + (bx - ax) * t, ay + (by - ay) * t + h - Math.sin(Math.PI * t) * sag, z + s); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(L, 3)); g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1c1a18, transparent: true, opacity: 0.55 }))); }
    // the signal outside the station: the arm drops when the road is clear
    { const sg = this.signal = new THREE.Group(), part = (geo, c) => new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })); sg.add(part(new THREE.CylinderGeometry(0.12, 0.17, 8.4, 8).translate(0, 4.2, 0), 0xe6e2d6)); sg.add(part(new THREE.ConeGeometry(0.2, 0.6, 8).translate(0, 8.7, 0), 0x2a2622)); const arm = this.signalArm = new THREE.Group(); arm.add(part(new THREE.BoxGeometry(0.08, 0.42, 1.9).translate(0, 0, 1.05), 0xa8281c)); arm.add(part(new THREE.BoxGeometry(0.1, 0.42, 0.22).translate(0, 0, 1.6), 0xeee8d8)); arm.position.set(0.16, 7.7, 0); sg.add(arm); sg.traverse(o => { o.castShadow = true; }); sg.visible = false; g.add(sg); } this.trainT = 4; this.scene.add(g);
  }

  // ---- smoke, all worked out on the card from the clock
  smokeInit() {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(0.5, "rgba(255,255,255,.32)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const tex = this.soft = new THREE.CanvasTexture(c); this.smokeU = { uTime: U.uTime, uNight: U.uNight, map: { value: tex }, uH: { value: 800 }, uDom: { value: 0.6 }, uLit: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.smokeU,
      vertexShader: `attribute vec4 aE; attribute float aW; uniform float uTime,uH,uDom; varying float vA; varying float vD; void main(){ float big=aE.x, life=mix(7.,15.,smoothstep(.5,3.,big)), t=fract(uTime/life+aE.y); float on=aW>.5?1.:uDom; vec3 p=position; float up=t*life*(1.+big*.35); p.y+=up*(1.-t*.25); p.x+=t*t*(8.+big*7.)+sin(t*9.+aE.z*6.)*t*1.4; p.z+=t*t*3.+cos(t*7.+aE.w*6.)*t*1.4; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(1.+t*6.)*(.55+big*.75)*uH/-m.z; vA=smoothstep(0.,.08,t)*pow(1.-t,1.4)*on*(.45+big*.22); vD=smoothstep(1.,3.,big); }`,
      fragmentShader: `uniform sampler2D map; uniform float uLit; varying float vA,vD; void main(){ float a=texture2D(map,gl_PointCoord).a*vA; vec3 c=mix(vec3(.66,.65,.64),vec3(.2,.185,.175),vD)*uLit; gl_FragColor=vec4(c,a); \n#include <colorspace_fragment>\n }` });
    this.smoke = new THREE.Points(new THREE.BufferGeometry(), mat); this.smoke.frustumCulled = false; this.scene.add(this.smoke);
    const n = 420; this.pf = { p: new Float32Array(n * 3).fill(-999), a: new Float32Array(n * 2), v: [], i: 0, n }; const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(this.pf.p, 3)); pg.setAttribute("aS", new THREE.BufferAttribute(this.pf.a, 2));
    this.puffM = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex }, uH: this.smokeU.uH, uLit: this.smokeU.uLit }, vertexShader: "attribute vec2 aS; varying float vA,vK; uniform float uH; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aS.x*.65*uH/-m.z; vK=step(1.5,aS.y); vA=aS.y-vK*2.; }", fragmentShader: "uniform sampler2D map; uniform float uLit; varying float vA,vK; void main(){ gl_FragColor=vec4(mix(vec3(.62,.58,.52),vec3(.11,.1,.095),vK)*uLit,texture2D(map,gl_PointCoord).a*vA*(1.+vK*.6));\n#include <colorspace_fragment>\n }" })); this.puffM.frustumCulled = false; this.scene.add(this.puffM);
    for (let i = 0; i < n; i++) this.pf.v.push({ t: 9, life: 1, x: 0, y: 0, z: 0, s: 1 });
  }
  // the harvest fair: poles at the market's corners and strings of pennants between them
  bunting() {
    if (this.bunt) { this.scene.remove(this.bunt); this.bunt.geometry.dispose(); this.bunt = null; } const P = [], C = [], col = [[0.62, 0.13, 0.1], [0.9, 0.85, 0.7], [0.16, 0.27, 0.45], [0.85, 0.66, 0.2]], L = this.land;
    const tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(...k); };
    for (const o of this.sim.b) { if (o.kind !== "market") continue; const [fx, fz] = D4[o.rot], cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, hf = (Math.abs(fx) * o.w + Math.abs(fz) * o.d) * TILE / 2 - 0.4, hr = (Math.abs(fz) * o.w + Math.abs(fx) * o.d) * TILE / 2 - 0.5, at2 = (a, b) => [cx + fx * a + fz * b, cz + fz * a - fx * b], y = L.height(cx, cz), H = 4.6, cs = [at2(hf, -hr), at2(hf, hr), at2(hf - 3.9, hr), at2(hf - 3.9, -hr)];
      for (const [x, z] of cs) { const r = 0.07, k = [0.26, 0.19, 0.13]; for (let s = 0; s < 4; s++) { const a0 = s * Math.PI / 2, a1 = a0 + Math.PI / 2, p = (a, h) => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; tri(p(a0, 0), p(a1, 0), p(a1, H), k); tri(p(a0, 0), p(a1, H), p(a0, H), k); } }
      for (const [a, b] of [[0, 1], [1, 2], [3, 0], [0, 2], [1, 3]]) { const [ax, az] = cs[a], [bx, bz] = cs[b], len = Math.hypot(bx - ax, bz - az), n = Math.max(6, Math.round(len / 0.62)), ux = (bx - ax) / len, uz = (bz - az) / len, at = t => [ax + (bx - ax) * t, y + H - 0.1 - Math.sin(Math.PI * t) * len * 0.07, az + (bz - az) * t];
        for (let i = 0; i < n; i++) { const p = at((i + 0.15) / n), q = at((i + 0.85) / n), m = at((i + 0.5) / n); tri(p, q, [m[0], m[1] - 0.5, m[2]], col[(i + a * 2) % 4]); } } }
    // for the great exhibition, lines of flags from house to house right across the streets
    if (this.sim.expo) { const s = this.sim; let n = 0; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { if (n >= 140 || !s.isRoad(i, j) || s.isWater(i, j)) continue; const h = (a, b) => { const o = s.at(i + a, j + b); return o && !KINDS[o.kind].prop && o.kind !== "lot" && !o.rise && !["farm", "garden", "wall", "cemetery"].includes(o.kind); }, ew = h(-1, 0) && h(1, 0), ns = h(0, -1) && h(0, 1); if (!ew && !ns || (i + j) % 2 || hash(i, j, 71) < 0.3) continue; n++;
      const cx = tx(i), cz = tz(j), y = L.height(cx, cz) + 5.2, R = 4.3, m = 15, at = t => { const u = -R + 2 * R * t; return [cx + (ew ? u : 0), y - Math.sin(Math.PI * t) * 0.7, cz + (ew ? 0 : u)]; }; for (let q = 0; q < m; q++) { const a = at((q + 0.12) / m), b = at((q + 0.88) / m), c = at((q + 0.5) / m); tri(a, b, [c[0], c[1] - 0.52, c[2]], col[(q + i) % 4]); } } }
    if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    this.bunt = new THREE.Mesh(g, this.buntM ||= new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 })); this.bunt.castShadow = true; this.bunt.visible = false; this.scene.add(this.bunt);
  }
  // a house on fire: flames that lick and gutter, smoke, and embers after
  // pulled down: whatever was alight on that ground goes with it
  // a building lost to the fire comes down where it stood
  collapse(o) { (this.ruins ||= new Ruins(this)).fall(o, shapesFor(o, hash), G); }
  quench(o) { const x = (o.i + o.w / 2) * TILE - HALF, z = (o.j + o.d / 2) * TILE - HALF, r = Math.max(o.w, o.d) * TILE * 0.75; if (this.fires) this.fires = this.fires.filter(f => Math.hypot(f.x - x, f.z - z) > r); this.flameKey = null; }
  burn(x, z, w = 6) { (this.fires ||= []).push({ x, z, w, y: this.land.height(x, z), t: 0 }); }
  // a house goes up: a flash, the roof and the walls thrown out as dust and smoke, a ring of dust along the ground, and the ground shakes under the camera
  blast(x, z) {
    const y = this.land.height(x, z), R = Math.random; if (!this.boomL) { this.boomL = new THREE.PointLight(0xffc27a, 0, 170, 1.5); this.scene.add(this.boomL);
      this.fireM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 14);
      this.sparkM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 96);
      this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 110); this.bits.castShadow = true;
      for (const o of [this.fireM, this.sparkM, this.bits]) { o.frustumCulled = false; o.visible = false; this.scene.add(o); } }
    this.boomL.position.set(x, y + 5, z);
    // what the house was made of, thrown out: beams and planks tumbling slowly, tiles and brick flung far, a few pieces alight and trailing smoke
    const KIND = [[[2.4, 0.16, 0.2], 0x4a3a28, 0.7], [[1.5, 0.07, 0.26], 0x6a543a, 0.9], [[0.34, 0.05, 0.28], 0x8a4030, 1.35], [[0.3, 0.16, 0.2], 0x7a3c2e, 1.15], [[0.55, 0.4, 0.45], 0x77726a, 0.8], [[0.7, 0.06, 0.6], 0xb8b0a0, 1]], col = new THREE.Color();
    const bits = Array.from({ length: 110 }, (_, k) => { const [s0, c, fl] = KIND[k % 6 === 0 ? 0 : 1 + (k * 7 + (k >> 2)) % 5], a = R() * 6.283, el = 0.25 + R() * 1.15, v = (9 + R() * 21) * fl, j = 0.7 + R() * 0.6; this.bits.setColorAt(k, col.setHex(c).multiplyScalar(0.55 + R() * 0.5));
      return { x: x + Math.cos(a) * (0.5 + R() * 2), y: y + 1 + R() * 4, z: z + Math.sin(a) * (0.5 + R() * 2), vx: Math.cos(a) * Math.cos(el) * v, vy: Math.sin(el) * v + 4, vz: Math.sin(a) * Math.cos(el) * v, s: [s0[0] * j, s0[1], s0[2] * j], r: R() * 6, w: (R() - 0.5) * (s0[0] > 1 ? 9 : 22), ax: new V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), smoke: R() < 0.1, drag: s0[1] < 0.08 ? 0.5 : 0.12 }; }); this.bits.instanceColor.needsUpdate = true;
    const fire = Array.from({ length: 14 }, (_, k) => { const a = R() * 6.283, e = k < 3 ? 0 : 0.9 + R() * 2.4; return { dx: Math.cos(a) * e, dy: k < 3 ? 2.5 : 1 + R() * 4.5, dz: Math.sin(a) * e, t0: k < 3 ? 0 : R() * 0.13, life: 0.32 + R() * 0.34, s: k < 3 ? 6.5 - k : 2.6 + R() * 3.2, up: 4 + R() * 7, sx: 0.8 + R() * 0.5, sz: 0.8 + R() * 0.5 }; });
    const sparks = Array.from({ length: 96 }, () => { const a = R() * 6.283, el = 0.15 + R() * 1.3, v = 12 + R() * 30; return { x, y: y + 2 + R() * 2, z, vx: Math.cos(a) * Math.cos(el) * v, vy: Math.sin(el) * v, vz: Math.sin(a) * Math.cos(el) * v, life: 0.7 + R() * R() * 2.6, s: 0.07 + R() * 0.1 }; });
    this.boom = { t: 0, x, y, z, bits, fire, sparks, em: 0, ph: R() * 6 };
    // the air shoved out along the ground lifts the dust in a fast low front that soon stalls
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283 + R() * 0.2, v = 26 + R() * 16; this.puff(x + Math.cos(a) * 2.5, y + 0.5 + R() * 0.5, z + Math.sin(a) * 2.5, { s: 3 + R() * 2.5, life: 1.5 + R() * 1.3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.5 + R(), a: 0.3, drag: 2.8, up: 0.7 }); }
    // and the smoke: thrown out hard, then slowing and rolling up on its own heat
    for (let i = 0; i < 44; i++) { const a = R() * 6.283, el = 0.3 + R() * 1.2, v = 14 + R() * 20; this.puff(x + Math.cos(a) * 1.5, y + 2 + R() * 3, z + Math.sin(a) * 1.5, { s: 3.4 + R() * 3.6, life: 6 + R() * 5, vx: Math.cos(a) * Math.cos(el) * v, vz: Math.sin(a) * Math.cos(el) * v, vy: Math.sin(el) * v, a: 0.92, dark: 1, drag: 2.3, up: 2.2 + R() * 2.8 }); }
  }
  // hedges and ponds that meet a neighbour's across the plot line are carried over the gap, so they read as one
  joins() { const s = this.sim, C = CELL, cells = [], grid = new Map(), K = (x, z) => Math.floor(x / 2.4) * 4096 + Math.floor(z / 2.4), box = (x, z, u, v) => grid.get((Math.floor(x / 2.4) + u) * 4096 + Math.floor(z / 2.4) + v) || [];      // (the neighbouring boxes are counted off in whole steps: adding 2.4 to a point on a box line can land in the wrong one)
    for (const o of s.b) { const p = o.draft || o.plan; if (!p?.g || o.cx == null) continue; const [W, D] = dims(o.kind, p), a = o.rot * Math.PI / 2 + (o.skew || 0), ca = Math.cos(a), sa = Math.sin(a);
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const t0 = p.g[z * W + x], t = t0 === "g" ? "h" : t0; if (t !== "h" && t !== "o" || x && z && x < W - 1 && z < D - 1) continue; const G = (u, v) => u < 0 || v < 0 || u >= W || v >= D ? "" : p.g[v * W + u], al = t0 === "g" && (G(x - 1, z) === "h" || G(x + 1, z) === "h" || !(G(x, z - 1) === "h" || G(x, z + 1) === "h")), lx = (x + 0.5 - W / 2) * C, lz = (z + 0.5 - D / 2) * C, c = { t, a, ca, sa, gate: t0 === "g" ? (al ? [ca, -sa] : [sa, ca]) : null, id: o.id, x: o.cx + lx * ca + lz * sa, z: o.cz - lx * sa + lz * ca, y: o.y }; cells.push(c); const k = K(c.x, c.z); (grid.get(k) || grid.set(k, []).get(k)).push(c); } }
    const b = new Builder(); let n = 0, sig = 0;
    for (const c of cells) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const e of box(c.x, c.z, u, v)) { if (e.id <= c.id || e.t !== c.t) continue; const d = Math.hypot(e.x - c.x, e.z - c.z); if (d < C * 0.9) continue;
      // (measured along the plot's own lines: a neighbour straight across, however wide the strip left between two plots, or one corner to corner)
      const du = Math.abs((e.x - c.x) * c.ca - (e.z - c.z) * c.sa), dv = Math.abs((e.x - c.x) * c.sa + (e.z - c.z) * c.ca), lo = Math.min(du, dv), hi = Math.max(du, dv), straight = lo < C * 0.5 && hi <= C * (c.t === "h" ? 1.65 : 1.42), diag = c.t === "h" && lo >= C * 0.6 && hi <= C * 1.65; if (!straight && !diag) continue;
      // (a hedge that comes up to a neighbour's gate is carried on to its post, along the line the gate stands in)
      if (c.gate || e.gate) { if (c.gate && e.gate || !straight) continue; const g = c.gate ? c : e, h = c.gate ? e : c, ux = (h.x - g.x) / d, uz = (h.z - g.z) / d; if (Math.abs(ux * g.gate[0] + uz * g.gate[1]) < 0.8) continue; const len = d - C / 2 + 0.26, hx = h.x - ux * len / 2, hz = h.z - uz * len / 2; n++; sig = (sig * 31 + Math.round(hx * 10) * 7 + Math.round(hz * 10) + 5) | 0; b.add(new THREE.BoxGeometry(0.84, 1.25, len).translate(0, 0.625, 0), 0x2f4a22, S.leaf, hx, Math.max(c.y, e.y), hz, Math.atan2(ux, uz)); continue; }
      const mx = (c.x + e.x) / 2, mz = (c.z + e.z) / 2; if (diag) { let near = 0; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const f of box(mx, mz, p, q)) if (f.t === "h" && f !== c && f !== e && Math.hypot(f.x - mx, f.z - mz) < d * 0.6) near++; if (near < 2) continue; n++; sig = (sig * 31 + Math.round(mx * 10) * 13 + Math.round(mz * 10) + 3) | 0; b.add(new THREE.BoxGeometry(Math.max(0.3, du - 0.5), 1.24, Math.max(0.3, dv - 0.5)).translate(0, 0.62, 0), 0x2f4a22, S.leaf, mx, Math.max(c.y, e.y), mz, c.a); continue; }        // (corner to corner only where four squares of hedge meet: the hole between them is filled solid)
      const y = Math.max(c.y, e.y), ry = Math.atan2(e.x - c.x, e.z - c.z); n++; sig = (sig * 31 + Math.round(mx * 10) * 7 + Math.round(mz * 10)) | 0;
      if (c.t === "h") b.add(new THREE.BoxGeometry(0.84, 1.25, d).translate(0, 0.625, 0), 0x2f4a22, S.leaf, mx, y, mz, ry); else b.add(new THREE.PlaneGeometry(C, Math.max(0.3, d - C + 0.3)).rotateX(-Math.PI / 2), 0x33443a, S.pond, mx, y + 0.003, mz, ry); }
    if (sig === this.joinSig && n === this.joinN) return; this.joinSig = sig; this.joinN = n; if (this.joinM) { this.scene.remove(this.joinM); this.joinM.geometry.dispose(); this.joinM = null; }
    if (n) { this.joinM = new THREE.Mesh(b.done(), this.mat); this.joinM.receiveShadow = true; this.joinM.castShadow = true; this.scene.add(this.joinM); } }
  // the gates: one over each street a wall crosses, turned to the way the street runs; the leaves are hung while raiders are at the walls
  setGates() { const s = this.sim; this.gateG ||= (() => { const g = new THREE.Group(); this.scene.add(g); return g; })(); const key = [...s.gates].join(); if (key !== this.gateKey) { this.gateKey = key; this.gateG.clear();
      const turn = (i, j) => { const ns = s.isRoad(i, j - 1) || s.isRoad(i, j + 1), ew = s.isRoad(i - 1, j) || s.isRoad(i + 1, j); return ns && !ew ? 0 : ew && !ns ? Math.PI / 2 : s.gates.has(idx(i - 1, j)) || s.gates.has(idx(i + 1, j)) || s.at(i - 1, j)?.kind === "wall" || s.at(i + 1, j)?.kind === "wall" ? 0 : Math.PI / 2; };
      for (const g of s.gates) { const i = g % N, j = Math.floor(g / N), x = tx(i), z = tz(j), ry = turn(i, j);
        const gr = new THREE.Group(); gr.position.set(x, this.land.height(x, z), z); gr.rotation.y = ry; gr.userData = { x, z, open: 1, leaves: [] }; const m = new THREE.Mesh(G.p_gate, this.mat); m.castShadow = m.receiveShadow = true; gr.add(m);
        { const ni = ry ? i + 1 : i, nj = ry ? j : j + 1; if (inside(ni, nj) && s.gates.has(idx(ni, nj)) && turn(ni, nj) === ry) { const l = new THREE.Mesh(G.p_gate_link, this.mat); l.castShadow = l.receiveShadow = true; gr.add(l); } }      // (the next gate along the street: roofed through to it)
        for (const sd of [-1, 1]) { const l = new THREE.Mesh(G.p_gate_leaf, this.mat); l.castShadow = true; l.position.set(sd * 2.38, 0, 0); l.userData.sd = sd; gr.add(l); gr.userData.leaves.push(l); } this.gateG.add(gr); } }
    this.gateTick(0); }
  // the leaves stand open in peace; with raiders about they are shut, and swing open for the company when it comes up to go through, and to behind it
  gateTick(dt) { const s = this.sim, alarm = !!(s.raid || s.raidIn > 0), men = alarm && this.battle ? this.battle.ours : null; if (!this.gateG) return;
    for (const gr of this.gateG.children) { const u = gr.userData; let want = alarm ? 0 : 1; if (men) for (const a of men) if (a.st !== "dying" && (a.x - u.x) ** 2 + (a.z - u.z) ** 2 < 200) { want = 1; break; } if (dt === 0 && !alarm) u.open = 1;
      if (u.open !== want) { const was = u.open; u.open = want > u.open ? Math.min(1, u.open + dt * 0.9) : Math.max(0, u.open - dt * 0.7); if (dt && (was === 0 || was === 1)) (this.gateMoves ||= []).push([u.x, u.z]); }
      const e = u.open * u.open * (3 - 2 * u.open); for (const l of u.leaves) l.rotation.y = l.userData.sd < 0 ? e * 1.5 : Math.PI - e * 1.5; } }
  // what a flood and a plague leave to be seen: brown water over the low streets, red crosses on shut doors and pitch burning in the street
  signs(dt) {
    const s = this.sim, fl = s.flooded, fk = fl ? fl.id + ":" + fl.n + ":" + fl.tiles.length : "";
    if (fk !== this.floodKey) { this.floodKey = fk; if (this.floodM) { this.scene.remove(this.floodM); this.floodM.geometry.dispose(); this.floodM = null; }
      if (fl && fl.tiles.length) { const on = new Set(fl.tiles); let i0 = N, j0 = N, i1 = 0, j1 = 0; for (const t of on) { const i = t % N, j = (t - i) / N; i0 = Math.min(i0, i); j0 = Math.min(j0, j); i1 = Math.max(i1, i); j1 = Math.max(j1, j); }
        i0--; j0--; i1 += 2; j1 += 2; const W = i1 - i0 + 1, deep = (gi, gj) => { let n = 0; for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (on.has((gj + b) * N + gi + a)) n++; return n / 4; };
        const P = [], C = [], I = [], fade = fl.n >= 2 ? 1 : 0.55;
        for (let gj = j0; gj <= j1; gj++) for (let gi = i0; gi <= i1; gi++) { const d = deep(gi, gj), x = gi * TILE - HALF, z = gj * TILE - HALF, wob = (hash(gi, gj, 91) - 0.5) * 0.35, dd = Math.max(0, Math.min(1, d + (d > 0 && d < 1 ? wob : 0)));
          P.push(x, Math.max(this.land.height(x, z), WATER_Y) + 0.1 + 0.32 * dd * fade, z); C.push(0.23, 0.2, 0.13, Math.pow(dd, 0.6) * 0.92 * fade); }
        for (let gj = j0; gj < j1; gj++) for (let gi = i0; gi < i1; gi++) { const a = (gj - j0) * W + gi - i0, b = a + 1, c = a + W, d = c + 1; if (C[a * 4 + 3] + C[b * 4 + 3] + C[c * 4 + 3] + C[d * 4 + 3] <= 0) continue; I.push(a, c, b, b, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
        if (!this.floodMat) { const m = this.floodMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.1, metalness: 0.1, depthWrite: false });
          m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;");
            sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform float uTime;" + NOISE + "float fw(vec2 p){ return vn(p*.7+vec2(uTime*.25,uTime*.1))*.6+vn(p*2.1-vec2(uTime*.3,-uTime*.2))*.3; }")
              .replace("#include <normal_fragment_maps>", "float e=.25, k=.28*exp(-length(vViewPosition)*.004); float w0=fw(vW.xz); vec3 nw=normalize(vec3((w0-fw(vW.xz+vec2(e,0.)))/e*k,1.,(w0-fw(vW.xz+vec2(0.,e)))/e*k)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz);")
              .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb*=.75+.5*vn(vW.xz*.12);"); }; }
        this.floodM = new THREE.Mesh(g, this.floodMat); this.floodM.renderOrder = 2; this.scene.add(this.floodM); } }
    // the red crosses: one on the door of every house shut up for the plague
    const marked = s.b.filter(o => o.chalk > 0 && o.kind === "house" && !o.rise), ck = marked.map(o => o.id).join();
    if (ck !== this.chalkKey) { this.chalkKey = ck; if (!this.chalkM) { const a = new THREE.BoxGeometry(0.09, 0.95, 0.04), b = a.clone(); a.rotateZ(0.72); b.rotateZ(-0.72); const g = new THREE.BufferGeometry(); const pa = [...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array]; g.setAttribute("position", new THREE.Float32BufferAttribute(pa, 3)); g.computeVertexNormals(); a.dispose(); b.dispose();
        this.chalkM = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x9a2418, roughness: 0.9 }), 400); this.chalkM.frustumCulled = false; this.scene.add(this.chalkM); }
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0); let n = 0; this.chalkAt = [];
      for (const o of marked) { if (n >= 400 || !this.folk?.door) break; const dr = this.folk.door(o), w0 = this.folk.sill?.(o, 0); if (!dr || !w0) continue; const ax = w0[0] - dr[0], az = w0[1] - dr[1], L = Math.hypot(ax, az) || 1, x = w0[0] + ax / L * 0.17, z = w0[1] + az / L * 0.17, y = this.land.height(x, z) + 1.55;      // (the sill is the face of the door: the door point folk walk to lies just inside it)
        Q.setFromAxisAngle(Y, Math.atan2(ax, az)); this.chalkM.setMatrixAt(n++, M.compose(V.set(x, y, z), Q, one)); this.chalkAt.push([w0[0] + ax / L * 2.2, w0[1] + az / L * 2.2]); }
      this.chalkM.count = n; this.chalkM.instanceMatrix.needsUpdate = true; this.chalkM.visible = n > 0; }
    // pitch and old bedding burned in the street in front of the shut houses, against the bad air
    if (dt && s.plague && this.chalkAt?.length) for (let k = 0; k < Math.min(6, this.chalkAt.length); k++) if (Math.random() < dt * 0.5) { const [x, z] = this.chalkAt[Math.floor(Math.random() * this.chalkAt.length)]; this.puff(x + (Math.random() - 0.5) * 1.5, this.land.height(x, z) + 0.4, z + (Math.random() - 0.5) * 1.5, { s: 2.5 + Math.random() * 2, life: 5 + Math.random() * 3, vy: 1.2, a: 0.4, dark: 1 }); }
  }
  burning(dt) {
    this.setGates(); this.ruins?.tick(dt);
    if (this.boom) { const B = this.boom, m = new THREE.Matrix4(), q = new THREE.Quaternion(), P3 = new V3(), S3 = new V3(), C3 = this.boomC ||= new THREE.Color(), d = dt || 0.016, R = Math.random, t = B.t += d;
      // a white flash for a frame or two, the glare dying fast, then only the glow of what is left burning
      this.boomL.intensity = t < 0.05 ? 5200 : 2600 * Math.exp(-(t - 0.05) * 5.5) + 150 * Math.max(0, 1 - t / 3.5) * (0.7 + 0.3 * Math.sin(t * 31 + B.ph));
      this.boomL.color.setRGB(1, t < 0.05 ? 0.93 : 0.62 + 0.25 * Math.exp(-t * 4), t < 0.05 ? 0.8 : 0.26 + 0.4 * Math.exp(-t * 6));
      // the ground jolts once and rings down; it does not rattle
      { const near = Math.max(0, 1 - Math.hypot(this.view.x - B.x, this.view.z - B.z) / 260), amp = 1.5 * Math.exp(-t * 3.4) * near; if (amp > 0.004) { this.view.x += (Math.sin(t * 43 + B.ph) + 0.5 * Math.sin(t * 71)) * amp * 0.5; this.view.z += (Math.cos(t * 39 + B.ph) + 0.5 * Math.sin(t * 67 + 1)) * amp * 0.5; } }
      // the fire itself: ragged lobes that swell in a quarter of a second, redden, and are gone into their own smoke
      let hot = 0; B.fire.forEach((f, k) => { const u = (t - f.t0) / f.life; if (u <= 0 || u >= 1) { m.makeScale(0, 0, 0); this.fireM.setMatrixAt(k, m); return; } hot++; const g = (1 - Math.exp(-u * 5)) * f.s, c = 1 - u;
        this.fireM.setMatrixAt(k, m.compose(P3.set(B.x + f.dx * (0.6 + u), B.y + f.dy + f.up * u * f.life, B.z + f.dz * (0.6 + u)), q.setFromAxisAngle(V3UP, k * 1.7), S3.set(g * f.sx, g * (0.85 + u * 0.4), g * f.sz)));
        this.fireM.setColorAt(k, C3.setRGB(c * c * (u < 0.2 ? 1.25 : 1), c * c * c * (u < 0.2 ? 1.05 : 0.55), c * c * c * c * (u < 0.15 ? 0.7 : 0.08)));
        if (u > 0.45 && !f.sm) { f.sm = 1; this.puff(B.x + f.dx * 1.5, B.y + f.dy + f.up * u * f.life, B.z + f.dz * 1.5, { s: f.s * 1.25, life: 6 + R() * 4, vx: f.dx * 2.2, vz: f.dz * 2.2, vy: f.up * 0.8, a: 0.95, dark: 1, drag: 1.6, up: 3 + R() * 2 }); } });
      this.fireM.visible = hot > 0; if (hot || t < 1.2) { this.fireM.instanceMatrix.needsUpdate = true; if (this.fireM.instanceColor) this.fireM.instanceColor.needsUpdate = true; }
      // sparks: quick, bright, slowed by the air, out within a second or two
      if (t < 3.6) { const f = Math.exp(-1.5 * d); B.sparks.forEach((c, k) => { const u = t / c.life; if (u >= 1) { m.makeScale(0, 0, 0); this.sparkM.setMatrixAt(k, m); return; } c.vy -= 13 * d; c.vx *= f; c.vy *= f; c.vz *= f; c.x += c.vx * d; c.y += c.vy * d; c.z += c.vz * d; const sp = Math.hypot(c.vx, c.vy, c.vz), e = 1 - u;
          this.sparkM.setMatrixAt(k, m.compose(P3.set(c.x, c.y, c.z), q.setFromUnitVectors(V3UP, S3.set(c.vx, c.vy, c.vz).multiplyScalar(1 / (sp || 1))), S3.set(c.s, c.s + Math.min(1.6, sp * 0.035), c.s))); this.sparkM.setColorAt(k, C3.setRGB(e * 1.2, e * e * 0.75, e * e * e * 0.25)); });
        this.sparkM.visible = true; this.sparkM.instanceMatrix.needsUpdate = true; if (this.sparkM.instanceColor) this.sparkM.instanceColor.needsUpdate = true; } else this.sparkM.visible = false;
      // the column: smoke keeps boiling up out of the seat of it for some seconds, thick at first and thinning
      if (t < 4.5 && (B.em -= d) < 0) { B.em = 0.05 + t * 0.035; const a = R() * 6.283, e = R() * 2.4; this.puff(B.x + Math.cos(a) * e, B.y + 1 + R() * 2, B.z + Math.sin(a) * e, { s: 3 + R() * 3.2, life: 5 + R() * 5, vx: Math.cos(a) * 1.5, vz: Math.sin(a) * 1.5, vy: 9 + R() * 7 - t, a: 0.9 - t * 0.08, dark: 1, drag: 0.9, up: 3 + R() * 2.5 }); }
      let live = 0; B.bits.forEach((c, k) => { if (!c.dead) { const f = Math.exp(-c.drag * d); c.vy -= 24 * d; c.vx *= f; c.vz *= f; c.x += c.vx * d; c.y += c.vy * d; c.z += c.vz * d; c.r += c.w * d; const g = this.land.height(c.x, c.z) + c.s[1] / 2; if (c.y < g) { c.y = g; if (Math.abs(c.vy) > 5) { if (!c.hit && R() < 0.5) this.puff(c.x, g + 0.2, c.z, { s: 1.4, life: 0.9, vy: 0.8, a: 0.3 }); c.hit = 1; c.vy *= -0.26; c.vx *= 0.55; c.vz *= 0.55; c.w *= 0.45; } else { c.dead = 1; c.ax.set(0, 1, 0); if (c.smoke) (this.fires ||= []).push({ x: c.x, z: c.z, w: 1.6, y: g, t: 26 }); } } else if (c.smoke && R() < d * 11) this.puff(c.x, c.y, c.z, { s: 1.5, life: 1.4, vx: c.vx * 0.15, vz: c.vz * 0.15, vy: 0.6, a: 0.42, dark: 1 }); live++; }
        this.bits.setMatrixAt(k, m.compose(P3.set(c.x, c.y, c.z), q.setFromAxisAngle(c.ax, c.r), S3.set(...c.s))); }); this.bits.visible = true; this.bits.instanceMatrix.needsUpdate = true;
      if (t > 14 || t > 1.6 && !live && t > 9) { this.boom = null; this.boomL.intensity = 0; this.fireM.visible = this.sparkM.visible = this.bits.visible = false; } }
    // what is burning now: the buildings alight, and the heaps where one has come down
    const s = this.sim, F = this.fires ||= [], E = [], NP = 2600;
    for (const o of s.b) if (o.fire) { const x = (o.i + o.w / 2) * TILE - HALF, z = (o.j + o.d / 2) * TILE - HALF; E.push({ id: o.id, x, z, y: this.land.height(x, z), w: o.w * TILE * 0.78, d: o.d * TILE * 0.78, h: 2.5 + 2.9 * (o.plan?.f?.length || (o.kind === "house" ? 2 : 1.5)), k: 0.55 + 0.25 * o.fire }); }
    for (const f of F) { f.t += dt; const k = f.t < 3 ? f.t / 3 : f.t < 34 ? 1 : Math.max(0, 1 - (f.t - 34) / 14); if (k > 0.04) E.push({ id: f.id ||= (this.fireSeq = (this.fireSeq || 0) - 1), x: f.x, z: f.z, y: f.y, w: f.w, d: f.w, h: 1.4, k: 0.75 * k }); else if (dt && f.t < 75 && Math.random() < dt * 1.5) this.puff(f.x, f.y + 1, f.z, { s: 4, life: 5, vy: 1.6, a: 0.2, dark: 1 }); }
    this.fires = F.filter(f => f.t < 75);
    if (!this.flame) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(NP * 4), 4)); g.setAttribute("aRise", new THREE.BufferAttribute(new Float32Array(NP), 1));
      this.flame = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { map: { value: this.soft }, uTime: { value: 0 }, uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "attribute vec4 aP; attribute float aRise; uniform float uTime, uScale; varying float vT, vK; void main(){ float t = fract(aP.x + uTime * aP.y); vT = t; vK = aP.w; vec3 p = position; p.y += t * aRise; float sw = aP.w > 0.5 ? 2.4 : 0.5; p.x += sin(uTime * (2.0 + aP.x * 3.0) + aP.x * 50.0) * sw * t; p.z += cos(uTime * (1.7 + aP.x * 2.0) + aP.x * 31.0) * sw * t; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aP.z * (aP.w > 0.5 ? 1.0 : 1.0 - t * 0.72) * uScale / -mv.z; }",
        fragmentShader: "uniform sampler2D map; varying float vT, vK; void main(){ vec4 m = texture2D(map, gl_PointCoord); float a = m.a * max(m.r, 0.0); vec3 c = vK > 0.5 ? vec3(1.0, 0.6, 0.2) : mix(mix(vec3(1.0, 0.93, 0.6), vec3(1.0, 0.42, 0.07), smoothstep(0.0, 0.4, vT)), vec3(0.5, 0.07, 0.02), smoothstep(0.5, 1.0, vT)); float f = vK > 0.5 ? (1.0 - vT) * step(0.3, a) * 3.0 : smoothstep(0.0, 0.07, vT) * (1.0 - vT); gl_FragColor = vec4(c, a * f * (vK > 0.5 ? 0.9 : 0.34)); }" }));
      this.flame.frustumCulled = false; this.flame.visible = false; this.scene.add(this.flame); this.fireL = new THREE.PointLight(0xff7a28, 0, 90, 1.5); this.scene.add(this.fireL); }
    if (!E.length) { this.flame.visible = false; this.fireL.intensity = 0; this.flameKey = ""; return; }
    const key = E.map(e => e.id + ":" + Math.round(e.k * 5)).join();
    if (key !== this.flameKey) { this.flameKey = key; const G = this.flame.geometry, P = G.attributes.position, A = G.attributes.aP, Rz = G.attributes.aRise, per = Math.min(520, Math.floor(NP / E.length)); let n = 0;
      for (const e of E) for (let i = 0; i < per * Math.min(1, 0.35 + e.k) && n < NP; i++) { const em = Math.random() < 0.1, roof = Math.random() < 0.6; P.setXYZ(n, e.x + (Math.random() - 0.5) * e.w, e.y + (roof ? e.h * (0.7 + Math.random() * 0.35) : Math.random() * e.h * 0.8), e.z + (Math.random() - 0.5) * e.d); A.setXYZW(n, Math.random(), em ? 0.12 + Math.random() * 0.16 : 0.55 + Math.random() * 0.7, em ? 0.3 + Math.random() * 0.3 : (1.8 + Math.random() * 2.6) * Math.min(1.25, 0.5 + e.k * 0.6), em ? 1 : 0); Rz.setX(n, em ? 12 + Math.random() * 16 : (2 + Math.random() * 4.5) * (0.4 + e.k)); n++; }
      P.needsUpdate = A.needsUpdate = Rz.needsUpdate = true; G.setDrawRange(0, n); }
    const U = this.flame.material.uniforms; U.uTime.value += dt; U.uScale.value = this.r.domElement.height / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.flame.visible = true;
    const big = E.reduce((a, e) => e.k > a.k ? e : a, E[0]), sum = Math.min(3, E.reduce((a, e) => a + e.k, 0)); this.fireL.position.set(big.x, big.y + big.h + 2, big.z); this.fireL.intensity = (240 + 120 * Math.sin(U.uTime.value * 17) * Math.sin(U.uTime.value * 7.3) + Math.random() * 60) * sum;
    if (dt) for (const e of E) { if (Math.random() < dt * (3 + 7 * e.k)) this.puff(e.x + (Math.random() - 0.5) * e.w * 0.7, e.y + e.h + 1 + Math.random() * 3, e.z + (Math.random() - 0.5) * e.d * 0.7, { s: 7 + Math.random() * 7 * e.k, life: 7 + Math.random() * 3, vy: 3.4 + Math.random() * 2, a: 0.3 + 0.3 * Math.min(1, e.k), dark: 1 }); }
  }
  puff(x, y, z, o = {}) { const v = this.pf.v[this.pf.i = (this.pf.i + 1) % this.pf.n], i = this.pf.i * 3; Object.assign(v, { t: 0, life: o.life || 1.6, x: o.vx ?? (Math.random() - 0.5) * 3, y: o.vy ?? 1 + Math.random(), z: o.vz ?? (Math.random() - 0.5) * 3, s: o.s || 2.4, a: o.a || 0.5, dark: o.dark || 0, drag: o.drag || 0, up: o.up || 0 }); this.pf.p[i] = x; this.pf.p[i + 1] = y; this.pf.p[i + 2] = z; }
  setSmoke(list) {
    { const key = list.length + ":" + list.reduce((a, e) => (a * 31 + Math.round(e[0] * 7) + Math.round(e[2] * 13) + Math.round(e[1] * 3) + e[3] * 5) | 0, 7); if (key === this.smokeKey) return; this.smokeKey = key; }        // (the same chimneys as before: leave their smoke rising as it was)
    const P = [], E = [], W = []; for (const [x, y, z, big, work] of list) { const n = big > 2 ? 48 : big > 1 ? 24 : 11; for (let i = 0; i < n; i++) { P.push(x, y, z); E.push(big, i / n + Math.random() * 0.06 + x * 0.013, Math.random(), Math.random()); W.push(work); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("aE", new THREE.Float32BufferAttribute(E, 4)); g.setAttribute("aW", new THREE.Float32BufferAttribute(W, 1)); this.smoke.geometry.dispose(); this.smoke.geometry = g; this.smoke.visible = P.length > 0;
  }
  // lamplight: a pool on the ground and a halo at the glass
  lampsInit() {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uFlame: U.uFlame, uArc: U.uArc }, vertexShader: "varying vec2 u; varying float k; void main(){ u=uv; k=length(instanceMatrix[0].xyz)/9.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 u; varying float k; uniform float uNight,uFlame,uArc; void main(){ float d=length(u-.5)*2., a=max(0.,1.-d); a=a*a*(3.-2.*a)*a; gl_FragColor=vec4(mix(mix(vec3(1.,.5,.17),vec3(1.,.6,.27),uFlame),vec3(.4,.46,.55),uArc)*a*uNight*k*(.02+.11*uFlame+.05*uFlame*uFlame),1.); }" });
    this.poolMat = mat; this.pools = null;
    this.halo = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: this.soft, color: 0xffb766, size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); this.halo.frustumCulled = false; this.scene.add(this.halo);
  }
  setLamps(l) {
    if (this.pools) { this.scene.remove(this.pools); this.pools.geometry.dispose(); this.pools.dispose(); this.pools = null; } this.halo.visible = l.length > 0; if (!l.length) return;
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.pools = new THREE.InstancedMesh(g, this.poolMat, l.length); const m = new THREE.Matrix4(); l.forEach(([x, y, z, k], i) => { const s = 13 + k * 6; this.pools.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(x, y + 0.3, z)); }); this.pools.frustumCulled = false; this.pools.renderOrder = 2; this.scene.add(this.pools);
    this.halo.geometry.dispose(); this.halo.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(l.flatMap(([x, y, z, , h]) => [x, y + h, z]), 3));
  }

  // a new building goes up over a second or two, with dust about its feet
  raise(o) { if (!o.rise) this.grow.set(o.id, 0); }
  // ---- building sites: a building under way is a yard of stakes and trenches, then walls rising inside a scaffold with the men on it, then a roof, then a bough on the ridge
  siteBox(o, g, m, cx, y, cz, a) {
    let s = this.sitesNew.get(o.id); if (!s) this.sitesNew.set(o.id, s = { o, cx, y, cz, a, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, H: 0 });
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, v = this.sbV ||= new V3(), up = this.sbU ||= new V3(0, 1, 0);
    for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(m); s.H = Math.max(s.H, v.y - y); v.set(v.x - cx, 0, v.z - cz).applyAxisAngle(up, -a); s.x0 = Math.min(s.x0, v.x); s.x1 = Math.max(s.x1, v.x); s.z0 = Math.min(s.z0, v.z); s.z1 = Math.max(s.z1, v.z); }
  }
  siteCut(s) {
    const o = s.o, k = s.k = Math.min(1, Math.max(0, 1 - (o.rise || 0) / (o.riseN || 1))), e = s.e = Math.min(1, Math.max(0, (k - 0.08) / 0.8)), B = s.B = Math.min(2.8, Math.max(1.2, s.H * 0.4));
    s.cut = s.y - 0.4 + (e <= 0 ? -B - 1 : e * (s.H + B + 1) - B); return s.cut;
  }
  siteSync() {
    const old = this.sites ||= new Map(), nw = this.sitesNew || new Map();
    for (const [id, s] of old) if (!nw.has(id) || nw.get(id).cx !== s.cx || nw.get(id).cz !== s.cz || nw.get(id).a !== s.a) { this.siteDrop(s); old.delete(id); }
    for (const [id, s] of nw) {
      const was = old.get(id), o = s.o, p = o.plan, gf = p?.f?.[0]?.c;
      if (gf) { const [W, D] = dims(o.kind, p); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; gf.forEach((c, i) => { if (!c) return; const u = i % W, v = Math.floor(i / W); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }); if (u1 >= u0) { s.x0 = (u0 - W / 2) * CELL; s.x1 = (u1 + 1 - W / 2) * CELL; s.z0 = (v0 - D / 2) * CELL; s.z1 = (v1 + 1 - D / 2) * CELL; } }
      else { const sx = (s.x1 - s.x0) * 0.06, sz = (s.z1 - s.z0) * 0.06; s.x0 += sx; s.x1 -= sx; s.z0 += sz; s.z1 -= sz; }
      if (was) for (const q in was) if (!(q in s)) s[q] = was[q];
      this.siteCut(s); if (!s.g) this.siteMake(s);
    }
    this.sites = nw;
  }
  siteDrop(s) { if (!s.g) return; this.scene.remove(s.g); s.g.traverse(q => q.geometry?.dispose()); s.g = null; }
  siteMake(s) {
    const g = s.g = new THREE.Group(); g.position.set(s.cx, s.y, s.cz); g.rotation.y = s.a; this.scene.add(g); s.n = -1;
    const M = 0.75, X0 = s.x0 - M, X1 = s.x1 + M, Z0 = s.z0 - M, Z1 = s.z1 + M, WOOD = 0x6e5536, PALE = 0xa58f66, mesh = b => { const m = new THREE.Mesh(b.done(), this.mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    // the ground marked out: a stake at each corner, a line between them, and the trenches dug along the lines
    { const b = new Builder(); for (const [x, z] of [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]]) b.box(0.07, 0.62, 0.07, PALE, S.wood, x, 0, z);
      for (const [x, z, w, d] of [[(s.x0 + s.x1) / 2, s.z0, s.x1 - s.x0, 0], [(s.x0 + s.x1) / 2, s.z1, s.x1 - s.x0, 0], [s.x0, (s.z0 + s.z1) / 2, 0, s.z1 - s.z0], [s.x1, (s.z0 + s.z1) / 2, 0, s.z1 - s.z0]]) { b.box(w + 0.02, 0.018, d + 0.02, 0xd8ceb0, S.cloth, x, 0.5, z); b.box(w + 0.55, 0.05, d + 0.55, 0x3a2c1e, S.soil, x, 0.0, z); b.box(Math.max(0.5, w * 0.7), 0.16, Math.max(0.5, d * 0.7), 0x4a3826, S.soil, x + (d ? -0.75 : 0.3), 0, z + (w ? -0.75 : 0.3)); }
      s.pegs = mesh(b); }
    // what the work is made of, set down at the front: baulks of timber, a stack of brick, a heap of sand, a tub of mortar, and the trestles the sawyer works at
    { const b = new Builder(), sx = Math.min(s.x1 - 0.9, X1 - 1.5), sz = Z1 + 0.95, brick = s.o.tier >= 2 || s.o.kind !== "house";
      for (let i = 0; i < 7; i++) b.box(2.5 + (i % 3) * 0.2, 0.15, 0.15, i % 2 ? 0x8a6c44 : 0x7a5e3a, S.wood, sx - 0.2 + (i % 2) * 0.1, Math.floor(i / 3) * 0.16, sz - 0.2 + (i % 3) * 0.19, 0.04 * (i % 3 - 1));
      for (let l = 0; l < 4; l++) b.box(0.95 - l * 0.12, 0.13, 0.6 - l * 0.06, brick ? (l % 2 ? 0x9a4a36 : 0x8a4030) : 0x9a9488, brick ? S.brick : S.stone, sx - 2.3, l * 0.13, sz);
      b.add(new THREE.ConeGeometry(0.62, 0.42, 9).translate(0, 0.21, 0), 0xc9b78a, S.gravel, sx - 3.5, 0, sz + 0.1); b.cyl(0.26, 0.3, 0.3, 0x5c4a34, S.wood, sx - 3.3, 0, sz - 0.75, 10); b.cyl(0.24, 0.27, 0.03, 0xb8b4aa, S.plaster, sx - 3.3, 0.27, sz - 0.75, 10);
      s.stock = mesh(b); s.stockAt = [sx - 0.6, sz + 0.75];
      const h = new Builder(), wx = Math.max(s.x0 + 0.9, X0 + 1.5), wz = Z1 + 1.0; for (const k of [-0.7, 0.7]) { h.box(0.07, 0.07, 0.7, WOOD, S.wood, wx + k, 0.62, wz); for (const q of [-0.28, 0.28]) h.add(new THREE.BoxGeometry(0.06, 0.7, 0.06).translate(0, 0.33, 0), WOOD, S.wood, wx + k, 0, wz + q, 0, q > 0 ? -0.22 : 0.22); } h.box(2.6, 0.14, 0.2, 0x94764a, S.wood, wx + 0.2, 0.69, wz);
      mesh(h); s.sawAt = [wx - 0.2, wz + 0.62]; }
    // the hoist: a pole lashed to the scaffold, an arm out over the yard, a rope and whatever is on it
    { const b = new Builder(), H = s.hoistH = Math.ceil((s.H * 0.72 + 1) / 1.95) * 1.95 + 2.2, hz = (s.z0 + s.z1) / 2; s.hoist = [X0 - 0.85, hz];
      b.box(0.13, H, 0.13, WOOD, S.wood, X0 - 0.1, 0, hz); b.box(1.15, 0.1, 0.1, WOOD, S.wood, X0 - 0.5, H - 0.25, hz); b.add(new THREE.BoxGeometry(1.25, 0.07, 0.07), WOOD, S.wood, X0 - 0.52, H - 0.72, hz, 0, 0, 0.82); b.cyl(0.09, 0.09, 0.07, 0x2c2a28, S.plain, X0 - 0.85, H - 0.42, hz, 8);
      s.pole = mesh(b); s.pole.visible = false;
      const r = new Builder(); r.box(0.025, 1, 0.025, 0xb8a888, S.cloth, 0, 0, 0); s.rope = mesh(r); s.rope.castShadow = false; s.rope.position.set(X0 - 0.85, 0, hz); s.rope.visible = false;
      const l = new Builder(); for (let i = 0; i < 4; i++) l.box(1.5, 0.11, 0.11, i % 2 ? 0x8a6c44 : 0x7a5e3a, S.wood, 0, Math.floor(i / 2) * 0.12, (i % 2) * 0.13 - 0.06, Math.PI / 2); l.box(0.03, 0.34, 0.03, 0xb8a888, S.cloth, 0, 0.22, 0.45); l.box(0.03, 0.34, 0.03, 0xb8a888, S.cloth, 0, 0.22, -0.45);
      s.load = mesh(l); s.load.position.set(X0 - 0.85, 0.05, hz); s.load.visible = false; }
  }
  // the scaffold, to n lifts
  siteScaf(s, n) {
    if (s.scaf) { s.g.remove(s.scaf); s.scaf.geometry.dispose(); s.scaf = null; } s.n = n; if (n <= 0) return;
    const LIFT = 1.95, M = 0.75, X0 = s.x0 - M, X1 = s.x1 + M, Z0 = s.z0 - M, Z1 = s.z1 + M, WOOD = 0x6e5536, PALE = 0xa58f66, b = new Builder(), top = n * LIFT;
    const sides = [[X0, Z1, X1, Z1, 0, -1], [X1, Z1, X1, Z0, -1, 0], [X1, Z0, X0, Z0, 0, 1], [X0, Z0, X0, Z1, 1, 0]];        // (each with the way in to the wall)
    sides.forEach(([ax, az, bx, bz, ix, iz], si) => {
      const len = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(len / 2.3)), ry = Math.atan2(-(bz - az), bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      for (let i = 0; i < k; i++) { const f = i / k, x = ax + (bx - ax) * f, z = az + (bz - az) * f; b.box(0.1, top + 1.15 + ((i * 7 + si * 3) % 4) * 0.12, 0.1, (i + si) % 3 ? WOOD : 0x7a6040, S.wood, x, 0, z); for (let l = 1; l <= n; l++) b.box(0.07, 0.07, M + 0.1, WOOD, S.wood, x + ix * M / 2, l * LIFT - 0.09, z + iz * M / 2, ix ? Math.PI / 2 : 0); }
      for (let l = 1; l <= n; l++) { b.box(len + 0.3, 0.08, 0.08, WOOD, S.wood, mx, l * LIFT - 0.17, mz, ry); const boards = l === n ? 3 : (l + si) % 2 ? 1 : 0; for (let q = 0; q < boards; q++) b.box(len - 0.1, 0.04, 0.2, q % 2 ? PALE : 0x97825c, S.wood, mx + ix * (0.14 + q * 0.22), l * LIFT - 0.01 + q * 0.002, mz + iz * (0.14 + q * 0.22), ry); }
      b.box(len + 0.2, 0.06, 0.06, WOOD, S.wood, mx, top + 0.95, mz, ry);
      for (let l = 0; l < n; l++) { const dl = Math.min(len, 3.4), an = Math.atan2(LIFT, dl) * ((l + si) % 2 ? 1 : -1), c0 = (l % Math.max(1, k)) / k + 0.5 / k, x = ax + (bx - ax) * Math.min(0.8, Math.max(0.2, c0)), z = az + (bz - az) * Math.min(0.8, Math.max(0.2, c0)); b.add(new THREE.BoxGeometry(Math.hypot(dl, LIFT), 0.05, 0.05), 0x7a6040, S.wood, x - ix * 0.07, l * LIFT + LIFT / 2 - 0.1, z - iz * 0.07, ry, 0, an); }
    });
    // ladders up the front, lift to lift
    for (let l = 0; l < n; l++) { const x = s.x0 + 0.7 + (l % 2) * 1.1, z = Z1 + 0.08, lean = 0.42, len = Math.hypot(LIFT + 0.5, lean + 0.5); for (const q of [-0.2, 0.2]) b.add(new THREE.BoxGeometry(0.05, len, 0.05).translate(0, len / 2, 0), PALE, S.wood, x + q, l * LIFT, z + 0.55, 0, -0.36, 0); for (let r = 1; r < 8; r++) { const f = r / 8; b.box(0.4, 0.035, 0.035, PALE, S.wood, x, l * LIFT + f * (LIFT + 0.4), z + 0.55 - f * (len * Math.sin(0.36))); } }
    const m = s.scaf = new THREE.Mesh(b.done(), this.mat); m.castShadow = m.receiveShadow = true; s.g.add(m);
  }
  // every frame: how far each has got, and the men at it
  building(day, dt, man, ground) {
    const S_ = this.sites; if (!S_ || !S_.size) { this.crewT = this.workT; return; }
    const t = this.workT, dA = Math.max(0, Math.min(0.5, t - (this.crewT ?? t))), thin = Math.min(1, 1.5 / (this.workRate || 1)); this.crewT = t; const LIFT = 1.95, M = 0.75, snd = this.siteSnd ||= [], v = this.view, at = this.sbW ||= new V3(), up = this.sbU ||= new V3(0, 1, 0);
    const touched = new Set(), work = day > 0.1 && day < 0.66;
    for (const s of S_.values()) {
      const c0 = s.cut; this.siteCut(s); const e = s.e, k = s.k, maxL = Math.max(1, Math.ceil((s.H * 0.72) / LIFT));
      if (c0 !== s.cut) for (const im of this.inst.values()) { const rs = im.userData.rise; if (!rs || !rs.length) continue; const ab = im.geometry.attributes.aBuild; for (const [i, st] of rs) if (st === s) { ab.setX(i, s.cut); touched.add(ab); } }
      const want = e <= 0 || k >= 0.985 ? 0 : k > 0.9 ? Math.max(0, Math.ceil(maxL * (0.985 - k) / 0.085)) : Math.min(maxL, Math.max(1, Math.ceil((s.cut + s.B * 0.55 - s.y) / LIFT)));
      if (want !== s.n) { const was = s.n; this.siteScaf(s, want); if (was > want && was > 0) snd.push(["timberFall", 0.22, s]); }
      s.pegs.visible = e < 0.1; s.stock.visible = k < 0.9; s.stock.scale.y = 1 - 0.7 * e; s.pole.visible = s.rope.visible = s.load.visible = s.n > 0 && k < 0.9;
      if (k >= 0.9 && !s.topped) { s.topped = true; snd.push(["cheer", 0.5, s]); if (s.o.top) { const b = new Builder(); b.add(new THREE.ConeGeometry(0.34, 0.95, 7).translate(0, 0.7, 0), 0x2f5a30, S.leaf, 0, 0, 0); b.box(0.05, 0.3, 0.05, 0x5a4630, S.wood, 0, 0, 0); for (const [c, a] of [[0xb03030, 0], [0xe8e0d0, 2.1], [0x2f4f9a, 4.2]]) b.box(0.05, 0.5, 0.012, c, S.cloth, Math.sin(a) * 0.22, 0.25, Math.cos(a) * 0.22, a); const m = s.bough = new THREE.Mesh(b.done(), this.mat); m.castShadow = true; at.copy(s.o.top).sub(s.g.position).applyAxisAngle(up, -s.a); m.position.copy(at); s.g.add(m); } }
      if (s.bough) s.bough.rotation.z = Math.sin(t * 1.7 + s.cx) * 0.05;
      // on the drawing board: the plan is shown whole, the works stand as a ghost about it and the men stand down
      { const ed = !!s.o.draft; if (ed || s.ed) { const fade = this.matFade ||= Object.assign(townMaterial(), { transparent: true, opacity: 0.3, depthWrite: false }); s.g.traverse(q => { if (q.isMesh) { q.material = ed ? fade : this.mat; q.castShadow = !ed; } }); s.ed = ed; } if (ed) continue; }
      // the men
      const N = s.crewN ||= Math.min(7, Math.max(3, 2 + Math.round((s.x1 - s.x0 + s.z1 - s.z0) / 7))), men = s.men ||= Array.from({ length: 7 }, (_, i) => ({ id: 900000 + s.o.id * 8 + i, v: ((s.o.id * 0.618 + i * 0.377) % 1), w: 0, x: 0 }));
      const W = (lx, lz) => { at.set(lx, 0, lz).applyAxisAngle(up, s.a); return [s.cx + at.x, s.cz + at.z]; }, plat = s.n > 0 ? s.y + s.n * LIFT + 0.06 : null;
      const near = () => { const d = Math.hypot(s.cx - v.x, s.cz - v.z); return Math.max(0, 1 - d / (60 + v.dist * 0.35)) * Math.max(0.15, Math.min(1, 1.5 - v.dist / 190)); };
      const put = (p, lx, lz, face, step, y = null) => { const [wx, wz] = W(lx, lz), wy = y ?? ground(wx, wz); return man(p, wx, wy, wz, face + s.a, step) ? [wx, wy, wz] : null; };
      const toil = (p, lx, lz, face, name, y = null) => { const L = LEN[name] || 1.5, tt = t + p.v * 11, ph = ((tt / L) % 1 + 1) % 1, here = put(p, lx, lz, face, act(name, tt), y), h = HIT[name] ?? 0.5, since = ((ph - h) % 1 + 1) % 1 * L;
        if (since < dA && SFX[name] && Math.random() < thin) { const [wx, wz] = W(lx, lz), wy = y ?? s.y, [k2, vol] = SFX[name], f = face + s.a; snd.push([k2, vol * (0.75 + Math.random() * 0.4), s]); if (here) this.puff(wx + Math.sin(f) * 0.55, wy + (name === "Dig" ? 0.15 : 1.05), wz + Math.cos(f) * 0.55, name === "Saw" ? { s: 0.7, a: 0.35, life: 0.8, vy: -0.4 } : name === "Dig" ? { s: 1.1, a: 0.4, life: 0.7, dark: 1 } : { s: 0.8, a: 0.22, life: 0.6 }); }
        if (here && name === "Hammer" && HAND.Hammer) this.mallet(here, face + s.a, ph); return here; };
      const stroll = (p, a, b, f, y = null) => put(p, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1]), (t * 1.3 + p.v) % 1, y);
      if (!work) { s.load.position.y = 0.05; s.rope.scale.y = Math.max(0.1, s.hoistH - 0.45); s.rope.position.y = 0.3; continue; }
      const X0 = s.x0 - M, X1 = s.x1 + M, Z0 = s.z0 - M, Z1 = s.z1 + M, front = Z1 + 0.55;
      if (k >= 0.9) {                                   // done but for striking the scaffold: the men stand back and look at it
        const cx = (s.x0 + s.x1) / 2; put(men[0], cx - 0.4, front + 1.5, Math.PI, act("Point", t + 3)); for (let i = 1; i < N; i++) { const a = i * 1.9, lx = cx + Math.sin(a) * 1.3 + 0.6, lz = front + 1.7 + Math.cos(a) * 0.7; if (i <= 2 && s.n > 0) toil(men[i], i === 1 ? X0 - 0.35 : X1 + 0.35, s.z1 - 0.5, i === 1 ? Math.PI / 2 : -Math.PI / 2, "Reach"); else put(men[i], lx, lz, Math.PI + Math.sin(a) * 0.5, act(i % 2 ? "Talk" : "ArmsCrossed", t + i * 3)); } continue; }
      if (e <= 0 || s.n <= 0) {                          // the ground: two men dig the trenches, working along the line; one fetches, one stands over the plan
        const per = [[s.x0, s.z1], [s.x1, s.z1], [s.x1, s.z0], [s.x0, s.z0]];
        for (let i = 0; i < Math.min(N - 1, 3); i++) { const u = t / 9 + i * 1.37 + men[i].v, seg = Math.floor(u) % 4, f = u % 1, a = per[seg], b = per[(seg + 1) % 4], g = 0.25 + ((Math.floor(u / 4) * 0.31 + i * 0.2) % 0.5), sp = [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g], nx = per[(seg + 1) % 4], nb = per[(seg + 2) % 4], sp2 = [nx[0] + (nb[0] - nx[0]) * g, nx[1] + (nb[1] - nx[1]) * g];
          if (f < 0.8) toil(men[i], sp[0], sp[1], Math.atan2((s.x0 + s.x1) / 2 - sp[0], (s.z0 + s.z1) / 2 - sp[1]) + Math.PI, "Dig"); else stroll(men[i], sp, sp2, (f - 0.8) / 0.2); }
        put(men[N - 1], (s.x0 + s.x1) / 2 + 0.8, front + 1.2, Math.PI + 0.3, act("Point", t)); continue; }
      // the hoist, and the man who feeds it: he walks a load from the stack, makes it fast, hauls it up, and goes back for another
      { const p = men[0], u = ((t / 18 + p.v) % 1), A = s.stockAt, C = [X0 - 1.35, front + 0.4], D = [s.hoist[0] - 0.55, s.hoist[1]], topY = Math.min(s.n * LIFT + 1.25, s.hoistH - 0.9); let rise = 0;
        if (u < 0.13) stroll(p, A, C, u / 0.13); else if (u < 0.25) stroll(p, C, D, (u - 0.13) / 0.12); else if (u < 0.33) put(p, D[0], D[1], Math.PI / 2, act("Gather", t));
        else if (u < 0.6) { put(p, D[0] - 0.25, D[1] + 0.5, Math.PI / 2 - 0.5, act("Reach", t * 1.4)); const f = (u - 0.33) / 0.27; rise = f * f * (3 - 2 * f); }
        else if (u < 0.72) { put(p, D[0] - 0.25, D[1] + 0.5, Math.PI / 2 - 0.5, act("Hold", t)); rise = 1; }
        else if (u < 0.85) { const f = (u - 0.72) / 0.13; rise = 1 - f * f * (3 - 2 * f); stroll(p, D, C, f); } else if (u < 0.96) stroll(p, C, A, (u - 0.85) / 0.11); else put(p, A[0], A[1], Math.PI, act("Gather", t));
        const ly = 0.05 + rise * topY; s.load.position.y = ly; s.load.visible = u >= 0.25 && u < 0.72; s.rope.position.y = ly + 0.3; s.rope.scale.y = Math.max(0.05, s.hoistH - 0.45 - ly); s.load.rotation.y = Math.sin(t * 0.9) * 0.25 * rise;
        const was = s.hu ?? u; s.hu = u; if (was < 0.33 && u >= 0.33) snd.push(["cartCreak", 0.3, s]); if (was < 0.6 && u >= 0.6) snd.push(["matsDrop", 0.22, s]);
        // the man at the top, who takes it in
        const q = men[1]; if (u > 0.56 && u < 0.74) toil(q, X0 + 0.3, s.hoist[1], -Math.PI / 2, "Gather", plat); else toil(q, X0 + 0.38, s.hoist[1] + 1.1, Math.PI / 2, "Hammer", plat); }
      // the rest along the scaffold, a bay at a time
      { const sides = [[X0 + 0.38, Z1 - 0.38, X1 - 0.38, Z1 - 0.38, Math.PI], [X1 - 0.38, Z1 - 0.38, X1 - 0.38, Z0 + 0.38, -Math.PI / 2], [X1 - 0.38, Z0 + 0.38, X0 + 0.38, Z0 + 0.38, 0]];
        for (let i = 2; i < N; i++) { const p = men[i]; if (i === N - 1 && N >= 4) { const u = (t / 23 + p.v) % 1; if (u < 0.82) toil(p, s.sawAt[0], s.sawAt[1], Math.PI, "Saw"); else put(p, s.sawAt[0], s.sawAt[1], Math.PI, act("ArmsCrossed", t)); continue; }
          const sd = sides[(i - 2) % 3], len = Math.hypot(sd[2] - sd[0], sd[3] - sd[1]), bays = Math.max(1, Math.floor(len / 1.7)), u = t / 13 + p.v * 5, j = Math.floor(u), f = u % 1, bay = n => { const m2 = ((n % (2 * bays)) + 2 * bays) % (2 * bays), b = m2 < bays ? m2 : 2 * bays - 1 - m2, g = (b + 0.5) / bays; return [sd[0] + (sd[2] - sd[0]) * g, sd[1] + (sd[3] - sd[1]) * g]; }, a = bay(j), b = bay(j + 1);
          if (f < 0.8 || (a[0] === b[0] && a[1] === b[1])) toil(p, a[0], a[1], sd[4], (j + i) % 3 ? "Hammer" : "Reach", plat); else stroll(p, a, b, (f - 0.8) / 0.2, plat); } }
    }
    for (const ab of touched) ab.needsUpdate = true;
  }
  // the mallet in a man's hand, swung as his hand swings
  mallet(pos, face, ph) {
    if (!this.mallets) { const b = new Builder(); b.box(0.035, 0.34, 0.035, 0x7a6040, S.wood, 0, -0.04, 0); b.box(0.09, 0.09, 0.2, 0x4a4038, S.wood, 0, 0.26, 0); const m = this.mallets = new THREE.InstancedMesh(b.done(), this.mat, 64); m.count = 0; m.frustumCulled = false; m.castShadow = true; this.scene.add(m); this.malE = new THREE.Euler(0, 0, 0, "YXZ"); this.malQ = new THREE.Quaternion(); this.malM = new THREE.Matrix4(); this.malS = new V3(1, 1, 1); }
    const m = this.mallets; if (m.count >= 64) return; const tr = HAND.Hammer, n = tr.length, x = ph * n, i = Math.floor(x) % n, j = (i + 1) % n, f = x - Math.floor(x), h = [0, 1, 2].map(q => tr[i][q] + (tr[j][q] - tr[i][q]) * f); let lo = 1e9, hi = -1e9; for (const q of tr) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
    const up2 = (h[1] - lo) / Math.max(0.01, hi - lo), s = 1.02, c = Math.cos(face), sn = Math.sin(face); this.sbW.set(pos[0] + (h[0] * c + h[2] * sn) * s, pos[1] + h[1] * s, pos[2] + (-h[0] * sn + h[2] * c) * s);
    m.setMatrixAt(m.count++, this.malM.compose(this.sbW, this.malQ.setFromEuler(this.malE.set(1.5 - up2 * 1.9, face, 0)), this.malS)); m.instanceMatrix.needsUpdate = true;
  }

  growing(dt = 0) {
    if (!this.grow.size) return; const t = new THREE.Matrix4();
    for (const [id, v] of this.grow) { const n = v + dt / 1.6; if (n >= 1) this.grow.set(id, 1); else this.grow.set(id, n); const o = this.sim.b.find(b => b.id === id); if (o && n < 0.8 && Math.random() < dt * 22) this.puff(o.cx + (Math.random() - 0.5) * o.w * 8, o.y + 0.5, o.cz + (Math.random() - 0.5) * o.d * 8, { s: 3.4, a: 0.4 }); }
    for (const [name, im] of this.inst) { if (name === "footing") continue; let ch = false; (im.userData.list || []).forEach(([m, o], i) => { if (!o || !this.grow.has(o.id)) return; const k = this.grow.get(o.id), e = 1 - Math.pow(1 - k, 3); t.copy(m); const s = 0.02 + 0.98 * e; t.elements[4] *= s; t.elements[5] *= s; t.elements[6] *= s; im.setMatrixAt(i, t); ch = true; }); if (ch) im.instanceMatrix.needsUpdate = true; }
    for (const [id, v] of this.grow) if (v >= 1) this.grow.delete(id);
  }

  layCrops(s) { this.crops ||= new Crops(this.scene, U); const f = s.b.filter(o => o.kind === "farm"), key = s.seed + ":" + f.map(o => o.id + "," + o.i + "," + o.j + "," + (o.skew || 0) + "," + (o.fields || []).join("/")).join(); if (key === this.cropKey) return; this.cropKey = key; this.crops.lay(f, this.land); }

  // ---- townsfolk on the streets: each of them somebody (see folk.js), on the way from one place to another
  dress(p) {
    const w = p.w ?? 1; if (p.c && p.cw === w) return p.c; p.cw = w; const h = (n, m) => ((p.id * 0.7548777 + n * 0.5698403) % 1) * m, pickC = (l, n) => new THREE.Color(l[Math.floor(h(n, l.length))]).offsetHSL((h(5 + n, 1) - 0.5) * 0.03, 0, (h(6 + n, 1) - 0.5) * 0.05);
    const men = [[0x5a4a3a, 0x4d4438, 0x5c5648, 0x3f3a34, 0x6a5a44], [0x5b3f2a, 0x3d4a5c, 0x4a5138, 0x7a6448, 0x59465c], [0x6b2f28, 0x2e3f5c, 0x3a4a30, 0x4a3a5c, 0x2e2b2a], [0x7a1f24, 0x1f3a66, 0x2c5230, 0x44286a, 0x8a6a1c]][w], wom = [[0x6a5a4a, 0x5a5548, 0x4a4640, 0x73634e], [0x7d3a38, 0x3f5670, 0x8a6a3a, 0x566348], [0x6a4a66, 0x44525a, 0x7d3a38, 0x3f5670], [0x8a2438, 0x254a7a, 0x5a2a6a, 0x2c6048, 0xa07a20]][w], legs = w === 0 ? [0x4a4034, 0x3e3a34, 0x5a5040] : w === 3 ? [0xd8d0b8, 0x2a2a30, 0xc8b890] : [0x3a2f26, 0x4d4436, 0x2a2a30, 0x6a5c48];
    return p.c = { a: pickC(p.x ? wom : men, 1), b: pickC(p.x ? wom : legs, 2), k: h(7, 1) };
  }
  // what stops the raiders: the first wall, shut gate or building on their road in. They draw up in front of it; nobody walks through a wall
  // ways along the streets for carts and riders to follow: each wanders from one end of town towards another, straight on where it can
  routes(s) {
    const R = rng(977 + s.roads), tiles = []; for (let k = 0; k < N * N; k++) if (s.isRoad(k % N, Math.floor(k / N)) && !s.isWater(k % N, Math.floor(k / N))) tiles.push(k); const out = []; if (tiles.length < 14) return out;
    for (let n = 0; n < 60 && out.length < 18; n++) { let k = tiles[Math.floor(R() * tiles.length)], i = k % N, j = Math.floor(k / N), di = 0, dj = 0; const path = [[tx(i), tz(j)]], seen = new Set([k]);
      for (let q = 0; q < 90; q++) { const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => s.isRoad(i + a, j + b) && !s.isWater(i + a, j + b) && !seen.has(idx(i + a, j + b)) && !s.gates.has(idx(i + a, j + b))); if (!opts.length) break; const on = opts.find(([a, b]) => a === di && b === dj), [a, b] = on && R() < 0.8 ? on : opts[Math.floor(R() * opts.length)]; i += a; j += b; di = a; dj = b; seen.add(idx(i, j)); path.push([tx(i), tz(j)]); }
      if (path.length >= 12) out.push(path); }
    return out.sort((a, b) => b.length - a.length);
  }
  frontOf(s, a, hall, cx, cz) {
    const key = `${s.b.length}|${s.raid?.breach || 0}|${s.gates.size}|${a.toFixed(3)}|${hall.id}`; if (this.frontKey === key) return this.frontV; this.frontKey = key; const dx = Math.cos(a), dz = Math.sin(a); let v = null; this.frontE = 0;
    for (let d = 480; d >= 12 && !v; d -= 3) { const i = Math.floor((cx + dx * d + HALF) / TILE), j = Math.floor((cz + dz * d + HALF) / TILE); if (!inside(i, j)) continue; const o = s.at(i, j), gate = s.raid && s.gates.has(j * N + i); if (o && !this.frontE && o.kind !== "lot") this.frontE = d;
      if (gate || o && o !== hall && o.kind !== "lot" && o.kind !== "rubble" && (o.kind === "wall" || d < 200)) v = { d, i, j, wall: gate || o.kind === "wall" }; }
    return this.frontV = v;
  }
  people(dt, day, pace) {
    const K = this.folk; if (!K) return; K.wet = this.wet || 0; K.step(dt, day, pace); const brol = this.brollies ||= new Brollies(this.scene); brol.start(dt, this.grey || 0, this.sim.year);
    if (!this.crowd) { this.crowd = {}; for (const [k, n] of [["man", 700], ["burgher", 400], ["cavalier", 400], ["hand", 700], ["woman", 800], ["gent", 500], ["lady", 600], ["horse", 110], ["dog", 26], ["man_far", 700], ["burgher_far", 400], ["cavalier_far", 400], ["hand_far", 700], ["woman_far", 800], ["gent_far", 500], ["lady_far", 600], ["man_wee", 2200], ["burgher_wee", 1400], ["cavalier_wee", 1400], ["hand_wee", 2200], ["woman_wee", 2600], ["gent_wee", 1600], ["lady_wee", 2000]]) { this.crowd[k] = new Crowd(FIG[k], n); if (k.endsWith("_far") || k.endsWith("_wee")) this.crowd[k].m.castShadow = false; this.scene.add(this.crowd[k].m); } this.coaches = ["cart", "carriage_1", "carriage_3", "cart_3"].map(nm => { const g = new THREE.BufferGeometry(), src = G[nm]; for (const q in src.attributes) g.setAttribute(q, src.attributes[q]); if (src.index) g.setIndex(src.index); for (const q of ["aWall", "aRoof", "aTrim"]) g.setAttribute(q, new THREE.InstancedBufferAttribute(new Float32Array(24 * 4).fill(1), 4)); const m = new THREE.InstancedMesh(g, this.mat, 24); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.scene.add(m); return m; }); }
    const s = this.sim, C = this.crowd, late = s.age >= 3, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), P = new V3(), coach = [0, 0, 0, 0], seen = this.seen = [];
    const ground = (x, z) => { const i = Math.floor((x + HALF) / TILE), j = Math.floor((z + HALF) / TILE); if (!s.isWater(i, j)) return Math.max(0.2, this.land.height(x, z) + 0.03); const sp = this.span?.get(idx(i, j)); return sp ? 0.85 + sp.y0 + (sp.y1 - sp.y0) * Math.min(1, Math.max(0, ((sp.ew ? x - sp.cx : z - sp.cz) + TILE / 2) / TILE)) : 0.85; };
    const fr = this.fr ||= new THREE.Frustum(), ball = this.frBall ||= new THREE.Sphere(new V3(), 2.5); fr.setFromProjectionMatrix((this.frM ||= new THREE.Matrix4()).multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    const stand = (p, x, z, a, step, out = 0) => { ball.center.set(x, ground(x, z) + 1, z); if (!fr.intersectsSphere(ball)) return; const d = this.dress(p), age = K.age(p), size = age < 14 ? 0.52 + age * 0.034 : 0.96 + d.k * 0.09, y = ground(x, z) + (this.liftY || 0) + (step <= SIT0 && step > SIT0 - 1 ? 0.48 - 0.84 * size * 1.06 : 0), w = p.w ?? 1, kind = p.x ? (w === 3 || w === 2 && late ? "lady" : "woman") : w >= 2 && age > 15 ? (late ? "gent" : s.year < 1700 ? "cavalier" : "burgher") : late ? "hand" : "man"; sc.setScalar(size * 1.06); m.compose(P.set(x, y, z), q.setFromAxisAngle(up, a), sc); const cp = this.cam.position, fa = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2; if (out && age > 13) { const v = brol.open(p); if (v > 0) { brol.add(p, m, step, v, fa < 3600); step = brol.step(step); } } C[fa > 12100 ? kind + "_wee" : fa > 3600 ? kind + "_far" : kind].add(m, step, d.a, d.b); seen.push([p, x, y + 0.9, z]); };
    { if (this.mallets) this.mallets.count = 0; const man = (p, x, y, z, a, step) => { ball.center.set(x, y + 1, z); if (!fr.intersectsSphere(ball)) return false; const d = this.dress(p), cp = this.cam.position, fa = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2, kind = late ? "hand" : "man"; sc.setScalar((0.96 + d.k * 0.09) * 1.06); m.compose(P.set(x, y, z), q.setFromAxisAngle(up, a), sc); C[fa > 12100 ? kind + "_wee" : fa > 3600 ? kind + "_far" : kind].add(m, step, d.a, d.b); return true; }; this.building(day, dt, man, ground);
      // rubble being cleared: four men at it with picks and shovels, and the dust of it
      for (const o of s.b) { if (!o.sweep || o.cx == null) continue; const T = this.workT, r = Math.max(o.w, o.d) * 2.6; for (let k = 0; k < 3 + o.w * o.d; k++) { const a = k * 2.4 + o.id, x = o.cx + Math.cos(a) * r * (0.55 + (k % 3) * 0.2), z = o.cz + Math.sin(a) * r * (0.55 + (k % 3) * 0.2); man({ id: 950000 + o.id * 8 + k, v: (k * 0.377 + o.id * 0.618) % 1, w: 0, x: 0 }, x, ground(x, z), z, Math.atan2(o.cx - x, o.cz - z), day > 0.08 && day < 0.7 ? act(k % 3 === 0 ? "Gather" : k % 3 === 1 ? "Dig" : "Reach", T + k * 1.7) : act("ArmsCrossed", T + k)); } if (dt && Math.random() < dt * 2.5) this.puff(o.cx + (Math.random() - 0.5) * r * 2, o.y + 0.6, o.cz + (Math.random() - 0.5) * r * 2, { s: 2.6, a: 0.3, life: 1.6 }); if (dt && Math.random() < dt * 0.5) (this.siteSnd ||= []).push(["dig", 0.3, { cx: o.cx, cz: o.cz }]); } }
    const stillAct = (t, p) => { const L = STILL[t.to.kind], n = L && L[(p.id + Math.floor(this.workT / 7 + p.v * 9)) % L.length]; return n ? act(n, this.workT + p.v * 7) : -1; };
    const hc = (this.horseC ||= [0xffffff, 0x9a8272, 0xd8c8b8, 0x6b5a50].map(v => new THREE.Color(v)));
    // a cart or a coach and whatever draws it; step < 0 is standing
    const eul = (this.eul ||= new THREE.Euler(0, 0, 0, "YXZ")), qr = (this.qr ||= new THREE.Quaternion());
    const wagon = (v, p, x, z, a, step, roll = 0) => { if (coach[v] >= 24) return; const i = coach[v]++, M = this.coaches[v]; q.setFromAxisAngle(up, a); m.compose(P.set(x, ground(x, z), z), roll ? qr.setFromEuler(eul.set(0, a, roll)) : q, sc.setScalar(0.94)); M.setMatrixAt(i, m); const c = this.tint.set([0x4a1f1c, 0x1f2f3f, 0x24382a, 0x2b2320, 0x5c4a24][p % 5]); M.geometry.attributes.aTrim.setXYZW(i, c.r, c.g, c.b, v % 3 ? 0 : 1); for (const u of v % 3 ? [-0.5, 0.5] : [0]) { const hx = x + Math.cos(a) * u + Math.sin(a) * 3.05, hz = z - Math.sin(a) * u + Math.cos(a) * 3.05; m.compose(P.set(hx, ground(hx, hz), hz), q, sc.setScalar(0.82)); C.horse.add(m, step < 0 ? (roll ? (U.uTime.value * 0.35 + u) % 0.12 : -1) : step + (u > 0 ? 0.36 : 0), hc[(p >> 1) % 4], hc[0]); }  const st = v % 3 ? [1.2, 0.99] : [0.96, 0.73]; m.compose(P.set(x + Math.sin(a) * st[1], ground(x, z) + st[0], z + Math.cos(a) * st[1]), q, sc.setScalar(0.95)); C[v % 3 && late ? "gent" : v % 3 ? "burgher" : late ? "hand" : "man"].add(m, act("Sit", 0), this.tint.set(v % 3 ? 0x2a2a30 : [0x5a4a38, 0x4a4438, 0x62513c][p % 3]), hc[3]); };
    // up over the side: f runs 0 on the ground beside it to 1 aboard
    // up over the side in three movements: a stride to the step, a hand to the rail and up, then round and down on to the seat. f runs 0 on the ground beside it to 1 aboard
    const climb = (p, x, z, a, f) => { const d = this.dress(p), w = p.w ?? 1, kind = p.x ? (w === 3 || w === 2 && late ? "lady" : "woman") : w >= 2 ? (late ? "gent" : s.year < 1700 ? "cavalier" : "burgher") : late ? "hand" : "man", sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, T = U.uTime.value;
      const near = sm(0, 0.32, f), up1 = sm(0.3, 0.68, f), sit = sm(0.66, 1, f), side = 2.1 - 1.0 * near - 0.4 * up1 - 0.7 * sit, back = 0.7 * sit, cs = Math.cos(a), sn = Math.sin(a), gy = ground(x, z);
      sc.setScalar(1 - sit * 0.1); m.compose(P.set(x - cs * side - sn * back, gy + up1 * 0.78 + Math.sin(up1 * Math.PI) * 0.16 - sit * 0.16, z + sn * side - cs * back), q.setFromAxisAngle(up, a + Math.PI / 2 * (1 - sit)), sc);
      C[kind].add(m, f < 0.32 ? near * 1.2 : f < 0.7 ? act("Reach", T + p.v * 3) : act("Sit", 0), d.a, d.b); };
    const ride = (p, x, z, a) => { const d = this.dress(p); sc.setScalar(0.9); m.compose(P.set(x - Math.sin(a) * 0.55, ground(x, z) + 0.62, z - Math.cos(a) * 0.55), q.setFromAxisAngle(up, a + Math.PI), sc); C[p.x ? "woman" : "man"].add(m, act("Sit", 0), d.a, d.b); };
    // through traffic: carts, coaches and riders who are simply on their way along the streets. More of them as the town grows, and by the age of steam the streets are full of wheels
    if (!s.raid && s.roads > 14 && day > 0.05 && day < 0.82 && K.all?.length) { const key = s.roads + ":" + s.gates.size; if (this.trafKey !== key || this.trafSim !== s) { this.trafKey = key; this.trafSim = s; this.traf = this.routes(s); }
      const n = Math.min(this.traf.length, Math.round(Math.min(18, 1 + s.pop / 40 + (s.age - 1) * 2.5))), T = this.workT;
      for (let k = 0; k < n; k++) { const R = this.traf[k], rider = k % 3 === 0, sp = rider ? 8.5 : 5.6 + (k % 4) * 0.5, L = (R.length - 1) * TILE, d0 = (T * sp + k * 53.7) % (2 * L), back = d0 > L, d = back ? 2 * L - d0 : d0, n0 = Math.min(R.length - 2, Math.floor(d / TILE)), f = d / TILE - n0, a = R[n0], b = R[n0 + 1];
        let ex = b[0] - a[0], ez = b[1] - a[1]; if (back) { ex = -ex; ez = -ez; } const hd = Math.atan2(ex, ez), el = Math.hypot(ex, ez) || 1, lx = ez / el * -1.7, lz = ex / el * 1.7, x = a[0] + (b[0] - a[0]) * f + lx, z = a[1] + (b[1] - a[1]) * f + lz, walked = T * sp;
        if (!rider) { wagon(k % 3 === 1 ? (late ? 2 : 1) : late ? 3 : 0, k * 3 + 1, x, z, hd, walked / 3.1); continue; }
        q.setFromAxisAngle(up, hd); m.compose(P.set(x, ground(x, z), z), q, sc.setScalar(0.86)); C.horse.add(m, walked / 3.1, hc[k % 4], hc[0]);
        m.compose(P.set(x, ground(x, z) + 0.84, z), q, sc.setScalar(0.95)); C[late ? "gent" : k % 2 ? "burgher" : "man"].add(m, act("Sit", 0), this.tint.set([0x2a2a30, 0x4a2a22, 0x25323f, 0x5a4a38][k % 4]), hc[3]); } }
    // the horse cars, two horses to each and a driver on the front step
    this.under?.tick(dt, (x, z, a, step, k) => { q.setFromAxisAngle(up, a); m.compose(P.set(x, ground(x, z), z), q, sc.setScalar(0.84)); C.horse.add(m, step, hc[k % 4], hc[0]); }, (x, y, z, a, k) => { m.compose(P.set(x, y, z), q.setFromAxisAngle(up, a), sc.setScalar(0.92)); C[k > 4 ? "gent" : "hand"].add(m, act("Idle", U.uTime.value + k), this.tint.set(0x20242c), hc[3]); }, !!s.raid);
    if (!s.raid) for (const q0 of K.parked) if (!K.trips.some(t => t.ride && t.leg === 1 && Math.abs(t.x - q0.x) < 6 && Math.abs(t.z - q0.z) < 6)) wagon(q0.v === 2 ? (late ? 2 : 1) : late ? 3 : 0, q0.id, q0.x, q0.z, q0.a, -1);
    // doors: the leaf swings out for whoever is coming or going and falls to behind them
    if (!this.leaves) { this.leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 1.86, 0.07), new THREE.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.85 }), 48); this.leaves.frustumCulled = false; this.leaves.castShadow = true; this.scene.add(this.leaves); }
    let nLeaf = 0; const leafAt = new Map(), swing = (o, open) => { if (!o || open <= 0.02) return; leafAt.set(o, Math.max(leafAt.get(o) || 0, open)); };
    for (const t of s.raid ? [] : K.trips) { if (t.still || !t.from) continue; const n = t.pts.length, sm1 = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
      if (t.pts.sa || t.ride) { if (t.k === 0) swing(t.from, sm1(0.25 + t.u * 1.6)); else if (t.k === 1) swing(t.from, 1 - sm1(t.u / 1.3)); }
      if (t.pts.sb || t.ride) { if (t.k === n - 2) swing(t.to, t.pause > 0 ? sm1(1 - t.pause / 0.7) : 1); } }
    for (const [o, open] of leafAt) { if (nLeaf >= 48) break; const s0 = K.sill(o, 0), s1 = s0 && K.sill(o, -1); if (!s0) continue; const fx = s1[0] - s0[0], fz = s1[1] - s0[1], tgx = fz, tgz = -fx, th = open * 1.85, dx = -tgx * Math.cos(th) + fx * Math.sin(th), dz = -tgz * Math.cos(th) + fz * Math.sin(th), hx = s0[0] + tgx * 0.42 + fx * 0.06, hz = s0[1] + tgz * 0.42 + fz * 0.06;
      m.compose(P.set(hx + dx * 0.42, ground(s1[0], s1[1]) + 1.05, hz + dz * 0.42), q.setFromAxisAngle(up, Math.atan2(-dz, dx)), sc.setScalar(1)); this.leaves.setMatrixAt(nLeaf++, m); }
    this.leaves.count = nLeaf; this.leaves.instanceMatrix.needsUpdate = true;
    for (const t of s.raid ? [] : K.trips) {
      const p = t.p; if (t.ride) {
        const v = t.ride === 2 ? (late ? 2 : 1) : late ? 3 : 0, f = t.pause > 0 ? 1 - t.pause / BOARD : 1;
        if (t.leg < 2) { const go = t.leg === 1 && !(t.pause > 0), x = t.leg ? t.x : t.pts[1][0], z = t.leg ? t.z : t.pts[1][1], a = go ? t.a : t.leg ? t.a ?? t.va : t.va; wagon(v, p.id, x, z, a, go ? t.walked / 3.1 : -1, t.pause > 0 ? -Math.sin(Math.min(1, Math.max(0, (f - 0.3) / 0.7)) * Math.PI) * 0.045 * (1 + 0.5 * Math.sin(f * 19)) : 0);
          if (t.leg === 1) { if (f < 1) climb(p, x, z, a, f); else if (v === 0) ride(p, x, z, a); seen.push([p, x, ground(x, z) + 1.6, z]); continue; } }
        else if (f < 1) { climb(p, t.pts.at(-2)[0], t.pts.at(-2)[1], t.a, 1 - f); continue; }
      }
      if (t.sit && t.still) { const d = this.dress(p), w = p.w ?? 1, age = K.age(p), kind = p.x ? (w === 3 || w === 2 && late ? "lady" : "woman") : w >= 2 && age > 15 ? (late ? "gent" : s.year < 1700 ? "cavalier" : "burgher") : late ? "hand" : "man", gy = ground(t.x, t.z); const sz = age < 14 ? 0.6 + age * 0.03 : 1; sc.setScalar(sz); const fw = 0.36 * sz, ta = t.a || 0;      // (the sitting figure is modelled with its hips a third of a metre behind where it stands: brought forward, so that it is on the bench and not behind it)
        m.compose(P.set(t.x + Math.sin(ta) * fw, gy + 0.48 - 0.84 * sz, t.z + Math.cos(ta) * fw), q.setFromAxisAngle(up, ta), sc); C[kind].add(m, act("Sit", 0), d.a, d.b); seen.push([p, t.x, gy + 1.2, t.z]); continue; }
      stand(p, t.x, t.z, t.a || 0, t.pause > 0 && t.knock && !t.ride ? act("Reach", U.uTime.value * 1.4 + p.v * 5) : t.chat > 0 ? act("Talk", U.uTime.value + p.v * 7) : t.still ? stillAct(t, p) : K.age(p) > 4 && K.age(p) < 13 ? act("Run", t.walked / 1.9 * LEN.Run) : t.walked / (1.55 * (K.age(p) < 14 ? 0.7 : 1)), 1);
      // one in nineteen keeps a dog, and it keeps to his heel
      if (p.id % 19 === 4 && K.age(p) > 15 && C.dog.n < 24) { const a = t.a || 0, halt = t.chat > 0 || t.still, bx = halt ? 0.2 : 0.95, sx = 0.6, dx = t.x - Math.sin(a) * bx + Math.cos(a) * sx, dz = t.z - Math.cos(a) * bx - Math.sin(a) * sx; m.compose(P.set(dx, ground(dx, dz), dz), q.setFromAxisAngle(up, a + (halt ? 0.5 : 0)), sc.setScalar(0.9 + (p.id % 5) * 0.04)); C.dog.add(m, halt ? -1 : t.walked / 1.1, DOGS[p.id % 4], DOGS[4]); }
    }
    // hands in the fields while it's light
    // a horse in every farmyard, by the barn door; it shifts its feet and looks about
    { let nH = 0; const hcs = [0x5a3a22, 0x3a2a1e, 0x7a5a3a, 0x8a8478].map(c => new THREE.Color(c)); for (const o of s.b) { if (o.kind !== "farm" || o.cx == null || nH >= 10 || day > 0.72 || day < 0.05 || s.season === 6) continue; nH++; const a = turnOf(o), w = U.uTime.value * 0.07 + o.i * 1.7, lx = 5.6 + Math.sin(w) * 1.3, lz = -4.6 + Math.cos(w * 0.6) * 0.35, x = o.cx + lx * Math.cos(a) + lz * Math.sin(a), z = o.cz - lx * Math.sin(a) + lz * Math.cos(a), moving = Math.abs(Math.cos(w)) > 0.55;
        m.compose(P.set(x, ground(x, z), z), q.setFromAxisAngle(up, a + (Math.cos(w) > 0 ? Math.PI / 2 : -Math.PI / 2)), sc.setScalar(0.82)); C.horse.add(m, moving ? lx / 2 : -1, hcs[(o.i * 3 + o.j) % 4], hcs[1]); } }
    // the rick in every farmyard: built up through the harvest, eaten down by spring
    const ROT = (o, lx, lz) => { const a = turnOf(o); return [o.cx + lx * Math.cos(a) + lz * Math.sin(a), o.cz - lx * Math.sin(a) + lz * Math.cos(a)]; };
    const pool = (key, shape, n) => { if (!this[key]) { const g = new THREE.BufferGeometry(), src = G[shape]; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); if (src.index) g.setIndex(src.index); for (const k of ["aWall", "aRoof", "aTrim"]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4)); const im = this[key] = new THREE.InstancedMesh(g, this.mat, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; this.scene.add(im); } return this[key]; };
    const ricks = pool("rickM", "rick", 40), sheaves = pool("sheafM", "sheaf", 40), rickAt = o => { const a = turnOf(o), lx = -9.6, lz = -2.6; return [o.cx + lx * Math.cos(a) + lz * Math.sin(a), o.cz - lx * Math.sin(a) + lz * Math.cos(a)]; }; let nR = 0, nS = 0;
    // the graves in each cemetery: a stone for everyone laid there, row on row either side of the walk
    { const gm = pool("graveM", "grave", 360); let nG = 0; for (const o of s.b) { if (o.kind !== "cemetery" || o.cx == null || o.rise || !o.graves) continue; const a = turnOf(o); let k = 0, show = o.graves <= 40 ? o.graves : Math.ceil(40 + (o.graves - 40) / 1460 * 40); for (let c = 0; c < 10 && k < show; c++) for (let r = 0; r < 9 && k < show; r++) { const lx = (c % 2 ? -1 : 1) * (1.9 + Math.floor(c / 2) * 1.3), lz = -6.4 + r * 1.55; if (Math.abs(lx) < 2.6 && lz < -1.4 || Math.abs(lx) > 5.6 && lz > 5 || nG >= 360) continue; k++; const [x, z] = ROT(o, lx, lz), h = hash(o.i * 7 + c, o.j * 5 + r, 3); m.compose(P.set(x, ground(x, z), z), q.setFromAxisAngle(up, a + (h - 0.5) * 0.24), sc.set(0.9 + h * 0.25, 0.8 + hash(c, r, o.id) * 0.5, 1)); gm.setMatrixAt(nG++, m); } } gm.count = nG; gm.instanceMatrix.needsUpdate = true; }
    { const full = s.season === 4 ? Math.min(1, U.uReap.value * 1.15) : s.season === 5 || s.season === 6 ? 1 : s.season === 0 ? 0.65 : s.season === 1 ? 0.35 : 0; if (full > 0.04) for (const o of s.b) if (o.kind === "farm" && o.cx != null && nR < 40) { const [x, z] = rickAt(o), k = 0.35 + 0.65 * full; m.compose(P.set(x, ground(x, z), z), q.setFromAxisAngle(up, o.i), sc.set(0.6 + 0.4 * full, k, 0.6 + 0.4 * full)); ricks.setMatrixAt(nR++, m); } }
    if (!s.raid && day > 0.1 && day < 0.62) { const at = {}; for (const p of this.hands(K)) { const o = K.at.get(p.j); if (!o || o.kind === "farm" && s.season === 6) continue; const n = at[o.id] = (at[o.id] || 0) + 1; if (n > 5) continue; const row = s.season === 4 ? U.uReap.value * 2.5 + 0.02 : (p.v * 2.3 + n * 0.37) % 2.3, x0 = (o.i + 0.3 + Math.min(2.45, row)) * TILE - HALF + (n % 2) * 0.7, w = this.workT * 0.16 + p.v * 9, hoe = s.season !== 4 && s.season > 1 && n % 2 === 0, g = hoe ? (p.v * 7.3) % 1 : Math.abs((w / 3.1) % 2 - 1), z0 = (o.j + 1.35 + (s.season === 4 ? n * 0.27 : g * 1.35)) * TILE - HALF; if (o.kind !== "farm") continue; const [x, z] = spin(o, x0, z0); if (o.kind !== "farm") { if (n > 2) continue; const [fx, fz] = D4[o.rot], cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, hp = (Math.abs(fz) * o.w + Math.abs(fx) * o.d) * TILE / 2 + 1.1, al = (n === 1 ? -1 : 1) * 1.3; let spot = null; for (const sg of [1, -1]) { const wx = cx + fz * hp * sg + fx * al, wz = cz - fx * hp * sg + fz * al, ti = Math.floor((wx + HALF) / TILE), tj = Math.floor((wz + HALF) / TILE); if (inside(ti, tj) && !s.grid[idx(ti, tj)] && !s.isWater(ti, tj)) { spot = [wx, wz, sg]; break; } } if (!spot) continue; stand(p, spot[0], spot[1], Math.atan2(-fz * spot[2], fx * spot[2]), act({ woodcutter: n === 1 ? "Chop" : "Saw", workshop: n === 1 ? "Hammer" : "Saw", brickworks: n === 1 ? "Dig" : "Gather", mill: n === 1 ? "Gather" : "Hold", gasworks: "Dig", factory: n === 1 ? "Dig" : "Hold" }[o.kind], this.workT + p.v * 5)); continue; }
      // at harvest two of the hands carry the sheaves in to the rick and pitch them up
      if (s.season === 4 && (n === 3 || n === 5) && o.cx != null) { const [rx, rz] = rickAt(o), u = (this.workT * 0.04 + p.v) % 1, f = u < 0.45 ? u / 0.45 : u < 0.56 ? 1 : 1 - (u - 0.56) / 0.44, tx = rx + (x > rx ? 2.4 : -2.4), hx = x + (tx - x) * f, hz = z + (rz - z) * f, hd = Math.atan2(tx - x, rz - z) + (u >= 0.56 ? Math.PI : 0);
        if (u >= 0.45 && u < 0.56) stand(p, hx, hz, Math.atan2(rx - hx, rz - hz), act("Reach", this.workT + p.v * 5)); else { stand(p, hx, hz, hd, this.workT * 0.9 + p.v * 4); if (u < 0.45 && nS < 40) { m.compose(P.set(hx, ground(hx, hz) + 1.52, hz), q.setFromAxisAngle(up, hd), sc.setScalar(1)); sheaves.setMatrixAt(nS++, m); } } continue; }
      stand(p, x, z, s.season === 4 ? Math.PI / 2 : (w / 3.1) % 2 < 1 ? Math.PI : 0, s.season === 4 ? act(n % 3 === 2 ? "Gather" : "Reap", this.workT + p.v * 5) : s.season <= 1 ? act("Sow", this.workT + p.v * 5) : hoe ? act("Dig", this.workT + p.v * 5) : w * 0.8); } }
    ricks.count = nR; ricks.instanceMatrix.needsUpdate = true; sheaves.count = nS; sheaves.instanceMatrix.needsUpdate = true;
    // people at home find something to do outside it: the bench, the woodpile, the flowers, the water butt
    // thieves after dark, where anyone can see them: up to the house, at the shutter, in, and away with what they found;
    // or, in reach of a watch house, the watchman out after them, and sometimes a hand on the collar
    if (day > 0.86 && K.all?.length) { const t = (day - 0.86) / 0.14, base = K.all.find(p => !p.x && K.age(p) > 18 && K.age(p) < 50) || K.all[0], T = U.uTime.value;
      this.rogue ||= { a: new THREE.Color(0x2b2622), b: new THREE.Color(0x231f1c), k: 0.4 }; this.beadle ||= { a: new THREE.Color(0x27384f), b: new THREE.Color(0x2a2a30), k: 0.6 };
      const show = (id, c, x, z, a, step) => { const f = { ...base, id, x: 0, w: 0, v: 0.3, cw: 0, c }; stand(f, x, z, a, step); if (seen.at(-1)?.[0] === f) seen.pop(); }, mix = (A, B, u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u], ang = (A, B) => Math.atan2(B[0] - A[0], B[1] - A[1]), u01 = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
      for (const o of s.b) { if (!o.casing || !o.dw) continue; const c = Math.cos(o.dw.a), sn = Math.sin(o.dw.a), D = [o.dw.sx, o.dw.sz], at = (w, n) => [D[0] + c * w + sn * n, D[1] - sn * w + c * n], wall = at(1.5, 0.45), from = at(11, 13), off = at(-17, 15), run = act("Run", T * 1.2), wh = s.b.filter(q => q.kind === "watch" && q.dw).sort((a, b) => Math.hypot(a.cx - o.cx, a.cz - o.cz) - Math.hypot(b.cx - o.cx, b.cz - o.cz))[0], G = wh ? [wh.dw.sx, wh.dw.sz] : at(-6, 20);
        if (t < 0.25) { const p = mix(from, wall, u01(0, 0.25)); show(-o.id - 1, this.rogue, p[0], p[1], ang(from, wall), run); continue; }
        if (o.casing === 1) {      // nobody about: in by the door, and out again with the money
          if (t < 0.5) { show(-o.id - 1, this.rogue, wall[0], wall[1], o.dw.a + Math.PI, act("Reach", T)); if (t > 0.42) (this.pry ||= new Set()).add(o); }
          else if (t < 0.64) (this.pry ||= new Set()).add(o);
          else { const p = mix(D, off, u01(0.64, 1)); show(-o.id - 1, this.rogue, p[0], p[1], ang(D, off), run); }
        } else {                   // the watch: out of the watch house at a run
          const flee = u01(0.42, o.caught ? 0.7 : 1), th = t < 0.42 ? wall : mix(wall, off, flee * (o.caught ? 0.6 : 1)), held = o.caught && t >= 0.7;
          const wm = t < 0.42 ? mix(G, at(-3, 3), u01(0.25, 0.42)) : held ? th : mix(at(-3, 3), off, Math.max(0, flee * (o.caught ? 0.6 : 0.55) - (o.caught ? 0.03 : 0.12)));
          if (held) { const back = u01(0.78, 1), p = mix(th, G, back), q = [p[0] + 0.9, p[1] + 0.5]; show(-o.id - 1, this.rogue, p[0], p[1], ang(th, G), back > 0 ? act("Hold", T) : act("ArmsCrossed", T)); show(-o.id - 5001, this.beadle, q[0], q[1], ang(th, G), back > 0 ? act("Hold", T) : act("Point", T)); continue; }
          show(-o.id - 1, this.rogue, th[0], th[1], t < 0.42 ? o.dw.a + Math.PI : ang(wall, off), t < 0.42 ? act("Reach", T) : run);
          if (t > 0.25) { const stop = !o.caught && t > 0.85; show(-o.id - 5001, this.beadle, wm[0], wm[1], t < 0.42 ? ang(G, at(-3, 3)) : ang(wall, off), stop ? act("Point", T) : run); } } } }
    // fire: the street turns out with buckets. A file runs to the nearest water (the river, a well, or the pump down the street), fills, runs back and throws it on
    { const BK = pool("bucketM", "bucket", 64); let nk = 0;
      if (K.all?.length && s.blaze) { const T = U.uTime.value; let nb = 0; this.fireWay ||= new Map(); this.fireHit ||= new Map(); const tA = LEN.Overhead || 1.5, gA = LEN.Gather || 1.5;
        for (const o of s.b) { if (!o.fire || nb >= 5) continue; nb++; let W = this.fireWay.get(o.id); if (W === undefined) this.fireWay.set(o.id, W = this.waterWay(o)); if (!W) continue;
          const cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, tOut = W.L / 4.8, tDip = 1.5, tBack = W.L / 3.9, tThrow = 1.7, per = tOut + tDip + tBack + tThrow, n = Math.max(6, Math.min(12, Math.round(per / 1.6)));
          for (let k = 0; k < n; k++) { let base = K.all[(o.id * 7 + k * 13) % K.all.length]; for (let e = 1; e < 6 && (K.age(base) < 14 || K.age(base) > 62); e++) base = K.all[(o.id * 7 + k * 13 + e * 5) % K.all.length]; const tt = T + (k / n + o.id * 0.37) * per, cyc = Math.floor(tt / per), ph = tt - cyc * per, f = { ...base, id: -92000 - nb * 16 - k, v: 0.3 };
            let x, z, a, step, by = 0.34, fw = 0.05, full = 1;
            if (ph < tThrow) { const fr = ph / tThrow, sp = ((k * 5) % n - (n - 1) / 2) * 0.75; x = W.p0[0] - W.d0[1] * sp; z = W.p0[1] + W.d0[0] * sp; a = Math.atan2(cx - x, cz - z); step = act("Overhead", fr * 0.998 * tA); const sw = Math.sin(Math.min(1, fr * 1.6) * Math.PI); by = 0.5 + 0.9 * sw; fw = 0.1 + 0.5 * sw; full = fr < 0.5 ? 1 : 0;
              if (fr > 0.5 && this.fireHit.get(f.id) !== cyc) { this.fireHit.set(f.id, cyc); const ux = Math.sin(a), uz = Math.cos(a), gy = ground(x, z); for (let i = 0; i < 4; i++) this.puff(x + ux * (1.6 + i * 0.5), gy + 1.3 + i * 0.25, z + uz * (1.6 + i * 0.5), { s: 0.7 + i * 0.3, life: 0.9 + i * 0.25, vx: ux * (5 - i), vz: uz * (5 - i), vy: 1.6 - i * 0.2, a: 0.5, drag: 2.6, up: 0.9 }); } }
            else if (ph < tThrow + tOut) { const [px, pz, dx, dz] = W.at((ph - tThrow) * 4.8); x = px - dz * 0.85; z = pz + dx * 0.85; a = Math.atan2(dx, dz); step = act("Run", tt * 1.5 + k); full = 0; }
            else if (ph < tThrow + tOut + tDip) { const fr = (ph - tThrow - tOut) / tDip, sp = ((k * 3) % 5 - 2) * 0.7; x = W.p1[0] - W.d1[1] * sp; z = W.p1[1] + W.d1[0] * sp; a = Math.atan2(W.d1[0], W.d1[1]); step = act("Gather", fr * 0.998 * gA); by = 0.3 - 0.22 * Math.sin(fr * Math.PI); fw = 0.35; full = fr > 0.5 ? 1 : 0; }
            else { const [px, pz, dx, dz] = W.at(W.L - (ph - tThrow - tOut - tDip) * 3.9); x = px + dz * 0.85; z = pz - dx * 0.85; a = Math.atan2(-dx, -dz); step = act("Run", tt * 1.25 + k); }
            stand(f, x, z, a, step); if (seen.at(-1)?.[0] === f) seen.pop();
            if (nk < 64) { const ux = Math.sin(a), uz = Math.cos(a); m.compose(P.set(x - uz * 0.3 + ux * fw, ground(x, z) + by, z + ux * 0.3 + uz * fw), q.setFromAxisAngle(up, a), sc.set(1, full ? 1 : 0.96, 1)); BK.setMatrixAt(nk++, m); } } } }
      else if (this.fireWay?.size) { this.fireWay.clear(); this.fireHit.clear(); }
      BK.count = nk; BK.instanceMatrix.needsUpdate = true; }
    // a procession in the streets, or a crowd: everyone in it is there to be looked at
    { const sh = s.show, bn = { flag_a: pool("flagA", "flag_a", 12), flag_b: pool("flagB", "flag_b", 12), cross: pool("crossM", "cross", 6), board: pool("boardM", "board", 16) }, nb = { flag_a: 0, flag_b: 0, cross: 0, board: 0 };
      if (sh && K.all?.length && day > 0.16 && day < 0.66) { const T = U.uTime.value, man = K.all.find(p => !p.x && K.age(p) > 20 && K.age(p) < 55) || K.all[0], wom = K.all.find(p => p.x && K.age(p) > 20 && K.age(p) < 55) || man, kid = K.all.find(p => K.age(p) > 5 && K.age(p) < 12);
        const D = this.showD ||= { red: { a: new THREE.Color(0x8a1f1c), b: new THREE.Color(0xd8d2c0), k: 0.6 }, black: { a: new THREE.Color(0x16151a), b: new THREE.Color(0x121114), k: 0.5 }, white: { a: new THREE.Color(0xe9e4d6), b: new THREE.Color(0xe4ddcc), k: 0.5 }, best: [0x6a2a3a, 0x2f4a6a, 0x5a6a2f, 0x7a5a2a, 0x4a2f5a, 0x2f5a52].map(c => ({ a: new THREE.Color(c), b: new THREE.Color(0xcfc6b0), k: 0.5 })), drab: [0x4a4338, 0x5a4a38, 0x3d3a34].map(c => ({ a: new THREE.Color(c), b: new THREE.Color(0x2a2a30), k: 0.45 })) }; { const u = uniformOf(s.nation); D.red.a.setHex(u[0]); D.red.b.setHex(u[1]); }
        const one = (id, c, x, z, a, step, w = 0, wl = 1, base = null) => { const f = { ...(base || (w ? wom : man)), id: -93000 - id, x: w, w: wl, v: 0.3, cw: wl, c }; stand(f, x, z, a, step); if (seen.at(-1)?.[0] === f) seen.pop(); };
        const carry = (name, x, z, a) => { const M = bn[name], cap = M.instanceMatrix.count; if (nb[name] >= cap) return; m.compose(P.set(x + Math.cos(a) * 0.3, ground(x, z) + 0.75, z - Math.sin(a) * 0.3), q.setFromAxisAngle(up, a + Math.PI / 2), sc.setScalar(1)); M.setMatrixAt(nb[name]++, m); };
        if (sh.route) {
          if (this.showId !== sh.id) { this.showId = sh.id; const pts = sh.route.map(([i, j]) => [tx(i), tz(j)]), len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); this.showP = { pts, len, L: len.at(-1), t: 0 }; }
          const R_ = this.showP, slow = sh.kind === "funeral" ? 0.55 : sh.kind === "visit" ? 1.5 : 1; R_.t += dt * Math.min(3, Math.max(1, pace * 2.7)) * slow; const tail = sh.kind === "parade" ? 46 : 30, head = (R_.t * 1.25) % (R_.L + tail + 6);
          const at = d => { if (d < 0 || d > R_.L) return null; let k = 1; while (k < R_.len.length - 1 && R_.len[k] < d) k++; const a = R_.pts[k - 1], b = R_.pts[k], u = (d - R_.len[k - 1]) / Math.max(0.01, R_.len[k] - R_.len[k - 1]), x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, an = Math.atan2(b[0] - a[0], b[1] - a[1]); return [x, z, an]; };
          const walk = (id, back, side, c, w = 0, wl = 1, base = null) => { const g = at(head - back); if (!g) return null; const x = g[0] + Math.cos(g[2]) * side, z = g[1] - Math.sin(g[2]) * side; one(id, c, x, z, g[2], (R_.t * 1.25 * slow + id * 0.37) / 1.1, w, wl, base); return [x, z, g[2]]; };
          let id = 0;
          if (sh.kind === "parade") { for (const [sd, nm] of [[-0.9, "flag_a"], [0.9, "flag_b"]]) { const g = walk(id++, 0, sd, D.red); if (g) carry(nm, g[0], g[1], g[2]); }
            { const g = at(head - 3.4); if (g) { m.compose(P.set(g[0], ground(g[0], g[1]), g[1]), q.setFromAxisAngle(up, g[2]), sc.setScalar(0.86)); C.horse.add(m, R_.t * 0.42, this.tint.set(0x2a2320), this.tint); const f = { ...man, id: -93900, w: 1, cw: 1, c: D.red }; ride(f, g[0], g[1], g[2] + Math.PI); } }
            for (let k = 0; k < 30; k++) walk(id++, 7 + Math.floor(k / 3) * 1.7, (k % 3 - 1) * 1.15, D.red);
            for (const [sd, nm] of [[-0.9, "flag_b"], [0.9, "flag_a"]]) { const g = walk(id++, 26, sd, D.red); if (g) carry(nm, g[0], g[1], g[2]); }
            for (let k = 0; k < 14; k++) walk(id++, 29 + Math.floor(k / 2) * 1.6 + (k % 2) * 0.3, (k % 2 ? 0.8 : -0.8), D.best[k % 6], k % 3 === 0 ? 1 : 0, 2); if (kid) for (let k = 0; k < 4; k++) walk(id++, 42 + k * 0.9, (k % 2 ? 1.1 : -0.9), D.best[k], 0, 1, kid); }
          else if (sh.kind === "wedding") { walk(id++, 0, -0.42, D.white, 1, 3); walk(id++, 0, 0.42, D.black, 0, 2); for (let k = 0; k < 18; k++) walk(id++, 2.2 + Math.floor(k / 2) * 1.5, (k % 2 ? 0.7 : -0.7) + Math.sin(k * 5.1) * 0.15, D.best[(k + sh.seed) % 6], k % 2, k < 6 ? 2 : 1); if (kid) for (let k = 0; k < 5; k++) walk(id++, 17 + k * 1.1, Math.sin(k * 2.3) * 1.2, D.best[k], k % 2, 1, kid); }
          else if (sh.kind === "funeral") { const g = at(head - 4); if (g) wagon(late ? 3 : 0, 3, g[0], g[1], g[2], R_.t * 1.25 * slow / 3.1); const c0 = walk(id++, 0, 0, D.black, 0, 2); if (c0) carry("cross", c0[0], c0[1], c0[2]); for (let k = 0; k < 16; k++) walk(id++, 9.5 + Math.floor(k / 2) * 1.5, k % 2 ? 0.62 : -0.62, D.black, k % 2, k < 4 ? 2 : 1); }
          else if (sh.kind === "feast") { const c0 = walk(id++, 0, 0, D.white, 0, 2); if (c0) carry("cross", c0[0], c0[1], c0[2]); for (let k = 0; k < 8; k++) walk(id++, 1.8 + Math.floor(k / 2) * 1.3, k % 2 ? 0.6 : -0.6, D.white, 0, 1, k < 4 && kid ? kid : null); for (const [sd, nm] of [[-0.8, "flag_b"], [0.8, "flag_b"]]) { const g = walk(id++, 8, sd, D.best[1]); if (g) carry(nm, g[0], g[1], g[2]); } for (let k = 0; k < 22; k++) walk(id++, 10 + Math.floor(k / 2) * 1.4, (k % 2 ? 0.75 : -0.75) + Math.sin(k * 3.3) * 0.2, D.best[(k * 5) % 6], k % 2, k % 5 === 0 ? 2 : 1); }
          else if (sh.kind === "visit") { for (let k = 0; k < 4; k++) { const g = at(head - k * 2.6 - (k > 1 ? 9 : 0)); if (!g) continue; const sd = k % 2 ? 1.1 : -1.1, x = g[0] + Math.cos(g[2]) * sd, z = g[1] - Math.sin(g[2]) * sd; m.compose(P.set(x, ground(x, z), z), q.setFromAxisAngle(up, g[2]), sc.setScalar(0.86)); C.horse.add(m, R_.t * 0.6 + k * 0.3, this.tint.set(k % 2 ? 0x3a2a1e : 0x6a665e), this.tint); ride({ ...man, id: -93910 - k, w: 1, cw: 1, c: D.red }, x, z, g[2] + Math.PI); } const g = at(head - 8.5); if (g) wagon(late ? 2 : 1, 0, g[0], g[1], g[2], R_.t * 1.9 / 3.1); }
          // and the street turned out to see it: along both kerbs where it is passing, faces to the road
          if (sh.kind !== "funeral" || true) { const n0 = Math.max(0, Math.floor((head - tail - 10) / 2.3)), n1 = Math.min(Math.floor(R_.L / 2.3), Math.floor((head + 16) / 2.3)); let drawn = 0; for (let k = n0; k <= n1 && drawn < 90; k++) for (const sd of [-1, 1]) { const h = hash(k, sd + 3, sh.seed); if (h < (sh.kind === "funeral" ? 0.6 : sh.kind === "wedding" ? 0.45 : 0.12)) continue; const g = at(k * 2.3 + h); if (!g) continue; const off = (3.15 + h * 0.9) * sd, x = g[0] + Math.cos(g[2]) * off, z = g[1] - Math.sin(g[2]) * off; if (this.solidAt(x, z, ground(x, z) + 1, 0.4)) continue; const w = h * 97 % 1 < 0.5 ? 1 : 0, near = Math.abs(k * 2.3 - (head - tail / 2)) < tail / 2 + 3; drawn++;
              one(500 + k * 2 + (sd > 0 ? 1 : 0), sh.kind === "funeral" ? D.drab[k % 3] : (h * 31 % 1 < 0.5 ? D.best[k % 6] : D.drab[k % 3]), x, z, g[2] - sd * Math.PI / 2, sh.kind === "funeral" ? act("ArmsCrossed", T + k) : near ? act(k % 3 ? "Reach" : "Point", T * 1.3 + k * 1.9) : act(k % 2 ? "Talk" : "ArmsCrossed", T + k), w, h * 13 % 1 < 0.3 ? 2 : 1, h * 7 % 1 < 0.12 ? kid : null); } }
          this.showAt = at(Math.max(0, Math.min(R_.L, head - tail / 2))); this.showFn = at; this.showHead = head;
        } else if (sh.f && (sh.kind === "poll" || sh.kind === "train")) { const [fx, fz] = sh.f, ox = sh.at[0] * TILE - HALF, oz = sh.at[1] * TILE - HALF, put = (id, r, s2, c, turn, st, w, wl, b) => { const x = ox + fx * r + fz * s2, z = oz + fz * r - fx * s2; if (this.solidAt(x, z, ground(x, z) + 1, 0.35)) return null; one(id, c, x, z, Math.atan2(fx, fz) + turn, st, w, wl, b); return [x, z, Math.atan2(fx, fz) + turn]; };
          const coat = k => { const h = hash(k, 11, sh.seed); return h < 0.45 ? D.drab[Math.floor(h * 6.6)] : D.best[Math.floor((h - 0.45) * 10.9)]; };
          if (sh.kind === "poll") {        // (a line out of the door and along the front, bills held up on both sides, and knots of people arguing)
            for (let k = 0; k < 26; k++) { const out = 1 + k * 0.95, r = Math.min(out, 2.3), al = Math.max(0, out - 2.3); put(k, r + Math.sin(k * 9.1) * 0.12, al, coat(k), al > 0 ? Math.PI * 1.5 : Math.PI, act(k % 4 === 1 ? "Talk" : "ArmsCrossed", T * 0.9 + k * 1.7), k % 5 === 2 && s.ladies ? 1 : 0, k % 4 === 0 ? 2 : 1); }
            for (let k = 0; k < 6; k++) { const g = put(40 + k, 2.4 + (k % 3) * 1.3, -3 - k * 0.8, D.best[k % 2 ? 1 : 0], 0, act("Reach", T * 1.2 + k * 2), 0, 2); if (g) carry(k % 2 ? "flag_a" : "board", g[0], g[1], g[2]); }
            for (let q = 0; q < 5; q++) { const mx = 7.5 + (q % 2) * 2.4, my = -8 + q * 4.2; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + q, r = 0.85; put(60 + q * 4 + k, mx + Math.cos(a) * r, my + Math.sin(a) * r, coat(q * 4 + k), Math.atan2(-Math.sin(a), -Math.cos(a)), act(k === q % 4 ? "Point" : "Talk", T * 1.3 + k * 1.9 + q), (q + k) % 3 === 0 ? 1 : 0, 1); } }
          } else { for (let k = 0; k < 64; k++) { const h = hash(k, 7, sh.seed), row = Math.floor(k / 16), g = put(k, 3.2 + row * 1.5 + h * 0.6, (k % 16 - 7.5) * 1.75 + (h - 0.5), coat(k), Math.PI + (h - 0.5) * 0.6, act(k % 3 === 0 ? "Reach" : k % 3 === 1 ? "Point" : "Talk", T * 1.4 + k * 1.3), k % 2, k % 4 === 0 ? 3 : 1, k % 9 === 4 && kid ? kid : null); if (g && k % 7 === 3) carry(k % 2 ? "flag_a" : "flag_b", g[0], g[1], g[2]); } }
          this.showAt = [ox + fx * 5, oz + fz * 5, 0];
        } else if (sh.at) { const cx = sh.at[0] * TILE - HALF, cz = sh.at[1] * TILE - HALF + 3.5; for (let k = 0; k < 34; k++) { const r = 1 + Math.sqrt(k) * 1.15, a = k * 2.4 + sh.seed, x = cx + Math.cos(a) * r * 1.3, z = cz + Math.abs(Math.sin(a)) * r * 0.9, sway = Math.sin(T * 1.7 + k) * 0.12; if (this.solidAt(x, z, ground(x, z) + 1, 0.4)) continue; one(k, D.drab[k % 3], x + sway, z, Math.PI + Math.sin(k) * 0.3, act(k % 3 === 0 ? "Point" : k % 3 === 1 ? "Reach" : "Talk", T * 1.5 + k * 1.3), k % 4 === 0 ? 1 : 0, 1); if (k % 5 === 0) carry("board", x + sway, z, Math.PI); } this.showAt = [cx, cz, 0]; }
      } else this.showAt = null;
      for (const k in bn) { bn[k].count = nb[k]; bn[k].instanceMatrix.needsUpdate = true; } }
    // the soldiers, where they have been posted (or by their barracks), and in a raid the raiders coming in from the country
    if (!(s.raid || s.raidIn > 0 || s.troops > 0) && this.battle && (this.battle.ours.length || this.battle.foes.length || this.battle.guns.count)) { const B = this.battle; B.clear(); B.guns.count = B.blades.count = B.pole.count = B.blood.count = 0; B.flag.visible = false; }
    if ((s.raid || s.raidIn > 0 || s.troops > 0) && K.all?.length) { const r = s.raid, base = K.all.find(p => !p.x && K.age(p) > 18 && K.age(p) < 50) || K.all[0], T = U.uTime.value;
      this.raider ||= { a: new THREE.Color(0x3a2a20), b: new THREE.Color(0x1f1b18), k: 0.4 }; this.redcoat ||= { a: new THREE.Color(0x8a1f1c), b: new THREE.Color(0xd8d2c0), k: 0.6 }; this.townsman ||= { a: new THREE.Color(0x4a4338), b: new THREE.Color(0x2a2a30), k: 0.5 }; { const u = uniformOf(s.nation); this.redcoat.a.setHex(u[0]); this.redcoat.b.setHex(u[1]); }      // (the company wears its crown's colour)
      const put = (id, c, x, z, a, step, h = 0) => { const f = { ...base, id, x: 0, w: 0, v: 0.3, cw: 0, c }; this.liftY = h; stand(f, x, z, a, step); this.liftY = 0; if (seen.at(-1)?.[0] === f) seen.pop(); };
      const hall = s.b.find(o => o.kind === "townhall") || s.b.find(o => o.kind === "house") || { i: N / 2, j: N / 2, w: 1, d: 1 }, cx = (hall.i + hall.w / 2) * TILE - HALF, cz = (hall.j + hall.d / 2) * TILE - HALF;
      const ra = r ? r.a : s.raidIn ? s.raidA || 0 : null, lim = HALF - 14, obs = ra == null ? null : this.frontOf(s, ra, hall, cx, cz), S = obs ? obs.d + 9 : 26, hold = obs ? Math.max(4, obs.d - (obs.wall ? 13 : 9)) : 19, E = Math.max(S + 40, (this.frontE || 0) + 30), far = r ? S + (E - S) * Math.max(0, 1 - day * 1.6) : E + 60 * (s.raidIn || 0) - (s.sally ? 30 : 60 * Math.min(1, day * 1.4)), dx = ra == null ? 0 : Math.cos(ra), dz = ra == null ? 1 : Math.sin(ra), nx = -dz, nz = dx;
      // where the company should be: its post, or failing that the road in while there is a raid, or the barracks yard
      const clampTo = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m > lim ? [x * lim / m, z * lim / m] : [x, z]; }, foe0 = ra == null ? null : clampTo(cx + dx * far, cz + dz * far);
      // riding out, the two meet in open country: the nearest ground along their road with no house within forty paces, not among the streets
      let foeAt = foe0; if (foe0 && !r && s.sally) { const key = ra.toFixed(2) + "|" + s.b.length + "|" + (s.raidIn || 0); if (this.fieldKey !== key) { this.fieldKey = key; this.fieldAt = null; let best = 1e9;
        for (let t = -20; t <= 220; t += 8) for (const lat of [0, 16, -16, 32, -32, 48, -48, 64, -64]) { const x = foe0[0] + dx * t + nx * lat, z = foe0[1] + dz * t + nz * lat, sc = Math.abs(t) + Math.abs(lat) * 0.8; if (sc >= best || Math.max(Math.abs(x), Math.abs(z)) > lim - 6) continue; const ti = Math.floor((x + HALF) / TILE), tj = Math.floor((z + HALF) / TILE); let ok = true; for (let b = -2; b <= 2 && ok; b++) for (let a2 = -2; a2 <= 2; a2++) if (!inside(ti + a2, tj + b) || s.isWater(ti + a2, tj + b)) { ok = false; break; } if (ok) for (const o of s.b) { if (o.kind === "road" || o.cx == null) continue; if (Math.hypot(o.cx - x, o.cz - z) < 42 + Math.max(o.w, o.d) * 4) { ok = false; break; } } if (ok) { best = sc; this.fieldAt = [x, z]; } } }
        if (this.fieldAt) foeAt = this.fieldAt; }
      this.raidAt = foeAt;
      const bk = s.b.find(o => o.kind === "barracks" && o.cx != null), chg = obs && obs.wall ? S - 1 : Math.max(hold, S - 6), tgt = !r && s.raidIn && s.sally && s.troops ? [foeAt[0] - dx * (s.order === "charge" ? 9 : 30), foeAt[1] - dz * (s.order === "charge" ? 9 : 30)] : r && s.troops && s.order === "charge" ? [cx + dx * chg, cz + dz * chg] : r && s.troops && s.order === "back" ? [cx + dx * Math.min(8, hold), cz + dz * Math.min(8, hold)] : s.post ? [tx(s.post[0]), tz(s.post[1])] : r ? [cx + dx * hold, cz + dz * hold] : bk ? [bk.cx + [0, 1, 0, -1][bk.rot] * 9, bk.cz + [1, 0, -1, 0][bk.rot] * 9] : [cx, cz + 10];
      const c = this.coy ||= { x: tgt[0], z: tgt[1], a: 0, trail: [] }; c.trail ||= [];
      // it goes by the streets and through the gates, never through a wall or a house: the cheapest way over the squares, streets for choice
      const free = (x, z) => { const i = Math.floor((x + HALF) / TILE), j = Math.floor((z + HALF) / TILE); const o = inside(i, j) && s.at(i, j); return inside(i, j) && (!o || SOFT[o.kind]) && (!s.isWater(i, j) || s.isRoad(i, j)); }, til = v => Math.floor((v + HALF) / TILE);
      // nobody is sent to stand in a wall or a house: the place is drawn back toward the middle of town until it is open ground
      { let g = 0; while (!free(tgt[0], tgt[1]) && g++ < 14) { const l = Math.hypot(cx - tgt[0], cz - tgt[1]) || 1; tgt[0] += (cx - tgt[0]) / l * 3; tgt[1] += (cz - tgt[1]) / l * 3; } }
      // and a man may stand in a gateway only in the passage, not in its towers
      const clearOf = (x, z) => { if (!free(x, z)) return false; const i = til(x), j = til(z); if (!s.gates.has(j * N + i)) return true; const wl = (a, b) => inside(i + a, j + b) && (s.at(i + a, j + b)?.kind === "wall" || s.gates.has((j + b) * N + i + a)), alongX = wl(1, 0) || wl(-1, 0); return Math.abs(alongX ? x - tx(i) : z - tz(j)) < 1.7; };
      // told to hold or to fire behind a wall, the company mans it: a man on every tower and a file along the walk between, nearest the raiders first
      let posts = null; if (obs && obs.wall && s.troops && !s.post && (r || s.raidIn > 0 && !s.sally) && s.order !== "charge" && s.order !== "back") { if (this.wallKey !== this.frontKey) { this.wallKey = this.frontKey; const out = [], isG = (i, j) => inside(i, j) && s.gates.has(j * N + i), isW = (i, j) => inside(i, j) && !isG(i, j) && s.at(i, j)?.kind === "wall", done = new Set([obs.j * N + obs.i]), todo = [[obs.i, obs.j, 0]];
          while (todo.length && out.length < 46) { const [i, j, dp] = todo.shift(); if (isW(i, j)) out.push([tx(i), tz(j), 4.9]); if (dp > 7) continue;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, id = y * N + x; if (done.has(id) || !(isW(x, y) || isG(x, y))) continue; done.add(id); todo.push([x, y, dp + 1]); if (isW(i, j) && isW(x, y)) for (let t = 2; t <= 6; t++) out.push([tx(i) + a * t, tz(j) + b * t, 3.82]); } }
          this.wallPosts = out.length ? out : null; } posts = this.wallPosts; }
      { const ti = til(tgt[0]), tj = til(tgt[1]), key = ti + "," + tj + "|" + s.b.length + "|" + s.gates.size + "|" + (s.raid?.breach || 0); if (c.key !== key) { c.key = key; const si = til(c.x), sj = til(c.z), cost = new Float64Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), open = [[0, si, sj]]; let best = -1, bd = 1e9; if (inside(si, sj)) cost[idx(si, sj)] = 0;
          const pass = (i, j) => { if (!inside(i, j)) return false; const o = s.at(i, j); return (!o || SOFT[o.kind] || i === ti && j === tj) && (!s.isWater(i, j) || s.isRoad(i, j)); };
          while (open.length) { let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k; const [cc, i, j] = open.splice(m, 1)[0]; if (cc > cost[idx(i, j)]) continue; const d = Math.hypot(i - ti, j - tj); if (d < bd) { bd = d; best = idx(i, j); } if (i === ti && j === tj) break;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (!pass(x, y)) continue; const n = cc + (s.isRoad(x, y) ? 1 : s.at(x, y) ? 4 : 2.6); if (n < cost[idx(x, y)]) { cost[idx(x, y)] = n; from[idx(x, y)] = idx(i, j); open.push([n, x, y]); } } }
          const way = []; for (let g = best; g >= 0 && g !== idx(si, sj); g = from[g]) way.unshift([tx(g % N), tz(Math.floor(g / N))]); if (best === idx(ti, tj) && way.length) way[way.length - 1] = [tgt[0], tgt[1]]; else if (best === idx(ti, tj)) way.push([tgt[0], tgt[1]]); c.way = way; } }
      let go = false; { const hurry = !!(r || s.raidIn), sp = (hurry ? 4.3 : 2.5) * Math.min(3, Math.max(1, pace * 2.7)); c.sp = hurry ? 4.3 : 2.5; let left = this.paused ? 0 : dt * sp; while (c.way && c.way.length && left > 0) { const w = c.way[0], ex = w[0] - c.x, ez = w[1] - c.z, el = Math.hypot(ex, ez); if (el < 0.3) { c.way.shift(); continue; } const stp = Math.min(el, left); c.x += ex / el * stp; c.z += ez / el * stp; left -= stp; let da = Math.atan2(ex, ez) - c.a; da = Math.atan2(Math.sin(da), Math.cos(da)); c.a += da * Math.min(1, dt * 6); go = true; }
        go = go || !!(c.way && c.way.length); const t0 = c.trail[0]; if (!t0 || Math.hypot(t0[0] - c.x, t0[1] - c.z) > 0.4) { c.trail.unshift([c.x, c.z]); if (c.trail.length > 220) c.trail.pop(); } if (!go && ra != null) c.a = Math.atan2(dx, dz); }
      const trail = back => { const tr = c.trail; let acc = 0; for (let k = 1; k < tr.length; k++) { const l = Math.hypot(tr[k][0] - tr[k - 1][0], tr[k][1] - tr[k - 1][1]); if (acc + l >= back) { const f = (back - acc) / (l || 1); return [tr[k - 1][0] + (tr[k][0] - tr[k - 1][0]) * f, tr[k - 1][1] + (tr[k][1] - tr[k - 1][1]) * f, Math.atan2(tr[k - 1][0] - tr[k][0], tr[k - 1][1] - tr[k][1])]; } acc += l; } const e = tr[tr.length - 1] || [c.x, c.z], h = tr.length > 1 ? Math.atan2(tr[tr.length - 2][0] - e[0], tr[tr.length - 2][1] - e[1]) : c.a; return [e[0] - Math.sin(h) * (back - acc), e[1] - Math.cos(h) * (back - acc), h]; };
      const fsK = r ? `${s.days}|${s.order}|${r.t}|${s.b.length}` : "", fs = r ? this.fsKey === fsK ? this.fsV : (this.fsKey = fsK, this.fsV = s.foresee()) : null, prog = Math.min(1, Math.max(0, (day - 0.3) / 0.62)), fade = Math.max(0, 1 - day * 6), shown = (n, n0) => n0 > 40 ? Math.min(40, Math.ceil(n / n0 * 40)) : Math.min(40, Math.ceil(n)), nS = shown(s.troops - (fs ? fs.hurt * prog : 0) + (r && r.wasMen > s.troops ? (r.wasMen - s.troops) * fade : 0), r ? r.men0 || 0 : 0) + (r && !s.troops ? Math.min(10, s.militia()) : 0), fx = Math.sin(c.a), fz = Math.cos(c.a);
      { const B = this.battle ||= new Battle(this.scene, this.mat), on = !!(r || s.raidIn), nR = on ? r ? shown(r.n - fs.kill * prog + (r.was > r.n ? (r.was - r.n) * fade : 0), r.n0 || 0) : Math.min(40, s.raidN) : 0, dist = foeAt ? Math.hypot(c.x - foeAt[0], c.z - foeAt[1]) : 1e9, close = on && nS > 0 && nR > 0 && dist < 48 && (r ? true : !!s.sally), melee = close && (dist < 13 || s.order === "charge" && dist < 40); this.holdD = hold;
        const lay = (id, cc, x, z, a, fall, step, h = 0) => { ball.center.set(x, ground(x, z) + 1, z); if (!fr.intersectsSphere(ball)) return; const f = { ...base, id, x: 0, w: 0, v: 0.3, cw: 0, c: cc }, d = this.dress(f), y = ground(x, z) + h; (this.qFall ||= new THREE.Quaternion()).setFromAxisAngle(this.xAx ||= new V3(1, 0, 0), -fall * 1.5); q.setFromAxisAngle(up, a).multiply(this.qFall); sc.setScalar(1.05); m.compose(P.set(x, y + fall * 0.16, z), q, sc); C[late ? "hand" : "man"].add(m, step, d.a, d.b); };
        B.tick({ dt: this.paused ? 0 : dt * Math.min(3, Math.max(1, pace * 2.7)), show: !!(r || s.raidIn || go), on, close, melee: melee && !(obs && obs.wall && r && dist > 13 && s.order !== "charge"), free: clearOf, posts, banner: s.troops ? banner(s.nation) : null, ground, put, lay, ours: { n: nS, x: c.x, z: c.z, a: go ? c.a : ra != null ? Math.atan2(dx, dz) : c.a, go, trail, sp: c.sp, coat: s.troops ? this.redcoat : this.townsman }, foes: { n: nR, x: foeAt ? foeAt[0] : 0, z: foeAt ? foeAt[1] : 0, a: Math.atan2(-dx, -dz), coat: this.raider },
          shot: (a, face) => { const sx = Math.sin(face), sz = Math.cos(face), x = a.x + sx * 1.5, z = a.z + sz * 1.5, y = ground(a.x, a.z) + 1.5 + (a.h || 0); for (let n = 0; n < 8; n++) this.puff(x, y, z, { life: 2.4 + Math.random() * 2.2, s: 1.8 + Math.random() * 1.4, a: 0.42, vx: sx * (1.5 + Math.random() * 4) + (Math.random() - 0.5), vy: 0.3 + Math.random() * 0.6, vz: sz * (1.5 + Math.random() * 4) + (Math.random() - 0.5) }); (this.shots ||= []).push([x, z]); },
          clash: a => { (this.clashes ||= []).push([a.x, a.z, a.sw ? 1 : 0]); }, fell: a => { (this.falls ||= []).push([a.x, a.z]); }, cmd: k => { (this.cmds ||= []).push([c.x, c.z, k]); } }); } this.gateTick(this.paused ? 0 : dt * Math.min(3, Math.max(1, pace * 2.7))); }
    // a strong party's guns, drawn up behind it and firing on the wall
    { const r = s.raid, n = r && r.n >= 30 && s.walls() ? (r.n >= 70 ? 3 : 2) : 0; this.guns ||= [0, 1, 2].map(() => { const m = new THREE.Mesh(G.p_cannon, this.mat); m.castShadow = true; m.visible = false; this.scene.add(m); return m; });
      const hall = s.b.find(o => o.kind === "townhall") || { i: N / 2, j: N / 2, w: 1, d: 1 }, hx = (hall.i + hall.w / 2) * TILE - HALF, hz = (hall.j + hall.d / 2) * TILE - HALF; this.guns.forEach((m, k) => { m.visible = k < n; if (k >= n) return; const dx = Math.cos(r.a), dz = Math.sin(r.a), off = (k - (n - 1) / 2) * 7; let x = 0, z = 0; for (let q = 96; q < 200; q += 6) { x = hx + dx * q - dz * off; z = hz + dz * q + dx * off; const i = Math.floor((x + HALF) / TILE), j = Math.floor((z + HALF) / TILE); if (!inside(i, j) || !s.at(i, j) && !s.isWater(i, j) && !s.isRoad(i, j)) break; } m.scale.setScalar(0.85); m.position.set(x, this.land.height(x, z) + 0.66, z); m.rotation.y = Math.atan2(-dx, -dz);
        if (dt && !this.paused && (m.userData.t = (m.userData.t ?? 2 + k * 2.3) - dt) < 0) { m.userData.t = 5 + Math.random() * 6; for (let q = 0; q < 14; q++) this.puff(x - dx * 1.8, m.position.y + 1.1, z - dz * 1.8, { life: 2.6, vx: -dx * (2 + Math.random() * 7) + (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: -dz * (2 + Math.random() * 7) + (Math.random() - 0.5) * 2 }); this.gunShot = 1; } }); }
    // in a raid the people in its way run from it along the streets, and the townsmen with guns of their own go at the raiders in no order at all: they fire, shift, fire again, and bolt when it gets too close
    if (s.raid && K.all?.length) { const r = s.raid, T = U.uTime.value, hall = s.b.find(o => o.kind === "townhall") || s.b.find(o => o.kind === "house") || { i: N / 2, j: N / 2, w: 1, d: 1 }, cx = (hall.i + hall.w / 2) * TILE - HALF, cz = (hall.j + hall.d / 2) * TILE - HALF, dx = Math.cos(r.a), dz = Math.sin(r.a), nx = -dz, nz = dx, adv = (this.holdD ?? 19) + 14;
      const show = (k, id, c, x, z, a, step) => { const f = { ...K.all[(k * 17 + 3) % K.all.length], id, x: 0, w: 0, v: 0.3, cw: 0 }; if (c) f.c = c; stand(f, x, z, a, step); if (seen.at(-1)?.[0] === f) seen.pop(); };
      const key = r.t + ":" + Math.round(adv / 10); if (this.fleeKey !== key) { this.fleeKey = key; const fi = Math.floor((cx + dx * adv + HALF) / TILE), fj = Math.floor((cz + dz * adv + HALF) / TILE), near = [], sc = (i, j) => -(i * dx + j * dz);
        for (let j = fj - 8; j <= fj + 8; j++) for (let i = fi - 8; i <= fi + 8; i++) if (s.isRoad(i, j)) near.push([i, j, Math.hypot(i - fi, j - fj)]); near.sort((a, b) => a[2] - b[2]);
        this.fleePaths = near.filter((_, k) => k % 3 === 0).slice(0, 12).map(([i, j]) => { const path = [[i, j]]; for (let n = 0; n < 8; n++) { let best = null; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (s.isRoad(i + a, j + b) && sc(i + a, j + b) > sc(i, j) && (!best || sc(i + a, j + b) > sc(...best))) best = [i + a, j + b]; if (!best) break; path.push(best); [i, j] = best; } return path; }).filter(p => p.length > 2); }
      [].forEach((p, k) => { const u = ((T * 0.2 + k * 0.37) % 1) * (p.length - 1), n = Math.min(p.length - 2, Math.floor(u)), f = u - n, a = p[n], b = p[n + 1], lane = (k % 3 - 1) * 1.4; show(k, -93000 - k, null, tx(a[0]) + (tx(b[0]) - tx(a[0])) * f + lane, tz(a[1]) + (tz(b[1]) - tz(a[1])) * f + lane, Math.atan2(b[0] - a[0], b[1] - a[1]), act("Run", T * 1.5 + k)); });
      const nM = Math.min(14, s.militia()); for (let k = 0; k < nM; k++) { const ph = T * (0.5 + (k % 4) * 0.13) + k * 2.1, away = r.fled ? 1 : 0, back = away ? 20 + ((T * 6 + k * 9) % 46) : 15 + 7 * Math.sin(ph * 0.6), lane = (k - nM / 2) * 3.3 + 6 * Math.sin(ph * 0.43 + k), firing = !away && Math.sin(ph) > 0.1;
        const mx = cx + dx * (adv - back) + nx * lane, mz = cz + dz * (adv - back) + nz * lane, ma = away ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz) + (firing ? 0 : Math.sin(ph * 1.7) * 1.2); const mp = firing ? "Aim" : "Charge", mt = firing ? 0 : T * 1.4 + k; show(k + 40, -93100 - k, this.townsman, mx, mz, ma, act(mp, mt)); (this.battle.extra ||= []).push([mx, mz, ma, ground(mx, mz), mp, mt]); } }
    { const ch = K.chore ||= new Map(); ch.clear(); if (day > 0.1 && day < 0.72 && (this.wet || 0) < 0.3) { let n = 0; for (const o of s.b) { if (!o.props || n >= 70) continue; const l = K.homes?.get(o.id); if (!l) continue; let u = 0; for (const pr of o.props) { const h = hash(o.i + u * 3, o.j, 77 + u); u++; if ((day * 2.5 + h) % 1 > 0.42) continue; const p = l.find(p => p.at === p.h && !p.trip && !ch.has(p.id) && K.age(p) > 13); if (!p) break; ch.set(p.id, pr[4]); stand(p, pr[1], pr[2], pr[3], act(pr[0], pr[0] === "Sit" ? 0 : this.workT + p.v * 5)); n++; } } } }
    // a door stands open while somebody goes in or comes out of it
    { if (!this.doors) { const g = new THREE.BoxGeometry(1, 1, 0.03).translate(0.5, 0.5, 0); this.doors = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 1 }), 64); this.doors.frustumCulled = false; this.doors.count = 0; this.scene.add(this.doors); this.ajar = new Map(); }
      const A = this.ajar, want = new Set(); for (const t of K.trips) { if (t.still || t.ride && t.leg === 1) continue; for (const b of [t.to, t.from]) { const d = b?.dw; if (d && Math.abs(t.x - d.sx) < 2.4 && Math.abs(t.z - d.sz) < 2.4) want.add(b); } } if (this.pry) { for (const b of this.pry) want.add(b); this.pry.clear(); } for (const b of want) if (!A.has(b)) A.set(b, 0);
      let n = 0; for (const [b, v0] of A) { const v = v0 + ((want.has(b) ? 1 : 0) - v0) * Math.min(1, dt * 5); if (v < 0.02 && !want.has(b) || !b.dw || !s.b.includes(b)) { A.delete(b); continue; } A.set(b, v); if (n >= 64) continue; const d = b.dw; m.compose(P.set(d.x + (1 - d.w) / 2 * Math.cos(d.a), d.y, d.z - (1 - d.w) / 2 * Math.sin(d.a)), q.setFromAxisAngle(up, d.a), sc.set(d.w * v, d.h, 1)); this.doors.setMatrixAt(n++, m); } this.doors.count = n; this.doors.instanceMatrix.needsUpdate = true; }
    // the garden gates: one swings away from whoever comes up to it, and falls to behind them
    if (this.wickets?.length) { if (!this.wicketM) { const b = new Builder(), w = CELL - 0.44; for (const yy of [0.12, 0.86]) b.box(w, 0.07, 0.05, 0x7a6040, S.wood, w / 2, yy, 0); for (let i = 0; i < 6; i++) b.box(0.085, 0.98 + (i % 5 === 0 ? 0.08 : 0), 0.035, i % 2 ? 0x8a6c44 : 0x80633e, S.wood, 0.06 + i * (w - 0.12) / 5, 0.04, 0.03); b.add(new THREE.BoxGeometry(Math.hypot(w, 0.7), 0.06, 0.04), 0x7a6040, S.wood, w / 2, 0.5, -0.01, 0, 0, Math.atan2(0.7, w)); const im = this.wicketM = new THREE.InstancedMesh(b.done(), this.mat, 256); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); }
      const im = this.wicketM, L = this.wickets, cp = this.cam.position; let n = 0; for (const g of L) g.near = 0;
      for (const [, x, , z] of seen) for (const g of L) { const dx = x - g.mx, dz = z - g.mz; if (dx * dx + dz * dz < 3.6) { if (!g.near && g.v < 0.05) g.sg = (dx * Math.cos(g.a) - dz * Math.sin(g.a)) * 0 + (dx * Math.sin(g.a) + dz * Math.cos(g.a)) > 0 ? -1 : 1; g.near = 1; } }
      for (const g of L) { const was = g.v; g.v += (g.near - g.v) * Math.min(1, dt * (g.near ? 5 : 2.6)); if (g.near && was < 0.08 && g.v >= 0.08 || !g.near && was > 0.1 && g.v <= 0.1) (this.doorAt || 0) < U.uTime.value && (this.doorAt = U.uTime.value + 2.5 + Math.random() * 4, 1) && (this.siteSnd ||= []).push([g.near ? "doorOpen" : "doorShut", 0.045, { cx: g.mx, cz: g.mz }]); if (n >= 256 || (g.mx - cp.x) ** 2 + (g.mz - cp.z) ** 2 > 40000) continue; m.compose(P.set(g.x, g.y, g.z), q.setFromAxisAngle(up, g.a + g.sg * g.v * 1.45), sc.set(1, 1, 1)); im.setMatrixAt(n++, m); } im.count = n; im.instanceMatrix.needsUpdate = true; }
    else if (this.wicketM) this.wicketM.count = 0;
    // the night watch: a man with a lantern on every beat, from dusk till first light
    { const dark = day > 0.74 || day < 0.05, want = dark && s.pop > 30 ? Math.min(4, 1 + Math.floor(s.pop / 200)) : 0, Wt = this.watch ||= []; if (this.watchSim !== s || !dark) { this.watchSim = s; Wt.length = 0; }
      if (Wt.length < want) { const R = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (s.isRoad(i, j) && !s.isWater(i, j)) R.push([i, j]); if (R.length > 3) while (Wt.length < want) { const [i, j] = R[Math.floor(Math.random() * R.length)]; Wt.push({ i, j, ni: i, nj: j, u: 1, walked: Math.random() * 3 }); } }
      if (!this.lant) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)); this.lant = new THREE.Points(g, new THREE.PointsMaterial({ map: this.soft, color: 0xffb060, size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.lant.frustumCulled = false; this.scene.add(this.lant); }
      const LP = this.lant.geometry.attributes.position; let n = 0;
      for (const w of Wt) { w.u += dt * pace * 1.05 / TILE; w.walked += dt * pace * 1.05; if (w.u >= 1) { const pi = w.i, pj = w.j; w.i = w.ni; w.j = w.nj; w.u = 0; const nx = D4.map(([a, b]) => [w.i + a, w.j + b]).filter(([a, b]) => s.isRoad(a, b) && !s.isWater(a, b)), fwd = nx.filter(([a, b]) => a !== pi || b !== pj), to = (fwd.length ? fwd : nx)[Math.floor(Math.random() * (fwd.length || nx.length))] || [w.i, w.j]; w.ni = to[0]; w.nj = to[1]; }
        const dx = w.ni - w.i, dz = w.nj - w.j, a = dx || dz ? Math.atan2(dx, dz) : w.a || 0; w.a = (w.a ?? a) + Math.atan2(Math.sin(a - (w.a ?? a)), Math.cos(a - (w.a ?? a))) * Math.min(1, dt * 5 + 0.02); const x = tx(w.i) + dx * w.u * TILE - Math.cos(a) * 1.6, z = tz(w.j) + dz * w.u * TILE + Math.sin(a) * 1.6, y = ground(x, z);
        sc.setScalar(1.04); m.compose(P.set(x, y, z), q.setFromAxisAngle(up, w.a), sc); C[late ? "gent" : "burgher"].add(m, dx || dz ? w.walked / 1.55 : -1, this.tint.set(0x1e2433), hc[3]); LP.setXYZ(n++, x + Math.cos(w.a) * 0.3 + Math.sin(w.a) * 0.25, y + 0.85, z - Math.sin(w.a) * 0.3 + Math.cos(w.a) * 0.25); }
      this.lant.geometry.setDrawRange(0, n); LP.needsUpdate = true; this.lant.visible = n > 0; }
    brol.done(); for (const k in C) C[k].done(); this.coaches.forEach((M, i) => { M.count = coach[i]; M.instanceMatrix.needsUpdate = M.geometry.attributes.aTrim.needsUpdate = true; }); this.riding = coach[0] + coach[1] + coach[2] + coach[3];
  }
  hands(K) { if (!this.handT || U.uTime.value - this.handT > 1 || U.uTime.value < this.handT) { this.handT = U.uTime.value; this.handL = K.all.filter(p => p.j && p.at === p.j && !p.trip && WORKS[K.at.get(p.j)?.kind]); } return this.handL; }
  // the company, if the pointer is on it
  pickCompany(px, py) { const c = this.coy, s = this.sim; if (!c || !(s.troops > 0)) return false; const v = new V3(), at = (x, z) => { v.set(x, this.land.height(x, z) + 1, z).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }; const men = this.battle?.ours?.filter(a => a.st !== "dying") || []; for (const a of men) { const p = at(a.x, a.z); if (p && Math.hypot(p[0] - px, p[1] - py) < 16) return true; } const p = at(c.x, c.z), e = at(c.x + 1, c.z), f = at(c.x, c.z + 1); if (!p) return false; const ppm = Math.max(e ? Math.hypot(e[0] - p[0], e[1] - p[1]) : 0, f ? Math.hypot(f[0] - p[0], f[1] - p[1]) : 0); return Math.hypot(p[0] - px, p[1] - py) < Math.max(14, ppm * Math.min(8, 1.5 + Math.min(40, s.troops) * 0.16)); }
  pickPerson(px, py) { let best = null, bd = 18; const v = new V3(); for (const [p, x, y, z] of this.seen || []) { v.set(x, y, z).project(this.cam); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py); if (d < bd) { bd = d; best = p; } } return best; }

  // ---- a case over the door of every household that can't find work
  markJobs() {
    if (!this.jobM) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d"); x.fillStyle = "#f6f3ec"; x.beginPath(); x.arc(64, 58, 50, 0, 7); x.fill(); x.beginPath(); x.moveTo(50, 102); x.lineTo(64, 124); x.lineTo(78, 102); x.fill();
      x.strokeStyle = "#3a2417"; x.lineWidth = 5; x.beginPath(); x.roundRect(51, 29, 26, 16, 5); x.stroke(); x.fillStyle = "#7a4a2a"; x.beginPath(); x.roundRect(30, 41, 68, 44, 6); x.fill(); x.fillStyle = "#5a331c"; x.fillRect(30, 58, 68, 3); for (const u of [42, 79]) x.fillRect(u, 41, 7, 44); x.fillStyle = "#d3a648"; x.fillRect(60, 54, 8, 11); for (const u of [42, 79]) x.fillRect(u, 57, 7, 6);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this.jobG = new THREE.BufferGeometry(); this.jobMat = new THREE.PointsMaterial({ map: t, size: 34, sizeAttenuation: false, transparent: true, alphaTest: 0.1, depthTest: false, fog: false, toneMapped: false }); this.jobM = new THREE.Points(this.jobG, this.jobMat); this.jobM.renderOrder = 6; this.jobM.frustumCulled = false; this.scene.add(this.jobM);
    }
    const P = [], K = this.folk; if (K && (this.overAll || this.sim.idle > 0.04 && this.sim.jobs < this.sim.pop * 0.56)) for (const o of this.sim.b) { if (o.kind !== "house" || o.draft) continue; const l = K.homes.get(o.id) || [], n = l.filter(p => !p.j && K.age(p) >= 16 && K.age(p) < 62 && !(p.x && p.m && this.sim.age < 3)).length; if (n && l.length && (this.overAll || n >= Math.max(1, l.length * 0.22))) P.push(o.cx, o.y + tallOf(o) + 2.6, o.cz); }
    this.jobM.visible = P.length > 0; this.jobG.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); this.jobs = P.length / 3;
    // and over any place of work with places it cannot fill: a figure, waiting to be taken on
    if (!this.handM) { const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d"); x.fillStyle = "#f6f3ec"; x.beginPath(); x.arc(64, 58, 50, 0, 7); x.fill(); x.beginPath(); x.moveTo(50, 102); x.lineTo(64, 124); x.lineTo(78, 102); x.fill();
      x.fillStyle = "#3a2417"; x.beginPath(); x.arc(64, 40, 13, 0, 7); x.fill(); x.beginPath(); x.moveTo(38, 90); x.quadraticCurveTo(38, 58, 64, 58); x.quadraticCurveTo(90, 58, 90, 90); x.closePath(); x.fill(); x.fillStyle = "#d3a648"; x.fillRect(84, 24, 6, 22); x.fillRect(76, 32, 22, 6);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this.handG = new THREE.BufferGeometry(); this.handM = new THREE.Points(this.handG, new THREE.PointsMaterial({ map: t, size: 34, sizeAttenuation: false, transparent: true, alphaTest: 0.1, depthTest: false, fog: false, toneMapped: false })); this.handM.renderOrder = 6; this.handM.frustumCulled = false; this.scene.add(this.handM); }
    const Q = []; if (K && this.sim.pop > 0 && (this.overAll || (this.sim.staff ?? 1) < 0.95)) { const n = new Map(); for (const p of K.all) if (p.j) n.set(p.j, (n.get(p.j) || 0) + 1); for (const o of this.sim.b) { if (o.draft || o.kind === "lot" || o.cx == null) continue; const want = jobsOf(o), got = n.get(o.id) || 0; if (o.rise || o.kind === "rubble") continue; if (this.overAll ? got < want : want >= 2 && got < 2 && got < want * 0.67 || want === 1 && !got) Q.push(o.cx, o.y + tallOf(o) + 2.6, o.cz); } }
    this.handM.visible = Q.length > 0; this.handG.setAttribute("position", new THREE.Float32BufferAttribute(Q, 3)); this.wanted = Q.length / 3;
  }

  // ---- a patch of trodden gravel by the street where a cart can stand
  bays() {
    if (!this.bayM) { this.bayM = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 6.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c7b62, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true, depthWrite: false, alphaMap: (() => { const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; const x = cv.getContext("2d"), d = x.createImageData(64, 128); for (let v = 0; v < 128; v++) for (let u = 0; u < 64; u++) { const e = Math.min(u, 63 - u) / 20, g = Math.min(v, 127 - v) / 26, k = Math.max(0, Math.min(1, Math.min(e, g) + (hash(u, v, 5) - 0.5) * 0.5)) * 235; d.data.set([k, k, k, 255], (v * 64 + u) * 4); } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(cv); })() }), 300); this.bayM.receiveShadow = true; this.bayM.frustumCulled = false; this.scene.add(this.bayM); }
    const K = this.folk, M = this.bayM, m = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; if (K) for (const o of this.sim.b) { if (n >= 300 || o.kind === "lot" || o.kind === "wall" || o.kind === "farm" || o.kind === "well" || o.kind === "house" && o.plan?.k !== "villa" && o.plan?.k !== "shop") continue; const b = K.bay(o); if (!b) continue; M.setMatrixAt(n++, m.compose(new V3(b[0] + Math.sin(b[2]) * 1.2, Math.max(0.3, this.land.height(b[0], b[1])) + 0.07, b[1] + Math.cos(b[2]) * 1.2), q.setFromAxisAngle(new V3(0, 1, 0), b[2]), new V3(1, 1, 1))); }
    M.count = n; M.instanceMatrix.needsUpdate = true;
  }

  // ---- where a street can be taken on from: a dot beside every stretch that has room
  // the overview: a string from every house to each place its people work, green for a short walk and red for a long one; gold where the player tied it
  strings(on, pull, only) {
    if (!this.strM) { this.strG = new THREE.BufferGeometry(); this.strM = new THREE.LineSegments(this.strG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false, fog: false, toneMapped: false })); this.strM.renderOrder = 5; this.strM.frustumCulled = false; this.scene.add(this.strM); }
    this.strM.visible = !!on; if (this.overAll !== !!on) { this.overAll = !!on; this.markJobs(); } if (!on) return 0; const K = this.folk, P = [], C = [], seen = new Set(); let n = 0;
    const arc = (ax, ay, az, bx, by, bz, r, g, b) => { const d = Math.hypot(bx - ax, bz - az), up = Math.min(16, 3 + d * 0.22); let px = ax, py = ay, pz = az; for (let q = 1; q <= 10; q++) { const t = q / 10, x = ax + (bx - ax) * t, y = ay + (by - ay) * t + Math.sin(Math.PI * t) * up, z = az + (bz - az) * t; P.push(px, py, pz, x, y, z); C.push(r, g, b, r, g, b); px = x; py = y; pz = z; } };
    if (K) for (const p of K.all) { if (!p.j || !p.h) continue; const key = p.h * 100003 + p.j; if (seen.has(key)) continue; seen.add(key); const h = K.at.get(p.h), w = K.at.get(p.j); if (!h || !w || h.cx == null || w.cx == null || h !== only && w !== only) continue; const d = Math.hypot(h.cx - w.cx, h.cz - w.cz) / 8, c = h.sends === w.id ? [1, 0.82, 0.3] : d <= 6 ? [0.5, 0.85, 0.4] : d <= 12 ? [0.95, 0.72, 0.25] : [0.95, 0.32, 0.25]; arc(h.cx, h.y + tallOf(h) + 0.5, h.cz, w.cx, w.y + tallOf(w) + 0.5, w.cz, ...c); n++; }
    if (pull) arc(pull.from.cx, pull.from.y + tallOf(pull.from) + 0.5, pull.from.cz, pull.x, pull.y, pull.z, 1, 1, 1);
    this.strG.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); this.strG.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return n;
  }
  dots(on) {
    this.dotsOn = on; if (!this.dotM) { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); x.fillStyle = "#1f1b16"; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(32, 32, 21, 0, 7); x.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this.dotM = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: t, size: 13, sizeAttenuation: false, transparent: true, alphaTest: 0.1, depthTest: false, fog: false, toneMapped: false })); this.dotM.renderOrder = 5; this.dotM.frustumCulled = false; this.scene.add(this.dotM); }
    this.dotM.visible = !!on; if (!on) return; const s = this.sim, P = []; this.dotL = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (s.isRoad(i, j)) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const u = i + a, v = j + b; if (s.why("road", u, v)) continue; const x = tx(i) + a * TILE * 0.62, z = tz(j) + b * TILE * 0.62; P.push(x, Math.max(0.6, this.land.height(x, z)) + 0.5, z); this.dotL.push([x, z, u, v, i, j]); }
    this.dotM.geometry.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  }
  // the street about to be laid, as it's drawn out
  strip(list) {
    if (!this.stripM) { const mat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.999 }), mk = g => { const M = new THREE.InstancedMesh(g, mat, 420); M.renderOrder = 3; M.frustumCulled = false; M.setColorAt(0, new THREE.Color()); this.scene.add(M); return M; }; this.stripM = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); this.stripC = mk(new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2)); }
    const M = this.stripM, C = this.stripC, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), Wd = 6.1; M.visible = C.visible = !!list?.length; if (!M.visible) return;
    const yAt = (i, j) => Math.max(0.9, this.land.height(tx(i), tz(j)) + 0.45), n = Math.min(400, list.length); let s = 0;
    const seg = (a, b, ok) => { const ax = tx(a[0]), az = tz(a[1]), bx = tx(b[0]), bz = tz(b[1]), len = Math.hypot(bx - ax, bz - az); q.setFromAxisAngle(up, Math.atan2(bx - ax, bz - az)); m.compose(new V3((ax + bx) / 2, (yAt(...a) + yAt(...b)) / 2, (az + bz) / 2), q, new V3(Wd, 1, len)); M.setMatrixAt(s, m); M.setColorAt(s++, this.tint.set(ok ? 0xeadfb8 : 0xb5452f)); };
    for (let k = 0; k < n; k++) { const [i, j, ok] = list[k]; m.makeScale(Wd, 1, Wd).setPosition(tx(i), yAt(i, j), tz(j)); C.setMatrixAt(k, m); C.setColorAt(k, this.tint.set(ok ? 0xeadfb8 : 0xb5452f)); const p = list[k - 1]; if (p && Math.abs(p[0] - i) <= 1 && Math.abs(p[1] - j) <= 1) seg(p, list[k], ok && p[2]); }
    { const [i, j, ok] = list[0], nb = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([a, b]) => this.sim.isRoad(i + a, j + b)); if (nb && !this.sim.isRoad(i, j)) seg([i + nb[0] * 0.5, j + nb[1] * 0.5], list[0], ok); }
    C.count = n; M.count = s; M.visible = s > 0; M.instanceMatrix.needsUpdate = C.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; C.instanceColor.needsUpdate = true;
  }
  nearDot(h) { let b = null, bd = 5.5; if (h && this.dotsOn) for (const d of this.dotL) { const k = Math.hypot(d[0] - h.x, d[1] - h.z); if (k < bd) { bd = k; b = d; } } return b; }

  // ---- the ghost of what you're about to build
  ghost(kind, i, j, rot, ok, reach, design) {
    const key = kind && [kind, i, j, rot, ok].join(); if (kind && key === this.ghKey && design === this.ghD && this.gh.visible) return; this.ghKey = key; this.ghD = design;      // (nothing has moved)
    if (!this.gh) { this.gh = new THREE.Group(); this.ghM = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.72, emissive: 0x335522, roughness: 1 }); this.ghP = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false })); this.ghP.renderOrder = 3; this.scene.add(this.gh, this.ghP); }
    this.gh.clear(); this.gh.visible = this.ghP.visible = !!kind; U.uGrid.value = kind ? 1 : 0; U.uReach.value.z = 0; if (!kind) return;
    const [w, d] = kind === "clear" ? [1, 1] : this.sim.size(kind, rot, design?.plan), cx = (i + w / 2) * TILE - HALF, cz = (j + d / 2) * TILE - HALF, y = Math.max(0, this.land.height(cx, cz)), a = rot * Math.PI / 2;
    U.uCursor.value.set(cx, cz, 0, 0); if (reach) U.uReach.value.set(cx, cz, reach * TILE, 0);
    this.ghP.position.set(cx, y + 0.6, cz); this.ghP.scale.set(w * TILE, 1, d * TILE); this.ghP.material.color.set(ok ? 0x9fb56a : 0xb5452f); this.ghM.emissive.set(ok ? 0x20280f : 0x5a120a);
    if (kind !== "road" && kind !== "clear") for (const [name, dx, dz, t] of shapesFor({ kind, i, j, level: 1, tier: this.sim.age, plan: design?.plan, look: design?.look, sheets: 0 }, hash)) { if (!G[name]) continue; const me = new THREE.Mesh(G[name], this.ghM), p = new V3(dx, 0, dz).applyAxisAngle(new V3(0, 1, 0), a); me.position.set(cx + p.x, y, cz + p.z); me.rotation.y = a + t; this.gh.add(me); }
  }
  // the ground under a point on the screen
  // the building under a point on the screen: what's drawn there, not the ground behind it
  pickBuilding(px, py) {
    const g = this.pick(px, py), o = this.rc.ray.origin, d = this.rc.ray.direction; if (d.y > -0.02) return g; const end = g ? Math.hypot(g.x - o.x, g.z - o.z) / Math.hypot(d.x, d.z) : 600;
    for (let t = Math.max(0, (o.y - 70) / -d.y); t < end; t += 0.6) { const i = Math.floor((o.x + d.x * t + HALF) / TILE), j = Math.floor((o.z + d.z * t + HALF) / TILE), b = this.sim.at(i, j); if (!b) continue; const y = o.y + d.y * t - b.y; if (b.plan?.W && y > 1 && !this.stands(b, o.x + d.x * t, o.z + d.z * t)) continue; if (y < tallOf(b) && Math.abs(o.x + d.x * t - b.cx) < b.w * TILE / 2 - 0.8 && Math.abs(o.z + d.z * t - b.cz) < b.d * TILE / 2 - 0.8) return { x: b.cx, z: b.cz, i, j }; }
    return g;
  }
  // is there house, not garden, over this spot?
  stands(o, x, z) { const p = o.plan, a = o.rot * Math.PI / 2 + (o.skew || 0), u = x - o.cx, v = z - o.cz, X = Math.floor((u * Math.cos(a) - v * Math.sin(a)) / CELL + p.W / 2), Z = Math.floor((u * Math.sin(a) + v * Math.cos(a)) / CELL + p.D / 2); return X >= 0 && Z >= 0 && X < p.W && Z < p.D && !!p.f[0].c[Z * p.W + X]; }
  look(o) {                                    // a view of one building with the fewest neighbours in the way
    const high = tallOf, w = this.want, dist = Math.min(this.view.dist, 24 + Math.max(o.w, o.d) * 15); let best = null;
    for (const p of [0.5, 0.68, 0.86, 1.02]) for (const t of [0.5, -0.5, 0.2, -0.2, 0.85, -0.85]) {
      const yaw = turnOf(o) + t; let hit = 0;
      for (const y of [2.5, 6, 10]) for (let s = 4; s < dist; s += 1.5) { const h = y + Math.sin(p) * s; if (h > 15) break; const i = Math.floor((o.cx + Math.sin(yaw) * Math.cos(p) * s + HALF) / TILE), j = Math.floor((o.cz + Math.cos(yaw) * Math.cos(p) * s + HALF) / TILE), q = this.sim.at(i, j); if (q && q !== o && high(q) > h) { hit++; break; } }
      const c = hit * 2 + Math.abs(p - 0.5) * 3 + Math.abs(t) * 0.3; if (!best || c < best.c) best = { c, p, yaw };
    }
    const turn = Math.PI * 2; w.x = o.cx; w.z = o.cz; w.dist = dist; w.pitch = best.p; w.yaw = best.yaw + Math.round((this.view.yaw - best.yaw) / turn) * turn;
  }
  // ---- drawing a plan on the building itself
  lookDown(o, floors) { const w = this.want, turn = Math.PI * 2, yaw = turnOf(o) + 0.32; w.x = o.cx; w.z = o.cz; const tall = innerWidth <= 760; w.dist = (20 + Math.max(o.w, o.d) * 11 + floors * 2) * (tall ? 1.35 : 1); w.pitch = 1.08; if (!tall) { w.x -= Math.cos(yaw) * w.dist * 0.1; w.z += Math.sin(yaw) * w.dist * 0.1; } w.yaw = yaw + Math.round((this.view.yaw - yaw) / turn) * turn; }
  lookAcross(o, floors) { this.look(o); this.want.dist = (32 + Math.max(o.w, o.d) * 12 + floors * 3) * (innerWidth <= 760 ? 1.35 : 1); this.want.pitch = Math.max(0.6, this.want.pitch); }
  // where a point on the screen falls on the drawing board, in squares from the back left corner: on the sheets, or the ground
  planPoint(px, py, o, level = null) {
    const v = new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), rc = this.rc || (this.rc = new THREE.Raycaster()); rc.setFromCamera(v, this.cam); const p = rc.ray.origin, d = rc.ray.direction; if (d.y > -0.02) return null; const L = o.draft || o.plan, a = turnOf(o), W = L.W, D = L.D;
    const on = n => { const t = (p.y - (o.y + (n ? BASE + (n - 1) * PLATE : 0.05))) / -d.y, x = p.x + d.x * t - o.cx, z = p.z + d.z * t - o.cz; return [(x * Math.cos(a) - z * Math.sin(a)) / CELL + W / 2, (x * Math.sin(a) + z * Math.cos(a)) / CELL + D / 2, n]; }; if (level !== null) return on(level);
    for (let n = L.f.length; n > 0; n--) { const q = on(n), x = Math.floor(q[0]), z = Math.floor(q[1]); if (x >= 0 && z >= 0 && x < W && z < D && L.f[n - 1].c[z * W + x]) return q; } return on(0);
  }
  // the squares themselves, ruled over the plot while it's being laid out
  planGrid(o) {
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid = null; } if (!o) return; const [W, D] = dims(o.kind, o.draft || o.plan), P = [], x = W * CELL / 2, z = D * CELL / 2; for (let i = 0; i <= W; i++) P.push(i * CELL - x, 0, -z, i * CELL - x, 0, z); for (let i = 0; i <= D; i++) P.push(-x, 0, i * CELL - z, x, 0, i * CELL - z);
    this.gridM ||= new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 }); this.grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P, 3)), this.gridM); this.grid.position.set(o.cx, o.y + 0.12, o.cz); this.grid.rotation.y = turnOf(o); this.scene.add(this.grid);
  }
  // a marker over squares x0..x1, z0..z1 of a floor
  planMark(o, F, x0, z0, x1, z1, color, high = 0.1) {
    if (!this.mark) { this.mark = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthTest: false })); this.mark.renderOrder = 4; this.scene.add(this.mark); }
    this.mark.visible = !!o; if (!o) return; const a = turnOf(o), [W, D] = dims(o.kind, o.draft || o.plan), p = new V3(((x0 + x1) / 2 - W / 2) * CELL, 0, ((z0 + z1) / 2 - D / 2) * CELL).applyAxisAngle(new V3(0, 1, 0), a);
    this.mark.position.set(o.cx + p.x, o.y + (F ? BASE + (F - 1) * PLATE : 0.05) + 0.04, o.cz + p.z); this.mark.rotation.y = a; this.mark.scale.set(Math.max(0.3, (x1 - x0) * CELL), high, Math.max(0.3, (z1 - z0) * CELL)); this.mark.material.color.set(color);
  }
  pick(px, py) {
    const v = new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), rc = this.rc || (this.rc = new THREE.Raycaster()); rc.setFromCamera(v, this.cam); const o = rc.ray.origin, d = rc.ray.direction; if (d.y > -0.02) return null;
    let t = (o.y - 3) / -d.y; for (let k = 0; k < 6; k++) { const y = Math.max(WATER_Y, this.land.height(o.x + d.x * t, o.z + d.z * t)); t = (o.y - y) / -d.y; }
    const x = o.x + d.x * t, z = o.z + d.z * t; return { x, z, i: Math.floor((x + HALF) / TILE), j: Math.floor((z + HALF) / TILE) };
  }
  // a small picture of a building for the build bar
  portrait(name, w = 132, h = 92) {
    const list = Array.isArray(name) ? name : [[name, 0, 0, 0]], sc = new THREE.Scene(), g = new THREE.Group(); for (const [n, x, z, a] of list) { if (!G[n]) continue; const m = new THREE.Mesh(G[n], this.mat); m.position.set(x, 0, z); m.rotation.y = a; g.add(m); } sc.add(g); sc.environment = this.scene.environment; sc.environmentIntensity = 0.7;
    const l = new THREE.DirectionalLight(0xfff0d8, 3.2); l.position.set(3, 5, 4); sc.add(l); const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new V3()), sp = bb.getBoundingSphere(new THREE.Sphere()).radius, cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 500), dir = new V3(0.75, 0.55, 1).normalize(); cam.position.copy(c).addScaledVector(dir, sp / Math.sin(12 * Math.PI / 180) * 0.82); cam.lookAt(c);
    const keep = [U.uSnow.value, U.uNight.value]; U.uSnow.value = U.uNight.value = 0; const r = this.r, pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(w * 2, h * 2, false); r.setClearColor(0x000000, 0); r.render(sc, cam);
    const cv = document.createElement("canvas"); cv.width = w * 2; cv.height = h * 2; cv.getContext("2d").drawImage(r.domElement, 0, 0); r.setPixelRatio(pr); this.resize(); [U.uSnow.value, U.uNight.value] = keep; return cv;
  }

  // the sky, sun, season; `day` is how far through the turn we are: 0 dawn, 0.35 noon, 0.7 dusk, then night
  light(day, season, age, quick) {
    const DAY = 0.7, up = day < DAY, a = up ? day / DAY * Math.PI : (day - DAY) / (1 - DAY) * Math.PI, e = Math.sin(a), winter = season >= 5 || season === 0, high = lerp(0.5, 1, season === 3 || season === 2 ? 1 : winter ? 0.25 : 0.65);
    const dusk = up ? 1 - smooth(0, 0.42, e) : 0, dark = up ? 1 - smooth(0, 0.2, e) : 1, night = up ? Math.max(0, 1 - e * 5) * 0.65 : 0.65 + 0.35 * smooth(0, 0.3, e); U.uNight.value = night; U.uFlame.value = [0.3, 0.3, 0.36, 0.5, 0.85][this.sim?.age ?? 1] ?? 0.4; { const a = this.sim?.has("powerhouse") ? 1 : 0; if (a !== U.uArc.value) { U.uArc.value = a; this.halo?.material.color.set(a ? 0xdfeaff : 0xffb766); } }
    const dir = new V3(Math.cos(a) * 0.95, 0.12 + e * high * 1.15, 0.62).normalize(); this.dir = dir;
    this.sun.color.set(0xfff3e2).lerp(new THREE.Color(0xff8a42), dusk * 0.75).lerp(new THREE.Color(0xff5a1e), up ? (1 - smooth(0, 0.22, e)) * 0.7 : 0); this.sun.intensity = up ? 3.7 * smooth(0, 0.28, e) + 0.05 : 0; if (!up) { this.sun.color.set(0x8ea6d8); this.sun.intensity = 1.4 * smooth(0, 0.25, e); }
    this.hemi.intensity = lerp(0.95, 0.76, night); this.hemi.color.set(0xbcd0e2).lerp(new THREE.Color(0x40547f), night); this.hemi.groundColor.set(0x6a5f45).lerp(new THREE.Color(0x1c2233), night);
    this.scene.environmentIntensity = lerp(0.46, 0.12, night);
    const top = new THREE.Color(winter ? 0x8fa2b4 : 0x5c86b8).lerp(new THREE.Color(0x0a1226), night), low = new THREE.Color(winter ? 0xcdd3d6 : 0xc3d0d6).lerp(new THREE.Color(0xe2a070), dusk * 0.6).lerp(new THREE.Color(0x1a2438), Math.min(1, night * 1.15)); if (age >= 3) low.lerp(new THREE.Color(0x8d8578).multiplyScalar(1 - night * 0.8), 0.28);
    { const g = Math.min(1, (this.grey || 0) * 1.2), ov = new THREE.Color(0x7d858c).multiplyScalar(1 - night * 0.85); top.lerp(ov, g * 0.85); low.lerp(ov.clone().multiplyScalar(1.15), g * 0.7); this.sun.intensity *= 1 - g * 0.72; this.hemi.intensity *= 1 + g * 0.12; }
    if (this.bolt > 0) { const f = this.bolt * this.bolt * (0.55 + 0.45 * Math.sin(this.bolt * 38)), wh = new THREE.Color(0xdfe6ff); this.hemi.intensity += 2.6 * f; this.hemi.color.lerp(wh, f); top.lerp(wh, f * 0.7); low.lerp(wh, f * 0.8); }
    { const clear = 1 - Math.min(1, (this.grey || 0) * 1.2) * 0.85, k = (1 - smooth(0, up ? 0.5 : 0.42, e)) * clear * (up ? 1 : 0.9), west = up ? dir.x : a < Math.PI / 2 ? -0.95 : 0.95; this.skyU.duskK.value = k; this.skyU.duskS.value = up ? k : 0; this.skyU.duskD.value.set(west, 0, 0.62).normalize();
      const warm = new THREE.Color(0xd98a5e); this.hemi.color.lerp(new THREE.Color(0xe0a48e), k * (up ? 0.55 : 0.3)); low.lerp(warm, k * (up ? 0.5 : 0.28)); }
    this.skyU.top.value.copy(top); this.skyU.low.value.copy(low); this.skyU.sunD.value.copy(dir); this.skyU.glow.value.set(up ? 0xffc890 : 0x9fb0d0).multiplyScalar(up ? 0.8 : 0.5); if (up) this.skyU.glow.value.lerp(new THREE.Color(0xff5a18), this.skyU.duskK.value * 0.85).multiplyScalar(1 - this.skyU.duskK.value * 0.45); this.scene.fog.color.copy(low).lerp(top, 0.18); { const mi = this.mistNow || 0, pale = new THREE.Color(0xc9ccca).multiplyScalar(1 - night * 0.8); this.scene.fog.color.lerp(pale, mi * 0.8); top.lerp(pale, mi * 0.55); low.lerp(pale, mi * 0.85); this.skyU.top.value.copy(top); this.skyU.low.value.copy(low); this.sun.intensity *= 1 - mi * 0.45; this.scene.fog.near = lerp(150 + this.view.dist, this.view.dist * 0.55, mi); this.scene.fog.far = lerp(1050 + this.view.dist * 1.4, 230 + this.view.dist * 1.7, mi); } this.smokeU.uLit.value = lerp(1, 0.2, night); this.halo.material.opacity = Math.max(0, night - 0.25) * 1.1;
  }
  // the building whose walls or roof take up this spot, m metres of room allowed round it
  // a ship too tall for a bridge: the roadway in its path is hauled up on its hinge, away from the hull, and let down behind it
  // from a burning building to the nearest water by the streets: a street beside the river or a well if one is near, or else the pump a few doors down
  waterWay(o) { const s = this.sim, K = this.folk, g = K.gate(o); if (!g) return null; const f = K.field(g[0], g[1]), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF; let best = null, bd = 1e9, far = null;
    for (let j = Math.max(0, g[1] - 16); j <= Math.min(N - 1, g[1] + 16); j++) for (let i = Math.max(0, g[0] - 16); i <= Math.min(N - 1, g[0] + 16); i++) { const d = f[idx(i, j)]; if (!d || d > 18 || s.isWater(i, j)) continue; if (d >= 5 && d <= 6 && !far) far = [i, j, 0, 0];
      for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { if (!inside(i + a, j + b)) continue; const wet = s.isWater(i + a, j + b) && !s.isRoad(i + a, j + b), well = !wet && s.at(i + a, j + b)?.kind === "well"; if ((wet || well) && d - (well ? 1 : 0) < bd && d >= 2) { bd = d - (well ? 1 : 0); best = [i, j, a, b, well]; } } }
    const end = best || far; if (!end) return null; const c = [[end[0], end[1]]]; let [i, j] = c[0]; while (f[idx(i, j)] > 1) { const nx = s.streetSteps(i, j).find(([a, b]) => f[idx(a, b)] === f[idx(i, j)] - 1); if (!nx) return null; [i, j] = nx; c.push(nx); } c.reverse();
    const gx = tx(g[0]), gz = tz(g[1]), dl = Math.hypot(cx - gx, cz - gz) || 1, back = Math.max(0, dl - (Math.min(o.w, o.d) * TILE / 2 + 3.2)), p0 = [gx + (cx - gx) / dl * back, gz + (cz - gz) / dl * back], pts = [p0, ...c.map(([a, b]) => [tx(a), tz(b)])]; let p1 = pts.at(-1);
    if (best) { let r = best[4] ? 2.6 : 2.5; if (!best[4]) while (r < 7 && this.land.wet(p1[0] + best[2] * (r + 0.8), p1[1] + best[3] * (r + 0.8)) >= 22) r += 0.5; p1 = [p1[0] + best[2] * r, p1[1] + best[3] * r]; pts.push(p1); } else { p1 = [p1[0] + 2.6, p1[1] + 2.2]; pts.push(p1); }
    const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const L = len.at(-1); if (L < 4) return null;
    const dir = (A, B) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; }, at = d => { d = Math.max(0, Math.min(L - 0.001, d)); let k = 1; while (len[k] < d) k++; const A = pts[k - 1], B = pts[k], u = (d - len[k - 1]) / (len[k] - len[k - 1] || 1), [dx, dz] = dir(A, B); return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, dx, dz]; };
    return { L, at, p0, p1, d0: dir([cx, cz], p0), d1: dir(pts.at(-2), p1) }; }
  liftSpans(dt, pace) {
    const fresh = this.spanFresh; this.spanFresh = false; if (!this.draws?.size) return;
    const A = this.boats.afloat, m = this.spM ||= new THREE.Matrix4(), r = this.spR ||= new THREE.Matrix4(), t = this.spT ||= new THREE.Matrix4(), v = this.spA ||= new V3(), gd = dt * Math.max(1, Math.min(pace, 6)); let touched = null;
    const occ = new Set(); for (const q of this.folk?.trips || []) if (q.x !== undefined && !q.done) occ.add(idx(Math.floor((q.x + HALF) / TILE), Math.floor((q.z + HALF) / TILE)));
    const all = [...this.draws.values()];
    for (const lf of all) { const B = lf.blk;
      // who is bound through here: a hull under way that will cross the bridge inside the opening and stands taller than the roadway
      let want = false; for (const b of A) { if (b.top < B.under - 0.2 || !b.q && b.to === b.x) continue; let ahead = 0;
        if (B.ew) { if (Math.hypot(b.x - B.cx, b.z - B.cz) > b.hull + 6 + B.half) continue; }
        else { const sg = Math.sign(b.to - b.x), near = Math.abs(B.cx - b.x) < b.hull + 8; ahead = (B.cx - b.x) * sg; if (!near && !(ahead > 0 && ahead < b.lead + b.hull && (b.to - B.cx) * sg > -b.hull)) continue; const zc = !near && b.zAt ? b.zAt(B.cx) : b.z; if (Math.abs(zc - B.cz) > B.half + 1.5) continue; }
        want = true; if (b.q && lf.a < 1.2 && ahead > 0 && ahead < b.hull + 16) b.q.halt = true; }
      if (want) lf.keep = 2; else if (lf.keep > 0) { lf.keep -= gd; want = true; }
      if (want && !lf.want && lf.p < 0.01 && lf.first) this.onSpan?.("call", lf.H.x, lf.H.z); lf.want = want;
      const was = lf.p, full = all.some(l => l.blk === B && l.tiles.some(sp => occ.has(sp.g))), rate = gd / 3.8 * lf.slow; lf.p = Math.max(0, Math.min(1, was + (!want ? -rate : was > 0 || !full ? rate : 0)));
      if (lf.p !== was && (lf.cr -= gd) < 0) { lf.cr = 0.7 + Math.random() * 0.7; this.onSpan?.("creak", lf.H.x, lf.H.z); } if (was > 0 && lf.p === 0) { lf.bump = 1; this.onSpan?.("land", lf.H.x, lf.H.z); } if (lf.bump > 0) lf.bump = Math.max(0, lf.bump - gd * 2.4);
      const p = lf.p, a = 1.3 * p * p * p * (p * (6 * p - 15) + 10) + 0.016 * lf.bump * Math.abs(Math.sin(lf.bump * 13)); if (a === lf.a && !fresh) continue; lf.a = a;       // (slow off the seat, slow to the top, and a judder as it comes home)
      r.makeRotationAxis(lf.ax, a); const H = lf.H;
      for (const [mode, name, n, M0] of lf.refs) { const im = this.inst.get(name); if (!im || n >= im.count) continue;
        if (mode === 2) { v.copy(lf.v).applyMatrix4(r).sub(lf.v); m.makeTranslation(v.x, v.y, v.z); } else { const y = H.y + (mode ? lf.P : 0); m.makeTranslation(H.x, y, H.z).multiply(r).multiply(t.makeTranslation(-H.x, -y, -H.z)); }
        im.setMatrixAt(n, t.multiplyMatrices(m, M0)); (touched ||= new Set()).add(im); }
    }
    if (touched) for (const im of touched) im.instanceMatrix.needsUpdate = true;
  }
  solidAt(x, z, y, m) {
    for (const [a, b] of m ? [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m * 0.7, m * 0.7], [-m * 0.7, m * 0.7], [m * 0.7, -m * 0.7], [-m * 0.7, -m * 0.7]] : [[0, 0]]) {
      const X = x + a, Z = z + b, o = this.sim.at(Math.floor((X + HALF) / TILE), Math.floor((Z + HALF) / TILE)); if (!o || o.cx == null || o.kind === "lot" || o.kind === "garden" || KINDS[o.kind].prop && o.kind !== "wall") continue;
      if (y > o.y + roofOf(o)) continue;
      if (o.kind === "wall") { if (Math.abs(X - o.cx) < 1.6 && Math.abs(Z - o.cz) < 1.6 || (o.join & 5 && Math.abs(X - o.cx) < 1 || o.join & 10 && Math.abs(Z - o.cz) < 1)) return o; continue; }
      if (o.kind === "farm") { const r = turnOf(o), u = X - o.cx, v = Z - o.cz, lx = u * Math.cos(r) - v * Math.sin(r), lz = u * Math.sin(r) + v * Math.cos(r); if (Math.abs(lx + 5) < 6.5 && Math.abs(lz + 7) < 4 || Math.abs(lx - 7) < 3.4 && Math.abs(lz + 8.5) < 2.7) return o; continue; }
      if (o.plan?.W ? this.stands(o, X, Z) : Math.abs(X - o.cx) < o.w * TILE / 2 - 0.8 && Math.abs(Z - o.cz) < o.d * TILE / 2 - 0.8) return o;
    }
    return null;
  }
  // near the ground the point looked at is kept in the open as well, so moving along a row of houses slides along their fronts
  roam(street = false) {
    const w = this.want; if (w.dist > 30) return; const y = Math.max(0, this.land.height(w.x, w.z)) + 2; if (!this.solidAt(w.x, w.z, y, 1.4)) return; let best = null;
    for (let r = 0.4; r < 18 && !(best && r > best[0] + (street ? 5 : 0)); r += 0.4) for (let q = 0; q < 24; q++) { const a = q / 24 * Math.PI * 2, x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r; if (this.solidAt(x, z, y, 1.4)) continue; const c = r - (street && this.sim.isRoad(Math.floor((x + HALF) / TILE), Math.floor((z + HALF) / TILE)) ? 5 : 0); if (!best || c < best[1]) best = [r, c, x, z]; }
    if (best) { w.x = best[2]; w.z = best[3]; }
  }
  // down in the street the camera comes in closer sooner than go through a wall behind it; higher up it rises over the roof in its way
  outdoors(dt, p, x, y, z) {
    const g = this.rig ||= { pull: 1, lift: 0 }, dx = p.x - x, dy = p.y - y, dz = p.z - z, len = Math.hypot(dx, dy, dz) || 1, off = !!this.daylit || this.folkDay != null; let pull = 1, lift = 0;
    if (!off && this.view.dist < 30 && dy < 11) {
      const home = this.solidAt(x, z, y, 0); let t = 0; if (home) { while (t < 30 && this.solidAt(x + dx / len * t, z + dz / len * t, y + dy / len * t, 0.9) === home) t += 0.4; t += 0.6; }
      let end = Math.max(len, home ? t + 5 : 0); for (; t < end; t += 0.3) if (this.solidAt(x + dx / len * t, z + dz / len * t, y + dy / len * t, 0.9)) { end = Math.max(0.05, t - 0.35); break; } pull = end / len;
    } else if (!off) { const o = this.solidAt(p.x, p.z, p.y - 1.5, 3); if (o) lift = Math.max(0, o.y + roofOf(o) + 2 - p.y); }
    g.pull = pull < g.pull ? pull : g.pull + (pull - g.pull) * (1 - Math.exp(-dt * 4)); g.lift += (lift - g.lift) * (1 - Math.exp(-dt * (lift > g.lift ? 12 : 3)));
    p.set(x + dx * g.pull, y + dy * g.pull + g.lift, z + dz * g.pull); p.y = Math.max(p.y, this.land.height(p.x, p.z) + 1.7);
    if (!off) { const o = this.solidAt(p.x, p.z, p.y, 0.6); if (o) { const up = o.y + roofOf(o) + 0.8; if (this.view.dist >= 30 || dy >= 11) { g.lift += up - p.y; p.y = up; } } }
  }
  frame(dt, day, speed, pace = 1) {
    const s = this.sim, v = this.view, w = this.want, k = 1 - Math.exp(-dt * 9); U.uTime.value += dt; this.workRate = this.paused ? 0 : Math.max(1, Math.min(6, speed)); this.workT = (this.workT || 0) + dt * this.workRate;      // (work is done at the pace the clock runs)
    for (const q of ["x", "z", "yaw", "dist", "pitch"]) v[q] += (w[q] - v[q]) * k;
    const y = Math.max(0, this.land.height(v.x, v.z)), cp = Math.cos(v.pitch), c = this.cam; c.position.set(v.x + Math.sin(v.yaw) * cp * v.dist, y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * cp * v.dist); c.position.y = Math.max(c.position.y, this.land.height(c.position.x, c.position.z) + 3); { const dx = c.position.x - v.x, dy = c.position.y - y - 2, dz = c.position.z - v.z; this.outdoors(dt, c.position, v.x, y + 2, v.z); const b = Math.min(0, this.rig.pull - 1); c.lookAt(v.x + dx * b, y + 2 + dy * b, v.z + dz * b); }      // (brought up short by a wall, it goes on looking the way it was)
    if (Math.abs(this.drop) > 0.002) c.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * this.drop, innerWidth, innerHeight); else if (c.view?.enabled) c.clearViewOffset(); c.aspect = innerWidth / innerHeight; c.near = Math.max(0.5, v.dist * 0.04); c.updateProjectionMatrix(); this.dome.position.copy(c.position);
    // the year's look, easing from one turn to the next
    this.treeLod();
    const S = s.season, e = this.fresh ? 1 : 1 - Math.exp(-dt * (speed > 2 ? 0.5 : 0.35)); this.fresh = false; const to = (u, x) => { u.value += (x - u.value) * e; };
    const f = S + day; to(U.uSnow, S === WINTER ? 1 : 0); if (this.bayM) this.bayM.material.color.set(0x8c7b62).lerp(this.tint.set(0xd9dfe8), Math.min(1, U.uSnow.value) * 0.93); to(U.uAutumn, S === HARVEST ? day * 0.6 : S === 5 ? 1 : 0); to(U.uBare, S === WINTER ? 1 : S === 0 ? 0.85 - day * 0.6 : S === 5 ? 0.25 + day * 0.6 : 0); to(U.uSpring, S === 0 ? 1 : S === 1 ? 1 - day * 0.6 : 0); to(U.uSetts, s.works?.paving ? 1 : 0); to(U.uCrop, S === 0 ? 0 : S === 1 ? 0.6 * day + 0.2 : S === 2 ? 1 : S === 3 ? 1 + day * 0.9 : S === HARVEST ? (day < 0.4 ? 2 : 2.3) : 3);
    if (S === 0 && U.uCrop.value > 2.5) U.uCrop.value = 0; this.smokeU.uDom.value = S >= 5 || S === 0 ? 1 : 0.4; this.smokeU.uH.value = innerHeight * this.r.getPixelRatio() / (2 * Math.tan(c.fov * Math.PI / 360)) * 0.8;
    // the day's weather: some days it rains for a while, winters it snows, autumns shed their leaves
    { const key = s.year * 7 + S, h = hash(key, 77, s.land.seed), from = hash(key, 78, s.land.seed) * 0.5, len = 0.25 + hash(key, 79, s.land.seed) * 0.5, on = day > from && day < from + len; let wet = S !== WINTER && s.year > 1683 && h < [0.3, 0.32, 0.2, 0.16, 0.24, 0.36][S] && on ? 0.35 + hash(key, 80, s.land.seed) * 0.65 : 0; if (this.forceSky) { this.sky = this.forceSky; this.wet = this.sky.rain || 0; this.grey = Math.max(this.wet, (this.sky.snow || 0) * 0.7); } else { this.sky = { rain: wet, snow: S === WINTER && h < 0.6 && on ? 0.4 + h : 0, leaves: S === HARVEST ? day * 0.7 : S === 5 ? 1 - day * 0.6 : 0 }; this.wet = (this.wet || 0) + (wet - (this.wet || 0)) * Math.min(1, dt * 0.3); this.grey = (this.grey || 0) + (Math.max(wet, this.sky.snow * 0.7) - (this.grey || 0)) * Math.min(1, dt * 0.3); } }
    // mist on some autumn and early spring mornings; the sun burns it off by the middle of the morning
    { const key = s.year * 7 + S, on = (S === 4 || S === 5 || S === 0) && s.year > 1683 && hash(key, 81, s.land.seed) < 0.45 && !(this.wet > 0.2), want = this.forceMist ?? (on ? 1 - smooth(0.05, 0.17, day) : 0); this.mistNow = (this.mistNow || 0) + (want - (this.mistNow || 0)) * Math.min(1, dt * 0.5); }
    this.damp = Math.max(this.wet || 0, (this.damp || 0) - dt * 0.012); U.uWet.value = Math.min(1, this.damp * 1.4);
    this.noon = Math.max(0, Math.min(1, (this.noon || 0) + (this.daylit ? dt : -dt) * 1.6)); this.light(day + (0.3 - day) * smooth(0, 1, this.noon), S, s.age); (this.weather ||= new Weather(this.scene)).tick(this.paused ? 0 : dt, c.position, this.sky, lerp(1, 0.25, U.uNight.value));
    const R = Math.min(330, Math.pow(1.3, Math.ceil(Math.log(v.dist * 1.15 + 25) / Math.log(1.3)))), sh = this.sun.shadow.camera; sh.left = sh.bottom = -R; sh.right = sh.top = R; sh.near = 1; sh.far = 900; sh.updateProjectionMatrix(); const px = 2 * R / this.sun.shadow.mapSize.x, X = Math.round(v.x / px / 4) * px * 4, Z = Math.round(v.z / px / 4) * px * 4; this.sun.target.position.set(X, 0, Z); this.sun.position.copy(this.dir).multiplyScalar(420).add(this.sun.target.position);
    if (this.mills?.length) {     // the mills' sails turn, faster in a wind
      if (!this.sailM) { this.sailM = new THREE.InstancedMesh(G.sails, this.mat, 48); this.sailM.castShadow = true; this.sailM.frustumCulled = false; this.scene.add(this.sailM); }
      const M = this.sailM, m = new THREE.Matrix4(), r = new THREE.Matrix4(), t0 = new THREE.Matrix4().makeTranslation(-HUB[0], -HUB[1], -HUB[2]), t1 = new THREE.Matrix4().makeTranslation(...HUB); this.sailA = (this.sailA || 0) + (this.paused ? 0 : dt) * (0.55 + (this.wet || 0) * 0.5 + (S >= 5 ? 0.25 : 0)); let n = 0;
      for (const [x, y, z, a, id] of this.mills) { if (n >= 48) break; if (this.grow.has(id)) continue; m.makeTranslation(x, y, z).multiply(r.makeRotationY(a)).multiply(t1).multiply(r.makeRotationZ(-this.sailA - n * 0.7)).multiply(t0); M.setMatrixAt(n++, m); } M.count = n; M.visible = true; M.instanceMatrix.needsUpdate = true;
    } else if (this.sailM) this.sailM.visible = false;
    if (this.bunt) this.bunt.visible = (S === 4 || s.expo?.t >= 7) && s.pop > 40; if (this.bolt > 0) this.bolt = Math.max(0, this.bolt - dt * 2.4); if (!this.paused && (this.wet || 0) > 0.75 && S >= 1 && S <= 4 && (this.thun = (this.thun ?? 7) - dt) < 0) { this.thun = 16 + Math.random() * 34; const close = Math.random() < 0.3; this.bolt = close ? 1 : 0.6; this.onThunder?.(close); } this.burning(this.paused ? 0 : dt); this.signs(this.paused ? 0 : dt); (this.under ||= new Undertakings(this.scene, U)).sync(s, this.land); this.growing(dt * 1.6); this.crops.tick(S, day); { const g = [0.12, 0.35, 0.65, 1, 0.8, 0.2, 0.02][S], n = [0.35, 0.65, 1, 0.8, 0.2, 0.02, 0.12][S]; to(U.uVeg, lerp(g, n, day)); to(U.uBloom, S >= 1 && S <= 4 ? 1 : S === 0 ? day * 0.9 : 0.02); } try { this.people(this.paused ? 0 : dt * 1.4, this.folkDay ?? day, pace); } catch (e) { reportError(e); } this.trains(this.paused ? 0 : dt); (this.wild ||= new Wild(this.scene, U)).tick(this.paused ? 0 : dt, this.sim, this.land, U.uNight.value, S, U.uTime.value); this.boats.tick(this.paused ? 0 : dt, this.folkDay ?? day, S, pace, U.uTime.value); this.liftSpans(this.paused ? 0 : dt, pace);
    const F = this.pf; for (let i = 0; i < F.n; i++) { const p = F.v[i]; p.t += dt; const t = p.t / p.life; if (t < 1) { if (p.drag) { const f = Math.exp(-p.drag * dt); p.x *= f; p.z *= f; p.y = p.up + (p.y - p.up) * f; } F.p[i * 3] += p.x * dt; F.p[i * 3 + 1] += p.y * dt; F.p[i * 3 + 2] += p.z * dt; } F.a[i * 2] = p.s * (1 + t * 2); F.a[i * 2 + 1] = t < 1 ? p.a * (1 - t) + (p.dark ? 2 : 0) : 0; } this.puffM.geometry.attributes.position.needsUpdate = this.puffM.geometry.attributes.aS.needsUpdate = true;
    { const sm = this.r.shadowMap; sm.autoUpdate = false; this.shN = (this.shN || 0) + 1; if (this.shN % 3 === 0 || this.shN < 4) sm.needsUpdate = true; }
    this.post.render(this.scene, c, U.uNight.value, U.uTime.value, this.dir, up01(this.sun.intensity));
  }
  // a still of the town from somewhere else than where the player is looking, for the paper: drawn once in daylight and handed back as a small canvas
  shoot(pose, day = 0.36, W = 420, H = 280) {
    const v = this.view, w = this.want, kv = { ...v }, kw = { ...w }, drop = this.drop, paused = this.paused, noon = this.noon; let out = null; Object.assign(v, pose); Object.assign(w, pose); this.drop = 0; this.paused = true; this.noon = 0;
    const hid = []; this.scene.traverse(o => { if (o.visible && (o.isPoints || o.isSprite || o.isLine) && o.material && o.material.depthTest === false) { o.visible = false; hid.push(o); } });      // (no pins, markers or strings in a picture)
    try { this.frame(0, day, 1); const c = this.r.domElement, k = document.createElement("canvas"); k.width = W; k.height = H; const s = Math.min(c.width / W, c.height / H), sw = W * s, sh = H * s; k.getContext("2d").drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2 + sh * 0.04, sw, sh * 0.96, 0, 0, W, H); out = k; } catch {}
    Object.assign(v, kv); Object.assign(w, kw); for (const o of hid) o.visible = true; this.drop = drop; this.paused = paused; this.noon = noon; return out;
  }
  trains(dt) {
    if (!this.rail) return; const T = this.train, st = this.sim.b.find(b => b.kind === "station"); if (this.sim.show?.kind === "train" && this.sim.show.id !== this.trainFor) { this.trainFor = this.sim.show.id; if (st && (!T.visible || T.position.x < st.cx - 260 || T.position.x > st.cx + 330)) { T.position.x = st.cx - 260; T.userData.stood = false; this.trainT = 0; } }        // (the first train on a new line does not keep the crowd waiting)
    { const G2 = this.signal; G2.visible = !!st; if (st) { const x = st.cx - 34; G2.position.set(x, this.land.height(x, RAIL_Z + 4), RAIL_Z + 4); const d = x - T.position.x, clear = T.visible && d > 0 && d < 420, A = this.signalArm; A.rotation.x += ((clear ? 0.85 : 0) - A.rotation.x) * Math.min(1, dt * 5); } }
    this.trainT -= dt; if (this.trainT > 0) return; T.visible = true;
    const stop = st ? st.cx + 16 : 1e9, d = stop - T.position.x; let v = 24; if (d > -0.5 && d < 160) v = Math.max(0.6, Math.min(24, d * 0.28)); if (st && !T.userData.stood && Math.abs(d) < 0.6) { T.userData.stood = true; this.trainT = 9; return; } if (T.userData.stood) v = Math.min(24, 1.5 + Math.abs(d) * 0.22);
    T.position.x += v * dt; this.chuff = (this.chuff || 0) - dt * (0.4 + v * 0.25); if (this.chuff < 0) { this.chuff = 0.5; this.puff(T.position.x + 2.8, T.position.y + 4.7, RAIL_Z, { vx: v * 0.15, vy: 3.4, vz: 0.5, s: 3, life: 3.4, a: 0.6 }); }
    if (T.position.x > 800) { T.position.x = -800; T.userData.stood = false; this.trainT = (35 + Math.random() * 25) / (1 + 0.55 * linesOpen(this.sim)); T.visible = false; }
  }
}
