// A town as a file: written out for safe keeping or for a friend, and read back in. What comes out of a file was made who knows where, so it
// is looked over before the game touches it: the right shape, sensible sizes, numbers that are numbers, and no markup in any of its words.
export const fileName = t => `1683 ${String(t.name || "town").replace(/[^\p{L}\p{N} '-]/gu, "").trim() || "town"} ${t.year}.town`;
export function download(town) {
  const u = URL.createObjectURL(new Blob([JSON.stringify({ game: "1683", v: 1, town })], { type: "application/json" })), a = Object.assign(document.createElement("a"), { href: u, download: fileName(town) }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
}
const clean = (v, depth = 0) => {
  if (depth > 14) throw new Error("deep"); if (typeof v === "string") return v.slice(0, 4000).replace(/[<>]/g, ""); if (typeof v === "number") return Number.isFinite(v) ? v : 0; if (Array.isArray(v)) return v.map(x => clean(x, depth + 1));
  if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) if (k !== "__proto__" && k !== "constructor" && k !== "prototype") o[k.replace(/[<>"]/g, "")] = clean(v[k], depth + 1); return o; } return v ?? null;
};
// the text of a file in, a town out; throws a plain sentence if it isn't one
export function read(text, kinds) {
  let d; try { d = JSON.parse(text); } catch { throw new Error("That file isn't a town. A town's file is made with Save to a file, and ends in .town."); }
  if (d?.game !== "1683" || !d.town) throw new Error("That file isn't a 1683 town."); if (d.v > 1) throw new Error("That town was saved by a newer version of the game. Update this one first.");
  const t = clean(d.town), bad = () => { throw new Error("That file is damaged: part of the town is missing."); }, num = k => typeof t[k] === "number";
  if (!["seed", "year", "season", "gold", "food", "wood", "goods", "pop"].every(num) || !Array.isArray(t.b) || !Array.isArray(t.grid) || !Array.isArray(t.trees)) bad();
  const n = Math.round(Math.sqrt(t.grid.length)); if (!(n === 176 || n >= 40 && n <= 88) || n * n !== t.grid.length || t.trees.length !== t.grid.length || t.year < 1683 || t.year > 1900) bad();
  for (const o of t.b) if (!o || !kinds[o.kind] || !Number.isInteger(o.i) || !Number.isInteger(o.j) || !(o.w > 0 && o.d > 0) || o.i < 0 || o.j < 0 || o.i + o.w > n || o.j + o.d > n) bad();
  if (t.arms && typeof t.arms === "object") for (const k in t.arms) if (typeof t.arms[k] === "string") t.arms[k] = t.arms[k].replace(/["'&]/g, "");
  t.name = String(t.name || "The town").slice(0, 26); t.over = false; return t;
}
