// The ready-built cities as they stood in 1683, laid out from the old surveys (Morgan's London of 1682; the Castello plan and the
// Miller plan for New York; Bullet and Blondel's Paris of 1676; Suttinger's Vienna of the siege; de Wit's Amsterdam) on the real lie of their water.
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
    wall(...pts) { for (let k = 1; k < pts.length; k++) { let [i, j] = pts[k - 1]; const [a, b] = pts[k]; for (;;) { if (free(i, j) && land(i, j)) sim.put("wall", i, j, 0, true); else if (sim.isRoad(i, j) && land(i, j)) sim.gates.add(idx(i, j)); if (i === a && j === b) break; if (i !== a) i += Math.sign(a - i); else j += Math.sign(b - j); } } },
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
// what each crown's foot wore in these years: the coat, and the breeches and stockings under it
export const UNIFORMS = { hre: [0xd9d4c4, 0x8a2a26], england: [0xa82420, 0x8a8478], dutch: [0x2f4a7a, 0xc96a24], france: [0xc9c6ba, 0x2f4a86], sweden: [0x2a4f9a, 0xd9b83a], denmark: [0xa02a28, 0xd8d2c0], brandenburg: [0x1f3266, 0xd8d2c0], austria: [0xdcd8ca, 0xdcd8ca],
  spain: [0xd8d2c0, 0xa8302a], portugal: [0x2a5f44, 0xd8d2c0], poland: [0x9a2f3e, 0x2f4a86], venice: [0x7a2434, 0xc9a544], russia: [0x2a5a3a, 0x9a2a26], ottoman: [0x9a2a26, 0x2f4a86], scotland: [0x9a2a26, 0x2f5a3a], swiss: [0x6a2424, 0xd9b83a] };
