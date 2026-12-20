// What grows: corn in the farms' fields, up in spring, gold by high summer, cut row by row at harvest and stood in sheaves.
import * as THREE from "../lib/three.module.min.js";
import { TILE, HALF, hash } from "./land.js";
const V3 = THREE.Vector3;
// a clump of corn: blades, and ears that come with the summer
function clump() {
  const P = [], C = [], N = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, x = Math.cos(a) * 0.1 * (i % 3), z = (i - 4) * 0.075, lx = Math.cos(a) * 0.13, lz = Math.sin(a) * 0.13, h = 0.86 + (i * 37 % 10) / 36, w = 0.028; const dx = Math.sin(a) * w, dz = -Math.cos(a) * w, tri = (...v) => { for (const [p, t] of v) { P.push(...p); C.push(t); N.push(lx * 2, 0.9, lz * 2); } };
    tri([[x - dx, 0, z - dz], 0], [[x + dx, 0, z + dz], 0], [[x + lx * 0.6, h, z + lz * 0.6], 0.8]);
    const e = [x + lx * 0.6, h, z + lz * 0.6], t = [x + lx, h + 0.2, z + lz], k = 1.9; tri([[e[0] - dx * k, e[1], e[2] - dz * k], 1], [[e[0] + dx * k, e[1], e[2] + dz * k], 1], [t, 1]); }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [["position", P, 3], ["normal", N, 3], ["aTip", C, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g;
}
function stook() {                                          // six sheaves leant together
  const P = [], N = [], C = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, b = (i + 1) / 7 * 6.283, f = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r], q = (u, v, w, n, k) => { for (const p of [u, v, w]) { P.push(...p); N.push(Math.cos(n), 0.5, Math.sin(n)); C.push(k); } }, m = (a + b) / 2, r = i % 2 ? 0.62 : 0.5; q(f(a, r, 0), f(b, r, 0), f(m, 0.2, 0.95), m, 0.9); q(f(a, 0.2, 0.95), f(b, 0.2, 0.95), f(m, r, 0), m, 0.8); q(f(a, 0.2, 0.95), f(b, 0.2, 0.95), f(m, 0.42, 1.35), m, 1); }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [["position", P, 3], ["normal", N, 3], ["aTip", C, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g;
}
export class Crops {
  constructor(scene, U) {
    this.scene = scene; this.U = U; U.uReap = { value: 0 }; U.uStook = { value: 0 };
    const make = (stooks) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aTip,aRow; varying float vT,vG,vR,vC; uniform float uTime,uSnow,uCrop,uReap,uStook;").replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 ip=instanceMatrix[3].xyz; vT=aTip; vR=fract(sin(dot(ip.xz,vec2(12.98,78.23)))*43758.5); float far=1.-smoothstep(260.,420.,distance(ip,cameraPosition)); vC=0.;
        ${stooks ? "vG=2.; transformed*=far*step(aRow,uReap-.05)*uStook;" : `float own=clamp(uCrop+(vR-.5)*.12*step(uCrop,1.),0.,2.); vG=own; float h=smoothstep(.02,1.,own)*.72+clamp(own-1.,0.,1.)*.28; float cut=step(aRow,uReap); vC=cut; h=mix(h,.12,cut)*(1.-uSnow)*(1.-step(2.6,uCrop)); transformed.y*=h; transformed.xz*=mix(.5+.5*h,1.,cut);
        if(aTip>.9&&own<.9) transformed.y*=.92; float w=(sin(uTime*1.3+ip.x*.22+ip.z*.12)+.5*sin(uTime*2.3+ip.x*.5))*.11*position.y*h; transformed.x+=w; transformed.z+=w*.4; transformed*=far;`}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vT,vG,vR,vC;").replace("#include <color_fragment>", "vec3 gr=mix(vec3(.06,.12,.025),vec3(.2,.33,.07),vT), go=mix(vec3(.24,.17,.05),vec3(.74,.52,.17),vT); vec3 k=mix(gr,go,smoothstep(1.05,1.9,vG)); k=mix(k,vec3(.5,.4,.2),vC*.8); diffuseColor.rgb=k*(.82+.36*vR);").replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;"); }; m.customProgramCacheKey = () => "corn" + stooks; return m; };
    this.geo = [clump(), stook()]; this.mat = [make(false), make(true)]; this.im = [];
  }
  // a field to each farm: rows a pace and a quarter apart
  lay(farms, land) {
    for (const m of this.im) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); } this.im = []; if (!farms.length) return; const A = [[], []], R = [[], []], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
    for (const o of farms) for (const [fi, fj, fw, fd, sk] of [[o.i + 0.25, o.j + 1.25, 2.5, 1.55, o.skew || 0], ...(o.fields || []).map(([i, j]) => [i + 0.04, j + 0.04, 0.92, 0.92])]) { const x0 = fi * TILE - HALF, z0 = fj * TILE - HALF, X = fw * TILE, Z = fd * TILE; for (let r = 0, x = 0.4; x < X; x += 0.8, r++) for (let z = 0.3; z < Z; z += 0.62) { const h = hash(Math.round((x0 + x) * 10), Math.round((z0 + z) * 10), 5); if (h < 0.03) continue; let px = x0 + x + (h - 0.5) * 0.16, pz = z0 + z; if (sk) { const cx = (o.i + 1.5) * TILE - HALF, cz = (o.j + 1.5) * TILE - HALF, u = px - cx, v = pz - cz, c = Math.cos(sk), sn = Math.sin(sk); px = cx + u * c + v * sn; pz = cz - u * sn + v * c; } A[0].push(m.compose(new V3(px, land.height(px, pz), pz), q.setFromAxisAngle(up, (h - 0.5) * 0.9 + (r % 2 ? 3.14 : 0) + (sk || 0)), new V3(1.5, 1.05 + h * 0.25, 1.15)).clone()); R[0].push(0.02 + x / X * 0.96); if (r % 4 === 1 && Math.floor(z / 0.62) % 5 === 2) { A[1].push(m.compose(new V3(px, land.height(px, pz), pz), q.setFromAxisAngle(up, h * 6), new V3(1, 1, 1)).clone()); R[1].push(0.02 + x / X * 0.96); } } }
    A.forEach((list, k) => { const g = this.geo[k].clone(); g.setAttribute("aRow", new THREE.InstancedBufferAttribute(new Float32Array(R[k]), 1)); const im = new THREE.InstancedMesh(g, this.mat[k], list.length); list.forEach((a, i) => im.setMatrixAt(i, a)); im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); this.im.push(im); });
  }
  tick(season, day) { const U = this.U; U.uReap.value = season === 4 ? Math.max(0, Math.min(1.02, (day - 0.1) / 0.5)) : season === 5 ? 1.02 : 0; U.uStook.value = season === 4 ? 1 : season === 5 ? Math.max(0, 1 - day * 3) : 0; }
}
