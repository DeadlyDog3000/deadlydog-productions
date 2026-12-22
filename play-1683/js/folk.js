// The people of the town, every one of them: a name, an age, a home, a trade, a family, and something to do today.
// The books (sim.js) say how many there are; this says who they are. Nothing here draws.
import { N, TILE, HALF, idx, inside, tx } from "./land.js";
import { KINDS, TURNS, part, capOf, jobsOf, drawOf } from "./sim.js";
import { typeOf, doorOf, CELL } from "./plan.js";
import { familyTurn } from "./families.js";
// what a day's work brings home, against a farmhand's
const WAGE = { watch: 1.3, firehouse: 1.3, stables: 1.2, granary: 1.1, cemetery: 1.1, school: 1.8, press: 1.7, inn: 1.5, mill: 1.4, farm: 1, woodcutter: 1, factory: 0.95, brickworks: 1, gasworks: 1.2, powerhouse: 1.5, garden: 1, quay: 1.2, station: 1.5, church: 1.3, workshop: 1.7, market: 1.6, house: 1.9, infirmary: 2, townhall: 2.4, customs: 2, college: 2.2, clothhall: 1.6, arsenal: 1.4 };
export const INCOME = ["poor", "getting by", "comfortable", "rich"];

const MEN = "Johann Hans Peter Jakob Matthias Georg Heinrich Caspar Andreas Martin Christian Lorenz Paul Anton Franz Joachim Conrad Nikolaus Friedrich Ludwig Daniel Tobias Simon Wilhelm".split(" ");
const WOMEN = "Anna Maria Catharina Margaretha Elisabeth Dorothea Barbara Christina Magdalena Ursula Sophia Regina Agnes Gertrud Charlotte Johanna Susanna Helena Clara Friederike Martha Rosina Eva Luise".split(" ");
const NAMES = "Behrens Krüger Lindner Vogt Hartmann Brandt Schröder Reimers Kessler Lorentz Albrecht Möller Fiedler Petersen Ritter Jansen Busch Engel Winkler Thiele Seidel Pohl Böhme Arndt Koch Steffens Harms Falk Ebert Roth Wulff Ahrens Zander Maurer Kramer Stein Hagen Grote Dietz Rademacher Sommer Nagel Friese Haupt Lange Wegener Töpfer Claussen".split(" ");
const TRADE = { watch: ["watchman", "lock-up keeper"], firehouse: ["engine man", "engine house keeper"], stables: ["ostler", "stable maid"], granary: ["granary keeper", "granary keeper"], school: ["schoolmaster", "schoolmistress"], press: ["printer", "compositor"], inn: ["tapster", "serving maid"], mill: ["miller", "miller's maid"], farm: ["farmhand", "dairymaid"], woodcutter: ["woodcutter", "woodcutter"], market: ["stallkeeper", "stallkeeper"], workshop: ["smith", "weaver"], church: ["sexton", "almswoman"], quay: ["porter", "net-mender"], townhall: ["clerk", "housekeeper"], brickworks: ["brickmaker", "brickmaker"], infirmary: ["surgeon's man", "nurse"], garden: ["gardener", "gardener"], factory: ["mill hand", "mill hand"], gasworks: ["stoker", "stoker"], powerhouse: ["electrician", "switchboard girl"], station: ["railway porter", "ticket clerk"], house: ["shopkeeper", "shopkeeper"], customs: ["customs man", "customs clerk"], college: ["professor", "college cook"], clothhall: ["cloth measurer", "seal clerk"], arsenal: ["armourer", "cartridge maker"] };
const ERRAND = { tables: ["to sit down and eat", "eating at the tables", 3], monument: ["to see the monument", "by the monument", 0.5], school: ["to school", "at school", 0], inn: ["to the inn", "at the inn", 0.5], market: ["to the market", "at the market", 4], well: ["to fetch water", "at the well", 2], church: ["to church", "at church", 2], garden: ["to the gardens", "in the gardens", 3], infirmary: ["to the infirmary", "at the infirmary", 0.4], house: ["to visit friends", "visiting friends", 1.4], shop: ["to the shop for the dinner", "in the shop, buying", 3.2], stables: ["to the stables to hire a carriage", "at the stables", 0] };
const ek = o => o.kind === "house" && o.plan?.k === "shop" ? "shop" : o.kind;         // (a shop house is a shop to everybody who doesn't live in it)
const D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], pick = a => a[Math.floor(Math.random() * a.length)], R = Math.random;
export const BOARD = 1.8;                                     // seconds to climb up or down
const TRAITS = ["cheerful", "dour", "pious", "thrifty", "a great talker", "quick to anger", "bookish", "open-handed", "shy", "proud", "a dreamer", "fond of a drink", "hard-working", "idle when not watched", "kind", "sharp at a bargain", "nervous", "stubborn", "merry", "full of old stories"];
const ROLES = { mayor: "Mayor of the town", poet: "The town's ballad-maker", preacher: "Preaches at the market cross", quack: "Sells a cordial against every ill", miser: "Said to be rich, and never spends a farthing", thief: "Said to live by thieving" };
export const WALK = 6.4, DRIVE = 16, FAR = 12;                // metres a second at ordinary speed; tiles beyond which people ride
const OUTDOORS = { monument: 1, inn: 1, market: 1, well: 1, garden: 1, tables: 1 };         // where you can see them once they're there

const facing = o => o.skew ? [Math.sin(o.rot * Math.PI / 2 + o.skew), Math.cos(o.rot * Math.PI / 2 + o.skew)] : D4[o.rot];      // which way its door looks
// a cart stands along its bay, never nose-on to the wall: of the two ways along it, the one nearer the way it was going
const along = (bay, a) => bay == null ? a : Math.cos(a - bay) >= 0 ? bay : bay + Math.PI;
export class Folk {
  constructor(sim, saved, asIs) {
    this.sim = sim; this.all = []; this.by = new Map(); this.next = 1; this.trips = []; this.todo = []; this.k = 0; this.year = { born: 0, died: 0, wed: 0, came: 0, left: 0 }; this.roads = 0; this.fields = new Map(); this.near = new Map(); this.max = 420; this.day = 0; this.parked = [];
    if (saved) { for (const [id, n, s, x, b, h, j, m, pa, ma, a, r, to] of saved.p) this.join({ id, n, s, x, b, h, j, m, pa, ma, a, r: r || undefined, to: to ? Math.abs(to) : undefined, toH: to < 0 ? 1 : undefined }); this.next = saved.next; this.year = saved.year || this.year; }
    if (saved) this.tally(); if (!asIs) this.settle(); this.morning();
  }
  save() { return { next: this.next, year: this.year, p: this.all.map(p => [p.id, p.n, p.s, p.x, +p.b.toFixed(2), p.h, p.j, p.m, p.pa, p.ma, p.a, p.r || 0, p.to ? (p.toH ? -p.to : p.to) : 0]) }; }
  join(p) { p.at = p.h; p.v = (p.id * 0.618034) % 1; this.all.push(p); this.by.set(p.id, p); return p; }
  get now() { return this.sim.year + (this.sim.past || 0) + part(this.sim.season) / TURNS; }
  age(p) { return Math.floor(this.now - p.b); }
  person(o) { const p = { id: this.next++, x: 0, b: 0, h: 0, j: 0, m: 0, pa: 0, ma: 0, a: 0, ...o }; p.n = pick(p.x ? WOMEN : MEN); p.s ||= pick(NAMES); return this.join(p); }
  drop(p, dead) { p.gone = 1; const w = this.by.get(p.m); if (w) w.m = 0; this.by.delete(p.id); if (p.trip) p.trip.done = 1; }

