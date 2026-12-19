// What things are made of. Every material in the town is worked up once, when the game opens, into a sheet that
// repeats without a seam: its colour, how high each point stands, which way it faces the light, how rough it is and
// where the joints and hollows are. The sheets are kept at every size down to a single dot, so a wall holds its
// brickwork from the doorstep to the far end of the valley without shimmering. Buildings and ground both read them.
import * as THREE from "../lib/three.module.min.js";

export const SIZE = 512;
// one row per sheet: name, how hard the relief is cut, roughness in the hollows and on the tops, and the heights between which a hollow becomes a face
export const SHEETS = [
  ["brick", 2.6, 0.98, 0.8, 0.3, 0.5], ["rooftile", 3.2, 0.9, 0.62, 0.12, 0.4], ["boards", 2.2, 0.9, 0.7, 0.1, 0.4], ["plaster", 1.5, 0.95, 0.86, 0.2, 0.42],
  ["masonry", 3.0, 0.98, 0.78, 0.22, 0.46], ["thatch", 3.0, 1, 0.92, 0.1, 0.55], ["lawn", 2.4, 1, 0.9, 0.05, 0.6], ["gravel", 3.0, 0.98, 0.8, 0.1, 0.5],
  ["flags", 2.6, 0.98, 0.7, 0.22, 0.42], ["soil", 2.8, 1, 0.94, 0.1, 0.6], ["cobbles", 4.2, 0.98, 0.58, 0.12, 0.5], ["cloth", 1.6, 0.98, 0.9, 0.1, 0.5],
  ["plain", 0.9, 0.9, 0.82, 0, 0.3], ["leaf", 3.0, 1, 0.8, 0.1, 0.6], ["weather", 0, 1, 1, 0, 1], ["sheet", 2.4, 0.7, 0.42, 0.1, 0.4],
];
export const SHEET = Object.fromEntries(SHEETS.map((s, i) => [s[0], i]));

