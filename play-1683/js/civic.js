// The four buildings a town is known by: the customs house, the college, the cloth hall and the arsenal. Each on two plots by two, its door to the street (+z).
import * as THREE from "../lib/three.module.min.js";
import { S, Builder, SLATE, STONE, BRICK, IRON } from "./shape.js";
const PALE = 0xd8cfb8, LIME = 0xc6bda6, TILE = 0x8a4630, COPPER = 0x6f9c8c, GOLD = 0xc9a544, DOOR = 0x3a2a1e, GLASS = 0x39424a;
const flat = g => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
const half = (r, t, n = 16) => new THREE.CylinderGeometry(r, r, t, n, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
// a round-headed opening in a wall that faces +z (f = 1) or -z
function arch(b, x, y, z, w, h, f = 1, col = GLASS, surf = S.glass, frame = PALE) { const r = w / 2; b.box(w + 0.36, h - r, 0.12, frame, S.stone, x, y, z); b.add(half(r + 0.18, 0.12), frame, S.stone, x, y + h - r, z); b.box(w, h - r, 0.12, col, surf, x, y, z + f * 0.05); b.add(half(r, 0.12), col, surf, x, y + h - r, z + f * 0.05); }
// windows on an end wall, facing +x or -x
function ends(b, n, span, y, x, f, frame = PALE, ww = 0.9, wh = 1.6) { for (let k = 0; k < n; k++) { const z = n === 1 ? 0 : -span / 2 + span * k / (n - 1); b.box(0.12, wh + 0.2, ww + 0.2, frame, S.stone, x, y - 0.1, z); b.box(0.12, wh, ww, GLASS, S.glass, x + f * 0.04, y, z); b.box(0.26, 0.1, ww + 0.3, frame, S.stone, x + f * 0.06, y - 0.2, z); } }
const post = (b, x, y, z, h, r = 0.32, col = PALE) => { b.box(r * 2.7, 0.26, r * 2.7, col, S.stone, x, y, z); b.cyl(r, r * 0.86, h - 0.5, col, S.stone, x, y + 0.26, z, 10); b.box(r * 2.8, 0.26, r * 2.8, col, S.stone, x, y + h - 0.26, z); };
function pediment(b, w, h, x, y, z, d, col, surf = S.stone) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); b.add(flat(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d)), col, surf, x, y, z); }
const steps = (b, w, z, n = 3) => { for (let k = 0; k < n; k++) b.box(w + (n - k) * 0.5, 0.17, 0.4 * (n - k) + 0.2, STONE, S.stone, 0, k * 0.17, z + 0.2 * (n - k)); };