  // ---- a turn: people are born, marry, age, die, arrive and leave, and the count comes out as the books have it
  turn() {
    const s = this.sim, now = this.now, n0 = this.all.length, yr = 1 / TURNS, old = p => now - p.b, Y = this.year; if (s.season === 1) this.year = { born: 0, died: 0, wed: 0, came: 0, left: 0 }; const T = this.year;
    const want = Math.round(s.pop), ease = [0, 1, 0.9, 0.8, 0.65][s.age], risk = a => (a < 1 ? 0.14 : a < 14 ? 0.012 : a < 50 ? 0.008 : a < 60 ? 0.025 : a < 70 ? 0.07 : a < 80 ? 0.16 : 0.35) * ease * yr;
    const kin = this.kin || new Map(), few = p => (kin.get(p.id) || 99) < 6; for (const p of this.all) if (R() < risk(old(p)) * (few(p) && old(p) < 55 ? 0.25 : 1)) {        // (the families the town follows are not let die out by a run of bad winters)
      this.drop(p); T.died++; this.sim.bury(); }
    this.all = this.all.filter(p => !p.gone);
    // sweethearts
    const free = [[], []]; for (const p of this.all) if (!p.m && old(p) > 19 && old(p) < 45) free[p.x].push(p);
    for (const w of free[1]) if (R() < 0.05) { const h = free[0].find(q => !q.m && q.s !== w.s && Math.abs(q.b - w.b) < 12); if (h) { h.m = w.id; w.m = h.id; w.s = h.s; w.h = h.h; T.wed++; } }
    for (const h of free[0]) if (few(h) && !h.m && old(h) > 21 && R() < 0.2) { const w = free[1].find(q => !q.m && q.s !== h.s && !kin.has(q.id) && Math.abs(q.b - h.b) < 14); if (w) { h.m = w.id; w.m = h.id; w.s = h.s; w.h = h.h; T.wed++; } }
    let short = want - this.all.length;
    if (short > 0) for (const w of this.all.slice()) { if (short <= 0) break; if (!w.x || !w.m || old(w) < 19 || old(w) > 42 || R() > 0.26 * yr * (few(w) ? 6 : 2.2)) continue; const h = this.by.get(w.m); this.person({ x: R() < 0.5 ? 1 : 0, s: w.s, b: now, h: w.h, pa: h?.id || 0, ma: w.id }); T.born++; short--; }
    while (short > 0) {                                     // newcomers, a family at a time
      const b = now - 20 - R() * 16, s1 = pick(NAMES), a = this.person({ b, s: s1, a: s.year }); short--; T.came++; if (short <= 0 || R() < 0.25) continue; const w = this.person({ x: 1, b: b + R() * 5, s: s1, a: s.year, m: a.id }); a.m = w.id; short--; T.came++;
      for (let k = Math.floor(R() * 3); k-- && short > 0; short--, T.came++) this.person({ x: R() < 0.5 ? 1 : 0, b: now - R() * Math.max(0, Math.min(13, now - w.b - 18)), s: s1, a: s.year, pa: a.id, ma: w.id });
    }
    if (short < 0) for (const p of this.all.map(p => [kin.has(p.id) ? 2 + R() : R(), p]).sort((a, b) => a[0] - b[0]).map(q => q[1])) { if (short >= 0) break; const sick = want < n0 * 0.95 && R() < 0.5; this.drop(p); short++; T[sick ? "died" : "left"]++; }
    this.all = this.all.filter(p => !p.gone); this.settle(); this.notables(); familyTurn(this);
  }
  // what somebody is like, for life
  trait(p) { return TRAITS[Math.floor(((p.id * 0.7071 + 0.31) % 1) * TRAITS.length)]; }
  role(p) { return p.r ? (p.r === "sage" ? (this.sim.year < 1750 ? "The town's alchemist" : this.sim.year < 1830 ? "A natural philosopher, of sorts" : "An inventor") : ROLES[p.r]) : ""; }
  // the people a town talks about: there are more of them as it grows, and they make the news
  notables() {
    const s = this.sim, pop = this.all.length, who = r => this.all.find(p => p.r === r), nm = p => `${p.n} ${p.s}`, grown = p => this.age(p) >= 24 && this.age(p) < 68 && !p.r, home = p => this.at.get(p.h);
    const name = (r, need, ok, t, say) => { if (pop < need || who(r)) return; const l = this.all.filter(p => grown(p) && ok(p)); if (!l.length) return; const p = pick(l); p.r = r; if (t) s.say(t(p), say(p), "", home(p)); };
    name("mayor", 60, p => !p.x && (p.w ?? 1) >= 1, p => `${nm(p)} is mayor`, p => `The householders met and chose him: ${this.trait(p)}, and ${this.trade(p) === "out of work" ? "a man of leisure" : "a " + this.trade(p)} by trade.`);
    name("poet", 100, () => true, p => "A ballad-maker in town", p => `${nm(p)} has taken to verses and sings them at the inn door. Some are about people here.`);
    name("sage", 120, p => !p.x, p => s.year < 1750 ? "An alchemist among us" : "A man of science among us", p => `${nm(p)} has filled the back room with glass, coals and smells. The neighbours are not easy about it.`);
    name("preacher", 150, () => true, p => "A preacher at the market cross", p => `${nm(p)} has had a calling and stands on a barrel to tell the town of it.`);
    name("quack", 200, () => true, p => "A new doctor, so called", p => `${nm(p)} is selling a cordial against every ill known, at a thaler the bottle.`);
    name("miser", 250, p => (p.w ?? 1) >= 2, null, null);
    if (s.crime > 0.02) name("thief", 30, p => !p.j, null, null);
    if (s.caught) { s.caught = 0; const p = who("thief"); if (p) { p.r = undefined; s.quiet = 45; s.say(`${nm(p)} taken for a thief`, `The watch had ${p.x ? "her" : "him"} by the collar with one leg over a sill. ${p.x ? "She" : "He"} is in the lock-up, and the nights should be quieter for a while.`, "", home(p)); } }
    const sage = who("sage"), ev = R();
    if (sage && ev < 0.004) { const o = home(sage); if (R() < 0.55 && o) { s.on("blast", o); s.clear(o.i, o.j, true); s.wreck(o); const dmg = s.shock(o, true); s.say("An explosion", `${nm(sage)} was at the furnace again. The roof came off the house and the windows went across the street.${dmg.lost ? ` The fire took ${dmg.lost === 1 ? "the house next door" : dmg.lost + " houses beside it"} as well.` : ""}${dmg.hit ? ` ${dmg.hit} ${dmg.hit === 1 ? "house" : "houses"} round about ${dmg.hit === 1 ? "is" : "are"} shaken and glassless, and the town is ${dmg.cost} thalers the poorer for the mending.` : ""} ${sage.x ? "She" : "He"} was found in the garden, black to the eyebrows and asking for ${sage.x ? "her" : "his"} notes.`, "bad", o); } else { const g = Math.round(60 + pop * 0.5); s.gold += g; s.book("events", g); s.say("A discovery", `${nm(sage)} has made something that works, to everyone's surprise, and sold the secret of it. ${g} thalers of that come to the town.`, "", o); } }
    else if (who("preacher") && ev < 0.008) { const p = who("preacher"), good = R() < 0.5; s.moodShock += good ? 2 : -2; s.say(good ? "A sermon that did good" : "A sermon that frightened people", `${nm(p)} preached two hours at the market cross on ${good ? "charity, and the poor box was full by dark" : "the end of the world, which is to be on a Thursday"}.`, good ? "" : "bad", home(p)); }
    else if (who("quack") && ev < 0.011) { const p = who("quack"), cared = s.has("infirmary"); s.moodShock -= cared ? 0.5 : 2; s.say("The cordial", `${nm(p)}'s cordial has laid a dozen people low. ${cared ? "The infirmary has them on their feet again." : "There is no infirmary to send them to."}`, "bad", home(p)); }
    else if (who("poet") && ev < 0.016) { const p = who("poet"); s.moodShock += 1.5; s.say("A new ballad", `${nm(p)} has made a song about ${pick(["the mayor's wig", "the price of bread", "a pig loose in the church", "the miller's daughter", "the state of the streets"])}. The whole town is singing it.`, "", home(p)); }
    else if (who("miser") && ev < 0.0175) { const p = who("miser"), g = Math.round(150 + pop * 0.8); p.r = undefined; s.gold += g; s.book("events", g); s.moodShock += 2; s.say("An unexpected gift", `${nm(p)}, who never gave a farthing to anybody, has given ${g} thalers for the poor of the town and will not say why.`, "", home(p)); }
    else if (who("mayor") && ev < 0.02) { const p = who("mayor"); s.say("The mayor", `${nm(p)} ${pick(["walked the bounds of the town with the council and found two fences that had moved", "gave a dinner for the council that ran to eleven courses", "has had words with the miller about his weights", "opened the fair and spoke for an hour", "fell asleep in church and the whole town saw it"])}.`, "", home(p)); }
  }
  // a roof and a trade for everyone who can have one
  settle() {
    const s = this.sim, now = this.now, house = s.b.filter(o => o.kind === "house"), room = new Map(house.map(o => [o.id, capOf(o)])), at = new Map(s.b.map(o => [o.id, o])); this.at = at;
    for (const p of this.all) { if (p.h && room.has(p.h)) { room.set(p.h, room.get(p.h) - 1); } else p.h = 0; }
    for (const p of this.all) if (p.h && room.get(p.h) < 0 && !p.m && now - p.b > 18) { room.set(p.h, room.get(p.h) + 1); p.h = 0; }       // (grown children make room first)
    for (const p of this.all) if (!p.h) { const kin = this.by.get(p.m) || this.by.get(p.ma) || this.by.get(p.pa); let to = kin?.h && room.get(kin.h) > -2 ? kin.h : 0; if (!to) { let best = -1e9; for (const [id, n] of room) { const c = capOf(at.get(id)) || 1, v = n > 0 ? (n / c) * drawOf(at.get(id), s) * (n >= c ? 1.6 : 1) : n; if (v > best) { best = v; to = id; } } } p.h = to; if (to) room.set(to, room.get(to) - 1); if (!p.trip && !at.has(p.at)) p.at = p.h; }
    // no finished house stands empty while others are full: a household from the fullest moves in (a villa holds few, so it used to be passed over for ever)
    { const live = new Map(); for (const p of this.all) if (p.h) (live.get(p.h) || live.set(p.h, []).get(p.h)).push(p); let moves = 0;
      for (const o of house) { if (o.rise || live.has(o.id) || capOf(o) < 1 || moves >= 6) continue; let from = null, most = 0.5; for (const [id, l] of live) { const f = l.length / (capOf(at.get(id)) || 1); if (l.length > 1 && f > most) { most = f; from = l; } } if (!from) break;
        const head = from.find(q => now - q.b > 20) || from[0], go = [head, ...from.filter(q => q !== head && (q.id === head.m || q.m === head.id || now - q.b < 18 && (q.ma === head.id || q.pa === head.id || q.ma === head.m && head.m || q.pa === head.m && head.m)))].slice(0, Math.max(1, capOf(o)));
        if (go.length >= from.length) continue; for (const q of go) { q.h = o.id; from.splice(from.indexOf(q), 1); if (!q.trip) q.at = o.id; } live.set(o.id, go); moves++; } }
    const jobs = new Map(); for (const o of s.b) { const n = jobsOf(o); if (n) jobs.set(o.id, n); }
    const posts = new Map(jobs), can = p => now - p.b >= 14 && now - p.b < 66; for (const o of house) if (o.sends && !jobs.has(o.sends)) delete o.sends;
    // (whoever went with their house to a place is free again once the house is untied, or they live somewhere else now)
    for (const p of this.all) { if (p.to && p.toH && at.get(p.h)?.sends !== p.to) delete p.to; if (p.to && !jobs.has(p.to)) delete p.to; if (!p.to) delete p.toH; }
    for (const p of this.all) if (p.j) { const n = jobs.get(p.j); if (!n || !can(p)) p.j = 0; else jobs.set(p.j, n - 1); }
    // when there are fewer hands than places, every master gets his share of them, however far out he stands: the nearer works do not take everybody and leave his empty (a place the player has sent a house to keeps all its places open)
    { const able = this.all.filter(p => !p.j && can(p) && at.get(p.h)).length, working = this.all.filter(p => p.j).length, H = Math.min(Math.round(this.all.length * 0.58), working + able); let J = 0; for (const n of posts.values()) J += n;
      if (H < J && H > 0) { const tied = new Set(); for (const p of this.all) { if (p.to) tied.add(p.to); const sd = at.get(p.h)?.sends; if (sd) tied.add(sd); }
        const by = new Map(); for (const p of this.all) if (p.j) (by.get(p.j) || by.set(p.j, []).get(p.j)).push(p);
        const f = H / J, T = [...posts].map(([id, n]) => tied.has(id) ? { id, n, t: n, r: 0 } : { id, n, t: Math.floor(n * f), r: n * f % 1 }); let left = H - T.reduce((a, v) => a + v.t, 0);
        for (const v of T.slice().sort((a, b) => (a.t ? 1 : 0) - (b.t ? 1 : 0) || b.r - a.r)) { if (left <= 0) break; if (v.t < v.n) { v.t++; left--; } }
        for (const v of T) { const l = by.get(v.id) || [], w = at.get(v.id); let over = l.length - v.t, kept = l.length;
          if (over > 0 && w) { const far = p => { const h = at.get(p.h); return h ? Math.hypot(h.i - w.i, h.j - w.j) : 1e9; }; for (const p of l.filter(p => !p.to && !at.get(p.h)?.sends).sort((a, b) => far(b) - far(a))) { if (over <= 0) break; p.j = 0; over--; kept--; } }
          jobs.set(v.id, Math.max(0, v.t - kept)); } } }
    const open = [...jobs].filter(([, n]) => n > 0).map(([id, n]) => ({ o: at.get(id), n })); let hands = Math.round(this.all.length * 0.58) - this.all.filter(p => p.j).length;
    for (const p of this.all) { if (hands <= 0 || !open.length) break; if (p.j || !can(p)) continue; const h = at.get(p.h); if (!h) continue; const sent = p.to || h.sends; let b = sent ? open.find(v => v.o?.id === sent && v.n > 0) || null : null, bd = 1e9; if (!b) for (const v of open) { const d = Math.hypot(v.o.i - h.i, v.o.j - h.j); if (v.n > 0 && d < bd) { bd = d; b = v; } } if (!b) break; b.n--; p.j = b.o.id; hands--; }
    // everybody works as near home as they can: a nearer place with room takes them, and two who would each be nearer in the other's place change over (a house the player has tied stays as it was sent)
    { const dist = (h, w) => Math.hypot(h.i - w.i + (h.w - w.w) / 2, h.j - w.j + (h.d - w.d) / 2), works = [...jobs.keys()].map(id => at.get(id)), room2 = new Map(open.map(v => [v.o.id, v.n])), by = new Map(), near = new Map();
      for (const p of this.all) if (p.j) (by.get(p.j) || by.set(p.j, []).get(p.j)).push(p);
      const nearOf = h => { let l = near.get(h.id); if (!l) near.set(h.id, l = works.map(w => [dist(h, w), w]).sort((a, b) => a[0] - b[0]).slice(0, 5)); return l; };
      for (const p of this.all) { if (!p.j) continue; const h = at.get(p.h), w = at.get(p.j); if (!h || !w || h.sends || p.to) continue; const d0 = dist(h, w); if (d0 < 2.5 || p.kin && d0 < 9) continue;       // (those who work beside their own stay there, unless it is a long walk)
       
        for (const [d1, w1] of nearOf(h)) { if (d1 >= d0 - 1 || w1 === w) continue;
          if ((room2.get(w1.id) || 0) > 0) { room2.set(w1.id, room2.get(w1.id) - 1); room2.set(w.id, (room2.get(w.id) || 0) + 1); const l = by.get(w.id); l.splice(l.indexOf(p), 1); (by.get(w1.id) || by.set(w1.id, []).get(w1.id)).push(p); p.j = w1.id; break; }
          const l1 = by.get(w1.id) || []; let q = null, gain = 1; for (const c of l1) { const hc = at.get(c.h); if (!hc || hc.sends || c.to || c.kin && dist(hc, w1) < 9) continue; const g = d0 + dist(hc, w1) - d1 - dist(hc, w); if (g > gain) { gain = g; q = c; } }
          if (q) { const l = by.get(w.id); l[l.indexOf(p)] = q; l1[l1.indexOf(q)] = p; q.j = w.id; p.j = w1.id; break; } } } }
    this.tally();
  }
  // who lives and works where, counted up, with nobody moved
  tally() {
    const s = this.sim, now = this.now, house = s.b.filter(o => o.kind === "house"), at = this.at = new Map(s.b.map(o => [o.id, o]));
    // who goes to work with their own: husband, wife, parent, child, brother or sister at the same place
    { const by = new Map(), sum = new Map(); for (const p of this.all) { p.kin = 0; if (p.j) (by.get(p.j) || by.set(p.j, []).get(p.j)).push(p); }
      for (const l of by.values()) { if (l.length < 2) continue; const ids = new Map(l.map(p => [p.id, p])), young = new Map(); for (const p of l) for (const q of [p.pa, p.ma]) if (q) (young.get(q) || young.set(q, []).get(q)).push(p);
        for (const p of l) { const q = ids.get(p.m) || ids.get(p.pa) || ids.get(p.ma) || young.get(p.id)?.[0] || young.get(p.pa)?.find(c => c !== p) || young.get(p.ma)?.find(c => c !== p); if (q) p.kin = q.id; } }
      for (const p of this.all) if (p.j && p.h) { const e = sum.get(p.h) || sum.set(p.h, [0, 0]).get(p.h); e[1]++; if (p.kin) e[0]++; } for (const o of house) { const e = sum.get(o.id); if (e?.[0]) o.kin = e[0] / e[1]; else delete o.kin; } }
    const far = new Map(); for (const p of this.all) { const h = at.get(p.h), w = at.get(p.j); if (!h || !w) continue; const d = Math.hypot(h.i - w.i + (h.w - w.w) / 2, h.j - w.j + (h.d - w.d) / 2), e = far.get(p.h) || far.set(p.h, [0, 0]).get(p.h); p.far = d; e[0] += d; e[1]++; } for (const o of house) { const e = far.get(o.id); if (e) o.far = e[0] / e[1]; else delete o.far; }
    for (const o of s.b) if (KINDS[o.kind].jobs || o.kind === "house") o.hands = 0; for (const p of this.all) { const w = p.j && at.get(p.j); if (w) w.hands = (w.hands || 0) + 1; }        // (how many really work at each place: the harvest goes by it)
    this.homes = new Map(); for (const p of this.all) if (p.h) { if (!this.homes.has(p.h)) this.homes.set(p.h, []); this.homes.get(p.h).push(p); }
    for (const o of house) o.kids = (this.homes.get(o.id) || []).filter(p => now - p.b >= 5 && now - p.b < 14).length;
    // what each household has to live on, and so how it lives
    for (const o of house) { const l = this.homes.get(o.id); let inc; if (l) { const t = o.plan?.k, per = l.reduce((a, p) => a + (WAGE[at.get(p.j)?.kind] || 0), 0) / l.length * Math.max(0.6, Math.min(1.1, 0.55 + s.mood / 120)), inc0 = t === "villa" ? 3 : Math.min(t === "lodging" || t === "mud" ? 1 : 2, per < 0.3 ? 0 : per < 0.72 ? 1 : 2); inc = inc0; for (const p of l) p.w = inc; } if (o.inc !== inc) { o.inc = inc; s.dirty = true; } }
  }
  // the player ties a house to a place of work: its hands go there, and whoever held those places from elsewhere looks again
  assign(h, w) {
    const mine = this.all.filter(p => p.h === h.id && this.able(p)), own = p => p.to && !p.toH, idle = mine.filter(p => !p.j && !own(p)), go = [...idle, ...mine.filter(p => p.j && (!own(p) || p.to === w.id))];        // (the whole family goes, those without work first; whoever was placed by hand stays where they were put)
    let n = 0; for (const p of go) if (this.takeJob(p, w)) { n++; if (!own(p)) { p.to = w.id; p.toH = 1; } }
    if (n || !idle.length) h.sends = w.id;        // (the house is tied either way, so clicking it again can untie it)
    this.settle(); return n;
  }
  // who somebody goes to work with, in a word or two
  kinWord(p) { const q = this.by.get(p.kin), his = p.x ? "her" : "his"; return !q ? "the family" : `${his} ${q.id === p.m ? p.x ? "husband" : "wife" : q.id === p.pa ? "father" : q.id === p.ma ? "mother" : q.pa === p.id || q.ma === p.id ? q.x ? "daughter" : "son" : q.x ? "sister" : "brother"}`; }
  // of an age to work, and free to
  able(p) { const now = this.now; return now - p.b >= 14 && now - p.b < 66 && !(p.x && p.m && this.sim.age < 3 && !p.j); }
  // one person into one place: if it is full, somebody nobody chose for it gives theirs up
  takeJob(p, w) { if (p.j === w.id) return true; const held = this.all.filter(q => q.j === w.id); if (held.length >= jobsOf(w)) { const q = held.filter(q => q.to !== w.id && this.at.get(q.h)?.sends !== w.id).pop() || held.filter(q => q.to !== w.id).pop(); if (!q) return false; q.j = 0; } p.j = w.id; return true; }
  // the player names where one person works (or, with nothing, leaves them to find the nearest work again)
  place(p, w) { if (!w) { delete p.to; delete p.toH; this.settle(); return true; } if (!this.able(p)) return false; const was = p.to, wasH = p.toH; p.to = w.id; delete p.toH; if (!this.takeJob(p, w)) { if (was) { p.to = was; if (wasH) p.toH = wasH; } else delete p.to; return false; } this.settle(); return true; }
  // grown, able, wanting work and without it
  jobless() { let n = 0; for (const p of this.all) { if (p.j) continue; const a = this.age(p); if (a >= 16 && a < 62 && !(p.x && p.m && this.sim.age < 3)) n++; } return Math.max(0, n - (this.sim.offJobs || 0)); }
  trade(p) { const o = this.at.get(p.j); if (o) return TRADE[o.kind]?.[p.x] || "labourer"; const a = this.age(p); return a < 1 ? "a baby" : a < 14 ? "a child" : a >= 66 ? "past working" : p.x && p.m ? "keeps house" : "out of work"; }
  // how somebody feels, and what about
  feels(p) { const o = this.at.get(p.h), s = this.sim; if (!o) return ["miserable", "no home"]; let m = s.houseMood(o) + (p.j ? 4 : this.age(p) > 15 && this.age(p) < 62 && s.idle > 0.04 ? -14 : 0) + (s.mood - 50) * 0.5 + (p.kin ? 5 : 0), why = ""; const far = p.j && p.far > 6 ? (p.far - 6) * 1.5 : 0; m -= far; const c = [[far, "a long way to work"], [(o.foul || 0) - (o.muck || 0), "smoke and noise by the door"], [o.muck || 0, "the farmyard next door"], [s.hungry ? 18 : 0, "no bread"], [!p.j && this.age(p) > 15 && this.age(p) < 62 && s.idle > 0.04 ? 14 : 0, "no work"]].sort((a, b) => b[0] - a[0])[0]; if (c[0] > 2) why = c[1]; else if (p.kin && m > 38) why = `goes to work with ${this.kinWord(p)}`; return [m > 72 ? "happy" : m > 54 ? "content" : m > 38 ? "getting by" : m > 22 ? "unhappy" : "miserable", why]; }
  doing(p) {
    const what = k => { const o = this.at.get(k); return !o || o.id === p.h ? "at home" : o.id === p.j ? "at work" : ERRAND[ek(o)]?.[1] || "out"; };
    const ch = this.chore?.get(p.id); if (ch && !p.trip) return ch; if (p.trip?.act && p.trip.still) return p.trip.act;
    if (p.trip?.chat > 0) { const o = this.by.get(p.trip.with); return o ? `talking with ${o.n} ${o.s}` : "talking in the street"; } if (p.trip?.still) return ERRAND[ek(p.trip.to)]?.[1] || "out"; if (!p.trip) return what(p.at) === "at home" && (this.day > 0.8 || this.day < 0.03) ? "asleep" : what(p.at); const o = p.trip.to, how = p.trip.ride ? "riding" : "walking"; return o.id === p.h ? `${how} home` : o.id === p.j ? `${how} to work` : `${how} ${ERRAND[ek(o)]?.[0] || "out"}`;
  }

