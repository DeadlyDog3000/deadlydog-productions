// What people hang on a building and stand against it: trade signs, arms over the door, date stones,
// wall anchors, vines, benches, water butts. Each is a small shape of its own, so a town of them costs
// a draw apiece, and each takes three colours from the building it is on (see `tints` in world.js):
// cloth is painted with the third, plaster with the first, thatch with the second.
import * as THREE from "../lib/three.module.min.js";
import { Builder, S, OAK, IRON, STONE } from "./shape.js";
import { CELL as C, dims, storey, edges, defaultPlan } from "./plan.js";
import { BASE } from "./raise.js";
import { hash } from "./land.js";

const GOLD = 0xb08a45, PEWTER = 0x9a9d9c, A = 0x2f4a3a, Bc = 0xd9cfb4, Cc = 0xb08a45, PI = Math.PI;
const ring = (r, t, arc = PI * 2) => new THREE.TorusGeometry(r, t, 6, 16, arc).rotateY(PI / 2);      // a ring seen from along the street
const disc = (r, th, n = 14) => new THREE.CylinderGeometry(r, r, th, n).rotateZ(PI / 2);               // a disc seen from along the street
const flat = (r, th, n = 14) => new THREE.CylinderGeometry(r, r, th, n).rotateX(PI / 2);               // a disc flat on the wall
const slab = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const make = f => { const b = new Builder(); f(b); return b.done(); };
// the iron a sign hangs from: a bar out from the wall, a stay under it, two links
const bar = (b, links = true) => { b.box(0.05, 0.05, 1.05, IRON, S.plain, 0, 0, 0.52); b.add(slab(0.04, 0.04, 0.62), IRON, S.plain, 0, -0.2, 0.28, 0, 0.72); b.add(ring(0.09, 0.018), IRON, S.plain, 0, 0.1, 0.9); if (links) for (const z of [0.4, 0.84]) b.box(0.02, 0.3, 0.02, IRON, S.plain, 0, -0.3, z); };
const E = [0, -0.62, 0.62];                                // where the thing itself hangs

