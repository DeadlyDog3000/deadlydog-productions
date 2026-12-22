// The country round the town: villages that may be brought under its council, and the work the crown wants done.
// They are what a town grows into once its own streets are full: corn, timber, customers, and something to be getting on with. Nothing here draws.
import { TURNS, KINDS } from "./sim.js";
import { moreBuyers } from "./rails.js";

const mostlyPaved = s => { const q = s.townStreets(); return q.length > 0 && q.filter(k => s.paved.has(k)).length >= q.length * 0.9; };
const num = v => Math.round(v).toLocaleString("en-GB"), up = (s, k) => s.b.some(o => o.kind === k && !o.draft && !o.rise);
const NAMES = {
  hre: ["Lindau", "Hohenried", "Webersdorf", "Altmark"], brandenburg: ["Kiefernhagen", "Wustrow", "Weberswalde", "Altlandsberg"], austria: ["Moosbrunn", "Hochleiten", "Webern", "Marchtal"], swiss: ["Erlen", "Hochwald", "Webikon", "Altmatt"],
  england: ["Long Barley", "Ashwood", "Weaverham", "Market Sutton"], scotland: ["Auchterlea", "Glenfirth", "Wabster's Brae", "Kirkton"], france: ["Belleblé", "Hautbois", "Tisserey", "Le Marché-Neuf"], dutch: ["Korendijk", "Houtwijk", "Weversloot", "Oudemarkt"],
  sweden: ["Åkerby", "Skogstorp", "Vävarboda", "Gammelköping"], denmark: ["Kornerup", "Skovby", "Væverslev", "Gammelkøb"], spain: ["Los Trigales", "Robledo", "Tejeda", "Mercadal"], portugal: ["Trigueira", "Carvalhal", "Tecelões", "Feira Velha"],
  poland: ["Zbożowa", "Lipowy Las", "Tkaczew", "Stary Targ"], venice: ["Granara", "Roverè", "Tessera", "Mercato Vecchio"], russia: ["Khlebnoye", "Borovoye", "Tkachevo", "Stary Torg"], ottoman: ["Buğdaylı", "Ormanköy", "Dokumacı", "Eskipazar"],
};
// the four of them: what they are, when they would join, what they ask for first, and what a year of them is worth
export const VILLAGES = [
  { t: "a corn village", age: 2, pop: 700, people: 260, cost: 2000, want: "a market and a school", ok: s => up(s, "market") && up(s, "school"), corn: 900, demand: 0.3, gives: "corn every harvest, and buys what the town makes" },
  { t: "a woodland village", age: 2, pop: 1100, people: 340, cost: 3500, want: "an infirmary", ok: s => up(s, "infirmary"), wood: 700, demand: 0.3, gives: "timber all year, and buys what the town makes" },
  { t: "a village of weavers", age: 3, pop: 1500, people: 520, cost: 7000, want: "an engine house and a watch house", ok: s => up(s, "firehouse") && up(s, "watch"), goods: 260, demand: 0.4, gives: "cloth all year, and buys what the town makes" },
  { t: "a small market town", age: 3, pop: 2100, people: 900, cost: 15000, want: "a wonder and paved streets", ok: s => (!!s.works?.paving || mostlyPaved(s)) && s.b.some(o => KINDS[o.kind].wonder && !o.rise && !o.draft), corn: 1500, demand: 0.6, gives: "corn every harvest, and a second market to sell in" },
];
export const joined = s => (s.villages || []).filter(v => v.joined);
const loyal = (s, v) => v.joined && !(v.sulk > s.clock);
// how much more the country round about will buy than the town alone can sell to
export const demand = s => 1 + moreBuyers(s) + (s.villages || []).reduce((a, v, k) => a + (loyal(s, v) ? VILLAGES[k].demand : 0), 0);
export const villageCost = k => VILLAGES[k].cost;
export function villageWhy(s, k) {
  const V = VILLAGES[k], v = s.villages?.[k]; if (!v) return "Not yet."; if (v.joined) return "It belongs to the town."; if (s.age < V.age || s.pop < V.pop) return `They will listen to a town of ${num(V.pop)} people.`;
  if (!V.ok(s)) return `They want to see ${V.want} in the town first.`; if (s.mood < 45) return "They have heard how people here complain, and will wait."; if (s.gold < 0) return "They will not join a town in debt."; return s.canPay(V.cost) ? null : "The bankers won't lend so much.";
}
export function joinVillage(s, k) {
  if (s.over || villageWhy(s, k)) return false; const V = VILLAGES[k], v = s.villages[k]; s.gold -= V.cost; s.book("building", -V.cost); v.joined = s.clock; s.moodShock += 5; s.dirty = true;
  s.say(`${v.name} joins the town`, `The elders put their marks to it at noon, and there was beer in the road till dark. ${v.name} sends ${V.gives}.`, "good"); s.on("village", { k }); return true;
}
// a new village is heard of when the town is big enough to be worth talking to
export function countryYear(s, R) {
  if (s.city) return; if (!s.villages && s.age >= 2 && s.pop >= 400) { const l = NAMES[s.nation] || NAMES.hre; s.villages = l.map(name => ({ name, joined: 0, told: 0 })); }
  for (const [k, v] of (s.villages || []).entries()) { const V = VILLAGES[k]; if (!v.told && s.age >= V.age && s.pop >= V.pop) { v.told = 1; s.say(`A word from ${v.name}`, `${v.name} is ${V.t} an hour's walk off, and its elders are asking whether they would do better under the town's council. They would want to see ${V.want}, and it would cost ${num(V.cost)} thalers to settle. The town's page (T) has it.`, "good"); break; } }
  // the crown's work: kept or not
  const j = s.job; if (j) { const now = JOBS[j.k].at(s, j); if (now >= j.n) { s.gold += j.pay; s.book("events", j.pay); s.jobsDone = (s.jobsDone || 0) + 1; s.jobAt = s.clock; s.job = null; s.moodShock += 5; s.say("The crown is well served", `${j.t}: done, and inside the time. The crown pays ${num(j.pay)} thalers, and the letter is hung in the council room.`, "good"); s.on("job", { done: 1 }); }
    else if (s.clock >= j.by) { s.jobAt = s.clock; s.job = null; s.moodShock -= 3; s.say("The crown is disappointed", `${j.t}: the time is up and it was not done. Nothing is paid, and the next commission will be some years coming.`, "bad"); } }
}
// what the villages send in, turn by turn
export function countryDay(s, harvest) {
  const j = s.job; if (j?.k === "goods") j.got = (j.got || 0) + (s.madeGoods || 0);
  for (const [k, v] of (s.villages || []).entries()) { if (!loyal(s, v)) continue; const V = VILLAGES[k], g = 1 + (s.age - V.age) * 0.25; if (harvest && V.corn) s.food += V.corn * g * Math.min(1.2, s.harvestWas ?? 1); if (V.wood) s.wood += V.wood * g / TURNS; if (V.goods) s.goods += V.goods * g / TURNS; }
}

