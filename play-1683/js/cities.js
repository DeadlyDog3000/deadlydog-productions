// The ready-built cities: London and New York as they stood in 1683, laid out from the old surveys
// (Morgan's London of 1682; the Castello plan and the Miller plan for New York) on the real lie of their water.
import { N, idx, inside, rng } from "./land.js";
import { ready } from "./plan.js";

const D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// the hands that build one: streets by their corners, a named building near a spot, houses along every street of a quarter
function hands(sim, seed) {
  const R = rng(seed), land = (i, j) => inside(i, j) && !sim.isWater(i, j), free = (i, j) => inside(i, j) && sim.grid[idx(i, j)] === 0;
  const T = { R, land, free,
    road(i, j) { if (!inside(i, j) || sim.grid[idx(i, j)] !== 0) return sim.isRoad(i, j); const g = idx(i, j); sim.grid[g] = -1; sim.trees[g] = 0; sim.roads++; if (sim.isWater(i, j)) sim.bridges++; return true; },      // (laid straight down: a surveyor's plan need not grow outward from one end)
    street(...pts) { for (let k = 1; k < pts.length; k++) { let [i, j] = pts[k - 1]; const [a, b] = pts[k]; T.road(i, j); while (i !== a || j !== b) { if (i !== a) i += Math.sign(a - i); else j += Math.sign(b - j); T.road(i, j); } } },
    bank(i, from, dir = 1) { for (let j = from; j >= 0 && j < N; j += dir) if (sim.isWater(i, j)) return j; return dir > 0 ? N : -1; },
    shore(j, from, dir = 1) { for (let i = from; i >= 0 && i < N; i += dir) if (sim.isWater(i, j)) return i; return dir > 0 ? N : -1; },
    at(kind, i, j, plan) { for (let q = 0; q < 4; q++) if (!sim.why(kind, i, j, q, plan)) { const o = sim.put(kind, i, j, q, true, plan); if (o) return o; } return null; },
    near(kind, ci, cj, reach = 6, plan) { for (let r = 0; r <= reach; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const o = T.at(kind, i, j, plan); if (o) return o; } return null; },
    wall(...pts) { for (let k = 1; k < pts.length; k++) { let [i, j] = pts[k - 1]; const [a, b] = pts[k]; for (;;) { if (free(i, j) && land(i, j)) sim.put("wall", i, j, 0, true); if (i === a && j === b) break; if (i !== a) i += Math.sign(a - i); else j += Math.sign(b - j); } } },
    homes(inQuarter, pick) { for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { if (!free(i, j) || !land(i, j) || !inQuarter(i, j) || !sim.roadBy(i, j)) continue; const h = pick(i, j); if (!h) continue; const o = T.at("house", i, j, ready(1, 1, h.shape || "full", h.floors || 2, h.roof || "side", h.k || "house")); if (o && h.level) o.level = h.level; } },
  };
  return T;
}

export const NATIONS = [
  ["hre", "Holy Roman Empire", 0xe8e4d6], ["england", "Kingdom of England", 0xb02a26], ["dutch", "Dutch Republic", 0x3c5a8c], ["france", "Kingdom of France", 0xd8d4c4],
  ["sweden", "Swedish Empire", 0x2f55a0], ["denmark", "Denmark\u2013Norway", 0xa82c2c], ["brandenburg", "Brandenburg-Prussia", 0x24376a], ["austria", "Habsburg Monarchy", 0xe0dccb],
  ["spain", "Spanish Empire", 0xd9c36a], ["portugal", "Kingdom of Portugal", 0x2e6a4a], ["poland", "Polish\u2013Lithuanian Commonwealth", 0xa33a4a], ["venice", "Republic of Venice", 0x8a2a3a],
  ["russia", "Tsardom of Russia", 0x9a3b2a], ["ottoman", "Ottoman Empire", 0x2e6e5a], ["scotland", "Kingdom of Scotland", 0x7a7f86], ["swiss", "Swiss Confederacy", 0x6e2a2a],
];
export const nationOf = k => NATIONS.find(n => n[0] === k) || null;