export function decorShapes() {
  const o = {}, sign = (name, f) => { o["d_" + name] = make(b => { bar(b); f(b, ...E); }); }, wall = (name, f) => { o["d_" + name] = make(f); };
  // ---- signs that hang over the street
  sign("board", (b, x, y, z) => { b.box(0.07, 0.7, 0.84, 0x2b2420, S.plain, x, y - 0.38, z); b.box(0.1, 0.56, 0.7, A, S.cloth, x, y - 0.31, z); b.add(disc(0.18, 0.12), Cc, S.thatch, x, y - 0.03, z); });
  sign("oval", (b, x, y, z) => { b.add(disc(0.4, 0.07, 18).scale(1, 0.78, 1.1), 0x2b2420, S.plain, x, y, z); b.add(disc(0.34, 0.1, 18).scale(1, 0.78, 1.1), Bc, S.plaster, x, y, z); b.add(slab(0.12, 0.3, 0.3).rotateX(PI / 4), A, S.cloth, x, y, z); });
  sign("banner", (b, x, y, z) => { b.box(0.05, 0.66, 0.6, A, S.cloth, x, y - 0.3, z); b.box(0.06, 0.12, 0.6, Bc, S.plaster, x, y + 0.02, z); b.add(slab(0.05, 0.3, 0.3).rotateX(PI / 4), A, S.cloth, x, y - 0.3, z); });
  sign("boot", (b, x, y, z) => { b.box(0.09, 0.5, 0.24, A, S.cloth, x, y - 0.2, z - 0.1); b.box(0.09, 0.19, 0.52, A, S.cloth, x, y - 0.34, z + 0.04); b.box(0.1, 0.07, 0.56, 0x2b2420, S.plain, x, y - 0.4, z + 0.04); b.box(0.1, 0.08, 0.26, Bc, S.plaster, x, y + 0.26, z - 0.1); });
  sign("pretzel", (b, x, y, z) => { for (const s of [-1, 1]) b.add(ring(0.15, 0.045), 0xa8743a, S.plain, x, y + 0.02, z + s * 0.14); b.add(ring(0.19, 0.045, PI), 0xa8743a, S.plain, x, y - 0.1, z, 0, PI); });
  sign("key", (b, x, y, z) => { b.add(ring(0.14, 0.04), GOLD, S.plain, x, y + 0.2, z); b.box(0.06, 0.52, 0.07, GOLD, S.plain, x, y - 0.44, z); for (const q of [0, 0.14]) b.box(0.06, 0.07, 0.18, GOLD, S.plain, x, y - 0.42 + q, z + 0.1); });
  sign("barrel", (b, x, y, z) => { b.add(new THREE.CylinderGeometry(0.2, 0.25, 0.3, 12).rotateX(PI / 2), 0x7a5a3a, S.wood, x, y, z + 0.15); b.add(new THREE.CylinderGeometry(0.25, 0.2, 0.3, 12).rotateX(PI / 2), 0x7a5a3a, S.wood, x, y, z - 0.15); for (const q of [-0.2, 0.2]) b.add(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 12).rotateX(PI / 2), IRON, S.plain, x, y, z + q); });
  sign("shears", (b, x, y, z) => { for (const s of [-1, 1]) { b.add(slab(0.04, 0.62, 0.08), PEWTER, S.plain, x, y - 0.05, z, 0, s * 0.3); b.add(ring(0.09, 0.025), IRON, S.plain, x, y - 0.42, z + s * 0.16); } });
  sign("fish", (b, x, y, z) => { b.add(new THREE.SphereGeometry(0.2, 10, 8).scale(0.3, 0.85, 1.9), 0x8fa1a8, S.plain, x, y, z + 0.06); b.add(new THREE.ConeGeometry(0.2, 0.3, 4).rotateX(PI / 2).scale(0.3, 1, 1), 0x8fa1a8, S.plain, x, y, z - 0.42); b.add(new THREE.SphereGeometry(0.03, 6, 5), IRON, S.plain, x + 0.05, y + 0.05, z + 0.3); });
  sign("horseshoe", (b, x, y, z) => { b.add(ring(0.24, 0.05, PI * 1.45), IRON, S.plain, x, y - 0.02, z, 0, -PI * 0.225 + PI); });
  sign("tankard", (b, x, y, z) => { b.cyl(0.19, 0.16, 0.42, PEWTER, S.plain, x, y - 0.24, z, 12); b.cyl(0.17, 0.17, 0.08, 0xe9e2cf, S.plain, x, y + 0.18, z, 12); b.add(ring(0.12, 0.03), PEWTER, S.plain, x, y - 0.04, z + 0.24); });
  sign("wreath", (b, x, y, z) => { b.add(ring(0.25, 0.08), 0x3f6a38, S.leaf, x, y, z); b.box(0.06, 0.22, 0.12, 0x9c2a22, S.cloth, x, y - 0.42, z); });
  sign("sun", (b, x, y, z) => { b.add(disc(0.2, 0.08), GOLD, S.plain, x, y, z); for (let i = 0; i < 8; i++) b.add(slab(0.05, 0.2, 0.06).translate(0, 0.32, 0), GOLD, S.plain, x, y, z, 0, i * PI / 4); });
  sign("star", (b, x, y, z) => { for (let i = 0; i < 3; i++) b.add(slab(0.07, 0.72, 0.13), GOLD, S.plain, x, y, z, 0, i * PI / 3); });
  sign("crown", (b, x, y, z) => { b.add(disc(0.01, 0.01), GOLD, S.plain, x, y, z); b.box(0.09, 0.2, 0.62, GOLD, S.plain, x, y - 0.22, z); for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(0.075, 0.26, 4).scale(0.6, 1, 1), GOLD, S.plain, x, y + 0.1, z - 0.26 + i * 0.13); b.box(0.1, 0.06, 0.64, A, S.cloth, x, y - 0.16, z); });
  sign("anchor", (b, x, y, z) => { b.box(0.06, 0.66, 0.07, IRON, S.plain, x, y - 0.3, z); b.box(0.06, 0.06, 0.36, IRON, S.plain, x, y + 0.2, z); b.add(ring(0.24, 0.04, PI), IRON, S.plain, x, y - 0.1, z, 0, PI); b.add(ring(0.07, 0.022), IRON, S.plain, x, y + 0.42, z); });
  sign("bell", (b, x, y, z) => { b.cyl(0.24, 0.1, 0.34, GOLD, S.plain, x, y - 0.14, z, 12); b.ball(0.07, GOLD, S.plain, x, y - 0.18, z); b.cyl(0.06, 0.06, 0.08, GOLD, S.plain, x, y + 0.2, z, 8); });
  sign("wheel", (b, x, y, z) => { b.add(ring(0.28, 0.04), 0x7a5a3a, S.wood, x, y, z); for (let i = 0; i < 4; i++) b.add(slab(0.04, 0.56, 0.045), 0x7a5a3a, S.wood, x, y, z, 0, i * PI / 4); b.add(disc(0.07, 0.1), IRON, S.plain, x, y, z); });
  sign("hat", (b, x, y, z) => { b.cyl(0.17, 0.15, 0.2, 0x1e1c1c, S.plain, x, y - 0.06, z, 12); b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 3), 0x1e1c1c, S.plain, x, y - 0.06, z); b.cyl(0.175, 0.175, 0.05, A, S.cloth, x, y - 0.04, z, 12); });
  sign("grapes", (b, x, y, z) => { let n = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= 3 - r; i++) b.ball(0.085, 0x5a3a6a, S.plain, x + (n++ % 2 ? 0.04 : -0.04), y + 0.12 - r * 0.14, z + (i - (3 - r) / 2) * 0.15); b.add(slab(0.03, 0.2, 0.24), 0x3f6a38, S.leaf, x, y + 0.26, z + 0.06, 0, 0.5); });
  sign("candles", (b, x, y, z) => { for (const q of [-0.14, 0, 0.14]) { b.cyl(0.045, 0.045, 0.46 - Math.abs(q), 0xe9e2cf, S.plain, x, y - 0.4, z + q, 8); b.box(0.012, 0.1, 0.012, IRON, S.plain, x, y + 0.06 - Math.abs(q), z + q); } b.box(0.05, 0.04, 0.44, 0x7a5a3a, S.wood, x, y + 0.14, z); });
  sign("mortar", (b, x, y, z) => { b.cyl(0.13, 0.22, 0.3, GOLD, S.plain, x, y - 0.3, z, 12); b.cyl(0.15, 0.13, 0.06, GOLD, S.plain, x, y - 0.36, z, 12); b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), GOLD, S.plain, x, y + 0.08, z + 0.08, 0, 0.4); });
  sign("hammers", (b, x, y, z) => { for (const s of [-1, 1]) { b.add(slab(0.05, 0.7, 0.06), 0x7a5a3a, S.wood, x, y - 0.05, z, 0, s * 0.6); b.add(slab(0.09, 0.14, 0.26).translate(0, 0.3, 0), IRON, S.plain, x, y - 0.05, z, 0, s * 0.6); } });
  sign("book", (b, x, y, z) => { for (const s of [-1, 1]) { b.add(slab(0.07, 0.5, 0.36).translate(0, 0, s * 0.18), A, S.cloth, x, y, z, 0, s * 0.12); b.add(slab(0.08, 0.42, 0.28).translate(0, 0, s * 0.18), 0xe9e2cf, S.plain, x, y, z, 0, s * 0.12); } });
  sign("specs", (b, x, y, z) => { for (const s of [-1, 1]) { b.add(ring(0.15, 0.03), GOLD, S.plain, x, y, z + s * 0.2); b.add(disc(0.13, 0.02), 0x39424a, S.glass, x, y, z + s * 0.2); } b.box(0.04, 0.04, 0.12, GOLD, S.plain, x, y + 0.04, z); });
  sign("balls", (b, x, y, z) => { for (const [dy, dz] of [[0.16, 0], [-0.12, -0.18], [-0.12, 0.18]]) { b.ball(0.13, GOLD, S.plain, x, y + dy, z + dz); b.box(0.02, 0.5 - dy, 0.02, IRON, S.plain, x, y + dy + 0.1, z + dz); } });
  // ---- arms and house marks, flat on the wall. Eight ways of dividing the shield, and what is charged on it.
  const shield = (b, s = 1) => { b.add(slab(0.62, 0.42, 0.05), GOLD, S.plain, 0, 0.19 * s, 0.03); b.add(slab(0.42, 0.42, 0.05).rotateZ(PI / 4), GOLD, S.plain, 0, 0, 0.03); b.add(slab(0.54, 0.36, 0.07), A, S.cloth, 0, 0.19, 0.04); b.add(slab(0.36, 0.36, 0.07).rotateZ(PI / 4), A, S.cloth, 0, 0.02, 0.04); };
  const metal = (b, g, x = 0, y = 0.12, rz = 0) => b.add(g, Bc, S.plaster, x, y, 0.07, 0, 0, rz), charge = (b, g, x = 0, y = 0.14, rz = 0) => b.add(g, Cc, S.thatch, x, y, 0.1, 0, 0, rz);
  const PART = [b => metal(b, slab(0.17, 0.6, 0.05), 0, 0.08), b => metal(b, slab(0.54, 0.15, 0.05), 0, 0.16), b => metal(b, slab(0.54, 0.13, 0.05), 0, 0.3), b => { metal(b, slab(0.13, 0.58, 0.05), 0, 0.08); metal(b, slab(0.54, 0.13, 0.05), 0, 0.17); },
    b => metal(b, slab(0.14, 0.7, 0.05), 0, 0.1, PI / 4), b => { for (const s of [-1, 1]) metal(b, slab(0.11, 0.36, 0.05), s * 0.12, 0.1, s * 0.7); }, () => {}, b => { metal(b, slab(0.27, 0.18, 0.05), -0.135, 0.28); metal(b, slab(0.24, 0.2, 0.05), 0.1, 0.08); }];
  const CHARGE = [b => charge(b, flat(0.09, 0.05)), b => { for (let i = 0; i < 3; i++) charge(b, slab(0.05, 0.24, 0.05), 0, 0.14, i * PI / 3); }, b => charge(b, slab(0.15, 0.15, 0.05), 0, 0.14, PI / 4), b => charge(b, new THREE.TorusGeometry(0.08, 0.03, 5, 12, PI * 1.3), 0, 0.14, PI * 0.6), () => {}, b => { for (const s of [-1, 1]) charge(b, flat(0.055, 0.05), s * 0.13, 0.26); charge(b, flat(0.055, 0.05), 0, 0.04); }];
  CHARGE.push(b => charge(b, new THREE.TorusGeometry(0.085, 0.028, 5, 14)), b => { charge(b, slab(0.05, 0.26, 0.05)); charge(b, slab(0.2, 0.06, 0.05), 0, 0.17); }, b => { charge(b, slab(0.16, 0.2, 0.05), 0, 0.1); for (const s of [-1, 0, 1]) charge(b, slab(0.045, 0.07, 0.05), s * 0.058, 0.23); },
    b => { charge(b, slab(0.035, 0.3, 0.05), 0, 0.12); charge(b, new THREE.ConeGeometry(0.06, 0.1, 3).scale(1, 1, 0.4), 0, 0.3); }, b => { for (const s of [-1, 1]) charge(b, slab(0.1, 0.1, 0.05), s * 0.12, 0.2, PI / 4); }, b => { charge(b, new THREE.TorusGeometry(0.05, 0.022, 5, 10), 0, 0.24); charge(b, slab(0.035, 0.2, 0.05), 0, 0.1); charge(b, slab(0.08, 0.035, 0.05), 0.04, 0.03); });
  // (a second shape of shield: square-topped with a round foot)
  const shield2 = b => { b.add(slab(0.6, 0.4, 0.05), GOLD, S.plain, 0, 0.2, 0.03); b.add(flat(0.3, 0.05, 20), GOLD, S.plain, 0, 0.02, 0.03); b.add(slab(0.52, 0.36, 0.07), A, S.cloth, 0, 0.2, 0.04); b.add(flat(0.26, 0.07, 20), A, S.cloth, 0, 0.03, 0.04); };
  for (let s = 0; s < 2; s++) for (let i = 0; i < PART.length; i++) for (let c = 0; c < CHARGE.length; c++) wall(`arms${s}_${i}_${c}`, b => { (s ? shield2 : shield)(b); PART[i](b); CHARGE[c](b); });
  wall("cartouche", b => { b.add(flat(0.36, 0.06, 18).scale(1, 1.25, 1), STONE, S.stone, 0, 0.1, 0.03); b.add(flat(0.28, 0.08, 18).scale(1, 1.25, 1), A, S.cloth, 0, 0.1, 0.04); b.add(slab(0.14, 0.46, 0.05), Bc, S.plaster, 0, 0.1, 0.07); b.add(flat(0.08, 0.05), Cc, S.thatch, 0, 0.1, 0.1); b.add(new THREE.ConeGeometry(0.2, 0.2, 4).scale(1, 1, 0.3), STONE, S.stone, 0, 0.62, 0.04); });
  // ---- stone and iron
  wall("datestone", b => { b.add(slab(0.78, 0.4, 0.07), 0xcfc7b3, S.stone, 0, 0, 0.03); b.add(slab(0.66, 0.28, 0.08), 0xbdb49e, S.stone, 0, 0, 0.035); for (const [x, w] of [[-0.24, 0.04], [-0.1, 0.1], [0.07, 0.1], [0.24, 0.1]]) { b.add(slab(w, 0.16, 0.03), 0x5a5347, S.plain, x, 0, 0.08); } });
  wall("anchorX", b => { for (const s of [-1, 1]) b.add(slab(0.06, 0.62, 0.035), IRON, S.plain, 0, 0, 0.04, 0, 0, s * PI / 4); });
  wall("anchorI", b => { b.add(slab(0.06, 0.7, 0.035), IRON, S.plain, 0, 0, 0.04); for (const s of [-1, 1]) { b.add(slab(0.26, 0.05, 0.035), IRON, S.plain, 0, s * 0.33, 0.04); b.add(slab(0.05, 0.14, 0.035), IRON, S.plain, 0, s * 0.42, 0.04, 0, 0, PI / 4); } });
  wall("anchorS", b => { b.add(new THREE.TorusGeometry(0.13, 0.03, 5, 12, PI * 1.25), IRON, S.plain, 0, 0.14, 0.04, 0, 0, PI * 0.1); b.add(new THREE.TorusGeometry(0.13, 0.03, 5, 12, PI * 1.25), IRON, S.plain, 0, -0.14, 0.04, 0, 0, PI * 1.1); });
  wall("sundial", b => { b.add(slab(0.62, 0.62, 0.05), 0xe2dccb, S.plain, 0, 0, 0.03); b.add(slab(0.7, 0.7, 0.03), 0x5a5347, S.plain, 0, 0, 0.015); for (let i = 0; i < 7; i++) b.add(slab(0.025, 0.1, 0.02).translate(0, -0.23, 0), IRON, S.plain, 0, 0.14, 0.06, 0, 0, (i - 3) * 0.42); b.add(slab(0.02, 0.36, 0.02), GOLD, S.plain, 0, 0.02, 0.16, 0, 0.75); });
  wall("niche", b => { b.add(slab(0.5, 0.74, 0.06), STONE, S.stone, 0, 0.16, 0.03); b.add(flat(0.25, 0.06, 14), STONE, S.stone, 0, 0.53, 0.03); b.add(slab(0.36, 0.62, 0.05), 0x2a2622, S.plain, 0, 0.15, 0.045); b.add(flat(0.18, 0.05, 14), 0x2a2622, S.plain, 0, 0.46, 0.045); b.add(new THREE.ConeGeometry(0.11, 0.42, 8), A, S.cloth, 0, 0.1, 0.1); b.ball(0.06, 0xd9b9a0, S.plain, 0, 0.36, 0.1); b.add(slab(0.56, 0.06, 0.16), STONE, S.stone, 0, -0.2, 0.08); });
  wall("lantern", b => { b.box(0.04, 0.04, 0.5, IRON, S.plain, 0, 0.3, 0.25); b.add(slab(0.03, 0.03, 0.42), IRON, S.plain, 0, 0.15, 0.18, 0, -0.79); b.box(0.2, 0.3, 0.2, 0xf2d9a0, S.lamp, 0, -0.06, 0.48); b.box(0.26, 0.04, 0.26, IRON, S.plain, 0, 0.24, 0.48); b.box(0.24, 0.03, 0.24, IRON, S.plain, 0, -0.08, 0.48); b.add(new THREE.ConeGeometry(0.16, 0.14, 4).rotateY(PI / 4), IRON, S.plain, 0, 0.35, 0.48); });
  wall("gaslamp", b => { b.add(new THREE.TorusGeometry(0.3, 0.025, 5, 10, PI / 2), IRON, S.plain, 0, 0, 0.02, -PI / 2); b.box(0.04, 0.04, 0.34, IRON, S.plain, 0, 0.3, 0.2); b.cyl(0.1, 0.15, 0.3, 0xf2e3b4, S.lamp, 0, -0.04, 0.4, 6); b.add(new THREE.ConeGeometry(0.19, 0.12, 6), IRON, S.plain, 0, 0.32, 0.4); b.ball(0.03, GOLD, S.plain, 0, 0.4, 0.4); });
  wall("pole", b => { b.add(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6).translate(0, 1.1, 0), 0x6f5a3e, S.wood, 0, 0, 0.05, 0, 0.85); b.ball(0.06, GOLD, S.plain, 0, 1.45, 1.7); const g = new THREE.PlaneGeometry(0.9, 1.3, 2, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getY(i) * 3.2) * 0.07); g.computeVertexNormals(); b.add(g.clone(), A, S.cloth, 0, 0.68, 1.5, PI / 2); b.add(g, A, S.cloth, 0, 0.68, 1.5, -PI / 2); b.add(slab(0.03, 0.3, 0.92), Bc, S.plaster, 0, 0.7, 1.5); });
  wall("antlers", b => { b.add(slab(0.24, 0.3, 0.05), 0x5b422b, S.wood, 0, 0, 0.03); b.ball(0.07, 0xe2dccb, S.plain, 0, 0, 0.09, 1.3); for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.018, 0.028, 0.5, 5).translate(0, 0.25, 0), 0xcdbf9f, S.plain, s * 0.05, 0.05, 0.1, 0, 0.3, -s * 0.75); for (const [t, l] of [[0.5, 0.22], [0.8, 0.18]]) b.add(new THREE.CylinderGeometry(0.012, 0.02, l, 5).translate(0, l / 2, 0), 0xcdbf9f, S.plain, s * (0.05 + t * 0.34), 0.05 + t * 0.37, 0.12 + t * 0.1, 0, 0.2, -s * 0.1); } });
  wall("luck", b => { b.add(new THREE.TorusGeometry(0.13, 0.03, 5, 12, PI * 1.4), IRON, S.plain, 0, 0, 0.04, 0, 0, -PI * 0.2); });
  wall("dovecote", b => { b.box(0.6, 0.5, 0.3, 0xcdbf9f, S.wood, 0, -0.25, 0.16); b.add(slab(0.76, 0.06, 0.44), 0x5d4534, S.wood, -0.18, 0.36, 0.2, 0, 0, 0.55); b.add(slab(0.76, 0.06, 0.44), 0x5d4534, S.wood, 0.18, 0.36, 0.2, 0, 0, -0.55); for (const x of [-0.14, 0.14]) { b.add(flat(0.065, 0.03, 8), 0x1e1c1c, S.plain, x, 0, 0.31); b.box(0.16, 0.02, 0.12, 0x5d4534, S.wood, x, -0.12, 0.36); } });
  wall("coach", b => { b.add(slab(2.7, 2.9, 0.16), 0xcfc7b3, S.stone, 0, 1.45, 0.04); b.add(flat(1.35, 0.16, 18).scale(1, 0.55, 1), 0xcfc7b3, S.stone, 0, 2.9, 0.04); b.add(slab(2.3, 2.75, 0.1), 0x15110e, S.plain, 0, 1.38, 0.1); for (const s of [-1, 1]) { b.add(slab(1.12, 2.7, 0.08), A, S.cloth, s * 0.58, 1.36, 0.14); for (const y of [0.5, 2.1]) b.add(slab(0.9, 0.07, 0.03), IRON, S.plain, s * 0.62, y, 0.19); b.add(ring(0.07, 0.015), IRON, S.plain, s * 0.12, 1.3, 0.2); } b.add(flat(1.1, 0.08, 18).scale(1, 0.5, 1), A, S.cloth, 0, 2.76, 0.12); });
  wall("number", b => { b.add(flat(0.17, 0.03, 14).scale(1.3, 1, 1), 0xe9e2cf, S.plain, 0, 0, 0.02); b.add(flat(0.14, 0.04, 14).scale(1.3, 1, 1), A, S.cloth, 0, 0, 0.022); for (const x of [-0.06, 0.06]) b.add(slab(0.05, 0.13, 0.02), 0xe9e2cf, S.plain, x, 0, 0.05); });
  wall("advert", b => { b.add(slab(1.3, 0.8, 0.04), Bc, S.plaster, 0, 0, 0.03); b.add(slab(1.18, 0.68, 0.05), A, S.cloth, 0, 0, 0.035); b.add(slab(1.0, 0.14, 0.03), Cc, S.thatch, 0, 0.14, 0.07); for (const [x, w] of [[-0.3, 0.3], [0.05, 0.22], [0.32, 0.18]]) b.add(slab(w, 0.09, 0.03), Bc, S.plaster, x, -0.14, 0.07); });
  wall("fascia", b => { b.add(slab(1.5, 0.36, 0.07), 0x2b2420, S.plain, 0, 0, 0.04); b.add(slab(1.4, 0.26, 0.08), A, S.cloth, 0, 0, 0.045); for (const [x, w] of [[-0.42, 0.22], [-0.12, 0.3], [0.22, 0.16], [0.46, 0.24]]) b.add(slab(w, 0.1, 0.03), GOLD, S.plain, x, 0, 0.1); });
  wall("clock", b => { b.add(flat(0.42, 0.1, 20), 0x2b2420, S.plain, 0, 0, 0.06); b.add(flat(0.36, 0.12, 20), 0xf0ead8, S.lamp, 0, 0, 0.065); b.add(slab(0.035, 0.26, 0.02).translate(0, 0.11, 0), IRON, S.plain, 0, 0, 0.14, 0, 0, -0.9); b.add(slab(0.035, 0.18, 0.02).translate(0, 0.08, 0), IRON, S.plain, 0, 0, 0.14, 0, 0, 1.3); });
  // ---- growing up the wall
  const climber = (bloom) => b => { let x = 0; for (let i = 0; i < 9; i++) { const nx = Math.sin(i * 2.1) * 0.3; b.add(slab(0.05, 0.42, 0.05), 0x4b3626, S.wood, (x + nx) / 2, 0.2 + i * 0.36, 0.05, 0, 0, Math.atan2(x - nx, 0.36)); x = nx; }
    for (let i = 0; i < 44; i++) { const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h), h2 = Math.sin(i * 78.233) * 43758.5453, q = h2 - Math.floor(h2), yy = 0.3 + q * 3.1, xx = (r - 0.5) * (0.5 + yy * 0.42); b.add(new THREE.OctahedronGeometry(0.15 + r * 0.1, 0).scale(1.2, 0.9, 0.35), [0x4a6b30, 0x57803a, 0x3f5f2c][i % 3], S.leaf, xx, yy, 0.1, 0, 0, r * 6); if (bloom && i % 3 === 0) b.add(new THREE.OctahedronGeometry(0.07, 0), [0xb8443c, 0xd9d2c4, 0xc9748a][i % 9 / 3 | 0], S.bloom, xx + 0.08, yy + 0.06, 0.2); } };
  wall("vine", climber(false)); wall("rose", climber(true));
  // ---- standing against the wall
  wall("bench", b => { b.box(1.5, 0.07, 0.36, 0x7a6446, S.wood, 0, 0.42, 0.24); for (const x of [-0.6, 0.6]) b.box(0.08, 0.42, 0.32, 0x6f5a3e, S.wood, x, 0, 0.24); b.box(1.5, 0.3, 0.05, 0x7a6446, S.wood, 0, 0.62, 0.06); });
  wall("butt", b => { b.cyl(0.3, 0.36, 0.5, 0x6e5034, S.wood, 0, 0, 0.42, 12); b.cyl(0.36, 0.3, 0.5, 0x6e5034, S.wood, 0, 0.5, 0.42, 12); for (const h of [0.14, 0.8]) b.cyl(0.345, 0.345, 0.05, IRON, S.plain, 0, h, 0.42, 12); b.cyl(0.27, 0.27, 0.02, 0x2d4a4c, S.pond, 0, 0.99, 0.42, 12); b.box(0.07, 1.6, 0.07, 0x55585a, S.plain, 0.3, 1.0, 0.06); b.add(slab(0.07, 0.07, 0.42), 0x55585a, S.plain, 0.3, 1.1, 0.22, 0, 0.5); });
  wall("woodpile", b => { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r % 2); i++) b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 7).rotateX(PI / 2), (i + r) % 3 ? 0x7a5a3a : 0x8f7350, S.wood, -0.55 + i * 0.21 + (r % 2) * 0.1, 0.1 + r * 0.18, 0.3); for (const x of [-0.72, 0.72]) b.box(0.06, 0.95, 0.06, 0x6f5a3e, S.wood, x, 0, 0.3); });
  wall("ladder", b => { const g = new Builder(); for (const x of [-0.2, 0.2]) g.box(0.05, 3.4, 0.05, 0x8f7350, S.wood, x, 0, 0); for (let i = 0; i < 9; i++) g.box(0.4, 0.04, 0.04, 0x8f7350, S.wood, 0, 0.3 + i * 0.36, 0); for (const p of g.parts) { p.rotateX(-0.24); p.translate(0, 0, 0.86); b.parts.push(p); } });
  wall("trough", b => { b.box(1.5, 0.5, 0.56, STONE, S.stone, 0, 0, 0.4); b.box(1.3, 0.04, 0.4, 0x2d4a4c, S.pond, 0, 0.48, 0.4); });
  wall("pump", b => { b.box(0.5, 0.12, 0.5, STONE, S.stone, 0, 0, 0.4); b.cyl(0.08, 0.07, 1.25, 0x2f3b33, S.plain, 0, 0.1, 0.4, 8); b.ball(0.1, 0x2f3b33, S.plain, 0, 1.4, 0.4); b.add(slab(0.04, 0.05, 0.7), 0x2f3b33, S.plain, 0, 1.2, 0.12, 0, -0.5); b.add(slab(0.06, 0.06, 0.26), 0x2f3b33, S.plain, 0, 0.95, 0.58, 0, 0.3); b.box(0.36, 0.3, 0.3, 0x6e5034, S.wood, 0, 0.1, 0.78); });
  wall("crates", b => { for (const [x, y, z, s, r] of [[0, 0, 0.4, 0.6, 0.1], [0.66, 0, 0.36, 0.5, -0.2], [0.1, 0.6, 0.4, 0.46, 0.3]]) { b.box(s, s, s, 0x9a8460, S.wood, x, y, z, r); b.box(s + 0.03, 0.06, s + 0.03, 0x7a6446, S.wood, x, y + s * 0.45, z, r); } });
  wall("churns", b => { for (const [x, z] of [[-0.25, 0.3], [0.2, 0.34], [0, 0.72]]) { b.cyl(0.17, 0.17, 0.55, PEWTER, S.plain, x, 0, z, 10); b.cyl(0.17, 0.1, 0.14, PEWTER, S.plain, x, 0.55, z, 10); b.cyl(0.12, 0.12, 0.06, PEWTER, S.plain, x, 0.69, z, 10); } });
  wall("postbox", b => { b.cyl(0.21, 0.21, 1.25, 0x9c2a22, S.plain, 0, 0, 0.45, 12); b.cyl(0.24, 0.2, 0.12, 0x9c2a22, S.plain, 0, 1.25, 0.45, 12); b.cyl(0.23, 0.23, 0.1, 0x1e1c1c, S.plain, 0, 0, 0.45, 12); b.box(0.2, 0.04, 0.02, 0x1e1c1c, S.plain, 0, 0.95, 0.66); });
  wall("flowerpots", b => { for (const [x, c] of [[-0.3, 0xb8443c], [0.05, 0xd8a83a], [0.34, 0xc9748a]]) { b.cyl(0.1, 0.13, 0.2, 0xa5502f, S.plain, x, 0, 0.26, 8); b.add(new THREE.OctahedronGeometry(0.15, 0), 0x47602c, S.leaf, x, 0.32, 0.26); b.add(new THREE.OctahedronGeometry(0.08, 0), c, S.bloom, x, 0.46, 0.26); } });
  return o;
}