  // ---- the day: who goes where, and when
  morning() {
    const s = this.sim, winter = (s.season >= 5 || s.season === 0 ? 0.55 : 1) * (this.wet > 0.3 ? 0.5 : 1), L = this.todo = []; this.k = 0; this.day = 0; const places = {}; for (const o of s.b) if (ERRAND[ek(o)]) (places[ek(o)] ||= []).push(o);
    const fair = this.fair = this.sim.season === 4 && this.sim.pop > 40 && this.sim.has("market");   // the harvest fair: half the town goes
    const errand = p => { const h = this.at.get(p.h); if (!h) return null; const ks = Object.keys(places); const wt = k => ERRAND[k][2] * (fair && k === "market" ? 7 : 1); let w = ks.reduce((a, k) => a + wt(k), 0) * R(); for (const k of ks) if ((w -= wt(k)) <= 0) { const near = places[k].filter(o => o.id !== p.h).sort((a, b) => Math.hypot(a.i - h.i, a.j - h.j) - Math.hypot(b.i - h.i, b.j - h.j)); return near.length ? near[Math.floor(R() * R() * Math.min(near.length, 8))].id : null; } return null; };
    for (const p of this.all) {
      if (!p.h) continue; const a = this.age(p); if (a < 4) continue;
      if (p.j) { if (R() < 0.03) continue; const t = 0.03 + R() * 0.11; L.push([t, p, p.j]); const off = 0.47 + R() * 0.1; let e = null; const h = places.inn && a > 16 && R() < (p.x ? 0.12 : 0.34) && this.at.get(p.h), inn = h && places.inn.reduce((m, o) => Math.hypot(o.i - h.i, o.j - h.j) < Math.hypot(m.i - h.i, m.j - h.j) ? o : m); if (inn && Math.hypot(inn.i - h.i, inn.j - h.j) < 16 && inn.id !== p.j) L.push([off, p, inn.id], [off + 0.13 + R() * 0.1, p, 0]); else if (R() < (fair ? 0.6 : 0.22 * winter) && (e = errand(p))) L.push([off, p, e], [off + 0.07 + R() * 0.05, p, 0]); else L.push([off, p, 0]); continue; }
      if (a >= 6 && a < 14 && places.school && s.season !== 4 && R() < 0.9) { const h = this.at.get(p.h), sc = h && places.school.reduce((m, o) => Math.hypot(o.i - h.i, o.j - h.j) < Math.hypot(m.i - h.i, m.j - h.j) ? o : m); if (sc && Math.hypot(sc.i - h.i, sc.j - h.j) < 14) { L.push([0.05 + R() * 0.05, p, sc.id], [0.3 + R() * 0.035, p, 0]); if (R() < 0.35) { const e = errand(p), t = 0.42 + R() * 0.1; if (e) L.push([t, p, e], [t + 0.08, p, 0]); } continue; } }
      if (R() < (fair ? 0.92 : (a < 14 ? 0.6 : a > 65 ? 0.35 : 0.65) * winter)) { const e = errand(p), t = 0.1 + R() * 0.36; if (e) L.push([t, p, e], [t + 0.09 + R() * 0.1, p, 0]); }
    }
    L.sort((a, b) => a[0] - b[0]);
  }
  step(dt, day, pace) {
    if (day < this.day - 0.3) this.morning(); this.day = day; while (this.k < this.todo.length && this.todo[this.k][0] <= day) { const [, p, to] = this.todo[this.k++]; if (!p.gone) this.send(p, to || p.h); }
    const T = this.trips, ahead = new Map(); for (const t of T) if (t.ride && t.leg === 1) { const k = Math.floor(t.x / 10) * 1000 + Math.floor(t.z / 10); ahead.has(k) ? ahead.get(k).push(t) : ahead.set(k, [t]); }
    // a coach keeps behind the one in front
    const held = t => { const X = Math.floor(t.x / 10), Z = Math.floor(t.z / 10), sx = Math.sin(t.a), sz = Math.cos(t.a); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of ahead.get((X + a) * 1000 + Z + b) || []) { if (o === t) continue; const dx = o.x - t.x, dz = o.z - t.z, f = dx * sx + dz * sz; if (f >= 0 && f < 13 && Math.abs(dx * sz - dz * sx) < 1.6 && Math.sin(o.a) * sx + Math.cos(o.a) * sz > 0.5 && (f > 0.01 || T.indexOf(o) < T.indexOf(t))) return true; } return false; };
    // neighbours who meet in the street stop for a word, face to face, then go their ways
    const met = new Map(), E = this.ear; let busy = 0; for (const t of T) if (t.chat > 0) busy++; for (const t of T) { if (t.ride || t.wait > 0 || t.still || t.chat > 0 || t.pause > 0 || t.cool > 0 || t.k < 2 || t.k > t.pts.length - 4 || this.age(t.p) < 14) continue; const k = Math.floor(t.x / 4) * 1000 + Math.floor(t.z / 4), o = met.get(k); if (!o) { met.set(k, t); continue; } const dx = o.x - t.x, dz = o.z - t.z, l = Math.hypot(dx, dz); if (l < 0.95 || l > 3) continue;
      const near = E && Math.abs(t.x - E[0]) < E[2] && Math.abs(t.z - E[1]) < E[2]; if (!near && busy > 6 + T.length * 0.12) continue; if (R() > (near ? 0.5 : 0.25)) { t.cool = near ? 3 : 10; continue; } const n = 7 + R() * 12; busy += 2; met.delete(k); t.chat = o.chat = n; t.a = Math.atan2(dx, dz); o.a = Math.atan2(-dx, -dz); t.with = o.p.id; o.with = t.p.id; }
    // fire: nobody goes to a burning building or stands about beside one. Those who were there leave, those walking towards it turn back the way they came, and anybody near steps out
    { this.fireT = (this.fireT || 0) - dt; if (this.fireT <= 0) { this.fireT = 0.4; this.fires = this.sim.b.filter(o => o.fire && o.cx != null); } const F = this.fires;
      if (F.length) for (const t of T) { if (t.done || t.x === undefined) continue; let near = 1e9, f = null; for (const o of F) { const d = Math.hypot(o.cx - t.x, o.cz - t.z) - Math.max(o.w, o.d) * 4; if (d < near) { near = d; f = o; } }
        if (t.to.fire && t.still) { t.wait = 0; t.done = 1; const h = this.at.get(t.p.h); if (h && !h.fire && h !== t.to) t.p.then = t.p.h; continue; }
        if (near > 34) { t.hot = 0; continue; } if (t.chat > 0) { t.chat = 0; t.cool = 60; } t.pause = 0; t.cool = Math.max(t.cool || 0, 5);
        if (t.still) { if (near < 26 && t.to !== this.at.get(t.p.h) && t.to.id !== t.p.j) { t.wait = 0; t.done = 1; const h = this.at.get(t.p.h); if (h && !h.fire && h !== t.to) t.p.then = t.p.h; } continue; }
        const was = t.hot || 1e9; t.hot = near; if (t.ride || !t.from || t.fled === f.id) continue;
        if (t.to.fire || near < 20 && near < was - 0.01) { t.fled = f.id; const back = [[t.x, t.z], ...t.pts.slice(0, t.k + 1).reverse()]; if (back.length < 2) back.push([t.x, t.z]); t.pts = back; t.k = 0; t.u = 0; const to = t.from; t.from = t.to; t.to = to; t.p.then = 0; } } }
    // coming up to the same door, people fall into line: nobody walks into the back of the one in front, and each waits a pace behind until the way is clear
    { const Q = new Map(); for (const t of T) { t.held = 0; if (t.still || t.done || t.ride || t.x === undefined || !t.pts || t.wait > 0) continue; const e = t.pts[t.pts.length - 1], r = Math.hypot(t.x - e[0], t.z - e[1]); if (r > 18) continue; (Q.get(t.to) || Q.set(t.to, []).get(t.to)).push([r, t]); }
      for (const l of Q.values()) { if (l.length < 2) continue; l.sort((a, b) => a[0] - b[0]); for (let i = 1; i < l.length; i++) if (l[i][0] - l[i - 1][0] < 0.95) { l[i][1].held = 1; l[i][0] = Math.max(l[i][0], l[i - 1][0] + 0.5); } } }
    for (const t of T) {
      if (t.chat > 0 && this.sim.shutAt && t.x !== undefined && this.sim.shutAt(t.x, t.z)) t.chat = 0; if (t.pause > 0 && t.k > 1 && t.k < t.pts.length - 3 && this.sim.shutAt && t.x !== undefined && this.sim.shutAt(t.x, t.z)) t.pause = 0; if (t.chat > 0) { t.chat -= dt * Math.min(pace, 3); if (t.chat <= 0) t.cool = 90; continue; } if (t.cool > 0) t.cool -= dt * pace;
      if (t.wait > 0) { t.wait -= dt * pace; if (t.wait <= 0) t.done = 1; continue; } if (t.pause > 0) { t.pause -= dt * Math.min(pace, 3); continue; } if (t.ride && t.leg === 1 && t.a !== undefined && held(t)) { if ((t.stuck = (t.stuck || 0) + dt * pace) < 25) continue; } else if (t.stuck) t.stuck = 0;      // (once it gets moving the patience starts over)
      let d = t.held ? 0 : dt * pace * (t.ride && t.leg === 1 ? DRIVE : WALK * t.v); if (d > 0 && this.sim.shutAt && t.x !== undefined) { const a = t.pts[t.k], b = t.pts[t.k + 1]; if (b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = t.ride && t.leg === 1 ? 7 : 2.5; if (this.sim.shutAt(t.x + (b[0] - a[0]) / l * r, t.z + (b[1] - a[1]) / l * r) && !this.sim.shutAt(t.x, t.z)) d = 0; else if (this.sim.shutAt(t.x, t.z)) d *= 1.8; } }      // (the bridge is up for a ship: wait at the edge)
      while (d > 0 && !t.done && !(t.wait > 0)) { const a = t.pts[t.k], b = t.pts[t.k + 1]; if (!b) { this.arrive(t); break; } const l = Math.hypot(b[0] - a[0], b[1] - a[1]), left = l - t.u; if (d < left) { t.u += d; t.walked += d; d = 0; } else { d -= left; t.walked += left; t.u = 0; t.k++; if (!t.ride && t.pts.sb && t.k === t.pts.length - 2) { t.pause = 0.7; t.knock = 1; d = 0; }      // (a hand to the latch before going in)
          if (t.ride) { const l = t.k < 1 ? 0 : t.k >= t.pts.length - 2 ? 2 : 1; if (l !== t.leg) { t.leg = l; t.pause = BOARD; d = 0; if (l === 2) { const px = t.pts[t.k][0], pz = t.pts[t.k][1]; this.parked = this.parked.filter(q => Math.hypot(q.x - px, q.z - pz) > 5); } if (l === 2) t.a = along(t.pts.vb, t.a); if (l === 2) this.parked.push({ x: t.pts[t.k][0], z: t.pts[t.k][1], a: t.a, v: t.ride, id: t.p.id, ttl: 40 }); } } } }
      const a = t.pts[t.k], b = t.pts[t.k + 1]; if (b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; t.x = a[0] + (b[0] - a[0]) * t.u / l; t.z = a[1] + (b[1] - a[1]) * t.u / l; const w = Math.atan2(b[0] - a[0], b[1] - a[1]); if (t.a === undefined) t.a = w; t.a += Math.atan2(Math.sin(w - t.a), Math.cos(w - t.a)) * Math.min(1, dt * 7 * Math.max(1, pace)); }
    }
    if (this.parked.length) { for (const q of this.parked) q.ttl -= dt * pace; if (this.parked[0].ttl < 0) this.parked.shift(); }
    if (T.some(t => t.done)) { this.trips = T.filter(t => !t.done); for (const t of T) if (t.done && t.p.trip === t) { const p = t.p; p.trip = null; if (p.gone) continue; if (p.then) { const q = p.then; p.then = 0; this.send(p, q); } } }
  }
  // a place on a bench: whichever is free, facing the table; with none free they stand a moment and go
  // the seats a place has: two to every square of seating laid out on its plan, where they are and which way they face
  seatsOf(o) { const p = o.plan; if (!p?.g || !p.W || !p.g.includes("s")) return null; const a = (o.rot || 0) * Math.PI / 2 + (o.skew || 0), ca = Math.cos(a), sa = Math.sin(a), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, L = []; for (let z = 0; z < p.D; z++) for (let x = 0; x < p.W; x++) if (p.g[z * p.W + x] === "s") for (const q of [-0.52, 0.52]) { const lx = (x + 0.5 - p.W / 2) * CELL, lz = (z + 0.5 - p.D / 2) * CELL + q; L.push([cx + lx * ca + lz * sa, cz - lx * sa + lz * ca, a + (q < 0 ? 0 : Math.PI)]); } return L; }
  sitAt(t) { const o = t.to, L = this.seatsOf(o); if (!L) return false; const used = new Set(); for (const q of this.trips) if (q !== t && q.to === o && q.seat != null) used.add(q.seat); const n0 = t.p.id % L.length; for (let k = 0; k < L.length; k++) { const n = (n0 + k * 7) % L.length; if (used.has(n)) continue; t.seat = n; t.sit = 1; [t.x, t.z, t.a] = L[n]; t.wait = 20 + R() * 26; return true; } return false; }
  seat(t) { const o = t.to; if (o.kind !== "tables") return; const used = new Set(); for (const q of this.trips) if (q !== t && q.to === o && q.seat != null) used.add(q.seat); let n = -1; for (let k = 0; k < 12; k++) { const c = (k * 5 + t.p.id) % 12; if (!used.has(c)) { n = c; break; } } if (n < 0) { t.wait = 1.5; return; }
    const a = (o.rot || 0) * Math.PI / 2 + (o.skew || 0), tb = Math.floor(n / 4), s = n % 4, lx = (s % 2 ? 0.45 : -0.45) + [-0.2, 0.3, -0.1][tb], lz = (tb - 1) * 2.1 + (s < 2 ? -0.62 : 0.62), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF;
    t.seat = n; t.sit = 1; t.x = cx + lx * Math.cos(a) + lz * Math.sin(a); t.z = cz - lx * Math.sin(a) + lz * Math.cos(a); t.a = a + (s < 2 ? 0 : Math.PI); t.wait = 20 + R() * 26; }
  arrive(t) { const p = t.p; p.at = t.to.id; if (t.to.kind === "tables" && this.at.has(t.to.id) && t.to.id !== p.j) { t.still = 1; t.wait = 1; this.seat(t); return; } if (OUTDOORS[t.to.kind] && t.to.id !== p.j && this.at.has(t.to.id)) { if ((t.to.kind === "inn" || t.to.kind === "market" || t.to.kind === "garden") && (t.to.kind === "market" || R() < 0.85) && this.sitAt(t)) { t.still = 1; return; } t.wait = (t.to.kind === "inn" ? 14 + R() * 22 : 8 + R() * 10) * (p.then ? 0.7 : 1) * (this.fair && t.to.kind === "market" ? 1.8 : 1); t.still = 1; } else t.done = 1; }
  // somewhere to stand at a place that isn't on top of whoever is already standing there
  spot(to) { const near = this.trips.filter(t => t.still && t.to === to); let best = null, far = -1; for (let n = 0; n < 7; n++) { const d = this.door(to); let m = 9; for (const t of near) m = Math.min(m, Math.hypot(t.x - d[0], t.z - d[1])); if (m > far) far = m, best = d; if (m >= 1.1) break; } return best; }
  send(p, id) {
    if (p.trip) { if (p.trip.wait > 0) p.trip.done = 1, p.trip = null; else { p.then = id; return; } } const to = this.at.get(id), from = this.at.get(p.at) || this.at.get(p.h); if (!to || !from || to === from) { if (to) p.at = id; return; }
    if (to.fire || OUTDOORS[to.kind] && id !== p.j && (this.fires || []).some(o => Math.hypot(o.cx - to.cx, o.cz - to.cz) < 30 + Math.max(o.w, o.d) * 4)) return;      // (nobody sets out for a building on fire, or to take the air beside one)
    // a long way to go, and no carriage of one's own: down to the stables first, if there is one near, and ride from there
    if (from.kind !== "stables" && to.kind !== "stables" && !this.owns(p, from, to) && this.age(p) > 15 && Math.abs(from.i - to.i) + Math.abs(from.j - to.j) > 15) { let st = null, bd = 9; for (const o of this.sim.b) if (o.kind === "stables") { const d = Math.hypot(o.i - from.i, o.j - from.j); if (d < bd) { bd = d; st = o; } } if (st && this.gate(st) && this.gate(from) && this.trips.reduce((n, t) => n + (t.ride === 1 || t.to.kind === "stables" && t.p.then ? 1 : 0), 0) < this.horses()) { p.then = id; id = st.id; return this.send(p, id); } }      // (nobody walks down to the stables for a horse that is already out, or spoken for)
    let walking = 0, here = 0, stood = 0; for (const t of this.trips) { if (t.stood) { stood++; if (t.to === to) here++; } else walking++; }
    const pts = walking < (this.sim.plague ? Math.min(this.max, 40 + this.sim.pop * 0.08) : this.max) ? this.route(from, to, p) : null;      // (in a plague most stay indoors: the streets empty)
    // too many abroad to draw this one walking: they are simply there, and if it's somewhere people stand about, they stand
    if (!pts) { p.at = id; const room = OUTDOORS[to.kind] && id !== p.j ? (to.kind === "market" ? (this.fair ? 26 : 9) : to.kind === "tables" ? 12 : to.kind === "inn" ? 8 : to.kind === "garden" ? 6 : 3) : 0; if (here < room && stood < 150) { const d = this.spot(to); p.trip = { p, to, pts: [d, d], k: 0, u: 0, walked: 0, v: 1, ride: 0, leg: 0, x: d[0], z: d[1], a: R() * 6.28, wait: (to.kind === "inn" ? 14 + R() * 22 : 8 + R() * 10) * (this.fair && to.kind === "market" ? 1.8 : 1), still: 1, stood: 1 }; this.seat(p.trip); this.trips.push(p.trip); } return; }
    p.trip = { p, to, from, pts, k: 0, u: 0, walked: p.v * 2, v: (0.85 + p.v * 0.35) * (this.age(p) > 4 && this.age(p) < 13 ? 1.7 : 1), ride: pts.ride, va: pts.va, leg: 0, x: pts[0][0], z: pts[0][1] }; this.trips.push(p.trip);
  }

  // horses for hire: three to a livery stable
  horses() { let n = 0; for (const o of this.sim.b) if (o.kind === "stables" && !o.rise) n += 3; return Math.min(18, n); }
  owns(p, from, to) { const h = this.at.get(p.h); return !!h?.look?.extras?.coach && (from === h || to === h); }
  // ---- finding the way
  changed() { this.fields.clear(); this.near.clear(); this.at = new Map(this.sim.b.map(o => [o.id, o])); for (const p of this.all) if (!this.at.has(p.at)) p.at = p.h;
    // a place pulled down or burnt out under people going to it, or sitting at it: they get up, or turn back the way they came, and go home
    for (const t of this.trips) { if (t.done || this.at.has(t.to.id)) continue; const p = t.p, home = this.at.get(p.h);
      if (t.still || t.ride || !t.from || !this.at.has(t.from.id) || !t.pts || t.x === undefined) { t.done = 1; t.wait = 0; t.chat = 0; if (home && home !== t.to) p.then = p.h; continue; }
      t.pts = [[t.x, t.z], ...t.pts.slice(0, t.k + 1).reverse()]; if (t.pts.length < 2) t.pts.push([t.x, t.z]); t.k = 0; t.u = 0; t.chat = 0; t.pause = 0; const back = t.from; t.from = t.to; t.to = back; p.then = back !== home && home ? p.h : 0; } }
  // the doorstep of a building with a door we know: [x, z] a stride out from it (in < 0) or a stride inside (in > 0)
  sill(o, inn) { const d = !OUTDOORS[o.kind] && !o.draft && doorOf(o); if (!d) return null; const [fx, fz] = facing(o), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, ry = d[2] || 0, z = d[1] - inn * Math.cos(ry), x = d[0] - inn * Math.sin(ry); return [cx + fx * z + fz * x, cz + fz * z - fx * x]; }
  door(o) { const sl = this.sill(o, 0.75); if (sl) return sl; const [fx, fz] = facing(o), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF; if (o.kind === "monument") { const a = R() * 6.28, r = 2.9 + R() * 0.6; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; } return o.kind === "inn" ? (q => [cx + fx * q + fz * (R() - 0.5) * 5.8, cz + fz * q - fx * (R() - 0.5) * 5.8])(3.2 + R() * 1.7) : OUTDOORS[o.kind] ? (f => [cx + (R() - 0.5) * o.w * 4.5 + fx * f, cz + (R() - 0.5) * o.d * 4.5 + fz * f])(o.kind === "market" && this.fair ? 1.5 + R() * 4.5 : 1.5) : [cx + fx * (o.w / 2 * TILE - 1.4), cz + fz * (o.d / 2 * TILE - 1.4)]; }
  // the gate in a building's own hedge, if it has one: whoever goes in or out goes by it
  wicket(o) { const p = o.plan; if (!p?.g || !p.g.includes("g") || o.cx == null) return null; if (o.wk?.p === p) return o.wk.at; const d = doorOf(o) || [0, 0], W = p.W, D = p.D, a = o.rot * Math.PI / 2 + (o.skew || 0), ca = Math.cos(a), sa = Math.sin(a); let best = null, bd = 1e9; p.g.forEach((t, i) => { if (t !== "g") return; const lx = (i % W + 0.5 - W / 2) * CELL, lz = (Math.floor(i / W) + 0.5 - D / 2) * CELL, q = Math.hypot(lx - d[0], lz - d[1]); if (q < bd) { bd = q; best = [o.cx + lx * ca + lz * sa, o.cz - lx * sa + lz * ca]; } }); o.wk = { p, at: best }; return best; }
  gate(o) {                                                // the bit of street before the door
    if (this.near.has(o.id)) return this.near.get(o.id); const s = this.sim, [fx, fz] = D4[o.rot] || D4[0], mx = o.i + (o.w - 1) / 2, mz = o.j + (o.d - 1) / 2, c = [(o.i + o.w / 2) * TILE - HALF, (o.j + o.d / 2) * TILE - HALF], linked = (i, j) => D4.some(([a, b]) => s.isRoad(i + a, j + b)); let best = null;
    // the nearest bit of street that runs on somewhere and can be walked to from the door: not over the river, a wall or somebody else's house
    for (let r = 1; r < 12 && !best; r++) { const L = []; for (let j = o.j - r; j < o.j + o.d + r; j++) for (let i = o.i - r; i < o.i + o.w + r; i++) { if (!s.isRoad(i, j) || !linked(i, j)) continue; L.push([Math.hypot(i - mx - fx * o.w * 0.5, j - mz - fz * o.d * 0.5), i, j]); }
      L.sort((a, b) => a[0] - b[0]); for (const [, i, j] of L) if (this.overland([c, [tx(i), tx(j)]], o)) { best = [i, j]; break; } }
    this.near.set(o.id, best); return best;
  }
  // can somebody walk this line over open ground: no water but a bridge, no wall, no house or yard but the ones they come from and go to
  overland(pts, ...own) {
    const s = this.sim, ids = new Set(own.filter(Boolean).map(o => o.id));
    for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (TILE / 4)));
      for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n, i = Math.floor((x + HALF) / TILE), j = Math.floor((z + HALF) / TILE); if (!inside(i, j)) return false; if (s.isWater(i, j) && !s.isRoad(i, j)) return false; const g = s.grid[idx(i, j)]; if (g > 0 && !ids.has(g) && s.at(i, j)?.kind !== "lot") return false; } }
    return true;
  }
  bay(o) { const g = this.gate(o); if (!g) return null; const gx = tx(g[0]), gz = tx(g[1]), cx = (o.i + o.w / 2) * TILE - HALF, cz = (o.j + o.d / 2) * TILE - HALF, dx = cx - gx, dz = cz - gz, h = Math.abs(dx) >= Math.abs(dz), sx = h ? Math.sign(dx) : 0, sz = h ? 0 : Math.sign(dz); const L = this.sim.land, bx = gx + sx * TILE * 0.36 + sz * 1.2, bz = gz + sz * TILE * 0.36 + sx * 1.2; if (L.wet(bx, bz) < 30 || L.wet(gx, gz) < 30) return [gx + sz * 1.1, gz + sx * 1.1, Math.atan2(sz, sx)];      // on a bridge or a quay there is no verge to pull on to: stop in the roadway
    return [bx, bz, Math.atan2(sz, sx)]; }
  field(i, j) {
    const key = idx(i, j); let f = this.fields.get(key); if (f) return f; f = new Uint16Array(N * N); f[key] = 1; let q = [[i, j]]; while (q.length) { const n = []; for (const [a, b] of q) for (const [u, v] of this.sim.streetSteps(a, b)) { if (!f[idx(u, v)]) { f[idx(u, v)] = f[idx(a, b)] + 1; n.push([u, v]); } } q = n; }
    this.fields.set(key, f); return f;
  }
  route(from, to, p) {
    const A = this.door(from), B = this.door(to), g = this.gate(from), h = this.gate(to), f = g && h && this.field(...h);
    const sa = this.sill(from, -1.1), sb = this.sill(to, -1.1); if (!f || !f[idx(...g)]) { if (Math.hypot(A[0] - B[0], A[1] - B[1]) >= 9 * TILE) return null; const l = [A, sa, this.wicket(from), this.wicket(to), sb, B].filter(Boolean); return this.overland(l, from, to) ? l : null; }                 // (no street between them: over the grass, if it isn't far and nothing stands in the way)
    const c = [g]; let [i, j] = g; while (f[idx(i, j)] > 1) { const o = this.sim.streetSteps(i, j).filter(([a, b]) => f[idx(a, b)] === f[idx(i, j)] - 1); const last = c.length > 1 && [2 * i - c.at(-2)[0], 2 * j - c.at(-2)[1]], on = last && o.find(q => q[0] === last[0] && q[1] === last[1]); const nx = on || o[Math.floor((p.v || 0) * o.length)] || o[0]; if (!nx) break; [i, j] = nx; c.push([i, j]); }        // (a street changed under the map of the way: go as far as it leads)
    const cars = this.horses(), own = this.owns(p, from, to), ride = this.age(p) > 5 && (own ? c.length > 7 : from.kind === "stables" && c.length > 9) && this.trips.reduce((n, t) => n + (t.ride ? 1 : 0), 0) < cars + (own ? 2 : 0) ? own ? 2 : 1 : 0, lane = ride ? 1.25 : 1.9 + ((p.id * 7) % 10) * 0.15, out = [A];                           // keep to the right; walkers along the edge
    c.forEach(([a, b], k) => { const P = c[k - 1] || c[k], Q = c[k + 1] || c[k]; let dx = Q[0] - P[0], dz = Q[1] - P[1]; const x = tx(a), z = tx(b); if (c.length === 1) { const s = Math.sign((A[0] - x) * 1 || 1); out.push([x, z]); return; } const d1 = [c[k][0] - P[0], c[k][1] - P[1]], d2 = [Q[0] - c[k][0], Q[1] - c[k][1]], ox = -(k ? d1[1] : 0) - (k < c.length - 1 && !(k && d1[1] === d2[1] && d1[0] === d2[0]) ? d2[1] : 0), oz = (k ? d1[0] : 0) + (k < c.length - 1 && !(k && d1[1] === d2[1] && d1[0] === d2[0]) ? d2[0] : 0); const ln = this.sim.isWater(a, b) ? Math.min(lane, 2.2) : lane; out.push([x + ox * ln, z + oz * ln]); });       // (inside the rails on a bridge)
    if (c.length === 1) out[1] = [(A[0] + B[0]) / 2 * 0.4 + out[1][0] * 0.6, (A[1] + B[1]) / 2 * 0.4 + out[1][1] * 0.6]; { const w = !ride && this.wicket(from); if (w) out.splice(1, 0, w); } const chk = l => { let sm = l; for (let q = 0; q < 2 && sm.length > 2; q++) { const n = [sm[0]]; for (let k = 0; k < sm.length - 1; k++) { const a = sm[k], b = sm[k + 1]; n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } n.push(sm.at(-1)); sm = n; } return sm; };
    if (ride) { const ba = this.bay(from), bb = this.bay(to), d = chk([ba, ...out.slice(1), bb]), r = [A, ...d, B]; r.ride = ride; r.va = along(ba[2], Math.atan2(d[1][0] - d[0][0], d[1][1] - d[0][1])); r.vb = bb[2]; return r; }
    { const w = this.wicket(to); if (w) out.push(w); } out.push(B); let sm = out; for (let q = 0; q < 2 && sm.length > 2; q++) { const n = [sm[0]]; for (let k = 0; k < sm.length - 1; k++) { const a = sm[k], b = sm[k + 1]; n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } n.push(sm.at(-1)); sm = n; }       // (nobody turns a corner square)
    if (sa) sm.splice(1, 0, sa); if (sb) sm.splice(sm.length - 1, 0, sb); sm.ride = ride; sm.sa = !!sa; sm.sb = !!sb; return sm;
  }
}
