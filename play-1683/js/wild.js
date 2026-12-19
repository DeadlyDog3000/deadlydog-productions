// What lives round the town without asking leave: red deer in the woods, and birds over the roofs.
import * as THREE from "../lib/three.module.min.js";
import { N, TILE, HALF, WATER_Y, idx, inside } from "./land.js";
import { mergeGeometries } from "../lib/utils/BufferGeometryUtils.js";
import { Crowd, F } from "./figures.js";
const V3 = THREE.Vector3, R = Math.random;

// a mute swan, sitting on the water: a low hull of a body, wings folded high, the neck in its S, an orange bill
function swan() {
  const tint = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const W = 0xf1efe8, parts = [];
  const body = new THREE.SphereGeometry(1, 12, 8); body.scale(0.27, 0.2, 0.52); body.translate(0, 0.07, 0); parts.push(tint(body, W));
  for (const sd of [-1, 1]) { const w = new THREE.SphereGeometry(1, 10, 6); w.scale(0.1, 0.17, 0.4); w.rotateX(-0.16); w.translate(sd * 0.17, 0.2, -0.1); parts.push(tint(w, 0xe9e6dc)); }
  const tail = new THREE.ConeGeometry(0.11, 0.3, 6); tail.rotateX(-Math.PI / 2 + 0.45); tail.translate(0, 0.2, -0.56); parts.push(tint(tail, W));
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0.12, 0.36), new V3(0, 0.3, 0.5), new V3(0, 0.52, 0.42), new V3(0, 0.72, 0.4), new V3(0, 0.8, 0.5)]);
  parts.push(tint(new THREE.TubeGeometry(curve, 10, 0.052, 6), W));
  const head = new THREE.SphereGeometry(0.075, 8, 6); head.scale(1, 0.9, 1.3); head.translate(0, 0.8, 0.54); parts.push(tint(head, W));
  const bill = new THREE.ConeGeometry(0.04, 0.17, 5); bill.rotateX(Math.PI / 2 + 0.3); bill.translate(0, 0.765, 0.68); parts.push(tint(bill, 0xd9772a));
  const knob = new THREE.SphereGeometry(0.03, 5, 4); knob.translate(0, 0.81, 0.615); parts.push(tint(knob, 0x1b1b1b));
  for (const p of parts) { for (const k of Object.keys(p.attributes)) if (!["position", "normal", "color"].includes(k)) p.deleteAttribute(k); }
  return mergeGeometries(parts);
}


// each kind: how many, where it lives (1 woods, 0 open meadow), how fast, how far from walls, when it's about (0 day, 1 dusk and night, 2 always)
const KINDS = { deer: { n: 9, woods: 1, v: 1.2, shy: 7, stride: 1.9, rest: [5, 14], when: 2, col: 0x8a6a4a }, hare: { n: 12, woods: 0, v: 3.4, shy: 4, stride: 0.9, rest: [3, 16], when: 2, col: 0x9a8468 }, fox: { n: 2, woods: 1, v: 2.1, shy: 3, stride: 0.75, rest: [1, 5], when: 1, col: 0xb5673a } };
// a farmyard hen, a hand high: plump body, cocked tail, small head with a red comb
function hen() {
  const tint = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const parts = [], W = 0xffffff;
  const body = new THREE.SphereGeometry(1, 9, 7); body.scale(0.1, 0.095, 0.15); body.translate(0, 0.2, 0); parts.push(tint(body, W));
  const tail = new THREE.ConeGeometry(0.07, 0.17, 5); tail.rotateX(-0.75); tail.translate(0, 0.3, -0.15); parts.push(tint(tail, 0xd8d8d8));
  const neck = new THREE.CylinderGeometry(0.035, 0.055, 0.14, 6); neck.rotateX(0.5); neck.translate(0, 0.3, 0.12); parts.push(tint(neck, W));
  const head = new THREE.SphereGeometry(0.042, 7, 5); head.translate(0, 0.37, 0.16); parts.push(tint(head, W));
  const comb = new THREE.BoxGeometry(0.014, 0.035, 0.05); comb.translate(0, 0.415, 0.16); parts.push(tint(comb, 0xc2281e));
  const beak = new THREE.ConeGeometry(0.014, 0.045, 4); beak.rotateX(Math.PI / 2); beak.translate(0, 0.365, 0.215); parts.push(tint(beak, 0xd9a03a));
  for (const sd of [-1, 1]) { const leg = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4); leg.translate(sd * 0.035, 0.06, 0.01); parts.push(tint(leg, 0xc9a23c)); }
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!["position", "normal", "color"].includes(k)) p.deleteAttribute(k);
  return mergeGeometries(parts);
}
const HENS = [0x8a5a34, 0xd9d2c4, 0x3a3430, 0xb07a44, 0x6e4a30].map(c => new THREE.Color(c));