export const uniformOf = k => UNIFORMS[k] || [0x8a1f1c, 0xd8d2c0];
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
  paris: { name: "Paris", nation: "france", place: "paris", troops: 50, view: { x: 30, z: 0, dist: 220, pitch: 0.62, yaw: 0.3 }, gold: 26000, food: 4200, wood: 900, goods: 600,
    text: "The largest city in Christendom after London: Notre-Dame on its island, the Louvre and the Halles on the right bank, the schools on the left, and the bridges between them.",
    build(T, sim) {
      const R = T.R, nb = i => T.bank(i, 20) - 1, sb = i => T.bank(i, 80, -1) + 1, W = 24, E = 68, Nn = 25, Ss = 68;       // the last dry row on each bank; the old walls
      const along = (f, a, b) => { let pj = f(a); for (let i = a; i <= b; i++) { const j = f(i); T.street([i, pj], [i, j]); pj = j; } };
      along(i => nb(i) - 2, W + 1, E - 1); along(i => sb(i) + 2, W + 1, E - 1);                                           // the quays
      for (const j of [28, 31, 34, 37]) T.street([W + 1, j], [E - 1, j]);                                                 // Saint-Honoré and Saint-Antoine and the streets behind them
      for (const i of [28, 33, 38, 42, 47, 51, 56, 60, 64]) T.street([i, 28], [i, nb(i) - 2]);
      for (const j of [56, 59, 62, 65]) T.street([W + 1, j], [E - 1, j]);
      for (const i of [28, 33, 38, 42, 47, 51, 56, 60, 64]) if (sb(i) + 2 < 65) T.street([i, sb(i) + 2], [i, 65]);
      for (const i of [42, 47, 51]) T.street([i, nb(i) - 2], [i, sb(i) + 2]);                                               // the Pont Neuf; the Pont au Change and the Pont Saint-Michel; the Pont Notre-Dame and the Petit Pont
      T.street([60, nb(60) - 2], [60, sb(60) + 2]);                                                                       // the Pont Marie and the Pont de la Tournelle, over the Île Saint-Louis
      { const j0 = Math.round((nb(48) + sb(48)) / 2); for (let i = 40; i <= 57; i++) if (T.land(i, j0)) T.road(i, j0); for (let i = 58; i <= 64; i++) if (T.land(i, j0 + 2)) T.road(i, j0 + 2); }       // the streets of the islands
      T.street([47, 28], [47, 8]); T.street([51, 28], [51, 10]); T.street([38, 28], [38, 14]); T.street([E - 1, 34], [82, 34]); T.street([W + 1, 31], [8, 31]); T.street([47, 65], [47, 80]); T.street([33, 65], [33, 76]);      // Saint-Denis, Saint-Martin, Montmartre, Saint-Antoine, Saint-Honoré, Saint-Jacques
      T.wall([W, nb(W)], [W, Nn], [E, Nn], [E, nb(E)]); T.wall([W, sb(W)], [W, Ss], [E, Ss], [E, sb(E)]);
      T.near("church", 54, Math.round((nb(54) + sb(54)) / 2), 2); T.near("townhall", 54, nb(54) - 3, 2); T.near("market", 44, 32, 2); T.near("market", 58, 35, 2); T.near("market", 45, 60, 2);
      T.near("barracks", 66, 35, 3); T.near("monument", 30, nb(30) - 3, 3); T.near("monument", 45, Math.round((nb(45) + sb(45)) / 2), 2); T.near("garden", 27, 33, 3); T.near("garden", 40, 63, 3);
      for (const [i, j] of [[40, 30], [49, 35], [57, 30], [62, 36], [35, 36], [44, 58], [50, 62], [36, 60], [58, 58], [48, 14], [76, 35], [14, 30], [61, 46]]) T.near("church", i, j, 3);
      for (let i = 30; i < 66; i += 6) { T.near("quay", i, nb(i) - 1, 2); } for (const i of [36, 58]) T.near("quay", i, sb(i), 2); T.near("fishport", 26, sb(26), 3); T.near("fishport", 66, nb(66), 3);
      for (const [i, j] of [[43, 35], [53, 30], [61, 32], [34, 30], [49, 58], [41, 62], [57, 62], [47, 20]]) T.near("inn", i, j, 3);
      for (const [i, j] of [[30, 36], [39, 33], [55, 36], [63, 29], [66, 31], [30, 58], [37, 64], [54, 60], [62, 63], [66, 58], [48, 11], [52, 16], [78, 33], [12, 32]]) T.near("workshop", i, j, 3);
      for (const [i, j] of [[46, 30], [58, 37], [52, 58]]) T.near("granary", i, j, 3);
      for (const [i, j] of [[41, 36], [60, 30], [50, 31], [46, 63], [34, 58], [62, 60]]) T.near("watch", i, j, 3); T.near("firehouse", 48, 34, 3); T.near("school", 48, 61, 3); T.near("school", 52, 64, 3); T.near("infirmary", 52, Math.round((nb(52) + sb(52)) / 2) + 1, 2);
      for (const [i, j] of [[27, 29], [65, 28], [29, 64], [63, 65]]) T.near("stables", i, j, 3);
      for (const [i, j] of [[36, 12], [44, 6], [54, 8]]) T.near("mill", i, j, 4);
      for (const [i, j] of [[34, 16], [42, 12], [50, 6], [56, 14], [62, 18], [28, 20], [44, 74], [52, 76], [36, 74], [60, 74], [74, 28], [10, 26]]) T.near("farm", i, j, 3);
      const inRight = (i, j) => i > W && i < E && j > Nn && j <= nb(i), inLeft = (i, j) => i > W && i < E && j < Ss && j >= sb(i), isle = (i, j) => j > nb(i) && j < sb(i);
      T.homes(inRight, (i, j) => ({ k: j === 30 || j === 32 || j === 33 || R() < 0.3 ? "shop" : R() < 0.14 ? "lodging" : "house", floors: R() < 0.2 ? 3 : R() < 0.8 ? 4 : 5, roof: R() < 0.35 ? "front" : "side", level: R() < 0.55 ? 2 : 3 }));
      T.homes(isle, () => ({ k: R() < 0.35 ? "shop" : "house", floors: R() < 0.5 ? 4 : 5, roof: "side", level: 2 }));
      T.homes(inLeft, () => ({ k: R() < 0.22 ? "shop" : R() < 0.25 ? "lodging" : "house", floors: R() < 0.4 ? 3 : 4, roof: R() < 0.3 ? "front" : "side", level: R() < 0.6 ? 2 : 3 }));
      T.homes((i, j) => (j <= Nn && j > 6) || j >= Ss || i <= W || i >= E, () => R() < 0.55 ? { k: R() < 0.5 ? "cottage" : "house", shape: "block", floors: 1 + (R() < 0.5), roof: "side" } : null);       // the faubourgs
    } },
  vienna: { name: "Vienna", nation: "austria", place: "vienna", troops: 80, view: { x: -30, z: 40, dist: 200, pitch: 0.62, yaw: 0.5 }, gold: 16000, food: 3000, wood: 800, goods: 400,
    text: "The year of the siege. The city sits tight inside its bastioned wall under the arm of the Danube, St Stephen's in the middle of it, with open ground all round where the suburbs were cleared for the guns.",
    build(T, sim) {
      const R = T.R, W = 27, E = 53, Nn = 37, Ss = 62, c = 0, ci = 40, cj = 49;
      const ring = [[W + c, Nn], [E - c, Nn], [E, Nn + c], [E, Ss - c], [E - c, Ss], [W + c, Ss], [W, Ss - c], [W, Nn + c], [W + c, Nn]];
      for (const j of [42, 45, 49, 52, 56]) T.street([W + 2, j], [E - 2, j]);
      for (const i of [33, 36, 40, 44, 47]) T.street([i, Nn + 2], [i, Ss - 2]);
      T.street([W + 2, Nn + 3], [W + 2, Ss - 3]); T.street([E - 2, Nn + 3], [E - 2, Ss - 3]); T.street([W + 3, Nn + 2], [E - 3, Nn + 2]); T.street([W + 3, Ss - 2], [E - 3, Ss - 2]);
      T.street([40, Ss - 2], [40, 84]); T.street([W + 2, 52], [6, 52]); T.street([E - 2, 46], [70, 46], [70, 60], [84, 60]); T.street([33, Nn + 2], [33, 30], [22, 30], [22, 14]);       // the Carinthian gate and the road south; the Burgtor and the road west; the Stubentor; the Schottentor
      { const b = T.bank(47, Nn, -1); T.street([47, Nn + 2], [47, Math.max(2, T.bank(47, b, -1) - 9)]); const n = T.bank(47, 0) - 3; T.street([40, n], [56, n]); T.street([52, n], [52, Math.max(2, n - 8)]); }       // the Red Tower gate, the bridge and the Leopoldstadt beyond
      T.wall(...ring);
      for (const [i, j] of [[W, Nn], [E, Nn], [E, Ss], [W, Ss]]) { T.wall([i - 1, j - 1], [i + 1, j - 1]); T.wall([i - 1, j + 1], [i + 1, j + 1]); T.wall([i - 1, j], [i - 1, j]); T.wall([i + 1, j], [i + 1, j]); }       // the corner bastions
      for (const [i, j, h] of [[E + 1, 44, 0], [E + 1, 55, 0], [W - 1, 44, 0], [W - 1, 57, 0], [36, Nn - 1, 1], [44, Ss + 1, 1], [34, Ss + 1, 1]]) h ? T.wall([i - 1, j], [i + 1, j]) : T.wall([i, j - 1], [i, j + 1]);       // and the ravelins between them       // the bastions
      T.near("church", 41, 48, 2); T.near("townhall", 32, 53, 2); T.near("market", 37, 47, 2); T.near("market", 45, 44, 2); T.near("market", 36, 41, 2); T.near("barracks", 34, 39, 3); T.near("barracks", 49, 57, 3); T.near("monument", 38, 48, 2); T.near("garden", 30, 56, 3);
      for (const [i, j] of [[31, 44], [46, 51], [35, 56], [48, 41], [42, 57], [22, 28], [50, T.bank(50, 0) - 5], [40, 70]]) T.near("church", i, j, 3);
      for (const i of [44, 50]) T.near("quay", i, T.bank(i, Nn, -1) + 1, 3); T.near("fishport", 56, T.bank(56, 0) - 1, 3);
      for (const [i, j] of [[38, 45], [43, 51], [34, 50], [48, 47], [45, 56], [31, 41]]) T.near("inn", i, j, 3);
      for (const [i, j] of [[29, 47], [37, 57], [46, 41], [50, 53], [43, 40], [32, 58], [54, T.bank(54, 0) - 4], [42, 72], [38, 76], [12, 51], [74, 59]]) T.near("workshop", i, j, 3);
      for (const [i, j] of [[35, 44], [47, 54]]) T.near("granary", i, j, 3);
      for (const [i, j] of [[39, 42], [44, 49], [33, 47], [48, 59], [29, 40]]) T.near("watch", i, j, 3); T.near("firehouse", 42, 45, 3); T.near("school", 46, 47, 3); T.near("infirmary", 30, 50, 3);
      for (const [i, j] of [[29, 59], [50, 39], [42, 68]]) T.near("stables", i, j, 3);
      T.near("mill", 60, T.bank(60, 80, -1) + 2, 4); T.near("mill", 20, 26, 4);
      for (const [i, j] of [[10, 48], [14, 56], [8, 58], [36, 78], [46, 78], [44, 70], [76, 56], [80, 64], [72, 66], [18, 20], [26, 16], [60, 70], [20, 70]]) T.near("farm", i, j, 3); T.near("woodcutter", 6, 44, 5); T.near("woodcutter", 16, 40, 5);
      const inside2 = (i, j) => { const dx = Math.min(i - W, E - i), dz = Math.min(j - Nn, Ss - j); return dx > 0 && dz > 0 && dx + dz > c; };
      T.homes(inside2, (i, j) => ({ k: j === 48 || j === 50 || R() < 0.28 ? "shop" : R() < 0.15 ? "lodging" : "house", floors: R() < 0.25 ? 3 : R() < 0.8 ? 4 : 5, roof: R() < 0.3 ? "front" : "side", level: R() < 0.5 ? 2 : 3 }));
      T.homes((i, j) => !inside2(i, j) && (i < W - 6 || i > E + 6 || j < Nn - 6 || j > Ss + 6), () => R() < 0.5 ? { k: R() < 0.55 ? "cottage" : "house", shape: "block", floors: 1 + (R() < 0.4), roof: "side" } : null);       // the suburbs, back from the glacis
    } },
  amsterdam: { name: "Amsterdam", nation: "dutch", place: "amsterdam", troops: 30, view: { x: 0, z: -110, dist: 220, pitch: 0.66, yaw: 0 }, gold: 30000, food: 3600, wood: 700, goods: 900,
    text: "The richest town in the world, built on piles: the Dam and its new town hall, the harbour on the IJ thick with masts, and three great canals in half rings with the merchants' tall gables along them.",
    build(T, sim) {
      const R = T.R, ci = 43.5, cj = 16.6, pt = (r, a) => [Math.round(ci + r * Math.cos(a) - 0.5), Math.round(cj + r * Math.sin(a) - 0.5)], PI = Math.PI;
      const line = (p, q) => { let [i, j] = p; const [a, b] = q; let e = 0; const di = Math.abs(a - i), dj = Math.abs(b - j); for (;;) { if (j >= 19) T.road(i, j); if (i === a && j === b) break; if (e * 2 < di - dj + 1 && i !== a || j === b) { i += Math.sign(a - i); e += dj; } else { j += Math.sign(b - j); e -= di; } } };       // a street that runs at a slant, a step at a time
      const arc = r => { const n = Math.ceil(r * Math.PI / 1.5); let p = pt(r, 0); for (let k = 1; k <= n; k++) { const q = pt(r, Math.PI * k / n); line(p, q); p = q; } };
      T.street([17, 19], [70, 19]);                                                                                       // the harbour front
      for (const r of [6.5, 14, 19, 24.3]) arc(r);                                                                     // round the Dam, and one street between each pair of canals and outside the last
      for (const a of [0.42, 0.8, 1.18, PI / 2, PI - 1.18, PI - 0.8, PI - 0.42]) line(pt(6.5, a), pt(24.3, a));              // out over the bridges
      T.street([41, 19], [41, 25]); T.street([46, 19], [46, 25]);                                                         // the Nieuwendijk and the Warmoesstraat either side of the Damrak
      T.street(pt(24.3, PI / 2), [43, 62]); T.street(pt(24.3, 0.42), [78, 30]); T.street(pt(24.3, PI - 0.42), [8, 30]);
      { let p = null; for (let k = 0; k <= 40; k++) { const q = pt(26.6, 0.03 + (PI - 0.06) * k / 40); if (p) T.wall(p, q); p = q; } }
      T.near("townhall", 42, 23, 4); T.near("church", 39, 22, 4); T.near("market", 47, 22, 4); T.near("church", 49, 21, 4); T.near("market", 44, 27, 4); T.near("market", 36, 27, 4); T.near("barracks", 62, 21, 4);
      for (const [r, a] of [[11.6, 0.5], [16.4, 1.1], [21.6, 0.3], [11.6, 2.5], [16.4, 2.0], [21.6, 2.8], [21.6, 1.57]]) { const q = pt(r, a); T.near("church", q[0], q[1], 3); }
      for (let i = 19; i < 70; i += 4) if (i < 41 || i > 46) T.near("quay", i, 17, 1); T.near("fishport", 14, 17, 3); T.near("fishport", 73, 17, 3);
      for (const [r, a] of [[5, 0.6], [5, 2.5], [8, 1.2], [8, 2.0], [12, 0.2], [12, 2.9], [16.5, 0.7], [16.5, 2.4], [21.5, 1.3]]) { const q = pt(r, a); T.near("inn", q[0], q[1], 3); }
      for (const [r, a] of [[5, 1.5], [8, 0.4], [8, 2.7], [11.5, 1.0], [11.5, 2.1], [16.5, 0.3], [16.5, 1.57], [16.5, 2.8], [21.5, 0.7], [21.5, 1.9], [21.5, 2.5], [25, 1.0], [25, 2.2], [14, 0.05], [14, 3.1]]) { const q = pt(r, a); T.near("workshop", q[0], q[1], 3); }
      for (const [r, a] of [[7, 0.15], [7, 3.0], [12, 1.57], [20, 0.1], [20, 3.05]]) { const q = pt(r, a); T.near("granary", q[0], q[1], 3); }
      for (const [r, a] of [[4, 1.0], [8, 1.6], [12, 0.7], [12, 2.4], [16.5, 1.3], [21.5, 0.5], [21.5, 2.2]]) { const q = pt(r, a); T.near("watch", q[0], q[1], 3); }
      { const q = pt(8, 0.9); T.near("firehouse", q[0], q[1], 3); const q2 = pt(12, 1.9); T.near("school", q2[0], q2[1], 3); const q3 = pt(16.5, 1.8); T.near("infirmary", q3[0], q3[1], 3); const q4 = pt(21.5, 1.0); T.near("garden", q4[0], q4[1], 3); }
      for (const [r, a] of [[25, 0.4], [25, 2.7], [25, 1.57]]) { const q = pt(r, a); T.near("stables", q[0], q[1], 3); }
      for (const [r, a] of [[29, 0.3], [29, 0.9], [29, 1.4], [29, 1.9], [29, 2.5], [29, 2.9]]) { const q = pt(r, a); T.near("mill", q[0], q[1], 3); }                 // the windmills on the bastions
      for (const [i, j] of [[43, 56], [47, 60], [38, 60], [74, 42], [80, 38], [10, 42], [6, 36], [30, 54], [58, 56], [66, 50], [20, 50]]) T.near("farm", i, j, 3);
      const rad = (i, j) => Math.hypot(i + 0.5 - ci, j + 0.5 - cj);
      T.homes((i, j) => rad(i, j) < 10, () => ({ k: R() < 0.45 ? "shop" : R() < 0.15 ? "lodging" : "house", floors: R() < 0.3 ? 3 : R() < 0.85 ? 4 : 5, roof: "front", level: R() < 0.5 ? 2 : 3 }));
      T.homes((i, j) => rad(i, j) >= 10 && rad(i, j) < 20, () => ({ k: R() < 0.2 ? "shop" : R() < 0.25 ? "villa" : "house", floors: R() < 0.6 ? 4 : 5, roof: "front", level: 3 }));             // the canal houses
      T.homes((i, j) => rad(i, j) >= 20 && rad(i, j) < 26, () => R() < 0.9 ? { k: R() < 0.25 ? "shop" : R() < 0.3 ? "lodging" : "house", floors: R() < 0.5 ? 2 : 3, roof: "front", level: 2 } : null);       // the Jordaan and the outer quarters
      T.homes((i, j) => rad(i, j) >= 27, () => R() < 0.4 ? { k: "cottage", shape: "block", floors: 1, roof: "side" } : null);
    } },
};

// stand a whole city up at once, lived in and solvent
export function raise(sim, key) {
  const C = CITIES[key], keep = { survey: sim.survey, conform: sim.conform, on: sim.on }; sim.survey = () => {}; sim.conform = () => []; sim.on = () => {};
  try { C.build(hands(sim, 1683), sim); } finally { delete sim.survey; delete sim.conform; sim.on = keep.on; }
  sim.city = key; sim.stepsOff = 1; sim.name = C.name; sim.nation = C.nation; sim.gold = C.gold; sim.food = C.food; sim.wood = C.wood; sim.goods = C.goods; sim.mood = 60; sim.troops = C.troops || 0; sim.arms = sim.troops;
  sim.conform(); sim.survey(); sim.pop = Math.round(sim.cap * 0.9); sim.peakPop = sim.pop; sim.survey(); sim.offJobs = Math.max(0, Math.round(sim.cap * 0.58 * 0.96 - sim.jobs)); sim.log.length = 0; sim.dirty = true; return sim;
}
