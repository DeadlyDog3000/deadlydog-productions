// The great buildings: one of each to a town, and the town is known by them. All made here, from boxes, drums and arches.
import * as THREE from "../lib/three.module.min.js";
import { S, Builder, SLATE, STONE, CREAM, IRON } from "./shape.js";

const LIME = 0xc9c0aa, PALE = 0xdad2bd, LEAD = 0x59626b, COPPER = 0x6f9c8c, GOLD = 0xc9a544, DARK = 0x2a2623, GLASS = 0x39424a, DOOR = 0x3a2a1e;
const flat = g => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
// the top half of a disc, standing, facing +z
const half = (r, t = 0.1, n = 18) => new THREE.CylinderGeometry(r, r, t, n, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
// a round-headed opening on a wall facing +z (or, turned, any other way): its glass or its dark, in a frame
function arch(b, x, y, z, w, h, { col = GLASS, surf = S.glass, frame = PALE, ry = 0, deep = 0.1 } = {}) {
  const r = w / 2, s = Math.sin(ry), c = Math.cos(ry), at = (u, d) => [x + u * c + d * s, z - u * s + d * c];
  { const [px, pz] = at(0, 0); b.box(w + 0.3, h - r + 0.15, deep, frame, S.stone, px, y - 0.15, pz, ry); b.add(half(r + 0.15, deep), frame, S.stone, px, y + h - r, pz, ry); }
  { const [px, pz] = at(0, 0.05); b.box(w, h - r, deep, col, surf, px, y, pz, ry); b.add(half(r, deep), col, surf, px, y + h - r, pz, ry); }
}
function column(b, x, y, z, h, r = 0.34, col = PALE) { b.box(r * 2.7, 0.3, r * 2.7, col, S.stone, x, y, z); b.cyl(r, r * 0.86, h - 0.6, col, S.stone, x, y + 0.3, z, 10); b.box(r * 2.8, 0.3, r * 2.8, col, S.stone, x, y + h - 0.3, z); }
// a roof that leans in on all four sides to a flat or a ridge: the French kind
function mansard(b, w, d, h, x, y, z, col = LEAD, k = 0.72) { b.add(flat(new THREE.CylinderGeometry(0.7071 * k, 0.7071, h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d).translate(0, h / 2, 0)), col, S.roof, x, y, z); b.box(w * k + 0.2, 0.14, d * k + 0.2, col, S.stone, x, y + h, z); }
const spire = (b, r, h, x, y, z, col = LEAD, n = 8) => b.add(flat(new THREE.ConeGeometry(r, h, n).rotateY(Math.PI / n).translate(0, h / 2, 0)), col, S.roof, x, y, z);
const dome = (b, r, x, y, z, col = COPPER, sy = 1) => b.add(new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1), col, S.roof, x, y, z);
// a figure in stone or gilt, for a roof line
function figure(b, x, y, z, s = 1, col = PALE) { b.box(0.5 * s, 0.3 * s, 0.5 * s, col, S.stone, x, y, z); b.cyl(0.2 * s, 0.14 * s, 1.1 * s, col, S.stone, x, y + 0.3 * s, z, 7); b.ball(0.17 * s, col, S.stone, x, y + 1.56 * s, z); b.box(0.62 * s, 0.14 * s, 0.16 * s, col, S.stone, x, y + 1.1 * s, z); }
// what one builder has made, set down turned and moved in another
function place(b, c, x, z, ry = 0, y = 0) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); for (const p of c.parts) { p.applyMatrix4(m); b.parts.push(p); } for (const e of c.smoke) { const v = new THREE.Vector3(e[0], e[1], e[2]).applyMatrix4(m); b.smoke.push([v.x, v.y, v.z, e[3]]); } }
// a long front facing +z: a ground floor, tall windows over it, a cornice
function front(L, H, D, { wall = LIME, bays = Math.round(L / 2.6), trim = PALE, floors = 3, back = true, door = false } = {}) {
  const b = new Builder(), fh = (H - 1) / floors; b.box(L, H, D, wall, S.stone); b.box(L + 0.2, 0.9, D + 0.2, STONE, S.stone); b.box(L + 0.4, 0.4, D + 0.5, trim, S.stone, 0, H - 0.4, 0);
  for (let f = 0; f < floors; f++) { const y = 1.2 + f * fh, wh = fh * (f === 1 ? 0.7 : 0.56); if (f) b.box(L + 0.14, 0.16, D + 0.14, trim, S.stone, 0, y - 0.45, 0);
    b.windows(bays, L - L / bays, y, D / 2, { ww: 0.95, wh, frame: trim, lintel: f === 1 ? trim : null }); if (back) b.windows(bays, L - L / bays, y, -D / 2, { ww: 0.95, wh, frame: trim, face: -1 }); }
  if (door) { arch(b, 0, 0.9, D / 2 + 0.03, 2.2, 3.6, { col: DOOR, surf: S.wood, frame: trim }); }
  return b;
}

