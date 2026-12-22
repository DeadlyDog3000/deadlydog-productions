// The atlas: Europe drawn from real coasts and ranges, with the borders as they stood in the year of the game.
// The borders move: by the treaties of the real wars, year by year, and by the wars the town's own crown fights.
import { W, H, LON0, LON1, LAT0, LAT1, IDS, GRID, COAST, RIVERS, LAKES, RANGES, PLATEAUS, TOWNS } from "./atlas-data.js";
import { whereIs } from "./map.js";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
// realms that did not stand in 1683 but come later
const LATER = ["naples2", "belgium", "greece", "italy", "germany", "romania", "serbia", "bulgaria"], ALL = [...IDS, ...LATER], ix = k => ALL.indexOf(k) + 2;
// every realm: its names down the years [from year, name], and its colour on the sheet
const REALM = {
  scotland: [[[0, "Scotland"]], 0x7f8fa6], england: [[[0, "England"], [1707, "Great Britain"], [1801, "United Kingdom"]], 0xc0605a], ireland: [[[0, "Ireland"]], 0x6f9a6a],
  france: [[[0, "France"], [1804, "French Empire"], [1815, "France"]], 0x6a86c2], castile: [[[0, "Spain"]], 0xd6b84e], aragon: [[[0, "Aragon"]], 0xd6b84e], portugal: [[[0, "Portugal"]], 0x4f9a70],
  hre: [[[0, "The Empire"], [1806, "Confederation of the Rhine"], [1815, "German Confederation"]], 0xd9cfa6], brandenburg: [[[0, "Brandenburg"], [1701, "Prussia"]], 0x5a6f96], saxony: [[[0, "Saxony"]], 0xd9cfa6], bavaria: [[[0, "Bavaria"]], 0xd9cfa6],
  austria: [[[0, "Habsburg Lands"], [1804, "Austrian Empire"], [1867, "Austria-Hungary"]], 0xe6dcc0], milan: [[[0, "Milan"]], 0xd6b84e], savoy: [[[0, "Savoy"], [1720, "Sardinia"]], 0x8fa8c8], venice: [[[0, "Venice"]], 0xb05a68],
  tuscany: [[[0, "Tuscany"]], 0xc9916a], papal: [[[0, "Papal States"]], 0xe0d27a], naples: [[[0, "Naples"]], 0xd6b84e], sicily: [[[0, "Sicily"]], 0xd6b84e],
  sweden: [[[0, "Sweden"], [1814, "Sweden-Norway"]], 0x5f86c8], denmark: [[[0, "Denmark-Norway"], [1814, "Denmark"]], 0xc46a5f], poland: [[[0, "Poland-Lithuania"], [1795, "Poland"], [1807, "Duchy of Warsaw"]], 0xc47a8a],
  russia: [[[0, "Muscovy"], [1721, "Russian Empire"]], 0x7fa07a], cossacks: [[[0, "The Hetmanate"]], 0xb89a6a], crimea: [[[0, "Crimean Khanate"]], 0x9ab08a], hungary: [[[0, "Hungary"]], 0xe6dcc0],
  transylvania: [[[0, "Transylvania"]], 0xa88fb8], moldavia: [[[0, "Moldavia"]], 0xb8a06a], wallachia: [[[0, "Wallachia"]], 0xc8a878], ottoman: [[[0, "Ottoman Empire"]], 0x7ab09a],
  algiers: [[[0, "Algiers"]], 0xc8b890], tunis: [[[0, "Tunis"]], 0xd0b080], tripoli: [[[0, "Tripoli"]], 0xc0a888], dutch: [[[0, "United Provinces"], [1815, "Netherlands"]], 0xe09a5a], morocco: [[[0, "Morocco"]], 0xc89a78], swiss: [[[0, "Swiss"]], 0xb86a6a],
  naples2: [[[0, "Naples"], [1816, "Two Sicilies"]], 0xc8a05a], belgium: [[[0, "Belgium"]], 0xd8c060], greece: [[[0, "Greece"]], 0x7aa8d8], italy: [[[0, "Italy"]], 0x8ab88a], germany: [[[0, "German Empire"]], 0x8a94a8],
  romania: [[[0, "Romania"]], 0xc8b060], serbia: [[[0, "Serbia"]], 0xb88a8a], bulgaria: [[[0, "Bulgaria"]], 0x9ab87a],
};
// how the sheet's realms fold together in 1683: Ireland under the English crown, Aragon with Castile, Milan and the south of Italy Spanish
const FOLD = { ireland: "england", aragon: "castile", milan: "castile", naples: "castile", sicily: "castile", hungary: "austria", saxony: "hre", bavaria: "hre" };
// the game's crowns to the sheet's
const CROWN = { spain: "castile" }, crownOf = sim => CROWN[sim.nation] || sim.nation;
// the crown over the town now: its own while that still stands on the map, and after that whoever holds the ground the town is on
function meOf(sim, g) { const m = ix(crownOf(sim)); if (g.includes(m)) return m; const at = whereIs(sim); if (!at) return m; const v = g[Math.max(0, Math.min(H - 1, Math.floor(rowOf(at[1])))) * W + Math.max(0, Math.min(W - 1, Math.floor(colOf(at[0]))))]; return v > 1 ? v : m; }
export const nameOf = (id, year) => { const L = REALM[id]?.[0] || [[0, id]]; let n = L[0][1]; for (const [y, t] of L) if (year >= y) n = t; return n; };

