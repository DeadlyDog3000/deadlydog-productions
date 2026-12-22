// Walking figures: Reckoning's sculpted, rigged townsfolk and its horse, thinned to what a town seen from above
// needs, with every pose of the walk written into a small picture the graphics card reads back. Hundreds can walk at once.
import * as THREE from "../lib/three.module.min.js";
import { GLTFLoader } from "../lib/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/libs/meshopt_decoder.module.js";
import { Builder, S } from "./shape.js";

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const FRAMES = 10, AF = 8, V = THREE.Vector3;
// what a figure can be seen doing besides walking and standing: its step is then −(2 + which) − how far through
export const ACTS = ["Talk", "Chop", "Hammer", "Saw", "Dig", "Reap", "Sow", "Run", "Sit", "Gather", "Reach", "Eat", "Hold", "Point", "ArmsCrossed", "Guard", "Slash", "Overhead", "Hit", "HitChest", "HitHead", "March", "Aim", "Load", "Port", "Charge", "Thrust", "Brolly", "Shelter"], LEN = {}, HIT = {}, HAND = {}, GRIP = {};
export const act = (name, t) => { const k = ACTS.indexOf(name), l = LEN[name] || 1.5; return -(2 + k) - ((t / l) % 1 + 1) % 1 * 0.999; };                      // ten of the stride, and one standing still