// ---- where things can go on a drawn building: its street front, storey by storey, and its sides
const seen = new WeakMap();
function anchors(kind, plan) {
  let a = seen.get(plan); if (a) return a; const [W, D] = dims(kind, plan), front = [], side = []; let row = -1;
  for (const F of [0, 1]) if (plan.f[F]) for (const w of edges(kind, plan, F).values()) { if (!w.v && w.b) { front.push({ x: (w.x + 0.5 - W / 2) * C, z: (w.z - D / 2) * C, ry: 0, s: w.s, F, row: w.z }); if (!F) row = Math.max(row, w.z); } else if (w.v && !F) side.push({ x: (w.x - W / 2) * C, z: (w.z + 0.5 - D / 2) * C, ry: w.a ? -PI / 2 : PI / 2, s: w.s, F }); }
  a = { front: front.filter(e => e.row === row), side, door: front.find(e => e.s === "door") || side.find(e => e.s === "door") || (front.length ? { x: 0, z: 0 } : undefined), H: storey(kind), floors: plan.f.length }; seen.set(plan, a); return a;
}

const COL = [0x9c2a22, 0x27477a, 0x2f6a3c, 0x1e1c1c, 0x5b2f66, 0x6e2a3a, 0x1f5a66, 0x8a4a1c], MET = [0xc9a030, 0xe4e0d4];
const EARLY = ["boot", "pretzel", "key", "barrel", "shears", "fish", "horseshoe", "tankard", "wreath", "sun", "star", "crown", "anchor", "bell", "wheel", "hat", "grapes", "candles", "mortar", "hammers", "board", "oval", "banner"], LATE = ["book", "specs", "balls", "board", "oval", "board"];
const WORK = ["horseshoe", "hammers", "pretzel", "barrel", "wheel", "key", "boot", "shears", "candles"];

