// Lots, and what's drawn on them: the outline of a building storey by storey, its roof, and the
// ground about it. Nothing here draws a picture; raise.js turns a plan into walls.
//
// plan = { W, D: the lot in squares, f: [{ c: [1 or 0, …] }], r: roof, g: [mark, …] (see GARDEN), k: type of house }
// Row 0 is the back of the lot; the last row is on the street. Without W and D it's the kind's usual size.

export const CELL = 1.55, PER = 5;                         // five squares to a tile of land
export const BIGGEST = 4;                                   // tiles along a side of a lot
export const CAN_PLAN = { house: 1, workshop: 1, market: 1, infirmary: 1, townhall: 1, brickworks: 1, factory: 1, school: 1, inn: 1, stables: 1, granary: 1, woodcutter: 1, watch: 1, firehouse: 1, garden: 1 };
// the types of house. People and tax are against an ordinary house of the same size.
export const HOUSES = {
  mud: { name: "Mud-brick house", age: 1, people: 0.75, tax: 0.55, mood: -3, cost: 0.4, floors: 1, look: [7, 7, 7, 7, 7], text: "Sun-dried brick and a thatch of reeds. The cheapest roof there is; one storey only." },
  house: { name: "Town house", age: 1, people: 1, tax: 1, mood: 0, cost: 1, look: [2, 2, 3, 4, 5], text: "A family to a floor. Good, steady taxes." },
  cottage: { name: "Cottage", age: 1, people: 0.8, tax: 0.72, mood: 5, cost: 0.6, floors: 2, look: [1, 1, 1, 1, 1], text: "Thatch and whitewash. Cheap, and people are fond of them. Two storeys at most." },
  shop: { name: "Shop house", age: 1, people: 0.7, tax: 1.1, mood: 1, cost: 1.25, work: 0.18, look: [2, 2, 3, 4, 5], text: "A shop on the street and rooms over it. Gives work." },
  lodging: { name: "Lodging house", age: 1, people: 1.6, tax: 0.75, mood: -7, cost: 1.15, look: [2, 3, 3, 3, 5], text: "As many beds as will fit. Nobody likes living in one." },
  villa: { name: "Villa", age: 1, people: 0.4, tax: 3.6, mood: 5, cost: 2, garden: 1, look: [3, 3, 4, 4, 4], text: "One rich household. It must have a garden at least as large as the house." },
  terrace: { name: "Terrace", age: 4, people: 1.3, tax: 1.05, mood: 0, cost: 1.3, look: [5, 5, 5, 5, 5], text: "Brick fronts in a row, with bays and slate roofs." },
};
export const typeOf = p => HOUSES[p?.k] || HOUSES.house;
export const ROOFS = [["hip", "Hipped"], ["side", "Gabled"], ["front", "Gable to street"], ["mansard", "Mansard"], ["flat", "Flat"]];
export const LAYOUTS = [["block", "Block"], ["full", "Whole lot"], ["ell", "Corner"], ["tee", "Back wing"], ["u", "Forecourt"], ["court", "Courtyard"]];
export const MAX_FLOORS = [0, 6, 6, 6, 6];                 // by age
const SIZE = { garden: [2, 2], watch: [1, 1], firehouse: [1, 1], school: [1, 1], inn: [1, 1], stables: [1, 1], granary: [1, 1], woodcutter: [1, 1], lot: [1, 1], house: [1, 1], workshop: [1, 1], market: [2, 2], infirmary: [2, 1], townhall: [2, 2], brickworks: [2, 1], factory: [3, 2] };
const FLOORS = { garden: 1, watch: 2, firehouse: 2, school: 2, inn: 2, stables: 1, granary: 2, woodcutter: 1, workshop: 2, market: 2, infirmary: 2, townhall: 3, brickworks: 1, factory: 3 };
const LEAST = { watch: 6, firehouse: 8, school: 9, inn: 9, stables: 8, granary: 6, woodcutter: 6, workshop: 8, market: 20, infirmary: 18, townhall: 24, brickworks: 18, factory: 36 };       // squares on the ground
const USUAL = { garden: [0, 0, 0, 0], watch: [1, 1, 4, 5], firehouse: [0, 1, 5, 5], school: [0, 1, 5, 5], inn: [0, 1, 5, 5], stables: [0, 1, 5, 4], granary: [1, 1, 4, 4], woodcutter: [0, 1, 4, 4], house: [0, 1, 5, 5], workshop: [0, 1, 5, 5], market: [2, 0, 8, 6], townhall: [1, 1, 9, 8], infirmary: [0, 0, 10, 4], brickworks: [0, 0, 8, 4], factory: [0, 0, 15, 6] };
export const dims = (kind, p) => p?.W ? [p.W, p.D] : [SIZE[kind][0] * PER, SIZE[kind][1] * PER];
export const storey = kind => kind === "factory" ? 3.8 : CAN_PLAN[kind] && kind !== "house" ? 3.3 : 2.9;
export const GARDEN = {
  l: { name: "Lawn", ink: 0x86a35a, cost: 0.2 }, a: { name: "Gravel", ink: 0xc3ae84, cost: 0.5 }, w: { name: "Paving", ink: 0x9b958a, cost: 1 }, f: { name: "Flowers", ink: 0xb8566a, cost: 1 },
  v: { name: "Vegetables", ink: 0x6d7a35, cost: 0.6 }, h: { name: "Hedge", ink: 0x3f5f33, cost: 1 }, t: { name: "Tree", ink: 0x2f4a26, cost: 3 }, o: { name: "Pond", ink: 0x4f7f90, cost: 2 }, g: { name: "Gate", ink: 0x9a7848, cost: 2 }, s: { name: "Seating", ink: 0xb08a5a, cost: 3 },
};
export const gardenNote = t => t === "s" ? "A table and two benches on gravel. People who come here sit down at them." : t === "v" ? "A little food at every harvest." : "fto".includes(t) ? "A pretty garden makes for contented people." : t === "g" ? "A gate keeps the ground it stands on. Lay lawn, gravel, flagstones or a bed over it and that goes under the gate. Click a gate with this tool to take it away." : "";

