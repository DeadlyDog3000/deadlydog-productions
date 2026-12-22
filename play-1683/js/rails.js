// The railway company's lines: once the Grand Terminus stands, the town can pay to have a line laid to one city after another. Where each line runs is worked out over the real map in atlas.js.
// Every one costs a great deal, takes years, and brings one thing for good.
import { TURNS } from "./sim.js";
import { railTowns } from "./atlas.js";
import { outWhy } from "./votes.js";

const num = v => Math.round(v).toLocaleString("en-GB"), r100 = v => Math.round(v / 100) * 100;
export const GOODS = {
  coal: { gives: "Coal by the wagon: firewood and fuel the town has to buy in cost half as much." },
  corn: { gives: "Corn by the wagon: bread the town has to buy in costs a third less." },
  trade: { gives: "Buyers: the town sells far more, and a glut drives the price down less." },
  people: { gives: "Visitors with money in their pockets, and a great exhibition draws more of them." },
};
const KINDS4 = ["coal", "corn", "trade", "people"], PACE = 95;        // kilometres laid in a year
const station = s => s.b.some(o => o.kind === "station" && !o.rise && !o.draft);
// (a line is no use without the Grand Terminus to run it into: pull that down and the trains stop until it stands again)
export const running = s => s.lines?.some(l => l.open) && station(s) ? s.lines.filter(l => l.open) : [];
export const lineOpen = (s, k) => running(s).some(l => l.k === k);
export const linesOpen = s => running(s).length;
export const lineCost = (s, l) => r100((7000 + 62 * l.km) * s.dearness());
export const lineKeep = l => Math.round(l.km * 2.4);
// the four cities a line could go to, settled the first time they are asked for
export function plotLines(s) { if (s.lines || s.age < 4 || !station(s)) return s.lines; return s.lines = railTowns(s).slice(0, 4).map((t, i) => ({ n: t.n, km: Math.round(t.km / 5) * 5, k: KINDS4[i], sea: t.sea ? 1 : 0, laid: 0, open: 0 })); }
export function lineWhy(s, l) {
  if (l.open) return "Open."; if (l.paid) return "It is being laid."; if (!station(s)) return "It needs the Grand Terminus."; const b = s.lines.find(q => q.paid && !q.open); if (b) return `The navvies are busy on the ${b.n} line.`;
  if (s.vote?.out) return outWhy(s); return s.canPay(lineCost(s, l)) ? null : "The bankers won't lend so much.";
}
export function layLine(s, i) {
  const l = s.lines?.[i]; if (!l || s.over || lineWhy(s, l)) return false; const c = lineCost(s, l); s.gold -= c; s.book("building", -c); l.paid = c; l.laid = 0;
  s.say(`A line to ${l.n}`, `${num(l.km)} kilometres of it${l.sea ? ", with a steamer for the wet part" : ""}. Four hundred navvies have come in by the evening train, and every one of them wanted his supper.`, "good"); s.on("line", { k: "start", l }); return true;
}
// what the open lines bring, turn by turn
export const fuelPrice = s => lineOpen(s, "coal") ? 0.5 : 1;
export const breadPrice = s => lineOpen(s, "corn") ? 0.67 : 1;
export const moreBuyers = s => lineOpen(s, "trade") ? 0.6 : 0;
export function linesDay(s) {
  if (!s.lines) { plotLines(s); return; } if (!s.lines.some(l => l.paid) || !station(s)) return;
  for (const l of s.lines) {
    if (l.open) { const k = lineKeep(l) / TURNS; s.gold -= k; s.book("upkeep", -k); if (l.k === "people") { const v = s.pop * 1.5 / TURNS; s.gold += v; s.book("trade", v); } continue; }
    if (!l.paid) continue; l.laid += Math.max(PACE, l.km / 3.4) / TURNS * (s.season >= 5 ? 0.5 : 1); if (l.laid < l.km) continue;
    l.laid = l.km; l.open = s.clock; s.due = "train"; s.moodShock += 7; s.dirty = true;
    s.say(`The ${l.n} line is open`, `The first train left at ten with the council in it, all in new hats, and was in ${l.n} ${l.km < 150 ? "for lunch" : l.km < 420 ? "by dark" : "the next morning"}. ${GOODS[l.k].gives}`, "good"); s.on("line", { k: "open", l });
  }
}
// year by year: excursions, snow and the odd disaster
export function linesYear(s, R) {
  if (!s.lines || !station(s)) return; const open = running(s), at = open[Math.floor(R() * open.length)], busy = s.lines.find(l => l.paid && !l.open), x = R();
  if (busy && x < 0.22) { const c = r100(150 + s.pop * 0.12); s.gold -= c; s.book("events", -c); s.moodShock -= 2; s.say("Pay day at the railway camp", `${[`The navvies on the ${busy.n} line were paid on Saturday and had spent it by Sunday.`, `The navvies on the ${busy.n} line challenged the carters to a tug of war. It went on after the rope broke.`][Math.floor(R() * 2)]} ${num(c)} thalers of doors and windows.`, "bad"); s.stage?.("riot", R); return; }
  if (!at) return;
  if (x < 0.05) { const c = r100(900 + at.km * 6), dead = 3 + Math.floor(R() * 9); s.gold -= c; s.book("events", -c); s.moodShock -= 7; s.pop = Math.max(0, s.pop - dead); s.say(`Collision on the ${at.n} line`, `The night mail ran into a coal train standing in the fog. ${dead} dead, all of them from here. Engines, damages and new signals come to ${num(c)} thalers.`, "bad"); }
  else if (x < 0.15) { s.moodShock -= 2; const c = r100(200 + s.pop * 0.2); s.gold -= c; s.book("events", -c); s.say("Snow on the line", `Nothing got through from ${at.n} for nine days. ${["The passengers on the Thursday train ate a crate of oranges and most of a goose that was not theirs.", "The mail came in on a sledge, and so did the postmaster.", "A wedding party spent three nights in the drift, and is said to have enjoyed it."][Math.floor(R() * 3)]} ${num(c)} thalers for digging out.`, "bad"); }
  else if (x < 0.32) { const c = r100(200 + s.pop * 0.35); s.gold += c; s.book("events", c); s.moodShock += 4; s.say(`A day out in ${at.n}`, `${["${num(Math.max(60, Math.min(1100, Math.round(s.pop * 0.12 / 10) * 10)))} people went on the excursion, with sandwiches. All but four came back, and those had got married.", "The Sunday school went, four hundred of them, and came home sunburnt and singing.", "Half the town went to look at the shops and came back with the other half's presents.", "It rained the whole day. Everybody says it was wonderful."][Math.floor(R() * 4)]} The fares came to ${num(c)} thalers.`, "good"); }
}