const VERT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
// every pattern below is counted in whole repeats across the sheet, which is what lets it wrap
const DRAW = `
precision highp float; varying vec2 vUv; uniform int uL;
float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float pn(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  float a=hh(mod(i,per)+.37),b=hh(mod(i+vec2(1.,0.),per)+.37),c=hh(mod(i+vec2(0.,1.),per)+.37),d=hh(mod(i+vec2(1.,1.),per)+.37); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float pf(vec2 uv,vec2 per){ float s=0.,a=.5; for(int k=0;k<5;k++){ s+=a*pn(uv*per+float(k)*.0,per); per*=2.; a*=.5; } return s/.96875; }
vec3 wor(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)), c=mod(i+o,per); vec2 r=o+vec2(hh(c+.11),hh(c+7.7))*.8+.1-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=hh(c+3.3); } else if(d<d2) d2=d; }
  return vec3(sqrt(d1),sqrt(d2),id); }
void main(){ vec2 uv=vUv; vec3 c=vec3(1.); float h=.5;
  float fine=pf(uv,vec2(48.)), mid=pf(uv,vec2(8.)), big=pf(uv+.31,vec2(3.));
  if(uL==0){                                                        // brick, nine to the sheet and twenty-four courses, a course of headers every fourth
    vec2 n=vec2(9.,24.); float row=floor(uv.y*n.y); bool head=mod(row,4.)>2.5; if(head) n.x=18.; vec2 b=uv*n; b.x+=.5*mod(row,2.)+(head?.25:0.); vec2 id=mod(floor(b),n), f=fract(b);
    float e=min(min(f.x,1.-f.x)*(2.5/n.x),min(f.y,1.-f.y)*.1)+(pn(uv*vec2(96.),vec2(96.))-.5)*.006; float face=smoothstep(.005,.013,e);
    float t=hh(id+1.7), t2=hh(id+17.3), pit=smoothstep(.62,.8,pn(uv*vec2(160.),vec2(160.)))*.5+fine*.5; float chip=smoothstep(.78,.9,pn(uv*vec2(40.,60.),vec2(40.,60.)))*(1.-smoothstep(.01,.03,e));
    c=vec3(.8+.42*t)*mix(vec3(1.),vec3(.56,.5,.56),step(.9,t2)*.9)*mix(vec3(1.),vec3(1.16,1.04,.84),step(t2,.12)*.8)*(.9+.2*fine)*(.94+.1*pn(vec2(b.x*3.,b.y*14.),n*vec2(3.,14.)));
    h=face*(.66+.2*t+.1*pit-.3*chip)+(1.-face)*(.14+.12*fine); }
  else if(uL==1){                                                   // roof tiles or slates, eight across and ten courses, each lapped over the one below
    vec2 n=vec2(8.,10.); float row=floor(uv.y*n.y); vec2 b=uv*n; b.x+=.5*mod(row,2.); vec2 id=mod(floor(b),n), f=fract(b); float t=hh(id+2.1), t2=hh(id+9.4);
    float side=smoothstep(.0,.05,min(f.x,1.-f.x)); float camber=sqrt(max(0.,1.-3.4*(f.x-.5)*(f.x-.5)));
    h=(.18+.6*(1.-f.y)+.1*camber+.08*(t-.5))*mix(.45,1.,side)+.06*fine; float lap=smoothstep(1.,.72,f.y);                 // (the butt end of the course above throws a shadow)
    c=vec3(.74+.4*t)*mix(.62,1.,lap)*mix(.7,1.,side)*(.9+.2*fine)*mix(vec3(1.),vec3(.8,.84,.9),step(.86,t2)*.6)*mix(vec3(1.),vec3(1.12,1.03,.9),step(t2,.14)*.6); }
  else if(uL==2){                                                   // sawn boards, eight to the sheet, with their grain, their knots and their nails
    float row=floor(uv.y*8.), fy=fract(uv.y*8.), t=hh(vec2(row,3.)); float x=uv.x+t; float g=pn(vec2(x*5.,uv.y*112.),vec2(5.,112.))*.6+pn(vec2(x*14.,uv.y*400.),vec2(14.,400.))*.4;
    vec3 k=wor(vec2(x*3.,uv.y*8.+.5),vec2(3.,8.)); float knot=smoothstep(.13,.05,k.x)*step(.72,k.z); float ring=.5+.5*sin(k.x*90.); g=mix(g,ring,smoothstep(.3,.1,k.x)*step(.72,k.z)*.7);
    float gap=smoothstep(.0,.07,min(fy,1.-fy)); float butt=smoothstep(.0,.004,abs(fract(x*1.+.5)-.5)); float nail=smoothstep(.012,.006,length(vec2((fract(x)-.03)*2.,(fy-.5)*.25)));
    c=vec3(.72+.4*g)*(.86+.26*t)*(1.-.5*knot)*(1.-.6*nail)*mix(.55,1.,gap)*mix(.7,1.,butt); h=gap*butt*(.5+.3*g-.2*knot)+.05*fine; }
  else if(uL==3){                                                   // lime plaster: the sweep of the float, a grain of sand, old patches, hair cracks
    float sweep=pn(uv*vec2(5.,14.),vec2(5.,14.))*.6+pn(uv*vec2(14.,5.)+3.,vec2(14.,5.))*.4; vec3 w=wor(uv*5.+(mid-.5)*.5,vec2(5.)); float crack=smoothstep(.014,.0,w.y-w.x)*smoothstep(.56,.7,big);
    float mend=smoothstep(.6,.64,pf(uv+.7,vec2(2.))); float sand=pn(uv*vec2(200.),vec2(200.));
    float lime=pf(uv+.45,vec2(5.)); c=vec3(.82+.26*sweep+.08*fine)*mix(vec3(1.),vec3(.9,.86,.78),mend*.8)*mix(vec3(1.),vec3(1.06,1.04,.98),smoothstep(.5,.7,lime))*(.9+.2*mid)*(1.-.3*crack)*(.96+.07*sand); h=.5+.34*(sweep-.5)+.12*(fine-.5)+.08*(sand-.5)-.25*crack+.05*mend; }
  else if(uL==4){                                                   // squared stone laid in six courses, the blocks of uneven length, their faces dressed with the chisel
    float row=floor(uv.y*6.), n=3.+floor(hh(vec2(row,5.))*3.); float x=uv.x*n+hh(vec2(row,8.)); vec2 id=vec2(mod(floor(x),n),row), f=vec2(fract(x),fract(uv.y*6.));
    float e=min(min(f.x,1.-f.x)*(3./n),min(f.y,1.-f.y)*.5)+(mid-.5)*.03+(fine-.5)*.012; float face=smoothstep(.012,.04,e); float t=hh(id+4.4), t2=hh(id+11.);
    float tool=.5+.5*sin((uv.x*(t2>.5?1.:-1.)+uv.y)*6.2832*70.+t*20.); float pit=smoothstep(.68,.85,pn(uv*vec2(70.),vec2(70.)));
    c=vec3(.8+.3*t)*mix(vec3(1.06,1.,.9),vec3(.94,.98,1.05),t2)*(.9+.2*fine)*(1.-.12*pit); h=face*(.58+.22*t+.1*fine+.04*tool-.12*pit)+(1.-face)*(.12+.1*fine); }
  else if(uL==5){                                                   // thatch: reed laid in four courses, every stalk running down the roof
    float s=pn(vec2(uv.x*110.,uv.y*6.),vec2(110.,6.))*.55+pn(vec2(uv.x*300.,uv.y*14.),vec2(300.,14.))*.45; float cs=fract(uv.y*4.+(pn(vec2(uv.x*10.,0.),vec2(10.,1.))-.5)*.22);
    h=.2+.34*s+.4*smoothstep(0.,.14,cs)*(1.-cs); c=vec3(.6+.56*s)*(.74+.32*smoothstep(0.,.5,cs))*mix(vec3(1.),vec3(.9,.94,.8),smoothstep(.55,.7,big)*.5); }
  else if(uL==6){                                                   // mown grass: blades, tussocks, a little clover
    float bl=pn(vec2(uv.x*220.,uv.y*70.),vec2(220.,70.))*.5+pn(vec2(uv.x*90.+uv.y*40.,uv.y*200.),vec2(90.,200.))*.5; vec3 w=wor(uv*7.,vec2(7.)); float tus=1.-smoothstep(.1,.6,w.x);
    vec3 cl=wor(uv*30.,vec2(30.)); float clover=smoothstep(.3,.18,cl.x)*step(.86,cl.z);
    c=vec3(.66+.5*bl)*(.84+.3*tus)*mix(vec3(.9,1.05,.78),vec3(1.14,1.02,.8),big)*mix(vec3(1.),vec3(.8,1.1,.86),clover*.6); h=.2+.5*bl+.25*tus; }
  else if(uL==7){                                                   // gravel
    vec3 a=wor(uv*26.,vec2(26.)), b=wor(uv*60.+.4,vec2(60.)); float st=smoothstep(.0,.3,a.y-a.x); h=st*(.9-.9*a.x*a.x)*.75+.25*smoothstep(.0,.3,b.y-b.x)*(1.-b.x);
    c=vec3(.62+.6*a.z)*mix(vec3(1.08,1.,.86),vec3(.9,.96,1.06),hh(vec2(a.z*91.,3.)))*(.75+.3*st)*(.9+.2*fine); }
  else if(uL==8){                                                   // paving flags, four by four, broken bond
    vec2 n=vec2(4.,4.); float row=floor(uv.y*4.); vec2 b=uv*n; b.x+=.5*mod(row,2.); vec2 id=mod(floor(b),n), f=fract(b); float e=min(min(f.x,1.-f.x)*.78,min(f.y,1.-f.y)*.52)+(mid-.5)*.02; float face=smoothstep(.008,.03,e);
    float t=hh(id+6.6); vec2 tilt=vec2(hh(id+1.)-.5,hh(id+2.)-.5); float wear=pf(uv+.2,vec2(6.)); float pit=smoothstep(.7,.85,pn(uv*vec2(90.),vec2(90.)));
    c=vec3(.8+.3*t)*mix(vec3(1.05,1.,.92),vec3(.95,.98,1.04),hh(id+13.))*(.88+.2*wear)*(1.-.15*pit); h=face*(.6+.16*t+dot(f-.5,tilt)*.16+.1*(wear-.5)-.1*pit)+(1.-face)*(.14+.1*fine); }
  else if(uL==9){                                                   // dug earth
    vec3 a=wor(uv*18.,vec2(18.)); float clod=1.-a.x; h=.3*clod+.5*pf(uv,vec2(10.))+.2*fine; c=vec3(.6+.5*h)*(.9+.2*a.z)*mix(vec3(1.05,1.,.9),vec3(.95,.97,1.),big); }
  else if(uL==10){                                                  // cobbles: river stones set on end, fourteen to the sheet
    vec2 p=uv*vec2(14.,16.); vec3 a=wor(p,vec2(14.,16.)); float st=smoothstep(.02,.26,a.y-a.x); float dome=st*(1.-.75*a.x*a.x); float sand=pn(uv*vec2(180.),vec2(180.));
    h=dome*.82+(1.-st)*(.08+.1*sand)+.05*fine*st; c=mix(vec3(.5,.47,.42)*(.8+.3*sand),vec3(.7+.5*a.z)*mix(vec3(1.08,1.,.88),vec3(.9,.96,1.06),hh(vec2(a.z*57.,9.)))*(.86+.2*fine),st); }
  else if(uL==11){                                                  // cloth: warp over weft
    vec2 p=uv*48.; float wx=sin(p.x*6.2832)*.5+.5, wy=sin(p.y*6.2832)*.5+.5; float over=step(.5,fract((floor(p.x)+floor(p.y))*.5)); h=mix(wx,wy,over)*.7+.15*fine; c=vec3(.84+.22*h)*(.94+.12*mid); }
  else if(uL==12){ h=.5+.3*(fine-.5)+.2*(mid-.5); c=vec3(.93+.12*fine)*(.96+.08*mid); }                                // anything plain: paint, iron, turned wood
  else if(uL==13){ vec3 a=wor(uv*9.,vec2(9.)), b=wor(uv*24.+.3,vec2(24.)); h=(1.-a.x)*.6+(1.-b.x)*.4; c=vec3(.5+.9*h*h)*mix(vec3(.92,1.05,.8),vec3(1.1,1.,.84),a.z); }   // clipped leaves
  else if(uL==14){                                                  // weather: runs of wet down a wall, great blotches, spots of lichen, and soot
    float run=pn(vec2(uv.x*40.,uv.y*2.),vec2(40.,2.))*.6+pn(vec2(uv.x*110.,uv.y*5.),vec2(110.,5.))*.4; vec3 a=wor(uv*44.,vec2(44.)); float lichen=smoothstep(.42,.1,a.x+(fine-.5)*.7+(mid-.5)*.5)*step(.8,a.z)*smoothstep(.45,.6,big);
    gl_FragColor=vec4(run,pf(uv+.13,vec2(4.)),lichen,pf(uv+.57,vec2(6.))); return; }
  else if(uL==15){ float rib=.5+.5*sin(uv.x*6.2832*14.); vec3 a=wor(uv*6.,vec2(6.)); float rust=smoothstep(.55,.75,pf(uv+.4,vec2(5.))+.2*(1.-rib));        // iron sheet, ribbed, rusting from the laps
    float lapj=smoothstep(.0,.012,abs(fract(uv.y*2.)-.5)); h=rib*.7*lapj+.1*fine; c=mix(vec3(.9+.14*fine),vec3(1.05,.62,.4)*(.6+.5*fine),rust*.8)*mix(.6,1.,lapj); }
  gl_FragColor=vec4(clamp(c*.5,0.,1.),clamp(h,0.,1.)); }`;
