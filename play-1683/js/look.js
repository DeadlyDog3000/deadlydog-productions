// The last pass over the picture: shade where things meet, a light grade, and edges that stay smooth.
import * as THREE from "../lib/three.module.min.js";

const VERT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const DEPTH = `uniform sampler2D tDepth; uniform float uNear,uFar; uniform vec2 uTan;
float zAt(vec2 u){ float d=texture2D(tDepth,u).r; return uNear*uFar/(uFar-d*(uFar-uNear)); }
vec3 at(vec2 u){ return vec3((u*2.-1.)*uTan,-1.)*zAt(u); }`;

export class Look {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.shade = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const u = this.u = { tDepth: { value: this.main.depthTexture }, tMain: { value: this.main.texture }, tShade: { value: this.shade.texture }, uNear: { value: 1 }, uFar: { value: 1 }, uTan: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uNight: { value: 0 }, tGlow: { value: null }, uInv: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uDay: { value: 1 }, uSun: { value: new THREE.Vector3() }, uStep: { value: new THREE.Vector2() }, tSrc: { value: null }, uCut: { value: 1 } };
    this.glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.blur = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uStep; uniform float uCut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); vec3 c=min(texture2D(tSrc,vUv+uStep*float(i)).rgb,vec3(12.)); if(uCut>.5) c*=smoothstep(1.,2.2,max(c.r,max(c.g,c.b))); s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }` });
    this.ao = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform vec2 uPx; ${DEPTH}
      void main(){
        vec3 p=at(vUv); float z=-p.z; if(z>uFar*.5){ gl_FragColor=vec4(1.); return; }
        vec3 r=at(vUv+vec2(uPx.x,0.))-p, l=p-at(vUv-vec2(uPx.x,0.)), t=at(vUv+vec2(0.,uPx.y))-p, b=p-at(vUv-vec2(0.,uPx.y));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
        float R=clamp(z*.022,1.3,7.), s=min(R/(z*uTan.y*2.),.09), o=0.; float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
        for(int i=0;i<11;i++){ float k=(float(i)+.5)/11.; a+=2.39996; vec2 d=vec2(cos(a)*uTan.y/uTan.x,sin(a))*s*sqrt(k); vec3 v=at(vUv+d)-p; float q=dot(v,v); o+=max(0.,dot(v,n)-.004*z)/(q+.02*R)*smoothstep(R*R*2.6,R*R*.5,q); }
        gl_FragColor=vec4(vec3(clamp(1.-o*R*.17,0.,1.)),1.);
      }` });
    this.out = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform vec2 uPx; uniform sampler2D tMain,tShade,tGlow; uniform float uNight,uTime,uDay; uniform mat4 uInv; uniform vec3 uSun; ${DEPTH}
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec3 c=texture2D(tMain,vUv).rgb; float z=zAt(vUv), o=0., w=0.;
        { vec2 e=uPx*.5; vec3 a=texture2D(tMain,vUv+vec2(e.x,0.)).rgb+texture2D(tMain,vUv-vec2(e.x,0.)).rgb+texture2D(tMain,vUv+vec2(0.,e.y)).rgb+texture2D(tMain,vUv-vec2(0.,e.y)).rgb; c=max(vec3(0.),c+clamp(c-a*.25,-.12,.12)*.55*smoothstep(700.,150.,z)); }
        for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec2 u=vUv+(vec2(float(i),float(j))-1.5)*uPx; float k=1./(1.+abs(zAt(u)-z)*(60./z)); o+=texture2D(tShade,u).r*k; w+=k; } o/=w;
        o=mix(o,1.,smoothstep(500.,1100.,z)); c*=mix(mix(vec3(.17,.20,.30),vec3(1.),o),vec3(1.),.12);
        vec3 vp=at(vUv), wp=(uInv*vec4(vp,1.)).xyz, vd=normalize(mat3(uInv)*vp);
        if(z<uFar*.4){ vec2 cp=(wp.xz-uSun.xz/max(uSun.y,.25)*wp.y)*.0052+vec2(uTime*.012,uTime*.005); float cl=vn(cp)*.6+vn(cp*2.3+4.)*.28+vn(cp*5.1)*.12; c*=1.-uDay*.36*smoothstep(.47,.66,cl); }
        float sc=pow(max(dot(vd,uSun),0.),6.); c=mix(c,vec3(1.,.82,.6)*.75,smoothstep(120.,900.,z)*sc*.35*uDay);      // the sun in the haze
        c+=texture2D(tGlow,vUv).rgb*.5;
        c*=1.+uNight*1.3;
        float l=dot(c,vec3(.25,.65,.1)); c=mix(vec3(l),c,1.16-uNight*.16); c=mix(c*vec3(.92,.99,1.12),c*vec3(1.05,1.,.93),smoothstep(.02,.6,l)); c=mix(c,c*c*(3.-2.*min(c,vec3(1.)))*1.02,.22*(1.-uNight)*step(l,1.));
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  }
  size(w, h) { const k = this.r.getPixelRatio(), W = Math.round(w * k), H = Math.round(h * k); this.main.setSize(W, H); this.shade.setSize(W >> 1, H >> 1); for (const g of this.glow) g.setSize(W >> 2, H >> 2); this.gw = [1.4 / (W >> 2), 1.4 / (H >> 2)]; this.u.uPx.value.set(2 / W, 2 / H); }
  render(scene, cam, night, time = 0, sun = null, day = 1) {
    const u = this.u, r = this.r, t = Math.tan(cam.fov * Math.PI / 360), pass = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.scene, this.cam); }; u.uNear.value = cam.near; u.uFar.value = cam.far; u.uTan.value.set(t * cam.aspect, t); u.uNight.value = night; u.uTime.value = time; u.uDay.value = day; if (sun) u.uSun.value.copy(sun); u.uInv.value.copy(cam.matrixWorld);
    r.setRenderTarget(this.main); r.render(scene, cam); if (this.plain) { u.tShade.value = this.white; u.tGlow.value = this.black; return pass(this.out, null); }
    u.tShade.value = this.shade.texture; u.tGlow.value = null; pass(this.ao, this.shade); u.tSrc.value = this.main.texture; u.uStep.value.set(this.gw[0], 0); u.uCut.value = 1; pass(this.blur, this.glow[0]); u.tSrc.value = this.glow[0].texture; u.uStep.value.set(0, this.gw[1]); u.uCut.value = 0; pass(this.blur, this.glow[1]); u.tSrc.value = null; u.tGlow.value = this.glow[1].texture; pass(this.out, null);
  }
}
