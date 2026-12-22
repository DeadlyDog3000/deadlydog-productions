// The other town: a neighbour of about the same size that wants the same things, and the great exhibition a rich town can hold.
// Both are only numbers and news; nothing here draws.
import { TURNS, KINDS } from "./sim.js";
import { joined } from "./country.js";
import { lineOpen, linesOpen } from "./rails.js";
import { outWhy } from "./votes.js";

const NAMES = {
  hre: ["Grauenfels", "Neuenmark", "Osterwald"], brandenburg: ["Friedrichsaue", "Neuenmark", "Havelstedt"], austria: ["Sankt Florian", "Traunegg", "Ennsbruck"], swiss: ["Aarwil", "Sankt Urs", "Oberwald"],
  england: ["Aldermere", "Northcombe", "Stourbridge Regis"], scotland: ["Kirkmuir", "Inverlaw", "Strathcairn"], france: ["Villemont", "Saint-Aubrac", "Beaucourt"], dutch: ["Oosterdam", "Zuidhaven", "Waterlo"],
  sweden: ["Nyborgshamn", "Lindholm", "Kungsvik"], denmark: ["Nørrehavn", "Søborg", "Kongslund"], spain: ["Villareal del Mar", "Santa Marina", "Torrealta"], portugal: ["Vila Formosa", "São Bento", "Porto Velho"],
  poland: ["Nowygród", "Białobrzeg", "Lipowiec"], venice: ["Castelmare", "Montebello", "Rivalta"], russia: ["Novoselsk", "Petrovskoye", "Zarechye"], ottoman: ["Yenişehir", "Karasu", "Akhisar"],
};
const BUILDS = ["an opera house", "a cathedral spire", "a public library", "a botanical garden", "a covered market in iron and glass", "a museum", "a triumphal arch", "a grand hotel", "a concert hall", "a zoological garden"];
export const MEASURES = [["people", "People"], ["trade", "Trade"], ["splendour", "Splendour"], ["mood", "Contentment"]];
const r1 = v => Math.round(v), num = v => Math.round(v).toLocaleString("en-GB");
const wonders = s => s.b.filter(o => KINDS[o.kind].wonder && !o.rise && !o.draft).length, count = (s, k) => s.b.filter(o => o.kind === k && !o.rise && !o.draft).length;

// how this town measures up, in the same four things as the other
export const standing = s => ({ people: r1(s.pop), trade: r1(Math.max(0, s.ledger().trade || 0)), splendour: wonders(s) * 3 + Object.keys(s.works || {}).length * 2 + (s.expos || 0) * 2 + (s.charters || 0) + joined(s).length + linesOpen(s) + Math.min(3, count(s, "monument")), mood: r1(s.mood) });
export const aheadIn = s => { const r = s.rival, m = standing(s); return r ? MEASURES.filter(([k]) => m[k] > r[k]).map(([k]) => k) : []; };

// what the crown pays the first town of the province: so much a head, but less for every head past the first thousand or so
export const firstPurse = s => r1(Math.min(s.pop * 1.5, 1500 + s.pop * 0.3));

// once a year
export function rivalYear(s, R) {
  if (!s.rival) {
    if (s.age < 3 || s.pop < 300) return; const l = (NAMES[s.nation] || NAMES.hre).filter(n => n !== s.name), m = standing(s);
    s.rival = { name: l[Math.floor(R() * l.length)], people: r1(m.people * (1.05 + R() * 0.2)), per: Math.max(0.6, m.trade / Math.max(1, m.people)) * (0.95 + R() * 0.2), trade: 0, splendour: m.splendour + Math.floor(R() * 2), mood: 52 + r1(R() * 10), first: false, led: 0, built: -1 };
    s.rival.trade = r1(s.rival.people * s.rival.per); s.say("A rival", `${s.rival.name} is a day's ride off and grows as fast as this town does. Its council has told the crown that theirs is the first town of the province. The town's page (T) shows how the two stand.`, ""); return;
  }
  const r = s.rival, gap = r.people / Math.max(1, s.pop); r.people = r1(r.people * (1 + 0.005 + R() * 0.012 + (gap < 0.75 ? 0.02 : gap > 1.12 ? -0.012 : 0)) + 1);
  r.per *= 0.985 + R() * 0.04; const mine = standing(s); if (mine.trade > 0) r.per += (mine.trade / Math.max(1, mine.people) - r.per) * 0.04; r.trade = r1(r.people * r.per); r.mood = Math.max(44, Math.min(74, r1(r.mood + (R() - 0.48) * 6)));
  if (R() < (r.splendour < mine.splendour ? 0.13 : r.splendour < 9 ? 0.035 : 0.018)) { r.splendour += 2; r.built = (r.built + 1 + Math.floor(R() * 3)) % BUILDS.length; s.say(`${r.name} builds`, `They have put up ${BUILDS[r.built]}, and are inviting everybody to come and admire it. ${r.splendour > mine.splendour ? ["There is nothing here to match it.", "Two families have moved there already, just to be near it.", "The council here has been asked what it means to do about it."][Math.floor(R() * 3)] : "It is well enough, say those who have seen both towns."}`, ""); }
  const n = aheadIn(s).length, was = r.first; r.first = was ? n >= 2 : n >= 3;      // (the name is won by three of the four, and only lost when fewer than two are left)
  if (r.first) { r.led++; const purse = firstPurse(s); s.gold += purse; s.book("events", purse); s.moodShock += 1; }
  if (r.first && !was) { s.moodShock += 5; s.say("The first town of the province", `Ahead of ${r.name} in ${n === 4 ? "everything" : "three things of the four"}. The crown's letters come here first now, with ${num(firstPurse(s))} thalers a year for as long as it lasts.`, "good"); }
  else if (was && !r.first) { s.moodShock -= 4; s.say(`${r.name} is ahead again`, "They are ringing their bells over there and the wind carries it. The crown's money goes to them until this town pulls ahead.", "bad"); }
}