// everything on one building: [{ n: shape, x, y, z, ry, k: scale, t: [three colours] or null }], in the building's own space
// the town's own arms: what its founder was granted, unless the council has had them redrawn
export const ARMS_P = 8, ARMS_C = 12, ARMS_COL = COL, ARMS_MET = MET;
export function townArms(sim) { const q = k => hash(sim.seed, k, 77), a = sim.arms || {}, s = a.s ?? Math.floor(q(5) * 2) % 2, p = a.p ?? Math.floor(q(6) * 8) % 8, c = a.c ?? Math.floor(q(7) * ARMS_C) % ARMS_C, f = a.f ?? Math.floor(q(1) * COL.length) % COL.length, m = a.m ?? (q(2) < 0.6 ? 0 : 1), g = a.g ?? (q(3) < 0.45 ? 8 + (1 - m) : (f + 1 + Math.floor(q(4) * (COL.length - 1))) % COL.length); return { s, p, c, f, m, g, t: [MET[m], g >= 8 ? MET[g - 8] : COL[g], COL[f]] }; }
export function decorate(o, sim, style) {
  const kind = o.kind, plan = o.plan || (kind === "house" ? defaultPlan("house", Math.min(5, Math.max(1, o.look?.front || o.level || 1))) : null); if (!plan || !style) return [];
  const an = anchors(kind, plan), door = an.door; if (!door) return []; const out = [], H = an.H, age = sim.age, T = kind === "house" ? plan.k || "house" : kind, poor = kind === "house" && o.inc === 0;
  const r = n => hash(o.i * 7 + n, o.j * 11 + n * 3, 200 + n), pick = (L, n) => L[Math.floor(r(n) * L.length) % L.length];
  const tinc = (n, seed) => { const q = k => seed === undefined ? r(n + k) : hash(seed, k, 77 + n), a = COL[Math.floor(q(1) * COL.length) % COL.length], m = MET[q(2) < 0.6 ? 0 : 1], rest = COL.filter(x => x !== a), c = q(3) < 0.45 ? MET[m === MET[0] ? 1 : 0] : rest[Math.floor(q(4) * rest.length) % rest.length]; return [m, c, a]; };
  const put = (n, e, { u = 0, y = 0, d = 0.09, k = 1, t = null } = {}) => out.push({ n: "d_" + n, x: e.x + Math.cos(e.ry) * u + Math.sin(e.ry) * d, y, z: e.z - Math.sin(e.ry) * u + Math.cos(e.ry) * d, ry: e.ry, k, t });
  const g0 = an.front.filter(e => !e.F), g1 = an.front.filter(e => e.F === 1), near = (L, s) => L.filter(e => !s || e.s === s).sort((a, b) => Math.abs(a.x - door.x) - Math.abs(b.x - door.x))[0], far = (L, s) => L.filter(e => e.s === s).sort((a, b) => Math.abs(b.x - door.x) - Math.abs(a.x - door.x))[0];
  const wall0 = near(g0, "wall"), wall1 = near(g1, "wall"), over = near(g1) && g1.find(e => Math.abs(e.x - door.x) < 0.1), used = new Set(), free = e => e && !used.has(e) && (used.add(e), true);
  const y1 = BASE + H + 1.25, yTop = BASE + (an.floors - 1) * H + H * 0.55;
  // ---- the trade, over the street
  const shop = T === "shop", trade = shop || kind === "workshop" || kind === "house" && T !== "villa" && T !== "mud" && r(1) < (T === "lodging" ? 0.3 : 0.11);
  if (o.look?.extras?.coach) { const e = far(g0, "win") || far(g0, "wall"); if (e) { put("coach", e, { y: BASE - 0.02, d: 0.02, k: an.floors < 2 ? 0.8 : 1, t: [0, 0, pick([0x2f4a3a, 0x4a2a24, 0x1f2f3f, 0x3b2e24], 42)] }); used.add(e); } }
  if (kind === "inn") { const d = innSign(o), e = wall0 || door; put(d.n, e, { u: e === door ? 0.82 : 0, y: BASE + Math.min(H - 0.15, 2.75), k: 1.3, t: d.t }); used.add(e); }
  if (kind === "stables") { const e = wall0 || door; put("horseshoe", e, { u: e === door ? 0.82 : 0, y: BASE + Math.min(H - 0.15, 2.75), k: 1.2 }); used.add(e); }
  if (trade && !poor) { const n = kind === "workshop" ? pick(WORK, 2) : age >= 3 && r(3) < 0.4 ? pick(LATE, 2) : pick(EARLY, 2), e = wall0 || door; put(n, e, { u: e === door ? 0.82 : 0, y: BASE + Math.min(H - 0.15, 2.75), k: 1.15, t: tinc(5) }); used.add(e); }
  if (shop && age >= 3 && r(6) < 0.75) { const e = g0.find(e => e.s === "win" && !used.has(e)); if (e) { put("fascia", e, { y: BASE + 2.62, t: tinc(7) }); used.add(e); } }
  if ((shop || kind === "factory" || kind === "brickworks" || kind === "workshop") && age >= 4 && wall1 && r(8) < 0.6) { if (free(wall1)) put("advert", wall1, { y: y1 + 0.1, t: tinc(9) }); }
  // ---- arms: the town's on its own buildings, a family's on a house that can afford them
  if (kind === "watch" || kind === "firehouse" || kind === "school") { const e = [over, wall1, wall0].find(e => e && !used.has(e)); if (e) { const T = townArms(sim); put(`arms${T.s}_${T.p}_${T.c}`, e, { y: e.F ? y1 : BASE + 1.9, k: 1.2, t: T.t }); used.add(e); } }
  else if (kind === "townhall" || kind === "market" || kind === "infirmary") { const e = over || wall1 || wall0; if (e) { const T = townArms(sim); put(`arms${T.s}_${T.p}_${T.c}`, e, { y: e.F ? y1 : BASE + 2.0, k: kind === "townhall" ? 2.3 : 1.6, t: T.t }); used.add(e); } if (kind !== "infirmary") { const p = far(g1.length ? g1 : g0, "win") || door; put("pole", p, { y: p.F ? BASE + H + 0.3 : BASE + 2.4, t: townArms(sim).t }); } }
  else if (kind === "house" && !poor && r(10) < (T === "villa" ? 0.85 : style === 3 || style === 4 ? 0.3 : 0.16)) { const e = [wall1, over, wall0].find(e => e && !used.has(e)); if (e) { put(r(11) < 0.1 ? "cartouche" : `arms${Math.floor(r(14) * 2) % 2}_${Math.floor(r(12) * 8) % 8}_${Math.floor(r(15) * ARMS_C) % ARMS_C}`, e, { y: e.F ? y1 : BASE + 1.62, k: !e.F ? 0.85 : T === "villa" ? 1.5 : 1.15, t: tinc(13) }); used.add(e); } }
  // ---- stone and iron on brick and stucco
  if (style >= 3 && style <= 6) {
    if (r(14) < 0.28) { const e = (an.floors > 1 ? g1 : g0).find(e => e.s === "wall" && !used.has(e)); if (e) { put("datestone", e, { y: e.F ? Math.min(yTop, y1 + 0.2) : BASE + 2.2 }); used.add(e); } }
    if (style !== 4 && r(15) < 0.5) { const n = pick(["anchorX", "anchorI", "anchorS"], 16); let c = 0; for (const e of g1) if (e.s === "wall" && c < 4) { put(n, e, { y: BASE + H * 2 - 0.55 > BASE + an.floors * H ? BASE + H + 0.4 : BASE + H * 2 - 0.5, u: used.has(e) ? 0.5 : 0, k: 1.1 }); c++; } if (!c) for (const e of g0) if (e.s === "wall" && c < 3) { put(n, e, { y: BASE + H - 0.55, u: used.has(e) ? 0.5 : 0 }); c++; } }
    if (r(17) < 0.06 && free(wall1)) put("sundial", wall1, { y: y1 + 0.1 });
  }
  if (style <= 3 && r(18) < 0.07) { const e = [wall1, wall0].find(e => e && !used.has(e)); if (e) { put("niche", e, { y: e.F ? y1 - 0.2 : BASE + 1.5, t: [0, 0, pick([0x27477a, 0x9c2a22, 0xe4e0d4], 19)] }); used.add(e); } }
  // ---- a light by the door, a number on it
  if (!poor && age >= 2 && r(20) < (shop ? 0.5 : 0.2)) put(age >= 4 ? "gaslamp" : "lantern", door, { u: -0.8, y: BASE + 2.25 });
  if (age >= 4 && style >= 4 && r(21) < 0.5) put("number", door, { u: 0.72, y: BASE + 1.6, t: [0, 0, pick([0x27477a, 0x1e1c1c, 0x2f6a3c], 22)] });
  if (kind === "house" && r(23) < 0.04 && !poor) { const p = over || wall1; if (p) put("pole", p, { y: BASE + H + 0.4, k: 0.8, t: tinc(24) }); }
  if (kind === "townhall" && age >= 2) { const e = g1.find(e => e.s === "wall" && !used.has(e)); if (e) put("clock", e, { y: y1 + 0.3, k: 1.3 }); }
  // ---- country things on country houses
  if (style === 1 || style === 2 || style === 7) {
    if (r(25) < 0.1 && an.floors < 2 && wall0 && !used.has(wall0)) { put("antlers", wall0, { y: BASE + 2.0 }); used.add(wall0); } else if (r(26) < 0.16) put("luck", door, { y: BASE + 2.36, d: 0.12 });
    if (r(27) < 0.09) { const e = [wall1, wall0].find(e => e && !used.has(e)); if (e) { put("dovecote", e, { y: e.F ? y1 + 0.2 : BASE + 2.0 }); used.add(e); } }
  }
  // ---- green up the wall
  if (style !== 5 && style !== 6 && r(28) < (T === "cottage" || T === "villa" ? 0.4 : 0.2)) { const e = an.side.find(e => e.s === "wall" && r(29) < 0.5) || far(g0, "wall"); if (e && !used.has(e)) { put(r(30) < 0.4 ? "rose" : "vine", e, { y: 0.1, k: an.floors > 1 ? 1.25 : 0.82 }); used.add(e); } }
  // ---- what stands by the wall
  const ground = n => { const e = g0.find(e => e.s !== "door" && !used.has(e) && Math.abs(e.x - door.x) > 1.2); if (e) { put(n, e, { y: 0.06, d: 0.06 }); used.add(e); } };
  if (style <= 3 || style === 7) { if (r(31) < 0.17) ground("bench"); if (r(32) < 0.14) ground("flowerpots"); if (r(33) < 0.05) ground("ladder"); }
  if (r(34) < 0.15 && style !== 4) ground("butt");
  if (style === 1 || style === 2 || style === 7) { if (r(35) < 0.3) { const e = an.side.find(e => !used.has(e) && e.s === "wall"); if (e) { put("woodpile", e, { y: 0.06, d: 0.04 }); used.add(e); } else ground("woodpile"); } }
  if (kind === "market" || kind === "workshop" && r(36) < 0.4) ground("trough");
  if (age >= 3 && r(37) < 0.07) ground("pump");
  if (age >= 3 && (shop || kind === "workshop" || kind === "factory" || kind === "brickworks") && r(38) < 0.5) ground(r(39) < 0.5 ? "crates" : "churns");
  if (age >= 4 && r(40) < 0.035) ground("postbox");
  return out;
}

// ---- an inn is known by its sign, and named after it unless the owner says otherwise
const INNS = [["sun", "The Golden Sun"], ["star", "The Star"], ["crown", "The Crown"], ["anchor", "The Anchor"], ["bell", "The Bell"], ["wreath", "The Green Bush"], ["tankard", "The Tankard"], ["grapes", "The Grapes"], ["wheel", "The Wheel"], ["key", "The Golden Key"], ["horseshoe", "The Horseshoe"], ["fish", "The Pike"], ["hat", "The Three-Cornered Hat"], ["barrel", "The Tun"]];
export function innSign(o) { const i = Math.floor(hash(o.i * 5 + 1, o.j * 3 + 2, 311) * INNS.length) % INNS.length, a = COL[Math.floor(hash(o.i, o.j, 312) * COL.length) % COL.length]; return { n: INNS[i][0], name: INNS[i][1], t: [MET[1], MET[0], a] }; }
