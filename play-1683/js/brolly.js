// Umbrellas: oiled linen on whalebone for the few who had one at first, black silk for nearly everybody later on.
import * as THREE from "../lib/three.module.min.js";
import { act, grip } from "./figures.js";

const RIBS = 8, R = 0.6, TOP = 1.13, V3 = THREE.Vector3, ROOM = 1400;
const under = r => TOP - 0.27 * Math.pow(r, 1.9);        // how high the cover stands at a part r of the way out
// the cover: eight gores drawn tight between the ribs, each one hollowed a little along its hem
function cover() {
  const P = [], at = (k, u, r) => { const a = (k + u) / RIBS * Math.PI * 2, sag = 4 * u * (1 - u), q = r * R * (1 - 0.1 * sag * r); return [Math.sin(a) * q, under(r) - 0.018 * sag * r, Math.cos(a) * q]; };
  for (let k = 0; k < RIBS; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const a = at(k, i / 2, j / 4), b = at(k, (i + 1) / 2, j / 4), c = at(k, i / 2, (j + 1) / 4), d = at(k, (i + 1) / 2, (j + 1) / 4); if (j) P.push(...a, ...c, ...b); P.push(...b, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
// the stick with its crook and ferrule, the ribs, and the stretchers that hold them out
function frame() {
  const P = [], C = [], put = (g, c) => { g = g.index ? g.toNonIndexed() : g; const col = new THREE.Color(c), a = g.attributes.position; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); C.push(col.r, col.g, col.b); } };
  const rod = (a, b, r, c, n = 4) => { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); put(g, c); };
  rod([0, -0.14, 0], [0, TOP + 0.09, 0], 0.011, 0x4a3020, 6); put(new THREE.TorusGeometry(0.045, 0.013, 5, 8, Math.PI).rotateZ(Math.PI).translate(0.045, -0.14, 0), 0x3a2416); rod([0, TOP - 0.02, 0], [0, TOP + 0.1, 0], 0.015, 0xa8905a, 6); rod([0, 0.74, 0], [0, 0.8, 0], 0.019, 0xa8905a, 6);
  for (let k = 0; k < RIBS; k++) { const a = k / RIBS * Math.PI * 2, p = (r, dy = -0.008) => [Math.sin(a) * r * R, under(r) + dy, Math.cos(a) * r * R]; rod(p(0), p(0.5), 0.0045, 0x2a2420, 3); rod(p(0.5), p(1), 0.0045, 0x2a2420, 3); rod([0, 0.78, 0], p(0.5), 0.0045, 0x2a2420, 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
const EARLY = [0x7a5c30, 0x4d5a34, 0x6a3228, 0x8a7446, 0x35495a], LATE = [0x17171a, 0x17171a, 0x1d1c20, 0x17171a, 0x1c2a22, 0x1e2438, 0x33201c];
const part = (p, n) => (p.id * 0.6180339887 + n * 0.7548776662) % 1;
// who has one. A rarity in 1683, a lady's thing; a man is laughed at for it until the 1770s; by the railways only the poorest go without
export function owns(p, year) {
  const w = p.w ?? 1, t = Math.min(1, Math.max(0, (year - 1683) / 150)), odds = (p.x ? [0, 0.3, 0.7, 0.9] : year < 1720 ? [0, 0, 0.12, 0.25] : year < 1770 ? [0, 0.05, 0.3, 0.5] : [0, 0.3, 0.65, 0.85])[w]; return part(p, 1) < odds + (([0.35, 0.85, 0.95, 1])[w] - odds) * t;
}
export class Brollies {
  constructor(scene) {
    const mk = (g, m) => { const I = new THREE.InstancedMesh(g, m, ROOM); I.frustumCulled = false; I.count = 0; I.castShadow = I.receiveShadow = true; scene.add(I); return I; };
    this.cover = mk(cover(), new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide })); this.cover.setColorAt(0, new THREE.Color(1, 1, 1)); this.frame = mk(frame(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); this.frame.castShadow = false;
    this.up = new Map(); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new V3(); this.S = new V3(); this.c = new THREE.Color(); this.t = 0;
  }
  // a new frame: how hard it is coming down, and what year it is
  start(dt, fall, year) { this.t += dt; this.dt = dt; this.fall = fall; this.year = year; this.n = this.nf = 0; if (fall < 0.02 && this.up.size) this.up.clear(); }
  // how far up this one's umbrella is, 0 to 1. People don't all notice the rain at the same moment
  open(p) { if (this.fall < 0.02 || !owns(p, this.year)) return 0; const was = this.up.get(p.id), want = this.fall > 0.08 + part(p, 2) * 0.16, v = was === undefined ? (want ? 1 : 0) : Math.min(1, Math.max(0, was + (want ? this.dt : -this.dt) * 2.2)); this.up.set(p.id, v); return v; }
  // the same step as before, but with the arm up
  step(step) { return step >= 0 ? act("Brolly", step) : act("Shelter", this.t); }
  add(p, m, step, v, near) {
    if (this.n >= ROOM) return; const g = grip(step >= 0 ? "Brolly" : "Shelter", step >= 0 ? step : this.t); if (!g) return; const e = v * v * (3 - 2 * v), sway = Math.sin(this.t * 1.3 + p.id) * 0.03;
    this.M.compose(this.P.set(g[0], g[1], g[2]), this.Q.setFromEuler(this.E.set(-0.2 + sway, 0, -0.1 + sway * 0.6)), this.S.set(0.12 + 0.88 * e, 1, 0.12 + 0.88 * e)).premultiply(m); const l = this.year < 1790 + part(p, 4) * 50 ? EARLY : LATE;
    this.cover.setMatrixAt(this.n, this.M); this.cover.setColorAt(this.n++, this.c.set(l[Math.floor(part(p, 3) * l.length)])); if (near) this.frame.setMatrixAt(this.nf++, this.M);
  }
  done() { this.cover.count = this.n; this.frame.count = this.nf; this.cover.visible = this.n > 0; this.frame.visible = this.nf > 0; if (this.n) this.cover.instanceMatrix.needsUpdate = this.cover.instanceColor.needsUpdate = true; if (this.nf) this.frame.instanceMatrix.needsUpdate = true; }
}