// pale stone over an open arcade where the goods are weighed, and a lantern on the roof the pilots steer by
function customs() {
  const b = new Builder(), W = 13, D = 9.4, z = -1.6, f = z + D / 2; b.box(W + 0.5, 0.5, D + 0.5, STONE, S.stone, 0, 0, z); b.box(W, 9.2, D, PALE, S.stone, 0, 0.5, z);
  for (let k = 0; k < 5; k++) { const x = -5 + k * 2.5; arch(b, x, 0.5, f, 1.6, 3.5, 1, k === 2 ? DOOR : 0x2a2623, k === 2 ? S.wood : S.plain, LIME); arch(b, x, 0.9, z - D / 2, 1.2, 2.7, -1); }
  b.box(W + 0.3, 0.3, D + 0.3, LIME, S.stone, 0, 4.7, z); b.windows(5, 10, 5.7, f, { ww: 1.1, wh: 2.3, frame: LIME, lintel: LIME }); b.windows(5, 10, 5.7, z - D / 2, { ww: 1.1, wh: 2.3, frame: LIME, face: -1 }); for (const s of [-1, 1]) { ends(b, 3, 5.6, 1.6, s * W / 2, s, LIME); ends(b, 3, 5.6, 5.7, s * W / 2, s, LIME, 1.1, 2.3); }
  b.box(W + 0.7, 0.4, D + 0.7, LIME, S.stone, 0, 9.5, z); pediment(b, 5.4, 1.7, 0, 9.9, f + 0.3, 0.8, LIME); b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 18).rotateX(Math.PI / 2), GOLD, S.plain, 0, 10.6, f + 0.32);
  b.roof(W, D, 2.9, SLATE, S.roof, 0, 9.8, z, { over: 0.2, hip: 0.6 }); b.box(2.3, 2.2, 2.3, PALE, S.stone, 0, 11.6, z); for (const [x, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.box(q ? 1.3 : 0.1, 1.2, q ? 0.1 : 1.3, 0xe8c878, S.lamp, x * 1.17, 12.4, z + q * 1.17); b.box(2.7, 0.2, 2.7, LIME, S.stone, 0, 13.8, z); b.add(new THREE.SphereGeometry(1.2, 14, 7, 0, 6.2832, 0, 1.5708), COPPER, S.roof, 0, 14, z); b.cyl(0.06, 0.03, 2, IRON, S.plain, 0, 15.1, z, 6); b.box(1.1, 0.4, 0.05, GOLD, S.plain, 0.3, 16.3, z);
  // the weigh beam and what is waiting to be weighed
  b.box(0.22, 2.7, 0.22, 0x5a4630, S.wood, -5.6, 0, 5.2); b.box(2.4, 0.16, 0.16, 0x5a4630, S.wood, -5.6, 2.6, 5.2); for (const s of [-1, 1]) { b.cyl(0.02, 0.02, 1.7, IRON, S.plain, -5.6 + s * 1.05, 0.95, 5.2, 4); b.cyl(0.42, 0.42, 0.06, IRON, S.plain, -5.6 + s * 1.05, 0.9, 5.2, 10); }
  for (const [x, q] of [[5.2, 4.6], [6.1, 5], [5.5, 5.6]]) { b.cyl(0.4, 0.4, 1, 0x7a5a3a, S.wood, x, 0, q, 10); for (const h of [0.2, 0.7]) b.cyl(0.42, 0.42, 0.06, IRON, S.plain, x, h, q, 10); } b.box(1.2, 0.9, 0.9, 0x8a7350, S.wood, 3.6, 0, 5.4, 0.2); return b.done();
}
// three ranges about a court, open to the street behind a gate tower with a clock
function college() {
  const b = new Builder(), ST = 0xc4b592, R = 7.2, H = 6.6, wing = (w, d, x, z, ry) => { b.box(ry ? d : w, H, ry ? w : d, ST, S.stone, x, 0, z); b.roof(w, d, 2.6, SLATE, S.roof, x, H, z, { ry: ry ? Math.PI / 2 : 0, over: 0.25, gable: ST, gsurf: S.stone }); };
  b.box(15.4, 0.12, 15.4, 0x6f6a5e, S.flags, 0, 0, 0); b.box(5.6, 0.1, 4.4, 0x5d7233, S.lawn, 0, 0.1, 0.6); wing(15, 4.4, 0, -5.1, false); wing(9.6, 4, -5.4, 1.9, true); wing(9.6, 4, 5.4, 1.9, true);
  for (const y of [1.1, 4]) { b.windows(4, 5.4, y, -2.9, { ww: 0.85, wh: 1.6 }); b.windows(7, 12.6, y, -7.3, { ww: 0.85, wh: 1.6, face: -1 }); for (const s of [-1, 1]) for (const [x, f] of [[s * 7.4, s], [s * 3.4, -s]]) for (let k = 0; k < 4; k++) { const q = -1.4 + k * 2.2; b.box(0.1, 1.8, 1.05, PALE, S.stone, x, y - 0.1, q); b.box(0.1, 1.6, 0.85, GLASS, S.glass, x + f * 0.04, y, q); } b.windows(1, 0, y, 6.7, { ww: 1, wh: 1.7, x: -5.4 }); b.windows(1, 0, y, 6.7, { ww: 1, wh: 1.7, x: 5.4 }); }
  // the gate: a screen of stone between the wings, the tower over it
  for (const s of [-1, 1]) { b.box(1.9, 3.4, 0.7, ST, S.stone, s * 2.5, 0, 6.1); b.box(2, 0.2, 0.9, PALE, S.stone, s * 2.5, 3.4, 6.1); b.box(0.9, 9.6, 3, ST, S.stone, s * 1.5, 0, 5.6); } b.box(2.2, 6.2, 3, ST, S.stone, 0, 3.4, 5.6); for (const f of [-1, 1]) { b.add(half(1.05, 0.14), 0x2a2623, S.plain, 0, 3.36, 5.6 + f * 1.48); b.add(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 20).rotateX(Math.PI / 2), 0xe9e2cc, S.plain, 0, 7.8, 5.6 + f * 1.5); b.box(0.07, 0.6, 0.05, IRON, S.plain, 0, 7.8, 5.6 + f * 1.58); b.box(0.42, 0.07, 0.05, IRON, S.plain, 0.2, 7.78, 5.6 + f * 1.58); b.box(1.2, 1.3, 0.1, GLASS, S.glass, 0, 5, 5.6 + f * 1.5); }
  b.box(4.3, 0.3, 3.4, PALE, S.stone, 0, 9.6, 5.6); for (const x of [-1, 1]) for (const q of [-1, 1]) { b.box(0.5, 1.4, 0.5, PALE, S.stone, x * 1.8, 9.9, 5.6 + q * 1.35); b.add(flat(new THREE.ConeGeometry(0.36, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)), PALE, S.stone, x * 1.8, 11.3, 5.6 + q * 1.35); }
  b.add(flat(new THREE.CylinderGeometry(0.4, 1.5, 1.6, 8).translate(0, 0.8, 0)), SLATE, S.roof, 0, 9.9, 5.6); b.cyl(0.4, 0.34, 1.1, PALE, S.stone, 0, 11.4, 5.6, 8); b.add(flat(new THREE.ConeGeometry(0.55, 2, 8).translate(0, 1, 0)), SLATE, S.roof, 0, 12.5, 5.6);
  b.cyl(0.5, 0.4, 0.9, STONE, S.stone, 0, 0.2, 0.6, 8); b.cyl(0.16, 0.13, 1.5, 0x5f6f66, S.plain, 0, 1.1, 0.6, 8); b.ball(0.2, 0x5f6f66, S.plain, 0, 2.75, 0.6); for (const x of [-4.5, 4.5]) b.stack(3.4, 0x8a5a44, x, 7.2, -5.5, 0.7, 0.3); return b.done();
}
// brick on an open hall, big stepped gables, bales on the steps
function clothhall() {
  const b = new Builder(), W = 12.6, D = 11, BR = BRICK, z = -0.9, f = z + D / 2; b.box(W + 0.5, 0.4, D + 0.5, STONE, S.stone, 0, 0, z); b.box(W, 7.6, D, BR, S.brick, 0, 0.4, z); steps(b, 3, f + 0.2);
  for (let k = 0; k < 5; k++) { const x = -4.8 + k * 2.4; arch(b, x, 0.4, f, 1.5, 3.1, 1, k === 2 ? DOOR : 0x2a2623, k === 2 ? S.wood : S.plain, 0xb7ab92); } b.box(W + 0.3, 0.3, D + 0.3, 0xb7ab92, S.stone, 0, 4.1, z); b.windows(5, 9.6, 5, f, { ww: 1, wh: 1.9, lintel: 0xb7ab92 }); for (const y of [1.2, 5]) b.windows(5, 9.6, y, z - D / 2, { ww: 1, wh: 1.9, face: -1, lintel: 0xb7ab92 }); for (const s of [-1, 1]) { ends(b, 4, 7.6, 1.3, s * W / 2, s); ends(b, 4, 7.6, 5, s * W / 2, s); }
  b.roof(D, W, 5, TILE, S.roof, 0, 8, z, { ry: Math.PI / 2, over: 0.02, gable: BR, gsurf: S.brick });
  for (const q of [f - 0.12, z - D / 2 + 0.12]) for (let k = 0; k < 6; k++) { const w = W + 0.4 - k * 2.15; b.box(w, 1.05, 0.6, BR, S.brick, 0, 8 + k * 1.02, q); for (const s of [-1, 1]) b.box(0.75, 0.16, 0.8, 0xb7ab92, S.stone, s * (w / 2 - 0.36), 9.05 + k * 1.02, q); } b.windows(3, 5, 8.9, f + 0.18, { ww: 0.9, wh: 1.4 }); b.windows(1, 0, 11.3, f + 0.18, { ww: 0.9, wh: 1.3 });
  b.box(0.2, 0.2, 1.5, 0x4b3626, S.wood, 0, 13.4, f + 0.7); b.cyl(0.03, 0.03, 1.1, IRON, S.plain, 0, 12.3, f + 1.25, 4);
  for (const [x, q, y, c] of [[-4.6, 5.9, 0, 0x5b6f86], [-3.4, 6.1, 0, 0x8f4b3a], [-4, 6, 0.75, 0xc4b27e], [4.3, 6, 0, 0xb9ad93], [5.4, 5.8, 0, 0x5b6f86]]) { b.box(1.1, 0.75, 0.8, c, S.cloth, x, y, q, x * 0.05); b.box(0.06, 0.78, 0.83, 0x6b5a3c, S.plain, x, y, q, x * 0.05); } b.stack(3, BR, -4.6, 9, z - 2.6, 0.8, 0.4); return b.done();
}
// thick walls, small windows and a gate a gun team can turn in; the guns stand out in front
function arsenal() {
  const b = new Builder(), ST = 0xa89d86, W = 14, D = 8.6, z = -2.6, f = z + D / 2; b.box(W + 0.7, 1.3, D + 0.7, STONE, S.stone, 0, 0, z); b.box(W, 7.4, D, ST, S.stone, 0, 0.4, z);
  for (const s of [-1, 1]) { b.box(3.6, 9, 3.6, ST, S.stone, s * 5.8, 0, f - 0.8); b.box(4, 0.3, 4, PALE, S.stone, s * 5.8, 9, f - 0.8); b.add(flat(new THREE.CylinderGeometry(0.2, 2.9, 2.4, 4).rotateY(Math.PI / 4).translate(0, 1.2, 0)), SLATE, S.roof, s * 5.8, 9.3, f - 0.8); b.ball(0.24, GOLD, S.plain, s * 5.8, 11.9, f - 0.8); for (const y of [2.2, 5.8]) b.windows(1, 0, y, f + 1, { x: s * 5.8, ww: 0.8, wh: 1.3, lintel: PALE }); ends(b, 3, 5, 5, s * W / 2, s, PALE, 0.7, 1.1); }
  b.windows(6, 11.6, 2.2, z - D / 2, { ww: 0.7, wh: 1.1, face: -1 }); b.windows(6, 11.6, 5.2, z - D / 2, { ww: 0.7, wh: 1.1, face: -1 }); b.windows(4, 5.6, 5.4, f, { ww: 0.8, wh: 1.3, lintel: PALE });
  arch(b, 0, 0.1, f + 0.04, 2.8, 4, 1, DOOR, S.wood, PALE); b.box(0.08, 3.4, 0.06, IRON, S.plain, 0, 0.3, f + 0.16); for (const s of [-1, 1]) b.box(1.2, 0.12, 0.06, IRON, S.plain, s * 0.68, 1.6, f + 0.16); for (const s of [-1, 1]) post(b, s * 2.1, 0, f + 0.5, 4.6, 0.3); b.box(5.4, 0.5, 1.3, PALE, S.stone, 0, 4.6, f + 0.4); pediment(b, 5.4, 1.2, 0, 5.1, f + 1.05, 0.9, PALE);
  b.box(W + 0.5, 0.35, D + 0.5, PALE, S.stone, 0, 7.8, z); b.roof(W, D, 3, SLATE, S.roof, 0, 8, z, { over: 0.2, hip: 0.5 });
  for (const x of [-3.6, 3.6]) { b.box(0.5, 0.3, 1.9, 0x4d5a45, S.wood, x, 0.55, 4.8); b.add(new THREE.CylinderGeometry(0.15, 0.22, 2.3, 10).rotateX(Math.PI / 2), 0x6d5a34, S.plain, x, 1.05, 5.4); for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.55, 0.07, 5, 16).rotateY(Math.PI / 2), 0x3b3026, S.wood, x + s * 0.5, 0.62, 5); for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.05, 1.05, 0.05), 0x3b3026, S.wood, x + s * 0.5, 0.62, 5, 0, k * Math.PI / 4); } }
  for (const x of [-6, 6]) for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) for (let k = 0; k < 3 - l; k++) b.ball(0.17, IRON, S.plain, x + (i - (2 - l) / 2) * 0.35, 0.17 + l * 0.26, 5.2 + (k - (2 - l) / 2) * 0.35); return b.done();
}
// a tall brick engine hall with round-headed windows, the boiler house beside it, two chimneys, and the wires going out over the gate
function powerhouse() {
  const b = new Builder(), BR = 0x8c4a34, DARK = 0x5f3226, W = 13, D = 7, z = 1.7, f = z + D / 2, H = 7.4; b.box(W + 0.5, 0.6, D + 0.5, STONE, S.stone, 0, 0, z); b.box(W, H, D, BR, S.brick, 0, 0.5, z);
  for (let k = 0; k <= 5; k++) for (const q of [f + 0.08, z - D / 2 - 0.08]) b.box(0.5, H, 0.35, DARK, S.brick, -W / 2 + 0.25 + k * (W - 0.5) / 5, 0.5, q); for (const x of [-5, -2.5, 2.5, 5]) { arch(b, x, 1.6, f, 1.5, 4.6, 1, GLASS, S.glass, 0xc9b48c); arch(b, x, 1.6, z - D / 2, 1.5, 4.6, -1, GLASS, S.glass, 0xc9b48c); }
  arch(b, 0, 0.2, f + 0.05, 2.1, 4, 1, 0x2f4a40, S.wood, 0xc9b48c); b.box(2.6, 0.7, 0.14, 0xd8cfb8, S.stone, 0, 5.2, f + 0.12); b.box(W + 0.5, 0.4, D + 0.5, 0xc9b48c, S.stone, 0, H + 0.3, z); b.roof(W, D, 2.6, SLATE, S.roof, 0, H + 0.6, z, { gable: BR, gsurf: S.brick, over: 0.25 });
  b.box(W * 0.62, 0.7, 1.5, 0x4a5157, S.plain, 0, H + 2.7, z); b.box(W * 0.6, 0.45, 1.62, GLASS, S.glass, 0, H + 2.82, z); b.box(W * 0.66, 0.14, 1.9, SLATE, S.plain, 0, H + 3.4, z); ends(b, 2, 3, 2, -W / 2, -1, 0xc9b48c, 1, 3); ends(b, 2, 3, 2, W / 2, 1, 0xc9b48c, 1, 3);
  b.box(10.4, 4.2, 4.4, BR, S.brick, -1, 0, -4.4); b.roof(10.4, 4.4, 1.5, SLATE, S.roof, -1, 4.2, -4.4, { gable: BR, gsurf: S.brick, over: 0.2 }); b.windows(4, 7.6, 1.3, -6.6, { x: -1, ww: 0.9, wh: 1.7, face: -1, lintel: 0xc9b48c });
  for (const x of [-3.6, 1.4]) { b.box(2, 3, 2, DARK, S.brick, x, 3.4, -5); b.cyl(0.85, 0.56, 13, BR, S.brick, x, 6, -5, 12); b.cyl(0.74, 0.78, 0.5, 0xc9b48c, S.stone, x, 18.6, -5, 12); b.smoke.push([x, 19.4, -5, 1.5]); }
  b.add(new THREE.ConeGeometry(1.7, 1.5, 9).translate(0, 0.75, 0), 0x1d1c1c, S.soil, 6, 0, -5.2); b.box(0.1, 1.1, 4, 0x4b3626, S.wood, 4.3, 0, -5);
  for (const x of [-6.6, 6.6]) { b.cyl(0.14, 0.1, 9, 0x5a4630, S.wood, x, 0, 7, 7); for (const y of [7.4, 8.2]) { b.box(1.9, 0.13, 0.13, 0x5a4630, S.wood, x, y, 7); for (const s of [-0.8, -0.35, 0.35, 0.8]) b.cyl(0.06, 0.05, 0.18, 0xdfe3df, S.plain, x + s, y + 0.13, 7, 6); } }
  for (const s of [-0.8, -0.35, 0.35, 0.8]) b.box(13.2, 0.025, 0.025, 0x1e1e1e, S.plain, 0, 8.4, 7 + s * 0.02 + s * 0.1);
  return b.done();
}
// the arc lamp: a tall iron post with a crook at the top and one white globe hung from it
function arclamp() {
  const b = new Builder(), C = 0x23302b; b.cyl(0.2, 0.14, 0.7, C, S.plain, 0, 0, 0, 8); b.cyl(0.085, 0.055, 5.3, C, S.plain, 0, 0.6, 0, 8); b.cyl(0.12, 0.12, 0.1, C, S.plain, 0, 2.1, 0, 8);
  b.add(new THREE.TorusGeometry(0.45, 0.04, 6, 12, Math.PI), C, S.plain, 0, 5.8, 0.45, Math.PI / 2); b.cyl(0.05, 0.05, 0.3, C, S.plain, 0, 5.5, 0.9, 6); b.cyl(0.2, 0.08, 0.16, C, S.plain, 0, 5.42, 0.9, 10); b.ball(0.24, 0xf4f4ea, S.lamp, 0, 5.2, 0.9);
  return b.done();
}
export const civicShapes = () => ({ powerhouse: powerhouse(), lamp_5: arclamp(), customs: customs(), college: college(), clothhall: clothhall(), arsenal: arsenal() });