// ---- the cathedral: two towers to the street, a rose between them, the long roof behind
function cathedral() {
  const b = new Builder(), W = LIME, nw = 9, nh = 15, z0 = -15, z1 = 13;
  b.box(22.6, 0.5, 38.6, STONE, S.stone, 0, 0, -0.5); for (let k = 0; k < 3; k++) b.box(12 - k * 1.2, 0.22, 1.2, PALE, S.stone, 0, 0.5 + k * 0.22, 19.4 - k * 0.5);
  b.box(nw, nh, z1 - z0, W, S.stone, 0, 0.5, (z0 + z1) / 2); b.roof(z1 - z0, nw, 6, LEAD, S.roof, 0, nh + 0.5, (z0 + z1) / 2, { ry: Math.PI / 2, over: 0.3, gable: W, gsurf: S.stone });
  for (const s of [-1, 1]) {
    b.box(4.4, 7, z1 - z0, W, S.stone, s * 6.7, 0.5, (z0 + z1) / 2); b.add(new THREE.BoxGeometry(4.9, 0.2, z1 - z0 + 0.4), LEAD, S.roof, s * 6.8, 8.3, (z0 + z1) / 2, 0, 0, -s * 0.36);
    for (let k = 0; k < 7; k++) { const z = z0 + 2 + k * 4;        // every bay: a buttress with its pinnacle, a flyer up to the wall, two pointed windows
      b.box(0.9, 9.5, 1.5, W, S.stone, s * 9.3, 0.5, z); spire(b, 0.55, 2.2, s * 9.3, 10, z, PALE, 4); b.add(new THREE.BoxGeometry(5.4, 0.45, 0.6), W, S.stone, s * 6.7, 10.7, z, 0, 0, -s * 0.62);
      for (const [x, y, h, w, ry] of [[s * 8.93, 2, 3.4, 1.1, s * Math.PI / 2], [s * 4.53, 9.6, 4, 1.2, s * Math.PI / 2]]) { b.box(0.1, h, w, GLASS, S.glass, x, y, z + 2); b.add(new THREE.BoxGeometry(0.1, w * 0.71, w * 0.71), GLASS, S.glass, x, y + h, z + 2, 0, Math.PI / 4); }
    }
  }
  // the crossing and its arms, and the slender spire over them
  b.box(22, nh, 7.4, W, S.stone, 0, 0.5, -6); b.roof(22, 7.4, 6, LEAD, S.roof, 0, nh + 0.5, -6, { over: 0.3, gable: W, gsurf: S.stone });
  for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(2.2, 2.2, 0.12, 20).rotateZ(Math.PI / 2), 0x2f4a66, S.glass, s * 11.05, 11.5, -6); b.add(new THREE.CylinderGeometry(2.5, 2.5, 0.1, 20).rotateZ(Math.PI / 2), PALE, S.stone, s * 11.0, 11.5, -6); arch(b, s * 11.02, 0.6, -6, 2, 4.4, { col: DOOR, surf: S.wood, ry: s * Math.PI / 2 }); for (const q of [-1, 1]) { b.box(1.1, 19, 1.1, W, S.stone, s * 10.6, 0.5, -6 + q * 3.4); spire(b, 0.8, 3.4, s * 10.6, 19.5, -6 + q * 3.4, PALE, 4); } }
  b.box(1.6, 3, 1.6, LEAD, S.roof, 0, nh + 5.6, -6); spire(b, 1.15, 15, 0, nh + 8.6, -6, LEAD, 8); b.box(0.08, 1.6, 0.08, GOLD, S.plain, 0, nh + 23.4, -6); b.box(0.7, 0.08, 0.08, GOLD, S.plain, 0, nh + 24.3, -6);
  // the round east end
  b.add(flat(new THREE.CylinderGeometry(4.5, 4.5, nh, 10).translate(0, nh / 2, 0)), W, S.stone, 0, 0.5, z0); spire(b, 4.9, 6.4, 0, nh + 0.5, z0, LEAD, 10); for (let k = 0; k < 5; k++) { const a = Math.PI * (k + 0.5) / 5, x = Math.cos(a) * 4.5, z = z0 + Math.sin(a) * -4.5; b.box(0.1, 5, 1.1, GLASS, S.glass, x * 1.01, 8, z0 + (z - z0) * 1.01, Math.atan2(x, z - z0) + Math.PI / 2); if (k) { const be = Math.PI * k / 5; b.box(0.8, 10, 1.3, W, S.stone, Math.cos(be) * 5.3, 0.5, z0 - Math.sin(be) * 5.3, be + Math.PI / 2); } }
  // the west front
  for (const s of [-1, 1]) { const x = s * 7.4, z = 15.6, T = 27;
    b.box(6.6, T, 6.6, W, S.stone, x, 0.5, z); for (const y of [9.2, 16.4, T - 0.2]) b.box(7, 0.4, 7, PALE, S.stone, x, y, z); for (const q of [-1, 1]) for (const r of [-1, 1]) { b.box(1, T + 2, 1, W, S.stone, x + q * 3.1, 0.5, z + r * 3.1); spire(b, 0.75, 4, x + q * 3.1, T + 2.5, z + r * 3.1, PALE, 4); }
    for (const [ry, dx, dz] of [[0, 0, 3.32], [Math.PI, 0, -3.32], [Math.PI / 2, 3.32, 0], [-Math.PI / 2, -3.32, 0]]) { for (const u of [-1.1, 1.1]) { const c = Math.cos(ry), sn = Math.sin(ry); b.box(1, 6, 0.1, DARK, S.plain, x + dx + u * c, 18.6, z + dz - u * sn, ry); b.add(new THREE.BoxGeometry(0.71, 0.71, 0.1), DARK, S.plain, x + dx + u * c, 24.6, z + dz - u * sn, ry, 0, Math.PI / 4); } }
    b.box(0.1, 4.6, 0.1, GLASS, S.glass, x, 11, z + 3.33); arch(b, x, 10.4, z + 3.31, 1.5, 5, {}); arch(b, x, 0.9, z + 3.34, 2.4, 5.2, { col: DOOR, surf: S.wood }); b.roof(0.5, 3.6, 2.6, PALE, S.stone, x, 6.6, z + 3.4, { ry: Math.PI / 2, over: 0, gable: PALE, gsurf: S.stone });
    spire(b, 3.5, 15.5, x, T + 0.5, z, LEAD, 8); b.box(0.08, 1.4, 0.08, GOLD, S.plain, x, T + 16, z); b.box(0.6, 0.08, 0.08, GOLD, S.plain, x, T + 16.8, z);
  }
  b.box(8.4, 22, 3, W, S.stone, 0, 0.5, 16.6); b.roof(3, 8.4, 5, LEAD, S.roof, 0, 22.5, 16.6, { ry: Math.PI / 2, over: 0.1, gable: W, gsurf: S.stone });
  b.add(new THREE.CylinderGeometry(3.3, 3.3, 0.14, 28).rotateX(Math.PI / 2), PALE, S.stone, 0, 15, 18.12); b.add(new THREE.CylinderGeometry(2.9, 2.9, 0.14, 28).rotateX(Math.PI / 2), 0x34507a, S.glass, 0, 15, 18.18); for (let k = 0; k < 8; k++) b.add(new THREE.BoxGeometry(0.12, 5.8, 0.1), PALE, S.stone, 0, 15, 18.26, 0, 0, k * Math.PI / 8); b.add(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 12).rotateX(Math.PI / 2), PALE, S.stone, 0, 15, 18.28);
  arch(b, 0, 0.9, 18.14, 3.4, 7.4, { col: DOOR, surf: S.wood }); b.roof(0.5, 5, 1.1, PALE, S.stone, 0, 8.8, 18.2, { ry: Math.PI / 2, over: 0, gable: PALE, gsurf: S.stone }); b.box(8.4, 0.2, 0.6, PALE, S.stone, 0, 10.0, 18.4); b.box(0.5, 1.6, 0.5, PALE, S.stone, 0, 10.2, 18.45); for (let k = 0; k < 7; k++) figure(b, -3.3 + k * 1.1, 10.2 + (k === 3 ? 1.6 : 0), 18.45, 0.7);
  return b.done();
}

// ---- the palace in the city: four ranges round a square court, a pavilion at every corner and a domed one over the gate
function louvre() {
  const b = new Builder(), L = 36, D = 7, H = 11.5, R = L / 2 - D / 2;
  b.box(39, 0.3, 39, 0xa9a08c, S.flags); 
  for (let k = 0; k < 4; k++) { const c = front(L - 14, H, D, { bays: 8 }); mansard(c, L - 14, D, 3, 0, H, 0, LEAD, 0.6); for (let i = 0; i < 4; i++) c.stack(2.6, LIME, -8 + i * 5.4, H + 1.6, 0, 0.8, 0.3); c.box(L - 14, 0.3, 1.2, PALE, S.stone, 0, 4.4, D / 2 + 0.6); for (let i = 0; i < 9; i++) column(c, -(L - 14) / 2 + 0.6 + i * (L - 15.2) / 8, 4.7, D / 2 + 0.3, 6.4, 0.26);
    place(b, c, Math.sin(k * Math.PI / 2) * R, Math.cos(k * Math.PI / 2) * R, k * Math.PI / 2); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * R, z = sz * R, c = front(8.4, 14.5, 8.4, { bays: 3, floors: 4, back: false }); const c2 = front(8.4, 14.5, 8.4, { bays: 3, floors: 4, back: false }); place(b, c, x, z, sz > 0 ? 0 : Math.PI); place(b, c2, x, z, sx * Math.PI / 2); mansard(b, 8.6, 8.6, 5.6, x, 14.5, z, LEAD, 0.5); for (const q of [-1, 1]) b.stack(3.4, LIME, x + q * 2.4, 17, z, 0.9, 0.3); b.box(3.2, 0.3, 0.12, GOLD, S.plain, x, 20.2, z); }
  // the pavilion over the gate, with its square dome and its clock
  { const z = R, c = front(9.6, 17, 9, { bays: 3, floors: 4, back: false }); place(b, c, 0, z, 0); const c2 = front(9.6, 17, 9, { bays: 3, floors: 4, back: false }); place(b, c2, 0, z, Math.PI);
    arch(b, 0, 0.5, z + 4.56, 3.6, 6.6, { col: 0x15130f, surf: S.plain }); arch(b, 0, 0.5, z - 4.56, 3.6, 6.6, { col: 0x15130f, surf: S.plain, ry: Math.PI }); for (const s of [-1, 1]) for (const u of [2.6, 3.5]) column(b, s * u, 0.5, z + 4.9, 7.4, 0.36); b.box(8.6, 0.6, 1.4, PALE, S.stone, 0, 7.9, z + 4.8);
    b.roof(1, 9.6, 2.6, PALE, S.stone, 0, 17, z + 4.3, { ry: Math.PI / 2, over: 0, gable: PALE, gsurf: S.stone }); b.add(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 20).rotateX(Math.PI / 2), 0xf0ead8, S.lamp, 0, 15.2, z + 4.6); b.box(0.06, 0.7, 0.05, IRON, S.plain, 0, 15.2, z + 4.7); b.box(0.5, 0.06, 0.05, IRON, S.plain, 0.22, 15.2, z + 4.7);
    b.add(flat(new THREE.CylinderGeometry(0.7071 * 0.34, 0.7071, 7.4, 4, 4).rotateY(Math.PI / 4).scale(8.6, 1, 8.0).translate(0, 3.7, 0)), LEAD, S.roof, 0, 17.2, z); b.box(3, 1.2, 2.8, LEAD, S.roof, 0, 24.6, z); b.box(3.4, 0.16, 3.2, GOLD, S.plain, 0, 25.8, z); for (const q of [-1, 1]) for (const r of [-1, 1]) figure(b, q * 4.6, 17.0, z + r * 4.3, 1, PALE); }
  figure(b, 0, 0.3, 0, 2.2, 0x6f7a70); b.box(2.4, 1.4, 2.4, PALE, S.stone, 0, 0.3, 0);
  return b.done();
}

