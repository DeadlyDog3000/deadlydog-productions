// Buildings. Two kinds: models carried over from Forester: Reckoning (each baked down to one
// painted shape, so a street of forty houses is one draw), and the ones made here in code
// for the years Reckoning never reached: cottages, terraces, factory, gasworks, railway.
import * as THREE from "../lib/three.module.min.js";
import { GLTFLoader } from "../lib/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "../lib/utils/BufferGeometryUtils.js";
import { S, surfOf, paint, Builder, THATCH, PLASTER, OAK, BRICK, SLATE, STONE, SOOTBRICK, IRON, CREAM } from "./shape.js";
import { dims, typeOf, defaultPlan } from "./plan.js";
import { raiseBuilding, raiseLot, raiseSheets, HAND_COUNT, mannerKey } from "./raise.js";
import { carriage, cart, loadFigures } from "./figures.js";
import { decorShapes } from "./decor.js";
import { loadShips } from "./boats.js";
import { wonderShapes } from "./wonders.js";
import { civicShapes } from "./civic.js";
import { rubble } from "./ruins.js";
export { S };

// ---- made here -------------------------------------------------------------------------------

function timbers(b, w, h, d, n, y = 0) {
  for (const f of [1, -1]) {
    for (let i = 0; i <= n; i++) b.box(0.18, h, 0.1, OAK, S.wood, -w / 2 + 0.09 + (w - 0.18) * i / n, y, f * (d / 2 + 0.02));
    b.box(w, 0.18, 0.1, OAK, S.wood, 0, y + h - 0.18, f * (d / 2 + 0.03)); b.box(w, 0.16, 0.1, OAK, S.wood, 0, y + h * 0.5, f * (d / 2 + 0.03));
    b.box(0.1, 0.18, d, OAK, S.wood, f * (w / 2 + 0.02), y + h - 0.18, 0);
    for (let i = 0; i <= 2; i++) b.box(0.1, h, 0.18, OAK, S.wood, f * (w / 2 + 0.02), y, -d / 2 + 0.09 + (d - 0.18) * i / 2);
  }
}
function cottage(v) {
  const b = new Builder(), w = 6.2, d = 4.8, h = 2.3, wall = [PLASTER, 0xcdb690, 0xdcd6c8][v % 3];
  b.box(w + 0.2, 0.4, d + 0.2, STONE, S.stone); b.box(w, h, d, wall, S.plaster, 0, 0.3, 0); timbers(b, w, h, d, 5, 0.3);
  b.roof(w, d, 3.3, THATCH, S.thatch, 0, 0.3 + h, 0, { over: 0.55, gable: wall, thick: 0.34 });
  b.box(0.95, 1.85, 0.12, 0x5d4029, S.wood, -0.6, 0.35, d / 2 + 0.06); b.windows(1, 0, 1.1, d / 2 + 0.03, { x: 1.4, ww: 0.75, wh: 0.75, frame: OAK, sill: false }); b.windows(1, 0, 1.1, d / 2 + 0.03, { x: -2.1, ww: 0.6, wh: 0.7, frame: OAK, sill: false });
  b.stack(1.7, 0x8a7a68, 1.6, 4.6, -0.5, 0.7, 0.45);
  // the plot: a wattle fence, a woodpile, a patch of beans
  for (let i = 0; i < 6; i++) b.box(1.28, 0.75, 0.07, 0x6f5a3e, S.wood, -3.3 + i * 1.32, 0, -3.7);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) b.add(new THREE.CylinderGeometry(0.13, 0.13, 1, 6).rotateX(Math.PI / 2), 0x7a5d3d, S.wood, 2.2 + i * 0.27 - r * -0.13, 0.13 + r * 0.23, -2.95);
  return b.done();
}
function terrace(v) {
  const b = new Builder(), w = 7.9, d = 6.6, h = 10.6, wall = [0x8f5440, 0x9a6a4e, 0x7d4536][v % 3];
  b.box(w, h, d, wall, S.brick); b.box(w + 0.1, 1.1, d + 0.1, 0xb9ae97, S.stone);
  for (const y of [3.7, 6.7]) b.box(w + 0.12, 0.2, d + 0.12, CREAM, S.stone, 0, y, 0);
  b.box(w + 0.3, 0.35, d + 0.4, CREAM, S.stone, 0, h - 0.3, 0);
  b.roof(w, d, 2.7, SLATE, S.roof, 0, h, 0, { over: 0.15, gable: wall, gsurf: S.brick });
  for (const s of [-1, 1]) {                                    // two doors, two bays: a pair of houses to the plot
    const x = s * 2;
    b.box(2, 3.5, 0.9, wall, S.brick, x + s * 0.75, 0, d / 2 + 0.4); b.box(2.2, 0.2, 1.1, CREAM, S.stone, x + s * 0.75, 3.5, d / 2 + 0.4);
    b.windows(2, 0.95, 1.4, d / 2 + 0.86, { x: x + s * 0.75, ww: 0.72, wh: 1.7, lintel: CREAM });
    b.box(1, 2.4, 0.1, [0x27402f, 0x3a2024, 0x22304a][v % 3], S.wood, x - s * 1.15, 0.5, d / 2 + 0.04); b.box(1.2, 0.25, 0.35, CREAM, S.stone, x - s * 1.15, 3, d / 2 + 0.1); b.box(1.2, 0.45, 0.8, 0xaaa08d, S.stone, x - s * 1.15, 0, d / 2 + 0.4);
  }
  for (const y of [4.4, 7.4]) { b.windows(4, 5.9, y, d / 2, { ww: 0.85, wh: 1.65, lintel: CREAM }); b.windows(4, 5.9, y, -d / 2, { ww: 0.85, wh: 1.5, face: -1 }); }
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.45); b.box(0.75, 3.4, 1.9, wall, S.brick, x, h + 0.5, 0); for (let i = 0; i < 3; i++) b.cyl(0.13, 0.1, 0.5, 0xa8633f, S.plain, x, h + 3.9, -0.6 + i * 0.6, 7); b.smoke.push([x, h + 4.6, 0, 0.8]); }
  return b.done();
}
function farmstead(t, v = 0) {
  const b = new Builder(), late = t >= 3, w = 12, d = 7, h = 2.7, wall = late ? BRICK : PLASTER, X = -5, Z = -7;
  // the long hall-house: people at one end, cattle at the other, hay over both
  b.box(w, h, d, wall, late ? S.brick : S.plaster, X, 0.2, Z); if (!late) { const c = new Builder(); timbers(c, w, h, d, 8, 0.2); for (const p of c.parts) { p.translate(X, 0, Z); b.parts.push(p); } }
  b.roof(w, d, 5, late ? 0x8d4a36 : THATCH, late ? S.roof : S.thatch, X, h + 0.2, Z, { over: 0.6, gable: late ? BRICK : 0x6a5036, gsurf: late ? S.brick : S.wood, thick: late ? 0.15 : 0.36, hip: v === 1 ? 0.42 : 0 });
  if (v === 2) { b.box(w + 0.3, 0.9, d + 0.3, 0x8a8273, S.stone, X, 0, Z); b.box(3.4, 2.2, 2.6, wall, late ? S.brick : S.plaster, X - 3.6, 0.2, Z - d / 2 - 1.2); b.add(new THREE.BoxGeometry(3.8, 0.14, 3.2), late ? 0x8d4a36 : THATCH, late ? S.roof : S.thatch, X - 3.6, 2.75, Z - d / 2 - 1.3, 0, -0.32); }
  b.box(2.7, 2.6, 0.12, 0x5b422b, S.wood, X - 3, 0.2, Z + d / 2 + 0.06); b.windows(3, 4, 1.2, Z + d / 2 + 0.04, { x: X + 3, ww: 0.7, wh: 0.8, frame: OAK, sill: false });
  b.stack(2.2, 0x8a7a68, X + 4, h + 4, Z, 0.7, 0.4);
  // barn, ricks, cart
  b.box(6, v === 2 ? 3.8 : 3, 4.6, v === 1 ? (late ? BRICK : 0x7d6a52) : 0x6e553a, v === 1 && late ? S.brick : S.wood, 7, 0, -8.5); if (v === 2) b.box(0.9, 0.9, 0.1, 0x3b2e24, S.wood, 7, 2.6, -6.15); if (v === 1) { b.box(2.6, 2.1, 2.4, 0x6e553a, S.wood, 10.2, 0, -9.4); b.add(new THREE.BoxGeometry(3, 0.12, 2.9), late ? 0x7d4534 : THATCH, late ? S.roof : S.thatch, 10.3, 2.35, -9.4, 0, 0, -0.3); } b.roof(6, 4.6, v === 2 ? 3.1 : 2.4, late ? 0x7d4534 : THATCH, late ? S.roof : S.thatch, 7, v === 2 ? 3.8 : 3, -8.5, { gable: 0x6e553a, gsurf: S.wood, thick: 0.25 }); b.box(2.2, 2.4, 0.1, 0x4c3926, S.wood, 7, 0, -6.15);
  if (v === 2) { b.cyl(0.09, 0.07, 3.6, 0x6f5a3e, S.wood, 10.6, 0, -4.4, 6); b.box(0.9, 0.7, 0.9, 0xcdbf9f, S.wood, 10.6, 3.5, -4.4); b.add(new THREE.ConeGeometry(0.85, 0.7, 4).rotateY(Math.PI / 4), 0x5d4534, S.wood, 10.6, 4.55, -4.4); }
  for (const [x, z, s] of v === 1 ? [[2.8, -9.6, 1.1], [2.6, -6.4, 0.9], [3.4, -8, 0.7]] : v === 2 ? [[2.8, -9.4, 1.25]] : [[2.8, -9.6, 1.1], [2.6, -6.4, 0.9]]) { b.cyl(1.2 * s, 1.35 * s, 1.8 * s, 0xb79b58, S.thatch, x, 0, z, 10); b.cyl(1.45 * s, 0.05, 1.3 * s, 0xa58a4e, S.thatch, x, 1.8 * s, z, 10); }
  return b.done();
}
function factory() {
  const b = new Builder(), w = 22.5, d = 9.6, h = 11;
  b.box(w, h, d, SOOTBRICK, S.brick, 0, 0, -2.4); b.box(w + 0.2, 0.5, d + 0.2, 0xa4977d, S.stone, 0, 0, -2.4); b.box(w + 0.3, 0.4, d + 0.3, 0x8d7a62, S.stone, 0, h - 0.2, -2.4);
  for (let i = 0; i <= 9; i++) b.box(0.5, h, 0.3, 0x6c3b2b, S.brick, -w / 2 + 0.25 + (w - 0.5) * i / 9, 0, 2.5);
  for (const y of [1.4, 4.7, 8]) { b.windows(9, w - 2.95, y, 2.4, { ww: 1.35, wh: 2, frame: 0x8b8b80, lintel: 0x9d8a6e }); b.windows(9, w - 2.95, y, -7.2, { ww: 1.35, wh: 2, frame: 0x8b8b80, face: -1 }); }
  for (let i = 0; i < 5; i++) {                               // north-light roof, saw-toothed
    const x = -w / 2 + 2.25 + i * 4.5; b.roof(4.5, d, 0, SLATE, S.roof, x, h + 0.2, -2.4, { over: 0 });
    const P = [], a = 2.25, D = d / 2, H = 2.2, v = (...k) => P.push(...k); v(-a, 0, D, a, 0, D, -a, H, D, a, 0, -D, -a, 0, -D, -a, H, -D, a, 0, D, a, 0, -D, -a, H, -D, a, 0, D, -a, H, -D, -a, H, D);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); b.add(g, SLATE, S.roof, x, h + 0.2, -2.4); b.box(0.1, 1.8, d - 0.6, 0x4a555c, S.glass, x - a - 0.02, h + 0.35, -2.4);
  }
  // engine house and the great chimney
  b.box(7, 5.5, 4.4, SOOTBRICK, S.brick, -7, 0, 5); b.roof(7, 4.4, 1.8, SLATE, S.roof, -7, 5.5, 5, { gable: SOOTBRICK, gsurf: S.brick, over: 0.2 }); b.windows(3, 4.4, 1.2, 7.2, { x: -7, ww: 1, wh: 2.8, lintel: 0x9d8a6e });
  b.box(3.2, 4, 3.2, SOOTBRICK, S.brick, -0.6, 0, 5); b.cyl(1.35, 0.85, 25, 0x7c4632, S.brick, -0.6, 4, 5, 16); b.cyl(1.1, 1.1, 0.5, 0x8d7a62, S.stone, -0.6, 28, 5, 16); b.smoke.push([-0.6, 29.5, 5, 3.4]);
  b.box(3.4, 0.4, 2.2, 0x2a2826, S.stone, 7.5, 0, 5.6); for (let i = 0; i < 5; i++) b.ball(0.9 - i * 0.1, 0x1c1b1a, S.stone, 6.2 + i * 0.7, 0.4, 5.6 + (i % 2) * 0.6 - 0.3, 0.8);
  b.box(2.6, 3.4, 0.15, 0x3c3026, S.wood, 4, 0, 2.55); b.box(3, 0.4, 0.5, 0x9d8a6e, S.stone, 4, 3.4, 2.5);
  return b.done();
}
// a tower mill: a tapered, limewashed tower on a stone foot, a gallery to reach the sails from, a boarded cap.
export const HUB = [0, 8.7, 2.7];
function mill(v = 0) {
  const b = new Builder(), TAR = 0x3b2e24, WOODC = 0x6b5238, LIME = [0xd9d2c2, 0x8c4a35, 0x4a3b2e][v], WS = [S.plaster, S.brick, S.wood][v], SIDES = v === 2 ? 8 : 14;
  b.cyl(2.8, 2.7, 0.9, 0x8d8371, S.stone, 0, 0, 0, 14); b.cyl(2.5, 1.7, 8.3, LIME, WS, 0, 0.5, 0, SIDES); if (v === 1) for (const y of [3.9, 6.9]) b.cyl(2.5 - (y - 0.5) * 0.096 + 0.04, 2.5 - (y - 0.3) * 0.096 + 0.04, 0.2, CREAM, S.stone, 0, y, 0, 14); if (v === 2) b.cyl(2.75, 2.6, 1.6, 0x8c4a35, S.brick, 0, 0.5, 0, 8);
  b.cyl(3.35, 3.35, 0.14, WOODC, S.wood, 0, 3.1, 0, 14); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.cyl(0.05, 0.05, 0.95, TAR, S.wood, Math.cos(a) * 3.25, 3.2, Math.sin(a) * 3.25, 5); if (i % 2 === 0) b.add(new THREE.BoxGeometry(0.1, 0.1, 1.5).translate(0, 0, 0.75), TAR, S.wood, Math.cos(a) * 2.2, 2.35, Math.sin(a) * 2.2, Math.PI / 2 - a, -0.55); }
  b.add(new THREE.TorusGeometry(3.25, 0.045, 4, 28).rotateX(Math.PI / 2), TAR, S.wood, 0, 4.15, 0);
  b.box(1.0, 2.0, 0.16, TAR, S.wood, 0, 0.9, 2.46); for (const [y, r] of [[4.6, 2.1], [6.5, 1.91]]) for (const a of [0.9, -0.9, Math.PI]) b.add(new THREE.BoxGeometry(0.55, 0.8, 0.2), 0x22262b, S.glass, Math.sin(a) * r, y, Math.cos(a) * r, a);
  b.add(new THREE.SphereGeometry(1.95, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1.12), TAR, S.wood, 0, 8.7, 0.1); b.cyl(2.0, 1.95, 0.22, TAR, S.wood, 0, 8.6, 0.1, 14);
  b.add(new THREE.CylinderGeometry(0.17, 0.2, 1.5, 8).rotateX(Math.PI / 2), TAR, S.wood, HUB[0], HUB[1], HUB[2] - 0.75); b.add(new THREE.BoxGeometry(0.16, 0.16, 5.6).translate(0, 0, -2.8), TAR, S.wood, 0, 8.9, -1.6, 0, -0.9);
  return b.done();
}
// its four sails: stocks, bars and cloth, standing at the hub so they can be drawn as they are or turned about it
function sails() {
  const b = new Builder(), TAR = 0x3b2e24, CLOTH = 0xd6ccb0;
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 8).rotateX(Math.PI / 2), TAR, S.wood, ...HUB);
  for (let k = 0; k < 4; k++) { const rz = k * Math.PI / 2 + 0.5; b.add(new THREE.BoxGeometry(0.15, 4.4, 0.12).translate(0, 2.2, 0), TAR, S.wood, ...HUB, 0, 0, rz); b.add(new THREE.BoxGeometry(0.95, 3.3, 0.03).translate(0.56, 2.7, 0.03), CLOTH, S.cloth, ...HUB, 0, 0, rz); for (const y of [1.05, 1.9, 2.75, 3.6, 4.35]) b.add(new THREE.BoxGeometry(1.0, 0.06, 0.08).translate(0.56, y, 0), TAR, S.wood, ...HUB, 0, 0, rz); b.add(new THREE.BoxGeometry(0.05, 3.3, 0.08).translate(1.05, 2.7, 0), TAR, S.wood, ...HUB, 0, 0, rz); }
  return b.done();
}
// what stands before an inn: its sign on a post, a bench and table, and the barrels waiting for the drayman
// the cemetery: a walled yard with a gate to the street, a gravel walk up to a small chapel, and a yew at each front corner
function cemetery() {
  const b = new Builder(), ST = 0x9a9383, DK = 0x7f796b, IRON = 0x2b2d30, R = 7.7;
  for (const s of [-1, 1]) { b.box(0.4, 1.2, R * 2, ST, S.stone, s * R, 0, 0); b.box(0.5, 0.1, R * 2 + 0.1, DK, S.stone, s * R, 1.2, 0); b.box(R - 1.2, 1.2, 0.4, ST, S.stone, s * (R + 1.2) / 2, 0, R); b.box(R - 1.1, 0.1, 0.5, DK, S.stone, s * (R + 1.2) / 2, 1.2, R); b.box(0.6, 2.1, 0.6, ST, S.stone, s * 1.35, 0, R); b.box(0.74, 0.14, 0.74, DK, S.stone, s * 1.35, 2.1, R); b.ball(0.2, DK, S.stone, s * 1.35, 2.42, R); for (let k = 0; k < 4; k++) b.box(0.04, 1.5, 0.04, IRON, S.plain, s * (0.2 + k * 0.28), 0.1, R); b.box(1.1, 0.05, 0.05, IRON, S.plain, s * 0.6, 1.5, R); b.box(1.1, 0.05, 0.05, IRON, S.plain, s * 0.6, 0.3, R);
    b.cyl(0.16, 0.12, 0.9, 0x4a3a2a, S.wood, s * 6.5, 0, 6.3, 7); b.add(new THREE.ConeGeometry(1.25, 4.6, 9), 0x24391f, S.leaf, s * 6.5, 3.1, 6.3); }
  b.box(R * 2, 1.2, 0.4, ST, S.stone, 0, 0, -R); b.box(R * 2 + 0.1, 0.1, 0.5, DK, S.stone, 0, 1.2, -R);
  b.box(4, 3.2, 5, 0xa9a292, S.stone, 0, 0, -4.6); b.box(4.2, 0.4, 5.2, DK, S.stone, 0, 0, -4.6); b.roof(5, 4, 2.4, SLATE, S.roof, 0, 3.2, -4.6, { ry: Math.PI / 2, over: 0.25, gable: 0xa9a292, gsurf: S.stone });
  b.box(1, 2, 0.1, 0x3b2e24, S.wood, 0, 0.1, -2.06); b.box(1.3, 0.16, 0.16, DK, S.stone, 0, 2.15, -2.04); b.box(0.5, 1, 0.5, 0xa9a292, S.stone, 0, 5.4, -2.5); b.box(0.1, 0.8, 0.1, IRON, S.plain, 0, 6.4, -2.5); b.box(0.44, 0.1, 0.1, IRON, S.plain, 0, 6.85, -2.5);
  for (const s of [-1, 1]) b.box(0.08, 1.2, 0.7, 0x39424a, S.glass, s * 2.01, 1.2, -4.6);
  return b.done();
}
// one grave: a mound and its stone
function grave() { const b = new Builder(); b.box(0.62, 0.14, 1.5, 0x55492f, S.plain, 0, 0, 0.1); b.box(0.52, 0.72, 0.12, 0x9c968a, S.stone, 0, 0, -0.72); b.add(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0x9c968a, S.stone, 0, 0.72, -0.72); return b.done(); }
function monument() {
  const b = new Builder(), ST = 0xb9b2a2, DK = 0x8d8778;
  b.box(4.4, 0.22, 4.4, DK, S.stone, 0, 0, 0); b.box(3.4, 0.22, 3.4, ST, S.stone, 0, 0.22, 0); b.box(2.5, 0.22, 2.5, DK, S.stone, 0, 0.44, 0);
  b.box(1.7, 0.3, 1.7, ST, S.stone, 0, 0.66, 0); b.box(1.4, 1.5, 1.4, ST, S.stone, 0, 0.96, 0); b.box(1.75, 0.2, 1.75, ST, S.stone, 0, 2.46, 0); b.box(1.5, 0.14, 1.5, DK, S.stone, 0, 2.66, 0);
  for (const a of [0, 1, 2, 3]) b.add(new THREE.BoxGeometry(0.8, 0.9, 0.04), 0x6e6a5e, S.stone, Math.sin(a * Math.PI / 2) * 0.71, 1.7, Math.cos(a * Math.PI / 2) * 0.71, a * Math.PI / 2);
  b.add(new THREE.CylinderGeometry(0.34, 0.74, 7.2, 4).rotateY(Math.PI / 4), ST, S.stone, 0, 6.4, 0); b.add(new THREE.ConeGeometry(0.34, 0.6, 4).rotateY(Math.PI / 4), DK, S.stone, 0, 10.3, 0);
  for (const [x, z] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) { b.cyl(0.09, 0.11, 0.8, IRON, S.plain, x, 0.22, z, 6); b.ball(0.12, IRON, S.plain, x, 1.06, z); }
  for (const [x, z, w, d] of [[0, -1.95, 3.9, 0.04], [0, 1.95, 3.9, 0.04], [-1.95, 0, 0.04, 3.9], [1.95, 0, 0.04, 3.9]]) b.box(w, 0.04, d, IRON, S.plain, x, 0.8, z);
  return b.done();
}
// the newspaper office: a shop front with the day's sheets hung in the window, a sign over the door, bundles tied for the carrier and a handcart; later, brick, a painted fascia and the tall flue of a steam press
function press(late) {
  const b = new Builder(), w = 5.2, d = 4.6, h = late ? 6.3 : 5.3, Z = -0.9, wall = late ? BRICK : CREAM, ws = late ? S.brick : S.plaster, DK = 0x4c3926, trim = late ? 0xd9d2c0 : 0x6b5238, F = Z + d / 2, PAPER = 0xe6dfcb, INK = 0x24211e;
  b.box(w + 0.3, 0.3, d + 0.3, 0x8d8371, S.stone, 0, 0, Z); b.box(w, h, d, wall, ws, 0, 0.3, Z);
  if (late) { b.box(w + 0.12, 0.2, 0.14, 0xd9d2c0, S.stone, 0, h + 0.12, F + 0.02); b.box(w - 0.2, 0.6, 0.1, 0x23382c, S.wood, 0, 2.95, F + 0.05); for (const y of [3.04, 3.42]) b.box(w - 0.6, 0.04, 0.03, 0xb08d3c, S.plain, 0, y, F + 0.1); }
  else { for (const x of [-w / 2 + 0.09, -1.05, w / 2 - 0.09]) b.box(0.17, h, 0.07, DK, S.wood, x, 0.3, F + 0.02); b.box(w, 0.2, 0.09, DK, S.wood, 0, 3.0, F + 0.03); b.box(w, 0.16, 0.07, DK, S.wood, 0, h + 0.14, F + 0.02); }
  b.roof(w, d, late ? 1.9 : 2.7, late ? SLATE : 0x8d4a36, S.roof, 0, h + 0.3, Z, { over: 0.4, gable: wall, gsurf: ws });
  // the door, and the window with the sheets pegged up in it
  b.box(1.0, 2.1, 0.14, DK, S.wood, -1.8, 0.3, F + 0.05); b.box(1.3, 0.14, 0.5, 0x8d8371, S.stone, -1.8, 0.16, F + 0.3);
  b.box(2.9, 1.75, 0.1, INK, S.glass, 0.85, 0.95, F + 0.02); for (const y of [0.83, 2.7]) b.box(3.1, 0.13, 0.2, trim, S.wood, 0.85, y, F + 0.05); for (const x of [-0.62, 0.85, 2.32]) b.box(0.09, 1.75, 0.13, trim, S.wood, x, 0.95, F + 0.05);
  for (const x of [-0.25, 0.42, 1.28, 1.95]) for (const y of [1.08, 1.82]) b.box(0.44, 0.58, 0.02, PAPER, S.plain, x, y, F + 0.085);
  b.windows(3, 3.6, late ? 3.95 : 3.55, F + 0.03, { ww: 0.62, wh: 1.25, frame: trim }); b.windows(2, 2.4, 1.4, Z - d / 2 - 0.03, { ww: 0.62, wh: 1.4, frame: trim, face: -1 });
  // the sign hung out over the door on an iron bracket
  b.box(0.05, 0.05, 1.0, IRON, S.plain, -1.8, 3.3, F + 0.5); b.box(0.05, 0.62, 0.72, DK, S.wood, -1.8, 2.68, F + 0.6); b.box(0.07, 0.4, 0.5, PAPER, S.plain, -1.8, 2.79, F + 0.6);
  // bundles for the carrier, and the handcart they go out on
  for (const [x, z, n] of [[-0.4, 0.75, 3], [0.2, 0.8, 2]]) for (let k = 0; k < n; k++) { b.box(0.5, 0.2, 0.36, PAPER, S.plain, x, k * 0.21, F + z, k * 0.2); b.box(0.06, 0.21, 0.38, 0x7a6a4c, S.plain, x, k * 0.21, F + z, k * 0.2); }
  b.box(1.15, 0.1, 0.72, 0x6b5238, S.wood, 1.9, 0.62, F + 0.95); for (const z of [0.6, 1.3]) b.box(1.15, 0.26, 0.05, 0x6b5238, S.wood, 1.9, 0.7, F + z); for (const z of [0.52, 1.38]) b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 12).rotateX(Math.PI / 2), 0x3b2e24, S.wood, 1.9, 0.36, F + z);
  for (const z of [0.66, 1.24]) b.box(0.9, 0.05, 0.05, 0x3b2e24, S.wood, 2.9, 0.7, F + z); b.box(0.06, 0.6, 0.06, 0x3b2e24, S.wood, 1.5, 0.02, F + 0.95); b.box(0.7, 0.24, 0.5, PAPER, S.plain, 1.85, 0.72, F + 0.95);
  if (late) b.stack(4.6, 0x74412f, 1.9, h - 1.2, Z - 1.5, 0.7, 0.7); else b.stack(1.7, 0x8a7a68, 1.7, h + 1.6, Z - 0.5, 0.55, 0.3);
  return b.done();
}
function school(late) {
  const b = new Builder(), w = 5.6, d = 4.4, h = 3.3, Z = -1.0, wall = late ? BRICK : CREAM, ws = late ? S.brick : S.plaster, TAR = 0x3b2e24, trim = late ? 0xd9d2c0 : 0x6b5238;
  b.box(w + 0.3, 0.3, d + 0.3, 0x8d8371, S.stone, 0, 0, Z); b.box(w, h, d, wall, ws, 0, 0.3, Z);
  b.roof(w, d, 2.5, late ? SLATE : 0x8d4a36, S.roof, 0, h + 0.3, Z, { over: 0.45, gable: wall, gsurf: ws });
  b.box(1.1, 2.15, 0.14, 0x4c3926, S.wood, 0, 0.3, Z + d / 2 + 0.05); b.box(1.4, 0.16, 0.2, trim, S.stone, 0, 2.47, Z + d / 2 + 0.06); b.box(1.7, 0.16, 0.7, 0x8d8371, S.stone, 0, 0.14, Z + d / 2 + 0.4);
  for (const x of [-1.85, 1.85]) b.windows(2, 0.95, 1.35, Z + d / 2 + 0.03, { x, ww: 0.62, wh: 1.5, frame: trim });
  b.windows(3, 3.4, 1.35, Z - d / 2 - 0.03, { ww: 0.62, wh: 1.5, frame: trim, face: -1 });
  // the bell in its turret on the ridge
  const ty = h + 0.3 + 2.5; for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) b.box(0.09, 1.0, 0.09, TAR, S.wood, x, ty - 0.1, Z + z); b.box(0.8, 0.5, 0.8, wall, ws, 0, ty - 0.45, Z);
  b.add(new THREE.ConeGeometry(0.66, 0.8, 4).rotateY(Math.PI / 4), late ? SLATE : 0x8d4a36, S.roof, 0, ty + 1.3, Z); b.add(new THREE.CylinderGeometry(0.12, 0.24, 0.34, 8), 0xb08d3c, S.plain, 0, ty + 0.5, Z); b.cyl(0.02, 0.02, 0.23, IRON, S.plain, 0, ty + 0.67, Z, 4);
  b.stack(1.6, 0x8a7a68, 2.0, h + 1.5, Z - 0.6, 0.55, 0.3);
  // the yard: a paling along the street with a gap at the door, and a bench under the window
  for (let i = 0; i < 15; i++) { const x = -3.5 + i * 0.5; if (Math.abs(x) < 0.9) continue; b.box(0.09, 0.85, 0.05, 0xcfc8b6, S.wood, x, 0, 3.55); } for (const sx of [-1, 1]) { b.box(2.7, 0.07, 0.04, 0xcfc8b6, S.wood, sx * 2.25, 0.55, 3.52); b.box(0.12, 1.0, 0.12, 0xbdb5a2, S.wood, sx * 0.95, 0, 3.55); }
  b.box(1.5, 0.07, 0.34, 0x6b5238, S.wood, -1.85, 0.42, Z + d / 2 + 0.75); for (const x of [-2.5, -1.2]) b.box(0.07, 0.42, 0.3, TAR, S.wood, x, 0, Z + d / 2 + 0.75);
  return b.done();
}
// livery stables: a low range of loose boxes with half doors, a hay loft over, a lantern, a mounting block and a trough
function stables() {
  const b = new Builder(), TAR = 0x3b2e24, W = 7, D = 4.6;
  b.box(W, 0.3, D, 0x8a8273, S.stone, 0, 0, -0.6); b.box(W - 0.2, 2.5, D - 0.2, BRICK, S.brick, 0, 0.3, -0.6); b.box(W - 0.2, 1.1, D - 0.2, 0x6b5238, S.wood, 0, 2.8, -0.6);
  b.roof(W - 0.2, D - 0.2, 2.0, 0x8d4a36, S.roof, 0, 3.9, -0.6, { over: 0.4, gable: 0x6b5238, gsurf: S.wood });
  for (const x of [-2.4, 0, 2.4]) { b.box(1.5, 2.2, 0.1, 0x241c16, S.plain, x, 0.3, 1.66); b.box(1.5, 1.1, 0.12, 0x5d4534, S.wood, x, 0.3, 1.7); b.box(1.6, 0.1, 0.14, TAR, S.wood, x, 1.4, 1.7); b.box(1.7, 0.16, 0.14, CREAM, S.stone, x, 2.5, 1.68); }
  b.box(1.1, 0.45, 0.1, 0x241c16, S.plain, 0, 2.82, 1.66); b.box(0.12, 0.12, 1.2, TAR, S.wood, 0, 3.3, 2.1); b.box(0.2, 0.3, 0.2, 0xffd9a0, S.lamp, 3.2, 2.3, 1.85);
  b.box(0.9, 0.5, 0.6, 0x8a8273, S.stone, 3.2, 0, 2.6); b.box(0.5, 0.25, 0.6, 0x8a8273, S.stone, 3.45, 0.5, 2.6);
  b.box(1.8, 0.5, 0.6, 0x6b5238, S.wood, -2.6, 0, 2.7); b.box(1.6, 0.04, 0.44, 0x2d4a4c, S.pond, -2.6, 0.48, 2.7);
  for (const [x, z] of [[-0.6, 2.9], [0.5, 3.1], [-0.1, 3.4]]) b.ball(0.38, 0xb9a05a, S.thatch, x, 0.18, z, 0.6);
  return b.done();
}
// a granary: weatherboard on stone staddles, a flight of steps, a hoist under the gable
function granary() {
  const b = new Builder(), TAR = 0x3b2e24, W = 5, D = 5.4;
  for (const x of [-2, 0, 2]) for (const z of [-2.2, 0, 2.2]) { b.cyl(0.22, 0.3, 0.7, 0x9a9384, S.stone, x, 0, z, 8); b.cyl(0.5, 0.5, 0.14, 0x9a9384, S.stone, x, 0.7, z, 10); }
  b.box(W, 0.2, D, TAR, S.wood, 0, 0.84, 0); b.box(W - 0.3, 3.6, D - 0.3, 0x6b5238, S.wood, 0, 1.04, 0); for (let i = 0; i < 9; i++) b.box(W - 0.24, 0.05, D - 0.24, 0x57432e, S.wood, 0, 1.3 + i * 0.4, 0);
  b.roof(D - 0.3, W - 0.3, 2.3, THATCH, S.thatch, 0, 4.64, 0, { ry: Math.PI / 2, over: 0.5, gable: 0x6b5238, gsurf: S.wood, thick: 0.3 });
  b.box(1.1, 1.9, 0.1, 0x3b2e24, S.wood, 0, 1.04, D / 2 - 0.1); b.box(0.9, 0.9, 0.1, 0x241c16, S.plain, 0, 3.4, D / 2 - 0.1); b.box(0.12, 0.12, 1.3, TAR, S.wood, 0, 5.4, D / 2 + 0.4);
  for (let i = 0; i < 4; i++) b.box(1.3, 0.22, 0.34, 0x7a6446, S.wood, 0, i * 0.22, D / 2 + 1.3 - i * 0.34);
  for (const [x, z] of [[1.6, 3.2], [2.1, 3.0], [1.8, 3.5]]) b.ball(0.34, 0xa39472, S.cloth, x, 0.2, z, 0.75);
  return b.done();
}
// what an extension adds on the next plot: a wing of its own, timber and thatch early, brick and tile later
function wing(late) {
  const b = new Builder(), W = 6.2, D = 5.6, wall = late ? BRICK : PLASTER;
  b.box(W + 0.2, 0.3, D + 0.2, 0x8a8273, S.stone, 0, 0, 0); b.box(W, 2.7, D, wall, late ? S.brick : S.plaster, 0, 0.3, 0);
  if (!late) for (const x of [-W / 2, -1, 1, W / 2]) for (const z of [-D / 2, D / 2]) b.box(0.16, 2.7, 0.16, OAK, S.wood, x, 0.3, z);
  b.roof(W, D, 2.2, late ? 0x8d4a36 : THATCH, late ? S.roof : S.thatch, 0, 3.0, 0, { over: 0.55, gable: late ? BRICK : 0x6a5036, gsurf: late ? S.brick : S.wood, thick: late ? 0.15 : 0.32 });
  b.box(1.9, 2.2, 0.1, 0x5d4534, S.wood, 0, 0.3, D / 2 + 0.02); for (const x of [-2.1, 2.1]) b.box(0.7, 0.8, 0.08, 0x22262b, S.glass, x, 1.5, D / 2 + 0.02);
  b.box(0.5, 2.0, 0.5, late ? BRICK : 0x8a8273, late ? S.brick : S.stone, W / 2 - 0.8, 4.0, -0.6);
  return b.done();
}
// a rick: the harvest stacked in the yard and thatched against the rain; and one sheaf, for carrying
function rick() { const b = new Builder(); b.cyl(1.7, 1.5, 0.25, 0x6b5238, S.wood, 0, 0, 0, 12); b.cyl(1.9, 1.6, 2.1, 0xc2a85a, S.thatch, 0, 0.25, 0, 12); b.add(new THREE.ConeGeometry(2.1, 1.6, 12), 0xb59848, S.thatch, 0, 3.15, 0); b.ball(0.14, 0x8f7a3a, S.thatch, 0, 3.98, 0); return b.done(); }
function sheaf() { const b = new Builder(); b.add(new THREE.CylinderGeometry(0.2, 0.12, 0.75, 7).rotateZ(Math.PI / 2), 0xc9ad5c, S.thatch, 0, 0, 0); b.add(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 7).rotateZ(Math.PI / 2), 0x8f7a3a, S.thatch, 0.05, 0, 0); return b.done(); }
function innyard() {
  const b = new Builder(), TAR = 0x3b2e24, WOODC = 0x6b5238;
  b.cyl(0.09, 0.08, 3.6, TAR, S.wood, 3.1, 0, 3.3, 6); b.box(1.25, 0.08, 0.08, TAR, S.wood, 2.5, 3.4, 3.3);
  b.box(1.7, 0.07, 0.75, WOODC, S.wood, -2.3, 0.72, 3.2); for (const [x, z] of [[-3.0, 2.95], [-1.6, 2.95], [-3.0, 3.45], [-1.6, 3.45]]) b.box(0.08, 0.72, 0.08, TAR, S.wood, x, 0, z); for (const z of [2.5, 3.9]) { b.box(1.7, 0.06, 0.3, WOODC, S.wood, -2.3, 0.42, z); for (const x of [-3.0, -1.6]) b.box(0.07, 0.42, 0.24, TAR, S.wood, x, 0, z); }
  for (const [x, z, h] of [[1.35, 3.0, 0.95], [1.95, 3.35, 0.95], [1.6, 3.15, 0]]) { if (h) { b.cyl(0.3, 0.3, h, 0x6a4a2c, S.wood, x, 0, z, 10); b.cyl(0.36, 0.36, 0.5, 0x7a5632, S.wood, x, 0.22, z, 10); for (const y of [0.12, 0.8]) b.cyl(0.315, 0.315, 0.05, 0x2a2a2a, S.plain, x, y, z, 10); } }
  b.cyl(0.07, 0.06, 0.16, 0x9a8f7a, S.plain, -2.6, 0.79, 3.1, 8); b.cyl(0.07, 0.06, 0.16, 0x9a8f7a, S.plain, -2.0, 0.79, 3.3, 8);
  return b.done();
}
function gasworks() {
  const b = new Builder();
  for (const [x, z, r, h] of [[-3.3, -2.7, 4, 5.4], [3.8, 3.5, 3.3, 3.6]]) {
    b.cyl(r + 0.25, r + 0.25, 0.8, 0x8d8371, S.stone, x, 0, z, 26); b.cyl(r, r, h, 0x5e6258, S.plain, x, 0.5, z, 26); b.cyl(r, 0.3, 0.9, 0x555a52, S.plain, x, h + 0.5, z, 26);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, X = x + Math.cos(a) * (r + 0.4), Z = z + Math.sin(a) * (r + 0.4); b.cyl(0.14, 0.12, 8.4, IRON, S.plain, X, 0, Z, 6); for (const y of [4.2, 8.2]) b.box((r + 0.4) * 0.63, 0.16, 0.1, IRON, S.plain, x + Math.cos(a + 0.314) * (r + 0.4) * 0.95, y, z + Math.sin(a + 0.314) * (r + 0.4) * 0.95, -a - 0.314 + Math.PI / 2); }
  }
  b.box(6.4, 4.4, 4.4, SOOTBRICK, S.brick, 4, 0, -4.9); b.roof(6.4, 4.4, 2, SLATE, S.roof, 4, 4.4, -4.9, { gable: SOOTBRICK, gsurf: S.brick, over: 0.2 }); b.windows(3, 4, 1.2, -2.7, { x: 4, ww: 0.95, wh: 2, lintel: 0x9d8a6e });
  b.cyl(0.75, 0.5, 13, 0x7c4632, S.brick, 6.5, 0, -1.6, 12); b.smoke.push([6.5, 13.4, -1.6, 1.6]);
  b.box(5, 3, 3.6, SOOTBRICK, S.brick, -4.6, 0, 5.4); b.roof(5, 3.6, 1.5, SLATE, S.roof, -4.6, 3, 5.4, { gable: SOOTBRICK, gsurf: S.brick, over: 0.2 });
  return b.done();
}
function station() {
  const b = new Builder(), Y = 0xa87352;
  b.box(26, 6.4, 8, Y, S.brick, 0, 0, 1.5); b.box(26.3, 0.9, 8.3, STONE, S.stone, 0, 0, 1.5); b.box(26.4, 0.4, 8.5, CREAM, S.stone, 0, 6.2, 1.5); b.roof(26, 8, 2.8, SLATE, S.roof, 0, 6.5, 1.5, { hip: 0.22, over: 0.5 });
  b.box(8.4, 9.4, 9.4, Y, S.brick, 0, 0, 1.9); b.box(8.8, 0.45, 9.8, CREAM, S.stone, 0, 9.2, 1.9); b.roof(9.4, 8.4, 3.2, SLATE, S.roof, 0, 9.6, 1.9, { ry: Math.PI / 2, gable: Y, gsurf: S.brick, over: 0.3 });
  b.windows(3, 5, 5.4, 6.6, { ww: 1.1, wh: 2.6, lintel: CREAM }); for (const x of [-2.4, 0, 2.4]) { b.box(1.5, 3.2, 0.12, 0x3b4a3a, S.wood, x, 0.2, 6.64); b.box(1.9, 0.3, 0.3, CREAM, S.stone, x, 3.4, 6.64); }
  b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 24).rotateX(Math.PI / 2), 0xf0ead8, S.lamp, 0, 10.6, 6.75); b.box(0.07, 0.6, 0.05, IRON, S.plain, 0, 10.6, 6.86); b.box(0.45, 0.07, 0.05, IRON, S.plain, 0.2, 10.56, 6.86);
  for (const s of [-1, 1]) { b.windows(4, 6.4, 1.4, 5.5, { x: s * 8.6, ww: 1.1, wh: 3, lintel: CREAM }); b.stack(3, Y, s * 9, 7.6, 1.5, 0.8, 0.6); }
  // platform and its glazed iron shed, over the line
  b.box(31, 1, 13, 0xa59c8a, S.stone, 0, 0, -9.0); b.box(31, 0.12, 0.5, 0xd5cdb8, S.stone, 0, 1, -15.2);
  for (let i = 0; i < 9; i++) for (const z of [-4.5, -14.4]) { const x = -14 + i * 3.5; b.cyl(0.13, 0.11, 4.6, 0x30403a, S.plain, x, 1, z, 7); }
  b.roof(31, 10.4, 1.9, 0x59636a, S.roof, 0, 5.6, -9.4, { over: 0.5, gable: 0x30403a, gsurf: S.plain }); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(2.6, 0.06, 2.4), 0x6b7a80, S.glass, -12.2 + i * 3.5, 6.78, -9.4 + s * 2.6, 0, s * 0.35);
  return b.done();
}
function gardenBits() {
  const b = new Builder();
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { if (i === 3 || i === 4) continue; b.box(1.95, 0.9, 0.55, 0x3d5232, S.thatch, -6.9 + i * 1.97, 0, s * 7.3); b.box(0.55, 0.9, 1.95, 0x3d5232, S.thatch, s * 7.3, 0, -6.9 + i * 1.97); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(3, 0.12, 3, 0x55402c, S.stone, x * 3.9, 0, z * 3.9); for (let i = 0; i < 16; i++) b.ball(0.24, [0xa8473d, 0xc9b26a, 0xb9a2b8, 0x4d6b3a][i % 4], S.plain, x * 3.9 - 1.1 + (i % 4) * 0.74, 0.25, z * 3.9 - 1.1 + (i >> 2) * 0.74); }
  for (const s of [-1, 1]) { b.box(1.7, 0.08, 0.5, 0x5c452e, S.wood, 2.4 * s, 0.45, 5.6); b.box(1.7, 0.5, 0.07, 0x5c452e, S.wood, 2.4 * s, 0.5, 5.85); for (const k of [-0.7, 0.7]) b.box(0.08, 0.45, 0.45, IRON, S.plain, 2.4 * s + k, 0, 5.6); }
  return b.done();
}
// a fishing port: a net loft on the bank, a jetty on piles, a boat drawn up, nets on the rail and a stack of creels
function fishport() {
  const b = new Builder(), TARRED = 0x3b2f27;
  b.box(7.2, 1.2, 2.4, 0x6b5238, S.wood, 0, -0.6, 1.2); b.box(2.2, 0.3, 6.4, 0x6b5238, S.wood, 1.6, 0.3, 5.6); for (const [x, z] of [[0.6, 3.2], [2.6, 3.2], [0.6, 5.6], [2.6, 5.6], [0.6, 8.4], [2.6, 8.4]]) b.cyl(0.16, 0.16, 4, 0x46352a, S.wood, x, -3.2, z, 7);
  b.box(4.6, 3, 3.4, TARRED, S.wood, -1.2, 0, -1.6); b.roof(4.6, 3.4, 2.2, 0x6f5a3c, S.thatch, -1.2, 3, -1.6, { gable: TARRED, gsurf: S.wood }); b.box(1.1, 2, 0.1, 0x4c3926, S.wood, -1.2, 0, 0.12); b.box(0.1, 0.8, 0.9, 0x4c3926, S.wood, -3.52, 3.2, -1.6);
  for (const x of [-3.3, -2.3]) b.cyl(0.07, 0.07, 1.9, 0x5b442d, S.wood, x, 0.6, 2.0, 6); b.box(1.2, 0.06, 0.06, 0x5b442d, S.wood, -2.8, 2.4, 2.0); b.box(1.1, 1.3, 0.04, 0x7d7a68, S.cloth, -2.8, 1.1, 2.0);
  for (const [x, z] of [[2.9, 1.2], [3.3, 1.9], [2.7, 2.0]]) b.cyl(0.3, 0.26, 0.6, 0x8a744c, S.thatch, x, 0.6, z, 8);
  b.box(0.9, 0.34, 2.6, 0x5a4632, S.wood, -0.4, 0.6, 1.6); b.box(0.7, 0.1, 2.3, 0x3a2d22, S.wood, -0.4, 0.86, 1.6);
  return b.done();
}
// a barracks: a long plain block of two floors, a sentry box at the door, the colours on a pole and a rack of arms
function barracks() {
  const b = new Builder(), W = 0xcfc4a8, zf = 1.4;
  b.box(13.2, 5.8, 4.8, W, S.plaster, 0, 0, -1); b.roof(13.2, 4.8, 2.6, 0x7d3f30, S.roof, 0, 5.8, -1, { gable: W, gsurf: S.plaster }); b.box(13.5, 0.7, 5.0, 0x8f8a7e, S.stone, 0, 0, -1);
  b.box(1.5, 2.6, 0.12, 0x3f3024, S.wood, 0, 0, zf + 0.04); b.box(1.9, 0.3, 0.3, 0x8f8a7e, S.stone, 0, 2.6, zf + 0.1);
  for (const x of [-5.2, -3.1, 3.1, 5.2]) { b.box(0.9, 1.3, 0.08, 0x1c2026, S.glass, x, 1.3, zf + 0.03); b.box(1.06, 0.1, 0.14, 0x8f8a7e, S.stone, x, 1.2, zf + 0.05); }
  for (const x of [-5.2, -3.1, -1, 1, 3.1, 5.2]) { b.box(0.9, 1.2, 0.08, 0x1c2026, S.glass, x, 3.7, zf + 0.03); b.box(1.06, 0.1, 0.14, 0x8f8a7e, S.stone, x, 3.6, zf + 0.05); }
  b.stack(1.6, 0x8a4a38, -4, 7.2, -1); b.stack(1.6, 0x8a4a38, 4, 7.2, -1);
  b.box(0.9, 2.3, 0.9, 0x2f3b33, S.wood, 1.8, 0, zf + 0.9); b.roof(1.1, 1.1, 0.6, 0x2a2622, S.wood, 1.8, 2.3, zf + 0.9, {});
  b.cyl(0.09, 0.06, 8.4, 0x5b442d, S.wood, -6.2, 0, zf + 1.4, 8); b.box(1.7, 1.0, 0.04, 0x8a1f1c, S.cloth, -5.3, 7.2, zf + 1.4);
  b.box(2.2, 0.08, 0.3, 0x5b442d, S.wood, -2.6, 1.0, zf + 0.5); for (let k = 0; k < 5; k++) b.add(new THREE.BoxGeometry(0.07, 1.7, 0.07), 0x3a2d22, S.wood, -3.4 + k * 0.4, 0.85, zf + 0.5, 0, 0.14);
  return b.done();
}
function quay(t) {
  const b = new Builder(), late = t >= 3, wall = late ? BRICK : PLASTER, TIM = 0x6b5238, PILE = 0x46352a, TAR = 0x3a2d24, ROPE = 0x9a8a62, IRONC = 0x2b2a29, D = 0.7;
  const G = (g, col, surf, x, y, z) => b.add(g, col, surf, x, y, z), lean = (w, h, d, rx, rz) => new THREE.BoxGeometry(w, h, d).rotateX(rx || 0).rotateZ(rz || 0);
  // faces the water (+z). The wharf: in timber on piles with a planked face to the bank, or later a wall of dressed stone with a coping
  if (late) { b.box(15.6, 2.6, 5.4, 0x8d8778, S.stone, 0, -1.9, 5.9); b.box(15.8, 0.22, 0.7, 0xa9a292, S.stone, 0, D - 0.1, 8.4); for (let i = 0; i < 6; i++) b.box(0.3, 2.2, 0.26, PILE, S.wood, -6.6 + i * 2.64, -1.7, 8.72); for (let i = 0; i < 3; i++) G(new THREE.TorusGeometry(0.16, 0.035, 5, 10), IRONC, S.plain, -5.3 + i * 5.3, -0.1, 8.63); }
  else { b.box(15.6, 0.3, 5.4, TIM, S.wood, 0, D - 0.3, 5.9); b.box(15.6, 2.4, 0.2, TAR, S.wood, 0, -1.9, 3.3); for (let i = 0; i < 9; i++) for (const z of [4.6, 8.4]) b.cyl(0.19, 0.17, z > 8 ? 5.2 : 4.4, PILE, S.wood, -7.4 + i * 1.85, -4, z, 7); for (let i = 0; i < 8; i++) G(lean(0.12, 0.14, 4.3, 0.62), PILE, S.wood, -6.5 + i * 1.85, -0.9, 6.5); b.box(15.6, 0.22, 0.22, PILE, S.wood, 0, D - 0.52, 8.4); for (let i = 0; i < 26; i++) b.box(0.03, 0.02, 5.4, 0x4c3926, S.plain, -7.5 + i * 0.6, D, 5.9); }
  // a finger jetty out from it, a ladder, and mooring posts along the edge
  { const x = -5.2; b.box(3, 0.26, 5.2, late ? 0x7a6a50 : TIM, S.wood, x, D - 0.26, 11.2); for (const z of [9.6, 11.4, 13.5]) for (const u of [-1.3, 1.3]) b.cyl(0.18, 0.16, 5.4, PILE, S.wood, x + u, -4, z, 7); for (const z of [9.6, 13.5]) G(lean(2.9, 0.1, 0.12, 0, 0.45), PILE, S.wood, x, -0.5, z); for (const u of [-1.38, 1.38]) b.box(0.14, 0.14, 5.2, PILE, S.wood, x + u, D, 11.2);
    for (const u of [-0.2, 0.2]) b.box(0.06, 2.4, 0.06, PILE, S.wood, x + 1.56, -1.5, 12.4 + u); for (let k = 0; k < 6; k++) b.box(0.05, 0.05, 0.4, PILE, S.wood, x + 1.56, -1.3 + k * 0.4, 12.4); }
  for (const x of [-7.2, -2.4, 2.4, 7.2]) late ? (b.cyl(0.17, 0.13, 0.5, IRONC, S.plain, x, D, 8), b.cyl(0.24, 0.24, 0.1, IRONC, S.plain, x, D + 0.5, 8, 9)) : (b.cyl(0.16, 0.15, 0.95, PILE, S.wood, x, D, 8.1, 7), G(new THREE.TorusGeometry(0.2, 0.05, 5, 9).rotateX(Math.PI / 2), ROPE, S.plain, x, D + 0.55, 8.1));
  // the warehouse on the bank: doors to the wharf on every floor, a cathead in the gable and its fall hanging
  const H = late ? 7.6 : 6; b.box(10, H, 6.4, wall, late ? S.brick : S.plaster, -2, 0, -3); if (!late) { const c = new Builder(); timbers(c, 10, 6, 6.4, 7); for (const p of c.parts) { p.translate(-2, 0, -3); b.parts.push(p); } }
  b.roof(10, 6.4, 4, late ? 0x4f5358 : 0x8b4935, S.roof, -2, H, -3, { gable: wall, gsurf: late ? S.brick : S.plaster }); b.box(10.3, 0.6, 6.7, late ? 0x8d8778 : 0x6f6a5e, S.stone, -2, 0, -3);
  for (let f = 0; f * 2.9 + 2.4 < H + 0.4; f++) { const y = f * 2.9 + (f ? 0.5 : 0); b.box(f ? 1.6 : 2.4, f ? 1.9 : 2.7, 0.1, 0x4c3926, S.wood, -2, y, 0.26); if (late) b.box(f ? 2 : 2.8, 0.28, 0.16, 0xa9a292, S.stone, -2, y + (f ? 1.9 : 2.7), 0.27); for (const u of [-3.1, 3.1]) { b.box(0.85, 1.15, 0.08, 0x1c2026, S.glass, -2 + u, y + (f ? 0.5 : 1.2), 0.24); b.box(1.0, 0.1, 0.14, late ? 0xa9a292 : OAK, late ? S.stone : S.wood, -2 + u, y + (f ? 0.4 : 1.1), 0.26); } }
  // (the front is the eaves, not a gable, so the cathead has a dormer of its own on the slope: its loading door, and the beam out of its gable)
  b.box(1.8, 1.9, 1.85, wall, late ? S.brick : S.plaster, -2, H - 0.3, -0.675); b.roof(1.85, 1.8, 0.8, late ? 0x4f5358 : 0x8b4935, S.roof, -2, H + 1.6, -0.675, { ry: Math.PI / 2, over: 0.15, gable: wall, gsurf: late ? S.brick : S.plaster });
  b.box(1.0, 1.3, 0.1, 0x4c3926, S.wood, -2, H - 0.05, 0.27);
  b.box(0.22, 0.22, 2.0, PILE, S.wood, -2, H + 1.64, 0.4); b.box(0.03, H - 0.96, 0.03, ROPE, S.plain, -2, 2.6, 1.25); G(new THREE.TorusGeometry(0.1, 0.03, 4, 8), IRONC, S.plain, -2, 2.5, 1.25); if (late) for (const x of [-5.6, 1.6]) b.stack(1.4, BRICK, x, H + 3.2, -3);
  if (late) {
    // a steam crane on its rails: the carriage, the boiler and its funnel, the cab, a lattice jib out over the water with a sling of crates on the hook
    for (const z of [5.3, 6.9]) b.box(15.4, 0.07, 0.09, IRONC, S.plain, 0, D, z); for (let i = 0; i < 11; i++) b.box(0.2, 0.05, 2.1, 0x4a3a2a, S.wood, -7 + i * 1.4, D - 0.01, 6.1);
    const cx = 4.6, cz = 6.1; b.box(2.4, 0.4, 3.0, IRONC, S.plain, cx, D + 0.28, cz - 0.45); for (const u of [-0.8, 0.8]) for (const z of [5.3, 6.9]) G(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 10).rotateX(Math.PI / 2), IRONC, S.plain, cx + u, D + 0.26, z);
    b.cyl(0.9, 0.9, 0.22, 0x3a3a38, S.plain, cx, D + 0.68, cz, 12); b.box(1.7, 1.9, 1.5, 0x4d5a4a, S.wood, cx, D + 0.9, cz - 0.35); b.box(1.9, 0.12, 1.7, 0x35332f, S.plain, cx, D + 2.8, cz - 0.35); b.box(0.7, 0.7, 0.06, 0x1c2026, S.glass, cx, D + 1.7, cz + 0.42);
    b.cyl(0.42, 0.42, 1.92, IRONC, S.plain, cx - 0.2, D + 0.68, cz - 1.5, 10); b.cyl(0.14, 0.17, 1.6, IRONC, S.plain, cx - 0.2, D + 2.6, cz - 1.5, 8); b.smoke.push([cx - 0.2, D + 4.3, cz - 1.5, 0.5]);
    const jl = 7.6, ja = 0.86; for (const u of [-0.32, 0.32]) G(lean(0.1, jl, 0.1, ja), IRONC, S.plain, cx + u, D + 1.2 + Math.cos(ja) * jl / 2, cz + 0.5 + Math.sin(ja) * jl / 2); for (let k = 1; k < 7; k++) { const q = k / 7 * jl; G(lean(0.7, 0.05, 0.05, ja, k % 2 ? 0.5 : -0.5), IRONC, S.plain, cx, D + 1.2 + Math.cos(ja) * q, cz + 0.5 + Math.sin(ja) * q); }
    const tx2 = cz + 0.5 + Math.sin(ja) * jl, ty = D + 1.2 + Math.cos(ja) * jl; G(lean(0.03, Math.hypot(ty - D - 2.8, tx2 - cz + 0.3), 0.03, Math.atan2(tx2 - cz + 0.3, ty - D - 2.8)), ROPE, S.plain, cx, (ty + D + 2.8) / 2, (tx2 + cz - 0.3) / 2);
    b.box(0.03, ty - 3.3, 0.03, ROPE, S.plain, cx, 3.3, tx2); b.box(1.1, 0.9, 1.1, 0x7f6443, S.wood, cx, 2.4, tx2); b.box(1.16, 0.06, 1.16, IRONC, S.plain, cx, 2.8, tx2);
    // a flat truck on the rails, bales and crates under a sheet, coal for the crane, a lamp
    b.box(2.2, 0.16, 1.7, 0x5a4632, S.wood, -1.2, D + 0.36, 6.1); for (const u of [-0.7, 0.7]) for (const z of [5.3, 6.9]) G(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 9).rotateX(Math.PI / 2), IRONC, S.plain, -1.2 + u, D + 0.2, z); for (const [u, v, w] of [[-0.5, 0, 0], [0.5, 0, 0], [0, 0, 0.72]]) b.box(0.9, 0.7, 1.2, 0xb7a780, S.cloth, -1.2 + u, D + 0.52 + w, 6.1 + v);
    G(new THREE.SphereGeometry(1, 9, 6).scale(1.2, 0.55, 1), 0x1d1c1b, S.plain, 7, D, 4.4); b.cyl(0.07, 0.05, 3.4, IRONC, S.plain, -7.3, D, 4.2, 7); b.box(0.3, 0.42, 0.3, 0xe8d9a0, S.lamp, -7.3, D + 3.4, 4.2); b.box(0.4, 0.07, 0.4, IRONC, S.plain, -7.3, D + 3.82, 4.2);
    for (const [x, z, n] of [[-6.6, 6.3, 2], [-5.4, 6.2, 1], [1.6, 4.3, 2], [2.8, 4.4, 1]]) for (let k = 0; k < n; k++) b.box(1.05, 0.95, 1.05, k ? 0x8a6d49 : 0x7f6443, S.wood, x + k * 0.1, D + k * 0.95, z);
  } else {
    // a wooden crane: a post in a frame of struts, a jib that slews, the windlass at its foot and a cask on the fall
    const cx = 5, cz = 6.2; b.cyl(0.26, 0.2, 6.6, 0x5b442d, S.wood, cx, D, cz, 8); for (const [u, v] of [[-1.5, -1.2], [1.5, -1.2], [0, 1.4]]) G(lean(0.16, 3.6, 0.16, Math.atan2(-v, 3.1), Math.atan2(u, 3.1)), 0x5b442d, S.wood, cx + u / 2, D + 1.55, cz + v / 2); b.box(3.4, 0.16, 0.2, 0x5b442d, S.wood, cx, D, cz - 1.2);
    const jl = 6.2, ja = 0.95; G(lean(0.22, jl, 0.22, ja), 0x5b442d, S.wood, cx, D + 3.6 + Math.cos(ja) * jl / 2, cz + Math.sin(ja) * jl / 2); G(lean(0.12, 2.76, 0.12, 2.0), 0x5b442d, S.wood, cx, D + 5.94, cz + 1.2);
    const jz = cz + Math.sin(ja) * jl, jy = D + 3.6 + Math.cos(ja) * jl; b.box(0.035, jy - 3.1, 0.035, ROPE, S.plain, cx, 3.1, jz); G(new THREE.CylinderGeometry(0.4, 0.4, 1, 10).rotateZ(Math.PI / 2), 0x6e5034, S.wood, cx, 2.7, jz); for (const u of [-0.3, 0.3]) G(new THREE.TorusGeometry(0.41, 0.025, 4, 10).rotateY(Math.PI / 2), IRONC, S.plain, cx + u, 2.7, jz);
    G(new THREE.CylinderGeometry(0.24, 0.24, 1.1, 8).rotateZ(Math.PI / 2), 0x4c3926, S.wood, cx, D + 0.9, cz - 0.55); for (const u of [-0.65, 0.65]) b.box(0.1, 1.1, 0.5, 0x5b442d, S.wood, cx + u, D, cz - 0.55);
    // what is waiting to go aboard: casks standing and lying, chests, sacks in a heap, a coil of rope, a plank out to the ship
    for (const [x, z] of [[1.4, 5], [2.4, 5.2], [1.9, 6.2], [-4, 5]]) { b.cyl(0.36, 0.36, 1, 0x6e5034, S.wood, x, D, z, 10); for (const y of [0.2, 0.8]) b.cyl(0.375, 0.375, 0.05, IRONC, S.plain, x, D + y, z, 10); }
    for (const z of [4.4, 5.3]) G(new THREE.CylinderGeometry(0.36, 0.36, 1, 10).rotateX(Math.PI / 2).rotateY(0.3), 0x6e5034, S.wood, -1.2, D + 0.36, z);
    for (const [x, z, y] of [[-6.5, 5, 0], [-6.5, 6.2, 0], [-6.5, 5.5, 1]]) b.box(1.1, 1, 1.1, 0x7f6443, S.wood, x, D + y, z);
    for (const [x, z, y] of [[7, 4.3, 0], [6.3, 4.5, 0], [6.7, 5, 0], [6.6, 4.5, 0.38]]) G(new THREE.SphereGeometry(0.42, 8, 6).scale(1.3, 0.55, 0.9), 0xb9a77c, S.cloth, x, D + 0.22 + y, z); G(new THREE.TorusGeometry(0.36, 0.1, 5, 12).rotateX(Math.PI / 2), ROPE, S.plain, -3, D + 0.1, 7.4); G(new THREE.TorusGeometry(0.3, 0.09, 5, 12).rotateX(Math.PI / 2), ROPE, S.plain, -3, D + 0.26, 7.4);
    G(lean(0.7, 0.07, 4.6, -0.12), 0x7a5d3d, S.wood, 1.2, D + 0.3, 10.6);
  }
  // a skiff made fast under the jetty
  { const x = -2.6, z = 11.2; G(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.75, 0.55, 2.1), TAR, S.wood, x, -0.2, z); G(new THREE.CylinderGeometry(1, 1, 0.05, 10).scale(0.7, 1, 2.02), 0x5a4632, S.wood, x, -0.33, z); for (const u of [-0.9, 0.2, 1.1]) b.box(1.3, 0.06, 0.22, 0x7a5d3d, S.wood, x, -0.28, z + u); G(lean(0.03, 1.9, 0.03, 0, 0.9), ROPE, S.plain, x - 0.8, 0.1, z + 1.6); }
  return b.done();
}
function bridge(late) {
  const b = new Builder(), c = late ? 0x948b7b : 0x6b5238, s = late ? S.stone : S.wood;           // runs along x
  b.box(8.02, 0.45, 6.4, c, s, 0, 0.3, 0); for (const k of [-1, 1]) { b.box(8.02, 0.14, 0.2, c, s, 0, 1.65, k * 3.1); for (let i = 0; i < 4; i++) b.box(0.2, 1, 0.2, c, s, -3 + i * 2, 0.7, k * 3.1); if (late) b.box(8.02, 0.8, 0.18, c, s, 0, 0.75, k * 3.1); }
  return b.done();
}
// what hauls a span up: a timber gate at the hinge, a pair of balance beams on its head with a box of stones at their heels, and the chains from their tips down to the end of the roadway
function drawGear() {
  const W = 0x4d3b2a, g = new Builder(), b = new Builder(), c = new Builder();
  for (const z of [-3.5, 3.5]) { g.box(0.36, 6.1, 0.36, W, S.wood, 0, -0.5, z); g.add(new THREE.BoxGeometry(0.2, 3.3, 0.2).translate(0, 1.65, 0).rotateZ(0.62), W, S.wood, 0.1, 0, z); }
  g.box(0.3, 0.3, 7.5, W, S.wood, 0, 5.3, 0);
  for (const z of [-3.5, 3.5]) b.box(11, 0.3, 0.26, 0x5a452f, S.wood, 2, -0.15, z); b.box(1.3, 0.95, 7.4, 0x3f3226, S.wood, -3.1, -0.75, 0); b.box(0.2, 0.2, 7.3, 0x5a452f, S.wood, 7.4, -0.1, 0);
  for (const z of [-3.5, 3.5]) c.box(0.07, 1, 0.07, 0x2f2c29, S.plain, 0, 0, z); c.box(0.22, 0.22, 7.2, W, S.wood, 0, -0.3, 0);
  return { draw_gate: g.done(), draw_beam: b.done(), draw_chain: c.done() };
}
// what holds a span up: one unit tall, hung from the underside of the roadway, to be stretched down to the river bed
function pier(late) {
  const b = new Builder(); if (late) { b.box(1.8, 1, 7, 0x948b7b, S.stone, 0, -1, 0); return b.done(); }
  for (const z of [-2.5, 0, 2.5]) b.cyl(0.28, 0.24, 1, 0x4d3b2a, S.wood, 0, -1, z, 7); b.box(0.5, 0.03, 6.2, 0x4d3b2a, S.wood, 0, -0.03, 0);
  return b.done();
}
// small things for a square or a street corner
function props() {
  const flat = (b, w, d, c, s, y = 0.06) => b.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, s, 0, y, 0), ball = (b, r, c, x, z, sy = 0.8) => b.add(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1), c, S.leaf, x, r * sy * 0.85, z, x * 3);
  const bench = new Builder(); flat(bench, 6.4, 6.4, 0xa08d68, S.gravel);
  for (const [z, f] of [[-1.6, 1], [1.6, -1]]) { bench.box(2.2, 0.09, 0.5, OAK, S.wood, 0, 0.46, z); bench.box(2.2, 0.5, 0.08, OAK, S.wood, 0, 0.6, z - f * 0.24); for (const x of [-0.95, 0.95]) { bench.box(0.1, 0.46, 0.46, IRON, S.plain, x, 0, z); bench.box(0.1, 0.6, 0.08, IRON, S.plain, x, 0.5, z - f * 0.24); } }
  const shrub = v => { const b = new Builder(); flat(b, 6.6, 6.6, 0x5d7233, S.lawn); const L = v ? [[-1.9, -1.7, 1.2], [1.6, -1.9, 1.0], [0, 0.2, 1.45], [-1.8, 1.8, 0.95], [1.9, 1.6, 1.15]] : [[-2, 0, 1.1], [0, 0, 1.3], [2, 0, 1.1], [-1, 2, 0.9], [1, -2, 0.9], [1, 2, 0.85], [-1, -2, 0.85]]; for (const [x, z, r] of L) ball(b, r, (x + z) % 2 ? 0x2f4a22 : 0x3a5628, x, z, v ? 0.85 : 0.75); return b.done(); };
  const fl = new Builder(); flat(fl, 6.6, 6.6, 0x5d7233, S.lawn); const BL = [0xb8433c, 0xd8b84a, 0xe6dfd0, 0x8a5fa8, 0xd17a9a];
  for (const [bx, bz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) { fl.add(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), 0x3d2f22, S.soil, bx, 0.09, bz); for (let i = 0; i < 9; i++) { const u = bx + ((i % 3) - 1) * 0.72, v = bz + (Math.floor(i / 3) - 1) * 0.72, h = 0.3 + ((i * 7) % 5) * 0.05; fl.add(new THREE.OctahedronGeometry(0.22, 0).scale(1, h * 2.2, 1), 0x47602c, S.leaf, u, h * 0.5, v, i); fl.add(new THREE.OctahedronGeometry(0.16, 0), BL[(i + Math.round(bx + bz)) % 5 < 0 ? 0 : Math.abs(i + Math.round(bx + bz)) % 5], S.bloom, u, h + 0.2, v, i); } }
  const st = new Builder(); flat(st, 5.6, 5.6, 0x8f897d, S.flags); st.box(2.2, 0.3, 2.2, STONE, S.stone, 0, 0, 0); st.box(1.5, 1.5, 1.5, STONE, S.stone, 0, 0.3, 0); st.box(1.75, 0.16, 1.75, STONE, S.stone, 0, 1.8, 0);
  st.cyl(0.2, 0.26, 0.95, 0x7c8479, S.stone, -0.17, 1.96, 0, 7); st.cyl(0.2, 0.26, 0.95, 0x7c8479, S.stone, 0.17, 1.96, 0, 7); st.cyl(0.34, 0.4, 0.9, 0x7c8479, S.stone, 0, 2.9, 0, 8); st.add(new THREE.IcosahedronGeometry(0.24, 1), 0x7c8479, S.stone, 0, 4.06, 0); st.box(0.13, 0.75, 0.13, 0x7c8479, S.stone, 0.5, 2.9, 0.1); st.box(0.13, 0.13, 0.7, 0x7c8479, S.stone, -0.48, 3.5, 0.3);
  // the town wall: a stub of tower on every plot, and a length of curtain wall out to each neighbour
  const STN = 0x8f8a7e, post = new Builder(); post.box(2.6, 4.6, 2.6, STN, S.stone, 0, 0, 0); post.box(3.0, 0.3, 3.0, STN, S.stone, 0, 4.6, 0); for (const [x, z] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15], [0, -1.2], [0, 1.2], [-1.2, 0], [1.2, 0]]) post.box(0.6, 0.6, 0.6, STN, S.stone, x, 4.9, z);
  const arm = new Builder(); arm.box(1.5, 3.6, 4, STN, S.stone, 0, 0, 2); arm.box(1.9, 0.22, 4, STN, S.stone, 0, 3.6, 2); const armOf = sides => { const b = new Builder(); b.box(1.5, 3.6, 4, STN, S.stone, 0, 0, 2); b.box(1.9, 0.22, 4, STN, S.stone, 0, 3.6, 2); for (let k = 0; k < 4; k++) for (const x of sides) b.box(0.3, 0.55, 0.55, STN, S.stone, x, 3.82, 0.5 + k); return b; }; for (let k = 0; k < 4; k++) for (const x of [-0.8, 0.8]) arm.box(0.3, 0.55, 0.55, STN, S.stone, x, 3.82, 0.5 + k);
  // a block of wall is a bastion: the square between four posts is filled to the walk and paved, the battlements stand only round its outside, and a post in the middle of it is level with the walk
  const fill = new Builder(); fill.box(6.3, 3.81, 6.3, STN, S.stone, 0, 0, 0); const postIn = new Builder(); postIn.box(2.6, 3.82, 2.6, STN, S.stone, 0, 0, 0);
  // the gate: a tower either side of the street and the wall carried over on an arch; and its two leaves, hung only when it is shut
  const gate = new Builder(); for (const x of [-3.2, 3.2]) { gate.box(1.6, 6.2, 3.2, STN, S.stone, x, 0, 0); gate.box(2.0, 0.3, 3.6, STN, S.stone, x, 6.2, 0); for (const [u, v] of [[-0.7, -1.4], [0.7, -1.4], [-0.7, 1.4], [0.7, 1.4], [-0.7, 0], [0.7, 0]]) gate.box(0.5, 0.6, 0.6, STN, S.stone, x + u, 6.5, v); }
  gate.box(4.8, 1.5, 2.4, STN, S.stone, 0, 4.1, 0); gate.box(5.0, 0.22, 2.8, STN, S.stone, 0, 5.6, 0); for (let k = 0; k < 5; k++) for (const z of [-1.2, 1.2]) gate.box(0.5, 0.55, 0.3, STN, S.stone, -2 + k, 5.82, z); for (const x of [-2.2, 2.2]) gate.box(0.5, 0.5, 2.4, STN, S.stone, x, 3.6, 0);
  // gates one after another along a street are one long gatehouse: the towers carried on as side walls and the passage vaulted over between them
  const link = new Builder(); for (const x of [-3.2, 3.2]) { link.box(1.6, 6.2, 4.8, STN, S.stone, x, 0, 4); link.box(2.0, 0.3, 4.8, STN, S.stone, x, 6.2, 4); for (let k = 0; k < 4; k++) link.box(0.5, 0.6, 0.6, STN, S.stone, x + Math.sign(x) * 0.7, 6.5, 2.2 + k * 1.2); }
  link.box(4.8, 1.5, 4.8, STN, S.stone, 0, 4.1, 4); link.box(5.0, 0.22, 4.8, STN, S.stone, 0, 5.6, 4); for (const x of [-2.2, 2.2]) link.box(0.5, 0.5, 4.8, STN, S.stone, x, 3.6, 4);
  const leaves = new Builder(); for (const x of [-1.2, 1.2]) { leaves.box(2.36, 4.0, 0.2, OAK, S.wood, x, 0.05, 0); for (const y of [0.7, 2.0, 3.3]) leaves.box(2.36, 0.16, 0.26, IRON, S.plain, x, y, 0); }
  // a field gun on its carriage, muzzle to +z
  const gun = new Builder(), BRZ = 0x4a4436; gun.add(new THREE.CylinderGeometry(0.16, 0.22, 2.3, 10).rotateX(Math.PI / 2 - 0.12), BRZ, S.plain, 0, 1.05, 0.35); gun.add(new THREE.BoxGeometry(0.5, 0.22, 2.75).rotateX(-0.263), OAK, S.wood, 0, 0.5, -0.98); gun.box(1.5, 0.12, 0.12, IRON, S.plain, 0, 0.66, 0.1);
  for (const x of [-0.8, 0.8]) { gun.add(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 14).rotateZ(Math.PI / 2), OAK, S.wood, x, 0.72, 0.1); gun.add(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 8).rotateZ(Math.PI / 2), IRON, S.plain, x, 0.72, 0.1); }
  const leaf = new Builder(); leaf.box(2.36, 4.0, 0.2, OAK, S.wood, 1.18, 0.05, 0); for (const y of [0.7, 2.0, 3.3]) leaf.box(2.36, 0.16, 0.26, IRON, S.plain, 1.18, y, 0); leaf.box(0.16, 4.1, 0.3, IRON, S.plain, 0.05, 0.02, 0);          // one leaf, hung from its edge
  return { p_cannon: gun.done(), p_gate: gate.done(), p_gate_link: link.done(), p_gate_shut: leaves.done(), p_gate_leaf: leaf.done(), p_wall_post: post.done(), p_wall_arm: arm.done(), p_wall_arm_p: armOf([0.8]).done(), p_wall_arm_m: armOf([-0.8]).done(), p_wall_arm_0: armOf([]).done(), p_wall_fill: fill.done(), p_wall_post_in: postIn.done(), p_bench: bench.done(), p_shrub_0: shrub(0), p_shrub_1: shrub(1), p_flowers: fl.done(), p_statue: st.done() };
}
function stalls(list = [[-5.6, -5.3, 0xa58d62], [5.6, -5.3, 0x7d4a3c], [-6, 1.4, 0xb8a98a], [6, 1.4, 0x5c6b57]]) {
  const b = new Builder();
  for (const [x, z, c] of list) {
    for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(0.1, 2.1, 0.1, OAK, S.wood, x + i * 1.2, 0, z + k * 0.75);
    b.roof(2.6, 1.7, 0.6, c, S.plain, x, 2.1, z, { over: 0.2, thick: 0.05 }); b.box(2.4, 0.1, 1.1, 0x7a5d3d, S.wood, x, 0.85, z);
    for (let i = 0; i < 5; i++) b.ball(0.2, [0x9c4a30, 0x8a8440, 0xbd9a55][i % 3], S.plain, x - 0.9 + i * 0.45, 1.08, z, 0.8);
  }
  return b.done();
}
// trimmings an owner can add; each stands in its own little space and is set about the plot by the view
function trimmings() {
  const o = {}, B = f => { const b = new Builder(); f(b); return b.done(); };
  o.x_flowers = B(b => { b.box(1.7, 0.34, 0.42, 0x5c452e, S.wood); for (let i = 0; i < 9; i++) { b.ball(0.17, 0x4d6b3a, S.plain, -0.7 + i * 0.175, 0.4, (i % 2) * 0.16 - 0.08); b.ball(0.085, [0xb04a3c, 0xd9bf6a, 0xd8cfd6, 0x8c4a6e][i % 4], S.plain, -0.7 + i * 0.175, 0.55, (i % 3) * 0.12 - 0.12); } });
  o.x_fence = B(b => { for (const y of [0.35, 0.8]) b.box(2, 0.07, 0.05, 0xb9ae97, S.wood, 0, y, 0); for (let i = 0; i < 8; i++) b.box(0.11, 1.02, 0.05, 0xc9bfa8, S.wood, -0.88 + i * 0.25, 0, 0.04); });
  o.x_sign = B(b => { b.box(0.14, 3.3, 0.14, 0x4b3626, S.wood); b.box(1.25, 0.1, 0.1, 0x2b2d2f, S.plain, 0.55, 3.05, 0); b.box(0.95, 0.75, 0.08, 0x5a4330, S.wood, 0.62, 2.12, 0); for (const s of [-1, 1]) { b.box(0.8, 0.6, 0.02, 0x2f4a3a, S.cloth, 0.62, 2.19, s * 0.05); b.add(new THREE.TorusGeometry(0.15, 0.04, 6, 14), 0xc9a24b, S.plain, 0.62, 2.49, s * 0.07); } for (const x of [0.3, 0.95]) b.box(0.03, 0.24, 0.03, 0x2b2d2f, S.plain, x, 2.84, 0); });
  o.x_vane = B(b => { b.cyl(0.05, 0.035, 1.5, 0x2b2d2f, S.plain, 0, -0.1, 0, 6); for (const a of [0, Math.PI / 2]) b.box(0.9, 0.05, 0.05, 0x2b2d2f, S.plain, 0, 0.6, 0, a); b.ball(0.11, 0xb08a45, S.plain, 0, 0.95, 0); b.box(1.1, 0.06, 0.04, 0xb08a45, S.plain, 0.05, 1.3, 0, 0.6); b.add(new THREE.ConeGeometry(0.16, 0.36, 4).rotateZ(-Math.PI / 2), 0xb08a45, S.plain, 0.52, 1.33, -0.36, 0.6); b.box(0.36, 0.42, 0.03, 0xb08a45, S.plain, -0.3, 1.13, 0.28, 0.6); });
  o.x_flag = B(b => { b.cyl(0.08, 0.05, 9.5, 0x8d8371, S.wood, 0, 0, 0, 7); b.ball(0.12, 0xb08a45, S.plain, 0, 9.55, 0); const g = new THREE.PlaneGeometry(2.5, 1.5, 12, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 1.25; P.setXYZ(i, x * 0.94, P.getY(i) - x * 0.07, Math.sin(x * 2.9) * 0.16 * x * 0.6); } g.computeVertexNormals(); b.add(g, 0x8e2f24, S.cloth, 0.06, 8.6, 0); });
  o.x_barrels = B(b => { for (const [x, z, y] of [[0, 0, 0], [0.75, 0.1, 0], [0.35, 0.05, 0.92]]) { b.cyl(0.3, 0.36, 0.45, 0x6e5034, S.wood, x, y, z, 12); b.cyl(0.36, 0.3, 0.45, 0x6e5034, S.wood, x, y + 0.45, z, 12); for (const h of [0.16, 0.68]) b.cyl(0.36, 0.36, 0.06, 0x2b2d2f, S.plain, x, y + h, z, 12); } });
  return o;
}
export function loco() {
  const b = new Builder(), G = 0x2d4a35;                     // runs toward +x
  b.box(7.4, 0.3, 2.2, 0x2a2522, S.plain, 0, 1, 0); b.add(new THREE.CylinderGeometry(0.82, 0.82, 4.6, 16).rotateZ(Math.PI / 2), G, S.plain, 1, 2.25, 0); for (const x of [-0.6, 1, 2.6]) b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 16).rotateZ(Math.PI / 2), 0xb08a45, S.plain, x, 2.25, 0);
  b.cyl(0.24, 0.32, 1.5, 0x1d1c1b, S.plain, 2.8, 2.9, 0, 10); b.ball(0.45, 0xb08a45, S.plain, 0.7, 3.1, 0); b.box(1.9, 2.2, 2.2, G, S.plain, -2.4, 1.2, 0); b.box(2.3, 0.14, 2.5, 0x2a2522, S.plain, -2.4, 3.4, 0); b.box(0.06, 0.7, 1.6, 0x39424a, S.glass, -1.42, 2.6, 0);
  for (const s of [-1, 1]) { for (const [x, r] of [[2.5, 0.48], [0.8, 0.78], [-1, 0.78], [-2.9, 0.48]]) b.add(new THREE.CylinderGeometry(r, r, 0.14, 16).rotateX(Math.PI / 2), 0x6d2a22, S.plain, x, r + 0.1, s * 0.85); b.box(2.4, 0.12, 0.08, 0x9a9a94, S.plain, -0.1, 0.75, s * 0.98); }
  return b.done();
}
export function coach() {
  const b = new Builder();
  b.box(8.2, 2.3, 2.3, 0x5d2f28, S.plain, 0, 0.95, 0); b.box(8.25, 0.5, 2.35, 0xb9a983, S.plain, 0, 2.2, 0); b.box(8.5, 0.18, 2.6, 0x3c3c3a, S.plain, 0, 3.25, 0);
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.box(0.75, 0.75, 0.06, 0x39424a, S.glass, -3.4 + i * 1.13, 2, s * 1.18); for (const x of [-2.9, 2.9]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 14).rotateX(Math.PI / 2), 0x2a2522, S.plain, x, 0.55, s * 0.85); }
  return b.done();
}
// ---- models from Reckoning --------------------------------------------------------------------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
async function bake(url, { scale = 1, smoke = 0 } = {}) {
  const gltf = await loader.loadAsync(url); gltf.scene.updateMatrixWorld(true);
  const parts = []; let top = [-1e9, 0, 0];
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name.toLowerCase(), sf = surfOf(n), src = o.geometry, g = new THREE.BufferGeometry();
    // (packed models keep their points as small whole numbers: unpack them before anything is moved)
    for (const k of ["position", "normal"]) { const a = src.attributes[k], out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(out, 3)); }
    if (src.index) g.setIndex(src.index.clone());
    const V = src.attributes.color, col = V && new Float32Array(V.count * 3); if (V) for (let i = 0; i < V.count; i++) { col[i * 3] = V.getX(i); col[i * 3 + 1] = V.getY(i); col[i * 3 + 2] = V.getZ(i); }
    g.applyMatrix4(o.matrixWorld); g.scale(scale, scale, scale);
    const p = paint(g, o.material.color, sf, col); parts.push(p);
    if (/brick|stone|clay|soot/.test(n)) { const P = p.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > top[0]) top = [P.getY(i), P.getX(i), P.getZ(i)]; }
  });
  const g = mergeGeometries(parts); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.smoke = smoke && top[0] > 0 ? [[top[1], top[0] + 0.3, top[2], smoke]] : []; return g;
}