// parts: 1 coat or bodice, 2 breeches or skirt, 3 hair; everything else keeps its own colour
// the musket drill: the stride, the stand or the run underneath, and both arms brought to where the hands belong on the piece (right, left; metres, the man facing +z with his right at -x)
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const DRILL = {
  March: { base: "Walk", len: 1, L: () => [0.2, 1.06, 0.1] },
  Aim: { base: "Idle", len: 4, at: 0.3, R: () => [-0.15, 1.41, 0.2], L: () => [0.0, 1.43, 0.47] },
  Load: { base: "Idle", len: 2.2, at: 0.3, R: f => [0.09, 1.22 + 0.16 * Math.sin(f * Math.PI * 4), 0.34], L: () => [0.13, 1.04, 0.3] },
  // under an umbrella: the stride or the stand, with the right hand up before the breast on the stick
  Brolly: { base: "Walk", len: 1, R: () => [-0.13, 1.2, 0.25] },
  Shelter: { base: "Idle", len: 4, R: () => [-0.13, 1.2, 0.25] },
  Port: { base: "Idle", len: 3, R: () => [-0.2, 1.0, 0.13], L: () => [0.13, 1.3, 0.24] },
  Charge: { base: "Run", len: 1, R: () => [-0.21, 1.03, 0.0], L: () => [0.02, 1.13, 0.4] },
  Thrust: { base: "Guard", len: 0.95, R: f => lerp3([-0.21, 1.06, 0.0], [-0.1, 1.27, 0.26], Math.sin(Math.min(1, f * 1.15) * Math.PI)), L: f => lerp3([0.04, 1.17, 0.36], [0.02, 1.3, 0.6], Math.sin(Math.min(1, f * 1.15) * Math.PI)) },
};
// where the hands are in an action at a moment: right palm, left palm, right elbow
export function grip(name, t) { const G = GRIP[name]; if (!G) return null; const l = LEN[name] || 1.5, g = ((t / l) % 1 + 1) % 1 * 0.999 * AF, a = Math.floor(g), b = (a + 1) % AF, k = g - a, o = []; for (let i = 0; i < 9; i++) o.push(G[a][i] + (G[b][i] - G[a][i]) * k); return o; }
const breath = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
const GLB = {}, POSED = {};           // (and one skinning of each pose of it: the same townsman is cut a dozen ways, and working out where every point of him is in 131 poses was most of the wait at the end of loading)           // one parse of each model, however many figures are cut from it
async function figure(url, { cell = 0.03, part = () => 0, skip = () => false, tint = (n, c) => c, hat = null, bare = false, walk = "Walk", rest = "Idle", height = 0, only = null, acts = [], tick = null } = {}) {
  const gltf = await (GLB[url] ||= loader.loadAsync(url)), mix = new THREE.AnimationMixer(gltf.scene), clip = n => gltf.animations.find(a => a.name === n), meshes = []; gltf.scene.traverse(o => { if (o.isMesh && !skip(o.material.name.toLowerCase(), o.name.toLowerCase())) meshes.push(o); });
  const cells = new Map(), tri = [], cols = [], parts = [], members = []; let hatSrc = [];
  const pose = (n, t) => { mix.stopAllAction(); const a = mix.clipAction(clip(n)); a.reset().play(); mix.setTime(t * clip(n).duration); gltf.scene.updateMatrixWorld(true); meshes.forEach(m => m.skeleton?.update()); };
  const bone = n => { let b = null; gltf.scene.traverse(o => { if (o.isBone && o.name.replace(/[._]/g, "").toLowerCase() === n) b = o; }); return b; }, wp = b => new V().setFromMatrixPosition(b.matrixWorld), wq = b => b.getWorldQuaternion(new THREE.Quaternion());
  const turn = (b, R) => { const pq = wq(b.parent).invert(); b.quaternion.copy(pq.multiply(R.clone().multiply(wq(b)))); b.updateMatrixWorld(true); };
  // one arm bent so that its palm comes to a point: the elbow's angle first, then the whole arm swung onto the line, then the elbow let hang down and out
  const reach = (side, T) => { const U = bone("upperarm" + side), Fo = bone("forearm" + side), H = bone("hand" + side); if (!U || !Fo || !H) return; const tg = new V(...T), q = new THREE.Quaternion();
    let S = wp(U), E = wp(Fo), W = wp(H); const l1 = S.distanceTo(E), l2 = E.distanceTo(W) + 0.07, d = Math.min(l1 + l2 - 0.004, Math.max(0.12, S.distanceTo(tg))), want = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)))), a = S.clone().sub(E).normalize(), b = W.clone().sub(E).normalize(), now = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
    let ax = a.clone().cross(b); if (ax.lengthSq() < 1e-6) ax.set(side === "l" ? -1 : 1, 0, 0); ax.normalize(); turn(Fo, q.setFromAxisAngle(ax, want - now));
    S = wp(U); W = wp(H); const hd = W.clone().sub(S).normalize(), td = tg.clone().sub(S).normalize(); turn(U, q.setFromUnitVectors(hd, td));
    S = wp(U); E = wp(Fo); const axis = tg.clone().sub(S).normalize(), pole = new V(side === "l" ? 0.5 : -0.5, -1, -0.15), pe = E.clone().sub(S), pj = v => v.clone().addScaledVector(axis, -v.dot(axis)), e1 = pj(pe), p1 = pj(pole); if (e1.lengthSq() > 1e-6 && p1.lengthSq() > 1e-6) { e1.normalize(); p1.normalize(); const ang = Math.atan2(e1.clone().cross(p1).dot(axis), e1.dot(p1)); turn(U, q.setFromAxisAngle(axis, ang)); }
    meshes.forEach(m => m.skeleton?.update()); };
  const drill = (n, f) => { const D = DRILL[n]; pose(D.base === "Walk" ? walk : D.base === "Idle" ? rest : D.base, D.at ?? f); if (D.R) reach("r", D.R(f)); if (D.L) reach("l", D.L(f)); gltf.scene.updateMatrixWorld(true); meshes.forEach(m => m.skeleton?.update()); };
  const doAct = (n, f) => DRILL[n] ? drill(n, f) : pose(n, f);
  const palms = () => { const o = []; for (const sd of ["r", "l"]) { const Fo = bone("forearm" + sd), H = bone("hand" + sd); if (!Fo || !H) { o.push(0, 1, 0); continue; } const e = wp(Fo), h = wp(H), d = h.clone().sub(e).normalize(); o.push(h.x + d.x * 0.07, h.y + d.y * 0.07, h.z + d.z * 0.07); } const E = bone("forearmr"); const e = E ? wp(E) : new V(0, 1.2, 0); o.push(e.x, e.y, e.z); return o; };
  pose(rest, 0);
  const at = (m, i, v) => { m.getVertexPosition(i, v); return v.applyMatrix4(m.matrixWorld); }, v = new V(), c = new THREE.Color();
  // every layer of clothing kept clear of the one beneath, or thinning lets the under one show through as holes
  const both = k => meshes.some(m => m.name.toLowerCase().endsWith("_" + k)) && meshes.some(m => /_body/.test(m.name.toLowerCase()) && m.material.name.toLowerCase().endsWith("_" + k));
  const OFF = meshes.map(m => { const n = m.material.name.toLowerCase(), body = /_body/.test(m.name.toLowerCase()); return /hat/.test(n) ? 0.016 : /apron/.test(n) ? 0.02 : /linen/.test(n) ? 0.013 : /hair/.test(n) ? -0.012 : body && /skirt/.test(n) && both("skirt") ? -0.035 : body && /coat/.test(n) && both("coat") ? -0.012 : !body && /coat/.test(n) ? 0.014 : /legs|vest/.test(n) && meshes.some(q => /coat/.test(q.material.name.toLowerCase())) ? -0.014 : /skin/.test(n) ? -0.004 : 0; });
  const PC = POSED[url] ||= new Map(), have = key => meshes.every(m => PC.has(key + m.uuid));
  const posed = (key, set) => { if (!have(key)) { set(); PC.set(key + "palms", palms()); } return meshes.map((m, mi) => { let e = PC.get(key + m.uuid); if (!e) { const c = m.geometry.attributes.position.count, a = new Float32Array(c * 3); for (let i = 0; i < c; i++) { at(m, i, v); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; } const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.BufferAttribute(a, 3)); t.setIndex(m.geometry.index); t.computeVertexNormals(); PC.set(key + m.uuid, e = [a, t.attributes.normal.array]); }
    const o = OFF[mi]; if (!o) return e; const a = new Float32Array(e[0]), b = e[1]; for (let i = 0; i < a.length; i++) a[i] += b[i] * o; return [a, b]; }); };
  const SN0 = posed(rest + "@0|", () => pose(rest, 0));
  meshes.forEach((m, mi) => {
    const g = m.geometry, n = m.material.name.toLowerCase(), q = part(n), C = g.attributes.color, uv = g.attributes[m.material.map?.channel ? "uv" + m.material.map.channel : "uv"], ids = []; let px = null, iw = 0, ih = 0;
    if (m.material.map) { const im = m.material.map.image, cv = document.createElement("canvas"); iw = cv.width = Math.min(512, im.width); ih = cv.height = Math.min(512, im.height); const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, iw, ih); px = x.getImageData(0, 0, iw, ih).data; }
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromArray(SN0[mi][0], i * 3); const sk = g.attributes.skinIndex, sw = g.attributes.skinWeight; let bn = 0; if (sk && sw) { let bw = -1; for (let q4 = 0; q4 < 4; q4++) { const wv = sw.getComponent(i, q4); if (wv > bw) { bw = wv; bn = sk.getComponent(i, q4); } } } const k = [n, OFF[mi], bn, Math.round(v.x / cell), Math.round(v.y / cell), Math.round(v.z / cell)].join(); let id = cells.get(k); if (id === undefined) { cells.set(k, id = members.length); members.push([]); cols.push([0, 0, 0]); parts.push(q); } members[id].push([mi, i]); ids.push(id); if (/hat/.test(n)) hatSrc.push([mi, i]);
      if (px) { const x = Math.floor(((uv.getX(i) % 1) + 1) % 1 * (iw - 1)), y = Math.floor(((uv.getY(i) % 1) + 1) % 1 * (ih - 1)), o = (y * iw + x) * 4; c.setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, THREE.SRGBColorSpace); } else { c.copy(q ? new THREE.Color(1, 1, 1) : m.material.color); if (C) c.multiply(new THREE.Color(C.getX(i), C.getY(i), C.getZ(i))); if (q) { const l = Math.min(1, 0.55 + (c.r + c.g + c.b) / 6); c.setRGB(l, l, l); } }
      tint(n, c); cols[id][0] += c.r; cols[id][1] += c.g; cols[id][2] += c.b;
    }
    const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = ids[I.getX(i)], b = ids[I.getX(i + 1)], d = ids[I.getX(i + 2)]; if (a !== b && b !== d && a !== d && !(bare && /hat/.test(n))) tri.push(a, b, d); }
  });
  const nv0 = members.length; let hatG = null, hat0 = null; if (hat) { hatG = hat(); if (hatG.index) hatG = hatG.toNonIndexed(); const n = hatG.attributes.position.count; for (let i = 0; i < n; i++) { members.push(null); const hc = hatG.attributes.color; cols.push([hc.getX(i), hc.getY(i), hc.getZ(i)]); parts.push(0); tri.push(nv0 + i); } }
  for (const a of acts) LEN[a] = DRILL[a] ? DRILL[a].len : clip(a).duration; const GR = {}; let lastB = performance.now();
  const nv = members.length, rows = FRAMES + 1 + acts.length * AF, P = new Float32Array(nv * rows * 4), Q = new Float32Array(nv * rows * 4), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idxA = new THREE.BufferAttribute(new Uint32Array(tri), 1); let lift = 0, tall = 0;
  for (let f = 0; f < rows; f++) {
    const setPose = () => f < FRAMES ? pose(walk, f / FRAMES) : f === FRAMES ? pose(rest, 0.3) : doAct(acts[Math.floor((f - FRAMES - 1) / AF)], ((f - FRAMES - 1) % AF) / AF), key = (f < FRAMES ? walk + "#" + f : f === FRAMES ? rest + "@.3" : acts[Math.floor((f - FRAMES - 1) / AF)] + "#" + ((f - FRAMES - 1) % AF)) + "|";
    if (performance.now() - lastB > 30) { await breath(); lastB = performance.now(); tick?.(f / rows); }
    const SN = posed(key, setPose), A = new Float32Array(nv * 3), hc = new V(); if (f > FRAMES) { const an = acts[Math.floor((f - FRAMES - 1) / AF)]; (GR[an] ||= []).push(PC.get(key + "palms")); } if (hat) { for (const [mi, i] of hatSrc) { const a = SN[mi][0]; hc.x += a[i * 3]; hc.y += a[i * 3 + 1]; hc.z += a[i * 3 + 2]; } hc.divideScalar(hatSrc.length || 1); }
    const TN = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { if (members[i]) { let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0, fx = 0, fy = 0, fz = 0; for (const [mi, k] of members[i]) { const [a, b] = SN[mi], o = k * 3; x += a[o]; y += a[o + 1]; z += a[o + 2]; if (!fx && !fy && !fz) { fx = b[o]; fy = b[o + 1]; fz = b[o + 2]; } const s = b[o] * fx + b[o + 1] * fy + b[o + 2] * fz < 0 ? -1 : 1; nx += b[o] * s; ny += b[o + 1] * s; nz += b[o + 2] * s; } const nl = Math.hypot(nx, ny, nz) || 1; TN[i * 3] = nx / nl; TN[i * 3 + 1] = ny / nl; TN[i * 3 + 2] = nz / nl; const n = members[i].length; A[i * 3] = x / n; A[i * 3 + 1] = y / n; A[i * 3 + 2] = z / n; } else { const h = hatG.attributes.position, k = i - nv0; A[i * 3] = h.getX(k) + hc.x; A[i * 3 + 1] = h.getY(k) + hc.y; A[i * 3 + 2] = h.getZ(k) + hc.z; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(A, 3)); g.setIndex(idxA); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < nv0; i++) for (let k = 0; k < 3; k++) N.array[i * 3 + k] = TN[i * 3 + k]; if (f === FRAMES) { g.computeBoundingBox(); tall = g.boundingBox.max.y; lift = g.boundingBox.min.y; }
    for (let i = 0; i < nv; i++) { const o = (f * nv + i) * 4; for (let k = 0; k < 3; k++) { P[o + k] = A[i * 3 + k]; Q[o + k] = N.array[i * 3 + k]; } } if (f === FRAMES) { pos.set(A); nor.set(N.array); }
  }
  if (acts.length && !GRIP[acts[0]]) for (const a in GR) GRIP[a] = GR[a];
  const k = height ? height / tall : 1; if (k !== 1) { for (let i = 0; i < P.length; i++) P[i] *= k; for (let i = 0; i < pos.length; i++) pos[i] *= k; }
  // the working hand in each action (the point that travels furthest up and down), and the moment in it that the blow lands
  for (let ai = 0; ai < acts.length; ai++) { const a = acts[ai]; if (HAND[a]) continue; const f0 = FRAMES + 1 + ai * AF; let best = 0, br = -1; for (let i = 0; i < nv0; i++) { let lo = 1e9, hi = -1e9; for (let f = 0; f < AF; f++) { const y = P[((f0 + f) * nv + i) * 4 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; } if (hi - lo > br) { br = hi - lo; best = i; } } const tr = []; let low = 0; for (let f = 0; f < AF; f++) { const o = ((f0 + f) * nv + best) * 4; tr.push([P[o], P[o + 1], P[o + 2]]); if (P[o + 1] < tr[low][1]) low = f; } HAND[a] = tr; HIT[a] = low / AF; }
  const col = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const n = members[i]?.length || 1; for (let j = 0; j < 3; j++) col[i * 3 + j] = cols[i][j] / n; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(parts), 1)); geo.setIndex(idxA); geo.computeBoundingSphere();
  const pic = a => { const t = new THREE.DataTexture(a, nv, rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; return { geo, pos: pic(P), nor: pic(Q), tris: tri.length / 3 };
}
const HOOK = `attribute float aPart,aStep; attribute vec3 aCoat,aSkirt; uniform sampler2D tPos,tNor; varying vec3 vOwn;
  vec4 pose(sampler2D t){ int i=gl_VertexID; if(aStep<-1.5){ float v=-aStep-2.; int k=int(v); float g=fract(v)*${AF}.; int a=int(g), b=${FRAMES + 1}+k*${AF}; return mix(texelFetch(t,ivec2(i,b+a),0),texelFetch(t,ivec2(i,b+(a+1)%${AF}),0),fract(g)); } if(aStep<0.) return texelFetch(t,ivec2(i,${FRAMES}),0); float f=fract(aStep)*${FRAMES}.; int a=int(f); return mix(texelFetch(t,ivec2(i,a),0),texelFetch(t,ivec2(i,(a+1)%${FRAMES}),0),fract(f)); }`;
function materials(f) {
  const u = { tPos: { value: f.pos }, tNor: { value: f.nor } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + HOOK).replace("#include <beginnormal_vertex>", "vec3 objectNormal=pose(tNor).xyz;").replace("#include <begin_vertex>", "vec3 transformed=pose(tPos).xyz; vOwn=aPart>1.5?aSkirt:aPart>.5?aCoat:vec3(1.);"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOwn;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=vOwn;").replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(dot(normal,normalize(vViewPosition))<0.) normal=-normal;"); }; m.customProgramCacheKey = () => "figure";
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + HOOK).replace("#include <begin_vertex>", "vec3 transformed=pose(tPos).xyz; vOwn=aCoat;"); }; d.customProgramCacheKey = () => "figured"; return [m, d];
}
// a crowd of one figure
export class Crowd {
  constructor(f, room) {
    const g = new THREE.BufferGeometry(); for (const k in f.geo.attributes) g.setAttribute(k, f.geo.attributes[k]); g.setIndex(f.geo.index); this.step = new THREE.InstancedBufferAttribute(new Float32Array(room), 1); this.coat = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3); this.skirt = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3); g.setAttribute("aStep", this.step); g.setAttribute("aCoat", this.coat); g.setAttribute("aSkirt", this.skirt);
    f.mats ||= materials(f); this.m = new THREE.InstancedMesh(g, f.mats[0], room); this.m.customDepthMaterial = f.mats[1]; this.m.castShadow = this.m.receiveShadow = true; this.tris = f.tris; this.m.frustumCulled = false; this.m.count = this.n = 0; this.room = room;
  }
  add(mat, step, coat, skirt) { if (this.n >= this.room) return; const i = this.n++; this.m.setMatrixAt(i, mat); this.step.setX(i, step); this.coat.setXYZ(i, coat.r, coat.g, coat.b); this.skirt.setXYZ(i, skirt.r, skirt.g, skirt.b); }
  done() { this.m.count = this.n; this.n = 0; for (const a of [this.m.instanceMatrix, this.step, this.coat, this.skirt]) a.needsUpdate = true; }
}
const flatCap = () => { const b = new Builder(), c = 0x3f3a32; b.ball(0.126, c, S.cloth, 0, 0.0, 0.012, 0.46); b.add(new THREE.CylinderGeometry(0.072, 0.072, 0.012, 12).scale(1, 1, 0.75), c, S.cloth, 0, -0.016, 0.112); return b.done(); };
const topHat = () => { const b = new Builder(), c = 0x1b1a1a; b.cyl(0.17, 0.17, 0.015, c, S.plain, 0, -0.02, 0, 12); b.cyl(0.098, 0.105, 0.17, c, S.plain, 0, -0.015, 0, 12); return b.done(); };
// a cocked hat: a round felt brim pinned up on three sides, its three corners left low, one of them to the front
const cocked = () => {
  const b = new Builder(), c = 0x1f1b18, N = 36, M = 5, P = [], I = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = (1 - Math.cos(3 * a)) / 2, t = j / M, R = 0.275 - 0.105 * k, r = 0.1 + (R - 0.1) * t * (1 - 0.3 * k * t); P.push(Math.sin(a) * r, -0.012 + 0.105 * k * Math.pow(t, 1.25), Math.cos(a) * r); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
  b.add(g.toNonIndexed(), c, S.plain); b.add(new THREE.SphereGeometry(0.104, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), c, S.plain, 0, -0.012, 0); return b.done();
};
// the hats of the 1680s. A working man's: felt, a low round crown and a broad brim gone soft with weather
const brim = (b, c, R, droop, lift = () => 0) => { const N = 28, M = 4, P = [], I = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, t = j / M, r = 0.1 + (R - 0.1) * t; P.push(Math.sin(a) * r, -0.012 - droop * t * t * (0.6 + 0.4 * Math.sin(a * 2 + 1)) + lift(a) * t * t, Math.cos(a) * r); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); b.add(g.toNonIndexed(), c, S.plain); };
const slouch = () => { const b = new Builder(), c = 0x3a3027; brim(b, c, 0.215, 0.03); b.cyl(0.105, 0.088, 0.085, c, S.plain, 0, -0.014, 0, 12); b.cyl(0.107, 0.106, 0.02, 0x241e19, S.plain, 0, -0.012, 0, 12); return b.done(); };
// a man of substance: the brim cocked up on the left and pinned, a plume laid round the crown, a full periwig down on to the shoulders and a lace cravat at the throat
const cavalier = () => { const b = new Builder(), c = 0x1d1917, wig = 0x4a3524;
  brim(b, c, 0.235, 0.012, a => 0.11 * Math.max(0, Math.sin(a)) ** 2); b.cyl(0.105, 0.092, 0.095, c, S.plain, 0, -0.014, 0, 12); b.cyl(0.107, 0.106, 0.018, 0x6a5a2a, S.plain, 0, -0.012, 0, 12);
  for (let i = 0; i < 9; i++) { const a = -0.4 - i * 0.26; b.ball(0.036 - i * 0.0015, 0xcfc8b6, S.cloth, Math.sin(a) * 0.132, 0.022 + i * 0.004, Math.cos(a) * 0.132, 0.5); }
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) b.ball(0.062 - i * 0.004, wig, S.cloth, sd * (0.098 + i * 0.012), -0.1 - i * 0.075, 0.012 - i * 0.004, 1.1);
  for (let i = 0; i < 4; i++) for (const u of [-0.07, 0, 0.07]) b.ball(0.066, wig, S.cloth, u, -0.09 - i * 0.075, -0.09 - i * 0.012, 1.05);
  b.box(0.085, 0.1, 0.03, 0xe6e0d2, S.cloth, 0, -0.41, 0.105); b.box(0.11, 0.035, 0.035, 0xe6e0d2, S.cloth, 0, -0.315, 0.1); return b.done(); };