// is this a plan at all, wherever it came from: a lot of whole tiles, floors and garden of its own size, and nothing in it the game does not know
export function goodPlan(p, bare) {
  if (!p || typeof p !== "object" || !Array.isArray(p.f) || !p.f.length || p.f.length > 8) return false; const lot = p.W != null || p.D != null, side = v => Number.isInteger(v) && v % PER === 0 && v >= PER && v <= BIGGEST * PER; if (lot ? !side(p.W) || !side(p.D) : !bare) return false;
  const n = lot ? p.W * p.D : p.f[0]?.c?.length; return p.f.every(f => f && Array.isArray(f.c) && f.c.length === n && f.c.every(v => Number.isInteger(v) && v >= 0 && v < 1000 || typeof v === "boolean")) && (p.r == null || p.r === "" || ROOFS.some(r => r[0] === p.r)) && (p.k == null || Object.hasOwn(HOUSES, p.k)) && (p.g == null || Array.isArray(p.g) && p.g.length === n && p.g.every(t => !t || Object.hasOwn(GARDEN, t)));
}

// ---- making plans
export const emptyLot = (w, d) => ({ W: w * PER, D: d * PER, f: [{ c: Array(w * d * PER * PER).fill(0) }], r: "side", g: Array(w * d * PER * PER).fill("l"), own: 1 });
export const built = p => p.f[0].c.some(Boolean);
// an outline to start from, set back from the street with ground about it where there's room
export function mask(name, [W, D]) {
  const full = name === "full", w = full || W < 8 ? W : Math.min(W - 2, 12), front = full || D < 8 ? 0 : 2, d = full ? D : Math.max(3, Math.min(D - front - (D < 8 ? 1 : 2), D < 12 ? 7 : 9)), x0 = Math.floor((W - w) / 2), z0 = D - front - d, t = w > 7 && d > 6 ? 3 : 2, r = w < 8 || d < 7 ? 1 : 2, out = [];
  for (let Z = 0; Z < D; Z++) for (let X = 0; X < W; X++) { const x = X - x0, z = Z - z0; out.push(+(x >= 0 && z >= 0 && x < w && z < d && (
    name === "ell" ? z >= d - t || x < t : name === "tee" ? z >= d - t || Math.abs(x - (w - 1) / 2) < t / 2 + (w % 2 === t % 2 ? 0 : 0.5)
    : name === "u" ? z < t || x < r || x >= w - r : name === "court" ? x < r || z < r || x >= w - r || z >= d - r : true))); }
  return out;
}
const base = {};
// the plan a building of this kind is taken to have before anyone draws one
export function defaultPlan(kind, level = 1) {
  const k = kind + level; if (base[k]) return base[k]; const [W, D] = dims(kind), u = USUAL[kind], c = Array.from({ length: W * D }, (_, i) => { const x = i % W, z = Math.floor(i / W); return +(x >= u[0] && z >= u[1] && x < u[2] && z < u[3]); });
  return base[k] = { f: Array.from({ length: kind === "house" ? Math.min(4, level) : FLOORS[kind] }, () => ({ c })), r: kind === "house" ? ["", "side", "front", "front", "flat", "side"][level] : { townhall: "hip", factory: "hip", market: "front" }[kind] || "side" };
}
// the same plan with its lot written down, so it can be drawn on
export const asLot = (kind, p) => { if (p.W) return p; const [W, D] = dims(kind, p); return tidy({ ...copy(p), W, D, g: p.g ? p.g.slice() : Array(W * D).fill("l") }); };
// a garden to go with the house. It's kept up to date until somebody draws one of their own.
export function planted(p0) {
  const p = copy(p0), { W, D } = p, c = p.f[0].c, g = p.g = c.map(id => id ? "" : "l"), _u = delete p.u, set = (x, z, t) => { if (x >= 0 && z >= 0 && x < W && z < D && !c[z * W + x]) g[z * W + x] = t; }; p.own = 1; if (!built(p)) return p;
  if (W > 5 || D > 5) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (!z || !x || x === W - 1) set(x, z, "h");
  let back = 0; while (back < D && !c.slice(back * W, back * W + W).some(Boolean)) back++;
  if (back > 3) { for (let z = 1; z < Math.min(back - 1, 5); z++) for (let x = 1; x < Math.floor(W / 2); x++) if (z % 3) set(x, z, "v"); for (let z = 2; z < back - 1; z += 3) for (let x = Math.floor(W / 2) + 2; x < W - 1; x += 3) set(x, z, "t"); }
  const door = [...edges("house", p, 0).values()].find(w => w.s === "door" && !w.v && w.b); if (door) for (let z = door.z; z < D; z++) { set(door.x, z, "w"); if (z < D - 1 && z - door.z < 2) for (const s of [-1, 1]) set(door.x + s, z, "f"); }
  // a door in a side or back wall: a flagged path round to the street, through whatever was planted in its way
  if (!door) { const w = wayOut("house", p, undefined, () => true); if (w?.way) for (const i of w.way) g[i] = "w"; }
  return p;
}