// ---- the great exhibition: a year of building it, a year of holding it
export const EXPO = { age: 4, pop: 800, gap: 15, even: 1.45 };
export const expoCost = s => r1((12000 + 14 * s.pop) * s.dearness() / 100) * 100;
export function expoWhy(s) {
  if (s.expo) return s.expo.t < TURNS ? "It is being built." : "It is open now."; if (s.age < EXPO.age) return "Not before the Victorian Age."; if (s.vote?.out) return outWhy(s); if (s.pop < EXPO.pop) return `Not before ${EXPO.pop} people live here.`;
  if (!wonders(s)) return "It needs a finished wonder to be held around."; const left = s.expoAt != null ? EXPO.gap - (s.clock - s.expoAt) : 0; if (left > 0) return `The last one is too fresh. Again in ${left} year${left === 1 ? "" : "s"}.`;
  if (s.raid || s.plague) return "Not while the town is in trouble."; return s.canPay(expoCost(s)) ? null : "The bankers won't lend so much.";
}
// what draws people to it, thing by thing: [what, what it is worth here, the most it can be worth, how to get more]. In all, about 1 for a plain town and 2 and more for a splendid one; EXPO.even is where it pays for itself
export const expoParts = s => [
  ["Wonders to see", Math.min(0.48, wonders(s) * 0.12), 0.48, "Another wonder"], ["Contented people", s.mood / 140, 0.6, "A happier town"], ["The railway to come by", (s.has("station") ? 0.3 : 0) + (lineOpen(s, "people") ? 0.15 : 0), 0.45, "The Grand Terminus, and a line that brings visitors"],
  ["Town works", (s.works?.tramway ? 0.15 : 0) + (s.works?.paving ? 0.08 : 0) + (s.works?.sewers ? 0.07 : 0), 0.3, "Paving, sewers and a tramway"], ["Beds at the inns", Math.min(0.24, count(s, "inn") * 0.04), 0.24, "More inns, up to six"], ["Lights", s.has("powerhouse") ? 0.15 : s.has("gasworks") ? 0.1 : 0, 0.15, "Gaslight, or better, electric light"], ["Villages of its own", Math.min(0.2, joined(s).length * 0.05), 0.2, "Villages brought under the town"]];
export const expoDraw = s => 0.35 + expoParts(s).reduce((a, p) => a + p[1], 0);
export function holdExpo(s) { if (s.over || expoWhy(s)) return false; const c = expoCost(s); s.gold -= c; s.book("building", -c); s.expo = { t: 0, cost: c, came: 0, took: 0 }; s.say("There is to be a great exhibition", "Every manufacturer, inventor and prize pig in the country is to be shown here. It opens a year from now, and the carpenters have started already.", "good"); s.on("expo", { k: "start" }); return true; }
export function expoDay(s, R) {
  const e = s.expo; if (!e) return; e.t++; if (e.t === TURNS) s.dirty = true;
  if (e.t < TURNS) { if (e.t === TURNS - 2) s.say("The exhibition is nearly ready", "Crates have come from eleven countries. One of them is growling.", ""); return; }
  const k = e.t - TURNS, bad = s.raid || s.plague ? 0.2 : s.war > 0 ? 0.6 : 1;
  if (k === 0) { s.moodShock += 6; s.say("The great exhibition opens", "Flags across the streets, two brass bands, and a queue from the doors to the bridge before it was light. There is not a bed to be had in the town.", "good"); s.on("expo", { k: "open" }); }
  if (k < TURNS) { const took = e.cost / TURNS * expoDraw(s) / EXPO.even * (0.85 + R() * 0.3) * bad; e.took += took; e.came += took * 4; s.gold += took; s.book("events", took);
    if (k === 3) s.say("Half the country has come", bad < 1 ? "Fewer than were hoped for. People do not travel in times like these." : `${num(e.came)} visitors so far. The steam hammer cracks an egg every hour without spilling it, and people cheer every time.`, bad < 1 ? "bad" : ""); return; }
  const net = e.took - e.cost; s.expo = null; s.dirty = true; s.expoAt = s.clock; s.expos = (s.expos || 0) + 1; if (net >= 0) s.expoPaid = 1; s.moodShock += net >= 0 ? 6 : 2;
  s.say("The exhibition closes", `${num(e.came)} people came. It cost ${num(e.cost)} thalers and took ${num(e.took)} at the doors, so ${net >= 0 ? `the town is ${num(net)} to the good` : `the town is ${num(-net)} out of pocket`}. ${s.rival ? `Nobody in ${s.rival.name} will talk about it.` : "People will be talking about it for years."}`, net >= 0 ? "good" : "");
  s.on("expo", { k: "close" });
}