// ---- the palace in the country: brick and pale stone about a marble court, gilt along the roofs
function versailles() {
  const b = new Builder(), BR = 0xb5694c, H = 10.5; b.box(55, 0.25, 31, 0xb8ad94, S.gravel, 0, 0, 0.3);
  const range = (L, D, x, z, ry, o = {}) => { const c = front(L, H, D, { wall: BR, trim: PALE, ...o }); mansard(c, L, D, 2.4, 0, H, 0, LEAD, 0.62); c.box(L * 0.62, 0.14, 0.14, GOLD, S.plain, 0, H + 2.5, D * 0.31 - 0.05); c.box(L * 0.62, 0.14, 0.14, GOLD, S.plain, 0, H + 2.5, -D * 0.31 + 0.05); for (let i = 0; i < Math.floor(L / 5); i++) c.stack(2.4, BR, -L / 2 + 2.5 + i * 5, H + 1.2, 0, 0.8, 0.3); place(b, c, x, z, ry); };
  range(16, 7, 0, -10.5, 0, { bays: 7 }); range(15, 6, -11, -3.5, Math.PI / 2, { bays: 6 }); range(15, 6, 11, -3.5, -Math.PI / 2, { bays: 6 });        // the inner court
  range(13, 6.5, -20.5, -1, 0, { bays: 5 }); range(13, 6.5, 20.5, -1, 0, { bays: 5 }); range(14, 6, -24, 8, Math.PI / 2, { bays: 5 }); range(14, 6, 24, 8, -Math.PI / 2, { bays: 5 });      // the ministers' wings, stepping out to the gate
  // the king's front: three tall windows, a balcony on columns, the clock in its pediment
  for (const x of [-2.6, 0, 2.6]) arch(b, x, 5.3, -6.96, 1.5, 3.8, {}); for (const x of [-3.9, -1.3, 1.3, 3.9]) column(b, x, 0.25, -6.3, 4.6, 0.26, 0xb89a8a); b.box(9.4, 0.3, 1.5, PALE, S.stone, 0, 4.85, -6.4); for (let k = 0; k < 9; k++) b.box(0.07, 0.8, 0.07, GOLD, S.plain, -4.4 + k * 1.1, 5.15, -5.7); b.box(9.2, 0.07, 0.07, GOLD, S.plain, 0, 5.95, -5.7);
  b.roof(0.6, 8.4, 2.2, PALE, S.stone, 0, H, -6.9, { ry: Math.PI / 2, over: 0, gable: PALE, gsurf: S.stone }); b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.14, 20).rotateX(Math.PI / 2), 0xf0ead8, S.lamp, 0, H + 0.8, -6.55); for (const s of [-1, 1]) figure(b, s * 4.6, H, -6.85, 0.9, GOLD);
  for (let u = 0; u < 8; u++) for (let v = 0; v < 6; v++) b.box(2, 0.05, 2, (u + v) % 2 ? 0xe6e0d2 : 0x35322f, S.flags, -7 + u * 2, 0.25, -6 + v * 2);        // the marble court
  // the chapel, standing high over the north wing
  b.box(7, 16, 15, PALE, S.stone, 20.5, 0.25, -9.5); b.roof(15, 7, 5.4, LEAD, S.roof, 20.5, 16.25, -9.5, { ry: Math.PI / 2, over: 0.3, gable: PALE, gsurf: S.stone }); b.box(15.2, 0.16, 0.16, GOLD, S.plain, 20.5, 21.8, -9.5, Math.PI / 2); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) arch(b, 20.5 + s * 3.52, 7, -15 + k * 3.6, 1.4, 6, { ry: s * Math.PI / 2 }); spire(b, 0.5, 4, 20.5, 21.8, -9.5, GOLD, 6);
  // the gilded railings and the gate
  for (let k = 0; k < 27; k++) { const x = -26 + k * 2; if (Math.abs(x) < 2.5) continue; b.box(0.1, 2.3, 0.1, IRON, S.plain, x, 0.25, 15.2); b.add(flat(new THREE.ConeGeometry(0.12, 0.4, 4)), GOLD, S.plain, x, 2.75, 15.2); } for (const s of [-1, 1]) { b.box(24, 0.08, 0.08, IRON, S.plain, s * 14.4, 2.1, 15.2); b.box(24, 0.08, 0.08, IRON, S.plain, s * 14.4, 0.6, 15.2); b.box(1.1, 4, 1.1, PALE, S.stone, s * 2.6, 0.25, 15.2); figure(b, s * 2.6, 4.25, 15.2, 0.8, GOLD); }
  b.box(4.2, 0.12, 0.12, GOLD, S.plain, 0, 3.7, 15.2); b.add(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16).rotateX(Math.PI / 2), GOLD, S.plain, 0, 4.4, 15.2);
  figure(b, 0, 1.75, 8, 2, 0x5f6a62); b.box(2, 1.5, 3, PALE, S.stone, 0, 0.25, 8);
  return b.done();
}

