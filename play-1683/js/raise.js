// Raising a building from its plan: walls, windows, doors, roofs, and the ground about it.
import * as THREE from "../lib/three.module.min.js";
import { Builder, S, OAK, CREAM, STONE, IRON } from "./shape.js";
import { CELL as C, dims, storey, edges, wayOut } from "./plan.js";

export const BASE = 0.35, PLATE = 0.5;                      // the ground floor's height above the plot; a storey's, on the drawing board
const STYLE = {
  1: { wall: 0xd8cbb0, s: S.plaster, timber: true, roof: 0x9b8556, rs: S.thatch, slope: 1.0, frame: OAK, win: [0.72, 0.95], thick: 0.32 },
  2: { wall: 0xd8cbb0, s: S.plaster, timber: true, roof: 0x8b4935, rs: S.roof, slope: 1.15, frame: OAK, win: [0.8, 1.25] },
  3: { wall: 0x8c4a35, s: S.brick, band: 0xd5cdb8, roof: 0x54352c, rs: S.roof, slope: 1.1, frame: 0xd9d2c0, win: [0.84, 1.55], steps: true },
  4: { wall: 0xd9cdb2, s: S.plaster, band: 0xe6dfcc, roof: 0x59616a, rs: S.roof, slope: 0.62, frame: 0xe6dfcc, win: [0.84, 1.7], lintel: 0xe6dfcc },
  5: { wall: 0x8f5440, s: S.brick, band: CREAM, roof: 0x4d545c, rs: S.roof, slope: 0.8, frame: 0xd9d2c0, win: [0.84, 1.65], lintel: CREAM },
  7: { wall: 0xa5855c, s: S.plaster, roof: 0x8a774c, rs: S.thatch, slope: 0.55, frame: 0x4b3626, win: [0.55, 0.7], thick: 0.3 },       // sun-dried mud brick under a mud render
  6: { wall: 0x74412f, s: S.brick, band: 0x8d7a62, roof: 0x4d545c, rs: S.roof, slope: 0.6, frame: 0x8b8b80, win: [1.15, 2.2], lintel: 0x9d8a6e },
};
// ---- builders' hands: the same period style, built by different people. Each plot gets one by where it stands.
// tp: timber pattern (1 close studding, 2 cross braces, 3 brick nogging, 4 rendered over); gable: step, bell, spout, hip or plain
export const HANDS = {
  1: [{ name: "Posts and whitewash" }, { name: "Close studding", tp: 1 }, { name: "Cross braces", tp: 2, shut: 1, sl: 1.15 }, { name: "Cob and render", tp: 4, shut: 1, sl: 0.9 }, { name: "Brick nogging", tp: 3, barge: 1 }, { name: "Hipped thatch", gable: "hip", sl: 1.1 }],
  2: [{ name: "Posts and plaster" }, { name: "Close studding", tp: 1, barge: 1 }, { name: "Cross braces", tp: 2, shut: 1 }, { name: "Brick nogging", tp: 3, hoist: 1 }, { name: "Hipped", gable: "hip", dormer: 1 }, { name: "Rendered over", tp: 4, shut: 1, hood: 1, sl: 0.9 }],
  3: [{ name: "Stepped gable", gable: "step" }, { name: "Bell gable", gable: "bell", hoist: 1 }, { name: "Spout gable", gable: "spout", shut: 1 }, { name: "Hipped", gable: "hip", dormer: 1, quoin: 1 }, { name: "Plain gable", gable: "plain", arch: 1, shut: 1, barge: 1 }, { name: "Stepped and quoined", gable: "step", quoin: 1, arch: 1, hood: 1 }],
  4: [{ name: "Plain" }, { name: "Quoined", quoin: 1, hood: 1 }, { name: "Rusticated", rust: 1 }, { name: "Dormers and shutters", dormer: 1, shut: 1 }, { name: "Arched, with balconies", arch: 1, balcony: 1 }, { name: "Hipped", gable: "hip", quoin: 1, rust: 1 }],
  5: [{ name: "Plain" }, { name: "Bay windows", bay: 1 }, { name: "Banded brick", poly: 1, arch: 1 }, { name: "Dormers and bargeboards", dormer: 1, barge: 1 }, { name: "Quoined, with balconies", quoin: 1, hood: 1, balcony: 1 }, { name: "Bays and bands", bay: 1, poly: 1, dormer: 1 }],
  6: [{ name: "Plain" }, { name: "Arched, with piers", arch: 1, pilaster: 1 }, { name: "Banded", poly: 1 }, { name: "Corbelled", corbel: 1 }, { name: "Quoined", quoin: 1, arch: 1 }, { name: "Piers and bands", pilaster: 1, poly: 1, corbel: 1 }],
  7: [{ name: "Plain" }, { name: "Hipped reed", gable: "hip", sl: 1.3 }, { name: "Shuttered", shut: 1 }, { name: "Steep thatch", sl: 1.7, barge: 1 }, { name: "Stone footed", plinth: 1 }, { name: "Low and broad", sl: 0.8, hood: 1, plinth: 1 }],
};
export const HAND_COUNT = 6;
const N4 = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]];      // street, right, back, left

