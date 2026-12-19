// On the river: merchantmen that tie up, load and sail away downstream, and smaller craft that go out at first light
// and come home to eat. The ships are Poly Haven's scanned Dutch ship and pinnace, as Reckoning's harbour has them.
import * as THREE from "../lib/three.module.min.js";
import { GLTFLoader } from "../lib/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/libs/meshopt_decoder.module.js";
import { WATER_Y, hash, smooth } from "./land.js";
const V3 = THREE.Vector3, EDGE = 620, SHIPS = {};
export async function loadShips() { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); for (const [k, f] of [["big", "ship_dutch_m"], ["small", "ship_pinnace"]]) { const g = await l.loadAsync(`models/${f}.glb`); g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); SHIPS[k] = g.scene; } }

export class Boats {
  constructor(scene) {
    this.scene = scene; this.by = new Map(); this.pool = { big: [], small: [] };
    const w = new THREE.BufferGeometry(); w.setAttribute("position", new THREE.Float32BufferAttribute([-0.3, 0, 0, 0.3, 0, 0, 1.6, 0, -9, -0.3, 0, 0, 1.6, 0, -9, -1.6, 0, -9], 3)); w.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 0.5, 1, 1, 1, 0.5, 1, 1, 1, 0, 1, 1, 1, 0.5, 1, 1, 1, 0, 1, 1, 1, 0], 4)); this.wakes = new THREE.InstancedMesh(w, new THREE.MeshBasicMaterial({ color: 0xc9d6d4, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 40); this.wakes.frustumCulled = false; scene.add(this.wakes);
  }
  hull(k, i) { const p = this.pool[k]; while (p.length <= i) { const s = SHIPS[k].clone(); s.rotation.order = "YXZ"; this.scene.add(s); p.push(s); } return p[i]; }
  // where a hull lies that has gone `x` along the river from its quay
  at(q, x, lane) { const f = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.o.rot], dx = q.o.cx + f[0] * 17, dz = q.o.cz + f[1] * 17, X = dx + x, k = smooth(0, 60, Math.abs(x)); return [X, dz + (this.land.river(X) + lane - dz) * k]; }
  sync(sim, land) { this.land = land; const seen = new Set(); for (const o of sim.b) if (o.kind === "quay" || o.kind === "fishport") { seen.add(o.id); let q = this.by.get(o.id); if (!q) { const r = hash(o.i, o.j, 41), dir = r < 0.5 ? 1 : -1; this.by.set(o.id, q = { o, dir, r, phase: "in", x: -dir * 320, t: 0, v: 8 }); } q.o = o; } for (const id of this.by.keys()) if (!seen.has(id)) this.by.delete(id); }
  tick(dt, day, season, pace, time) {
    const m = new THREE.Matrix4(), r = new THREE.Quaternion(), one = new V3(), p = new V3(), n = { big: 0, small: 0 }; let nw = 0;
    const put = (k, x, z, a, sc, bob) => { if (n[k] >= 6) return; const s = this.hull(k, n[k]++); s.visible = true; s.position.set(x, WATER_Y + Math.sin(time * 0.8 + x * 0.3) * 0.05 * bob, z); s.rotation.set(Math.sin(time * 0.9 + x) * 0.02 * bob, a, Math.sin(time * 0.7 + z) * 0.035 * bob); s.scale.setScalar(sc); }, wake = (x, z, a, k) => { if (nw < 40) { r.setFromAxisAngle(p.set(0, 1, 0), a); this.wakes.setMatrixAt(nw++, m.compose(new V3(x, WATER_Y + 0.09, z), r, one.set(k, 1, k * 1.1))); } };
    for (const q of this.by.values()) {
      const d = dt * Math.min(pace, 6), end = q.dir * EDGE; if (q.phase === "dock") { q.t -= d; if (q.t < 0) { q.phase = "out"; q.v = 0.2; } } else if (q.phase === "away") { q.t -= d; if (q.t < 0) { q.phase = "in"; q.x = -end; q.v = 9; } }
      else if (q.phase === "out") { q.v = Math.min(9, q.v + d * 0.7); q.x += q.dir * q.v * d; if (Math.abs(q.x) > EDGE) { q.phase = "away"; q.t = 8 + q.r * 20; } } else { q.v = Math.max(0.5, Math.min(9, Math.abs(q.x) * 0.12)); q.x += Math.sign(end) * q.v * d; if (Math.abs(q.x) < 0.5 || Math.sign(q.x) === Math.sign(end)) { q.x = 0; q.phase = "dock"; q.t = 28 + q.r * 30; } }
      if (q.o.kind === "fishport") { const f = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.o.rot], h = hash(q.o.i + 7, q.o.j, 43), off = season === 6 ? 0 : smooth(0.03 + h * 0.05, 0.26 + h * 0.05, day) - smooth(0.46 + h * 0.06, 0.68, day), out = 9 + off * (this.land.closed(q.o.cx, q.o.cz) ? 16 : 30), side = (h - 0.5) * 8 * off + Math.sin(time * 0.05 + h * 20) * 2 * off, x = q.o.cx + f[0] * out - f[1] * side, z = q.o.cz + f[1] * out + f[0] * side; put("small", x, z, Math.atan2(f[0], f[1]) + (day > 0.45 ? Math.PI : 0) + Math.sin(time * 0.07 + h * 9) * 0.5 * off, 0.3, 1.3); continue; }
      if (q.phase !== "away") { const lane = q.phase === "in" ? 4 : -4, [x, z] = this.at(q, q.x, lane), [x2, z2] = this.at(q, q.x + q.dir * 2, lane), a = Math.atan2(x2 - x, z2 - z); put("big", x, z, a + Math.PI, 0.62, 0.6); if (q.phase !== "dock" && q.v > 1) wake(x - Math.sin(a) * 6, z - Math.cos(a) * 6, a, 1.5 * Math.min(1, q.v / 5)); }
      // a smaller boat to every quay goes out to fish; nobody goes out in the ice
      const h = hash(q.o.i + 7, q.o.j, 43), far = -q.dir * (70 + h * 150), off = season === 6 ? 0 : smooth(0.03 + h * 0.05, 0.26 + h * 0.05, day) - smooth(0.46 + h * 0.06, 0.68, day), x0 = -q.dir * 22, lane = (h - 0.5) * 20, X = x0 + (far - x0) * off, [x, z] = this.at(q, X, lane), mv = off > 0.01 && off < 0.995, s = Math.sign(far - x0) * (day > 0.45 ? -1 : 1), [x2, z2] = this.at(q, X + s * 2, lane), a = mv ? Math.atan2(x2 - x, z2 - z) : off > 0.5 ? Math.PI / 2 * s + Math.sin(time * 0.05 + h * 20) * 0.4 : Math.PI / 2 * q.dir;
      put("small", x, z, a, 0.36, 1.3); if (mv) wake(x - Math.sin(a) * 3, z - Math.cos(a) * 3, a, 0.6);
    }
    for (const k in n) for (let i = n[k]; i < this.pool[k].length; i++) this.pool[k][i].visible = false; this.wakes.count = nw; this.wakes.instanceMatrix.needsUpdate = true;
  }
}