export const G = {};      // every shape by name
export async function loadModels(progress) {
  const T = "models/town/", jobs = {
    woodshed: ["models/woodshed.glb", {}], well: ["models/well.glb", { scale: 1.25 }], fountain_3: [T + "fountain_3.glb", {}], fountain_4: [T + "fountain_4.glb", {}], lamp_1: [T + "lamp_1.glb", {}], lamp_4: [T + "lamp_4.glb", {}], shrine: [T + "shrine_1.glb", {}],
  };
  for (const t of [2, 3, 4]) { jobs["house_" + t] = [T + `house_${t}.glb`, { smoke: 0.5 }]; jobs["market_" + t] = [T + `market_${t}.glb`, { scale: 1.12 }]; jobs["church_" + t] = [T + `church_${t}.glb`, { scale: 1.08 }]; jobs["townhall_" + t] = [T + `townhall_${t}.glb`, { scale: 1.3, smoke: 0.5 }]; jobs["hospital_" + t] = [T + `hospital_${t}.glb`, { smoke: 0.6 }]; jobs["brickworks_" + t] = [T + `brickworks_${t}.glb`, { smoke: 1.2 }]; }
  for (const t of [1, 2, 3, 4]) { jobs["sawmill_" + t] = [T + `sawmill_${t}.glb`, { scale: 0.92 }]; jobs["forge_" + t] = [T + `forge_${t}.glb`, { scale: 0.95, smoke: 0.9 }]; jobs["bakery_" + t] = [T + `bakery_${t}.glb`, { scale: 0.95, smoke: 0.7 }]; }
  const ks = Object.keys(jobs); let n = 0;
  await Promise.all(ks.map(async k => { G[k] = await bake(...jobs[k]); progress(++n / ks.length); }));
  const T0 = window.__loadT = [Math.round(performance.now())]; progress(1, "Raising the town's buildings"); await new Promise(ok => setTimeout(ok, 0));
  for (let v = 0; v < 3; v++) { G["cottage_" + v] = cottage(v); G["terrace_" + v] = terrace(v); }
  for (const t of [1, 3]) { for (const v of [0, 1, 2]) G["farm_" + t + "_" + v] = farmstead(t, v); G["quay_" + t] = quay(t); }
  Object.assign(G, decorShapes()); Object.assign(G, { stables: stables(), granary: granary(), wing_0: wing(false), wing_1: wing(true), rick: rick(), sheaf: sheaf() });
  Object.assign(G, props()); G.fishport = fishport(); G.barracks = barracks();
  { const b = new Builder(); b.cyl(0.105, 0.135, 0.27, 0x5a3f28, S.wood, 0, 0, 0, 10); for (const h of [0.05, 0.2]) b.cyl(0.118 + h * 0.11, 0.12 + h * 0.11, 0.022, 0x2b2a2c, S.plain, 0, h, 0, 10); b.cyl(0.118, 0.118, 0.012, 0x2d4a4c, S.pond, 0, 0.235, 0, 10); b.add(new THREE.TorusGeometry(0.13, 0.009, 4, 10, Math.PI), 0x3a2a1c, S.plain, 0, 0.27, 0); G.bucket = b.done(); }       // a fire bucket: staves, two hoops, a rope handle, water to the brim
  Object.assign(G, { ...civicShapes(), cemetery: cemetery(), grave: grave(), monument: monument(), school_0: school(false), school_1: school(true), press_0: press(false), press_1: press(true), innyard: innyard(), mill_0: mill(0), mill_1: mill(1), mill_2: mill(2), sails: sails(), factory: factory(), gasworks: gasworks(), ...wonderShapes(), garden: gardenBits(), stalls: stalls(), stall_0: stalls([[0, 0, 0xa58d62]]), stall_1: stalls([[0, 0, 0x7d4a3c]]), stall_2: stalls([[0, 0, 0x5c6b57]]), bridge_1: bridge(false), bridge_3: bridge(true), pier_1: pier(false), pier_3: pier(true), ...drawGear(), loco: loco(), coach: coach(), ...trimmings() });
  T0.push(Math.round(performance.now())); await Promise.all([loadFigures(p => progress(1, "Calling in the townsfolk", p)).then(() => T0.push("fig", Math.round(performance.now()))), loadShips().then(() => T0.push("ship", Math.round(performance.now())))]); G.cart = cart(); G.cart_3 = cart(true); G.carriage_1 = carriage(false); G.carriage_3 = carriage(true);
}