// ---- a great house: a portico between two wings, a carriage sweep before it
function estate() {
  const b = new Builder(), W = 0xddd2b6; b.box(31, 0.2, 23, 0xb9ad92, S.gravel, 0, 0, 0);
  { const c = front(15, 10.5, 9, { wall: W, bays: 7 }); place(b, c, 0, -5); } b.roof(15, 9, 3, SLATE, S.roof, 0, 10.5, -5, { hip: 0.3, over: 0.5 }); for (const x of [-5, 5]) b.stack(3, W, x, 11.4, -5, 0.9, 0.4);
  for (let k = 0; k < 6; k++) column(b, -4.5 + k * 1.8, 1.2, 1.2, 7.4, 0.36); b.box(11, 1.2, 3.4, PALE, S.stone, 0, 0, 0.6); for (let k = 0; k < 4; k++) b.box(8 - k * 0.6, 0.3, 0.5, PALE, S.stone, 0, k * 0.3, 2.9 - k * 0.45); b.box(10.6, 0.9, 2.9, PALE, S.stone, 0, 8.6, 0.6); b.roof(2.9, 10.6, 2.4, SLATE, S.roof, 0, 9.5, 0.6, { ry: Math.PI / 2, over: 0.2, gable: PALE, gsurf: S.stone }); arch(b, 0, 1.2, -0.46, 1.7, 3.6, { col: DOOR, surf: S.wood });
  for (const s of [-1, 1]) { const c = front(7, 6.8, 7, { wall: W, bays: 3, floors: 2 }); place(b, c, s * 11.8, -4); b.roof(7, 7, 2.4, SLATE, S.roof, s * 11.8, 6.8, -4, { hip: 0.5, over: 0.4 }); b.stack(2.4, W, s * 11.8, 7.6, -4, 0.8, 0.3); b.box(2.6, 4.4, 3, W, S.stone, s * 7.9, 0, -5); for (let k = 0; k < 2; k++) column(b, s * (7.3 + k * 1.2), 0.2, -3.3, 4, 0.22); b.box(2.9, 0.4, 3.6, PALE, S.stone, s * 7.9, 4.2, -4.8); }
  b.add(new THREE.CylinderGeometry(4.2, 4.2, 0.1, 28), 0x55703a, S.lawn, 0, 0.2, 7); b.cyl(1.3, 1.3, 0.5, PALE, S.stone, 0, 0.25, 7, 16); b.add(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 16), 0x4f7f90, S.pond, 0, 0.73, 7); b.cyl(0.14, 0.1, 1.2, PALE, S.stone, 0, 0.7, 7, 8);
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) { b.add(flat(new THREE.ConeGeometry(0.8, 2.6, 8).translate(0, 1.3, 0)), 0x2f4a26, S.leaf, s * (6.5 + k * 2.3), 0.2, 9.6); b.cyl(0.5, 0.5, 0.4, 0x8a5a3c, S.plain, s * (6.5 + k * 2.3), 0.2, 9.6, 8); } b.box(12.5, 1.1, 0.5, PALE, S.stone, s * 9.2, 0, 11.2); b.box(0.9, 2.4, 0.9, PALE, S.stone, s * 2.7, 0, 11.2); b.ball(0.42, PALE, S.stone, s * 2.7, 2.8, 11.2); b.box(0.5, 1.1, 22, PALE, S.stone, s * 15.3, 0, 0.2); }
  return b.done();
}

// ---- the arch: one great opening, the names of the battles, four horses on top
function gate() {
  const b = new Builder(), W = 13, D = 6, r = 2.9; b.box(15.4, 0.4, 8.6, STONE, S.stone);
  for (const s of [-1, 1]) { b.box(W / 2 - r, 10, D, PALE, S.stone, s * (r + (W / 2 - r) / 2), 0.4, 0); b.box(W / 2 - r + 0.4, 1.6, D + 2.4, LIME, S.stone, s * (r + (W / 2 - r) / 2), 0.4, 0);
    for (const f of [-1, 1]) { column(b, s * 4.2, 2, f * (D / 2 + 0.4), 6.4, 0.32); column(b, s * 5.7, 2, f * (D / 2 + 0.4), 6.4, 0.32); b.box(2.6, 2.4, 0.12, LIME, S.stone, s * 4.95, 3.4, f * (D / 2 + 0.03)); figure(b, s * 4.95, 2, f * (D / 2 + 0.75), 1.3, LIME); b.box(3, 0.5, 1.2, PALE, S.stone, s * 4.95, 8.4, f * (D / 2 + 0.3)); } }
  { const sh = new THREE.Shape(); sh.moveTo(-r, 0); sh.lineTo(-r, r + 0.05); sh.lineTo(r, r + 0.05); sh.lineTo(r, 0); sh.absarc(0, 0, r, 0, Math.PI, false); b.add(flat(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -D / 2)), PALE, S.stone, 0, 7.4, 0); }
  b.box(W + 0.6, 0.6, D + 0.6, LIME, S.stone, 0, 10.4, 0); b.box(W, 3.2, D, PALE, S.stone, 0, 11, 0); for (const f of [-1, 1]) { b.box(8, 1.7, 0.1, LIME, S.stone, 0, 11.8, f * (D / 2 + 0.03)); for (let k = 0; k < 6; k++) b.box(0.9, 0.1, 0.06, 0x8a826e, S.plain, -2.9 + k * 1.16, 12.6, f * (D / 2 + 0.09)); } b.box(W + 0.8, 0.5, D + 0.8, LIME, S.stone, 0, 14.2, 0);
  b.box(4.6, 0.7, 3, PALE, S.stone, 0, 14.7, 0); for (let k = 0; k < 4; k++) { const x = -1.5 + k; b.box(0.34, 0.8, 1.5, 0x5f6f66, S.plain, x, 16.1, 0.6); b.box(0.26, 0.7, 0.3, 0x5f6f66, S.plain, x, 16.7, 1.4, 0); for (const z of [0.1, 1.2]) b.box(0.12, 0.8, 0.12, 0x5f6f66, S.plain, x, 15.4, z); } b.box(2.6, 0.9, 1.3, 0x5f6f66, S.plain, 0, 15.4, -1.1); figure(b, 0, 16.3, -1.1, 1.1, 0x5f6f66);
  return b.done();
}

// ---- the glass hall: iron and glass, a barrel vault the length of it and another across
function crystal() {
  const b = new Builder(), G0 = 0x9fc2c4, FR = 0xdfe6e2, L = 37, vault = (r, len, x, y, z, ry) => { b.add(new THREE.CylinderGeometry(r, r, len, 22, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), G0, S.glass, x, y, z, ry); for (let k = 0; k <= Math.round(len / 3); k++) b.add(new THREE.TorusGeometry(r + 0.03, 0.09, 4, 16, Math.PI).rotateY(Math.PI / 2), FR, S.plain, x + (ry ? 0 : -len / 2 + k * len / Math.round(len / 3)), y, z + (ry ? -len / 2 + k * len / Math.round(len / 3) : 0), ry); };
  b.box(39, 0.6, 23, STONE, S.stone); 
  for (const [w, d, h, y] of [[L, 21, 5, 0.6], [L, 14, 4.4, 5.6]]) { b.box(w, h, d, G0, S.glass, 0, y, 0); b.box(w + 0.3, 0.3, d + 0.3, FR, S.plain, 0, y + h - 0.15, 0); for (let k = 0; k <= 14; k++) for (const f of [-1, 1]) b.box(0.16, h, 0.16, FR, S.plain, -w / 2 + k * w / 14, y, f * d / 2); for (let k = 0; k <= 6; k++) for (const f of [-1, 1]) b.box(0.16, h, 0.16, FR, S.plain, f * w / 2, y, -d / 2 + k * d / 6); for (const f of [-1, 1]) { b.box(w, 0.12, 0.12, FR, S.plain, 0, y + h * 0.5, f * d / 2); b.box(0.12, 0.12, d, FR, S.plain, f * w / 2, y + h * 0.5, 0); } }
  vault(4.6, L, 0, 10, 0, 0); vault(6.4, 21.4, 0, 10, 0, Math.PI / 2);
  for (const f of [-1, 1]) { b.add(half(6.4, 0.1, 22), G0, S.glass, 0, 10, f * 10.7, f > 0 ? 0 : Math.PI); for (let k = 1; k < 8; k++) b.add(new THREE.BoxGeometry(0.1, 6.3, 0.14).translate(0, 3.15, 0), FR, S.plain, 0, 10, f * 10.78, 0, 0, -Math.PI / 2 + k * Math.PI / 8); b.add(new THREE.TorusGeometry(3.2, 0.08, 4, 14, Math.PI), FR, S.plain, 0, 10, f * 10.78); b.box(13, 0.3, 0.3, FR, S.plain, 0, 9.85, f * 10.7);
    b.add(half(4.6, 0.1, 18).rotateY(Math.PI / 2), G0, S.glass, f * L / 2, 10, 0); for (let k = 1; k < 6; k++) b.add(new THREE.BoxGeometry(0.14, 4.5, 0.1).translate(0, 2.25, 0), FR, S.plain, f * (L / 2 + 0.06), 10, 0, Math.PI / 2, 0, -Math.PI / 2 + k * Math.PI / 6); }
  arch(b, 0, 0.6, 10.56, 3.4, 5, { col: 0x23302f, surf: S.glass, frame: FR }); for (const x of [-12, 0, 12]) { b.box(0.07, 3.4, 0.07, FR, S.plain, x, 14.6 + (x ? 0 : 1.8), 0); b.box(1.5, 0.8, 0.04, x ? 0xa3301c : 0x1f3a66, S.cloth, x + 0.78, 17.1 + (x ? 0 : 1.8), 0); }
  return b.done();
}

