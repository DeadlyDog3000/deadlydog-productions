// A town as a file: written out for safe keeping or for a friend, and read back in. What comes out of a file was made who knows where, so it
// is looked over before the game touches it: the right shape, sensible sizes, numbers that are numbers, and no markup in any of its words.
import { PETITIONS, EXTRAS, goodLook } from "./sim.js";        // (first: the others lean on it)
import { NATURES } from "./character.js";
import { goodPlan } from "./plan.js";
import { JOBS } from "./country.js";
import { GOODS } from "./rails.js";
import { PLEDGES } from "./votes.js";
export const fileName = t => `1683 ${String(t.name || "town").replace(/[^\p{L}\p{N} '-]/gu, "").trim() || "town"} ${t.year}.town`;
export function download(town) {
  const u = URL.createObjectURL(new Blob([JSON.stringify({ game: "1683", v: 1, town })], { type: "application/json" })), a = Object.assign(document.createElement("a"), { href: u, download: fileName(town) }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
}
export const clean = (v, depth = 0) => {
  if (depth > 14) throw new Error("deep"); if (typeof v === "string") return v.slice(0, 4000).replace(/[<>]/g, ""); if (typeof v === "number") return Number.isFinite(v) ? v : 0; if (Array.isArray(v)) return v.map(x => clean(x, depth + 1));
  if (v && typeof v === "object") { const o = {}; for (const k0 of Object.keys(v)) { const k = k0.replace(/[<>"]/g, ""); if (k !== "__proto__" && k !== "constructor" && k !== "prototype") o[k] = clean(v[k0], depth + 1); } return o; } return v ?? null;
};
// the text of a file in, a town out; throws a plain sentence if it isn't one
// live: the town comes from a friend it is being played with, so what is under way in it (a petition at the door, its end) is kept
export function read(text, kinds, live) {
  let d; try { d = JSON.parse(text); } catch { throw new Error("That file isn't a town. A town's file is made with Save to a file, and ends in .town."); }
  if (d?.game !== "1683" || !d.town) throw new Error("That file isn't a 1683 town."); if (d.v > 1) throw new Error("That town was saved by a newer version of the game. Update this one first.");
  const t = clean(d.town), bad = () => { throw new Error("That file is damaged: part of the town is missing."); }, num = k => typeof t[k] === "number";
  if (!["seed", "year", "season", "gold", "food", "wood", "goods", "pop"].every(num) || !Array.isArray(t.b) || !Array.isArray(t.grid) || !Array.isArray(t.trees)) bad();
  const n = Math.round(Math.sqrt(t.grid.length)); if (!(n === 176 || n >= 40 && n <= 88) || n * n !== t.grid.length || t.trees.length !== t.grid.length || t.year < 1683 || t.year > 1900) bad();
  for (const o of t.b) if (!o || !Object.hasOwn(kinds, o.kind) || !Number.isInteger(o.i) || !Number.isInteger(o.j) || !(o.w > 0 && o.d > 0) || o.i < 0 || o.j < 0 || o.i + o.w > n || o.j + o.d > n) bad();
  for (const o of t.b) {
    if (o.plan != null && !goodPlan(o.plan, true)) bad(); if (o.kind === "lot" && !o.plan?.W) bad(); if (o.look == null) continue; if (typeof o.look !== "object") { delete o.look; continue; }
    for (const k of ["wall", "roof", "trim", "front", "hand"]) if (k in o.look && (o.look[k] === null || !goodLook(k, o.look[k]))) delete o.look[k]; if (o.look.extras) for (const k in o.look.extras) if (!Object.hasOwn(EXTRAS, k)) delete o.look.extras[k];
  }
  if (t.arms && typeof t.arms === "object") for (const k in t.arms) if (typeof t.arms[k] === "string") t.arms[k] = t.arms[k].replace(/["'&]/g, "");
  // anything the town has taken on since that does not look right is left out, and the town begins it again
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), nums = (o, ...k) => !!o && typeof o === "object" && k.every(q => typeof o[q] === "number"), vow = p => nums(p, "n", "from") && own(PLEDGES, p.k) && typeof p.t === "string" && typeof p.d === "string";
  t.seed = Math.round(t.seed); t.year = Math.round(t.year); if (!own(NATURES, t.nature)) { delete t.nature; delete t.natureAt; delete t.strike; } if (!nums(t.job, "n", "by", "pay") || !own(JOBS, t.job.k) || typeof t.job.t !== "string") delete t.job; if (!live || !nums(t.ask, "k") || !PETITIONS[t.ask.k] || typeof t.ask.yes !== "object") delete t.ask;
  if (!Array.isArray(t.villages) || t.villages.length !== 4 || !t.villages.every(v => nums(v, "joined") && typeof v.name === "string")) delete t.villages;
  if (!Array.isArray(t.families?.list) || !t.families.list.every(f => nums(f, "w", "since") && typeof f.s === "string" && Array.isArray(f.ids) && Array.isArray(f.ev) && f.ev.every(e => Array.isArray(e) && typeof e[1] === "string"))) delete t.families;
  if (!Array.isArray(t.lines) || !t.lines.every(l => nums(l, "km", "laid", "open") && l.km > 0 && own(GOODS, l.k) && typeof l.n === "string")) delete t.lines;
  if (!nums(t.vote, "next")) delete t.vote; else { if (!vow(t.vote.pr)) t.vote.pr = null; if (!Array.isArray(t.vote.offer) || !t.vote.offer.every(vow)) t.vote.offer = null; }
  if (t.paved && !(Array.isArray(t.paved) && t.paved.every(Number.isInteger))) delete t.paved;
  t.name = String(t.name || "The town").slice(0, 26); t.over = live && typeof t.over === "string" ? t.over : false; return t;
}
