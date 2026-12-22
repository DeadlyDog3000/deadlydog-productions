// What the great town works look like once they are paid for: the stone wall along the water, the rails and the horse cars on them,
// and the standpipes at the corners. (The paving is in the ground's own shader.) Built when something changes, not every frame.
import * as THREE from "../lib/three.module.min.js";
import { N, TILE, HALF, WATER_Y, idx, inside, tx, tz, hash } from "./land.js";
import { KINDS } from "./sim.js";

const TOP = 0.5, FOOT = -2.4, WALK = 3.4, GAUGE = 0.72, CAR = 3.35;
// boxes and drums in one coloured mesh
class Pile {
  constructor() { this.P = []; this.N = []; this.C = []; this.c = new THREE.Color(); }
  add(g, col, x = 0, y = 0, z = 0) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; this.c.set(col); for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(this.c.r, this.c.g, this.c.b); } g.dispose(); return this; }
  box(w, h, d, col, x, y, z) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.C, 3)); return g; }
}

export class Undertakings {
  constructor(scene, U) { this.scene = scene; this.U = U; this.key = ""; this.wall = this.rails = this.pipes = this.bolls = null; this.lines = []; this.T = 0; }
  drop(k) { const m = this[k]; if (!m) return; this.scene.remove(m); m.geometry.dispose(); m.dispose?.(); this[k] = null; }
  clear() { for (const k of ["wall", "rails", "pipes", "bolls"]) this.drop(k); this.lines = []; this.key = ""; if (this.cars) this.cars.count = this.glass.count = 0; }
  sync(s, land) {
    const w = s.works || {}, key = [s.seed, !!w.embankment, !!w.sewers, !!w.tramway, s.roads, s.gates.size, s.b.length, w.tramway ? Math.min(3, Math.floor(s.pop / 1200)) : 0].join(); if (key === this.key && this.sim === s) return; this.clear(); this.key = key; this.sim = s; this.land = land;
    if (w.embankment) this.embank(s, land); if (w.sewers) this.standpipes(s, land); if (w.tramway) this.lay(s, land);
  }
  // the wall follows the water's edge itself, not the squares: the line where the bank would meet the river, taken off the ground at two metres
  embank(s, L) {
    const near = new Uint8Array(N * N), skip = new Uint8Array(N * N), mark = (A, i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (inside(i + a, j + b)) A[idx(i + a, j + b)] = 1; };
    for (const o of s.b) { const K = KINDS[o.kind]; if (K.prop || o.kind === "rubble" || o.draft || ["lot", "farm", "woodcutter", "wall"].includes(o.kind)) continue; const wet = K.shore; for (let b = 0; b < o.d; b++) for (let a = 0; a < o.w; a++) { mark(near, o.i + a, o.j + b, 7); if (wet) mark(skip, o.i + a, o.j + b, 1); } }
    for (let k = 0; k < N * N; k++) if (s.isRoad(k % N, Math.floor(k / N)) && s.isWater(k % N, Math.floor(k / N))) skip[k] = 1;
    const st = 2, n = TILE / st, LV = -1.5, memo = new Map(), hA = (a, b) => { const k = b * (N * n + 1) + a; let v = memo.get(k); if (v === undefined) memo.set(k, v = L.height(a * st - HALF, b * st - HALF) - LV); return v; };
    const P = [], NN = [], C = [], posts = [], stone = new THREE.Color(0x8d8778), cope = new THREE.Color(0xb3ac9a), flag = new THREE.Color(0x8f897c);
    const out = (x, z) => { const e = 1, gx = L.height(x + e, z) - L.height(x - e, z), gz = L.height(x, z + e) - L.height(x, z - e), l = Math.hypot(gx, gz) || 1; return [-gx / l, -gz / l]; };      // towards the water
    const quad = (a, b, c, d, nx, ny, nz, col) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; if ((e[1] * f[2] - e[2] * f[1]) * nx + (e[2] * f[0] - e[0] * f[2]) * ny + (e[0] * f[1] - e[1] * f[0]) * nz < 0) [b, d] = [d, b]; P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let q = 0; q < 6; q++) { NN.push(nx, ny, nz); C.push(col.r, col.g, col.b); } };
    const run = (p, q) => { let [ax, az] = p, [bx, bz] = q; const na = out(ax, az), nb = out(bx, bz); if (((bz - az) * (na[0] + nb[0]) - (bx - ax) * (na[1] + nb[1])) < 0) { [ax, az, bx, bz] = [bx, bz, ax, az]; na.reverse(); nb.reverse(); const t = [na[1], na[0]], u = [nb[1], nb[0]]; na[0] = u[0]; na[1] = u[1]; nb[0] = t[0]; nb[1] = t[1]; }
      const mx = (na[0] + nb[0]) / 2, mz = (na[1] + nb[1]) / 2, at = (x, z, v, d, y) => [x + v[0] * d, y, z + v[1] * d], land = (x, z, v) => { const X = x - v[0] * WALK * 1.7, Z = z - v[1] * WALK * 1.7; return [X, Math.min(TOP - 0.05, L.height(X, Z) - 0.03), Z]; };
      quad(at(ax, az, na, 0.35, FOOT), at(ax, az, na, 0, TOP - 0.24), at(bx, bz, nb, 0, TOP - 0.24), at(bx, bz, nb, 0.35, FOOT), mx, 0.12, mz, stone);        // the face, leaning back a little
      quad(at(ax, az, na, 0.16, TOP - 0.24), at(ax, az, na, 0.16, TOP), at(bx, bz, nb, 0.16, TOP), at(bx, bz, nb, 0.16, TOP - 0.24), mx, 0, mz, cope); quad(at(ax, az, na, 0.16, TOP), at(ax, az, na, -0.55, TOP), at(bx, bz, nb, -0.55, TOP), at(bx, bz, nb, 0.16, TOP), 0, 1, 0, cope);
      quad(at(ax, az, na, -0.55, TOP - 0.02), at(ax, az, na, -WALK, TOP - 0.03), at(bx, bz, nb, -WALK, TOP - 0.03), at(bx, bz, nb, -0.55, TOP - 0.02), 0, 1, 0, flag); quad(at(ax, az, na, -WALK, TOP - 0.03), land(ax, az, na), land(bx, bz, nb), at(bx, bz, nb, -WALK, TOP - 0.03), 0, 1, 0, flag);
      const cx = Math.floor((ax + HALF) / st), cz = Math.floor((az + HALF) / st); if (hash(cx, cz, 5) < 0.2 && !posts.some(q => Math.hypot(q[0] - ax, q[1] - az) < 7)) posts.push([ax - na[0] * 0.95, az - na[1] * 0.95]); };
    // the squares the water's edge runs through, in stretches: a scrap of wall by itself in a field is left out, and a stretch is closed off at both ends
    const edge = new Uint8Array(N * N), on = (i, j) => inside(i, j) && edge[idx(i, j)]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = idx(i, j); if (!near[k] || skip[k]) continue; let lo = 0, hi = 0; for (let b = 0; b <= n; b += 2) for (let a = 0; a <= n; a += 2) hA(i * n + a, j * n + b) < 0 ? lo++ : hi++; if (lo && hi) edge[k] = 1; }
    { const seen = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) { if (!edge[k] || seen[k]) continue; const l = [k]; seen[k] = 1; for (let q = 0; q < l.length; q++) { const i = l[q] % N, j = Math.floor(l[q] / N); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (on(i + a, j + b) && !seen[idx(i + a, j + b)]) { seen[idx(i + a, j + b)] = 1; l.push(idx(i + a, j + b)); } } if (l.length < 5) for (const q of l) edge[q] = 0; } }
    const cap = (i, j, [x, z], [ox, oz]) => { const u = (x + HALF) / TILE, v = (z + HALF) / TILE, ou = Math.abs(u - Math.round(u)) < 1e-4, ov = Math.abs(v - Math.round(v)) < 1e-4; if (!ou && !ov) return; const ni = ou ? (Math.round(u) > i ? i + 1 : i - 1) : i, nj = ov ? (Math.round(v) > j ? j + 1 : j - 1) : j; if (on(ni, nj)) return; const w = out(x, z), l = Math.hypot(x - ox, z - oz) || 1, q = (d, y) => [x + w[0] * d, y, z + w[1] * d]; quad(q(0.3, FOOT), q(0.1, TOP), q(-WALK, TOP - 0.03), q(-WALK * 1.4, FOOT), (x - ox) / l, 0, (z - oz) / l, stone); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = idx(i, j); if (!edge[k]) continue;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const u = i * n + a, v = j * n + b, h = [hA(u, v), hA(u + 1, v), hA(u + 1, v + 1), hA(u, v + 1)], X = u * st - HALF, Z = v * st - HALF, c = [[X, Z], [X + st, Z], [X + st, Z + st], [X, Z + st]], hits = [];
        for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; if (h[e] < 0 !== h[f] < 0) { const t = h[e] / (h[e] - h[f]); hits.push([c[e][0] + (c[f][0] - c[e][0]) * t, c[e][1] + (c[f][1] - c[e][1]) * t]); } }
        for (let q = 0; q + 1 < hits.length; q += 2) { run(hits[q], hits[q + 1]); cap(i, j, hits[q], hits[q + 1]); cap(i, j, hits[q + 1], hits[q]); } } }
    if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    if (!this.stoneM) { const m = this.stoneM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }), U = this.U;
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=position; vO=normal;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
          varying vec3 vW,vO; uniform float uSnow; float q1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`).replace("#include <color_fragment>", `#include <color_fragment>
          float flat_=step(.6,vO.y); float s_=abs(vO.x)>abs(vO.z)?vW.z:vW.x; vec2 b_=flat_>.5?vW.xz*vec2(.9,1.25):vec2(s_*.85,vW.y*2.3); b_.x+=.5*mod(floor(b_.y),2.); vec2 f_=fract(b_); float px=fwidth(b_.x)+fwidth(b_.y), j_=smoothstep(.04+px,.0,min(min(f_.x,1.-f_.x),min(f_.y,1.-f_.y)))*clamp(1.-px*1.6,0.,1.);
          diffuseColor.rgb*=(.86+.26*q1(floor(b_)))*(1.-.45*j_); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.115,.06),(1.-flat_)*smoothstep(-.35,-1.05,vW.y)*.7);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.87,.93),uSnow*flat_*.8);`); }; }
    this.wall = new THREE.Mesh(g, this.stoneM); this.wall.receiveShadow = this.wall.castShadow = true; this.scene.add(this.wall);
    if (posts.length) { const p = new Pile().add(new THREE.CylinderGeometry(0.17, 0.21, 0.62, 8), 0x24262a, 0, 0.31, 0).add(new THREE.SphereGeometry(0.2, 8, 6), 0x24262a, 0, 0.66, 0).done(), I = this.bolls = new THREE.InstancedMesh(p, this.paint(), posts.length), M = new THREE.Matrix4(); posts.forEach(([x, z], k) => I.setMatrixAt(k, M.makeTranslation(x, TOP - 0.03, z))); I.castShadow = true; I.frustumCulled = false; this.scene.add(I); }
  }
  paint() { return this.paintM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }); }
  // a cast-iron pump with a stone trough, at a street corner every so often where people live
  standpipes(s, L) {
    const at = [], D = [[0, -1], [1, 0], [0, 1], [-1, 0]], taken = (x, z) => at.some(p => Math.hypot(p[0] - x, p[1] - z) < 46);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { if (!s.isRoad(i, j) || s.isWater(i, j) || s.gates.has(idx(i, j)) || D.filter(([a, b]) => s.isRoad(i + a, j + b)).length < 3 && hash(i, j, 41) > 0.3) continue; if (!D.some(([a, b]) => { const o = s.at(i + a, j + b); return o && o.kind === "house"; })) continue;
      const a = hash(i, j, 42) < 0.5 ? 1 : -1, b = hash(i, j, 43) < 0.5 ? 1 : -1, x = tx(i) + a * 3.45, z = tz(j) + b * 3.45; if (taken(x, z)) continue; at.push([x, z, Math.atan2(-a, -b)]); if (at.length >= 160) break; }
    if (!at.length) return; const G = 0x1f3a2e, p = new Pile().add(new THREE.CylinderGeometry(0.13, 0.17, 1.25, 8), G, 0, 0.62, 0).add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), G, 0, 0.05, 0).add(new THREE.CylinderGeometry(0.18, 0.15, 0.12, 8), G, 0, 1.3, 0).add(new THREE.SphereGeometry(0.15, 8, 5), G, 0, 1.4, 0).box(0.07, 0.07, 0.34, 0x3a3d40, 0, 0.98, 0.26).box(0.05, 0.5, 0.05, 0x3a3d40, 0.2, 1.02, -0.02)
      .box(0.7, 0.09, 0.5, 0x8b8576, 0, 0.1, 0.45).box(0.7, 0.34, 0.09, 0x979182, 0, 0.2, 0.68).box(0.09, 0.34, 0.5, 0x979182, -0.35, 0.2, 0.45).box(0.09, 0.34, 0.5, 0x979182, 0.35, 0.2, 0.45).box(0.58, 0.02, 0.38, 0x2e4a4c, 0, 0.29, 0.45).done();
    const I = this.pipes = new THREE.InstancedMesh(p, this.paint(), at.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); at.forEach(([x, z, r], k) => I.setMatrixAt(k, M.compose(new THREE.Vector3(x, L.height(x, z) - 0.06, z), Q.setFromAxisAngle(Y, r), one))); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; this.scene.add(I); this.pipeAt = at;
  }
  // the lines: down the middle of the street, rounded at the corners
  lay(s, L) {
    const P = [], NN = [], C = [], I = [], steel = new THREE.Color(0x9ba0a4), bed = new THREE.Color(0x37342f);
    for (const line of s.tramLines()) { const c = line.map(k => [tx(k % N), tz(Math.floor(k / N))]), pts = [];
      for (let k = 0; k < c.length; k++) { const a = c[k - 1], b = c[k], d = c[k + 1]; if (!a || !d || (b[0] - a[0] === d[0] - b[0] && b[1] - a[1] === d[1] - b[1])) { pts.push(b); continue; }
        const p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [(d[0] + b[0]) / 2, (d[1] + b[1]) / 2]; for (let t = 0; t <= 14; t++) { const u = t / 14, v = 1 - u; pts.push([v * v * p[0] + 2 * u * v * b[0] + u * u * q[0], v * v * p[1] + 2 * u * v * b[1] + u * u * q[1]]); } }
      // (cut fine, so the rails lie on the ground, with the length along it kept for the cars)
      const f = [], at = [0]; for (let k = 0; k + 1 < pts.length; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2)); for (let t = 0; t < m; t++) f.push([x0 + (x1 - x0) * t / m, z0 + (z1 - z0) * t / m]); } f.push(pts.at(-1)); for (let k = 1; k < f.length; k++) at.push(at[k - 1] + Math.hypot(f[k][0] - f[k - 1][0], f[k][1] - f[k - 1][1]));
      this.lines.push({ p: f, at, len: at.at(-1) }); const strip = (off, w, up, col) => { const base = P.length / 3; for (let k = 0; k < f.length; k++) { const a = f[Math.max(0, k - 1)], b = f[Math.min(f.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const e of [-w, w]) { const x = f[k][0] + nx * (off + e), z = f[k][1] + nz * (off + e); P.push(x, L.height(x, z) + up, z); NN.push(0, 1, 0); C.push(col.r, col.g, col.b); } if (k) { const q = base + k * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1); } } };
      for (const o of [-GAUGE, GAUGE]) { strip(o, 0.12, 0.09, bed); strip(o, 0.045, 0.12, steel); } }
    if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    this.rails = new THREE.Mesh(g, this.railM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.rails.receiveShadow = true; this.scene.add(this.rails); this.build();
  }
  build() {
    if (this.cars) return; const R = 0x6e1f1a, W = 0xe6dcc0, K = 0x201d1a, B = 0x7d5a34, p = new Pile(), g = new Pile();
    p.box(1.9, 0.75, 4.4, R, 0, 1.05, 0).box(1.94, 0.09, 4.44, 0xc9a552, 0, 1.45, 0).box(1.9, 0.3, 4.4, W, 0, 2.55, 0).box(1.72, 0.14, 6.3, K, 0, 0.62, 0);
    for (const x of [-0.92, 0.92]) for (let k = 0; k <= 5; k++) p.box(0.07, 0.95, 0.16, W, x, 1.95, -2.12 + k * 0.848); for (const z of [-2.16, 2.16]) for (const x of [-0.86, -0.36, 0.36, 0.86]) p.box(0.13, 0.95, 0.07, W, x, 1.95, z);
    p.box(2.06, 0.09, 6.5, 0x6b675c, 0, 2.76, 0).box(1.2, 0.26, 4.2, W, 0, 2.93, 0).box(1.34, 0.07, 4.4, 0x6b675c, 0, 3.09, 0);
    for (const e of [-1, 1]) { p.box(1.75, 0.78, 0.07, R, 0, 1.06, e * 3.1).box(1.1, 0.34, 0.03, W, 0, 1.12, e * 3.15).box(1.7, 0.07, 0.8, B, 0, 0.71, e * 2.7); for (const x of [-0.84, 0.84]) p.box(0.05, 2.0, 0.05, 0xb08a3a, x, 1.75, e * 3.08); p.box(0.16, 0.2, 0.14, 0xb08a3a, 0, 1.6, e * 3.12); }
    for (const x of [-GAUGE, GAUGE]) for (const z of [-0.95, 0.95]) p.add(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14).rotateZ(Math.PI / 2), 0x3b3a38, x, 0.42, z).add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8).rotateZ(Math.PI / 2), 0xb08a3a, x, 0.42, z);
    p.box(1.3, 0.12, 2.3, K, 0, 0.45, 0).box(0.1, 0.1, 3.9, B, 0, 1.25, 0); g.box(1.8, 0.92, 4.26, 0xffffff, 0, 1.95, 0);
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, 4); m.count = 0; m.frustumCulled = false; this.scene.add(m); return m; }; this.cars = mk(p.done(), this.paint()); this.cars.castShadow = this.cars.receiveShadow = true;
    this.glass = mk(g.done(), new THREE.MeshStandardMaterial({ color: 0x26302f, roughness: 0.15, metalness: 0.2, emissive: 0xffb45a, emissiveIntensity: 0 }));
  }
  // where a car is on its line: out and back for ever, stopping every seventy metres or so, and longer at the ends while the horses are led round
  where(l, T) {
    const n = Math.max(2, Math.round(l.len / 72)), leg = l.len / n, run = leg / 3.9, STOP = 5, END = 11, one = n * run + (n - 1) * STOP + END; let t = T % (2 * one), back = t >= one; if (back) t -= one; let d = 0, turn = 0, go = 0;
    for (let k = 0; k < n; k++) { if (t < run) { const u = t / run, e = u < 0.12 ? u * u / 0.24 : u > 0.88 ? 0.88 - (1 - u) * (1 - u) / 0.24 : u - 0.06; d = (k + e / 0.88) * leg; go = 1; break; } t -= run; d = (k + 1) * leg; if (k === n - 1) { turn = Math.min(1, t / END); break; } if (t < STOP) break; t -= STOP; }
    d = Math.min(l.len, d); return { d: back ? l.len - d : d, back, turn, go };
  }
  pose(l, d) { d = Math.max(0, Math.min(l.len, d)); let a = 0, b = l.at.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.at[m] <= d) a = m; else b = m; } const f = (d - l.at[a]) / Math.max(1e-6, l.at[b] - l.at[a]), p = l.p[a], q = l.p[b]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }
  // each frame: the cars, and what pulls and drives them. `horse` and `man` put one in the crowd
  tick(dt, horse, man, still) {
    if (!this.lines.length || !this.cars) return; if (!still) this.T += dt; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(); let n = 0; this.carAt = [];
    for (const l of this.lines) { const w = this.where(l, this.T + n * 41), lo = Math.max(CAR, Math.min(l.len - CAR, w.d)), A = this.pose(l, lo - 1.2), B = this.pose(l, lo + 1.2), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2, sg = w.back ? -1 : 1, a = Math.atan2((B[0] - A[0]) * sg, (B[1] - A[1]) * sg), y = this.land.height(x, z) + 0.12;
      M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, a), one); this.cars.setMatrixAt(n, M); this.glass.setMatrixAt(n, M); n++; this.carAt.push([x, z, w.go]);
      const e = w.turn, ph = e * e * (3 - 2 * e) * Math.PI, sn = Math.sin(a), cs = Math.cos(a), step = w.go ? w.d / 3.1 : e > 0 && e < 1 ? this.T * 0.45 : -1;
      for (const u of [-0.48, 0.48]) { const f = Math.cos(ph) * 5.1, side = Math.sin(ph) * 3.0 + u * Math.cos(ph), hx = x + sn * f + cs * side, hz = z + cs * f - sn * side; horse(hx, hz, e > 0 && e < 1 ? a + Math.PI * Math.min(1, ph / 0.6) : e >= 1 ? a + Math.PI : a, step < 0 ? -1 : step + (u > 0 ? 0.36 : 0), n * 2 + (u > 0 ? 1 : 0)); }
      const df = e > 0.5 ? -2.72 : 2.72; man(x + sn * df + cs * 0.25, y + 0.64, z + cs * df - sn * 0.25, e > 0.5 ? a + Math.PI : a, n); if (hash(n, Math.floor(this.T / 60), 3) < 0.8) man(x - sn * df - cs * 0.4, y + 0.64, z - cs * df + sn * 0.4, a + 1.3, n + 4); }
    this.cars.count = this.glass.count = n; this.cars.instanceMatrix.needsUpdate = this.glass.instanceMatrix.needsUpdate = true; this.glass.material.emissiveIntensity = this.U.uNight.value * 0.9;
  }
}