const LEAN = new Map();
function lean(w, h, d) {
  const key = w.toFixed(3) + "|" + h.toFixed(3) + "|" + d.toFixed(3); let g = LEAN.get(key); if (g) return g.clone();
  const full = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(0, h / 2, 0), keep = d <= 0.125 ? [2, 4] : [0, 1, 2, 4]; g = new THREE.BufferGeometry();       // faces run +x, -x, +y, -y, +z, -z, six corners each
  for (const k of ["position", "normal", "uv"]) { const a = full.attributes[k], n = a.itemSize, out = new Float32Array(keep.length * 6 * n); keep.forEach((f, i) => out.set(a.array.subarray(f * 6 * n, (f + 1) * 6 * n), i * 6 * n)); g.setAttribute(k, new THREE.BufferAttribute(out, n)); }
  LEAN.set(key, g); return g.clone();
}
// ---- the manner of the country: each crown's builders have their own way with the first three styles (later ages build much alike everywhere)
// walls and roofs: the colours its builders choose among, one to a builder's hand; keep: how many of the six hands still build the plain way of the age
const M = (all, by = {}, walls = null, roofs = null, keep = 0) => ({ all, by, walls, roofs, keep });
const MANNERS = {
  england: M({}, { 2: { timber: false, wall: 0x8f4f3a, s: S.brick, band: 0xd5cdb8, frame: 0xe6dfcc, roof: 0x7d4534 }, 3: { steps: false, quoin: 1, frame: 0xe9e3d2 } }, [0x8f4f3a, 0x7d4534, 0xa05a40, 0x9a6a4a, 0xb08a60, 0x86483a], [0x7d4534, 0x8b4935, 0x5a4038, 0x4d545c], 2),
  dutch: M({ timber: false, wall: 0x8c4a35, s: S.brick, band: 0xd5cdb8, frame: 0xe6dfcc, rs: S.roof, roof: 0x8b4935, steps: true, slope: 1.25 }, { 2: { gable: "bell" } }, [0x8c4a35, 0x7a3f30, 0x9c5a3c, 0x6e3a30, 0xa8683e, 0x84503c], [0x8b4935, 0x6a3a30, 0x4d4a4c, 0x9a5238], 0),
  france: M({ timber: false, wall: 0xe2d8c0, s: S.plaster, roof: 0x545c66, rs: S.roof, slope: 1.3, shut: 1, frame: 0xd9d2c0 }, { 2: { dormer: 1 }, 3: { wall: 0xdccfb4, s: S.plaster, steps: false, dormer: 1, quoin: 1 } }, [0xe2d8c0, 0xd8cbb0, 0xe9dcc0, 0xd2c2a2, 0xe6d2b4, 0xdcd4c4], [0x545c66, 0x4d545c, 0x60666e, 0x8b4935], 2),
  spain: M({ timber: false, wall: 0xe9e2d0, s: S.plaster, roof: 0xa5553a, rs: S.roof, slope: 0.5, shut: 1, frame: 0x4b3626, steps: false }, { 3: { wall: 0xe3d3ae, s: S.plaster, balcony: 1 } }, [0xe9e2d0, 0xe3d3ae, 0xf0e8d4, 0xdcc49a, 0xe8d8b8, 0xd9b890], [0xa5553a, 0x9a5238, 0xb06040, 0x8e4c36], 0),
  portugal: M({ timber: false, wall: 0xf0ead8, s: S.plaster, roof: 0xa85a3c, rs: S.roof, slope: 0.52, shut: 1, frame: 0x2e5a7a, band: 0x2e5a7a, steps: false }, { 3: { wall: 0xf0ead8, s: S.plaster, balcony: 1 } }, [0xf0ead8, 0xe8dcc0, 0xf2e6c2, 0xd8e0e4, 0xeed9c4, 0xe9e2d0], [0xa85a3c, 0x9a5238, 0xb06444, 0x8e4c36], 0),
  venice: M({ timber: false, wall: 0xd9a887, s: S.plaster, roof: 0x9a5238, rs: S.roof, slope: 0.45, shut: 1, frame: 0xe6dfcc, steps: false }, { 2: { wall: 0xcf8f73, arch: 1 }, 3: { wall: 0xc98a6a, s: S.plaster, arch: 1, balcony: 1 } }, [0xd9a887, 0xcf8f73, 0xe0c090, 0xc98a6a, 0xe2cfa6, 0xd4b08a], [0x9a5238, 0xa85a3c, 0x8e4c36, 0xb06444], 0),
  ottoman: M({ timber: false, wall: 0xe8dfca, s: S.plaster, roof: 0x9a5238, rs: S.roof, slope: 0.42, frame: 0x5a4030, steps: false, gable: "hip", shut: 1 }, { 3: { wall: 0xe8dfca, s: S.plaster, bay: 1 } }, [0xe8dfca, 0xd9c8a8, 0xc9a784, 0xe0d2b6, 0xb8c0b4, 0xd8b89a], [0x9a5238, 0x8e4c36, 0xa85a3c, 0x7d4534], 0),
  russia: M({ timber: false, wall: 0x6b4a30, s: S.wood, roof: 0x5a4a3a, rs: S.roof, slope: 1.25, frame: 0xd8d0bc, steps: false }, { 1: { rs: S.thatch, roof: 0x9b8556 }, 3: { wall: 0xd8ccb4, s: S.plaster, roof: 0x4e6a4a } }, [0x6b4a30, 0x5c4030, 0x7a5638, 0x644a36, 0x80603e, 0x57402e], [0x5a4a3a, 0x4e6a4a, 0x4a4a4a, 0x6a5a44], 0),
  sweden: M({ timber: false, wall: 0x8a2f25, s: S.wood, roof: 0x4a4a4a, rs: S.roof, slope: 1.0, frame: 0xf0ead8, steps: false }, { 1: { rs: S.thatch, roof: 0x8a8a5a }, 3: { wall: 0xd9c98a, s: S.plaster } }, [0x8a2f25, 0x7c2a22, 0x9a3a2a, 0xc9a85a, 0x8a2f25, 0xb0863e], [0x4a4a4a, 0x55504a, 0x3e4246, 0x6a4a3a], 0),
  scotland: M({ timber: false, wall: 0x8d877c, s: S.stone, roof: 0x4d545c, rs: S.roof, slope: 1.2, frame: 0xd9d2c0, steps: true }, { 1: { rs: S.thatch, roof: 0x8a7a55, steps: false } }, [0x8d877c, 0x7d7870, 0x9a9488, 0xcfc8b8, 0x86807a, 0xa39a88], [0x4d545c, 0x444a52, 0x565c60, 0x5a5048], 0),
  swiss: M({ slope: 0.72, shut: 1, barge: 1 }),
  poland: M({}, { 1: { gable: "hip" }, 3: { steps: false, wall: 0xd8c9a8, s: S.plaster, roof: 0x8b4935 } }),
  denmark: M({}, { 2: { wall: 0xd9b98a }, 3: { wall: 0x9a5038 } }),
  austria: M({ timber: false, wall: 0xe6d9b0, s: S.plaster, roof: 0x8b4935, rs: S.roof, frame: 0xe6dfcc, steps: false }, { 1: { timber: true, rs: S.thatch, roof: 0x9b8556, wall: 0xd8cbb0 }, 3: { wall: 0xe2cf96, s: S.plaster, quoin: 1 } }, [0xe6d9b0, 0xe2cf96, 0xd9c8a8, 0xe8c9a0, 0xd4d8c0, 0xe9dfc4], [0x8b4935, 0x7d4534, 0x9a5238, 0x5a4a44], 2),
};
let manner = "";
export function setManner(k) { manner = MANNERS[k] ? k : ""; }
export const mannerKey = () => manner;
// ---- every trade has its own look, whoever drew the plan: its walls, what stands by its door, and what rides on its roof
const TRADE_LOOK = { granary: { wall: 0x4a3a2c, s: S.wood, timber: false, tp: undefined, band: undefined }, woodcutter: { wall: 0x6f5338, s: S.wood, timber: false, tp: undefined, band: undefined }, school: { wall: 0xe6dfcb, s: S.plaster, timber: false, tp: undefined }, firehouse: { wall: 0x8c4a35, s: S.brick, timber: false, tp: undefined, band: 0xd5cdb8 } };
function tradeDoor(kind, q, dw, dh, y) {
  const side = dw / 2 + 0.55, SACK = 0xb9a57c, LOG = 0x6a4c30;
  const lamp = (k = 1) => { q.box(0.06, 0.06, 0.6, IRON, S.plain, k * side, y + dh + 0.25, 0.3); q.box(0.26, 0.05, 0.26, IRON, S.plain, k * side, y + dh + 0.25, 0.55); q.box(0.2, 0.3, 0.2, 0xf0d9a0, S.lamp, k * side, y + dh - 0.06, 0.55); };
  const sign = (c, c2) => { q.box(0.06, 0.06, 1, IRON, S.plain, -side, y + dh + 0.55, 0.5); q.box(0.07, 0.62, 0.72, c, S.wood, -side, y + dh - 0.07, 0.62); q.box(0.1, 0.3, 0.3, c2, S.plain, -side, y + dh + 0.08, 0.62); };
  if (kind === "inn") { sign(0x2f4a2e, 0xc8a24a); lamp(); q.box(1.7, 0.08, 0.42, OAK, S.wood, side + 1.2, y + 0.44, 0.36); for (const k of [-0.7, 0.7]) q.box(0.08, 0.44, 0.36, OAK, S.wood, side + 1.2 + k, y, 0.36); for (const k of [0, 0.62]) { q.box(0.5, 0.74, 0.5, 0x6b4a30, S.wood, -side - 0.9 - k, y, 0.42); q.box(0.54, 0.05, 0.54, IRON, S.plain, -side - 0.9 - k, y + 0.52, 0.42); } }
  else if (kind === "workshop") { sign(0x2a2622, 0x9a9a94); q.box(1.5, 0.1, 0.6, OAK, S.wood, side + 1.1, y + 0.8, 0.46); for (const k of [-0.62, 0.62]) q.box(0.1, 0.8, 0.5, OAK, S.wood, side + 1.1 + k, y, 0.46); q.box(0.4, 0.24, 0.18, IRON, S.plain, side + 1.1, y + 0.9, 0.46); q.box(0.8, 0.5, 0.5, 0x5a4634, S.wood, -side - 0.9, y, 0.42); }
  else if (kind === "watch") { lamp(); lamp(-1); q.box(0.85, 2.1, 0.85, 0x26332b, S.wood, side + 1, y, 0.5); q.box(1, 0.12, 1, 0x1c2620, S.wood, side + 1, y + 2.1, 0.5); q.box(0.5, 1.7, 0.04, 0x10140f, S.plain, side + 1, y + 0.1, 0.93); }
  else if (kind === "firehouse") { q.trim(dw + 1.5, dh + 0.5, 0.1, 0x8a2a22, S.wood, 0, y, 0.12); q.trim(0.06, dh + 0.5, 0.04, IRON, S.plain, 0, y, 0.2); for (const h of [0.5, 1.8]) q.trim(dw + 1.5, 0.08, 0.04, IRON, S.plain, 0, y + h, 0.2); lamp(dw / 2 + 1 > side ? (dw / 2 + 1) / side : 1); for (let k = 0; k < 4; k++) q.box(0.22, 0.26, 0.22, 0x5a3a26, S.wood, side + 1 + k * 0.34, y + 1.25, 0.16); q.box(1.5, 0.06, 0.06, IRON, S.plain, side + 1.5, y + 1.55, 0.14); for (const k of [-0.22, 0.22]) q.box(0.06, 3.2, 0.06, OAK, S.wood, -side - 1.4 + k, y, 0.22); for (let k = 0; k < 7; k++) q.box(0.44, 0.05, 0.05, OAK, S.wood, -side - 1.4, y + 0.35 + k * 0.42, 0.22); }
  else if (kind === "stables") { q.trim(dw, 0.07, 0.04, IRON, S.plain, 0, y + 1.08, 0.16); q.box(1.5, 0.45, 0.55, STONE, S.stone, side + 1.2, y, 0.5); q.box(1.3, 0.04, 0.36, 0x2d4a4c, S.pond, side + 1.2, y + 0.43, 0.5); q.box(0.95, 0.6, 0.62, 0xb59a4a, S.thatch, -side - 0.9, y, 0.46); q.box(0.95, 0.55, 0.62, 0xa88f44, S.thatch, -side - 1.2, y + 0.6, 0.46); for (const k of [-0.8, 0.8]) q.box(0.1, 1, 0.1, OAK, S.wood, side + 1.2 + k, y, 1.25); q.box(1.8, 0.09, 0.09, OAK, S.wood, side + 1.2, y + 0.95, 1.25); }
  else if (kind === "woodcutter") { for (let r = 0; r < 4; r++) q.box(2 - r * 0.34, 0.3, 0.95, r % 2 ? 0x7a5a3a : LOG, S.wood, side + 1.3, y + r * 0.3, 0.56); q.box(0.52, 0.46, 0.52, LOG, S.wood, -side - 0.8, y, 0.95); q.box(0.05, 0.75, 0.05, OAK, S.wood, -side - 0.8, y + 0.46, 0.95); q.box(0.2, 0.14, 0.04, IRON, S.plain, -side - 0.72, y + 1.1, 0.95); }
  else if (kind === "granary") { q.trim(dw + 0.9, dh + 0.3, 0.1, 0x33271e, S.wood, 0, y, 0.12); for (const h of [0.5, 1.7]) q.trim(dw + 0.9, 0.08, 0.04, IRON, S.plain, 0, y + h, 0.2); for (const [u, h] of [[0, 0], [0.62, 0], [0.3, 0.34]]) q.box(0.6, 0.36, 0.46, SACK, S.plain, side + 1 + u, y + h, 0.42); }
  else if (kind === "school") { q.box(0.95, 0.75, 0.06, 0x2a2622, S.wood, side + 0.7, y + 1.1, 0.06); q.box(1.05, 0.06, 0.08, OAK, S.wood, side + 0.7, y + 1.85, 0.06); lamp(-1); }
  else if (kind === "infirmary") { lamp(); lamp(-1); }
  // the newspaper office: its sign, yesterday's sheets pegged to a board by the door, and bundles tied for the carrier
  else if (kind === "press") { sign(0x2a2622, 0xe6dfcb); lamp(); q.box(1.6, 1.1, 0.06, 0x3a2c20, S.wood, side + 1.05, y + 0.9, 0.06); for (const u of [-0.5, 0, 0.5]) for (const h of [0.08, 0.58]) q.box(0.38, 0.44, 0.03, 0xe6dfcb, S.plain, side + 1.05 + u, y + 0.93 + h, 0.1);
    for (const [u, n] of [[0.85, 3], [1.5, 2]]) for (let k = 0; k < n; k++) { q.box(0.52, 0.2, 0.38, 0xe6dfcb, S.plain, -side - u, y + k * 0.21, 0.5); q.box(0.07, 0.21, 0.4, 0x7a6a4c, S.plain, -side - u, y + k * 0.21, 0.5); } }
}
function tradeRoof(kind, b, st, cx, ty, cz, flat, front) {
  const cap = (r, h, y, c, n = 4) => b.add(new THREE.ConeGeometry(r, h, n).rotateY(Math.PI / n), c, S.roof, cx, y + h / 2, cz), BRONZE = 0xb08a45;
  // on a flat roof it stands on a block of its own, so it shows over the parapet
  if (flat && (kind === "school" || kind === "stables" || kind === "infirmary")) { b.box(1.5, 1, 1.5, st.wall, st.s, cx, ty - 0.6, cz); ty += 0.55; }
  // the granary's hoist is in the front wall at the eaves, whatever the roof: its beam reaches out over the street and the sack hangs clear of the wall
  if (kind === "granary") { const [fx, fy, fz] = front; b.box(1.5, 1.7, 1.6, 0x4a3a2c, S.wood, fx, fy - 0.1, fz - 0.45); b.add(new THREE.ConeGeometry(1.3, 0.9, 4).rotateY(Math.PI / 4), st.roof, S.roof, fx, fy + 2.05, fz - 0.45); b.box(0.16, 0.16, 1.8, OAK, S.wood, fx, fy + 1.15, fz + 0.9); b.box(0.04, 1.5, 0.04, 0xb9a57c, S.plain, fx, fy - 0.35, fz + 1.6); b.ball(0.32, 0xb9a57c, S.plain, fx, fy - 0.6, fz + 1.6, 1.25); }
  else if (kind === "stables") { b.box(0.95, 1.05, 0.95, 0x4a3a2c, S.wood, cx, ty - 0.5, cz); cap(0.9, 0.7, ty + 0.55, st.roof); b.box(0.04, 0.9, 0.04, IRON, S.plain, cx, ty + 1.2, cz); b.box(0.62, 0.05, 0.03, IRON, S.plain, cx, ty + 1.9, cz); b.box(0.16, 0.16, 0.03, IRON, S.plain, cx - 0.3, ty + 1.85, cz); }
  else if (kind === "school") { for (const k of [-0.42, 0.42]) b.box(0.13, 1.15, 0.13, OAK, S.wood, cx + k, ty - 0.25, cz); b.box(1.25, 0.1, 0.75, st.roof, S.roof, cx, ty + 0.9, cz); b.box(0.9, 0.06, 0.06, IRON, S.plain, cx, ty + 0.78, cz); b.ball(0.22, BRONZE, S.plain, cx, ty + 0.5, cz, 1.1); }
  else if (kind === "firehouse") { b.box(1.5, ty + 1.2, 1.5, st.wall, st.s, cx, 0, cz); b.box(1.8, 0.16, 1.8, st.band || OAK, S.stone, cx, ty + 1.2, cz); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.14, 1.1, 0.14, OAK, S.wood, cx + a * 0.62, ty + 1.36, cz + c * 0.62); cap(1.3, 1.2, ty + 2.46, st.roof); b.ball(0.26, BRONZE, S.plain, cx, ty + 1.85, cz, 1.1); }
  else if (kind === "watch") { b.box(1.5, 1.5, 1.5, st.wall, st.s, cx, ty - 0.7, cz); b.box(1.85, 0.14, 1.85, OAK, S.wood, cx, ty + 0.8, cz); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.1, 0.9, 0.1, OAK, S.wood, cx + a * 0.82, ty + 0.94, cz + c * 0.82); for (const [a, c] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) b.box(a ? 0.06 : 1.7, 0.06, a ? 1.7 : 0.06, OAK, S.wood, cx + a * 0.82, ty + 1.6, cz + c * 0.82); b.box(0.06, 1.5, 0.06, IRON, S.plain, cx, ty + 0.94, cz); b.box(0.24, 0.32, 0.24, 0xf0d9a0, S.lamp, cx, ty + 2.44, cz); }
  else if (kind === "infirmary") { b.cyl(0.55, 0.55, 1.3, 0xe6dfcc, S.plaster, cx, ty - 0.6, cz, 8); cap(0.72, 1.1, ty + 0.7, 0x5f8f7e, 8); b.ball(0.13, BRONZE, S.plain, cx, ty + 1.9, cz); }
}
export function raiseBuilding(kind, style, p, hand = 0) {
  const m0 = style <= 3 && MANNERS[manner], mn = m0 && hand >= m0.keep && m0, H0 = HANDS[style]?.[hand] || {}, b = new Builder(), st = { ...STYLE[style], ...(mn ? { ...mn.all, ...(mn.by[style] || {}), ...(mn.walls && !(mn.by[style]?.wall && hand % 2) ? { wall: mn.walls[hand % mn.walls.length] } : {}), ...(mn.roofs && (mn.by[style]?.rs ?? mn.all.rs) !== S.thatch ? { roof: mn.roofs[(hand * 3 + style) % mn.roofs.length] } : {}) } : {}), ...(mn && mn.all.timber === false ? { ...H0, tp: undefined } : H0) }, [W, D] = dims(kind, p), H = storey(kind), X = x => (x - W / 2) * C, Z = z => (z - D / 2) * C, idx = (x, z) => z * W + x;
  Object.assign(st, TRADE_LOOK[kind]);
  const ins = (x, z) => x >= 0 && z >= 0 && x < W && z < D, at = (F, x, z) => ins(x, z) && p.f[F] ? p.f[F].c[idx(x, z)] : 0, high = (x, z) => { let n = 0; while (n < p.f.length && at(n, x, z)) n++; return n; };
  const last = p.f.length - 1, plane = (w, h, c, s, x, y, z, ry) => b.add(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), c, s, x, y, z, ry), shop = w => kind === "market" || kind === "house" && p.k === "shop" && !w.v && w.b;
  // something fixed to a wall: `u` along it, `o` out from it
  // (whatever is fixed flat to a wall is only ever seen from in front and above: its back and underside are never drawn, nor the edges of anything thin)
  const on = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return { box: (w, h, d, col, sf, u, y, o) => b.box(w, h, d, col, sf, x + c * u + s * o, y, z - s * u + c * o, ry), trim: (w, h, d, col, sf, u, y, o) => b.add(lean(w, h, d), col, sf, x + c * u + s * o, y, z - s * u + c * o, ry), add: (g, col, sf, u, y, o, rx = 0) => b.add(g, col, sf, x + c * u + s * o, y, z - s * u + c * o, ry, rx) }; };
  const spot = w => w.v ? [X(w.x), Z(w.z + 0.5), w.a ? -Math.PI / 2 : Math.PI / 2] : [X(w.x + 0.5), Z(w.z), w.a ? Math.PI : 0];
  const late = style >= 4 && style < 7, DOOR = [0, 0x5d4029, 0x4b3626, 0x27402f, 0x22304a, 0x3a2024, 0x3c3026, 0x4f3b28][style];
  if (st.sl) st.slope *= st.sl; const nog = st.timber && st.tp === 3, wcol = nog ? 0x9a5a42 : st.wall, wsf = nog ? S.brick : st.s, QUOIN = 0xcfc7b3, GLASS = 0x39424a;
  if (p.g) garden(b, p, W, D, X, Z, wayOut(kind, p)?.way);
  for (let F = 0; F <= last; F++) {
    const y = BASE + F * H;
    for (const [, w] of edges(kind, p, F)) {
      const [x, z, ry] = spot(w), q = on(x, z, ry);
      const g = F ? 0 : 1.6; plane(C + 0.01, H + g, wcol, wsf, x, y - g, z, ry); if (!F) q.trim(C + 0.14, (st.plinth ? 1.0 : 0.55) + 1.25, 0.26, STONE, S.stone, 0, y - 1.6, 0);      // (the stone footing stands well proud of the wall and goes down into the ground with it, so neither shows through the other)
      const front = !w.v && w.b, ix = w.v ? w.x - (w.a ? 0 : 1) : w.x, iz = w.v ? w.z : w.z - (w.a ? 0 : 1);      // (the square this stretch of wall belongs to)
      const lowRoof = F && high(w.v ? w.x - (w.a ? 1 : 0) : w.x, w.v ? w.z : w.z - (w.a ? 1 : 0)) === F;      // (a lower wing's roof comes up against this stretch)
      if (st.timber) {
        const T = 0.17, tp = st.tp || 0, brace = k => b.add(new THREE.BoxGeometry(0.14, H * 0.98, 0.08).rotateZ(k * 0.5).scale(1, 0.95, 1), OAK, S.wood, x + Math.sin(ry) * 0.02, y + H * 0.48, z + Math.cos(ry) * 0.02, ry);
        q.trim(C, T, 0.1, OAK, S.wood, 0, y + H - T, 0.04); if (tp !== 4) { q.trim(T, H, 0.09, OAK, S.wood, -C / 2, y, 0.03); q.trim(T, H, 0.09, OAK, S.wood, C / 2, y, 0.03); q.trim(C, 0.12, 0.08, OAK, S.wood, 0, y + 0.78, 0.03); }
        if (tp === 1 && w.s === "wall") for (const u of [-C / 6, C / 6]) q.trim(0.12, H, 0.08, OAK, S.wood, u, y, 0.03);
        if (w.s === "wall") { if (tp === 2) { brace(1); brace(-1); } else if ((tp === 0 || tp === 3) && (w.x + w.z + F) % 2) brace((w.x + w.z) % 4 < 2 ? 1 : -1); }
      }
      else if (st.band) q.trim(C + 0.04, 0.18, 0.1, st.band, S.stone, 0, y + H - 0.2, 0.03);
      if (st.poly) for (const yy of [0.74, H * 0.6]) q.trim(C + 0.02, 0.07, 0.06, CREAM, S.stone, 0, y + yy, 0.02);
      if (st.rust && !F) for (const yy of [0.5, 1.0, 1.5, 2.0, 2.5]) q.trim(C + 0.02, 0.05, 0.05, 0x8f8878, S.stone, 0, y + yy, 0.005);
      if (st.pilaster) q.trim(0.36, H, 0.16, st.wall, st.s, -C / 2, y, 0.04);
      if (st.corbel && F === last) for (let i = 0; i < 4; i++) q.trim(0.17, 0.24, 0.22, st.wall, st.s, -C / 2 + (i + 0.5) * C / 4, y + H - 0.44, 0.08);
      if (st.quoin) for (const e of [-1, 1]) { const out = w.v ? !at(F, ix, iz + e) : !at(F, ix + e, iz); if (!out) continue; const u = w.v ? (w.a ? e : -e) : (w.a ? -e : e); for (let k = 0; k < 6; k++) { const ww = k % 2 ? 0.3 : 0.44; q.trim(ww, H / 6 - 0.03, 0.1, QUOIN, S.stone, u * (C / 2 - ww / 2), y + k * H / 6, 0.035); } }
      if (w.s === "door") {
        const big = kind === "factory" || kind === "brickworks", dw = big ? 1.3 : 1, dh = big ? 2.7 : 2.15; q.trim(dw + 0.34, dh + 0.2, 0.12, late || style === 3 ? CREAM : OAK, S.stone, 0, y - 0.05, 0.03); q.trim(dw, dh, 0.1, DOOR, S.wood, 0, y, 0.09); if (dh < 2.5) q.trim(dw * 0.8, 0.3, 0.04, 0x39424a, S.glass, 0, y + dh - 0.38, 0.14);
        if (st.hood && !big) { q.add(new THREE.BoxGeometry(dw + 0.8, 0.09, 0.8), st.roof, st.rs === S.thatch ? S.wood : S.roof, 0, y + dh + 0.5, 0.4, 0.32); for (const k of [-1, 1]) q.add(new THREE.BoxGeometry(0.08, 0.08, 0.7), OAK, S.wood, k * (dw / 2 + 0.24), y + dh + 0.12, 0.32, -0.6); }
        q.trim(dw + 0.4, 0.16, 0.5, STONE, S.stone, 0, y - 0.16, 0.2); q.trim(dw + 0.6, 0.16, 0.9, STONE, S.stone, 0, y - 0.33, 0.25); tradeDoor(kind, q, dw, dh, y); if (kind === "townhall" || kind === "infirmary") { q.trim(dw + 1, 0.22, 1, st.band || OAK, S.stone, 0, y + dh + 0.2, 0.4); for (const k of [-1, 1]) q.trim(0.16, dh + 0.2, 0.16, st.band || OAK, S.stone, k * (dw / 2 + 0.36), y, 0.8); }
      } else if (w.s === "win" && !lowRoof) {
        const sf = !F && shop(w), ww = sf ? 1.2 : st.win[0], wh = sf ? 1.7 : Math.min(st.win[1], H - 1.1), wy = y + (sf ? 0.6 : 0.88);
        q.trim(ww + 0.2, wh + 0.2, 0.09, st.frame, st.timber ? S.wood : S.plain, 0, wy - 0.1, 0.02); for (const k of [-1, 1]) q.trim(ww / 2 - 0.05, wh, 0.07, 0x39424a, S.glass, k * ww / 4, wy, 0.05); q.trim(ww, 0.05, 0.08, st.frame, st.timber ? S.wood : S.plain, 0, wy + wh * 0.62, 0.06);
        q.trim(ww + 0.32, 0.1, 0.24, st.lintel ?? st.frame, st.timber ? S.wood : S.stone, 0, wy - 0.18, 0.1); if (st.lintel && !st.arch) q.trim(ww + 0.3, 0.2, 0.15, st.lintel, S.stone, 0, wy + wh + 0.08, 0.05);
        if (st.arch) { const lc = st.lintel ?? st.band ?? QUOIN; q.trim(ww + 0.34, 0.15, 0.13, lc, S.stone, 0, wy + wh + 0.08, 0.05); q.trim(0.2, 0.34, 0.17, lc, S.stone, 0, wy + wh + 0.05, 0.06); for (const k of [-1, 1]) q.trim(0.16, 0.24, 0.15, lc, S.stone, k * (ww / 2 + 0.06), wy + wh + 0.03, 0.05); }
        if (st.shut && !sf) for (const k of [-1, 1]) { q.trim(ww / 2 - 0.02, wh + 0.04, 0.05, 0x3d5a45, S.wood, k * (ww * 0.75 + 0.1), wy, 0.085); for (const v of [0.25, 0.7]) q.trim(ww / 2 - 0.02, 0.06, 0.06, 0x2f4636, S.wood, k * (ww * 0.75 + 0.1), wy + wh * v, 0.09); }
        if (st.bay && !F && front && !sf) { q.trim(ww + 0.56, wh + 0.55, 0.52, st.wall, st.s, 0, wy - 0.3, 0.26); q.trim(ww + 0.2, wh, 0.05, st.frame, S.plain, 0, wy, 0.52); for (const k of [-1, 1]) q.trim(ww / 2 - 0.02, wh - 0.1, 0.05, GLASS, S.glass, k * (ww / 4 + 0.02), wy + 0.05, 0.54); for (const k of [-1, 1]) q.trim(0.05, wh - 0.1, 0.34, GLASS, S.glass, k * (ww / 2 + 0.29), wy + 0.05, 0.28); q.trim(ww + 0.76, 0.12, 0.66, st.roof, S.roof, 0, wy + wh + 0.25, 0.3); q.trim(ww + 0.66, 0.14, 0.6, st.band || CREAM, S.stone, 0, wy - 0.38, 0.28); }
        if (st.balcony && F === 1 && front) { q.trim(ww + 0.6, 0.09, 0.55, STONE, S.stone, 0, wy - 0.32, 0.28); q.trim(ww + 0.6, 0.05, 0.05, IRON, S.plain, 0, wy + 0.42, 0.53); for (let i = 0; i < 6; i++) q.trim(0.035, 0.66, 0.035, IRON, S.plain, -ww / 2 - 0.28 + i * (ww + 0.56) / 5, wy - 0.23, 0.53); for (const k of [-1, 1]) q.trim(0.035, 0.05, 0.5, IRON, S.plain, k * (ww / 2 + 0.28), wy + 0.42, 0.28); }
        if (sf) { q.add(new THREE.BoxGeometry(C, 0.06, 1), [0x7d4a3c, 0x5c6b57, 0xa58d62][(p.W || 0) % 3], S.cloth, 0, y + 2.5, 0.48, 0.42); }
      }
    }
  }

  // ---- roofs: one to each stretch of the same height
  const h = []; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) h.push(high(x, z)); const hv = (x, z) => ins(x, z) ? h[idx(x, z)] : 0, done = new Set(), lay = p.r; let tallest = null;
  for (let z0 = 0; z0 < D; z0++) for (let x0 = 0; x0 < W; x0++) {
    const n = hv(x0, z0); if (!n || done.has(idx(x0, z0))) continue; const cells = [], q = [[x0, z0]]; done.add(idx(x0, z0));
    while (q.length) { const [x, z] = q.pop(); cells.push([x, z]); for (const [a, c] of N4) { const i = idx(x + a, z + c); if (hv(x + a, z + c) === n && !done.has(i)) { done.add(i); q.push([x + a, z + c]); } } }
    const has = new Set(cells.map(([x, z]) => idx(x, z))), inC = (x, z) => ins(x, z) && has.has(idx(x, z)), y = BASE + n * H; let peak = 0; const rims = []; for (const [x, z] of cells) for (const [a, c, ry] of N4) if (!inC(x + a, z + c)) rims.push([x, z, a, c, ry]);
    const rim = (hh, d, col, sf, yy, out) => { for (const [x, z, a, c, ry] of rims) { const g = out > 0 ? out : 0, lo = hv(x + a, z + c) > n; if (lo) continue; on(X(x + 0.5 + a / 2), Z(z + 0.5 + c / 2), ry).box(C + g * 2, hh, d, col, sf, 0, yy, out - d / 2); } };
    if (lay === "front" || lay === "side") {
      const F0 = lay === "front", A0 = F0 ? D : W, B0 = F0 ? W : D, get = (a, k) => F0 ? inC(k, a) : inC(a, k), runs = [];
      for (let a = 0; a < A0; a++) for (let k = 0; k < B0; k++) if (get(a, k) && !(k && get(a, k - 1))) { let e = k; while (e < B0 && get(a, e)) e++; const r = runs.find(r => r.k === k && r.e === e && r.a1 === a); if (r) r.a1++; else runs.push({ a0: a, a1: a + 1, k, e }); }
      // an L or a T: the deeper part does not get a taller roof of its own standing over the rest. The main roof runs on across it, and what sticks out beyond gets a cross-gable that runs back into the main slope
      if (runs.length > 1) { const area = r => (r.a1 - r.a0) * (r.e - r.k), main = runs.reduce((m, r) => area(r) > area(m) ? r : m, runs[0]); let ch = true; while (ch) { ch = false; for (const r of runs) { if (r === main || r.F !== undefined || !(r.a0 === main.a1 || r.a1 === main.a0) || r.k > main.k || r.e < main.e || r.k === main.k && r.e === main.e) continue;
          const a0 = r.a0, a1 = r.a1, ext = (main.e - main.k) * C / 2; if (a0 === main.a1) main.a1 = a1; else main.a0 = a0; runs.splice(runs.indexOf(r), 1);
          if (r.e > main.e) runs.push({ F: !F0, a0: main.e, a1: r.e, k: a0, e: a1, ext, sh: -ext / 2, bury: -1, under: main });
          if (r.k < main.k) runs.push({ F: !F0, a0: r.k, a1: main.k, k: a0, e: a1, ext, sh: ext / 2, bury: 1, under: main }); ch = true; break; } } }
      for (const r of runs) {
        const F = r.F ?? F0, A = F ? D : W, B = F ? W : D, top = r.under ? Math.min(5.6, (r.under.e - r.under.k) * C / 2 * st.slope) * 0.9 : 5.6;
        const w = (r.e - r.k) * C, L = (r.a1 - r.a0) * C + (r.ext || 0), hh = Math.min(top, w / 2 * st.slope), ca = ((r.a0 + r.a1) / 2 - A / 2) * C + (r.sh || 0), ck = ((r.k + r.e) / 2 - B / 2) * C, x = F ? ck : ca, z = F ? ca : ck, ry = F ? Math.PI / 2 : 0; peak = Math.max(peak, hh);
        const gb = st.gable || (st.steps ? "step" : "plain"), par = w > 2 * C && (gb === "step" && F || gb === "bell" || gb === "spout"), step = par && gb === "step", hipd = gb === "hip";
        b.roof(L, w, hh, st.roof, st.rs, x, y, z, { over: par ? 0.02 : st.rs === S.thatch ? 0.42 : 0.22, gable: wcol, gsurf: wsf, ry, thick: st.thick || 0.15, hip: hipd ? Math.min(0.92, w / L) : 0 });
        if (st.dormer && st.rs !== S.thatch && L >= 2 * C && hh > 1.5 && w > 2 * C) { const n = Math.max(1, Math.floor(L / (2 * C) + 0.01)), fr = 0.6, yb = y + hh * (1 - fr) + 0.05; for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const off = (i + 0.5) / n * L - L / 2; if (hipd && Math.abs(off) > L / 2 - w / 2 + 0.2) continue; const dq = on(x + (F ? 0 : off), z + (F ? off : 0), F ? sd * Math.PI / 2 : (sd > 0 ? 0 : Math.PI)), o0 = w / 2 * fr; dq.box(0.95, 1.0, 1.1, st.wall, st.s, 0, yb, o0 - 0.55); dq.box(0.72, 0.78, 0.05, st.frame, S.plain, 0, yb + 0.12, o0 + 0.01); dq.box(0.56, 0.62, 0.05, GLASS, S.glass, 0, yb + 0.2, o0 + 0.03); dq.box(1.2, 0.1, 1.3, st.roof, S.roof, 0, yb + 1.0, o0 - 0.5); } }
        for (const s of [-1, 1]) { if (hipd || r.bury === s) continue; const g = on(x + (F ? 0 : s * L / 2), z + (F ? s * L / 2 : 0), F ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2), rake = (col, sf2, th, dp, o) => { const len = Math.hypot(w / 2, hh) + 0.3, ang = Math.atan2(hh, w / 2); for (const k of [-1, 1]) g.add(new THREE.BoxGeometry(len, th, dp).rotateZ(-k * ang), col, sf2, k * w / 4, y + hh / 2 + 0.08, o); };
          if (st.barge && !par) rake(OAK, S.wood, 0.17, 0.1, st.rs === S.thatch ? 0.44 : 0.25);
          if (st.hoist && hh > 2.4) { g.box(0.15, 0.15, 1.2, OAK, S.wood, 0, y + hh - (par ? 0.2 : 0.75), 0.6); g.box(0.04, 0.45, 0.04, IRON, S.plain, 0, y + hh - (par ? 0.65 : 1.2), 1.1); }
          if (par && gb !== "step") { const bell = gb === "bell", N = bell ? 9 : 10, sh = hh / N, tw = bell ? 0.95 : 0.55, th = bell ? 0.95 : 0.6; for (let k = 0; k < N; k++) { const t = k / N, ww = Math.max(tw, bell ? w * Math.pow(1 - t, 0.62) + 0.1 : w * (1 - t) + 0.16); g.box(ww, sh + 0.02, 0.34, st.wall, st.s, 0, y + k * sh, -0.12); if (bell && k && k < 4) for (const e of [-1, 1]) g.box(0.24, 0.1, 0.44, st.band, S.stone, e * (ww / 2 - 0.1), y + (k + 1) * sh, -0.12); }
            g.box(tw, th, 0.34, st.wall, st.s, 0, y + hh, -0.12); g.box(tw + 0.16, 0.13, 0.46, st.band, S.stone, 0, y + hh + th, -0.12); if (bell) { g.add(new THREE.CylinderGeometry(tw / 2, tw / 2, 0.36, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), st.wall, st.s, 0, y + hh + th + 0.12, -0.12); g.box(w + 0.1, 0.13, 0.46, st.band, S.stone, 0, y + sh, -0.12); } else rake(st.band, S.stone, 0.12, 0.46, -0.12);
            if (hh > 2.2) { g.box(0.8, 1.1, 0.08, st.frame, S.plain, 0, y + 0.5, 0.07); g.box(0.6, 0.9, 0.06, GLASS, S.glass, 0, y + 0.6, 0.11); } }
          if (hh > 2.2 && !par) { g.box(0.76, 1.06, 0.08, st.frame, st.timber ? S.wood : S.plain, 0, y + 0.42, 0.04); g.box(0.58, 0.86, 0.06, 0x39424a, S.glass, 0, y + 0.52, 0.08); if (st.timber && st.tp !== 4) { g.box(w * 0.5, 0.15, 0.08, OAK, S.wood, 0, y + hh * 0.5, 0.03); g.box(w, 0.16, 0.08, OAK, S.wood, 0, y, 0.03); if (st.tp === 1 || st.tp === 2) for (const k of [-1, 1]) g.box(0.13, hh * 0.72, 0.08, OAK, S.wood, k * w * 0.13, y, 0.03); } }
          if (step) { const N = 5; for (let k = 0; k < N; k++) { const ww = w * (1 - k / N) + 0.1, sh = hh / N + (k === N - 1 ? 0.65 : 0.02); g.box(ww, sh, 0.34, st.wall, st.s, 0, y + k * hh / N, -0.12); const c = w / N / 2 + 0.12; if (k === N - 1) g.box(ww + 0.1, 0.12, 0.44, st.band, S.stone, 0, y + k * hh / N + sh, -0.12); else for (const e of [-1, 1]) g.box(c, 0.12, 0.44, st.band, S.stone, e * (ww / 2 - c / 2 + 0.05), y + k * hh / N + sh, -0.12); } if (hh > 2.2) { g.box(0.8, 1.1, 0.08, st.frame, S.plain, 0, y + 0.5, 0.07); g.box(0.6, 0.9, 0.06, 0x39424a, S.glass, 0, y + 0.6, 0.11); } } }
      }
    } else if (lay === "flat") {
      peak = 0.6; for (const [x, z] of cells) b.add(new THREE.PlaneGeometry(C, C).rotateX(-Math.PI / 2), st.rs === S.thatch ? 0x6b6252 : st.roof, S.roof, X(x + 0.5), y + 0.24, Z(z + 0.5)); rim(0.75, 0.24, st.wall, st.s, y, 0); rim(0.12, 0.36, st.band || 0xb9ae97, S.stone, y + 0.75, 0.06); rim(0.2, 0.3, st.band || OAK, S.stone, y - 0.12, 0.2);
    } else {                                                // hipped: every slope rises from its nearest edge, and they meet where they meet
      const far = (u, v) => { let m = 99; for (let z = -1; z <= D; z++) for (let x = -1; x <= W; x++) if (!inC(x, z)) m = Math.min(m, Math.max(x - u, u - x - 1, z - v, v - z - 1, 0)); return m; };
      let top = 0; for (const [x, z] of cells) top = Math.max(top, far(x + 0.5, z + 0.5), far(x, z), far(x + 1, z), far(x, z + 1), far(x + 1, z + 1)); const k = Math.min(st.slope * C, 5 / top), rise = lay === "mansard" ? d => d <= 0.5 ? d * 4.4 : 2.2 + (d - 0.5) * 0.35 : d => d * k; peak = rise(top);
      const P = [], v = (u, w, d) => P.push(X(u), rise(d), Z(w));
      for (const [x, z] of cells) for (const i of [0, 0.5]) for (const j of [0, 0.5]) {
        const u0 = x + i, u1 = u0 + 0.5, w0 = z + j, w1 = w0 + 0.5, a = far(u0, w0), bb = far(u1, w0), c = far(u1, w1), d = far(u0, w1), m = far(u0 + 0.25, w0 + 0.25);
        if (Math.abs((a + c) / 2 - m) <= Math.abs((bb + d) / 2 - m)) { v(u0, w0, a); v(u0, w1, d); v(u1, w1, c); v(u0, w0, a); v(u1, w1, c); v(u1, w0, bb); } else { v(u0, w0, a); v(u0, w1, d); v(u1, w0, bb); v(u0, w1, d); v(u1, w1, c); v(u1, w0, bb); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); b.add(g, st.roof, st.rs, 0, y + 0.1, 0); rim(0.2, 0.34, st.band || OAK, st.timber ? S.wood : S.stone, y - 0.08, 0.26);
      if (lay === "mansard") for (const [x, z, a, c, ry] of rims) if ((a ? z : x) % 2 === 0 && hv(x + a, z + c) < n) { const q2 = on(X(x + 0.5 + a / 2), Z(z + 0.5 + c / 2), ry); q2.box(1.05, 1.6, 0.8, st.wall, st.s, 0, y + 0.3, -0.5); q2.box(0.8, 1.2, 0.06, st.frame, S.plain, 0, y + 0.45, -0.08); q2.box(0.6, 1, 0.06, 0x39424a, S.glass, 0, y + 0.55, -0.04); q2.box(1.25, 0.12, 1, st.roof, S.roof, 0, y + 1.9, -0.45); }
    }
    if (!tallest || n > tallest.n || n === tallest.n && cells.length > tallest.cells.length) tallest = { n, cells, peak, y, flat: lay === "flat" };
    if (kind !== "granary" && kind !== "stables" && (kind !== "factory" && kind !== "townhall" || cells.length > 8)) { const c = cells.slice().sort((p, q) => p[1] - q[1] || p[0] - q[0]), many = Math.max(1, Math.min(4, Math.round(cells.length / (p.W ? 28 : 14)))); for (let i = 0; i < many; i++) { const [x, z] = c[Math.min(c.length - 1, Math.floor((i + 0.25) * c.length / many))]; b.stack(peak + 0.9, st.s === S.brick ? st.wall : 0x8a5a44, X(x + 0.5), y, Z(z + 0.5), kind === "workshop" ? 0.85 : 0.62, kind === "workshop" ? 0.9 : 0.45); } }
  }
  if (!tallest) { if (!b.parts.length) b.box(0.01, 0.01, 0.01, STONE, S.stone, 0, -1, 0); return b.done(); }      // (nothing left standing)
  // what tells you the trade
  const [mx, mz] = tallest.cells.reduce((a, [x, z]) => [a[0] + x / tallest.cells.length, a[1] + z / tallest.cells.length], [0, 0]), mid = tallest.cells.slice().sort((a, c) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(c[0] - mx, c[1] - mz))[0], cx = tallest.cells.length % 2 || !tallest.cells.some(c => c[0] === mid[0] + 1) || Math.abs(mx % 1) < 0.01 ? X(mid[0] + 0.5) : X(Math.round(mx + 0.5)), cz = Math.abs(mz % 1) < 0.01 ? Z(mid[1] + 0.5) : Z(mid[1] + 0.5), ty = tallest.y + tallest.peak;
  if (kind === "townhall") { b.box(2.5, ty + 1.8, 2.5, st.wall, st.s, cx, 0, cz);        // (the clock tower stands on the ground and comes up through the roof, so it never hangs in the air beside a lower wing)
    b.box(2.9, 0.22, 2.9, st.band || OAK, S.stone, cx, ty + 1.8, cz); for (const [, , r] of N4) on(cx, cz, r).add(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 20).rotateX(Math.PI / 2), 0xf0ead8, S.lamp, 0, ty + 0.85, 1.27); for (const [, , r] of N4) { on(cx, cz, r).box(0.07, 0.5, 0.04, IRON, S.plain, 0, ty + 0.85, 1.34); on(cx, cz, r).box(0.36, 0.07, 0.04, IRON, S.plain, 0.15, ty + 0.82, 1.34); } b.add(new THREE.ConeGeometry(2, 3.6, 4).rotateY(Math.PI / 4), 0x5f8f7e, S.roof, cx, ty + 3.8, cz); b.ball(0.16, 0xb08a45, S.plain, cx, ty + 5.7, cz); }
  const fz = Math.max(...tallest.cells.map(c => c[1])), fr = tallest.cells.filter(c => c[1] === fz).map(c => c[0]), fm = fr.reduce((a, x) => a + x, 0) / fr.length, fc = fr.slice().sort((a, c) => Math.abs(a - fm) - Math.abs(c - fm))[0];
  tradeRoof(kind, b, st, cx, ty, cz, tallest.flat, [X(fc + 0.5), tallest.y, Z(fz + 1)]);
  if (kind === "factory" || kind === "brickworks") {       // the great chimney, in the yard if there's room for it
    let s = null; for (let z = 0; z < D - 1; z++) for (let x = 0; x < W - 1; x++) if (![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, c]) => at(0, x + a, z + c) || "htowvf".includes(p.g?.[idx(x + a, z + c)] || "-"))) { s ||= [x + 1, z + 1]; } const f = kind === "factory", t = tallest.y + tallest.peak, hh = Math.max(f ? 27 : 13, t + (f ? 9 : 4)), [x, z] = s || [mid[0] + 0.5, mid[1] + 0.5], r = f ? 1.2 : 0.8;
    if (s) b.box(r * 2.3, 2.6, r * 2.3, st.wall, S.brick, X(x), -0.6, Z(z)); b.cyl(r, r * 0.62, hh, 0x7c4632, S.brick, X(x), 0, Z(z), 16); b.cyl(r * 0.8, r * 0.8, 0.45, 0x8d7a62, S.stone, X(x), hh - 0.5, Z(z), 16); b.smoke.push([X(x), hh + 1, Z(z), f ? 3.4 : 1.4]);
  }
  return b.done();
}