// ---- what a plan is good for
const seen = new WeakMap();
// how much a house has to recommend it beyond its rooms: the garden (how much of it is more than bare lawn, and how many kinds of thing are in it) and the shape of the house (wings and corners, upper floors set back). From 0.7 for a plain box on a bare lawn to 2 for a house somebody has taken trouble over
export function charm(p) {
  if (!p?.f?.length || !p.W) return 1; const c = p.f[0].c, W = p.W, g = p.g || []; let open = 0, made = 0, cells = 0, x0 = 99, x1 = -1, z0 = 99, z1 = -1; const kinds = new Set();
  c.forEach((v, i) => { if (v) { cells++; const x = i % W, z = Math.floor(i / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } else { open++; const t = g[i]; if (t && t !== "l") { made++; kinds.add(t === "g" ? "h" : t); } } });
  if (!cells) return 1; const land = open ? Math.min(1, made / open * 1.6) * 0.5 + Math.min(1, kinds.size / 5) * 0.5 : 0, box = (x1 - x0 + 1) * (z1 - z0 + 1), notch = Math.min(1, (1 - cells / box) * 3), tops = p.f.slice(1).some(f => { const n = f.c.reduce((n, v) => n + (v ? 1 : 0), 0); return n > 0 && n < cells; }) ? 0.4 : 0, shape = Math.min(1, notch + tops);
  return 0.7 + 0.8 * land + 0.5 * shape;
}
export function stats(p) {
  let s = seen.get(p); if (s) return s; s = { cells: 0, ground: 0 }; p.f.forEach((f, F) => f.c.forEach(v => { if (v) { s.cells++; if (!F) s.ground++; } }));
  const g = {}; for (const t of p.g || []) if (t) g[t] = (g[t] || 0) + 1; s.veg = g.v || 0; s.open = (p.g || []).filter(Boolean).length; s.green = Math.min(6, (g.t || 0) * 0.7 + (g.f || 0) * 0.35 + (g.o || 0) * 0.25 + (g.h || 0) * 0.04 + (g.l || 0) * 0.02); seen.set(p, s); return s;
}
const PEOPLE = [0, 0.25, 0.2, 0.2, 0.225, 0.325];          // to a square of floor, by the standing of the house
export const sleeps = (p, level) => Math.max(1, Math.round(stats(p).cells * PEOPLE[level] * typeOf(p).people));
export const size = (kind, p) => kind === "garden" ? Math.max(0.3, stats(p).open / 40) : stats(p).cells / stats(defaultPlan(kind)).cells;      // (a garden is measured by what is planted)
// the street door, and the way from it: [the square it opens onto, the shortest way over walkable ground off the lot, or null if there is none]. `out` says whether the ground just over the edge can be walked on (left out, any edge will do)
const PASS = { l: 1, a: 1, w: 1, f: 1, v: 1, g: 1 };
export function wayOut(kind, p, out = () => true, pass = t => !t || !!PASS[t]) {
  if (!p.W || !built(p)) return null; const { W, D } = p, c = p.f[0].c, door = [...edges(kind, p, 0).values()].find(w => w.s === "door"); if (!door) return null;
  const x0 = door.v && !door.a ? door.x : door.v ? door.x - 1 : door.x, z0 = door.v ? door.z : door.b ? door.z : door.z - 1, on = (x, z) => x >= 0 && z >= 0 && x < W && z < D; if (!on(x0, z0)) return { at: null, way: out(x0, z0) ? [] : null };
  const ok = i => !c[i] && pass(p.g?.[i]), i0 = z0 * W + x0; if (!ok(i0)) return { at: i0, way: null }; const from = new Map([[i0, -1]]), q = [i0]; let end = -1, edge = -1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, z = Math.floor(i / W); if (z === D - 1 && out(x, D)) { end = i; break; } if (edge < 0 && (!x && out(-1, z) || x === W - 1 && out(W, z) || !z && out(x, -1))) edge = i; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const n = (z + b) * W + x + a; if (on(x + a, z + b) && !from.has(n) && ok(n)) { from.set(n, i); q.push(n); } } }
  if (end < 0) end = edge; if (end < 0) return { at: i0, way: null }; const way = []; for (let i = end; i >= 0; i = from.get(i)) way.unshift(i); return { at: i0, way };
}
export function shutIn(kind, p, out) {
  const w = wayOut(kind, p, out); if (!w || w.way) return ""; const t = w.at == null ? "x" : p.g?.[w.at];
  return t === "x" ? "The door opens straight onto the building next door. Move the entrance." : PASS[t] || !t ? "There is no way from the door to the street. Hang a gate in the hedge or clear a path." : `The door opens onto ${{ h: "a hedge", t: "a tree", o: "the pond", s: "a table" }[t] || "something in the way"}. Clear it${t === "h" ? ", hang a gate there" : ""} or move the entrance.`;
}
export function wrong(kind, p, age, out) {
  if (kind === "garden") { const g = {}; for (const t of p.g || []) if (t) g[t] = (g[t] || 0) + 1; const n = Object.values(g).reduce((a, b) => a + b, 0); return n < 12 ? "A public garden wants a dozen squares laid out at least: lawn, gravel walks, flowers, trees, a pond." : !(g.t || g.f || g.o) ? "Lawn and gravel alone are no garden: plant flowers or a tree, or dig a pond." : stats(p).ground > n ? "More building than garden." : ""; }
  const s = stats(p), T = kind === "house" ? typeOf(p) : null; if (!s.ground) return "There's no building on it yet."; if (p.f.length > MAX_FLOORS[age]) return `Nobody can build higher than ${MAX_FLOORS[age]} storeys yet.`;
  if (kind === "house" && p.f.length >= 4) { let x0 = 99, x1 = -1, z0 = 99, z1 = -1; p.f[0].c.forEach((v, i) => { if (v) { const x = i % p.W, z = Math.floor(i / p.W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }); const need = Math.ceil(p.f.length * 0.6); if (Math.min(x1 - x0, z1 - z0) + 1 < need) return `A house of ${p.f.length} storeys needs a broader footing: ${need} squares each way at least.`; }
  if (T?.floors && p.f.length > T.floors) return `A ${T.name.toLowerCase()} has ${T.floors > 1 ? T.floors + " storeys" : "one storey"} at most.`; if (T && T.age > age) return "Not in this age."; if (T?.garden && s.open < s.ground) return "A villa needs more garden."; { const least = LEAST[kind] || 4, all = p.f.reduce((n, f) => n + f.c.reduce((a, c) => a + (c ? 1 : 0), 0), 0); if (p.f.length > 1 ? all < least || s.ground < Math.max(2, Math.ceil(least / 3)) : s.ground < least) return "The building is too small for that."; }      // (rooms upstairs count: a tall building may stand on a small footing) return "";
  return shutIn(kind, p, out);
}
// building new squares, pulling some down, refitting the rest for another use
export function planCost(kind, level, price, from, to) {
  if (kind === "garden") { let n = 0, g = 0; (to.g || []).forEach((t, i) => { if (t && (!from.f.length || !from.g?.[i])) n++; if (t && t !== from.g?.[i]) g += GARDEN[t].cost; }); return Math.round(n * price * 0.85 / 40 + g + stats(to).cells * 12); }
  const T = kind === "house" ? typeOf(to) : null, unit = price * (T ? level * T.cost : 1) * 0.85 / stats(defaultPlan(kind, level)).cells; let c = 0;
  for (let F = 0; F < Math.max(from.f.length, to.f.length); F++) { const a = from.f[F]?.c, b = to.f[F]?.c, n = (a || b).length; for (let i = 0; i < n; i++) c += !a?.[i] && b?.[i] ? 1 : a?.[i] && !b?.[i] ? 0.12 : 0; }
  if (from.f.length && from.r !== to.r) c += stats(to).ground * 0.3; if (T && from.f.length && typeOf(from) !== T) c += stats(to).cells * 0.35;
  let g = 0; (to.g || []).forEach((t, i) => { if (t && t !== from.g?.[i]) g += GARDEN[t].cost; });
  const lots = T ? Math.max(1, to.W * to.D / (PER * PER)) : 1;      // a house over several lots is a great house: every lot past the first more than doubles the builder's bill
  return Math.round(c * unit * (1 + 1.6 * (lots - 1)) + g);
}
export const landPrice = p => 15 * p.W * p.D / (PER * PER);

// ---- drawing. Every change gives back a new plan, so undoing is only a matter of keeping the old one.
const copy = p => ({ ...p, f: p.f.map(f => ({ c: f.c.slice() })), ...(p.g ? { g: p.g.slice() } : {}), ...(p.u ? { u: p.u.slice() } : {}) });
function tidy(p) {                                          // nothing stands on air, and nothing grows indoors
  for (let F = 1; F < p.f.length; F++) p.f[F].c = p.f[F].c.map((v, i) => p.f[F - 1].c[i] ? v : 0); while (p.f.length > 1 && !p.f.at(-1).c.some(Boolean)) p.f.pop();
  if (p.g) p.g = p.g.map((t, i) => p.f[0].c[i] ? "" : t || (p.W ? "l" : "")); return p;
}
const over = (p, x0, z0, x1, z1, f) => { const { W, D } = p; for (let z = Math.max(0, Math.min(z0, z1)); z <= Math.min(D - 1, Math.max(z0, z1)); z++) for (let x = Math.max(0, Math.min(x0, x1)); x <= Math.min(W - 1, Math.max(x0, x1)); x++) f(z * W + x); };
const settle = (p, was) => was.own ? planted(tidy(p)) : tidy(p);
const GROUND = ["l", "a", "w", "f", "v"];
export function drawGarden(p0, a, b, t) { const p = copy(p0), one = a[0] === b[0] && a[1] === b[1]; delete p.own; over(p, ...a, ...b, i => { const was = p.g[i]; p.f[0].c[i] = 0;
    // a gate remembers the ground it was set on (p.u), and that ground stays under it: a gate lays nothing of its own
    // ground laid over a gate goes under it, and the gate stays; the gate tool on a single gate takes it away again and leaves its ground
    if (was === "g" && GROUND.includes(t)) { p.u ||= Array(p.g.length).fill(""); p.u[i] = t; return; }
    if (was === "g" && t === "g" && one) { p.g[i] = p.u?.[i] || "l"; if (p.u) p.u[i] = ""; return; }
    if (t === "g") { if (was !== "g") { p.u ||= Array(p.g.length).fill(""); p.u[i] = !was || was === "h" || was === "t" || was === "o" ? "l" : was; } } else if (p.u) p.u[i] = "";
    p.g[i] = t; }); return tidy(p); }
export function drawHouse(p0, a, b) { const p = copy(p0); over(p, ...a, ...b, i => p.f.forEach(f => { f.c[i] = 1; })); return settle(p, p0); }
export function clearHouse(p0, a, b) { const p = copy(p0); over(p, ...a, ...b, i => p.f.forEach(f => { f.c[i] = 0; })); return settle(p, p0); }
// one storey more, or less, on part of the building
export function step(p0, a, b, up, max) {
  const p = copy(p0), high = i => { let n = 0; while (p.f[n]?.c[i]) n++; return n; };
  over(p, ...a, ...b, i => { const n = high(i); if (!n) return; if (!up) { if (n > 1) p.f[n - 1].c[i] = 0; return; } if (n >= max) return; if (!p.f[n]) p.f.push({ c: Array(p.W * p.D).fill(0) }); p.f[n].c[i] = 1; }); return tidy(p);
}
export function outline(p0, m) { const p = copy(p0); p.f = p.f.map(() => ({ c: m.slice() })); return settle(p, p0); }
export function addFloor(p0) { const p = copy(p0); p.f.push({ c: p.f.at(-1).c.slice() }); return p; }
export function dropFloor(p0) { const p = copy(p0); if (p.f.length > 1) p.f.pop(); return p; }
// another plot of ground let into a plan: a tile's width of squares put in after line `at` (along the front if axis is 0, front to back if it is 1), the building carried on through them, or lawn, or nothing
function letIn(p, axis, at, fill) {
  const { W, D } = p, W2 = axis ? W : W + PER, D2 = axis ? D + PER : D, line = n => n <= at ? n : n <= at + PER ? -1 : n - PER;
  const grow = (a, gap) => Array.from({ length: W2 * D2 }, (_, i) => { const x = i % W2, z = Math.floor(i / W2), n = line(axis ? z : x); return n < 0 ? gap(axis ? x : z) : a[axis ? n * W + x : z * W + n]; });
  const src = (a, q) => a[axis ? at * W + q : q * W + at], q = { ...p, W: W2, D: D2, f: p.f.map(f => ({ c: grow(f.c, n => fill === "more" ? src(f.c, n) : 0) })), g: grow(p.g, n => { if (fill === "none") return ""; if (fill === "lawn") return "l"; const t = src(p.g, n); return t === "t" ? "l" : t === "g" ? "h" : t; }), ...(p.u ? { u: grow(p.u, () => "") } : {}) };
  if (p.e) { const m = /^([hv]?)(-?\d+),(-?\d+)$/.exec(p.e); if (m) { const on = +m[axis ? 3 : 2], to = on > at ? on + PER : on; q.e = (m[1] || "h") + (axis ? m[2] + "," + to : to + "," + m[3]); } } return q;
}
// the plan with one more row of plots on a side (0 right, 1 left, 2 behind), and the old one on the same squares to price it against
export function widen(kind, p, side, age) {
  const axis = side === 2 ? 1 : 0, n = axis ? p.D : p.W, m = axis ? p.W : p.D, sum = Array.from({ length: n }, (_, a) => { let s = 0; for (let b = 0; b < m; b++) { const i = axis ? a * p.W + b : b * p.W + a; for (const f of p.f) s += f.c[i] ? 1 : 0; } return s; }), on = sum.map((s, i) => s ? i : -1).filter(i => i >= 0), mid = on.length ? (on[0] + on.at(-1)) / 2 : (n - 1) / 2; let at = 0, best = -1e9; sum.forEach((s, i) => { const v = s * 10 - Math.abs(i - mid); if (v > best) { best = v; at = i; } });
  const to = letIn(p, axis, at, "more"), full = p.own ? planted(tidy(to)) : tidy(to); if (!wrong(kind, full, age)) return { plan: full, from: letIn(p, axis, at, "none"), built: true };
  const edge = side === 0 ? n - 1 : -1; return { plan: tidy(letIn(p, axis, edge, "lawn")), from: letIn(p, axis, edge, "none"), built: false };
}
export const withRoof = (p, r) => ({ ...p, r });
// the street door moved to the front wall of the building in the column clicked (it always faces the street)
export function withDoor(p0, x, z) { const p = moveDoor(p0, x, z); return p !== p0 && p0.own ? planted(tidy(p)) : p; }
function moveDoor(p0, x, z) {
  const p = copy(p0), W = p.W, D = p.D, c = p.f[0].c, at = (a, b) => a >= 0 && a < W && b >= 0 && b < D && !!c[b * W + a], was = p.e ? (/^[hv]/.test(p.e) ? p.e : "h" + p.e) : "";
  // open ground beside a wall: the door goes in the wall that looks onto it (in front first, then either side, then behind); a second click moves it round to the next
  if (!at(x, z)) { const opts = [at(x, z - 1) && "h" + x + "," + z, at(x + 1, z) && "v" + (x + 1) + "," + z, at(x - 1, z) && "v" + x + "," + z, at(x, z + 1) && "h" + x + "," + (z + 1)].filter(Boolean); if (opts.length) { p.e = opts[(opts.indexOf(was) + 1) % opts.length]; return p; } }
  // a square of the building itself: one of its own outside walls, the front first
  else { const opts = [!at(x, z + 1) && "h" + x + "," + (z + 1), !at(x - 1, z) && "v" + x + "," + z, !at(x + 1, z) && "v" + (x + 1) + "," + z, !at(x, z - 1) && "h" + x + "," + z].filter(Boolean); if (opts.length) { p.e = opts[(opts.indexOf(was) + 1) % opts.length]; return p; } }
  let zz = z; if (!at(x, zz)) { while (zz >= 0 && !at(x, zz)) zz--; if (zz < 0) return p0; } while (at(x, zz + 1)) zz++; p.e = "h" + x + "," + (zz + 1); return p; }
export const withType = (p, k) => ({ ...p, k });

// the outside walls of a floor, and what's in them
const walls = new WeakMap();
export function edges(kind, p, F) {
  const f = p.f[F], key = F ? 1 : 0, had = walls.get(f); if (had?.key === key) return had.m;
  const [W, D] = dims(kind, p), at = (x, z) => x < 0 || z < 0 || x >= W || z >= D ? 0 : f.c[z * W + x] ? 1 : 0, m = new Map(); let best = null;
  for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) for (const v of [0, 1]) {      // v: a wall running back from the street, on the left of a square; else one across its back
    if (v ? z >= D : x >= W) continue; const a = at(x, z), b = v ? at(x - 1, z) : at(x, z - 1); if (a === b) continue; const k = (v ? "v" : "h") + x + "," + z; m.set(k, { v, x, z, a, b, s: (v ? z : x) % PER % 2 === 0 ? "win" : "wall" });
    if (!F && !v && b) { const s = z * 10 - Math.abs(x - (W - 1) / 2); if (!best || s > best.s) best = { s, k }; }      // the front door: in the foremost wall, as near the middle as may be
  }
  if (!F && p.e) { const k = /^[hv]/.test(p.e) ? p.e : "h" + p.e; if (m.has(k)) best = { k }; }                 // (or where its owner has said it is to be)
  if (best) m.get(best.k).s = "door"; walls.set(f, { key, m }); return m;
}
// a whole lot at one go: an outline on it, so many storeys, a roof, a garden
export function ready(w, d, name, floors = 1, roof = "side", k) { let p = outline(emptyLot(w, d), mask(name, [w * PER, d * PER])); while (p.f.length < floors) p = addFloor(p); p = withRoof(p, roof); return k ? withType(p, k) : p; }
// what a type looks like on a lot of its own, for its picture
export const sample = (kind, k) => k ? ready(...{ mud: [1, 1, "block", 1, "side"], cottage: [1, 1, "block", 1, "side"], house: [1, 1, "block", 2, "side"], shop: [1, 1, "full", 3, "front"], lodging: [1, 1, "full", 4, "side"], villa: [2, 2, "block", 2, "hip"], terrace: [1, 1, "full", 3, "side"] }[k], k) : defaultPlan(kind);

// where the street door of a building is, in its own space: [along the front, out from the middle, which way it looks (0 to the street, a quarter turn either way for a side wall)], metres. Null if it has none we know.
const doors = new WeakMap();
export function doorOf(o) {
  const p = o.plan || (o.kind === "house" ? defaultPlan("house", Math.min(5, Math.max(1, o.look?.front || o.level || 1))) : null); if (!p || !CAN_PLAN[o.kind]) return null; if (doors.has(p)) return doors.get(p);
  const [W, D] = dims(o.kind, p); let d = null; for (const w of edges(o.kind, p, 0).values()) if (w.s === "door") d = w.v ? [(w.x - W / 2) * CELL, (w.z + 0.5 - D / 2) * CELL, w.a ? -Math.PI / 2 : Math.PI / 2] : [(w.x + 0.5 - W / 2) * CELL, (w.z - D / 2) * CELL, w.b ? 0 : Math.PI]; doors.set(p, d); return d;
}