// ---- the opera: an arcade and a loggia to the street, a green dome over the house, the high gable of the stage behind
function opera() {
  const b = new Builder(), W = PALE; b.box(23, 0.6, 31, STONE, S.stone); for (let k = 0; k < 3; k++) b.box(19 - k, 0.2, 1, PALE, S.stone, 0, 0.6 + k * 0.2, 15 - k * 0.4);
  b.box(19, 13, 7, W, S.stone, 0, 0.6, 10); for (let k = 0; k < 7; k++) { const x = -7.2 + k * 2.4; arch(b, x, 1.2, 13.53, 1.6, 3.6, { col: 0x1b1814, surf: S.plain }); b.box(1.5, 3.4, 0.1, GLASS, S.glass, x, 7, 13.56); b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12).rotateX(Math.PI / 2), GOLD, S.plain, x, 11.4, 13.56); }
  for (let k = 0; k < 8; k++) { const x = -8.4 + k * 2.4; column(b, x - 0.28, 6, 13.9, 6.2, 0.2, 0xd9c7b2); column(b, x + 0.28, 6, 13.9, 6.2, 0.2, 0xd9c7b2); } b.box(19.6, 0.4, 1.6, W, S.stone, 0, 5.7, 13.8); for (let k = 0; k < 20; k++) b.box(0.1, 0.7, 0.1, W, S.stone, -9.5 + k, 6.1, 14.5); b.box(19.4, 0.1, 0.16, W, S.stone, 0, 6.8, 14.5);
  b.box(19.8, 0.7, 7.8, W, S.stone, 0, 12.2, 10); b.box(19, 1.6, 7, 0xb9ae97, S.stone, 0, 12.9, 10); b.box(19.6, 0.3, 7.6, GOLD, S.plain, 0, 14.5, 10); for (const s of [-1, 1]) { b.box(3.4, 15.5, 7.6, W, S.stone, s * 8.2, 0.6, 10); b.add(half(1.9, 0.5), W, S.stone, s * 8.2, 15.9, 13.5); figure(b, s * 8.2, 17.8, 13.4, 1.7, GOLD); for (const u of [-1, 1]) figure(b, s * 8.2 + u * 1.3, 16.1, 13.5, 0.9, GOLD); }
  // the house and its dome
  b.add(flat(new THREE.CylinderGeometry(8.4, 8.4, 14.5, 16).translate(0, 7.25, 0)), W, S.stone, 0, 0.6, 1.5); b.add(new THREE.CylinderGeometry(8.7, 8.7, 0.5, 24), W, S.stone, 0, 15.2, 1.5); dome(b, 8.2, 0, 15.4, 1.5, COPPER, 0.5); b.cyl(1.2, 1, 1.4, COPPER, S.roof, 0, 19.4, 1.5, 12); b.cyl(0.9, 0.9, 0.16, GOLD, S.plain, 0, 20.8, 1.5, 12); b.box(0.12, 1.3, 0.12, GOLD, S.plain, 0, 20.9, 1.5);
  for (const s of [-1, 1]) { b.add(flat(new THREE.CylinderGeometry(3, 3, 9, 12).translate(0, 4.5, 0)), W, S.stone, s * 9.2, 0.6, 1.5); dome(b, 3.1, s * 9.2, 9.6, 1.5, COPPER, 0.6); for (const e of [-1, 1]) arch(b, s * (9.2 + 2.95 * Math.cos(0.2618)), 2, 1.5 + e * 2.95 * Math.sin(0.2618), 0.8, 4.6, { ry: s * Math.PI / 2 - s * e * 0.2618 }); }
  // the stage: higher than everything, with a gable to the front and a figure on its point
  b.box(18, 20, 10, W, S.stone, 0, 0.6, -9); b.roof(10, 18, 4.6, COPPER, S.roof, 0, 20.6, -9, { over: 0.3, gable: W, gsurf: S.stone, ry: Math.PI / 2 }); figure(b, 0, 25.3, -4.2, 1.8, GOLD); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) arch(b, s * 9.02, 3 + (k % 2) * 8, -12 + Math.floor(k / 2) * 6, 1.4, 4.4, { ry: s * Math.PI / 2 }); b.box(20, 6, 3, W, S.stone, 0, 0.6, -14);
  return b.done();
}