// ---- the ground about the house, a square at a time
const BLOOM = [0xb8443c, 0xd8a83a, 0xd9d2c4, 0x8a5aa0, 0xc9748a], rnd = (x, z, n) => { const s = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5; return s - Math.floor(s); };
function garden(b, p, W, D, X, Z, way) {
  const g = (x, z) => x < 0 || z < 0 || x >= W || z >= D ? "" : p.g[z * W + x], flat = (w, d, c, s, x, y, z) => b.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, s, x, y, z), tuft = (r, c, s, x, y, z, sy = 1) => b.add(new THREE.OctahedronGeometry(r, 0).scale(1, sy, 1), c, s, x, y, z, x * 7);
  const G = { l: [0x5d7233, S.lawn], a: [0xa08d68, S.gravel], w: [0x8f897d, S.flags], f: [0x3d2f22, S.soil], v: [0x43331f, S.soil], h: [0x5d7233, S.lawn], t: [0x5d7233, S.lawn], o: [0x34402f, S.pond], g: [0xa08d68, S.gravel], s: [0xa08d68, S.gravel] };
  // a gate in a hedge lays nothing of its own: the ground under it is what was there when it was set (kept in the plan); for a gate from before that was kept, whatever leads up to it
  const trod = new Set(way || []);        // (a door is never left standing in the grass: where the lawn lies between it and the street, there is a gravel path)
  const under = (x, z) => { const t = g(x, z); if ((t === "l" || !t) && trod.has(z * W + x)) return "a"; if (t !== "g") return t; const kept = p.u?.[z * W + x]; if (kept && G[kept]) return kept; const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => g(x + a, z + c)); return nb.find(q => q === "a" || q === "w") || nb.find(q => q === "s" || q === "f" || q === "v") || "l"; };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; ) { const t = under(x, z), [c, s] = G[t] || []; let n = 1; if (!c) { x++; continue; } while (x + n < W && G[under(x + n, z)]?.[1] === s && G[under(x + n, z)][0] === c) n++; flat(n * C, C, c, s, X(x + n / 2), t === "o" ? 0.0 : t === "a" || t === "w" || t === "s" ? 0.07 : 0.05, Z(z + 0.5)); x += n; }      // (a run of the same ground is one sheet)
    for (let x = 0; x < W; x++) {
      const t = g(x, z), cx = X(x + 0.5), cz = Z(z + 0.5); if (!t) continue;
      if (t === "h") { const near = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, c]) => g(x + a, z + c) === "h"), k = 1.25 + rnd(x, z, 1) * 0.1; b.box(0.82, k, 0.82, 0x2f4a22, S.leaf, cx, 0, cz); if (near[0]) b.box(C, k - 0.03, 0.8, 0x2f4a22, S.leaf, cx + C / 2, 0, cz); if (near[1]) b.box(0.8, k - 0.03, C, 0x2f4a22, S.leaf, cx, 0, cz + C / 2); if (near[0] && near[1] && g(x + 1, z + 1) === "h") b.box(C - 0.76, k - 0.05, C - 0.76, 0x2f4a22, S.leaf, cx + C / 2, 0, cz + C / 2); }
      else if (t === "f") for (let i = 0; i < 7; i++) { const u = cx + (rnd(x, z, i) - 0.5) * 1.3, v = cz + (rnd(x, z, i + 20) - 0.5) * 1.3, h = 0.22 + rnd(x, z, i + 40) * 0.25; tuft(0.2, 0x47602c, S.leaf, u, h * 0.5, v, h * 2.2); tuft(0.13, BLOOM[Math.floor(rnd(x >> 1, z >> 1, 3) * 5 + (i % 3 ? 0 : 1)) % 5], S.bloom, u, h + 0.16, v, 0.8); }
      else if (t === "v") for (const i of [-0.5, 0, 0.5]) { b.box(C, 0.1, 0.26, 0x4f3c26, S.soil, cx, 0.04, cz + i); for (const j of [-0.5, 0, 0.5]) tuft(0.21, (z + (i > 0 ? 1 : 0)) % 2 ? 0x6b8a4a : 0x54743a, S.veg, cx + j, 0.22, cz + i, 1); }
      else if (t === "g") { const along = g(x - 1, z) === "h" || g(x + 1, z) === "h" || !(g(x, z - 1) === "h" || g(x, z + 1) === "h"), e = C / 2 - 0.13;      // a gate in the hedge: two posts, and the hedge brought up to them (the leaf itself is hung by the world, so that it can swing)
        for (const k of [-1, 1]) { const px = cx + (along ? k * e : 0), pz = cz + (along ? 0 : k * e); b.box(0.2, 1.38, 0.2, 0x6e5536, S.wood, px, 0, pz); b.box(0.26, 0.06, 0.26, 0x5a4630, S.wood, px, 1.38, pz); if (g(x + (along ? k : 0), z + (along ? 0 : k)) === "h") b.box(along ? 0.5 : 0.8, 1.22, along ? 0.8 : 0.5, 0x2f4a22, S.leaf, cx + (along ? k * (C / 2 + 0.12) : 0), 0, cz + (along ? 0 : k * (C / 2 + 0.12))); } }
      else if (t === "s") { b.box(1.2, 0.06, 0.56, 0xa07c4e, S.plain, cx, 0.74, cz); for (const k of [-0.42, 0.42]) { b.box(0.07, 0.68, 0.46, 0x7a5c3a, S.plain, cx + k, 0.07, cz); for (const q of [-0.52, 0.52]) b.box(0.07, 0.36, 0.2, 0x7a5c3a, S.plain, cx + k, 0.07, cz + q); } for (const q of [-0.52, 0.52]) b.box(1.2, 0.05, 0.24, 0x94703f, S.plain, cx, 0.43, cz + q); }
      else if (t === "o") { const dry = (a, c) => g(x + a, z + c) !== "o", R = 0.76, h = C / 2;
        // a pond, not a basin: no straight side anywhere. Each dry side is a shore that wanders in and out, grass over a lip of mud, with rushes standing along it,
        // the corners worn round, a stone or two, and lily pads lying on the water. (The wander is worked from where the shore lies in the garden, so it runs on from square to square.)
        for (const [a, c, r] of [[1, 0, 1], [-1, 0, 1], [0, 1, 0], [0, -1, 0]]) if (dry(a, c)) { const G0 = (r ? Z(z + 0.5) : X(x + 0.5)), L = r ? x + a * 0.5 : z + c * 0.5, tx = r ? 0 : 1, tz = r ? 1 : 0, inner = k => g(x + tx * k, z + tz * k) === "o" && g(x + tx * k + a, z + tz * k + c) === "o", in0 = inner(-1), in1 = inner(1),      // (where the pond turns a corner inwards the shore runs out to nothing, so that it meets the next side without a step)
            inset = q => (0.2 + 0.09 * Math.sin((G0 + q) * 1.9 + L * 3.1) + 0.05 * Math.sin((G0 + q) * 4.7 + L * 1.7)) * Math.min(1, in1 ? (h - q) / 0.6 : 1, in0 ? (q + h) / 0.6 : 1);
          const band = (more, col, sf, y) => { const sh = new THREE.Shape(), P = (q, e) => [a * e + (r ? 0 : q), c * e + (r ? q : 0)], pts = []; for (let k = 0; k <= 10; k++) pts.push(P(-h + k * C / 10, h)); for (let k = 10; k >= 0; k--) { const q = -h + k * C / 10; pts.push(P(q, h - inset(q) - more * Math.min(1, in1 ? (h - q) / 0.6 : 1, in0 ? (q + h) / 0.6 : 1))); }
            pts.forEach(([u, v], k) => k ? sh.lineTo(u, -v) : sh.moveTo(u, -v)); sh.closePath(); b.add(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), col, sf, cx, y, cz); };
          const [gc, gs] = G.l; band(0.13, 0x4a4330, S.soil, 0.03); band(0, gc, gs, 0.05);      // (the bank of a pond is grass, whatever lies beyond it)
          for (let i = 0; i < 5; i++) if (rnd(x * 3 + a, z * 3 + c, i) < 0.62) { const u = (rnd(x + a * 2, z + c * 2, i + 5) - 0.5) * (C - 0.3), ht = 0.4 + rnd(x + a, z + c, i + 9) * 0.6, e = h - inset(u) - 0.08 - rnd(x, z, i + 13) * 0.12; for (const k of [-0.05, 0.04]) tuft(0.05, i % 2 ? 0x5f6b2e : 0x7a7440, S.leaf, cx + a * e + (r ? k : u + k), ht * 0.5, cz + c * e + (r ? u + k : k), (ht + k * 2) * 9); }
          if (rnd(x + a, z + c, 51) < 0.22) { const u = (rnd(x, z, 53) - 0.5) * C * 0.7, e = h - inset(u) - 0.02; b.add(new THREE.DodecahedronGeometry(0.06 + rnd(x, z, 55) * 0.04, 0).scale(1.3, 0.55, 1), 0x5d594f, S.stone || S.flags, cx + a * e + (r ? 0 : u), 0.03, cz + c * e + (r ? u : 0), x * 3 + z); } }
        for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (dry(a, 0) && dry(0, c)) { const sh = new THREE.Shape(), [gc, gs] = G.l; sh.moveTo(a * R, -c * R); sh.lineTo(a * R, 0); for (let q = 1; q <= 6; q++) { const th = q / 6 * Math.PI / 2; sh.lineTo(a * R * Math.cos(th), -c * R * Math.sin(th)); } sh.closePath();
          b.add(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), gc, gs, cx + a * (C / 2 - R), 0.052, cz + c * (C / 2 - R)); }
        for (let i = 0; i < 3; i++) if (rnd(x, z, i + 31) < 0.5) b.add(new THREE.CircleGeometry(0.11 + rnd(x, z, i + 33) * 0.07, 7).rotateX(-Math.PI / 2), i % 2 ? 0x3f6a34 : 0x4d7238, S.leaf, cx + (rnd(x, z, i + 35) - 0.5) * 0.7, 0.012, cz + (rnd(x, z, i + 37) - 0.5) * 0.7); }
    }
  }
  // where the land falls away the plot is held up by a low wall
  if (p.W) for (const s of [-1, 1]) { b.box(W * C, 3, 0.2, 0x7d7566, S.stone, 0, -2.96, s * (D * C / 2 - 0.1)); b.box(0.2, 3, D * C, 0x7d7566, S.stone, s * (W * C / 2 - 0.1), -2.96, 0); }
}