// the second pass reads the heights and works out the lie of the surface, its roughness and its hollows
const LIE = `
precision highp float; varying vec2 vUv; uniform sampler2D tH; uniform float uK,uR0,uR1,uC0,uC1,uPx;
float H(vec2 o){ return texture2D(tH,vUv+o*uPx).a; }
void main(){ float l=H(vec2(-1.,0.)),r=H(vec2(1.,0.)),d=H(vec2(0.,-1.)),u=H(vec2(0.,1.)),c=H(vec2(0.));
  float l2=H(vec2(-3.,0.)),r2=H(vec2(3.,0.)),d2=H(vec2(0.,-3.)),u2=H(vec2(0.,3.));
  vec3 n=normalize(vec3(-((r-l)+.35*(r2-l2))*uK,-((u-d)+.35*(u2-d2))*uK,1.));
  float around=(l2+r2+d2+u2)*.25; float cav=smoothstep(uC0,uC1,c)*clamp(1.-(around-c)*2.2,0.,1.);
  gl_FragColor=vec4(n.xy*.5+.5,mix(uR0,uR1,smoothstep(.15,.8,c)),cav); }`;

// make the two stacks of sheets: [colour ×½ and height], [lie of the surface, roughness, hollows]
export function bakeMatter(r) {
  const n = SHEETS.length, px = SIZE * SIZE * 4, col = new Uint8Array(px * n), lie = new Uint8Array(px * n);
  const opt = { type: THREE.UnsignedByteType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };
  const a = new THREE.WebGLRenderTarget(SIZE, SIZE, opt), b = new THREE.WebGLRenderTarget(SIZE, SIZE, opt);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad); quad.frustumCulled = false;
  const m1 = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DRAW, uniforms: { uL: { value: 0 } }, depthTest: false, depthWrite: false });
  const m2 = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: LIE, uniforms: { tH: { value: a.texture }, uK: { value: 1 }, uR0: { value: 1 }, uR1: { value: 1 }, uC0: { value: 0 }, uC1: { value: 1 }, uPx: { value: 1 / SIZE } }, depthTest: false, depthWrite: false });
  const keep = r.getRenderTarget(), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
  SHEETS.forEach(([, k, r0, r1, c0, c1], i) => {
    m1.uniforms.uL.value = i; quad.material = m1; r.setRenderTarget(a); r.render(sc, cam); r.readRenderTargetPixels(a, 0, 0, SIZE, SIZE, col.subarray(px * i, px * (i + 1)));
    Object.assign(m2.uniforms.uK, { value: k * 2.2 }); m2.uniforms.uR0.value = r0; m2.uniforms.uR1.value = r1; m2.uniforms.uC0.value = c0; m2.uniforms.uC1.value = c1;
    quad.material = m2; r.setRenderTarget(b); r.render(sc, cam); r.readRenderTargetPixels(b, 0, 0, SIZE, SIZE, lie.subarray(px * i, px * (i + 1)));
  });
  r.setRenderTarget(keep); r.toneMapping = tm; a.dispose(); b.dispose(); m1.dispose(); m2.dispose(); quad.geometry.dispose();
  const stack = d => { const t = new THREE.DataArrayTexture(d, SIZE, SIZE, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  return { col: stack(col), lie: stack(lie) };
}
