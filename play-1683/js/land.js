// The land: its shape, its river and its woods. Pure numbers, no drawing, so the
// simulation, the 3D view and the headless tests all stand on the same ground.

// tiles a side: the old towns and the historical cities on 88, a new town on a county four times the size. The page is laid out for one or the other when it opens.
export const SMALL = 88, BIG = 176;
const asked = (() => { try { return +globalThis.__1683size || +globalThis.sessionStorage?.getItem("1683.size") || +new URLSearchParams(globalThis.location?.search || "").get("size") || 0; } catch { return 0; } })();
export const N = asked === BIG ? BIG : SMALL;
export const TILE = 8;          // metres a tile
export const HALF = (N * TILE) / 2;
export const WATER_Y = -1;
export const RAIL_Z = -HALF - 12;   // the railway's line, just north of the town's land

export const idx = (i, j) => j * N + i;
export const inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
export const tx = i => (i + 0.5) * TILE - HALF;
export const tz = j => (j + 0.5) * TILE - HALF;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 7) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 13) * 0.15;

// real ground, drawn from the old surveys: the Thames at London (Morgan, 1682) and the tip of Manhattan (the Castello and Miller plans)
export const PLACES = {
  london: { seed: 1666, P: { w: 1.4, hill: 2.2, hs: 170, wood: 0.68, far: 26, cx: 20, cz: -70, cr: 1.6, lakes: [] } },
  newyork: { seed: 1664, P: { w: 1, hill: 3, hs: 140, wood: 0.5, far: 20, cx: 0, cz: 70, cr: 0.8, lakes: [[38, -236, 23]] } },
  paris: { seed: 1682, P: { w: 1.7, hill: 2.6, hs: 170, wood: 0.67, far: 24, cx: 20, cz: 10, cr: 1.8, lakes: [] } },
  vienna: { seed: 1529, P: { w: 1.05, hill: 3.4, hs: 150, wood: 0.62, far: 46, cx: -30, cz: 40, cr: 1.7, lakes: [] } },
  amsterdam: { seed: 1613, P: { w: 1, hill: 0.9, hs: 200, wood: 0.72, far: 6, cx: 0, cz: -90, cr: 1.9, lakes: [] } },
};
export class Land {
  // v 1 is the first valley, which towns founded before version 0.15 stand in. From v 2 on every seed is its own country:
  // the river's place, width and wander, lakes, how steep the ground runs, how thick the woods stand and where the clearing lies
  constructor(seed = 1683, v = 2, place = null) {
    if (!PLACES[place]) place = null; this.place = place; if (place) { seed = PLACES[place].seed; v = 2; }
    this.seed = seed; this.v = v;
    this.ph = hash(seed, 1) * 6.28;
    const P = this.P = { z0: 96, a1: 24, f1: 0.0085, a2: 9, f2: 0.021, w: 1, hill: 6, hs: 120, wood: 0.43, far: 78, cx: 0, cz: -40, cr: 1, lakes: [] };
    if (place) Object.assign(P, PLACES[place].P, { lakes: PLACES[place].P.lakes.map(l => l.slice()) });
    else if (v >= 2) { const r = rng(seed * 31 + 17), u = (a, b) => a + (b - a) * r(), where = r();
      P.z0 = where < 0.4 ? u(62, 128) : where < 0.75 ? u(-150, -78) : u(-28, 44);
      P.a1 = u(8, 40); P.f1 = u(0.005, 0.012); P.a2 = u(3, 14); P.f2 = u(0.015, 0.03); P.w = u(0.66, 1.32);
      P.hill = u(3, 10.5); P.hs = u(85, 170); P.wood = u(0.35, 0.52); P.far = u(40, 112); P.cr = u(0.7, 1.25);
      const side = Math.abs(P.z0) < 50 ? (r() < 0.5 ? -1 : 1) : -Math.sign(P.z0); P.cx = u(-70, 70); P.cz = Math.max(-150, Math.min(150, P.z0 + side * u(95, 135)));
      const n = r() < 0.3 ? 0 : r() < 0.62 ? 1 : 2; for (let k = 0; k < 40 && P.lakes.length < n; k++) { const x = u(-175, 175), z = u(-170, 175), q = u(15, 31); if (Math.abs(z - this.river(x)) > 62 + q && Math.hypot(x - P.cx, z - P.cz) > 45 + q && P.lakes.every(l => Math.hypot(x - l[0], z - l[1]) > 80)) P.lakes.push([x, z, q]); } }
    this.water = new Uint8Array(N * N);
    this.wood = new Uint8Array(N * N);      // how many trees the tile can bear
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = tx(i), z = tz(j), k = idx(i, j);
      const d = this.wet(x, z);
      if (d < 22) { this.water[k] = 1; continue; }
      if (d < 30) continue;
      this.wood[k] = this.forest(x, z);
    }
  }
  // where a hull keeps to, `off` to one side of the middle of the river: at Paris it stands off round the islands, each lane on its own side
  lane(x, off) { const z = this.river(x) + off; if (this.place !== "paris") return z; const s = off < 0 ? -1 : 1, shut = m => this.wet(x, z + s * m) >= 18 || this.wet(x, z + s * (m - 10)) >= 22; if (!shut(0)) return z;
    let a = 0, b = 2; while (b < 70 && shut(b)) { a = b; b += 2; } for (let n = 0; n < 7; n++) { const m = (a + b) / 2; if (shut(m)) a = m; else b = m; } return z + s * b; }
  river(x) { const P = this.P;
    if (this.place === "london") return 82 + 150 * (1 - smooth(-370, -120, x)) + 12 * Math.sin(x * 0.011 + 1) + 46 * smooth(120, 370, x);      // up from Lambeth, round the bend at Westminster, east past the Tower
    if (this.place === "paris") return 8 + 0.0009 * x * x;                 // the Seine: in from the south-east, north through the middle of the city, out to the south-west
    if (this.place === "vienna") return -215 + 0.28 * (x + 352);         // the arm of the Danube that runs under the north-east wall
    if (this.place === "amsterdam") return -300;                          // the IJ, along the city's north front
    if (this.place === "newyork") return 308 - 420 * Math.pow(Math.abs(x) / 274, 3.2);       // the fairway round the Battery: the Hudson to the west, the East River to the east
    return P.z0 + P.a1 * Math.sin(x * P.f1 + this.ph) + P.a2 * Math.sin(x * P.f2 + this.ph * 2); }
  // how far from the middle of the nearest water, measured as the first river measured it: under 22 is water, 22 to 52 the bank
  // still water with no way out: a lake, where the river is further off than the lake is
  // the main water's reach, on the same measure: a river's band, or at New York the sea all round the island's tip
  flow(x, z) { const P = this.P; if (!this.place) return Math.abs(z - this.river(x)) / P.w;
    if (this.place === "newyork") { const a = Math.abs(x) / 228, sl = 5.9 * Math.pow(a, 2.2); let d = 22 + (262 - 420 * Math.pow(a, 3.2) - z) / Math.sqrt(1 + sl * sl) + (fbm(x / 34, z / 34, 77) - 0.5) * 12;
      for (const [cx, cz, ra, rb] of [[392, 150, 104, 150], [420, -60, 96, 330], [-452, -40, 124, 400], [-248, 284, 40, 32], [118, 318, 34, 22]]) { const e = Math.hypot((x - cx) / ra, (z - cz) / rb) + (fbm(x / 22, z / 22, 78) - 0.5) * 0.12; if (e < 1) d = Math.max(d, 22 + (1 - e) * 110); }      // Brooklyn and the rest of Long Island over the East River, the Jersey shore over the Hudson, Bedloe's Island and Governors Island out in the bay
      return Math.max(0, d); }
    if (this.place === "amsterdam") { const cz = -215, r = Math.hypot(x, z - cz); let d = 22 + (z - cz);                         // the IJ; the Damrak into the Dam; three canals in half rings round it; the Amstel coming up from the south
      if (z > cz - 4) { for (const q of [92, 132, 172]) d = Math.min(d, 22 + Math.abs(r - q) - 7.5); if (z < -148) d = Math.min(d, 22 + Math.abs(x) - 8); if (r > 92) d = Math.min(d, 22 + Math.abs(x - 62 - (z + 80) * 0.22) - 9 + Math.max(0, -40 - z)); }
      return Math.max(0, d); }
    const sl = (this.river(x + 2) - this.river(x - 2)) / 4; let d = Math.abs(z - this.river(x)) / Math.sqrt(1 + sl * sl) / P.w;
    if (this.place === "paris") for (const [cx, a, b] of [[40, 64, 15], [136, 34, 12]]) { const e = Math.hypot((x - cx) / a, (z - this.river(cx)) / b); if (e < 1) d = Math.max(d, 22 + (1 - e) * 60); }      // the Île de la Cité and the Île Saint-Louis
    return d; }
  closed(x, z) { const P = this.P; let l = 1e9; for (const [lx, lz, q] of P.lakes) l = Math.min(l, Math.max(0, Math.hypot(x - lx, z - lz) + (fbm(x / 26, z / 26, this.seed + 21) - 0.5) * 14 - q + 22)); return l < this.flow(x, z); }
  wet(x, z) { const P = this.P; let d = this.flow(x, z); for (const [lx, lz, q] of P.lakes) d = Math.min(d, Math.max(0, Math.hypot(x - lx, z - lz) + (fbm(x / 26, z / 26, this.seed + 21) - 0.5) * 14 - q + 22)); return d; }
  // trees on a tile, 0..4: thick at the land's edges, with a clearing for the town
  forest(x, z) {
    const P = this.P, f = fbm(x / 85 + 50, z / 85 + 50, this.seed + 3);
    const clear = 1 - smooth(50 * P.cr, 165 * P.cr, Math.hypot(x - P.cx, z - P.cz));
    const v = f - P.wood - clear * 0.32 + smooth(170, 330, Math.max(Math.abs(x), Math.abs(z))) * 0.1;
    if (Math.abs(z - RAIL_Z) < 12) return 0;
    if (v <= 0) return hash(x, z, this.seed + 9) < 0.07 ? 1 : 0;     // a lone tree in the meadow
    return Math.min(4, 1 + Math.floor(v * 22));
  }
  height(x, z) {
    const P = this.P, d = this.wet(x, z);
    let h = 1.2 + fbm(x / P.hs, z / P.hs, this.seed) * P.hill;
    const out = Math.max(Math.abs(x) - HALF - 10, -z - HALF - 30, z - HALF - 10, 0);
    const far = smooth(0, 420, out);
    const hills = far * (14 + P.far * fbm(x / 260 + 9, z / 260 + 9, this.seed + 5));
    const rail = smooth(8, 60, Math.abs(z - RAIL_Z));
    h = 3.4 + (h - 3.4) * rail + hills * smooth(20, 190, Math.abs(z - RAIL_Z)) * smooth(30, 190, d);
    const bank = smooth(21, 52, d);
    h = 0.35 + (h - 0.35) * bank;
    return h - 5 * (1 - smooth(9, 23, d));
  }
}