// ---- a lot nobody has built on: the ground, and the surveyor's stakes
export function raiseLot(p) {
  const b = new Builder(), [W, D] = dims("lot", p), X = x => (x - W / 2) * C, Z = z => (z - D / 2) * C; garden(b, p, W, D, X, Z);
  for (const x of [0.25, W - 0.25]) for (const z of [0.25, D - 0.25]) { b.box(0.14, 1.15, 0.14, 0x8a6f4c, S.wood, X(x), -0.1, Z(z)); b.box(0.16, 0.16, 0.16, 0xa3402c, S.plain, X(x), 0.95, Z(z)); }
  for (const z of [0.25, D - 0.25]) b.box((W - 0.5) * C, 0.025, 0.025, 0xd9cfb4, S.cloth, 0, 0.82, Z(z)); for (const x of [0.25, W - 0.25]) b.box(0.025, 0.025, (D - 0.5) * C, 0xd9cfb4, S.cloth, X(x), 0.82, 0); return b.done();
}
// ---- the same plan on the drawing board: a sheet for each storey, square by square, the front door marked
export function raiseSheets(kind, p) {
  const b = new Builder(), [W, D] = dims(kind, p), X = x => (x - W / 2) * C, Z = z => (z - D / 2) * C, ink = [0x7f9db8, 0x8eabc4, 0x9db8ce, 0xacc5d8, 0xbbd1e1, 0xcadde9], at = (F, i) => p.f[F]?.c[i]; if (p.g) garden(b, p, W, D, X, Z);
  p.f.forEach((f, F) => f.c.forEach((v, i) => { if (!v) return; const x = i % W, z = Math.floor(i / W), top = !at(F + 1, i); b.box(C - (top ? 0.1 : 0.02), PLATE - 0.04, C - (top ? 0.1 : 0.02), ink[F % 6], S.sheet, X(x + 0.5), BASE + (F - 1) * PLATE, Z(z + 0.5)); }));
  if (p.f[0].c.some(Boolean)) for (const w of edges(kind, p, 0).values()) if (w.s === "door") b.box(1.1, 0.5, 0.3, 0xb5452f, S.sheet, X(w.x + 0.5), 0.1, Z(w.z) + 0.1);
  if (!b.parts.length) b.box(0.01, 0.01, 0.01, STONE, S.stone, 0, -1, 0); return b.done();
}