// a drawn building's own shape, made once and shared by every building with the same plan
const names = new WeakMap();
// which builder had the job: settled by where the plot is, so a street of the same plan is not a street of the same house
export const handOf = o => { let h = Math.imul((o.i | 0) + 11, 73856093) ^ Math.imul((o.j | 0) + 7, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) % HAND_COUNT; };
export function planShape(kind, o, plan, sheets = false) {
  let t = o.look?.front || o.tier, level = o.kind === kind ? o.level || 1 : 1, style = kind === "lot" || sheets ? 0 : kind === "house" ? o.look?.front || typeOf(plan).look[Math.min(4, Math.max(level - 1, (o.tier || 1) - 1 + ((o.tier || 1) >= 4 ? 1 : 0)))] : kind === "factory" || kind === "brickworks" ? 6 : Math.min(5, t + 1);
  if (kind === "house" && style && style < 3 && !o.look?.front && plan?.f?.length >= 5) style = 3;
  let w = names.get(plan); if (!w) names.set(plan, w = JSON.stringify([plan.f, plan.k, plan.r, plan.u ? plan.g.map((t, i) => t === "g" ? "g" + (plan.u[i] || "") : t) : plan.g, plan.W, plan.e || 0])); const hand = !style ? 0 : o.look?.hand ? o.look.hand - 1 : handOf(o), key = ["P", kind, style, (sheets ? "s" : "") + (style <= 3 ? mannerKey() : ""), w, hand].join("|"); if (!G[key]) G[key] = sheets ? raiseSheets(kind, plan) : kind === "lot" ? raiseLot(plan) : raiseBuilding(kind, style, plan, hand); return key;
}
// which shapes a building is drawn with: [name, dx, dz, turn]
export function shapesFor(o, hash) {
  const v = Math.floor(hash(o.i, o.j, 5) * 3), t = o.look?.front && o.kind !== "house" ? o.look.front : o.tier, u = Math.min(4, t + 1), lv = o.kind === "house" ? o.look?.front || o.level : 0;
  const plan = o.draft || o.plan || (o.kind === "house" ? defaultPlan("house", Math.min(5, Math.max(1, lv || 1))) : o.kind === "watch" || o.kind === "firehouse" ? defaultPlan(o.kind, 1) : null), kind = o.draftKind || o.kind; if (plan) {
    const out = [[planShape(kind, o, plan, o.sheets), 0, 0, 0]];
    if (kind === "market" && !o.sheets) { const c = plan.f[0].c, [W, D] = dims(kind, plan), bad = i => c[i] || plan.g && "htofv".includes(plan.g[i] || "-"); let n = 0; for (let z = D - 2; z >= 0 && n < 6; z -= 2) for (let x = 0; x < W - 1 && n < 6; x += 2) if (![0, 1, W, W + 1].some(q => bad(z * W + x + q))) out.push(["stall_" + (n++ % 3), (x + 1 - W / 2) * 1.55, (z + 1 - D / 2) * 1.55, 0]); }
    return out;
  }
  switch (o.kind) {
    case "house": return [[lv === 1 ? "cottage_" + v : lv === 5 ? "terrace_" + v : "house_" + lv, 0, 0, 0]];
    case "farm": return [["farm_" + (t >= 3 ? 3 : 1) + "_" + Math.floor(hash(o.i, o.j, 9) * 3) % 3, 0, 0, 0]];
    case "woodcutter": return [["sawmill_" + t, 0.4, 0, 0]];
    case "rubble": { const w = o.w || 1, d = o.d || 1, v = (o.id || 0) % 6, n = `rubble_${w}_${d}_${Math.min(5, o.hi || 2)}_${v}`; G[n] ||= rubble(w, d, v + w * 7 + d * 13, o.hi || 2); return [[n, 0, 0, 0]]; }
    case "bench": return [["p_bench", 0, 0, 0]];
    case "shrub": return [["p_shrub_" + Math.floor(hash(o.i, o.j, 4) * 2) % 2, 0, 0, 0]];
    case "flowers": return [["p_flowers", 0, 0, 0]];
    case "lamp": return [[t >= 4 ? "lamp_4" : "lamp_1", 0, 0, 0]];
    case "statue": return [["p_statue", 0, 0, 0]];
    case "wall": { const f = o.fill || 0, se = f & 1, sw = f >> 1 & 1, ne = f >> 2 & 1, nw = f >> 3 & 1, out = [[f === 15 ? "p_wall_post_in" : "p_wall_post", 0, 0, 0]], j = o.join || 0, side = [[nw, ne], [ne, se], [se, sw], [sw, nw]];
      for (let k = 0; k < 4; k++) if (j >> k & 1) { const [fp, fm] = side[k]; out.push(["p_wall_arm" + (fp && fm ? "_0" : fp ? "_m" : fm ? "_p" : ""), 0, 0, [Math.PI, Math.PI / 2, 0, -Math.PI / 2][k]]); }
      if (se) out.push(["p_wall_fill", 4, 4, 0]); return out; }
    case "fountain": return [[t >= 4 ? "fountain_4" : "fountain_3", 0, 0, 0]];
    case "well": return [[t >= 4 ? "fountain_4" : t === 3 ? "fountain_3" : "well", 0, 0, 0]];
    case "market": return [["market_" + u, 0, -1.2, 0], ["stalls", 0, 0, 0]];
    case "workshop": return [[(v === 1 ? "bakery_" : "forge_") + t, -0.6, 0, 0]];
    case "church": return [["church_" + u, -1, 0, 0], ["shrine", 5.6, 5.4, 0]];
    case "barracks": return [["barracks", 0, 0, 0]];
    case "fishport": return [["fishport", 0, 0, 0]];
    case "quay": return [["quay_" + (t >= 3 ? 3 : 1), 0, 0, 0]];
    case "townhall": return [["townhall_" + u, 0, 0, 0]];
    case "monument": return [["monument", 0, 0, 0]];
    case "school": return [["school_" + (t >= 3 ? 1 : 0), 0, 0, 0]];
    case "press": return [["press_" + (t >= 3 ? 1 : 0), 0, 0, 0]];
    case "inn": return [["house_" + Math.max(2, Math.min(4, t)), 0, -0.9, 0], ["innyard", 0, 0, 0]];
    case "mill": return [["mill_" + Math.floor(hash(o.i, o.j, 10) * 3) % 3, 0, 0, 0], ["sails", 0, 0, 0]];
    case "brickworks": return [["brickworks_" + Math.max(2, t), -2.6, 0, 0], ["woodshed", 5.6, -1.5, 0]];
    case "infirmary": return [["hospital_" + Math.max(2, t), 0, -0.3, 0]];
    case "garden": return [["garden", 0, 0, 0], ["fountain_3", 0, 0, 0]];
    default: return [[o.kind, 0, 0, 0]];
  }
}

// the highest point of a shape, where a weathervane goes
export function apex(name) { const g = G[name]; if (!g.userData.apex) { const P = g.attributes.position; let b = 0; for (let i = 1; i < P.count; i++) if (P.getY(i) > P.getY(b)) b = i; g.userData.apex = [P.getX(b), P.getY(b), P.getZ(b)]; } return g.userData.apex; }