// the treaties: [year, who gains, from whom now (or null: anyone), whose it was in 1683 (or null), boxes of lon, lat (or null: all of it), what the map says]
const NETH = [[2, 49.3, 6.5, 51.6]], MOREA = [[21, 36.2, 23.3, 38.3]], SARD = [[8, 38.7, 10, 41.4]];
const HIST = [
  [1686, "austria", ["ottoman"], null, [[16.2, 45.6, 21.5, 48.6]], "Buda falls, and the Habsburgs take the Hungarian plain from the Ottomans."],
  [1699, "austria", ["ottoman"], null, [[15.5, 45.2, 20.4, 48.6], [20.4, 46.1, 26.5, 48.6]], "Peace of Karlowitz: Hungary and Transylvania pass to the Habsburgs."],
  [1699, "austria", ["transylvania"], null, null, ""], [1699, "venice", ["ottoman"], null, MOREA, ""],
  [1707, "england", ["scotland"], null, null, "The Union: England and Scotland are one kingdom, Great Britain."],
  [1714, "austria", ["castile"], ["milan", "naples"], null, "Utrecht and Rastatt: Milan, Naples and the Spanish Netherlands pass to the Habsburgs."],
  [1714, "austria", ["castile"], ["castile"], NETH, ""], [1714, "savoy", ["castile"], ["sicily"], null, ""], [1714, "austria", ["castile"], ["aragon"], SARD, ""],
  [1718, "ottoman", ["venice"], null, MOREA, "Passarowitz: the Habsburgs take the Banat and Belgrade, and the Ottomans take the Morea back from Venice."],
  [1718, "austria", ["ottoman"], null, [[19, 43.6, 23, 46.2]], ""],
  [1720, "austria", ["savoy"], ["sicily"], null, "Savoy gives up Sicily for Sardinia, and its duke is a king."], [1720, "savoy", ["austria"], ["aragon"], SARD, ""],
  [1720, "brandenburg", ["sweden"], null, [[13.6, 53, 15.2, 54.3]], ""],
  [1721, "russia", ["sweden"], null, [[21, 56.3, 31, 59.7], [27.5, 59.7, 32, 61.5]], "Peace of Nystad: Sweden gives Livonia, Estonia and Ingria to Russia."],
  [1735, "naples2", ["austria"], ["naples", "sicily"], null, "Naples and Sicily go to a Bourbon king of their own."],
  [1739, "ottoman", ["austria"], null, [[19, 43.6, 23, 44.75]], "Peace of Belgrade: the Ottomans have Belgrade again."],
  [1742, "brandenburg", ["austria"], null, [[14.9, 49.95, 18.9, 52.2]], "Prussia takes Silesia from the Habsburgs."],
  [1764, "russia", ["cossacks"], null, null, "The Hetmanate is abolished and its lands taken into Russia."],
  [1766, "france", ["hre"], null, [[5, 47.9, 7.4, 49.5]], "Lorraine falls to France."],
  [1772, "austria", ["poland"], null, [[19, 48.3, 26.5, 50.6]], "The first partition: Russia, Prussia and Austria each cut a piece from Poland."],
  [1772, "brandenburg", ["poland"], null, [[16.5, 52.8, 20, 54.9]], ""], [1772, "russia", ["poland"], null, [[29, 52.5, 34, 57.5]], ""],
  [1783, "russia", ["crimea"], null, null, "Russia annexes the Crimea."],
  [1792, "russia", ["ottoman"], null, [[28.8, 45.3, 40, 48.6]], "Peace of Jassy: the Black Sea shore as far as the Dniester is Russian."],
  [1793, "russia", ["poland"], null, [[25.5, 47, 34, 58]], "The second partition of Poland."], [1793, "brandenburg", ["poland"], null, [[15.5, 51, 19.5, 53.5]], ""],
  [1795, "brandenburg", ["poland"], null, [[15, 52.4, 23.6, 55]], "The third partition: Poland is gone from the map."], [1795, "austria", ["poland"], null, [[15, 47, 23.6, 52.4]], ""], [1795, "russia", ["poland"], null, null, ""],
  [1795, "france", ["austria"], ["castile"], NETH, "The armies of the French Republic annex the Austrian Netherlands."],
  [1797, "france", ["hre"], null, [[5.8, 49, 7.6, 51.9]], "Campo Formio: the left bank of the Rhine and Lombardy to France, and Venice to the Habsburgs."],
  [1797, "austria", ["venice"], null, null, ""], [1797, "france", ["austria"], ["milan"], null, ""],
  [1802, "france", ["savoy"], ["savoy"], null, "France annexes Piedmont."],
  [1807, "poland", ["brandenburg", "austria"], ["poland"], [[15.8, 50, 23.6, 53.7]], "Tilsit: Napoleon makes a Duchy of Warsaw out of Prussia's Polish lands."],
  [1809, "russia", ["sweden"], null, [[21, 59.7, 32, 63.5], [23.9, 63.5, 32, 66]], "Sweden loses Finland to Russia."],
  [1810, "france", ["dutch", "papal", "tuscany"], null, null, "Napoleon's empire at its widest: Holland, Tuscany and Rome are French departments."],
  [1812, "russia", ["moldavia"], null, [[28, 45.3, 30.5, 48.6]], "Russia takes Bessarabia."],
  [1814, "sweden", ["denmark"], null, [[4, 57.9, 32, 72]], "Denmark gives up Norway to the Swedish crown."],
  [1815, "dutch", ["france"], ["dutch"], null, "The Congress of Vienna redraws the map. France is back inside her old borders."], [1815, "dutch", ["france"], ["castile"], NETH, ""],
  [1815, "papal", ["france"], ["papal"], null, ""], [1815, "tuscany", ["france"], ["tuscany"], null, ""], [1815, "savoy", ["france"], ["savoy"], null, ""], [1815, "austria", ["france"], ["milan"], null, ""],
  [1815, "brandenburg", ["france"], ["hre"], [[5.8, 49.6, 7.6, 51.9]], ""], [1815, "brandenburg", ["poland"], null, [[15.8, 51.5, 18.3, 53.7]], ""], [1815, "russia", ["poland"], null, null, ""],
  [1830, "belgium", ["dutch"], ["castile"], NETH, "Belgium breaks from the Netherlands, and Greece from the Ottomans. France lands at Algiers."],
  [1830, "greece", ["ottoman"], null, [[20.5, 36.2, 24.3, 39.2]], ""], [1830, "france", ["algiers"], null, [[-2, 34.5, 8.5, 37.5]], ""],
  [1859, "romania", ["wallachia", "moldavia"], null, null, "Wallachia and Moldavia unite as Romania."],
  [1861, "italy", ["savoy", "papal", "tuscany", "naples2", "austria"], ["savoy", "papal", "tuscany", "naples", "sicily", "milan"], null, "The Kingdom of Italy is proclaimed."], [1861, "italy", ["savoy"], ["aragon"], SARD, ""],
  [1866, "italy", ["austria"], ["venice"], [[10, 44.8, 13.7, 46.8]], "Venetia passes from Austria to Italy."],
  [1871, "germany", ["brandenburg", "hre"], null, null, "The German Empire is proclaimed at Versailles, and takes Alsace and Lorraine from France."], [1871, "germany", ["france"], null, [[6.7, 47.5, 8.3, 49.3]], ""],
  [1878, "serbia", ["ottoman"], null, [[19.3, 42.8, 22.8, 44.9]], "Congress of Berlin: Serbia and Bulgaria stand free of the Ottomans, and Austria occupies Bosnia."],
  [1878, "bulgaria", ["ottoman"], null, [[22.5, 42.2, 28.6, 44.2]], ""], [1878, "austria", ["ottoman"], null, [[15.7, 42.6, 19.4, 45.2]], ""],
  [1881, "france", ["tunis"], null, null, "France takes Tunis under her protection."],
];