export class Wild {
  constructor(scene, U) {
    this.scene = scene; this.beasts = []; this.herd = {}; for (const k in KINDS) { this.herd[k] = new Crowd(F[k], KINDS[k].n + 4); scene.add(this.herd[k].m); }
    // a bird: a sliver of body and two wings that beat in the shader
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.35, 0.07, 0, -0.3, -0.07, 0, -0.3, 0, 0, 0.18, 0.75, 0, -0.05, 0, 0, -0.16, 0, 0, 0.18, 0, 0, -0.16, -0.75, 0, -0.05], 3));
    const m = new THREE.MeshBasicMaterial({ color: 0x1c1d1f, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.21; float gl=smoothstep(.2,.6,sin(uTime*.7+ph)); transformed.y+=abs(position.x)*(sin(uTime*11.+ph)*.55*(1.-gl)+.12*gl);"); };
    this.birds = new THREE.InstancedMesh(g, m, 36); this.birds.frustumCulled = false; scene.add(this.birds); this.swans = new THREE.InstancedMesh(swan(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), 6); this.swans.castShadow = true; this.swans.frustumCulled = false; this.swans.count = 0; scene.add(this.swans); this.pens = [0, 1, 2, 3, 4].map(k => ({ x: (R() - 0.5) * 330, off: (R() - 0.5) * 22, v: (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.3), mate: k === 1 || k === 3, ph: R() * 6, a: 0 }));
    this.hens = new THREE.InstancedMesh(hen(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 48); this.hens.castShadow = true; this.hens.frustumCulled = false; this.hens.count = 0; scene.add(this.hens); this.coop = new Map();
    this.flocks = [0, 1, 2].map(k => ({ x: (R() - 0.5) * 300, z: (R() - 0.5) * 300, a: R() * 6, k }));
  }
  get deer() { return this.beasts.filter(d => d.kind === "deer"); }
  // a spot of its own sort of ground, well away from any wall
  place(sim, K, near) { for (let q = 0; q < 60; q++) { const i = near ? Math.round(near[0] + (R() - 0.5) * 7) : Math.floor(R() * N), j = near ? Math.round(near[1] + (R() - 0.5) * 7) : Math.floor(R() * N); if (!inside(i, j) || sim.isWater(i, j) || sim.grid[idx(i, j)] || (K.woods ? !sim.trees[idx(i, j)] : sim.trees[idx(i, j)] > 1)) continue; if (sim.b.some(o => Math.hypot(o.i + o.w / 2 - i, o.j + o.d / 2 - j) < K.shy)) continue; return [i, j]; } return null; }
  tick(dt, sim, land, night, season, time) {
    if (sim !== this.sim) { this.sim = sim; this.beasts = []; }
    for (const k in KINDS) { const K = KINDS[k], out = K.when === 2 || (night > 0.3) === (K.when === 1), have = this.beasts.filter(d => d.kind === k), want = out ? Math.round(K.n * (season === 6 ? 0.55 : 1)) : 0;
      if (have.length < want && R() < 0.05) { const lead = k === "deer" && have[Math.floor(R() * have.length)], c = this.place(sim, K, lead && R() < 0.7 ? [lead.i, lead.j] : null); if (c) this.beasts.push({ kind: k, i: c[0], j: c[1], x: c[0] * TILE - HALF + R() * TILE, z: c[1] * TILE - HALF + R() * TILE, a: R() * 6, wait: R() * 8, walked: R() * 9, s: 0.9 + R() * 0.25 }); }
      if (!out && have.length && R() < 0.01) have[0].gone = 1; }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), P = new V3(), coat = new THREE.Color(), white = new THREE.Color(1, 1, 1);
    for (const d of this.beasts) { const K = KINDS[d.kind];
      if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { const c = this.place(sim, K, [d.i, d.j]); if (c) { d.to = [c[0] * TILE - HALF + R() * TILE, c[1] * TILE - HALF + R() * TILE]; d.i = c[0]; d.j = c[1]; } else d.gone = 1; } }
      else if (d.to) { const dx = d.to[0] - d.x, dz = d.to[1] - d.z, l = Math.hypot(dx, dz), v = K.v * dt; if (l < v + 0.1) { d.to = null; d.wait = K.rest[0] + R() * K.rest[1]; } else { d.x += dx / l * v; d.z += dz / l * v; d.walked += v; const w = Math.atan2(dx, dz); d.a += Math.atan2(Math.sin(w - d.a), Math.cos(w - d.a)) * Math.min(1, dt * 4); } }
      const ti = Math.floor((d.x + HALF) / TILE), tj = Math.floor((d.z + HALF) / TILE); if (inside(ti, tj) && sim.grid[idx(ti, tj)]) d.gone = 1;
      m.compose(P.set(d.x, land.height(d.x, d.z), d.z), q.setFromAxisAngle(up, d.a), sc.setScalar(d.s)); this.herd[d.kind].add(m, d.to ? d.walked / K.stride : -1, coat.set(K.col), white);
    }
    if (this.beasts.some(d => d.gone)) this.beasts = this.beasts.filter(d => !d.gone); for (const k in this.herd) this.herd[k].done();
    // rooks by day; none in the dark
    let n = 0; if (night < 0.45) for (const f of this.flocks) { f.a += dt * 0.11; f.x += Math.cos(f.a * 0.3 + f.k) * dt * 2.2; f.z += Math.sin(f.a * 0.23 + f.k * 2) * dt * 2.2; f.x = Math.max(-260, Math.min(260, f.x)); f.z = Math.max(-260, Math.min(200, f.z)); for (let b = 0; b < (season === 6 ? 5 : 12); b++) { const t = f.a * (1 + b * 0.013) + b * 0.52, r = 22 + (b % 5) * 7, x = f.x + Math.cos(t) * r, z = f.z + Math.sin(t) * r * 0.8, y = 30 + (b % 4) * 5 + Math.sin(t * 1.7 + b) * 4 + f.k * 6; m.compose(P.set(x, y, z), q.setFromAxisAngle(up, -t), sc.setScalar(1.05)); this.birds.setMatrixAt(n++, m); } }
    this.birds.count = n; this.birds.instanceMatrix.needsUpdate = true;
    // hens in every farmyard by day: a few steps, a peck, a few steps more; in at dusk, and fewer about in winter
    { let k = 0; const qp = new THREE.Quaternion(), ax = new V3(1, 0, 0); if (night < 0.4) for (const o of sim.b) { if (o.kind !== "farm" || o.cx == null || k > 43) continue; let L = this.coop.get(o.id); if (!L) { L = [0, 1, 2, 3].map(i => ({ x: 0.6 + R() * 3.6, z: -4.9 + R() * 1.7, a: R() * 6, t: R() * 4, go: 0, c: Math.floor(R() * 5), ph: R() * 6 })); this.coop.set(o.id, L); }
        const ya = o.rot * Math.PI / 2, cs = Math.cos(ya), sn = Math.sin(ya);
        for (let i = 0; i < (season === 6 ? 2 : 4); i++) { const h = L[i]; h.t -= dt; if (h.t <= 0) { h.go = h.go ? 0 : 1; h.t = h.go ? 0.6 + R() * 1.6 : 1.5 + R() * 4; if (h.go) { const tx = 0.6 + R() * 3.6, tz = -4.9 + R() * 1.7; h.a = Math.atan2(tx - h.x, tz - h.z); } }
          if (h.go) { h.x += Math.sin(h.a) * dt * 0.32; h.z += Math.cos(h.a) * dt * 0.32; h.x = Math.max(0.4, Math.min(4.4, h.x)); h.z = Math.max(-5, Math.min(-3.1, h.z)); }
          const wx = o.cx + h.x * cs + h.z * sn, wz = o.cz - h.x * sn + h.z * cs, peck = h.go ? Math.sin(time * 9 + h.ph) * 0.06 : Math.max(0, Math.sin(time * 2.3 + h.ph)) ** 6 * 0.9;
          q.setFromAxisAngle(up, h.a + ya).multiply(qp.setFromAxisAngle(ax, peck)); m.compose(P.set(wx, land.height(wx, wz) + 0.04, wz), q, sc.setScalar(1.15)); this.hens.setMatrixAt(k, m); this.hens.setColorAt(k++, HENS[h.c]); } }
      this.hens.count = k; this.hens.instanceMatrix.needsUpdate = true; if (this.hens.instanceColor) this.hens.instanceColor.needsUpdate = true; if (this.coop.size > 80) this.coop.clear(); }
    // swans on the river: pairs that drift with the stream, turn at the map's edge, and idle through the night
    { let k = 0; const still = night > 0.5 ? 0.12 : 1; for (let i = 0; i < this.pens.length; i++) { const w = this.pens[i], lead = w.mate ? this.pens[i - 1] : null; if (season === 6 && i > 2) continue;
        if (lead) { w.x = lead.x - Math.sign(lead.v) * 2.3 + Math.sin(time * 0.13 + w.ph) * 0.5; w.off = lead.off + 1.3 + Math.sin(time * 0.09 + w.ph) * 0.5; w.v = lead.v; }
        else { w.x += w.v * dt * still; w.off += Math.sin(time * 0.05 + w.ph) * dt * 0.25; w.off = Math.max(-15, Math.min(15, w.off)); if (Math.abs(w.x) > 205) { w.v = -Math.sign(w.x) * Math.abs(w.v); w.x = Math.sign(w.x) * 205; } }
        const z = land.river(w.x) + w.off, slope = land.river(w.x + 1) - land.river(w.x), want = Math.atan2(Math.sign(w.v), slope * Math.sign(w.v)) + Math.sin(time * 0.3 + w.ph) * 0.12; w.a += Math.atan2(Math.sin(want - w.a), Math.cos(want - w.a)) * Math.min(1, dt * 0.8);
        m.compose(P.set(w.x, WATER_Y + 0.05 + Math.sin(time * 1.3 + w.ph) * 0.015, z), q.setFromAxisAngle(up, w.a), sc.setScalar(1.25)); this.swans.setMatrixAt(k++, m); }
      this.swans.count = k; this.swans.instanceMatrix.needsUpdate = true; }
  }
}