// ---- the terminus: pale stone, three great arched windows between coupled columns, the clock and its gods on the cornice; the iron shed behind, over the line
function terminus() {
  const b = new Builder(), W = 0xd0c7b2, H = 12.5;
  b.box(27, H, 8.4, W, S.stone, 0, 0, 1.6); b.box(27.4, 1.3, 8.8, STONE, S.stone, 0, 0, 1.6); b.box(27.8, 0.7, 9.4, PALE, S.stone, 0, H - 0.3, 1.6); b.box(27, 1.9, 8.4, W, S.stone, 0, H + 0.4, 1.6); b.box(27.6, 0.4, 9, PALE, S.stone, 0, H + 2.3, 1.6); b.roof(26, 7.4, 1.6, COPPER, S.roof, 0, H + 2.7, 1.6, { hip: 0.2, over: 0 });
  for (const x of [-7.2, 0, 7.2]) { arch(b, x, 2.4, 5.83, 4.6, 8.6, { col: 0x4a5a60, frame: PALE }); for (const u of [-1.15, 0, 1.15]) b.box(0.1, 6.3, 0.08, 0x2c3436, S.plain, x + u, 2.4, 5.95); for (const y of [4.4, 6.5, 8.6]) b.box(4.5, 0.1, 0.08, 0x2c3436, S.plain, x, y, 5.95); b.box(3.2, 2.4, 0.2, 0x2a3530, S.wood, x, 0, 5.9); b.box(4.2, 0.25, 1.4, 0x3a4a44, S.plain, x, 2.5, 6.5); }
  for (const x of [-11.7, -10.6, -4.15, -3.05, 3.05, 4.15, 10.6, 11.7]) { b.box(1.4, 1.3, 1.4, STONE, S.stone, x, 0, 6.35); column(b, x, 1.3, 6.35, H - 1.9, 0.44, PALE); } b.box(27.6, 0.6, 1.5, PALE, S.stone, 0, H - 0.9, 6.3);
  for (const x of [-12.6, 12.6]) { b.box(1.6, 3, 0.1, GLASS, S.glass, x, 2.6, 5.84); b.box(1.6, 2.2, 0.1, GLASS, S.glass, x, 7.6, 5.84); }
  // the clock, and the three over it
  b.box(10.2, 0.5, 2.2, PALE, S.stone, 0, H + 2.7, 5.7); b.add(half(3.3, 1), PALE, S.stone, 0, H + 3.2, 5.4); b.add(new THREE.CylinderGeometry(1.55, 1.55, 0.2, 28).rotateX(Math.PI / 2), 0xf3ecd6, S.lamp, 0, H + 4.4, 5.95); b.add(new THREE.TorusGeometry(1.6, 0.1, 6, 28), GOLD, S.plain, 0, H + 4.4, 6.02); b.box(0.09, 1.1, 0.05, IRON, S.plain, 0, H + 4.4, 6.08); b.box(0.8, 0.09, 0.05, IRON, S.plain, 0.36, H + 4.4, 6.08);
  figure(b, 0, H + 6.3, 5.4, 2.1, PALE); b.add(new THREE.BoxGeometry(0.2, 1.5, 0.2), PALE, S.stone, 0.75, H + 9.6, 5.4, 0, 0, -0.5); for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(2.6, 0.8, 0.9), PALE, S.stone, s * 2.9, H + 3.9, 6.35, 0, 0, -s * 0.3); b.ball(0.36, PALE, S.stone, s * 2.0, H + 5, 6.35); b.add(new THREE.BoxGeometry(1.6, 0.5, 0.2), PALE, S.stone, s * 4.3, H + 3.4, 6.35, 0, 0, -s * 0.4); }
  for (const s of [-1, 1]) for (const z of [-1.6, 4.8]) { b.box(0.5, 0.9, 0.5, PALE, S.stone, s * 13, H + 2.7, z); b.ball(0.4, PALE, S.stone, s * 13, H + 3.9, z); }
  for (const s of [-1, 1]) { b.cyl(0.12, 0.09, 4, 0x2c3436, S.plain, s * 9.2, 0, 7.6, 7); for (const u of [-0.5, 0.5]) b.ball(0.3, 0xf3ecd6, S.lamp, s * 9.2 + u, 4.2, 7.6); b.ball(0.34, 0xf3ecd6, S.lamp, s * 9.2, 4.7, 7.6); }
  // platform and its glazed iron shed, over the line
  b.box(31, 1, 13, 0xa59c8a, S.stone, 0, 0, -9.0); b.box(31, 0.12, 0.5, 0xd5cdb8, S.stone, 0, 1, -15.2);
  for (let i = 0; i < 9; i++) for (const z of [-4.5, -14.4]) b.cyl(0.13, 0.11, 4.6, 0x30403a, S.plain, -14 + i * 3.5, 1, z, 7);
  b.add(new THREE.CylinderGeometry(5.6, 5.6, 31, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.62, 1), 0x8aa0a2, S.glass, 0, 5.6, -9.4); for (let i = 0; i <= 10; i++) b.add(new THREE.TorusGeometry(5.62, 0.09, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 0.62, 1), 0x30403a, S.plain, -15.5 + i * 3.1, 5.6, -9.4); for (const f of [-1, 1]) b.box(31, 0.2, 0.2, 0x30403a, S.plain, 0, 5.5, -9.4 + f * 5.6);
  return b.done();
}