// ---- the crown's commissions: a large thing to be done by a day named, one at a time
const r100 = v => Math.max(100, Math.round(v / 100) * 100);
export const JOBS = {
  people: { at: s => Math.floor(s.pop), make: s => { const n = Math.ceil((s.pop * 1.18 + 60) / 50) * 50; return { n, yrs: 8, pay: r100(s.pop * 3.2), t: `${num(n)} people in the town`, s: `The crown is settling the province and wants its towns fuller. It asks for ${num(n)} people living here within eight years: more houses, or taller ones, and work and bread for whoever comes.` }; } },
  goods: { at: (s, j) => Math.floor(j.got || 0), when: s => (s.madeAvg || 0) > 25, make: s => { const n = r100(s.madeAvg * TURNS * 5 * 1.2); return { n, yrs: 5, pay: r100(n * 1.6), t: `${num(n)} goods made`, s: `Tents, boots, barrels and buttons: the army needs all of it. The crown asks the town's workshops for ${num(n)} goods in five years, more than they make now. They may still be sold wherever they fetch most.` }; } },
  soldiers: { at: s => s.troops, when: s => s.barracks() > 0 && JOBS.soldiers.make(s).n <= s.pop * 0.19, make: s => { const n = Math.ceil((Math.max(s.troops, s.pop * 0.025) * 1.5 + 10) / 10) * 10; return { n, yrs: 4, pay: r100((n - s.troops) * 45 + 400), t: `${num(n)} soldiers under arms`, s: `The frontier is quiet and the crown would like it to stay so. It asks the town to have ${num(n)} soldiers under arms within four years.` }; } },
  mood: { at: s => Math.round(s.mood), when: s => s.mood < 68, make: s => { const n = Math.min(75, Math.round(s.mood + 12)); return { n, yrs: 5, pay: r100(s.pop * 2.6), t: `Contentment of ${n}`, s: `There has been trouble in other towns, and the crown wants one it can point to. It asks for contentment of ${n} at the turn of a year, within five.` }; } },
  splendour: { at: s => s.b.filter(o => (KINDS[o.kind].wonder || o.kind === "monument") && !o.rise && !o.draft).length + Object.keys(s.works || {}).length, when: s => s.pop > 900, make: s => { const n = JOBS.splendour.at(s) + 1; return { n, yrs: 10, pay: r100(4000 + s.pop * 3), t: "A great work finished", s: "A prince is to make a progress through the province and must be shown something. The crown asks for one more monument, wonder or town work, finished within ten years." }; } },
};
// a village that has joined asks for something now and then, and sulks if it is refused
export const ASKS = [{ t: "The village road", s: "", yes: s => { const l = joined(s).filter(v => !(v.sulk > s.clock)), v = l[(s.clock + s.seed) % l.length]; return { gold: -r100(200 + s.pop * 0.25), mood: 2, v: s.villages.indexOf(v), s: `${v.name} joined the town and got a signpost. Its elders have come in to say that the road out there is a ditch with opinions, and that they would like it mended.` }; }, no: { mood: -1 }, refuse: (s, y) => { const v = s.villages?.[y.v]; if (v) v.sulk = s.clock + 2; }, did: "The road is mended as far as the pond. They sent a cheese.", not: "They went home without a word. Nothing is likely to come from that direction for a year or two.", label: ["Mend it", "Not this year"], when: s => joined(s).some(v => !(v.sulk > s.clock)) }];
export function offerJob(s) {
  if (s.city || s.job || s.age < 2 || s.pop < 400 || s.clock - (s.jobAt ?? s.clock - 99) < 5) return null; const l = Object.keys(JOBS).filter(k => k !== s.jobLast && (!JOBS[k].when || JOBS[k].when(s))); if (!l.length) return null;
  const k = l[(s.clock * 7 + (s.jobsDone || 0) * 3 + s.seed) % l.length], m = JOBS[k].make(s); return { job: { k, n: m.n, by: s.clock + m.yrs, pay: m.pay, t: m.t }, s: m.s, gets: `${num(m.pay)} thalers when it is done` };
}