export const CITIES = {
  london: { name: "London", nation: "england", place: "london", troops: 40, view: { x: 60, z: 10, dist: 210, pitch: 0.62, yaw: 0.35 }, gold: 24000, food: 3800, wood: 900, goods: 500,
    text: "The City rebuilt in brick after the Great Fire, inside its old wall: the Tower, the Bridge, Southwark over the water and the Strand running west to Westminster.",
    build(T, sim) {
      const R = T.R, W = 33, E = 71, Nn = 28, bank = i => T.bank(i, 40), ts = i => bank(i) - 3;       // the wall's west, east and north; the river street runs three back from the water
      // Thames Street along the bank, then the grid the fire left: lanes down to the river, the great streets across
      { let pj = ts(W + 1); for (let i = W + 1; i < E; i++) { const j = ts(i); T.street([i, pj], [i, j]); pj = j; } }
      const NS = [36, 40, 45, 52, 56, 60, 66, 69], EW = [30, 33, 36, 39, 42, 45];
      for (const j of EW) T.street([W + 1, j], [E - 1, j]);
      for (const i of NS) T.street([i, 30], [i, ts(i)]);
      T.street([W + 1, 30], [W + 1, ts(W + 1)]); T.street([E - 1, 30], [E - 1, ts(E - 1)]);
      // out through the gates: Aldersgate, Cripplegate, Moorgate, Bishopsgate; Newgate and Ludgate; Aldgate
      T.street([40, 30], [40, 14]); T.street([45, 30], [45, 22]); T.street([52, 30], [52, 18]); T.street([60, 30], [60, 8]); T.street([40, 20], [60, 20]);
      T.street([W + 1, 36], [12, 36]); T.street([W + 1, 39], [18, 39], [18, 44], [9, 44], [9, 58]); T.street([18, 36], [18, 39]); T.street([26, 36], [26, 39]);       // Holborn; Fleet Street, the Strand and Whitehall
      T.street([E - 1, 36], [84, 36]); T.street([78, 36], [78, 44]);                                         // Whitechapel
      // the Bridge, and Southwark beyond it
      { const s0 = T.bank(60, 86, -1) + 1; T.street([60, ts(60)], [60, 76]); T.street([44, s0 + 2], [72, s0 + 2]); T.street([52, s0 + 2], [52, 70], [68, 70], [68, s0 + 2]); }
      T.wall([W, Nn], [E, Nn]); T.wall([W, Nn], [W, bank(W) - 1]); T.wall([E, Nn], [E, bank(E) - 3]);
      // what everyone knows it by
      T.near("church", 41, 37, 2); T.near("townhall", 48, 31, 2); T.near("market", 54, 34, 2); T.near("market", 62, 37, 2); T.near("barracks", 68, 46, 3);
      for (const [i, j] of [[46, 37], [57, 43], [43, 31], [64, 31], [37, 43], [57, 63], [7, 55], [24, 37], [76, 37]]) T.near("church", i, j, 3);
      for (let i = 38; i < 70; i += 5) T.near("quay", i, bank(i) - 2, 2); T.near("quay", 66, T.bank(66, 86, -1) + 1, 3); T.near("fishport", 48, T.bank(48, 86, -1) + 1, 3); T.near("fishport", 12, 50, 8);
      for (const [i, j] of [[44, 34], [58, 40], [61, 64], [30, 38], [61, 24], [14, 43], [67, 41]]) T.near("inn", i, j, 3);
      for (const [i, j] of [[38, 46], [47, 46], [63, 46], [55, 64], [64, 66], [50, 68], [74, 35], [80, 37], [35, 31], [67, 34], [54, 22], [42, 18]]) T.near("workshop", i, j, 3);
      for (const [i, j] of [[50, 40], [62, 44], [58, 66]]) T.near("granary", i, j, 3);
      for (const [i, j] of [[53, 37], [38, 34], [65, 43], [59, 67], [20, 40]]) T.near("watch", i, j, 3);
      for (const [i, j] of [[59, 27], [39, 26], [30, 35], [62, 69]]) T.near("stables", i, j, 3);
      for (const [i, j] of [[47, 19], [56, 14], [66, 71]]) T.near("mill", i, j, 3);
      for (const [i, j] of [[43, 16], [48, 16], [55, 16], [62, 12], [56, 9], [63, 20], [36, 16], [70, 72], [48, 72]]) T.near("farm", i, j, 3);
      const inCity = (i, j) => i > W && i < E && j > Nn && j < bank(i);
      T.homes(inCity, (i, j) => ({ k: j === 35 || j === 37 || j === 38 || j === 40 || R() < 0.3 ? "shop" : R() < 0.1 ? "lodging" : "house", floors: R() < 0.3 ? 2 : R() < 0.85 ? 3 : 4, roof: R() < 0.5 ? "front" : "side", level: R() < 0.6 ? 2 : 3 }));
      T.homes((i, j) => i <= W && j > 34 && j < 47 && i > 9, () => R() < 0.86 ? { k: R() < 0.25 ? "shop" : "house", floors: R() < 0.5 ? 2 : 3, roof: R() < 0.5 ? "front" : "side", level: 2 } : null);     // Fleet Street and the Strand
      T.homes((i, j) => i < 12 && j > 46, () => R() < 0.8 ? { k: "house", floors: 2 + (R() < 0.4), roof: "side", level: 2 } : null);                                              // Westminster
      T.homes((i, j) => j > bank(Math.min(E, Math.max(W, i))) && i > 40, () => R() < 0.82 ? { k: R() < 0.3 ? "lodging" : R() < 0.5 ? "cottage" : "house", shape: "block", floors: 1 + (R() < 0.6), roof: "side" } : null);   // Southwark
      T.homes((i, j) => j <= Nn && j > 20, () => R() < 0.7 ? { k: R() < 0.5 ? "cottage" : "house", shape: "block", floors: 1 + (R() < 0.5), roof: "side" } : null);                  // without the gates
      T.homes((i, j) => i >= E && j > 30 && j < 46, () => R() < 0.7 ? { k: R() < 0.5 ? "cottage" : "house", shape: "block", floors: 1 + (R() < 0.4), roof: "side" } : null);           // Whitechapel
    } },
  newyork: { name: "New York", nation: "england", place: "newyork", troops: 20, view: { x: 20, z: 150, dist: 170, pitch: 0.6, yaw: -0.4 }, gold: 7000, food: 900, wood: 500, goods: 120,
    text: "Nineteen years English and still half Dutch: the fort at the island's tip, Broadway, the Great Dock on the East River and the wall that Wall Street is named for, with the bouweries beyond it.",
    build(T, sim) {
      const R = T.R, B = 43, wallJ = 52, eS = j => T.shore(j, 46) - 3, wS = j => T.shore(j, 42, -1) + 3;
      T.street([B, 71], [B, 4]);                                                    // Broadway, and the road north to the bouweries
      T.street([wS(wallJ + 1), wallJ + 1], [eS(wallJ + 1), wallJ + 1]);             // Wall Street
      { let pi = eS(wallJ + 1); for (let j = wallJ + 1; j <= 70; j++) { const i = Math.max(B + 2, eS(j)); T.street([pi, j], [i, j]); pi = i; } T.street([pi, 70], [B, 70]); }      // Pearl Street, along the East River
      for (const j of [57, 61, 65]) T.street([B, j], [Math.max(B + 2, eS(j)), j]);
      T.street([49, wallJ + 1], [49, 67]);                                          // Broad Street, the old canal
      T.street([39, 56], [39, 66], [B, 66]); T.street([39, 56], [B, 56]); T.street([39, 61], [B, 61]);
      T.street([B, 30], [56, 30], [56, 12]);                                        // the Bowery lane
      T.wall([wS(wallJ) - 2, wallJ], [eS(wallJ) + 2, wallJ]);
      T.near("barracks", 41, 69, 3); T.near("church", 40, 63, 3); T.near("townhall", 51, 63, 3); T.near("market", 45, 67, 3);
      for (const j of [60, 64, 68]) T.near("quay", eS(j) + 1, j, 3); T.near("fishport", wS(62) - 2, 62, 4);
      T.near("inn", 47, 59, 3); T.near("inn", 44, 54, 3); T.near("mill", 38, 58, 3); T.near("granary", 50, 58, 3); T.near("watch", 46, 62, 3); T.near("stables", 42, 55, 3);
      for (const [i, j] of [[47, 55], [52, 60], [40, 64], [46, 65]]) T.near("workshop", i, j, 3);
      for (const [i, j] of [[39, 44], [46, 40], [39, 34], [46, 26], [58, 26], [52, 18]]) T.near("farm", i, j, 4);
      T.near("woodcutter", 41, 22, 5); T.near("woodcutter", 45, 12, 5);
      T.homes((i, j) => j > wallJ, (i, j) => R() < 0.9 ? { k: i > 47 && R() < 0.35 ? "shop" : "house", floors: R() < 0.55 ? 2 : 3, roof: R() < 0.8 ? "front" : "side", level: R() < 0.5 ? 1 : 2 } : null);
      T.homes((i, j) => j < wallJ && j > 22, () => R() < 0.3 ? { k: "cottage", shape: "block", floors: 1, roof: "side" } : null);
    } },
};

// stand a whole city up at once, lived in and solvent
export function raise(sim, key) {
  const C = CITIES[key], keep = { survey: sim.survey, conform: sim.conform, on: sim.on }; sim.survey = () => {}; sim.conform = () => []; sim.on = () => {};
  try { C.build(hands(sim, 1683), sim); } finally { delete sim.survey; delete sim.conform; sim.on = keep.on; }
  sim.city = key; sim.stepsOff = 1; sim.name = C.name; sim.nation = C.nation; sim.gold = C.gold; sim.food = C.food; sim.wood = C.wood; sim.goods = C.goods; sim.mood = 46; sim.troops = C.troops || 0; sim.arms = sim.troops;
  sim.conform(); sim.survey(); sim.pop = Math.round(sim.cap * 0.9); sim.peakPop = sim.pop; sim.survey(); sim.log.length = 0; sim.dirty = true; return sim;
}