// ---- the grid ----
let BASE = null, ORIG = null;
function base() {
  if (BASE) return BASE; ORIG = new Uint8Array(W * H); BASE = new Uint8Array(W * H); const re = /(\d+)(.)/g; let m, k = 0;
  while ((m = re.exec(GRID))) { const ch = m[2], v = ch === "." ? 0 : ch === "~" ? 1 : ABC.indexOf(ch) + 2; for (let i = 0; i < +m[1]; i++, k++) { ORIG[k] = v; BASE[k] = v > 1 && FOLD[IDS[v - 2]] ? ix(FOLD[IDS[v - 2]]) : v; } }
  return BASE;
}
const lonOf = c => LON0 + (c + 0.5) / W * (LON1 - LON0), latOf = r => LAT1 - (r + 0.5) / H * (LAT1 - LAT0), colOf = lon => (lon - LON0) / (LON1 - LON0) * W, rowOf = lat => (LAT1 - lat) / (LAT1 - LAT0) * H;
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, s, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * vn(x * f, y * f, s + i * 17); a *= 0.5; f *= 2.03; } return v; };
// a patch of ground changing hands after one of the town's own crown's wars: round a spot on the frontier, ragged at the edge
function shift(g, q) { const R = q.rad + 2; for (let r = Math.max(0, q.r - R); r <= Math.min(H - 1, q.r + R); r++) for (let c = Math.max(0, q.c - R); c <= Math.min(W - 1, q.c + R); c++) { const k = r * W + c; if (g[k] !== q.from) continue; const d = Math.hypot(c - q.c, r - q.r); if (d <= q.rad * (0.65 + 0.7 * vn(c * 0.35, r * 0.35, q.s))) g[k] = q.to; } }
let memo = null, memoKey = "";
// who holds every spot in a given year, the town's own crown's gains and losses laid over the treaties in their order
export function gridAt(year, shifts = []) {
  const key = year + "|" + shifts.length + "|" + (shifts.length ? shifts[shifts.length - 1].s : ""); if (memo && key === memoKey) return memo;
  const g = base().slice(), todo = [...HIST.filter(h => h[0] <= year).map(h => [h[0], 0, h]), ...shifts.filter(q => q.y <= year).map(q => [q.y, 1, q])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, mine, h] of todo) { if (mine) { shift(g, h); continue; } const [, to, from, orig, boxes] = h, T = ix(to), F = from && from.map(ix), O = orig && orig.map(k => IDS.indexOf(k) + 2);
    let r0 = 0, r1 = H - 1, c0 = 0, c1 = W - 1; if (boxes) { r0 = H; r1 = 0; c0 = W; c1 = 0; for (const [a, b, c, d] of boxes) { c0 = Math.min(c0, Math.floor(colOf(a))); c1 = Math.max(c1, Math.ceil(colOf(c))); r0 = Math.min(r0, Math.floor(rowOf(d))); r1 = Math.max(r1, Math.ceil(rowOf(b))); } r0 = Math.max(0, r0); c0 = Math.max(0, c0); r1 = Math.min(H - 1, r1); c1 = Math.min(W - 1, c1); }
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const k = r * W + c, v = g[k]; if (v < 2 || v === T || (F && !F.includes(v)) || (O && !O.includes(ORIG[k]))) continue; if (boxes) { const lo = lonOf(c), la = latOf(r); if (!boxes.some(([a, b, x, d]) => lo >= a && lo <= x && la >= b && la <= d)) continue; } g[k] = T; } }
  memo = g; memoKey = key; return g;
}
// ---- railway lines: the cheapest way over the ground from the town to the cities round it, keeping off the mountains where it can and off the sea unless there is no other way
const ENGLISH = { Lisboa: "Lisbon", Wien: "Vienna", Roma: "Rome", "Kiøbenhavn": "Copenhagen", Warszawa: "Warsaw", Moskva: "Moscow", Constantinopolis: "Constantinople", "München": "Munich", Venezia: "Venice", Napoli: "Naples", Firenze: "Florence", Torino: "Turin", Milano: "Milan", Danzig: "Danzig", "Köln": "Cologne", "Nürnberg": "Nuremberg", Prag: "Prague", "Kraków": "Cracow", Wilna: "Vilna", Sevilla: "Seville", Genova: "Genoa", Belgrad: "Belgrade", Athenae: "Athens", Antwerpen: "Antwerp", Brussel: "Brussels", "Zürich": "Zurich", "Göteborg": "Gothenburg", Thessalonica: "Salonica", Weissenburg: "Karlsburg" };
let hills = null, railMemo = null, railKey = "";
const steep = () => { if (hills) return hills; hills = new Float32Array(W * H); for (const [pts, wide, high] of RANGES) for (let q = 0; q + 1 < pts.length; q++) { const [a, b] = pts[q], [c, d] = pts[q + 1], n = Math.ceil(Math.hypot(c - a, d - b) / 0.08); for (let t = 0; t <= n; t++) { const x = colOf(a + (c - a) * t / n), y = rowOf(b + (d - b) * t / n), r = Math.max(2, wide * 1.7); for (let v = Math.floor(y - r); v <= y + r; v++) for (let u = Math.floor(x - r); u <= x + r; u++) if (u >= 0 && v >= 0 && u < W && v < H) { const f = 1 - Math.hypot(u - x, v - y) / r; if (f > 0) hills[v * W + u] = Math.max(hills[v * W + u], f * high * 9); } } } return hills; };
function spread(c0, r0, sea) {
  const g = base(), up = steep(), D = new Float64Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), heap = [], s0 = r0 * W + c0, far = 160;
  const put = (d, k) => { let i = heap.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= d) break; heap[i] = heap[p]; i = p; } heap[i] = [d, k]; };
  const take = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  D[s0] = 0; put(0, s0); while (heap.length) { const [d, k] = take(); if (d > D[k] || d > far) continue; const c = k % W, r = (k - c) / W, sq = Math.cos(latOf(r) * Math.PI / 180) * 1.56; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const x = c + a, y = r + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const n = y * W + x, wet = g[n] < 2; if (wet && !sea) continue; const e = d + Math.hypot(a * sq, b) * (wet ? 3 : 1 + up[n]); if (e < D[n]) { D[n] = e; from[n] = k; put(e, n); } } }
  return { D, from };
}
// [{ n, km, way: [[col, row]...], sea }], from the nearest outwards, no two in quite the same direction. A town across the Atlantic has its own list and no way to draw
export function railTowns(sim) {
  const at = whereIs(sim); if (!at) return [["Philadelphia", 150], ["Albany", 230], ["Baltimore", 300], ["Boston", 370]].map(([n, km]) => ({ n, km, way: null }));
  const key = at.join(); if (key === railKey) return railMemo; const g = base(), near = (lon, lat) => { const c = Math.round(colOf(lon) - 0.5), r = Math.round(rowOf(lat) - 0.5); for (let q = 0; q < 7; q++) for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (Math.max(Math.abs(a), Math.abs(b)) === q && c + a >= 0 && r + b >= 0 && c + a < W && r + b < H && g[(r + b) * W + c + a] > 1) return [c + a, r + b]; return [c, r]; }, [c0, r0] = near(at[0], at[1]), CK = 111.2 * (LAT1 - LAT0) / H;
  const find = sea => { const { D, from } = spread(c0, r0, sea), L = []; for (const [n, lon, lat, rank] of TOWNS) { const [c, r] = near(lon, lat); let k = r * W + c; if (D[k] > 1e8) continue; const way = [], sq = Math.cos((at[1] + lat) / 2 * Math.PI / 180) * 1.56; let km = 0, wet = 0; while (k >= 0) { way.push([k % W, Math.floor(k / W)]); if (g[k] < 2) wet++; const p = from[k]; if (p >= 0) km += Math.hypot((k % W - p % W) * sq, Math.floor(k / W) - Math.floor(p / W)) * CK; k = p; } if (km < 70) continue; L.push({ n: ENGLISH[n] || n, km, rank, dir: Math.atan2(r - r0, (c - c0) * sq), way: way.reverse(), sea: wet > 2 }); } return L.sort((a, b) => a.km - b.km); };
  const pick = L => { const out = []; for (const [turn, most] of [[0.75, 560], [0.4, 560], [0.15, 700], [0.4, 1e9], [0, 1e9]]) for (const t of L) { if (out.length >= 4) break; if (out.includes(t) || t.km > most || out.some(o => Math.abs(Math.atan2(Math.sin(o.dir - t.dir), Math.cos(o.dir - t.dir))) < turn)) continue; out.push(t); } return out; };
  let L = pick(find(false)); if (L.length < 4) { const more = find(true).filter(t => !L.some(q => q.n === t.n)); L = [...L, ...more].slice(0, 4); }
  L.sort((a, b) => a.km - b.km); railKey = key; return railMemo = L;
}
function drawLines(x, sim) {
  if (!sim.lines?.some(l => l.paid)) return; const T = railTowns(sim); x.lineCap = "butt"; x.lineJoin = "round"; for (const l of sim.lines) { const t = T.find(q => q.n === l.n); if (!l.paid || !t?.way) continue; const n = l.open ? t.way.length : Math.max(2, Math.round(t.way.length * l.laid / l.km)), W2 = t.way.map((_, i) => { let a = 0, b = 0, m = 0; for (let q = -3; q <= 3; q++) { const p = t.way[Math.max(0, Math.min(t.way.length - 1, i + q))]; a += p[0]; b += p[1]; m++; } return [(a / m + 0.5) * S, (b / m + 0.5) * S]; });
    const go = k => { x.beginPath(); W2.slice(0, k).forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }; if (!l.open) { x.strokeStyle = "rgba(30,20,14,.5)"; x.lineWidth = 2; x.setLineDash([3, 6]); go(W2.length); x.setLineDash([]); }
    x.strokeStyle = "#1c1410"; x.lineWidth = 6; go(n); x.strokeStyle = "#f4ecd8"; x.lineWidth = 3; x.setLineDash([8, 8]); go(n); x.setLineDash([]); }
}
// what has changed on the map lately, newest first
export function changes(sim, n = 5) { const out = []; for (const h of HIST) if (h[5] && h[0] <= sim.year) out.push([h[0], h[5]]); for (const q of sim.shifts || []) out.push([q.y, q.t]); return out.sort((a, b) => b[0] - a[0]).slice(0, n); }
// the crowns that march with the town's own, and how long the frontier with each is
function frontiers(g, me) { const F = new Map(); for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) { const k = r * W + c; if (g[k] !== me) continue; for (const n of [k + 1, k - 1, k + W, k - W]) { const v = g[n]; if (v > 1 && v !== me) { let L = F.get(v); if (!L) F.set(v, L = []); L.push(k, n); } } } return F; }
// a war begins: against which neighbour
export function foeOf(sim, R) { const g = gridAt(sim.year, sim.shifts), F = frontiers(g, meOf(sim, g)); if (!F.size) return null; const L = [...F.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 4), pick = L[Math.floor(R() * L.length)]; return ALL[pick[0] - 2]; }
// peace: the frontier moves, for or against. A town that answered the crown's calls tips it a little. Returns what the news says
export function treaty(sim, R) {
  const g = gridAt(sim.year, sim.shifts), M = meOf(sim, g), me = ALL[M - 2], F = frontiers(g, M); let foe = sim.foe && F.has(ix(sim.foe)) ? ix(sim.foe) : null; if (!foe) { if (!F.size) return ""; foe = [...F.entries()].sort((a, b) => b[1].length - a[1].length)[0][0]; }
  const L = F.get(foe), won = R() < Math.min(0.8, 0.45 + 0.1 * (sim.warFavour || 0)), p = Math.floor(R() * L.length / 2) * 2, k = won ? L[p + 1] : L[p], rad = 4 + Math.floor(R() * 6), who = nameOf(ALL[foe - 2], sim.year), mine = nameOf(me, sim.year);
  const q = { y: sim.year, to: won ? M : foe, from: won ? foe : M, c: k % W, r: Math.floor(k / W), rad, s: Math.floor(R() * 1e6) }; let near = null, bd = 1e9; for (const [n, lon, lat] of TOWNS) { const d = Math.hypot(colOf(lon) - q.c, rowOf(lat) - q.r); if (d < bd) { bd = d; near = n; } }
  q.t = won ? `${mine} takes the country round ${near} from ${who}.` : `${mine} gives up the country round ${near} to ${who}.`; (sim.shifts ||= []).push(q); if (sim.shifts.length > 40) sim.shifts.shift(); memo = null;
  return won ? `By the treaty the crown gains the country round ${near} from ${who}. It is on the map.` : `By the treaty the crown gives up the country round ${near} to ${who}. It is on the map.`;
}