// what is carried in the streets: a colour on its pike, a cross, a board on a stick
function carried() {
  const flag = (c1, c2) => { const b = new Builder(); b.cyl(0.035, 0.035, 3.3, 0x5a4630, S.wood, 0, 0, 0, 6); b.add(flat(new THREE.ConeGeometry(0.07, 0.22, 6)), GOLD, S.plain, 0, 3.4, 0); b.box(1.25, 0.5, 0.03, c1, S.cloth, 0.66, 2.75, 0); b.box(1.25, 0.5, 0.03, c2, S.cloth, 0.66, 2.25, 0); return b.done(); };
  const cross = new Builder(); cross.cyl(0.035, 0.035, 3, 0x5a4630, S.wood, 0, 0, 0, 6); cross.box(0.09, 0.8, 0.05, GOLD, S.plain, 0, 2.9, 0); cross.box(0.5, 0.09, 0.05, GOLD, S.plain, 0, 3.35, 0); cross.box(0.8, 1.1, 0.03, 0xe9e2cf, S.cloth, 0, 1.7, 0.04); cross.box(0.84, 0.08, 0.04, GOLD, S.plain, 0, 2.8, 0.04);
  const board = new Builder(); board.box(0.05, 2.5, 0.05, 0x6a553a, S.wood, 0, 0, 0); board.box(1, 0.62, 0.04, 0xe2d9c2, S.wood, 0, 2.1, 0.03); for (const y of [2.26, 2.42, 2.58]) board.box(0.7, 0.05, 0.01, 0x2a2623, S.plain, 0, y, 0.06);
  return { flag_a: flag(0xa3301c, 0xe9e2cf), flag_b: flag(0x1f3a66, 0xc9a544), cross: cross.done(), board: board.done() };
}
// somewhere to sit down and eat: three trestle tables with their benches on a patch of gravel, and dinner on them
function tables() {
  const b = new Builder(), OAKC = 0x6a5236, off = [-0.2, 0.3, -0.1]; b.add(new THREE.PlaneGeometry(6.8, 6.8).rotateX(-Math.PI / 2), 0xa08d68, S.gravel, 0, 0.06, 0);
  for (let t = 0; t < 3; t++) { const x = off[t], z = (t - 1) * 2.1; b.box(2.0, 0.07, 0.72, OAKC, S.wood, x, 0.72, z); for (const s of [-0.8, 0.8]) { b.add(new THREE.BoxGeometry(0.07, 0.74, 0.07), OAKC, S.wood, x + s, 0.37, z - 0.2, 0, 0.28); b.add(new THREE.BoxGeometry(0.07, 0.74, 0.07), OAKC, S.wood, x + s, 0.37, z + 0.2, 0, -0.28); }
    for (const f of [-0.62, 0.62]) { b.box(1.9, 0.06, 0.26, OAKC, S.wood, x, 0.42, z + f); for (const s of [-0.75, 0.75]) b.box(0.07, 0.42, 0.22, OAKC, S.wood, x + s, 0, z + f); }
    for (const [u, v] of [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.2], [0.45, 0.2]]) { b.cyl(0.11, 0.07, 0.05, 0x8a6a48, S.wood, x + u, 0.79, z + v, 8); if ((u > 0) !== (v > 0) || t === 1) b.cyl(0.045, 0.04, 0.13, 0x7d8388, S.plain, x + u + 0.2, 0.79, z + v, 7); }
    b.add(new THREE.SphereGeometry(0.13, 8, 5).scale(1.5, 0.7, 1), 0xb98a4e, S.plain, x, 0.86, z, t); b.cyl(0.06, 0.08, 0.24, 0x6b4a2c, S.plain, x - 0.75, 0.79, z, 7); }
  for (const [x, z] of [[-3, -3], [3, 3]]) { b.cyl(0.3, 0.28, 0.7, 0x6b4a2c, S.wood, x * 0.92, 0, z * 0.92, 10); b.cyl(0.31, 0.31, 0.05, 0x3a3530, S.plain, x * 0.92, 0.2, z * 0.92, 10); b.cyl(0.31, 0.31, 0.05, 0x3a3530, S.plain, x * 0.92, 0.5, z * 0.92, 10); }
  return b.done();
}
// ---- Liberty: a copper figure with a torch held up, on a granite pedestal over a star-shaped fort
function liberty() {
  const b = new Builder(), GRAN = 0xa39a89, GRAND = 0x8d8475, FORT = 0x8a8375, CU = 0x74ad98, CUD = 0x5f9684, CUL = 0x86bca8;
  // the fort: eleven points of old masonry with a walk along the top, and the lawn inside it
  { const sh = new THREE.Shape(), n = 11; for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * Math.PI * 2, r = k % 2 ? 8.5 : 11.6; k ? sh.lineTo(Math.sin(a) * r, Math.cos(a) * r) : sh.moveTo(Math.sin(a) * r, Math.cos(a) * r); } sh.closePath();
    const wall = (d, y, col, k) => b.add(flat(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(k, 1, k)), col, S.stone, 0, y, 0);
    wall(2.3, 0, FORT, 1); wall(0.3, 2.3, 0x9a9384, 1.03); wall(0.45, 2.6, FORT, 0.93); b.add(new THREE.CylinderGeometry(7.7, 7.7, 0.1, 26).translate(0, 0.05, 0), 0x6f8a4e, S.lawn, 0, 3.02, 0);
    // the sally port and the steps up through the wall, a walk of flags to the door, the flagstaff, and two old guns left on the rampart
    arch(b, 0, 0, 9.42, 2, 2.6, { col: DOOR, surf: S.wood, frame: 0xa9a292 }); b.box(2.2, 0.08, 4.2, 0xa9a292, S.flags, 0, 3.1, 5.6); for (let k = 0; k < 5; k++) b.box(3, 0.3, 0.5, 0x9a9384, S.stone, 0, k * 0.3 - 0.3, 11.6 - k * 0.45);
    b.cyl(0.09, 0.05, 9.5, 0xe6e0d0, S.wood, -5.6, 3.05, 4.6, 7); b.ball(0.1, GOLD, S.plain, -5.6, 12.6, 4.6); for (let k = 0; k < 7; k++) b.box(1.9, 0.11, 0.03, k % 2 ? 0xe9e4d6 : 0xa3301c, S.cloth, -4.6, 11.5 + k * 0.11, 4.6); b.box(0.8, 0.44, 0.04, 0x25365f, S.cloth, -5.15, 11.83, 4.6);
    for (const sx of [-1, 1]) { const x = sx * 6.2, z = -4.2; b.add(new THREE.CylinderGeometry(0.16, 0.22, 2.2, 8).rotateX(-Math.PI / 2).rotateY(-0.6 * sx), 0x2a2623, S.plain, x, 3.75, z); b.box(0.9, 0.5, 1.3, 0x4c3926, S.wood, x - sx * 0.3, 3.05, z + 0.1, -0.6 * sx); } }
  // the pedestal: a stepped base, a battered shaft with a loggia of pillars on each face, a balcony, and the plinth she stands on
  const taper = (w0, w1, h, y, col = GRAN) => b.add(flat(new THREE.CylinderGeometry(0.7071 * w1, 0.7071 * w0, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0)), col, S.stone, 0, y, 0);
  b.box(8.4, 0.7, 8.4, GRAND, S.stone, 0, 3, 0); b.box(7.6, 0.7, 7.6, GRAN, S.stone, 0, 3.7, 0); taper(7, 6.5, 2.6, 4.4, GRAND); b.box(6.9, 0.35, 6.9, 0xb3aa98, S.stone, 0, 7, 0); taper(6.1, 5.3, 6.2, 7.35); b.box(5.9, 0.4, 5.9, 0xb3aa98, S.stone, 0, 13.55, 0); b.box(6.4, 0.3, 6.4, GRAN, S.stone, 0, 13.95, 0); b.box(4.9, 1.5, 4.9, GRAN, S.stone, 0, 14.25, 0); b.box(5.3, 0.3, 5.3, 0xb3aa98, S.stone, 0, 15.75, 0);
  for (let q = 0; q < 4; q++) { const ry = q * Math.PI / 2, sn = Math.sin(ry), cs = Math.cos(ry), put = (u, d) => [sn * d + cs * u, cs * d - sn * u];
    { const [x, z] = put(0, 3.3); arch(b, x, 4.5, z, 1.5, 2.3, { col: DOOR, surf: S.wood, frame: 0xb3aa98, ry }); } { const [x, z] = put(0, 2.72); b.box(3.6, 3.5, 0.3, 0x2b2824, S.plain, x, 8.6, z, ry); }
    for (const u of [-1.5, -0.5, 0.5, 1.5]) { const [x, z] = put(u, 2.98); b.cyl(0.17, 0.15, 3.5, 0xb3aa98, S.stone, x, 8.6, z, 8); } { const [x, z] = put(0, 3.0); b.box(4.2, 0.3, 0.5, 0xb3aa98, S.stone, x, 12.1, z, ry); b.box(4.2, 0.25, 0.5, 0xb3aa98, S.stone, x, 8.35, z, ry); }
    for (const u of [-2.2, 2.2]) { const [x, z] = put(u, 3.02); b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 12).rotateX(Math.PI / 2), 0x8d8475, S.stone, x, 10.3, z, ry); }
    for (let k = -4; k <= 4; k++) { const [x, z] = put(k * 0.72, 3.12); b.box(0.08, 0.75, 0.08, IRON, S.plain, x, 14.25, z); } { const [x, z] = put(0, 3.12); b.box(6.3, 0.08, 0.08, IRON, S.plain, x, 15, z, ry); } }
  // the figure, in sheets of copper gone green: the robe in folds to the feet, the stole over the left shoulder, the tablet, the crown, the torch
  const y0 = 16.05, robe = new THREE.LatheGeometry([[1.95, 0], [1.9, 0.25], [1.62, 1.4], [1.42, 3.2], [1.3, 5], [1.22, 6.4], [1.12, 7.6], [1.0, 8.6], [0.8, 9.2]].map(([r, y]) => new THREE.Vector2(r, y)), 26);
  { const P = robe.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), a = Math.atan2(x, z), f = 1 + (0.085 * Math.sin(a * 9 + y * 0.35) + 0.04 * Math.sin(a * 17 + 1)) * Math.max(0.15, 1 - y / 9.5); P.setXYZ(k, x * f * 1.04, y, z * f * 0.86); } }
  b.add(flat(robe), CU, S.plain, 0, y0, 0); b.add(new THREE.CylinderGeometry(2.05, 2.15, 0.3, 14).translate(0, 0.15, 0), CUD, S.plain, 0, y0 - 0.05, 0);
  b.add(new THREE.SphereGeometry(1, 14, 10).scale(1.32, 0.9, 0.82), CU, S.plain, 0, y0 + 9.2, 0);                                                    // the shoulders
  b.add(flat(new THREE.TorusGeometry(1.25, 0.3, 6, 16, Math.PI * 1.1).rotateZ(-0.9).rotateY(0.25).scale(1, 1.75, 0.8)), CUL, S.plain, -0.15, y0 + 7.6, 0.12);          // the stole, shoulder to hip
  b.cyl(0.36, 0.32, 0.75, CU, S.plain, 0, y0 + 9.85, 0.05, 10); b.add(new THREE.SphereGeometry(0.6, 14, 10).scale(0.95, 1.18, 1.02), CU, S.plain, 0, y0 + 11.1, 0.08);      // neck, head
  b.add(new THREE.SphereGeometry(0.42, 10, 8).scale(1, 0.9, 0.8), CUD, S.plain, 0, y0 + 11.15, -0.5); b.add(new THREE.BoxGeometry(0.13, 0.3, 0.16), CUL, S.plain, 0, y0 + 11.02, 0.68);        // hair knotted behind, the nose
  b.add(flat(new THREE.CylinderGeometry(0.66, 0.63, 0.24, 14, 1, true, -Math.PI * 0.62, Math.PI * 1.24).translate(0, 0, 0).rotateX(-0.42)), CUL, S.plain, 0, y0 + 11.52, 0.06);          // the diadem, with its windows
  for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.44; b.add(flat(new THREE.ConeGeometry(0.1, 1.5, 4).translate(0, 0.75 + 0.6, 0).rotateZ(-a).rotateX(-0.42)), CUL, S.plain, 0, y0 + 11.22, 0.02); }
  // the right arm straight up with the torch; the left bent across with the tablet
  const limb = (r0, r1, len, rz, rx, x, y, z, col = CU) => b.add(new THREE.CylinderGeometry(r1, r0, len, 9).translate(0, len / 2, 0).rotateX(rx).rotateZ(rz), col, S.plain, x, y, z);
  limb(0.4, 0.3, 2.5, -0.2, 0.05, 1.05, y0 + 9.3, 0); limb(0.3, 0.23, 2.3, -0.04, 0.03, 1.56, y0 + 11.72, 0.12); b.ball(0.27, CU, S.plain, 1.66, y0 + 14.1, 0.18);
  b.add(new THREE.SphereGeometry(0.62, 10, 8).scale(1, 1.15, 0.9), CUL, S.plain, 1.0, y0 + 9.3, 0);           // the sleeve fallen back at the shoulder
  b.cyl(0.1, 0.13, 1.0, CUD, S.plain, 1.68, y0 + 13.7, 0.2, 8); b.cyl(0.16, 0.42, 0.42, CUD, S.plain, 1.68, y0 + 14.7, 0.2, 10); b.cyl(0.5, 0.5, 0.07, CUL, S.plain, 1.68, y0 + 15.1, 0.2, 12); for (let k = 0; k < 8; k++) b.box(0.03, 0.26, 0.03, CUD, S.plain, 1.68 + Math.sin(k * 0.785) * 0.47, y0 + 15.15, 0.2 + Math.cos(k * 0.785) * 0.47);
  b.add(new THREE.SphereGeometry(0.3, 9, 8).scale(1, 1.5, 1), GOLD, S.lamp, 1.68, y0 + 15.55, 0.2); b.add(flat(new THREE.ConeGeometry(0.22, 0.85, 6).translate(0.05, 0.42, 0).rotateZ(0.12)), GOLD, S.lamp, 1.68, y0 + 15.75, 0.2);
  limb(0.38, 0.3, 1.9, 0.35, 0.25, -1.1, y0 + 9.05, 0.05); limb(0.3, 0.24, 1.7, 2.2, -0.9, -1.72, y0 + 7.35, 0.5); b.ball(0.24, CU, S.plain, -1.2, y0 + 6.45, 1.02);
  b.add(new THREE.BoxGeometry(1.0, 1.9, 0.2).rotateX(-0.3).rotateZ(0.16).rotateY(-0.25), CUL, S.plain, -1.42, y0 + 6.75, 0.98); b.add(new THREE.BoxGeometry(1.08, 0.14, 0.26).rotateX(-0.3).rotateZ(0.16).rotateY(-0.25), CUD, S.plain, -1.57, y0 + 7.66, 0.7);
  return b.done();
}
// ---- what a long bridge is given in the age of iron: a granite tower with two pointed openings for the road, a lattice rail, hangers, cables (each one unit long, to be stretched and tilted between two points)
function spanParts() {
  const GRAN = 0x9d9280, GRAND = 0x877d6d, PALEG = 0xb1a794, DARKI = 0x2f2c29, t = new Builder();
  { const W = 4.9, sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W, 20.6); sh.lineTo(-W, 20.6); sh.closePath();
    for (const s of [-1, 1]) { const a = s * 0.75, c = s * 3.55, m = (a + c) / 2, h = new THREE.Path(); h.moveTo(a, 0); h.lineTo(a, 9.6); h.quadraticCurveTo(a, 12.6, m, 14.4); h.quadraticCurveTo(c, 12.6, c, 9.6); h.lineTo(c, 0); h.closePath(); sh.holes.push(h); }
    t.add(flat(new THREE.ExtrudeGeometry(sh, { depth: 2.7, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -1.35).rotateY(Math.PI / 2)), GRAN, S.stone, 0, 0.6, 0); }
  t.box(4.6, 3.6, 11.6, GRAND, S.stone, 0, -3, 0); t.box(4, 0.5, 11, PALEG, S.stone, 0, 0.6, 0); for (const s of [-1, 0, 1]) t.box(3.3, 9, s ? 1.7 : 1.9, GRAND, S.stone, 0, 0.6, s * 4.25);          // the caisson, the plinth, the buttresses to the springing
  t.box(2.9, 0.3, 10.1, PALEG, S.stone, 0, 9.9, 0); t.box(2.9, 0.3, 10.1, PALEG, S.stone, 0, 16.4, 0); t.box(3.1, 0.5, 10.4, PALEG, S.stone, 0, 20.7, 0); t.box(3.5, 0.4, 10.8, GRAN, S.stone, 0, 21.2, 0); t.box(3.1, 0.5, 10.3, PALEG, S.stone, 0, 21.6, 0);
  for (const s of [-1, 1]) t.box(1.5, 0.5, 0.9, DARKI, S.plain, 0, 22.1, s * 2.75);                       // the saddles the cables ride over
  const r = new Builder(); for (const s of [-1, 1]) r.add(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), DARKI, S.plain, 0, 0, s * 2.75);
  const c = new Builder(); for (const s of [-1, 1]) c.add(new THREE.CylinderGeometry(0.13, 0.13, 1, 7).rotateZ(Math.PI / 2), DARKI, S.plain, 0, 0, s * 2.75);
  const y = new Builder(); for (const s of [-1, 1]) y.add(new THREE.CylinderGeometry(0.03, 0.03, 1, 4).rotateZ(Math.PI / 2), DARKI, S.plain, 0, 0, s * 2.75);
  // a square's length of stiffening truss either side of the roadway
  const l = new Builder(); for (const s of [-1, 1]) { l.box(8, 0.12, 0.12, DARKI, S.plain, 0, 0, s * 2.95); l.box(8, 0.12, 0.12, DARKI, S.plain, 0, 1.25, s * 2.95); for (let k = 0; k < 4; k++) for (const q of [-1, 1]) l.add(new THREE.BoxGeometry(2.36, 0.07, 0.07).rotateZ(q * 0.56), DARKI, S.plain, -3 + k * 2, 0.68, s * 2.95); for (let k = 0; k <= 4; k++) l.box(0.09, 1.25, 0.09, DARKI, S.plain, -4 + k * 2, 0.06, s * 2.95); }
  return { span_tower: t.done(), span_rod: r.done(), span_cable: c.done(), span_stay: y.done(), span_rail: l.done() };
}
export const WONDERS = ["cathedral", "louvre", "versailles", "estate", "arch", "crystal", "opera", "liberty"];
export const wonderShapes = () => ({ cathedral: cathedral(), louvre: louvre(), versailles: versailles(), estate: estate(), arch: gate(), crystal: crystal(), opera: opera(), station: terminus(), tables: tables(), liberty: liberty(), ...spanParts(), ...carried() });