export const F = {};
// The cut figures are kept in the browser's own store, so only the first start after an update has to make them.
const KEPT = "figures 8|" + FRAMES + "|" + AF + "|" + ACTS.join(), store = () => new Promise((ok, no) => { const r = indexedDB.open("1683-figures", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
async function recall() {
  try { const db = await store(), all = await new Promise((ok, no) => { const t = db.transaction("f").objectStore("f"), out = {}; const c = t.openCursor(); c.onsuccess = () => { const q = c.result; if (q) { out[q.key] = q.value; q.continue(); } else ok(out); }; c.onerror = () => no(c.error); }); db.close();
    if (all["?"]?.key !== KEPT || !all["?"].names.every(n => all[n])) return false; Object.assign(LEN, all["?"].LEN); Object.assign(HIT, all["?"].HIT); Object.assign(HAND, all["?"].HAND); Object.assign(GRIP, all["?"].GRIP);
    for (const n of all["?"].names) { const r = all[n], geo = new THREE.BufferGeometry(); for (const [k, a, sz] of r.attrs) geo.setAttribute(k, new THREE.BufferAttribute(a, sz)); geo.setIndex(new THREE.BufferAttribute(r.index, 1)); geo.computeBoundingSphere(); const pic = a => { const t = new THREE.DataTexture(a, r.w, r.h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; F[n] = { geo, pos: pic(r.P), nor: pic(r.Q), tris: r.tris }; }
    return true; } catch { return false; }
}
async function keep() {
  try { const db = await store(), t = db.transaction("f", "readwrite"), st = t.objectStore("f"); st.clear(); const names = Object.keys(F);
    for (const n of names) { const f = F[n], g = f.geo; st.put({ attrs: Object.entries(g.attributes).map(([k, a]) => [k, a.array, a.itemSize]), index: g.index.array, P: f.pos.image.data, Q: f.nor.image.data, w: f.pos.image.width, h: f.pos.image.height, tris: f.tris }, n); }
    st.put({ key: KEPT, names, LEN: { ...LEN }, HIT: { ...HIT }, HAND: { ...HAND }, GRIP: { ...GRIP } }, "?"); t.oncomplete = () => db.close(); } catch {}
}
export async function loadFigures(progress = () => {}) {
  const gone = n => /eyes|iris|handgrip|metal|tash/.test(n), man = n => /coat/.test(n) ? 1 : /legs|vest/.test(n) ? 2 : 0, late = n => /coat/.test(n) ? 1 : /legs|stockings/.test(n) ? 2 : 0, woman = n => /coat/.test(n) ? 1 : /skirt/.test(n) ? 2 : 0;
  const jobs = {
    man: ["townsman", { part: man, skip: gone, hat: slouch, bare: true, acts: ACTS }], cavalier: ["townsman", { part: man, skip: gone, hat: cavalier, bare: true, acts: ACTS }], burgher: ["townsman", { part: man, skip: gone, hat: cocked, acts: ACTS }], woman: ["townswoman", { part: woman, skip: gone, acts: ACTS }],
    hand: ["townsman", { part: late, skip: gone, hat: flatCap, bare: true, acts: ACTS }],
    gent: ["townsman", { part: late, skip: n => gone(n), hat: topHat, acts: ACTS }], lady: ["townswoman", { part: woman, skip: n => gone(n) || /apron/.test(n), tint: (n, c) => /hat/.test(n) ? c.multiply(new THREE.Color(0.28, 0.2, 0.17)) : c, acts: ACTS }],
    horse: ["horse", { cell: 0.055, height: 2.15 }], hare: ["hare", { cell: 0.016, height: 0.34, walk: "Running", rest: "Sitting.000" }], fox: ["fox", { cell: 0.022, height: 0.5 }], dog: ["dog", { cell: 0.03, height: 0.74, tint: (n, c) => c.lerp(new THREE.Color(0.4, 0.29, 0.18), 0.5) }], deer: ["deer", { cell: 0.05, height: 1.75, rest: "Eat.001", tint: (n, c) => c.lerp(new THREE.Color(0.36, 0.25, 0.16), 0.7) }],
  };
  if (await recall()) return;
  const todo = Object.keys(jobs).length + 14; let done = 0; const tick = p => progress((done + p) / todo);
  for (const [k, [f, o]] of Object.entries(jobs)) { F[k] = await figure(`models/${f}.glb`, { cell: 0.026, ...o, tick }); done++; tick(0); }
  // the same people cut much coarser, for the far end of the street
  for (const k of ["man", "cavalier", "burgher", "woman", "hand", "gent", "lady"]) { const [f, o] = jobs[k]; F[k + "_far"] = await figure(`models/${f}.glb`, { ...o, cell: 0.075, tick }); done++; F[k + "_wee"] = await figure(`models/${f}.glb`, { ...o, cell: 0.15, tick }); done++; }
  for (const k in POSED) delete POSED[k];
  keep();
}
// a closed coach, the horses' place left open before it. Wheels turn in the shader (surfaces 24 and 25).
export function carriage(late) {
  const b = new Builder(), body = 0x4a2a24, dark = 0x1d1a18, w = 1.5, box = (w, h, d, c, s, x, y, z, rx = 0) => b.add(new THREE.BoxGeometry(w, h, d), c, s, x, y, z, 0, rx);
  // the body: a bowed belly between flat sides, a panel line, a rounded roof
  const prof = (pts, wd, c, sf) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length > 2 ? sh.quadraticCurveTo(...p) : sh.lineTo(...p); const g = new THREE.ExtrudeGeometry(sh, { depth: wd, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -wd / 2).rotateY(-Math.PI / 2); b.add(g, c, sf, 0, 0, -0.5); };
  prof([[-0.55, 0.68], [0.55, 0.68], [0.98, 0.72, 0.96, 1.2], [1.0, 1.56], [-1.0, 1.56], [-0.96, 1.2], [-0.98, 0.72, -0.55, 0.68]], w, body, S.wood); prof([[-1.0, 1.56], [1.0, 1.56], [1.07, 2.32], [-1.07, 2.32]], w + 0.04, body, S.wood); prof([[-1.17, 2.3], [1.17, 2.3], [1.1, 2.42, 0.6, 2.5], [-0.6, 2.5], [-1.1, 2.42, -1.17, 2.3]], w + 0.22, dark, S.plain);
  for (const s of [-1, 1]) { for (const z of [-1.08, -0.5, 0.08]) box(0.05, 0.5, 0.44, 0x39424a, S.glass, s * (w / 2 + 0.03), 1.88, z); box(0.05, 1.35, 0.03, dark, S.plain, s * (w / 2 + 0.04), 1.45, -0.22); box(0.05, 1.35, 0.03, dark, S.plain, s * (w / 2 + 0.04), 1.45, -0.78); box(0.14, 0.26, 0.14, 0xffd9a0, S.lamp, s * (w / 2 + 0.16), 1.95, 0.6); box(0.1, 0.1, 3.3, dark, S.plain, s * 0.45, 0.72, 0.05); if (!late) box(0.05, 0.05, 2, 0xa8863e, S.plain, s * (w / 2 + 0.05), 1.5, -0.5); }
  box(w - 0.1, 0.5, 0.06, 0x39424a, S.glass, 0, 1.9, 0.52); box(1.2, 0.14, 0.6, dark, S.plain, 0, 1.72, 1.05); box(1.2, 0.5, 0.08, dark, S.plain, 0, 1.98, 0.78, -0.15); box(1.1, 0.08, 0.6, dark, S.plain, 0, 1.0, 1.6, 0.5); box(0.12, 0.1, 2.9, dark, S.plain, 0, 0.82, 2.9);
  for (const s of [-1, 1]) box(1.3, 0.07, 0.07, dark, S.plain, 0, 0.85, 1.75);
  // (the coachman is one of the townsfolk, sat on the box by the world)
  for (const [z, r, sf] of [[1.35, 0.46, 24], [-1.25, 0.66, 25]]) for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(r - 0.05, 0.05, 5, 18).rotateY(Math.PI / 2), 0x5a3a22, sf, s * 0.86, r, z); b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).rotateZ(Math.PI / 2), dark, sf, s * 0.86, r, z); for (let i = 0; i < 5; i++) b.add(new THREE.BoxGeometry(0.05, (r - 0.06) * 2, 0.06).rotateX(i * Math.PI / 5), 0x6b4526, sf, s * 0.86, r, z); }
  return b.done();
}

// a farm cart: plank bed, low sides, a sack or two and a man in his working clothes. One horse draws it.
export function cart(late) {
  const b = new Builder(), wood = late ? 0x4a5a3c : 0x6b5238, old = late ? 0x3c4a32 : 0x57432e, dark = 0x2a221c, box = (w, h, d, c, s, x, y, z, rx = 0) => b.add(new THREE.BoxGeometry(w, h, d), c, s, x, y, z, 0, rx);
  box(1.25, 0.1, 2.7, wood, S.wood, 0, 0.98, -0.35); box(1.25, 0.4, 0.06, old, S.wood, 0, 1.2, -1.7); box(1.25, 0.28, 0.06, old, S.wood, 0, 1.15, 1.0); box(1.2, 0.07, 0.38, wood, S.wood, 0, 1.48, 0.78);
  for (const s of [-1, 1]) { box(0.06, 0.2, 2.7, old, S.wood, s * 0.62, 1.12, -0.35); box(0.05, 0.12, 2.7, old, S.wood, s * 0.63, 1.38, -0.35); for (const z of [-1.6, -0.6, 0.4]) box(0.07, 0.55, 0.07, dark, S.wood, s * 0.66, 1.25, z); box(0.07, 0.07, 3.3, old, S.wood, s * 0.5, 0.95, 2.55); box(0.07, 0.5, 0.07, old, S.wood, s * 0.5, 1.22, 0.78); }
  box(1.66, 0.09, 0.09, dark, S.plain, 0, 0.46, 1.35); box(1.66, 0.09, 0.09, dark, S.plain, 0, 0.66, -1.25);
  b.ball(0.33, 0x9a8b6a, S.cloth, -0.25, 1.22, -0.95, 0.75); b.ball(0.3, 0x8f8162, S.cloth, 0.28, 1.2, -0.45, 0.75); b.ball(0.3, 0xa39472, S.cloth, 0.05, 1.42, -0.75, 0.7); b.cyl(0.23, 0.23, 0.5, 0x6a4a2c, S.wood, 0.3, 1.03, -1.35, 10);
  // later on: painted boards, a canvas tilt on hoops, and a lamp
  if (late) { b.add(new THREE.CylinderGeometry(0.66, 0.66, 2.3, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 1.25, 1), 0xb9ae94, S.cloth, 0, 1.4, -0.55); box(0.12, 0.2, 0.12, 0xffd9a0, S.lamp, 0.68, 1.62, 0.95); }
  // the reins (the carter is one of the townsfolk, sat on the board by the world)
  for (const s of [-1, 1]) box(0.012, 0.012, 2, dark, S.plain, s * 0.14, 1.72, 2.0, 0.2);
  for (const [z, r, sf] of [[1.35, 0.46, 24], [-1.25, 0.66, 25]]) for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(r - 0.05, 0.05, 5, 18).rotateY(Math.PI / 2), 0x4f3a26, sf, s * 0.8, r, z); b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).rotateZ(Math.PI / 2), dark, sf, s * 0.8, r, z); for (let i = 0; i < 5; i++) b.add(new THREE.BoxGeometry(0.05, (r - 0.06) * 2, 0.06).rotateX(i * Math.PI / 5), 0x5e452b, sf, s * 0.8, r, z); }
  return b.done();
}