// ---- drawing ----
const S = 4, PW = W * S, PH = H * S, K = Math.cos(49 * Math.PI / 180);
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const BOX = RANGES.map(([p, , w]) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), m = w * 3; return [Math.min(...xs) - m * 2, Math.max(...xs) + m * 2, Math.min(...ys) - m, Math.max(...ys) + m]; });
function heightKm(lon, lat) {
  let h = 0; for (let i = 0; i < RANGES.length; i++) { const b = BOX[i]; if (lon < b[0] || lon > b[1] || lat < b[2] || lat > b[3]) continue; const [pts, km, w] = RANGES[i]; let d = 1e9; for (let j = 1; j < pts.length; j++) d = Math.min(d, seg(lon * K, lat, pts[j - 1][0] * K, pts[j - 1][1], pts[j][0] * K, pts[j][1])); if (d < w * 3) h += km * Math.exp(-(d * d) / (2 * w * w)) * (0.55 + fbm(lon * 5, lat * 5, 11) * 0.9); }
  for (const [x0, y0, x1, y1, km] of PLATEAUS) { const ex = Math.min(lon - x0, x1 - lon), ey = Math.min(lat - y0, y1 - lat); if (ex > 0 && ey > 0) h += km * Math.min(1, Math.min(ex, ey) / 0.8) * (0.7 + fbm(lon * 3, lat * 3, 5) * 0.6); }
  return h + fbm(lon * 1.7, lat * 1.7, 3) * 0.28 + fbm(lon * 9, lat * 9, 7, 3) * 0.07;
}
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const coastPath = x => { x.beginPath(); for (const ring of COAST) { ring.forEach(([a, b], i) => i ? x.lineTo(a / 10 * S, b / 10 * S) : x.moveTo(a / 10 * S, b / 10 * S)); x.closePath(); } };
let ground = null, landA = null;
// the ground itself: sea deepening off the coasts, and the land in its own colours with the light from the north-west on its hills. Drawn once
function drawGround() {
  if (ground) return ground; const m = mk(PW, PH), mx = m.getContext("2d", { willReadFrequently: true }); mx.fillStyle = "#000"; coastPath(mx); mx.fill("nonzero");
  // (the lakes are water)
  mx.globalCompositeOperation = "destination-out"; mx.lineCap = "round"; mx.strokeStyle = "#000"; for (const [a, b, c, d, w] of LAKES) { mx.lineWidth = Math.max(1.5, w * 2 / (LON1 - LON0) * PW); mx.beginPath(); mx.moveTo(colOf(a) * S, rowOf(b) * S); mx.lineTo(colOf(c) * S + 0.01, rowOf(d) * S); mx.stroke(); } mx.globalCompositeOperation = "source-over";
  landA = mx.getImageData(0, 0, PW, PH).data; const sh = mk(PW, PH), sx = sh.getContext("2d", { willReadFrequently: true }); sx.filter = `blur(${S * 5}px)`; sx.drawImage(m, 0, 0); const near = sx.getImageData(0, 0, PW, PH).data;
  const hw = PW / 2, hh = PH / 2, E = new Float32Array(hw * hh); for (let y = 0; y < hh; y++) { const lat = LAT1 - (y + 0.5) / hh * (LAT1 - LAT0); for (let x = 0; x < hw; x++) E[y * hw + x] = landA[((y * 2) * PW + x * 2) * 4 + 3] > 40 ? heightKm(LON0 + (x + 0.5) / hw * (LON1 - LON0), lat) : 0; }
  const out = mk(PW, PH), ox = out.getContext("2d"), img = ox.createImageData(PW, PH), d = img.data, mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < PH; y++) { const lat = LAT1 - (y + 0.5) / PH * (LAT1 - LAT0), ey = Math.min(hh - 2, y >> 1); for (let x = 0; x < PW; x++) { const k = (y * PW + x) * 4, lon = LON0 + (x + 0.5) / PW * (LON1 - LON0), land = landA[k + 3] / 255, n = fbm(x * 0.06, y * 0.06, 21, 3); let r, g, b;
    // the sea
    const sh2 = Math.min(1, near[k + 3] / 150), dp = fbm(lon * 0.6, lat * 0.6, 9) * 0.5; let sr = mix(22, 78, sh2) + dp * 14, sg = mix(48, 128, sh2) + dp * 18, sb = mix(82, 150, sh2) + dp * 16; sr += (n - 0.5) * 8; sg += (n - 0.5) * 9; sb += (n - 0.5) * 8;
    if (land > 0.02) { const ex = Math.min(hw - 2, x >> 1), e = E[ey * hw + ex], gx = E[ey * hw + ex + 1] - e, gy = E[(ey + 1) * hw + ex] - e, lit = Math.max(-1, Math.min(1, (gx + gy) * -3.4));
      // green in the wet north and west, drier and paler to the south and east, sand in Africa and Arabia, dark forest and then bare fell in the far north
      const dry = Math.max(0, Math.min(1, (44.5 - lat) / 7 + (lon - 30) / 40 + (fbm(lon * 0.5, lat * 0.5, 31) - 0.5) * 0.8)), sand = Math.max(0, Math.min(1, (36.5 - lat) / 3.2 + (lon > 33 && lat < 38 ? 0.5 : 0) + (fbm(lon * 0.7, lat * 0.7, 41) - 0.5) * 0.7)), cold = Math.max(0, Math.min(1, (lat - 58) / 6)), steppe = Math.max(0, Math.min(1, (lon - 28) / 10)) * Math.max(0, Math.min(1, (52 - lat) / 4)) * (lat > 43 ? 1 : 0);
      r = mix(86, 150, dry); g = mix(120, 142, dry); b = mix(66, 88, dry); r = mix(r, 168, steppe * 0.7); g = mix(g, 160, steppe * 0.7); b = mix(b, 100, steppe * 0.7); r = mix(r, 58, cold * 0.8); g = mix(g, 92, cold * 0.8); b = mix(b, 62, cold * 0.8); r = mix(r, 214, sand); g = mix(g, 190, sand); b = mix(b, 138, sand);
      const f = (n - 0.5) * 26 + (fbm(x * 0.21, y * 0.21, 5, 2) - 0.5) * 16; r += f; g += f; b += f * 0.7;
      const rock = Math.max(0, Math.min(1, (e - 0.75) / 0.9)), snow = Math.max(0, Math.min(1, (e - (2.75 - cold * 1.45)) / 0.55)) * 0.9; r = mix(r, 128, rock * 0.75); g = mix(g, 116, rock * 0.75); b = mix(b, 98, rock * 0.75); r = mix(r, 240, snow); g = mix(g, 242, snow); b = mix(b, 246, snow);
      const L = 1 + lit * 0.42; r *= L; g *= L; b *= L; r = mix(sr, r, land); g = mix(sg, g, land); b = mix(sb, b, land); } else { r = sr; g = sg; b = sb; }
    d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; } }
  ox.putImageData(img, 0, 0);
  // rivers, and a thin dark line along the shore
  ox.lineCap = ox.lineJoin = "round"; ox.strokeStyle = "#3f6f93"; for (const riv of RIVERS) { ox.lineWidth = 1 + Math.min(1.6, riv.length * 0.12); ox.beginPath(); riv.forEach(([a, b], i) => { const X = colOf(a) * S, Y = rowOf(b) * S; i ? ox.lineTo(X, Y) : ox.moveTo(X, Y); }); ox.stroke(); }
  ox.strokeStyle = "#1c2a38"; ox.globalAlpha = 0.55; ox.lineWidth = 1; coastPath(ox); ox.stroke(); ox.globalAlpha = 1;
  return ground = out;
}
const css = c => "#" + c.toString(16).padStart(6, "0");
// the whole sheet for this town and this year, on a canvas
export function drawAtlas(sim) {
  const g = gridAt(sim.year, sim.shifts), gr = drawGround(), out = mk(PW, PH), x = out.getContext("2d"), me = meOf(sim, g); x.drawImage(gr, 0, 0);
  // who holds what, the edges between cells rounded off, and the frontier where two crowns meet
  const own = new Uint8Array(PW * PH), tint = x.createImageData(PW, PH), td = tint.data, line = x.createImageData(PW, PH), ld = line.data, wash = x.createImageData(PW, PH), wd = wash.data, cols = ALL.map(k => REALM[k][1]);
  { const acc = new Float32Array(ALL.length + 2), seen = []; for (let y = 0; y < PH; y++) { const fy = (y + 0.5) / S - 0.5, ry = Math.floor(fy); for (let px = 0; px < PW; px++) { const fx = (px + 0.5) / S - 0.5, cx = Math.floor(fx); seen.length = 0;
    for (let dr = -1; dr <= 2; dr++) { const r = ry + dr; if (r < 0 || r >= H) continue; const wy = Math.exp(-((r - fy) ** 2) / 1.3); for (let dc = -1; dc <= 2; dc++) { const c = cx + dc; if (c < 0 || c >= W) continue; const v = g[r * W + c]; if (v < 2) continue; if (!acc[v]) seen.push(v); acc[v] += wy * Math.exp(-((c - fx) ** 2) / 1.3); } }
    let best = 0, bw = 0; for (const v of seen) { if (acc[v] > bw) { bw = acc[v]; best = v; } acc[v] = 0; } own[y * PW + px] = best; } } }
  for (let y = 1; y < PH - 1; y++) for (let px = 1; px < PW - 1; px++) { const k = y * PW + px, v = own[k], land = landA[k * 4 + 3]; if (v < 2 || land < 100) continue; const c = cols[v - 2], k4 = k * 4, edge = own[k + 1] !== v || own[k + PW] !== v || own[k - 1] !== v || own[k - PW] !== v, wild = own[k + 1] < 2 || own[k + PW] < 2 || own[k - 1] < 2 || own[k - PW] < 2;
    td[k4] = c >> 16; td[k4 + 1] = (c >> 8) & 255; td[k4 + 2] = c & 255; let band = 0; if (!edge) for (const d of [2, 4, 6, 8, 10]) { if (y - d < 0 || y + d >= PH || px - d < 0 || px + d >= PW) break; const a = own[k + d], b = own[k - d], e = own[k + d * PW], f = own[k - d * PW]; if (a !== v && a > 1 || b !== v && b > 1 || e !== v && e > 1 || f !== v && f > 1) { band = 1 - (d - 2) / 10; break; } }      // (as the old atlases had it: each country's colour laid on strong along the inside of its frontier)
    td[k4 + 3] = v === me ? 185 : 92; if (band || edge && !wild) { const sat = q => Math.max(0, Math.min(255, 128 + (q - 128) * 1.5)); wd[k4] = sat(c >> 16); wd[k4 + 1] = sat((c >> 8) & 255); wd[k4 + 2] = sat(c & 255); wd[k4 + 3] = (edge ? 1 : band) * 255; } if (edge && !wild) { ld[k4] = 44; ld[k4 + 1] = 15; ld[k4 + 2] = 12; ld[k4 + 3] = 255; } }
  const t = mk(PW, PH); t.getContext("2d").putImageData(tint, 0, 0); x.globalCompositeOperation = "soft-light"; x.drawImage(t, 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 0.34; x.drawImage(t, 0, 0); x.globalAlpha = 1;
  { const wsh = mk(PW, PH); wsh.getContext("2d").putImageData(wash, 0, 0); x.globalAlpha = 0.62; x.drawImage(wsh, 0, 0); x.globalAlpha = 1; }
  const l = mk(PW, PH); l.getContext("2d").putImageData(line, 0, 0); x.filter = `blur(${S}px)`; x.globalAlpha = 0.5; x.drawImage(l, 0, 0); x.filter = "blur(0.5px)"; x.globalAlpha = 1; for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) x.drawImage(l, a, b); x.filter = "none"; x.globalAlpha = 1;
  // names: each crown's across the middle of its biggest piece of country
  const sum = new Map(); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const v = g[r * W + c]; if (v < 2) continue; let s = sum.get(v); if (!s) sum.set(v, s = [0, 0, 0]); s[0]++; s[1] += c; s[2] += r; }
  const F = `"IM Fell English", Georgia, serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
  const placed = []; for (const [v, [n, sc, sr]] of [...sum.entries()].sort((a, b) => b[1][0] - a[1][0])) { if (n < 110) continue; let c = sc / n, r = sr / n; if (g[Math.round(r) * W + Math.round(c)] !== v) { let bd = 1e9, bc = c, br = r; for (let rr = 0; rr < H; rr += 2) for (let cc = 0; cc < W; cc += 2) if (g[rr * W + cc] === v) { const dd = Math.hypot(cc - c, rr - r); if (dd < bd) { bd = dd; bc = cc; br = rr; } } c = bc; r = br; }
    const name = nameOf(ALL[v - 2], sim.year).toUpperCase(), size = Math.max(11, Math.min(34, Math.sqrt(n) * 0.42)) * S / 3, px = Math.max(60, Math.min(PW - 60, c * S)), py = Math.max(20, Math.min(PH - 20, r * S)); x.font = `${v === me ? "700 " : ""}${size.toFixed(0)}px ${F}`; try { x.letterSpacing = (size * 0.16).toFixed(1) + "px"; } catch {}
    const w = x.measureText(name).width; if (placed.some(p => Math.abs(p[0] - px) < (p[2] + w) / 2 && Math.abs(p[1] - py) < (p[3] + size) / 2 + 2)) continue; placed.push([px, py, w, size]);
    x.strokeStyle = "rgba(244,238,220,.55)"; x.lineWidth = size * 0.22; x.strokeText(name, px, py); x.fillStyle = v === me ? "#3a0f0a" : "rgba(34,28,20,.86)"; x.fillText(name, px, py); }
  try { x.letterSpacing = "0px"; } catch {}
  drawLines(x, sim);
  // the towns of the day
  const at = whereIs(sim); x.textAlign = "left";
  for (const [n, lon, lat, rank] of TOWNS) { if (at && Math.hypot(lon - at[0], lat - at[1]) < 0.5) continue; const px = colOf(lon) * S, py = rowOf(lat) * S; if (rank < 2) { x.fillStyle = "rgba(30,24,18,.75)"; x.beginPath(); x.arc(px, py, 1.6, 0, 7); x.fill(); continue; }
    x.fillStyle = "#f2ead6"; x.strokeStyle = "#1e1812"; x.lineWidth = 1.2; x.beginPath(); x.arc(px, py, rank > 2 ? 3.6 : 2.6, 0, 7); x.fill(); x.stroke(); x.font = `italic ${rank > 2 ? 15 : 12}px ${F}`; x.strokeStyle = "rgba(244,238,220,.7)"; x.lineWidth = 3; x.strokeText(n, px + 7, py + 1); x.fillStyle = "#1e1812"; x.fillText(n, px + 7, py + 1); }
  // and the town itself
  if (at) { const px = colOf(at[0]) * S, py = rowOf(at[1]) * S, left = px > PW * 0.78, name = sim.name || "The town"; x.strokeStyle = "#f6efe0"; x.lineWidth = 5; x.beginPath(); x.arc(px, py, 15, 0, 7); x.stroke(); x.strokeStyle = "#b3261a"; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 15, 0, 7); x.stroke(); x.fillStyle = "#b3261a"; x.strokeStyle = "#f6efe0"; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); x.stroke();
    x.font = `700 26px ${F}`; x.textAlign = left ? "right" : "left"; x.strokeStyle = "#f6efe0"; x.lineWidth = 6; x.strokeText(name, px + (left ? -24 : 24), py + 1); x.fillStyle = "#7a1810"; x.fillText(name, px + (left ? -24 : 24), py + 1); }
  // the seas
  x.textAlign = "center"; x.fillStyle = "rgba(214,228,238,.62)"; try { x.letterSpacing = "6px"; } catch {} for (const [t, lon, lat, rot, sz] of [["ATLANTIC OCEAN", -9.4, 47.2, -1.2, 22], ["NORTH SEA", 3.2, 56.4, 0, 18], ["BALTIC SEA", 18.9, 56.4, -0.9, 14], ["MEDITERRANEAN SEA", 6, 38.2, 0.06, 20], ["BLACK SEA", 34.4, 43.3, 0, 17], ["NORWEGIAN SEA", 2, 64.2, 0, 16]]) { x.save(); x.translate(colOf(lon) * S, rowOf(lat) * S); x.rotate(rot); x.font = `italic ${sz}px ${F}`; x.fillText(t, 0, 0); x.restore(); } try { x.letterSpacing = "0px"; } catch {}
  out.seat = at ? [colOf(at[0]) / W, rowOf(at[1]) / H] : null; return out;
}
export const mapWords = sim => { const at = whereIs(sim), g = gridAt(sim.year, sim.shifts), me = nameOf(ALL[meOf(sim, g) - 2], sim.year); return at ? `${sim.name || "The town"} is ringed in red. Its crown's country, ${me}, is the stronger colour. ${matchMedia("(pointer:coarse)").matches ? "Pinch" : "Scroll"} to look closer, and drag to move the sheet.` : `${sim.name || "New York"} lies across the Atlantic, off the sheet. Its crown's country is the stronger colour.`; };
