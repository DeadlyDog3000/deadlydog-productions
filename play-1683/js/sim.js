// The town's books. Everything that decides who wins is here, and nothing here draws.
import { NATURES, ASKS, natureDay, natureYear, quayTrade, quayPrice, madeMore, armCost, fightWell, natureUp } from "./character.js";
import { countryDay, countryYear, demand, offerJob, ASKS as VILLAGE_ASKS } from "./country.js";
import { N, idx, inside, hash, rng, Land, tx, tz } from "./land.js";
import { rivalYear, expoDay } from "./rival.js";
import { linesDay, linesYear, fuelPrice, breadPrice, lineKeep } from "./rails.js";
import { voteYear, voteDay, outWhy } from "./votes.js";
import { LATE_ASKS, LATE_KEYS } from "./late.js";
import { foeOf, treaty, nameOf as realmName } from "./atlas.js";
import { PER, BIGGEST, widen, dims, emptyLot, landPrice, CAN_PLAN, defaultPlan, asLot, stats, sleeps, size, typeOf, wrong, planCost, charm } from "./plan.js";

export const START = 1683, END = 1900, RUIN = -100000;
// seven days to the year, one for each season of the picture: 1,519 of them from 1683 to 1900
export const TURNS = 7, HARVEST = 4, WINTER = 6, YEAR = [0, 1, 2, 3, 4, 5, 6], part = s => { const k = YEAR.findIndex(v => v >= s); return k < 0 ? 0 : k; };
export const SEASONS = ["Spring", "Spring", "Summer", "Summer", "Harvest", "Winter", "Winter"];
const Q = 4 / TURNS;            // rates below were set by the quarter; this turns them into a turn's's worth

// what a town of each age is asked to become. Each is worth a purse from the crown, and the whole set a charter the town keeps for good
const up = (s, k) => s.b.some(o => o.kind === k && !o.draft && !o.rise);
export const AMBITIONS = [null,
  [["market", "A market town", "A market, and eighty people to buy at it", s => up(s, "market") && s.pop >= 80, 300], ["winter", "Bread for the winter", "A granary, and 150 measures of corn in store", s => up(s, "granary") && s.food >= 150, 200], ["parish", "A parish of its own", "A church", s => up(s, "church"), 250], ["hall", "A seat for the council", "A town hall", s => up(s, "townhall"), 400]],
  [["lettered", "A lettered town", "A school and an infirmary", s => up(s, "school") && up(s, "infirmary"), 600], ["safe", "Safe streets", "A watch house and an engine house", s => up(s, "watch") && up(s, "firehouse"), 500], ["three", "Three hundred souls", "300 people living here", s => s.pop >= 300, 800], ["chest", "A full chest", "6,000 thalers in the treasury", s => s.gold >= 6000, 300]],
  [["works", "Smoke on the skyline", "A brickworks and a factory", s => up(s, "brickworks") && up(s, "factory"), 1200], ["six", "Six hundred souls", "600 people living here", s => s.pop >= 600, 1500], ["proud", "Something to be proud of", "One of the wonders, finished", s => s.b.some(o => KINDS[o.kind].wonder && !o.rise && !o.draft), 2000], ["content", "A contented town", "400 people or more, and a mood of 65", s => s.pop >= 400 && s.mood >= 65, 1000]],
  [["rails", "The railway comes", "The Grand Terminus", s => up(s, "station"), 3000], ["gas", "Gaslight", "A gasworks", s => up(s, "gasworks"), 1500], ["thousand", "A thousand souls", "1,000 people living here", s => s.pop >= 1000, 3000], ["terraces", "Brick terraces", "Eight houses grown to their full height", s => s.b.filter(o => o.kind === "house" && o.level >= 4).length >= 8, 2000]],
];
// deeds: done at any time, in any age, and remembered. They are what the middle of a long game is for
export const DEEDS = [
  ["walled", "A walled town", "Ring the town with a wall and gates", s => s.walled() >= 0.8 && s.pop >= 100, 600],
  ["held", "Held the town", "Beat the raiders off", s => (s.wins || 0) >= 1, 500],
  ["black", "A year in the black", "A whole year earning more than the town spends, building aside, and nothing owed", s => s.gold >= 0 && s.books.length >= TURNS && s.yearNet() > 0, 400],
  ["fed", "Bread of its own", "A year with 150 people and no bread bought in", s => !!s.fedYear, 400],
  ["clear", "Debts paid", "Clear a debt of 2,000 thalers or more", s => (s.worstDebt || 0) <= -2000 && s.gold >= 0, 300],
  ["merchant", "Known on the Exchange", "Fill three merchants' contracts", s => (s.dealsDone || 0) >= 3, 800],
  ["loyal", "Loyal to the crown", "Answer the crown's call in a war", s => (s.favour || 0) >= 1, 500],
  ["expo", "The world came here", "Hold a great exhibition that pays for itself", s => !!s.expoPaid, 5000],
  ["first", "The first town", "Stand ahead of the rival town for ten years", s => (s.rival?.led || 0) >= 10, 5000],
  ["country", "Lord of the country round", "Bring all four villages under the town", s => (s.villages || []).filter(v => v.joined).length >= 4, 8000],
  ["served", "The crown's right hand", "Finish five of the crown's commissions", s => (s.jobsDone || 0) >= 5, 4000],
  ["siege", "A long siege", "Hold out five days against a strong party with guns", s => (s.siegeHeld || 0) >= 1, 1000],
];
const MARTS = ["Hamburg", "Amsterdam", "Leipzig", "Danzig", "Antwerp", "Bremen", "Frankfurt", "Lyon", "Venice", "Bristol"], WARES = { goods: ["goods", 4.5], food: ["bushels of corn", 0.7], wood: ["loads of timber", 1.1] };
// a merchant's offer: what the town makes most of, a year's worth to deliver, at well over the market's price
function offer(s) { const R = s.rand, made = { goods: (s.madeGoods || 0) * TURNS, food: s.food > s.pop + 60 && !s.boughtFood && !s.hungry ? s.food - s.pop : 0, wood: s.wood > 50 ? s.b.filter(o => o.kind === "woodcutter").length * TURNS * 4 : 0 }, ok = Object.keys(made).filter(k => made[k] >= 20).sort((a, b) => made[b] - made[a]); if (!ok.length) return null; const what = ok[R() < 0.7 || ok.length < 2 ? 0 : 1];
  const n = Math.max(20, Math.round(made[what] * (0.35 + R() * 0.25) / 10) * 10), pay = Math.round(n * WARES[what][1] * (1.6 + R() * 0.5) / 10) * 10, from = MARTS[Math.floor(R() * MARTS.length)]; return { deal: { from, what, n, got: 0, pay, by: (s.days || 0) + TURNS + 2 }, s: `A factor from ${from} has come up the road with a letter of credit. He will take ${n} ${WARES[what][0]} off the town's hands, delivered inside a year, for ${pay.toLocaleString("en-GB")} thalers: far more than they would fetch at home. His wagons take what is ready as it is made. If the town cannot deliver, word gets round the Exchange.`, gets: `${pay.toLocaleString("en-GB")} thalers, for ${n} ${WARES[what][0]} within a year` }; }
export const CHARTERS = [null, "Market rights", "A royal charter", "A seat in the diet", "The freedom of the city"];
// town works: great undertakings paid for once out of the treasury, for the whole town, bought at the town hall. A bigger town pays more for each, by more than its size, and what is already built has to grow with it: the yearly upkeep follows what the work would cost today
export const WORKS = {
  paving:     { name: "Paved streets", age: 2, cost: s => (1500 + 30 * s.townStreets().length) * s.dearness(), t: "Level stone, kerbs and a gutter down each side of every street with houses on it. Lanes out to the farms stay dirt, and you can still pave any stretch yourself, or take it up again, from the Roads menu.", did: "The paviours have been down every street in the town. People stop to look at their own front doors." },
  sewers:     { name: "Sewers and clean water", age: 3, cost: s => (6000 + 25 * s.pop) * s.dearness(), t: "Brick sewers under the streets and water piped down from above the town. Plague rarely gets a hold, and every sickness takes fewer.", did: "The last sewer is bricked over and the standpipes run clean. The doctors say they have never seen the town so well." },
  embankment: { name: "River embankment", age: 3, cost: s => (9000 + 8 * s.pop) * s.dearness(), river: 1, t: "Dressed stone walls along the water, high enough for the worst spring. The river stays where it belongs.", did: "The embankment is finished. People walk along the top of it on a Sunday, and the cellars by the water stay dry." },
  tramway:    { name: "Horse tramway", age: 4, cost: s => (12000 + 35 * s.pop) * s.dearness(), t: "Rails down the main streets and a car every quarter of an hour. People can live further from their work and still be there by seven, and better work pays better tax.", did: "The first car ran this morning, full and with boys hanging off the back. Half the town rode it just to see." },
};
export const PAVE = 15;        // thalers to pave one square of street
const RURAL = { farm: 1, woodcutter: 1, mill: 1, lot: 1, cemetery: 1, rubble: 1 };
export const worksMood = s => (s.works?.paving ? 2 : 0) + (s.works?.sewers ? 1 : 0) + (s.works?.tramway ? 3 : 0);
export const AGES = [
  null,
  { name: "The Baroque Town", year: 1683, pop: 0, line: "Timber frames, a market cross and the parish bell." },
  { name: "The Enlightenment", year: 1750, pop: 90, line: "Brick fronts and tall windows. The council has begun to speak of drains, physicians and public walks." },
  { name: "The Age of Steam", year: 1800, pop: 220, line: "Old privileges fall and chimneys rise. A factory does in a week what the guild did in a year." },
  { name: "The Victorian Age", year: 1845, pop: 450, line: "Iron rails, gaslight and tall brick terraces. The railway company has staked its line north of the town." },
];

// w,d in tiles; cost in thalers; wood in loads; jobs; upkeep a year; reach in tiles
export const KINDS = {
  road:      { name: "Street", w: 1, d: 1, cost: 5, wood: 0, upkeep: 0, age: 1, text: "Drag to lay one. Everything must stand on a street. Over water it becomes a bridge, at eight times the price." },
  lot:       { name: "Lot", w: 1, d: 1, cost: 15, wood: 0, upkeep: 0.7, age: 1, text: "Buy the ground first, then draw what stands on it. It must touch a street." },
  house:     { name: "House", w: 1, d: 1, cost: 60, wood: 10, upkeep: 1.4, age: 1, text: "Families settle here and pay tax. With a well, market, church, infirmary and garden in reach, the owners rebuild it bigger." },
  farm:      { name: "Farm", w: 3, d: 3, cost: 140, wood: 15, jobs: 8, upkeep: 8, age: 1, text: "One harvest a year, brought in every autumn. The soil by the river is richer. Its lord puts what the harvest earns him into the open ground beside it, a field at a time, as the town grows: leave it room." },
  woodcutter:{ name: "Woodcutter", w: 1, d: 1, cost: 90, wood: 0, jobs: 4, upkeep: 8, age: 1, reach: 6, text: "Fells the trees around it. They grow back slowly; a bare hillside yields nothing." },
  mill:      { name: "Windmill", w: 1, d: 1, cost: 420, wood: 35, jobs: 2, upkeep: 14, age: 1, text: "Grinds the corn of the farms round it. Each farm within seven plots yields a quarter more." },
  bench:     { name: "Benches", w: 1, d: 1, cost: 18, wood: 2, upkeep: 0.4, age: 1, reach: 3, prop: 1, text: "Two benches on a patch of gravel. Somewhere to sit." },
  shrub:     { name: "Shrubbery", w: 1, d: 1, cost: 10, wood: 0, upkeep: 0.3, age: 1, reach: 3, prop: 1, text: "Clipped bushes. They soften a corner." },
  flowers:   { name: "Flower beds", w: 1, d: 1, cost: 14, wood: 0, upkeep: 0.6, age: 1, reach: 3, prop: 1, text: "Beds of whatever is in season." },
  lamp:      { name: "Street lamp", w: 1, d: 1, cost: 30, wood: 1, upkeep: 0.8, age: 2, reach: 3, prop: 1, text: "A lantern on a post, lit at dusk." },
  statue:    { name: "Statue", w: 1, d: 1, cost: 160, wood: 0, upkeep: 0.5, age: 1, reach: 4, prop: 1, text: "Somebody the town is proud of, in stone." },
  fountain:  { name: "Fountain", w: 1, d: 1, cost: 220, wood: 0, upkeep: 2, age: 2, reach: 4, prop: 1, text: "Running water for the look of it. It is not a well." },
  wall:      { name: "Town wall", w: 1, d: 1, cost: 45, wood: 0, upkeep: 0, age: 1, prop: 1, text: "A length of wall with a walk along the top. Drag to draw it, anywhere on dry ground; it needs no street. It joins to its neighbours. Raiders burn less, and the soldiers behind it lose fewer men." },
  well:      { name: "Well", w: 1, d: 1, cost: 50, wood: 4, upkeep: 0.4, age: 1, reach: 8, gone: 1, text: "An old well. Every house has its own pump now." },
  market:    { name: "Market", w: 2, d: 2, cost: 320, wood: 30, jobs: 5, upkeep: 16, age: 1, reach: 12, text: "Feeds the houses near it and sells a little of what the town has over." },
  workshop:  { name: "Workshop", w: 1, d: 1, cost: 240, wood: 20, jobs: 6, upkeep: 16, age: 1, text: "Turns wood into goods: barrels, tools, chairs." },
  stables:   { name: "Livery stables", w: 1, d: 1, cost: 230, wood: 30, jobs: 3, upkeep: 9, age: 1, text: "Horses and a carriage for hire. Anyone with a long way to go walks here first and rides the rest; without one, only a house with its own carriage house rides at all." },
  granary:   { name: "Granary", w: 1, d: 1, cost: 190, wood: 40, jobs: 1, upkeep: 6, age: 1, text: "A dry floor up on stone staddles, out of reach of the rats. Holds four hundred bushels that would otherwise spoil." },
  watch:     { name: "Watch house", w: 1, d: 1, cost: 280, wood: 20, jobs: 4, upkeep: 16, age: 1, reach: 11, text: "A lock-up, a lantern and men who walk the streets at night: constables, in later years. Thieves keep clear of the houses in its reach, and people there sleep easier." },
  firehouse: { name: "Engine house", w: 1, d: 1, cost: 650, wood: 30, jobs: 4, upkeep: 24, age: 2, reach: 13, text: "A hand engine, leather hose and a crew on call. A fire in its reach is nearly always put out." },
  inn:       { name: "Inn", w: 1, d: 1, cost: 260, wood: 25, jobs: 3, upkeep: 10, age: 1, reach: 9, text: "Ale, a fire and the news. Homes in reach are better contented, and people gather at its door of an evening." },
  school:    { name: "School", w: 1, d: 1, cost: 900, wood: 30, jobs: 2, upkeep: 30, age: 2, reach: 12, text: "A schoolmaster, slates and a bell. Homes in reach are better contented, and their children walk there every morning but in harvest." },
  press:     { name: "Newspaper office", w: 1, d: 1, cost: 850, wood: 30, jobs: 5, upkeep: 28, age: 1, reach: 16, text: "A press, cases of type and a man who asks questions. Homes in reach are better contented, and the town's paper becomes a real one: written articles, a leader, letters, notices and a picture of the town, a painting at first and a photograph once there are cameras." },
  church:    { name: "Church", w: 2, d: 2, cost: 700, wood: 50, jobs: 2, upkeep: 26, age: 1, reach: 14, text: "Holds a parish together. Houses in hearing of its bell are better contented." },
  quay:      { name: "Quay", w: 2, d: 2, cost: 850, wood: 60, jobs: 8, upkeep: 45, age: 1, shore: true, text: "Must touch the river: a lake has no way out for a merchantman. Merchants pay more than the market does and take more, and its boats bring in fish." },
  barracks:  { name: "Barracks", w: 2, d: 1, cost: 600, wood: 50, upkeep: 20, age: 1, text: "Quarters, an armoury and a parade ground for forty soldiers. Without a barracks nobody can be recruited; more barracks, more men. Every soldier is a man taken from the town: the ones without work go first, and after them the workshops go short." },
  fishport:  { name: "Fishing port", w: 1, d: 1, cost: 240, wood: 30, jobs: 4, upkeep: 11, age: 1, shore: true, text: "A jetty, a net loft and a few small boats. Must touch water, and a lake will do. Brings in fish, though no merchant calls." },
  townhall:  { name: "Town Hall", w: 2, d: 2, cost: 1400, wood: 60, jobs: 6, upkeep: 60, age: 1, one: true, text: "Proper ledgers: a fifth more from every tax. One to a town. The great town works, paving to tramways, are ordered from here." },
  brickworks:{ name: "Brickworks", w: 2, d: 1, cost: 1500, wood: 30, jobs: 12, upkeep: 90, age: 2, text: "Fires clay into goods, using far less wood than a workshop. The smoke makes poor neighbours." },
  infirmary: { name: "Infirmary", w: 2, d: 1, cost: 2200, wood: 40, jobs: 8, upkeep: 130, age: 2, reach: 16, text: "Beds and a physician. Sickness takes far fewer of those in its reach." },
  monument:  { name: "Monument", w: 1, d: 1, cost: 5000, wood: 0, upkeep: 12, age: 2, reach: 10, text: "An obelisk of dressed stone to whatever the town is proudest of. Homes in sight of it hold their heads a little higher." },
  cemetery:  { name: "Cemetery", w: 2, d: 2, cost: 320, wood: 12, jobs: 1, upkeep: 6, age: 1, text: "A walled yard, a small chapel and a sexton to dig. The dead of the town are buried here, each under a stone; it holds 1,500 graves, and then you need another. A town with nowhere to bury its dead is an unhappy one." },
  garden:    { name: "Public Garden", w: 2, d: 2, cost: 900, wood: 0, jobs: 1, upkeep: 30, age: 2, reach: 9, text: "Yours to lay out: lawn, gravel walks, flower beds, hedges, trees and a pond, on a plot of any size. A bigger garden reaches further." },
  factory:   { name: "Factory", w: 3, d: 2, cost: 9000, wood: 80, jobs: 60, upkeep: 620, age: 3, reach: 6, text: "Steam looms. A flood of goods, but nobody is happy living near the soot and the noise." },
  gasworks:  { name: "Gasworks", w: 2, d: 2, cost: 14000, wood: 40, jobs: 14, upkeep: 520, age: 4, reach: 24, text: "Lights the streets after dark. It stinks, so keep it away from houses." },
  powerhouse:{ name: "Electric Works", w: 2, d: 2, cost: 21000, wood: 50, jobs: 18, upkeep: 640, age: 4, year: 1882, reach: 28, one: true, text: "Boilers, engines and a hum you feel in your teeth. The street lamps burn white from dusk to dawn, there are fewer thieves about, and it does not smell of gas." },
  station:   { name: "Grand Terminus", w: 4, d: 2, cost: 32000, wood: 120, jobs: 30, upkeep: 1500, age: 4, north: true, one: true, text: "Must stand on the northern edge, by the line. Pale stone, three great windows and a clock over the street; behind it the trains carry off all the goods the town can make." },
  tables:    { name: "Tables and Benches", w: 1, d: 1, cost: 90, wood: 8, upkeep: 3, age: 1, reach: 6, text: "Trestle tables on a patch of gravel. People who have bought bread at the market or a jug at the inn come here to sit down and eat it. Homes near by are the happier." },
  rubble:    { name: "Rubble", w: 1, d: 1, cost: 0, wood: 0, upkeep: 0, age: 1, reach: 3, prop: 1, gone: 1, text: "What a fire left. Nothing can be built here until it is cleared away." },
  // what the town is known for: only the one its council chose
  customs:   { name: "Customs House", nature: "port", w: 2, d: 2, cost: 5200, wood: 90, jobs: 10, upkeep: 110, age: 2, reach: 12, one: true, text: "Everything that comes up the river is weighed here and pays for the privilege. Quays sell half as much again, and at a better price." },
  college:   { name: "College", nature: "university", w: 2, d: 2, cost: 6000, wood: 110, jobs: 12, upkeep: 130, age: 2, reach: 18, one: true, text: "Three sides of a court, a gate tower and a clock that is always wrong. Scholars bring money to spend, and now and then one of them finds something out." },
  clothhall: { name: "Cloth Hall", nature: "mill", w: 2, d: 2, cost: 5600, wood: 110, jobs: 10, upkeep: 120, age: 2, reach: 10, one: true, text: "Every bolt made in the town is measured, sealed and sold under this roof. Workshops, brickworks and factories all make a fifth more." },
  arsenal:   { name: "Arsenal", nature: "garrison", w: 2, d: 2, cost: 5400, wood: 80, jobs: 10, upkeep: 120, age: 2, one: true, text: "Powder, shot and three hundred muskets in racks. Soldiers cost half as much to arm, and fight a quarter better." },
  // the wonders: one of each to a town. Every home in sight of one is prouder for it, and the whole town a little
  cathedral: { name: "Cathedral", pop: 800, w: 3, d: 5, cost: 9000, wood: 300, jobs: 6, upkeep: 110, age: 1, reach: 26, one: true, wonder: 1, text: "Two towers, a rose window and a roof you can see from the next county. It takes years of anyone's money, and the town is never the same after." },
  estate:    { name: "Grand Estate", pop: 400, w: 4, d: 3, cost: 6500, wood: 200, jobs: 12, upkeep: 90, age: 1, reach: 18, one: true, wonder: 1, text: "A great house with a portico, two wings and a carriage sweep. Somebody very rich has decided to live here, and keeps a dozen in work." },
  louvre:    { name: "The Louvre", pop: 3500, w: 5, d: 5, cost: 24000, wood: 400, jobs: 20, upkeep: 260, age: 1, reach: 28, one: true, wonder: 1, text: "A palace in the middle of town: four ranges round a square court, a pavilion at every corner and a domed one over the gate." },
  versailles:{ name: "Versailles", pop: 5000, w: 7, d: 4, cost: 38000, wood: 500, jobs: 30, upkeep: 420, age: 1, reach: 30, one: true, wonder: 1, text: "Brick, pale stone and gilt about a marble court, a chapel over one wing and gilded railings to keep the town out. Nothing costs more to build or to keep." },
  arch:      { name: "Triumphal Arch", pop: 1500, w: 2, d: 1, cost: 12000, wood: 40, upkeep: 40, age: 3, reach: 20, one: true, wonder: 1, text: "One great opening, the names of the battles cut in the stone, four bronze horses on top." },
  crystal:   { name: "Crystal Palace", pop: 4000, w: 5, d: 3, cost: 26000, wood: 120, jobs: 24, upkeep: 300, age: 4, reach: 26, one: true, wonder: 1, text: "A hall of iron and glass for a great exhibition: a barrel vault the length of it and another across. Half the country comes by train to see it." },
  liberty:   { name: "Statue of Liberty", pop: 3000, w: 3, d: 3, cost: 18000, wood: 60, upkeep: 90, age: 4, reach: 30, one: true, wonder: 1, text: "A copper figure a hundred and fifty feet high on a granite pedestal inside an old star fort, with a torch held up for every ship that comes in. A gift, and the whole town paid for the pedestal." },
  opera:     { name: "Opera House", pop: 2500, w: 3, d: 4, cost: 22000, wood: 160, jobs: 18, upkeep: 240, age: 4, reach: 24, one: true, wonder: 1, text: "An arcade and a loggia to the street, a green dome over the house and the high gable of the stage behind." },
};
// what can happen in the streets, and what the town makes of it
export const SHOWS = {
  parade:  { mood: 2, t: "A parade", s: "Colours flying, the company in step down the main street and half the town along the kerb to watch." },
  wedding: { mood: 0.7, t: "A wedding", s: (s, R) => ["The whole street walks the pair to church and back.", "Two families, one long table, and a walk through town in their best.", "A bride in white, and every child in the quarter running behind."][Math.floor(R() * 3)] },
  funeral: { mood: -0.6, t: "A funeral", s: (s, R) => ["An old neighbour is walked to the churchyard. The shutters along the way are closed.", "Black crape and a slow cart. The street stands still while it goes by."][Math.floor(R() * 2)] },
  feast:   { mood: 1.2, t: "A feast day", s: "Banners out of the church and round the streets, and nobody at work who can help it." },
  visit:   { mood: 2.5, gold: -60, t: "A great visitor", s: "A coach and outriders through the middle of town. It costs a dinner and a great deal of bunting, and nobody talks of anything else." },
  riot:    { mood: -1.8, at: 1, t: "A crowd before the town hall", s: "Placards, shouting and a broken window. They want it known how things are." },
  poll:    { mood: 0, at: 1, t: "Polling day", s: (s, R) => ["The queue goes out of the town hall door and round the corner. Everybody in it has an opinion and a bun.", "Bills on every wall, two bands playing different tunes, and an old man carried to the box in his chair.", "The inns have been shut until four by order. Four o'clock is looked forward to."][Math.floor(R() * 3)] },
  train:   { mood: 1, at: "station", t: "The first train", s: "Half the town is on the pavement in front of the station to see it go, and the other half is on it." },
};
export const GRAVES = 1500;
export const WONDERS = Object.keys(KINDS).filter(k => KINDS[k].wonder);
export const HOUSE = [null,
  { name: "Cottage", cap: 5, tax: 1.5 },
  { name: "Timber-framed house", cap: 8, tax: 2.0 },
  { name: "Brick house", cap: 12, tax: 2.6 },
  { name: "Town house", cap: 18, tax: 3.4 },
  { name: "Terrace", cap: 26, tax: 4.4 },
];
// the levy, as a share of the fair rate: what it brings and what people think of it
export const levyOf = s => s.levy ?? TAXES[s.tax].mult;
// the sales tax: a share of every sale in the town's shops and works, and what people make of it
export const salesMood = r => -r * 55 - Math.max(0, r - 0.1) * 60;
export const levyMood = m => m <= 1 ? (1 - m) * 20 : m <= 1.5 ? -(m - 1) * 30 : -15 - (m - 1.5) * 32;
// how much a house is wanted by people looking for one: a short walk to work and a light levy fill it at once; smoke, noise or a farmyard next door leave it standing empty
export const drawOf = (o, s) => { const lv = levyOf(s), near = !o.toWork ? 0 : o.toWork <= 6 ? 1 : o.toWork <= 12 ? 0.4 : o.toWork <= 20 ? 0 : -0.3; return Math.max(0.2, Math.min(4, 1 + near * (lv <= 0.8 ? 2.6 : lv <= 1.1 ? 1.2 : 0.4) + (lv <= 0.8 ? 0.4 : lv > 1.5 ? -0.3 : 0) - (o.foul || 0) * 0.13)); };
export const TAXES = [
  { name: "Light", mult: 0.6, mood: 8 }, { name: "Fair", mult: 1, mood: 0 },
  { name: "Heavy", mult: 1.5, mood: -15 }, { name: "Crushing", mult: 2.1, mood: -34 },
];

// ---- what an owner may alter. Looks are paint and carpentry; extending changes what the place can do.
export const PAINT = {
  wall: [["Chalk", 0xe6e0d0], ["Buff", 0xd2b98c], ["Ochre", 0xc99a4b], ["Rose", 0xc08a78], ["Oxblood", 0x7d3428], ["Sage", 0x8d9b7a], ["Slate blue", 0x71838f], ["Iron grey", 0x6f6e69]],
  roof: [["New tile", 0xa5502f], ["Old tile", 0x7c3a2a], ["Shingle", 0x5d4534], ["Straw", 0xa08a56], ["Slate", 0x4a525b], ["Lead", 0x787d82], ["Verdigris", 0x5f8f7e], ["Pitch", 0x2c2c2e]],
  trim: [["Oak", 0x4b3626], ["Tar", 0x231d19], ["Bottle green", 0x2c4634], ["Prussian blue", 0x27384f], ["Ox red", 0x6e2620], ["Cream", 0xd9cfb4], ["Yellow ochre", 0xa87b34], ["Weathered", 0x77746c]],
};
// may this be put on a building as its paint, its front, or the hand it was built by
export const goodLook = (k, v) => v === null || Number.isInteger(v) && v >= 0 && (PAINT[k] ? v < PAINT[k].length : k === "front" ? v >= 1 && v <= 5 : k === "hand" && v >= 1 && v <= 12);
export const EXTRAS = {
  flowers: { name: "Flower boxes", cost: 12 }, fence: { name: "Picket fence", cost: 15 }, tree: { name: "Lime tree", cost: 10 }, lantern: { name: "Lantern", cost: 25 },
  coach: { name: "Carriage house", cost: 220 }, sign: { name: "Painted sign", cost: 18 }, vane: { name: "Weathervane", cost: 30 }, flag: { name: "Flag", cost: 20 }, barrels: { name: "Barrels", cost: 8 },
};
// the fronts a building may wear, and the age each came in
export const FRONTS = { house: [["Cottage", 1], ["Timber", 1], ["Brick", 2], ["Stucco", 3], ["Terrace", 4]], other: [["Baroque", 1], ["Enlightenment", 2], ["Steam", 3], ["Victorian", 4]] };
export const CAN_FRONT = ["house", "farm", "woodcutter", "market", "workshop", "church", "quay", "townhall", "infirmary", "brickworks"];
export const CAN_EXTEND = { house: "room for a quarter more", farm: "a third more corn, and hands to reap it", woodcutter: "a third more wood", workshop: "a third more goods", brickworks: "a third more goods", factory: "a third more goods", market: "a third more sold", quay: "a third more sold", fishport: "a third more fish", church: "heard two streets further", infirmary: "reaches two streets further", gasworks: "reaches two streets further" };
const PAINT_COST = 5, MAX_EXT = 6;
// how many days of work a new building takes (the men work by daylight): nothing for what is only laid out or set down
export const daysFor = (kind, plan) => { const K = KINDS[kind]; if (!K || K.prop || ["lot", "road", "wall", "garden"].includes(kind)) return 0; const big = plan ? size(kind, plan) : 1; return Math.min(3, 1 + (["townhall", "church", "factory", "barracks", "gasworks", "powerhouse", "station", "quay"].includes(kind) || K.wonder ? 1 : 0) + (kind === "house" && plan ? (stats(plan).cells >= 30 ? 1 : 0) + (stats(plan).cells >= 70 ? 1 : 0) : big >= 1.6 ? 1 : 0)); };
export const mulOf = o => o.rise ? 0 : o.kind === "lot" ? o.plan.W * o.plan.D / (PER * PER) : o.plan ? (o.kind === "house" ? sleeps(o.plan, o.level) / HOUSE[o.level].cap : size(o.kind, o.plan)) : 1 + (o.ext || 0) * (o.kind === "house" ? 0.25 : 0.33);
// a great house over several lots is not let in a day: `fill` is how much of it is taken yet (see fillUp)
export const lotsOf = o => o.kind === "house" && o.plan ? Math.max(1, o.plan.W * o.plan.D / (PER * PER)) : 1;
export const cultureOf = o => { const s = o.serv || {}; return ["church", "school", "garden", "inn", "monument"].reduce((n, k) => n + (s[k] ? 1 : 0), 0); };
export const fillRate = o => { const means = o.inc ?? 1, cult = cultureOf(o), q = Math.min(1, means / 3) * 0.5 + Math.min(1, cult / 3) * 0.5; return (0.04 + 0.3 * q * q) / Math.sqrt(lotsOf(o)) * charm(o.plan); };
export const capOf = o => Math.round(HOUSE[o.level].cap * mulOf(o) * (o.fill ?? 1));
// the places a building has for hands, and how many of them its master means to fill (a town post is always filled)
export const postsOf = o => o.kind === "house" ? Math.round((typeOf(o.plan).work || 0) * (o.plan ? stats(o.plan).cells : 0)) : Math.round((KINDS[o.kind].jobs || 0) * mulOf(o)) + (o.kind === "farm" && !o.rise ? Math.floor((o.fields?.length || 0) / 2) : 0);      // (every two fields want another hand)
export const jobsOf = o => { const n = postsOf(o); return o.hire === undefined ? n : Math.min(n, o.hire); };
// who pays their own hands out of their own till: what one hand brings in a day, and what he is paid
export const TAKES = { farm: 1.5, woodcutter: 1.5, workshop: 2.5, brickworks: 1.6, factory: 1.5, mill: 2.1, inn: 2.2, quay: 1.9, stables: 1.8, granary: 1.6, house: 2.6 };
export const wageOf = o => (TAKES[o.kind] || 0) * 0.85;
// where an extension could go: the first empty plot against it that isn't its street front
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const keepOf = o => mulOf(o);
export const taxOf = o => capOf(o) * HOUSE[o.level].tax * typeOf(o.plan).tax;
const wider = o => o.plan ? Math.max(-4, Math.min(6, Math.round((mulOf(o) - 1) * 4))) : 2 * (o.ext || 0);

// Things that truly happened, felt from a small river town
const HISTORY = {
  1697: { t: "Peace at Ryswick", s: "The soldiers are going home and the roads are safe. Trade picks up.", gold: 150 },
  1703: { t: "The Great Storm", s: "Roofs are off all along the river. The repairs fall on the town.", goldPct: -0.06, gold: -80 },
  1709: { t: "The Great Frost", s: "The river froze to its bed and the winter corn died in the ground.", food: 0.35, mood: -10 },
  1721: { t: "Peace in the north", s: "The Baltic is open again, and there are buyers for everything.", gold: 250 },
  1740: { t: "A hungry year", s: "Frost in May, and flood at harvest. Bread is dear everywhere.", food: 0.45, mood: -8 },
  1756: { t: "War, and a levy", s: "Seven years of it, as it will turn out. The crown wants its share now.", levy: 5 },
  1771: { t: "Rain on the harvest", s: "The corn sprouted in the ear.", food: 0.5 },
  1789: { t: "News from Paris", s: "They have pulled down the Bastille. People are talking in the street.", mood: -8 },
  1806: { t: "Soldiers quartered", s: "A French column stayed eleven days and paid for none of it.", levy: 6, mood: -8 },
  1816: { t: "The year without a summer", s: "Snow in June. Nobody can say why.", food: 0.3, mood: -8 },
  1848: { t: "A year of barricades", s: "The council was shouted down twice this month.", mood: -18 },
  1857: { t: "The banks stop paying", s: "It began in New York, and it was here inside the month.", goldPct: -0.1 },
  1866: { t: "Cholera", s: "It came up the river with the warm weather.", sick: 0.14 },
  1873: { t: "The crash", s: "The Vienna bourse has fallen and half the railway shares with it.", goldPct: -0.15 },
  1887: { t: "The jubilee", s: "Bunting on every street, and a brass band that only knows four tunes.", mood: 12 },
};

// what the town brings to the mayor's door: a request, what granting it costs and brings, what refusing does
const r10 = x => Math.max(10, Math.round(x / 10) * 10);
// what the place is called as it grows: people, name, what the news says, the province's gift
export const RANKS = [[0, "A clearing", "", 0], [20, "A hamlet", "Twenty people call this home.", 0], [100, "A village", "A hundred people. Travellers have started to use its name.", 150], [350, "A market town", "The country round about comes here to buy and sell.", 400], [900, "A town", "Nine hundred people, and a name on the provincial map.", 900], [2000, "A city", "Two thousand people. Few who founded it would know it now.", 2000], [5000, "A great city", "Five thousand people, and still they come.", 5000]];
export const rankOf = pop => { let r = 0; for (let k = 0; k < RANKS.length; k++) if (pop >= RANKS[k][0]) r = k; return r; };
export const PETITIONS = [
  { t: "A merchant's contract", from: "A letter from the Exchange", yes: offer, no: {}, did: "The contract is signed. The town has a year.", not: "The factor went on to the next town.", label: ["Sign it", "Turn him away"], when: s => !s.deal && !!offer(s) && s.pop > 70 && (up(s, "market") || up(s, "quay")) && (s.dealFail || 0) < 3 && (s.goods > 20 || s.b.some(o => ["farm", "woodcutter", "workshop"].includes(o.kind))) },
  { t: "The recruiting officer", from: "From the crown", s: "A captain with a drummer and a warrant: the crown is at war and wants a quarter of the town's soldiers for the army. Refuse, and the crown will make the town pay for it in dues.", yes: s => ({ troops: -Math.ceil(s.troops / 4), favour: 1, mood: -2 }), no: { anger: 1, mood: 1 }, did: "They marched off behind the drum. The crown will remember it.", not: "The captain went away with his warrant unfilled. The crown's dues are half as much again until next year.", label: ["Send the men", "Keep them"], when: s => s.war > 0 && s.troops >= 8 },
  { t: "A loan for the war", from: "From the crown", s: "The treasury asks the town to lend it money for the war. It will be paid back with a quarter on top when the peace is signed. Refuse, and the dues go up.", yes: s => ({ gold: -Math.round(Math.min(5000, Math.max(500, s.gold * 0.3)) / 10) * 10, loan: 1, favour: 1 }), no: { anger: 1 }, did: "The money went off under guard. It will come back with interest at the peace.", not: "The crown's agent left in a temper. Its dues are half as much again until next year.", label: ["Lend it", "Refuse"], when: s => s.war > 0 && s.gold > 1700 },
  { t: "Corn for the army", from: "From the crown", s: "The commissaries want corn for the troops in the field, and will pay half as much again as the market for it.", yes: s => ({ food: -Math.round(Math.min(s.food * 0.4, 400)), gold: Math.round(Math.min(s.food * 0.4, 400) * 1.05), favour: 1 }), no: { mood: -1 }, did: "The wagons went off loaded, and the purse came back full.", not: "The commissaries took their custom elsewhere.", label: ["Sell it", "Keep it"], when: s => s.war > 0 && s.food > s.pop * 1.5 + 100 },
  { t: "The carters' petition", s: "Three axles broken in a month. They ask the town to fill the ruts in the market street.", yes: s => ({ gold: -r10(40 + s.pop * 0.4), mood: 5 }), no: { mood: -3 }, did: "The ruts are filled. The carters touch their hats.", not: "The carters went away muttering.", when: s => s.has("market") },
  { t: "A fair on the green", s: "The guilds ask leave for three days of fair, and a purse from the town to start it.", yes: s => ({ gold: -r10(30 + s.pop * 0.3), mood: 8 }), no: { mood: -2 }, did: "Three days of fiddles, gingerbread and a dancing bear.", not: "No fair this year. People noticed.", when: s => s.season >= 1 && s.season <= 4 },
  { t: "A new bell", s: "The old one is cracked and sounds like a kettle. The pastor asks the town to pay for the casting.", yes: s => ({ gold: -r10(80 + s.pop * 0.3), mood: 6 }), no: { mood: -3 }, did: "The new bell was hung on Sunday. It can be heard across the river.", not: "The kettle goes on ringing.", when: s => s.has("church") },
  { t: "Firewood for the poor", s: "It is a hard winter. The pastor asks for wood from the town's store for those who have none.", yes: s => ({ wood: -Math.round(10 + s.pop * 0.08), mood: 7 }), no: { mood: -6 }, did: "Wood was carried to forty doors.", not: "People burned their fences, and remembered.", when: s => s.has("church") && s.season === 6 && s.wood > 20 + s.pop * 0.1 },
  { t: "Grain buyers at the gate", s: "Merchants from down the river will take a third of the granary at a fair price.", yes: s => ({ food: -Math.round(s.food / 3), gold: Math.round(s.food / 3 * 0.9) }), no: {}, did: "The wagons left full. The purse is heavier.", not: "The granary stays full.", when: s => s.food > 80 + s.pop * 1.2, label: ["Sell", "Keep the grain"] },
  { t: "A widow's roof", s: "It came down in the wind. She asks if the town will mend it; she cannot.", yes: s => ({ gold: -r10(50 + s.age * 20), mood: 3 }), no: { mood: -2 }, did: "The roof is mended. It was not much, and it was noticed.", not: "Her neighbours took her in. They had things to say." },
  { t: "Timber, going cheap", s: "A raftsman has more logs than he wants to float any further.", yes: s => ({ wood: 60, gold: -r10(50 + s.age * 15) }), no: {}, did: "Sixty logs are stacked by the river.", not: "The raft went on downstream.", label: ["Buy", "Let him go"] },
  { t: "Lanterns for the watch", s: "The night watch ask for lanterns and oil. They have been walking into things.", yes: s => ({ gold: -r10(60 + s.pop * 0.3), mood: 4 }), no: { mood: -2 }, did: "The watch can be seen coming now, which the watch regrets.", not: "The watch go on walking into things.", when: s => s.pop > 60 && s.has("watch") },
  { t: "Drovers on the common", s: "A herd is passing through. The drovers offer meat for a week's grazing on the common.", yes: s => ({ food: 45, mood: -3 }), no: { mood: 1 }, did: "The common is grazed bare, and the larder is full.", not: "The herd went round.", label: ["Let them graze", "Send them on"] },
  { t: "A schoolmaster", s: "A young man with Latin and no money offers to keep school for a year, if the town will feed him.", yes: s => ({ gold: -r10(40 + s.pop * 0.25), mood: 5 }), no: {}, did: "Forty children can now be heard reciting from the street.", not: "He went on to the next town.", when: s => s.age >= 2 },
  { t: "The players are in town", s: "A company of players ask leave to set up in the square. The pastor would rather they did not.", yes: () => ({ mood: 6, gold: -20 }), no: { mood: -2 }, did: "A tragedy on Friday and a farce on Saturday. Both were full.", not: "The players packed their cart.", when: s => s.has("church"), label: ["Let them play", "Send them on"] },
  { t: "The millers and the toll", s: "The millers say the bridge toll takes the profit out of every sack. They ask for a year without it.", yes: s => ({ gold: -r10(s.pop * 0.5), mood: 4 }), no: { mood: -3 }, did: "No toll this year. Bread is a little cheaper.", not: "The toll stands.", when: s => s.pop > 40 && s.bridges > 0 && s.has("mill") },
  { t: "The schoolmaster's stove", s: "The ink froze in the wells this morning. The schoolmaster asks for wood from the town's store to keep the stove in till spring.", yes: s => ({ wood: -Math.round(8 + s.pop * 0.01), mood: 3 }), no: { mood: -3 }, did: "The stove is lit by seven, and the children have stopped coughing.", not: "Lessons go on in coats and mittens.", when: s => s.has("school") && (s.season === 6 || s.season === 5) && s.wood > 20 },
  { t: "Words for the monument", s: "The stone stands bare. The guilds ask the town to pay a carver and a little gold leaf, so that it says what it is for.", yes: s => ({ gold: -r10(120 + s.pop * 0.1), mood: 5 }), no: { mood: -1 }, did: "The letters were cut and gilded. Strangers stop to read them.", not: "It stays a plain stone, and people argue about what it means.", when: s => s.has("monument") && !s.carved, once: "carved" },
  { t: "New sailcloth for the mill", s: "The gale last week split two sails from top to bottom. The miller asks the town to stand the cost of new cloth.", yes: s => ({ gold: -r10(30 + s.pop * 0.15), food: Math.round(12 + s.pop * 0.05), mood: 3 }), no: { mood: -2 }, did: "The mill turns again under new cloth, and the miller sent flour to the almshouse.", not: "The mill limps on with two sails patched.", when: s => s.has("mill") },
  { t: "The innkeeper's licence", s: "The innkeeper asks leave to keep his door open past the watch bell on market nights. The pastor asks that you refuse.", yes: s => ({ gold: r10(20 + s.pop * 0.1), mood: 3 }), no: { mood: -1 }, did: "The inn pays for its late licence, and nobody complains but the pastor.", not: "The door shuts at the bell. The pastor is pleased; the carters are not.", when: s => s.has("inn") },
  { t: "A commission from the crown", from: "From the crown", yes: offerJob, no: {}, did: "The council has set its name to it. The town's page (T) shows how it stands.", not: "The crown will ask some other town.", label: ["Take it on", "Decline"], when: s => !!offerJob(s) },
  ...ASKS,
  ...VILLAGE_ASKS,
  ...LATE_ASKS,
];

// trades nobody wants to live beside: how far it carries, in tiles, and how much they mind
export const FOUL = { factory: [8, 13], brickworks: [6, 9], gasworks: [6, 9], powerhouse: [4, 5], station: [5, 4], workshop: [2.6, 3], farm: [2.6, 2] };
// a long way to work: the tiles its people really go (folk.js counts them), or failing that to the nearest place with work
// upkeep is a tenth of what it was before version 0.15: a young town keeps everything it has for about ten thalers a day
export const compass = a => ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
const PAY = 0.45, ARM = 22;        // a soldier: his pay a day, and what it costs to arm him
const CHEAP = 0.1, CORN = 1.5;
// how hard a game is: what upkeep and the crown's dues are multiplied by, how often raiders come, and the purse a new town starts with
export const HARD = { gentle: { name: "Gentle", keep: 0.5, dues: 0.45, raid: 0.5, gold: 8000, text: "A fuller purse, lighter dues, fewer raids." }, fair: { name: "Fair", keep: 0.75, dues: 0.7, raid: 0.8, gold: 5000, text: "As the game is meant." }, harsh: { name: "Harsh", keep: 1.1, dues: 1.15, raid: 1.5, gold: 3500, text: "A thin purse, heavy dues, raiders often." } };
export const KIN = 8;        // how much happier a house is when everybody in it goes to work with their own people
export const farOf = o => Math.min(6, Math.max(0, (o.far ?? o.toWork ?? 0) - 14) * 0.6);
const asBare = p => ({ f: [], g: p.g?.map(() => "l") });
export class Sim {
  constructor(seed = 1683, lv = 2, place = null) {
    this.seed = seed; this.lv = lv; this.land = new Land(seed, lv, place); this.place = this.land.place; this.name = ""; this.nation = ""; this.eased = 1;
    this.diag = new Set(); this.verge = new Uint8Array(N * N); this.gates = new Set(); this.paved = new Set();
    this.rand = rng(seed * 7 + 1);
    this.year = START; this.season = YEAR[0]; this.age = 1;
    this.gold = 4000; this.food = 60; this.wood = 160; this.goods = 0;
    this.pop = 0; this.mood = 55; this.moodShock = 0; this.tax = 1; this.harvestMult = 1;
    this.b = []; this.nextId = 1;
    this.grid = new Int32Array(N * N);           // 0 free, -1 street, else a building's id
    this.trees = Uint8Array.from(this.land.wood);
    this.over = null; this.log = [];
    this.troops = 0; this.raid = null; this.raidIn = 0; this.war = 0; this.wars = 0; this.fallen = 0;
    this.books = []; this.peakPop = 0; this.worstDebt = 0; this.warned = 0;
    this.roads = 0; this.bridges = 0;
    this.on = () => {};                          // (type, data) for the view
    this.dirty = true;
    this.found();
  }

  // nothing: a river, a purse, and the crown's leave to build
  found() { this.survey(); }

  size(kind, rot, plan) { const k = KINDS[kind], w = plan?.W ? plan.W / PER : k.w, d = plan?.W ? plan.D / PER : k.d; return rot % 2 ? [d, w] : [w, d]; }
  isRoad(i, j) { return inside(i, j) && this.grid[idx(i, j)] === -1; }
  // a street may run corner to corner. Such a link is kept by the 2 by 2 block it crosses: the block's first tile doubled, and one more for the other diagonal.
  // The two tiles it cuts across are its verges: nothing is built on them, but what stands beside a verge stands on the street
  dkey(a, b) { return idx(Math.min(a[0], b[0]), Math.min(a[1], b[1])) * 2 + ((a[0] - b[0]) * (a[1] - b[1]) > 0 ? 0 : 1); }
  linked(i, j, a, b) { return this.diag.has(this.dkey([i, j], [i + a, j + b])); }
  canLink(a, b) { if (Math.abs(a[0] - b[0]) !== 1 || Math.abs(a[1] - b[1]) !== 1 || !inside(...a) || !inside(...b) || this.isWater(...a) || this.isWater(...b)) return false; for (const [x, z] of [[a[0], b[1]], [b[0], a[1]]]) if (!inside(x, z) || this.grid[idx(x, z)] !== 0 || this.isWater(x, z)) return false; return true; }
  link(a, b) { if (!this.isRoad(...a) || !this.isRoad(...b) || !this.canLink(a, b)) return false; this.diag.add(this.dkey(a, b)); this.reverge(); this.conform(); this.survey(); this.dirty = true; return true; }
  reverge() { this.verge.fill(0); for (const k of [...this.diag]) { const c = k >> 1, i = c % N, j = (c - i) / N, t = k & 1, ends = t ? [[i + 1, j], [i, j + 1]] : [[i, j], [i + 1, j + 1]], cor = t ? [[i, j], [i + 1, j + 1]] : [[i + 1, j], [i, j + 1]]; if (!ends.every(p => this.isRoad(...p)) || cor.some(p => this.grid[idx(...p)] !== 0 && this.at(...p)?.kind !== "wall")) { this.diag.delete(k); continue; } for (const p of cor) if (!this.grid[idx(...p)]) this.verge[idx(...p)] = 1; } }
  // a street is dirt until somebody pays to have it paved, whatever the year
  isPaved(i, j) { return inside(i, j) && this.paved.has(idx(i, j)); }
  pave(i, j, on = true, free = false) {
    if (this.over || !this.isRoad(i, j) || this.isWater(i, j)) return false; const k = idx(i, j); if (on === this.paved.has(k)) return false;
    if (on && !free) { if (!this.afford(PAVE)) return false; this.gold -= PAVE; this.book("building", -PAVE); } if (on) this.paved.add(k); else this.paved.delete(k); this.dirty = true; return true;
  }
  // the streets of the town itself: with a house, a shop or a public building on them, and not only a farm, a wood or a field
  townStreets() { const out = [], near = new Uint8Array(N * N); for (const o of this.b) { if (KINDS[o.kind].prop || o.draft || RURAL[o.kind]) continue; for (let b = -1; b <= o.d; b++) for (let a = -1; a <= o.w; a++) if (inside(o.i + a, o.j + b)) near[idx(o.i + a, o.j + b)] = 1; }
    for (let k = 0; k < N * N; k++) if (near[k] && this.grid[k] === -1 && !this.isWater(k % N, Math.floor(k / N))) out.push(k); return out; }
  onStreet(i, j) { return inside(i, j) && (this.grid[idx(i, j)] === -1 || this.verge[idx(i, j)] === 1); }
  // is there a street a new piece of street at i, j could run on from: beside it, or corner to corner
  roadBy(i, j) { return [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => this.isRoad(i + a, j + b)) || [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => this.isRoad(i + a, j + b) && this.canLink([i, j], [i + a, j + b])); }
  // a gate: where a wall crosses a street. It stands open to the town, and is shut to everyone while raiders are at the walls
  gate(i, j, free = false) { const g = idx(i, j); if (!this.isRoad(i, j) || this.isWater(i, j) || this.gates.has(g) || this.over) return false; if (!free) { const c = KINDS.wall.cost * 2; if (!this.afford(c)) return false; this.gold -= c; this.book("building", -c); } this.gates.add(g); this.dirty = true; this.survey(); return true; }
  shut(i, j) { return !!this.raid && this.gates.has(idx(i, j)); }
  streetSteps(i, j) { const o = []; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (this.isRoad(i + a, j + b) && !this.shut(i + a, j + b)) o.push([i + a, j + b]); if (this.diag.size) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (this.isRoad(i + a, j + b) && !this.shut(i + a, j + b) && this.linked(i, j, a, b)) o.push([i + a, j + b]); return o; }
  isWater(i, j) { return inside(i, j) && this.land.water[idx(i, j)] === 1; }
  at(i, j) { if (!inside(i, j)) return null; const g = this.grid[idx(i, j)]; return g > 0 ? this.b.find(x => x.id === g) : null; }
  has(kind, any = false) { return this.b.some(x => x.kind === kind && (any || !x.rise)); }        // (a building still going up does nothing yet; any: count it all the same)

  edge(i, j, w, d) {
    const out = [];
    for (let a = 0; a < w; a++) out.push([i + a, j - 1], [i + a, j + d]);
    for (let a = 0; a < d; a++) out.push([i - 1, j + a], [i + w, j + a]);
    return out;
  }
  price(kind, i, j, plan) {
    const k = KINDS[kind], w = plan?.W && kind !== "lot" ? this.bill(kind, 1, asBare(plan), plan) : null, need = w ? w.need : k.wood;
    let gold = plan?.W ? landPrice(plan) + (w ? w.gold : 0) : k.cost; if (kind === "road" && this.isWater(i, j)) gold *= 8;
    const short = Math.max(0, need - Math.floor(this.wood));
    return { gold: gold + short * 3, wood: need - short, short };
  }
  // null if it may be built there, otherwise the reason, in words
  why(kind, i, j, rot = 0, plan) {
    const k = KINDS[kind], [w, d] = this.size(kind, rot, plan);
    if (k.age > this.age) return `Not before ${AGES[k.age].name.replace(/^The /, "the ")}`;
    if (k.year > this.clock) return `Nobody has built one yet. Not before ${k.year}`;
    if (k.wonder && this.vote?.out) return outWhy(this);
    if (k.nature && this.nature !== k.nature) return `Only for ${NATURES[k.nature].name.replace(/^A/, "a")}. The town page (T) has the choice`;
    if (k.one && this.has(kind, true)) return "The town already has one";
    let wet = false;
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) {
      if (!inside(i + a, j + b)) return "Outside the town's land";
      if (this.grid[idx(i + a, j + b)]) return "Something stands here already";
      if (kind !== "road" && kind !== "wall" && this.verge[idx(i + a, j + b)]) return "A street cuts across this corner";        // (a wall runs right up to a slanting street, so it can meet its gate)
      if (this.isWater(i + a, j + b)) wet = true;
    }
    if (wet && kind !== "road") return "That's water";
    const e = this.edge(i, j, w, d), by = kind === "road" ? this.roadBy(i, j) : e.some(([a, b]) => this.onStreet(a, b));
    if (kind === "road") return this.roads && !by ? "Draw it on from a street that's already there" : null;
    if (k.prop) return null;
    if (!this.roads) return "Lay a street first";
    if (k.shore) { const wt = e.filter(([a, b]) => this.isWater(a, b)); if (!wt.length) return kind === "quay" ? "A quay must touch the river" : "A fishing port must touch the water"; if (kind === "quay" && wt.every(([a, b]) => this.land.closed(tx(a), tz(b)))) return "No ship can reach a lake. A fishing port will do here."; }
    if (k.north && j !== 0) return "The station must stand on the northern edge, by the line";
    if (!by) return "It must stand on a street";
    if (kind === "cemetery" && !this.sides(i, j, w, d)[rot]) return "The gate must open on a street. Turn it with R";
    return null;
  }
  put(kind, i, j, rot = 0, free = false, plan = null) {
    if (this.over) return null;
    if (!plan?.W) plan = kind === "lot" ? emptyLot(1, 1) : null; if (this.why(kind, i, j, rot, plan) || plan && kind !== "lot" && wrong(kind, plan, this.age)) return null;
    if (!free) {
      const p = this.price(kind, i, j, plan); if (!this.afford(p.gold)) return null; this.gold -= p.gold; this.wood -= p.wood;
      this.book("building", -p.gold);
    }
    const [w, d] = this.size(kind, rot, plan);
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) {
      const g = idx(i + a, j + b); this.trees[g] = 0;
    }
    if (kind === "road") {
      this.grid[idx(i, j)] = -1; this.roads++; if (this.isWater(i, j)) this.bridges++; if (this.diag.size) this.reverge();
      this.conform(); this.dirty = true; this.on("road", { i, j }); return { kind, i, j };
    }
    const o = { id: this.nextId++, kind, i, j, rot, w, d, level: 1, tier: this.age, born: this.year + part(this.season) / TURNS, serv: {} }; if (plan) o.plan = plan; if (!free && kind === "house" && plan && plan.W * plan.D > PER * PER) o.fill = 0.2;
    this.b.push(o);
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) this.grid[idx(i + a, j + b)] = o.id;
    for (const f of this.b) if (f.fields?.length) f.fields = f.fields.filter(([x, z]) => !(x >= i && x < i + w && z >= j && z < j + d));        // built on a field: the corn goes from under it at once
    if (!free) { const n = daysFor(kind, plan); if (n) o.rise = o.riseN = n; }
    this.survey(); this.dirty = true; this.on("built", o);
    this.ruin();
    return o;
  }
  // what the ground does for a trade: [how much of the usual it makes, why]
  site(kind, i, j, w, d) {
    const x = i + w / 2, z = j + d / 2, near = (ks, r) => this.b.some(o => ks.includes(o.kind) && Math.hypot(o.i + o.w / 2 - x, o.j + o.d / 2 - z) < r);
    if (kind === "woodcutter") { let t = 0; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const r = Math.hypot(a, b); if (r <= 6 && inside(i + a, j + b)) t += this.trees[idx(i + a, j + b)] * (r < 2.6 ? 2.2 : 1); } const m = Math.min(1.8, t / 60); return [m, m > 1.3 ? "deep in the trees" : m > 0.75 ? "timber close by" : m > 0.3 ? "little timber near" : "hardly a tree near"]; }
    if (kind === "farm") { let d0 = 99; for (let b = -8; b <= 10; b++) for (let a = -8; a <= 10; a++) if (this.isWater(i + a, j + b)) d0 = Math.min(d0, Math.hypot(i + a - x, j + b - z)); const ml = near(["mill"], 7.5); const OPEN = { farm: 1, road: 1, lot: 1, garden: 1, well: 1, mill: 1, woodcutter: 1, monument: 1 }; let town = 0; for (const o of this.b) if (!OPEN[o.kind] && Math.hypot(o.i + o.w / 2 - x, o.j + o.d / 2 - z) < 4.6) town++; const hem = town <= 4 ? 1 : Math.max(0.8, 1 - (town - 4) * 0.03);
      return [(d0 < 8 ? 1.25 : 1) * (ml ? 1.25 : 1) * hem, (d0 < 8 ? "rich river soil" : "fair soil") + (ml ? ", and a mill to grind for it" : "") + (hem < 0.7 ? ", but hemmed in by the town: trampled, shaded and pilfered" : hem < 1 ? ", but the town is at its hedges" : "")]; }
    if (kind === "workshop" || kind === "brickworks" || kind === "factory") { const a = near(["woodcutter"], 7), b = near(["quay", "station"], 9); return [1 + (a ? 0.15 : 0) + (b ? 0.15 : 0), a && b ? "timber and trade close by" : a ? "timber close by" : b ? "ships close by" : ""]; }
    if (kind === "market") { let n = 0; for (const o of this.b) if (o.kind === "house" && Math.hypot(o.i + o.w / 2 - x, o.j + o.d / 2 - z) < 9) n++; return [Math.min(1.35, 0.8 + n * 0.022), n > 20 ? "plenty of custom" : n > 8 ? "some custom near" : "few houses near"]; }
    return [1, ""];
  }
  // would the streets fall into two without this one?
  splits(i, j) {
    const ns = this.streetSteps(i, j); if (ns.length < 2) return false; const seen = new Set([idx(i, j), idx(...ns[0])]), q = [ns[0]];
    while (q.length) { const [x, z] = q.pop(); for (const [u, v] of this.streetSteps(x, z)) if (!seen.has(idx(u, v))) { seen.add(idx(u, v)); q.push([u, v]); } } return ns.some(n => !seen.has(idx(...n)));
  }
  // how much street runs along each side of a plot; 0 is the side it faces when it isn't turned
  sides(i, j, w, d) { const n = [0, 0, 0, 0]; for (let a = 0; a < w; a++) { n[0] += this.onStreet(i + a, j + d); n[2] += this.onStreet(i + a, j - 1); } for (let a = 0; a < d; a++) { n[1] += this.onStreet(i + w, j + a); n[3] += this.onStreet(i - 1, j + a); } return n; }
  // when the streets change, whatever has its back to them turns to face them
  conform() {
    const out = []; for (const o of this.b) { if (KINDS[o.kind].north || KINDS[o.kind].shore || o.kind === "farm" || o.kind === "wall") continue; const n = this.sides(o.i, o.j, o.w, o.d); if (n[o.rot]) continue; let best = -1; for (let q = 0; q < 4; q++) if (n[q] && (o.w === o.d || (q - o.rot) % 2 === 0) && (best < 0 || n[q] > n[best])) best = q; if (best >= 0) { o.rot = best; out.push(o); } }
    if (out.length) this.dirty = true; return out;
  }
  clear(i, j, quiet = false) {
    if (!inside(i, j)) return false;
    const g = this.grid[idx(i, j)];
    if (g === -1) {
      if (this.splits(i, j)) return false;
      this.grid[idx(i, j)] = 0; this.roads--; this.gates.delete(idx(i, j)); this.paved.delete(idx(i, j)); if (this.isWater(i, j)) this.bridges--; if (this.diag.size) this.reverge();
      this.conform(); this.dirty = true; this.on("road", { i, j, gone: true }); return true;
    }
    if (g > 0) {
      const o = this.b.find(x => x.id === g);
      this.b = this.b.filter(x => x !== o);
      for (let k = 0; k < this.grid.length; k++) if (this.grid[k] === g) this.grid[k] = 0;
      this.survey(); this.pop = Math.min(this.pop, this.cap + 6);
      this.dirty = true; if (!quiet) this.on("gone", o); return true;
    }
    if (this.trees[idx(i, j)]) { this.wood += this.trees[idx(i, j)]; this.trees[idx(i, j)] = 0; this.dirty = true; return true; }
    return false;
  }

  // something has gone up at `o` (already gone, or going): windows out and nerves gone all round, repairs on the town, and the fire may take a neighbour
  // fire: a building that has caught burns for up to three days. Each day it may catch what stands against it, and each day the engine or the bucket line may put it out;
  // left alone it burns to the ground. A blaze tires: after its first days nothing new catches, so every fire goes out in time.
  // what stood here is rubble now: it lies there, in everybody's way and nobody's pride, until the town has it cleared
  wreck(o) { for (let b = 0; b < o.d; b++) for (let a = 0; a < o.w; a++) if (this.grid[idx(o.i + a, o.j + b)] !== 0) return null; const r = { id: this.nextId++, kind: "rubble", i: o.i, j: o.j, rot: o.rot || 0, w: o.w, d: o.d, level: 1, tier: this.age, born: this.year + part(this.season) / TURNS, serv: {}, hi: o.plan?.f?.length || (o.kind === "house" ? 2 : 3), of: o.look?.name || (o.kind === "house" ? "a house" : "the " + KINDS[o.kind].name.toLowerCase()) };
    this.b.push(r); for (let b = 0; b < o.d; b++) for (let a = 0; a < o.w; a++) this.grid[idx(o.i + a, o.j + b)] = r.id; this.dirty = true; this.on("ruin", r); return r; }
  sweepCost(o) { return Math.round(12 * o.w * o.d * (1 + (this.age - 1) * 0.5)); }
  // men are sent to clear it: half a day's work, and the plot is free again
  sweep(o) { if (o.kind !== "rubble" || o.sweep) return false; const c = this.sweepCost(o); if (!this.afford(c)) return false; this.gold -= c; this.book("building", -c); o.sweep = o.sweepN = 0.5; this.dirty = true; return true; }
  ignite(o) { if (!o || o.fire || o.draft || o.rise || KINDS[o.kind].prop || o.kind === "lot") return false; o.fire = 1; this.blaze ||= { t: 0, lost: 0, saved: 0, dead: 0 }; this.on("alight", o); this.dirty = true; return true; }
  // how hard it rains today, 0 to 1 (the same reckoning the sky is drawn from), and a little for snow lying on the roofs
  rain() { const S = this.season, key = this.year * 7 + S, h = hash(key, 77, this.land.seed); if (S === WINTER) return h < 0.6 ? 0.2 : 0; return this.year > 1683 && h < [0.3, 0.32, 0.2, 0.16, 0.24, 0.36][S] ? 0.35 + hash(key, 80, this.land.seed) * 0.65 : 0; }
  burnOn(R) {
    const B = this.blaze; if (!B) return; B.t++; const wet = this.rain(); if (wet > 0.3) B.rain = 1;
    for (const o of this.b.filter(o => o.fire)) {
      if (R() < Math.min(0.97, (o.serv?.firehouse ? 0.62 : this.has("firehouse") ? 0.32 : 0.22) + wet * 0.6)) { o.fire = 0; o.shaken = Math.max(o.shaken || 0, 14); B.saved++; this.gold -= 20; this.book("events", -20); this.on("doused", o); continue; }
      if (o.fire >= 3) { B.lost++; if (o.kind === "house" && this.cap) { const dead = Math.min(this.pop, Math.round(capOf(o) * Math.min(1, this.pop / this.cap) * (0.03 + R() * 0.1))); if (dead) { this.pop -= dead; B.dead = (B.dead || 0) + dead; this.moodShock -= Math.min(4, dead * 0.25); } } this.on("fire", o); this.clear(o.i, o.j, true); this.wreck(o); this.moodShock -= 0.8; continue; }
      o.fire++; const tire = Math.max(0, 1 - (B.t - 1) / 5) * (1 - wet * 0.85); if (!tire) continue;
      for (const n of this.b) { if (n.fire || n.draft || KINDS[n.kind].prop || n.kind === "lot") continue; const gap = Math.max(n.i - (o.i + o.w), o.i - (n.i + n.w), n.j - (o.j + o.d), o.j - (n.j + n.d), 0); if (gap > 1) continue;
        if (R() < (gap ? 0.07 : 0.2) * tire * (n.tier <= 1 ? 1.3 : n.tier === 2 ? 1 : 0.6) * (n.serv?.firehouse ? 0.35 : 1)) this.ignite(n); }
    }
    if (!this.b.some(o => o.fire)) { this.say("The fire is out", B.lost ? `${B.lost === 1 ? "One building" : B.lost + " buildings"} burned to the ground${B.saved ? `, and ${B.saved} ${B.saved === 1 ? "was" : "were"} saved` : ""}.${B.rain ? " The rain did as much as the buckets." : ""}${B.dead ? ` ${B.dead === 1 ? "One person" : B.dead + " people"} died in it.` : " Everyone got out."}` : B.rain ? "The rain put it out before it took hold. Nothing was lost but a roof or two." : "Nothing was lost but a roof or two.", B.lost ? "bad" : ""); this.blaze = null; }
    this.dirty = true;
  }
  // an explosion throws fire about it: whatever stands close may catch, of any kind, less readily where the fire engine is near
  flash(o, reach, p) { if (this.over) return 0; const x = o.i + o.w / 2, z = o.j + o.d / 2; let n = 0; for (const b of this.b.slice()) { if (b === o || b.draft || b.kind === "wall") continue; if (Math.hypot(b.i + b.w / 2 - x, b.j + b.d / 2 - z) <= reach && this.rand() < p * (b.serv?.firehouse ? 0.3 : 1) && this.ignite(b)) n++; } return n; }
  shock(o, big) {
    const mid = o => [o.i + o.w / 2, o.j + o.d / 2], [x, z] = mid(o), r = big ? 3.2 : 1.8, hit = [], lost = []; for (const b of this.b.slice()) { if (b === o || b.draft) continue; const [a, c] = mid(b), d = Math.hypot(a - x, c - z); if (d > r) continue;
      if (b.kind === "house") { b.shaken = big ? 28 : 12; hit.push(b); } }
    lost.length = this.flash(o, big ? 1.9 : 1.5, big ? 0.3 : 0.12);
    const cost = Math.round(hit.length * (big ? 35 : 12)); if (cost) { this.gold -= cost; this.book("events", -cost); } this.moodShock -= big ? 1.5 + lost.length : 0.4; this.dirty = true;
    return { hit: hit.length, lost: lost.length, cost };
  }
  // a tree planted by hand: on any empty ground
  canPlant(i, j) { return inside(i, j) && !this.grid[idx(i, j)] && !this.isWater(i, j) && this.trees[idx(i, j)] < 3; }
  // the cemetery with room for another grave, if there is one; and somebody laid in it
  graveyard() { return this.b.find(o => o.kind === "cemetery" && !o.rise && (o.graves || 0) < GRAVES); }
  bury() { const o = this.graveyard(); if (!o) return false; o.graves = (o.graves || 0) + 1; return true; }
  plant(i, j) { if (this.over || !this.canPlant(i, j) || this.gold - 6 <= RUIN) return false; this.trees[idx(i, j)] = 3; this.gold -= 6; this.book("building", -6); this.dirty = true; return true; }
  // who is in reach of what; run when anything is built or pulled down
  survey() {
    // a building that fronts only a slanting street turns to face it square: an eighth of a turn off the grid
    { const links = [...this.diag].map(k => { const c = k >> 1, i = c % N, j = (c - i) / N; return [i + 1, j + 1, k & 1]; });
      for (const o of this.b) { const K = KINDS[o.kind]; o.skew = 0; if (!links.length || K.prop || K.north || K.shore || o.kind === "garden") continue;
        const real = (a, b) => inside(a, b) && this.grid[idx(a, b)] === -1; let front = 0; for (let a = 0; a < o.w; a++) front += real(o.i + a, o.j + o.d) + real(o.i + a, o.j - 1); for (let a = 0; a < o.d; a++) front += real(o.i + o.w, o.j + a) + real(o.i - 1, o.j + a); if (front) continue;
        const cx = o.i + o.w / 2, cz = o.j + o.d / 2, reach = Math.max(o.w, o.d) / 2 + 1.6; let best = null, bd = reach; for (const l of links) { const d = Math.hypot(l[0] - cx, l[1] - cz); if (d < bd) { bd = d; best = l; } } if (!best) continue;
        let nx = 1, nz = best[2] ? 1 : -1; const dot = nx * (best[0] - cx) + nz * (best[1] - cz); if (Math.abs(dot) < 0.2) continue; if (dot < 0) { nx = -nx; nz = -nz; }
        // (a farm keeps its own lie of house and field, and turns the whole of it: the yard to the road)
        if (o.kind === "farm") { let fs = 0, fb = -1e9; for (const q of [Math.PI / 4, -Math.PI / 4]) { const t = o.rot * Math.PI / 2 + q, v = -Math.sin(t) * (best[0] - cx) - Math.cos(t) * (best[1] - cz); if (v > fb) { fb = v; fs = q; } }
          const t = o.rot * Math.PI / 2 + fs, c = Math.cos(t), s = Math.sin(t), h = 1.38; if (![[-h, -h], [h, -h], [h, h], [-h, h]].some(([u, v]) => { const a = Math.floor(cx + u * c + v * s), b = Math.floor(cz - u * s + v * c); if (!inside(a, b)) return true; const g = this.grid[idx(a, b)]; return g !== 0 && g !== o.id || this.isWater(a, b); })) o.skew = fs; continue; }
        const A = Math.atan2(nx, nz), n = this.sides(o.i, o.j, o.w, o.d); let pick = -1, sk = 0; for (let r = 0; r < 4; r++) { let df = A - r * Math.PI / 2; df = Math.atan2(Math.sin(df), Math.cos(df)); if (Math.abs(Math.abs(df) - Math.PI / 4) > 0.01 || o.w !== o.d && (r - o.rot) % 2 !== 0) continue; if (pick < 0 || n[r] > n[pick]) { pick = r; sk = df; } }
        // (a big plot stays square to the grid if turning it would push a corner into a neighbour or the water)
        if (pick >= 0 && o.w + o.d > 2) { const t = pick * Math.PI / 2 + sk, c = Math.cos(t), s = Math.sin(t), swap = pick % 2, hw = (swap ? o.d : o.w) / 2 - 0.12, hd = (swap ? o.w : o.d) / 2 - 0.12; if ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].some(([u, v]) => { const a = Math.floor(cx + u * c + v * s), b = Math.floor(cz - u * s + v * c); if (!inside(a, b)) return true; const g = this.grid[idx(a, b)]; return g > 0 && g !== o.id || this.isWater(a, b); })) pick = -1; }
        if (pick >= 0) { o.rot = pick; o.skew = sk; } } }
    for (const o of this.b) if (o.kind === "wall") { o.rot = 0; const w = (a, b) => this.at(o.i + a, o.j + b)?.kind === "wall" || inside(o.i + a, o.j + b) && this.gates.has(idx(o.i + a, o.j + b)) ? 1 : 0; o.join = w(0, -1) | w(1, 0) << 1 | w(0, 1) << 2 | w(-1, 0) << 3; const W = (a, b) => this.at(o.i + a, o.j + b)?.kind === "wall", F = (a, b) => W(a, b) && W(a + 1, b) && W(a, b + 1) && W(a + 1, b + 1) ? 1 : 0; o.fill = F(0, 0) | F(-1, 0) << 1 | F(0, -1) << 2 | F(-1, -1) << 3; }
    const mid = o => [o.i + o.w / 2, o.j + o.d / 2];
    const svc = this.b.filter(o => !o.rise && KINDS[o.kind].reach && o.kind !== "woodcutter").map(o => ({ k: o.kind, r: KINDS[o.kind].reach + wider(o), m: mid(o) }));
    const foul = this.b.filter(o => !o.rise && FOUL[o.kind]), work = this.b.filter(o => o.kind !== "house" && jobsOf(o) > 1); this.cap = 0; this.jobs = 0;
    for (const o of this.b) {
      if (o.kind !== "woodcutter") o.site = this.site(o.kind, o.i, o.j, o.w, o.d); this.jobs += jobsOf(o);
      if (o.kind !== "house") { const [x, z] = mid(o); o.serv = {}; for (const s of svc) if (s.k === "firehouse" && Math.hypot(s.m[0] - x, s.m[1] - z) <= s.r) o.serv.firehouse = 1; continue; }        // (a workplace is only asked whether the engine can reach it)
      const [x, z] = mid(o); o.serv = {};
      for (const s of svc) if (Math.hypot(s.m[0] - x, s.m[1] - z) <= s.r) o.serv[s.k] = 1;
      o.foul = 0; o.muck = 0; for (const f of foul) { const [r, n] = FOUL[f.kind], [a, b] = mid(f), d = Math.hypot(a - x, b - z); if (d < r) { const v = n * Math.min(1, (r - d) / r * 1.6); o.foul += v; if (f.kind === "farm") o.muck += v; } } o.foul = Math.min(18, o.foul); o.muck = Math.min(o.muck, o.foul);
      o.toWork = work.length ? Math.min(...work.map(w => { const [a, b] = mid(w); return Math.hypot(a - x, b - z); })) : 0;
      this.cap += capOf(o);
    }
  }
  // what the house still lacks before its owners rebuild; null when nothing bigger exists
  wants(o) {
    const s = o.serv, L = o.level + 1;
    if (L > 5) return null;
    const need = { 2: [1, ["market"]], 3: [2, ["market", "church"]], 4: [3, ["market", "church", "infirmary"]], 5: [4, ["market", "church", "infirmary", "garden"]] }[L];
    const miss = need[1].filter(k => !s[k]).map(k => KINDS[k].name.toLowerCase());
    if (this.age < need[0]) miss.push("a later age");
    return { level: L, miss };
  }
  // what the town is short of, worst first: [how many it touches, what, what would help]
  needs() {
    const hs = this.b.filter(o => o.kind === "house" && !o.draft && !o.rise), L = [], n = hs.length || 1, lack = k => hs.filter(o => !o.serv[k]).length, add = (c, t, fix) => { if (c > 0) L.push([c, t, fix]); }, can = k => KINDS[k] && KINDS[k].age <= this.age;
    { const D = this.daily(), w = WARES, d = this.deal; if (this.gold < -500) add(n * 1.2, `The town owes ${Math.round(-this.gold).toLocaleString("en-GB")} thalers`, D.net > 0 ? `Paid off in about ${Math.ceil(-this.gold / D.net)} days if nothing more is built on credit.` : "And it is not earning enough to pay it off. The town's books (B) show what costs more than it brings."); else if (!D.guess && D.net < -0.5) add(n * 0.9, "The town spends more than it earns", `${Math.round(-D.net)} thalers a day, building aside. The town's books (B) show what costs more than it brings.`);
      if (d) { const left = d.by - (this.days || 0), got = Math.floor(d.got || 0); add(left <= 3 ? n * 1.1 : n * 0.25, `${d.from} wants ${d.n - got} more ${w[d.what][0]}`, `${got} of ${d.n} sent so far, ${left} day${left === 1 ? "" : "s"} left, for ${d.pay.toLocaleString("en-GB")} thalers. ${d.what === "goods" ? "More workshops" : d.what === "food" ? "More farms" : "More woodcutters"} would make it sooner.`); }
      if (this.crownAnger > 0) add(n * 0.3, "The crown is displeased", "Its dues are half as much again until next year.");
      const bare = this.b.filter(o => o.kind === "woodcutter" && (o.site?.[0] ?? 1) < 0.3).length; add(bare * 3, `woodcutter${bare === 1 ? " has" : "s have"} hardly a tree near`, "Pull it down and build it in thick woods.");
      if (this.glut) add(n * 0.4, "Goods are piling up unsold", "A market or a quay to sell them, or fewer workshops."); }
    if (this.hungry) add(n, "The granary is empty", "More farms, or a quay for fish. Bread is being bought in meanwhile.");
    add(lack("market"), "homes are far from any market", "A market among the houses.");
    if (this.pop > 150 && !this.graveyard()) add(n * 0.3, this.has("cemetery") ? "The cemetery is full" : "The dead have nowhere to lie", "A cemetery (Build, Public services).");
    if (can("church")) add(lack("church"), "homes hear no church bell", "A church within reach.");
    if (can("school") && this.pop > 150) add(lack("school"), "homes have no school in reach", "A school among the houses.");
    if (can("infirmary")) add(lack("infirmary"), "homes have no infirmary near", "An infirmary; it also blunts every sickness.");
    add(hs.filter(o => o.foul - o.muck > 0).length, "homes sit beside smoke and noise", "Keep workshops and works apart from houses, or move the houses."); if (this.age >= 2) add(hs.filter(o => o.kids > 0 && !o.serv.school).length, "families have children and no school in reach", "A school (Build, Public services). Their parents mind it."); if (this.pop >= 60) add(hs.filter(o => !o.serv.watch).length * 0.5, "homes have no watch within call", "Thieves pick the houses nobody is watching. Build a watch house (Build, Public services)."); add(hs.filter(o => o.muck > 0).length, "homes sit beside a farmyard", "Nobody likes the muck heap and the flies. Keep farms a plot or two from houses.");
    add(hs.filter(o => farOf(o) > 0).length, "homes are a long walk from any work", "Work nearer home, or homes nearer work.");
    { const out = this.out ?? Math.round(this.idle * this.pop); if (out > 0.06 * this.pop) add(out, "people have no work", "Farms, workshops, a quay: anything that hires."); }
    if (this.staff < 0.85 && this.pop > 10) add(Math.round((1 - this.staff) * n), "workplaces are short of hands", "More homes, and the mood to fill them.");
    if (this.cap && this.pop >= this.cap * 0.97) add(Math.round(n / 3), "Every bed in town is taken", "More homes, or taller ones.");
    if (this.wood < 5 && this.pop > 0 && !this.city) add(Math.round(n / 2), "The woodyard is bare", "A woodcutter among trees.");
    { const far = this.b.filter(o => o.kind === "farm" && o.site && !/mill/.test(o.site[1])).length; if (far >= 2) add(far, "farms have no mill in reach", "A windmill among them: a quarter more corn from each."); }
    return L.sort((a, b) => b[0] - a[0]);
  }
  houseMood(o) {
    const s = o.serv;
    return 42 + (s.market ? 10 : 0) + (s.church ? 12 : 0) + (s.infirmary ? 8 : 0) + (s.garden ? 8 : 0) + (s.inn ? 5 : 0) + (s.school ? 6 : 0) + (s.press ? 5 : 0) + (s.watch ? 5 : 0) + (s.firehouse ? 3 : 0) - (o.robbed > 0 ? 5 : 0) - (o.shaken > 0 ? 6 : 0) + Math.min(3, (s.bench ? 1 : 0) + (s.shrub ? 1 : 0) + (s.flowers ? 1 : 0) + (s.lamp ? 1 : 0) + (s.statue ? 1 : 0) + (s.fountain ? 1 : 0)) - (o.kids > 0 && !s.school && this.age >= 2 ? 5 : 0) - (s.rubble ? 4 : 0) + (s.tables ? 2 : 0) + (s.monument ? 4 : 0) + Math.min(9, WONDERS.reduce((n, k) => n + (s[k] ? 4 : 0), 0)) + (s.powerhouse ? 10 : s.gasworks ? 7 : 0) - (o.foul || 0) - farOf(o) + KIN * (o.kin || 0) - (this.age - 1) * 4 + Math.min(6, Object.keys(o.look?.extras || {}).length * 1.5) + (o.plan ? stats(o.plan).green + typeOf(o.plan).mood : 0);      // a kept-up house is a prouder one
  }

  // great houses take their tenants a season at a time: quickly where the household has means and there is a church, a school, a garden or an inn near, very slowly where there is neither
  fillUp() { let any = false; for (const o of this.b) if (o.fill != null && o.kind === "house" && !o.rise) { o.fill += fillRate(o); if (o.fill >= 1) delete o.fill; any = true; } else if (o.fill != null && o.kind !== "house") delete o.fill; if (any) this.survey(); }
  planOf(o) { return o.plan || defaultPlan(o.kind, o.level); }
  bill(kind, level, from, to) {
    const add = to.f.reduce((a, f, F) => a + f.c.reduce((n, v, i) => n + (v && !from.f[F]?.c[i] ? 1 : 0), 0), 0), need = KINDS[kind].wood ? Math.round(KINDS[kind].wood * add / stats(defaultPlan(kind, 1)).cells) : 0; return { gold: planCost(kind, level, KINDS[kind].cost, from, to), need };
  }
  // putting a building on a lot, or drawing again the one that's there; null if it can't be done
  work(o, kind, plan) {
    const k = KINDS[kind]; if (!CAN_PLAN[kind] || k.age > this.age || k.pop > this.pop || k.one && this.b.some(x => x !== o && x.kind === kind) || String(dims(kind, plan)) !== String(dims(o.kind, o.plan)) || wrong(kind, plan, this.age)) return null;
    const was = this.planOf(o), from = o.kind === "lot" ? { f: [], g: was.g } : plan.W ? asLot(o.kind, was) : was, { gold, need } = this.bill(kind, kind === o.kind ? o.level : 1, from, plan), short = Math.max(0, need - Math.floor(this.wood)), refit = o.kind === "lot" || o.kind === kind ? 0 : k.cost * 0.3 * Math.max(0.5, size(kind, plan));
    return { gold: Math.round(gold + refit + short * 3), wood: need - short, short };
  }
  construct(o, kind, plan) {
    if (this.over || !this.b.includes(o)) return false; const w = this.work(o, kind, plan); if (!w || !this.afford(w.gold)) return false;
    this.gold -= w.gold; this.wood -= w.wood; this.book("building", -w.gold); delete o.ext; delete o.draft; delete o.draftKind; delete o.cut; o.plan = plan;
    if (o.kind !== kind) { o.kind = kind; o.level = 1; delete o.fill; if (kind === "house" && plan && plan.W * plan.D > PER * PER) o.fill = 0.2; o.tier = this.age; o.born = this.year + part(this.season) / TURNS; o.serv = {}; delete o.made; delete o.want; delete o.out; if (o.look) delete o.look.front; { const n = daysFor(kind, plan); if (n) o.rise = o.riseN = n; } this.survey(); this.pop = Math.min(this.pop, this.cap + 6); }
    this.survey(); this.dirty = true; this.on("built", o); this.ruin(); return true;
  }
  // what an alteration costs; null if it can't be had
  alterCost(o, what, v) {
    if (what === "wall" || what === "roof" || what === "trim") return v === null ? 0 : PAINT_COST * o.w * o.d;
    if (what === "extra") return o.look?.extras?.[v] ? 0 : EXTRAS[v].cost;
    if (what === "front") { if (!CAN_FRONT.includes(o.kind)) return null; if (v === null) return 0; const f = (o.kind === "house" ? FRONTS.house : FRONTS.other)[v - 1]; return !f || f[1] > this.age ? null : Math.round(KINDS[o.kind].cost * 0.25 * (o.kind === "house" ? v : 1)); }
    if (what === "hand") return !CAN_PLAN[o.kind] ? null : v === null ? 0 : Math.round(KINDS[o.kind].cost * 0.15 * (o.kind === "house" ? o.level || 1 : 1));
    if (what === "extend") return !CAN_EXTEND[o.kind] || CAN_PLAN[o.kind] || (o.ext || 0) >= MAX_EXT || !this.room(o) ? null : Math.round(KINDS[o.kind].cost * (o.kind === "house" ? o.level : 1) * (0.5 + 0.25 * (o.ext || 0)));
    if (what === "plan") { const w = this.work(o, o.kind, v); return w && w.gold; }
    if (what === "name") return 0;
    if (what === "turn") return o.w === o.d && !["quay", "fishport", "farm"].includes(o.kind) ? 0 : null;
    return null;
  }
  // the next row of plots on one side of a building (0 to the right of it as seen from the street, 1 to the left, 2 behind): what it costs and what it brings, or why it can't be had
  moreGround(o, side) {
    if (!CAN_PLAN[o.kind] || o.kind === "lot") return null; const p = asLot(o.kind, this.planOf(o)), [fx, fz] = DIRS[o.rot], [dx, dz] = [[fz, -fx], [-fz, fx], [-fx, -fz]][side]; if ((side === 2 ? p.D : p.W) >= BIGGEST * PER) return { why: "It is as large as a lot may be that way." };
    const cells = [], lots = new Set(); if (dx) for (let b = 0; b < o.d; b++) cells.push([dx > 0 ? o.i + o.w : o.i - 1, o.j + b]); else for (let a = 0; a < o.w; a++) cells.push([o.i + a, dz > 0 ? o.j + o.d : o.j - 1]);
    for (const [i, j] of cells) { if (!inside(i, j)) return { why: "That is outside the town's land." }; if (this.isWater(i, j)) return { why: "There is water there." }; const g = this.grid[idx(i, j)]; if (g === -1) return { why: "There is a street there." }; if (g > 0) { const l = this.at(i, j); if (l?.kind !== "lot") return { why: "Something stands there already." }; lots.add(l); } if (this.verge[idx(i, j)]) return { why: "A street cuts across that corner." }; }
    for (const l of lots) for (let b = 0; b < l.d; b++) for (let a = 0; a < l.w; a++) if (!cells.some(c => c[0] === l.i + a && c[1] === l.j + b)) return { why: "The empty lot there is larger than this would take." };
    const t = widen(o.kind, p, side, this.age), { gold, need } = this.bill(o.kind, o.level, t.from, t.plan), short = Math.max(0, need - Math.floor(this.wood)), own = cells.filter(([i, j]) => this.grid[idx(i, j)] > 0).length, then = { ...o, plan: t.plan };
    return { cells, lots, plan: t.plan, built: t.built, gold: Math.round(gold + landPrice({ W: PER, D: PER }) * (cells.length - own) + short * 3), wood: need - short, short, jobs: postsOf(then), beds: o.kind === "house" ? capOf(then) : 0, keep: this.keepOne(then) - this.keepOne(o) };
  }
  takeGround(o, side) {
    if (this.over || !this.b.includes(o) || o.rise || o.fire) return false; const m = this.moreGround(o, side); if (!m || m.why || !this.afford(m.gold)) return false;
    this.gold -= m.gold; this.wood -= m.wood; this.book("building", -m.gold); if (m.lots.size) this.b = this.b.filter(x => !m.lots.has(x)); for (const [i, j] of m.cells) { this.grid[idx(i, j)] = o.id; this.trees[idx(i, j)] = 0; }
    o.i = Math.min(o.i, ...m.cells.map(c => c[0])); o.j = Math.min(o.j, ...m.cells.map(c => c[1])); o.plan = m.plan; [o.w, o.d] = this.size(o.kind, o.rot, o.plan); delete o.hire;
    this.survey(); this.dirty = true; this.on("built", o); this.ruin(); return true;
  }
  // the plot an extension would be built on, or null if it is hemmed in
  room(o) { const [fx, fz] = DIRS[o.rot], own = (i, j) => i >= o.i && j >= o.j && i < o.i + o.w && j < o.j + o.d || (o.wings || []).some(w => w[0] === i && w[1] === j), cells = []; for (let b = 0; b < o.d; b++) for (let a = 0; a < o.w; a++) cells.push([o.i + a, o.j + b]); for (const w of o.wings || []) cells.push(w);
    for (const [dx, dz] of [[fz, -fx], [-fz, fx], [-fx, -fz]]) for (const [i, j] of cells) { const x = i + dx, z = j + dz; if (!own(x, z) && inside(x, z) && !this.grid[idx(x, z)] && !this.isWater(x, z)) return [x, z]; } return null; }
  alter(o, what, v) {
    if (this.over || !this.b.includes(o)) return false; const c = this.alterCost(o, what, v); if (c === null || !this.afford(c)) return false;
    const L = o.look || (o.look = {});
    if (what === "extra") { const e = L.extras || (L.extras = {}); if (e[v]) delete e[v]; else e[v] = 1; }
    else if (what === "extend") { const [i, j] = this.room(o); this.grid[idx(i, j)] = o.id; (o.wings ||= []).push([i, j]); if (this.trees[idx(i, j)]) this.trees[idx(i, j)] = 0; o.ext = (o.ext || 0) + 1; this.survey(); }
    else if (what === "plan") return this.construct(o, o.kind, v);
    else if (what === "name") { const t = String(v).trim().slice(0, 32); if (t) L.name = t; else delete L.name; }
    else if (what === "turn") o.rot = (o.rot + 1) % 4;
    else if (v === null) delete L[what]; else L[what] = v;
    if (c) { this.gold -= c; this.book("building", -c); } this.dirty = true; this.ruin(); return true;
  }
  // give one building another's paint, front and trimmings; pays only for what changes
  copyCost(from, to) { return this.copySteps(from, to).reduce((a, [w, v]) => a + (this.alterCost(to, w, v) || 0), 0); }
  copySteps(from, to) {
    const a = from.look || {}, b = to.look || {}, out = []; if (from.kind === to.kind && from.plan && from.plan !== to.plan && JSON.stringify(from.plan) !== JSON.stringify(to.plan) && this.alterCost(to, "plan", from.plan) !== null) out.push(["plan", from.plan]); for (const k of ["wall", "roof", "trim"]) if ((a[k] ?? null) !== (b[k] ?? null)) out.push([k, a[k] ?? null]);
    if ((from.kind === "house") === (to.kind === "house") && (a.front ?? null) !== (b.front ?? null) && this.alterCost(to, "front", a.front ?? null) !== null) out.push(["front", a.front ?? null]);
    for (const k in EXTRAS) if (!!a.extras?.[k] !== !!b.extras?.[k]) out.push(["extra", k]); return out;
  }
  copyLook(from, to) { if (from === to) return false; const s = this.copySteps(from, to); for (const [w, v] of s) this.alter(to, w, v); return s.length > 0; }

  book(k, v) { const p = this.page || (this.page = {}); p[k] = (p[k] || 0) + v; }
  // the last year's turns, added up
  // what one thing costs to keep, a day
  keepOne(o) { const d = KINDS[o.kind]; return CHEAP * d.upkeep * keepOf(o) * (o.kind === "house" ? o.level : 1 + 0.22 * (this.age - d.age)) / TURNS; }
  // what the whole town costs to keep, a day: every street, bridge, plot and building
  dearness() { return 1 + this.pop / 5000; }        // (a big town's works are dearer by the head than a small one's: more ground, more rock, more people to buy out)
  workKeep(k) { return this.works?.[k] ? WORKS[k].cost(this) * 0.03 : 0; }
  worksKeep() { let n = 0; for (const k in this.works || {}) if (WORKS[k]) n += this.workKeep(k); return n; }
  keep() { let keep = CHEAP * (this.bridges * 2 + this.paved.size * 0.6) / TURNS + this.worksKeep() / TURNS * 3; for (const o of this.b) keep += this.keepOne(o); return keep * this.diff().keep; }
  diff() { return HARD[this.hard] || HARD.fair; }
  // yesterday's money in and out, leaving aside what was spent on building and one-off windfalls
  daily() { const ps = this.books.slice(-3); if (!ps.length) { const out = this.keep() / 3; return { inc: 0, out, net: -out, guess: true }; } let inc = 0, out = 0; for (const p of ps) for (const k in p) if (k !== "building" && k !== "events" && k !== "arming soldiers" && k !== "soldiers") p[k] > 0 ? inc += p[k] : out -= p[k]; inc /= ps.length; out /= ps.length; out += (this.troops || 0) * PAY; return { inc, out, net: inc - out }; }      // (over three days, since the upkeep falls on one of them)
  ledger() {
    const t = {}; for (const p of this.books.slice(-TURNS)) for (const k in p) t[k] = (t[k] || 0) + p[k];
    return t;
  }
  say(t, s, tone = "", at = null) { const n = { year: this.year, season: this.season, t, s, tone }; if (at) n.at = [at.i + at.w / 2, at.j + at.d / 2]; this.log.push(n); if (this.log.length > 60) this.log.shift(); this.on("news", n); }

  dues() { return 30 * Math.pow(1.0232, this.year - START); }
  // the lines the horse cars run on: chosen once down the longest, busiest, straightest streets and kept, so the rails stay where they were laid. A bigger town gets more of them
  tramLines() {
    if (!this.works?.tramway) return []; const ok = k => { const i = k % N, j = Math.floor(k / N); return this.isRoad(i, j) && !this.isWater(i, j) && !this.gates.has(k); }, L = this.tram = (this.tram || []).filter(l => l.length > 8 && l.every(ok)), most = Math.min(4, 1 + Math.floor(this.pop / 1200)); if (L.length >= most) return L;
    const tiles = []; for (let k = 0; k < N * N; k++) if (ok(k)) tiles.push(k); if (tiles.length < 14) return L; const busy = new Float32Array(N * N); for (const o of this.b) if (!KINDS[o.kind].prop && o.kind !== "lot" && o.kind !== "wall") for (let b = -2; b <= o.d + 1; b++) for (let a = -2; a <= o.w + 1; a++) if (inside(o.i + a, o.j + b)) busy[idx(o.i + a, o.j + b)] += o.kind === "house" ? 0.25 : 0.6;
    while (L.length < most) { const R = rng(this.seed * 31 + L.length * 977 + tiles.length), used = new Set(L.flat()); let best = null, bs = 12;
      for (let n = 0; n < 160; n++) { const walk = (k, di, dj, seen) => { const out = []; for (let q = 0; q < 26; q++) { const i = k % N, j = Math.floor(k / N), opt = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => (a !== -di || b !== -dj) && inside(i + a, j + b) && ok(idx(i + a, j + b)) && !seen.has(idx(i + a, j + b))); if (!opt.length) break; const on = opt.find(([a, b]) => a === di && b === dj), [a, b] = on && R() < 0.93 ? on : opt[Math.floor(R() * opt.length)]; k = idx(i + a, j + b); di = a; dj = b; seen.add(k); out.push(k); } return out; };
        const k = tiles[Math.floor(R() * tiles.length)], v = R() < 0.5, seen = new Set([k]), f = walk(k, v ? 1 : 0, v ? 0 : 1, seen), g = walk(k, v ? -1 : 0, v ? 0 : -1, seen), l = [...g.reverse(), k, ...f]; if (l.length < 10) continue;
        let turns = 0, b = 0, over = 0; for (let q = 0; q < l.length; q++) { b += Math.min(2, busy[l[q]]); if (used.has(l[q])) over++; if (q > 1 && l[q] - l[q - 1] !== l[q - 1] - l[q - 2]) turns++; } const sc = l.length * 0.5 + b - turns * 4 - over * 3; if (sc > bs) { bs = sc; best = l; } }
      if (!best) break; L.push(best); }
    return L;
  }
  // a town work: why it can't be had yet (or null), and buying it
  workWhy(k) { const W = WORKS[k], w = this.works || {}; if (!W) return "No such thing."; if (w[k]) return "Done."; if (this.vote?.out) return outWhy(this); if (this.age < W.age) return `Not before ${AGES[W.age].name.replace(/^The /, "the ")}.`; if (W.river && !this.b.some(o => !KINDS[o.kind].prop && [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([a, b]) => this.isWater(o.i + a, o.j + b)))) return "The town has no water by its houses."; if (!this.canPay(Math.round(W.cost(this)))) return "The bankers won't lend so much."; return null; }
  buyWork(k) { if (this.over || this.workWhy(k)) return false; const W = WORKS[k], c = Math.round(W.cost(this)); this.gold -= c; this.book("building", -c); (this.works ||= {})[k] = c; if (k === "paving") for (const q of this.townStreets()) this.paved.add(q); this.moodShock += 4; this.say(W.name, W.did, "good"); this.on("work", { k }); this.dirty = true; return true; }
  // what the bankers will lend: more to a town that earns more. Past it nothing more can be built or bought on credit
  credit() { const L = this.ledger(), inc = Math.max((L.taxes || 0) + (L.trade || 0) + (L["sales tax"] || 0), this.books.length < TURNS ? this.daily().inc * TURNS : 0); return Math.round(Math.max(3000, inc * 0.6) / 100) * 100; }
  canPay(c) { return !(c > 0) || this.gold - c >= -this.credit(); }        // (asked quietly, for a price on a page; afford() says so out loud)
  afford(c) { if (!(c > 0) || this.gold - c >= -this.credit()) return true; const k = this.credit(); this.whyNot = this.gold < -k * 0.98 ? `The bankers will lend no more: the town already owes ${Math.round(-this.gold).toLocaleString("en-GB")} thalers, and they stop at ${k.toLocaleString("en-GB")}. Earn it back first.` : `That would take the town past the ${k.toLocaleString("en-GB")} thalers the bankers will lend. They lend more to a town that earns more.`; this.on("broke", this.whyNot); return false; }
  yearNet() { const L = this.ledger(); let n = 0; for (const k in L) if (k !== "building" && k !== "events") n += L[k]; return n; }
  accounts() {
    const L = this.ledger(), occ = this.cap ? Math.min(1, this.pop / this.cap) : 0, F = levyOf(this) / TURNS * (this.has("townhall") ? 1.2 : 1) * (this.works?.tramway ? 1.08 : 1) * Math.min(1.14, Math.max(0.9, 0.6 + this.mood / 130)) * 1.1 * occ, room = { station: 900, quay: 34, market: 8 }, cap = this.b.reduce((a, o) => a + (room[o.kind] ? room[o.kind] * mulOf(o) : 0), 0), K = this.diff().keep, sales = this.sales || 0, rows = {}, open = (this.lines || []).filter(l => l.open), guests = open.filter(l => l.k === "people").length * this.pop * 1.5 / TURNS, fees = natureUp(this, "university") ? this.pop * 0.35 / TURNS : 0, sold = Math.max(0, (L.trade || 0) / TURNS - guests - fees);        // (visitors by rail are the station's doing and students the university's; the rest is sold over the counters)
    for (const o of this.b) { if (o.draft || o.rise || o.kind === "lot" || o.kind === "rubble") continue; const r = rows[o.kind] ||= { kind: o.kind, n: 0, keep: 0, brings: null, idle: 0, bare: 0 }, add = v => { r.brings = (r.brings || 0) + v; }; r.n++; r.keep += this.keepOne(o) * K;
      if (o.kind === "house") add(taxOf(o) * F * (o.robbed > 0 ? 0.6 : 1)); else if (o.kind === "woodcutter") { add((o.made || 0) * 1.1); if ((o.site?.[0] ?? 1) < 0.3) r.bare++; } else if (o.kind === "farm") add((o.made || 0) * 0.7 / TURNS); else if (o.kind === "fishport") add(3.4 * Q * mulOf(o) * (this.staff ?? 1) * 0.7 * 6 / 7);
      else if (o.made != null && (o.kind === "workshop" || o.kind === "brickworks" || o.kind === "factory")) { add(o.made * 4.5); if (this.glut) r.idle++; }
      if (room[o.kind] && cap) add(sold * room[o.kind] * mulOf(o) / cap + (o.kind === "quay" ? 5 * Q * mulOf(o) * 0.7 * 6 / 7 : 0)); if (o.took && sales) add(o.took * sales); }
    if (rows.station) { rows.station.brings = (rows.station.brings || 0) + guests; for (const l of open) rows.station.keep += lineKeep(l) / TURNS; } if (fees && rows[NATURES.university.kind]) rows[NATURES.university.kind].brings = (rows[NATURES.university.kind].brings || 0) + fees;
    if (this.troops) { const r = rows.barracks ||= { kind: "barracks", n: 0, keep: 0, brings: null }; r.keep += this.troops * PAY; r.men = this.troops; }
    return Object.values(rows).sort((a, b) => b.keep - a.keep);
  }
  rate() { return 0.015 + 0.02 * Math.min(1, -Math.min(0, this.gold) / 100000); }

  // the day's building work: f is the share of a working day just gone by. A building is nothing but a site until its work is done
  labour(f) {
    if (!(f > 0)) return; this.worked = (this.worked || 0) + f; let done = false;
    for (const o of this.b.filter(o => o.sweep)) { o.sweep -= f; if (o.sweep <= 1e-6) { this.on("swept", o); this.clear(o.i, o.j, true); } }
    for (const o of this.b) if (o.rise) { o.rise -= f; if (o.rise <= 1e-6) { delete o.rise; delete o.riseN; done = true; this.on("raised", o); } }
    if (done) { this.survey(); this.dirty = true; }
  }
  raiseAll() { for (const o of this.b) { delete o.rise; delete o.riseN; } this.survey(); this.dirty = true; }
  step() {
    if (this.over) return;
    this.labour(Math.max(0, 1 - (this.worked || 0))); this.worked = 0;
    const R = this.rand, S = this.season, pop = this.pop, A = this.age;
    this.harvested = 0;
    // every master looks at his till: is another hand worth his wage, and can I pay him?
    { const custom = Math.max(0.97, Math.min(1.25, 0.65 + this.mood / 110)) * (this.glut ? 0.96 : 1) * (this.hungry ? 0.93 : 1); let jobs = 0, sold = 0;
      for (const o of this.b) { const v0 = TAKES[o.kind], posts = v0 ? postsOf(o) : 0; if (!posts) { jobs += jobsOf(o); continue; }
        const site = o.kind === "house" ? 1 : Math.sqrt(Math.max(0.45, Math.min(1.3, o.site?.[0] ?? 1))), v = v0 * custom, w = wageOf(o), n = jobsOf(o), filled = n * (this.staff ?? 1);
        const took = v * site * posts * Math.pow(filled / posts, 0.75) / 0.68, paid = w * filled; o.took = took; o.paid = paid; const st = took * (this.sales || 0); sold += st; o.till = Math.max(-w * 7, (o.till ?? w * posts * 6) + took - st - paid); if (o.till > w * posts * 30) o.till = w * posts * 30;
        const want = Math.max(Math.ceil(posts * 0.5), Math.min(posts, Math.round(posts * Math.pow(v / w, 2)))); let hire = n, why = "";
        if (o.till <= -w * 6) { hire = Math.max(Math.ceil(posts * 0.5), n - 1); why = "The till has been empty a good while: a hand has to go."; } else if (want < n) { hire = n - 1; why = "Trade is thin: a hand is not earning his wage."; } else if (want > n) { if (o.till >= w * 7) { hire = n + 1; why = "Taking on another hand."; } else why = "Could use another hand, but cannot pay one yet."; }
        o.why = why; if (hire === posts) delete o.hire; else o.hire = hire; jobs += jobsOf(o); }
      if (this.city && this.offJobs == null) this.offJobs = Math.max(0, Math.round(Math.max(pop, this.cap) * 0.58 * 0.96 - jobs));        // (a great city lives by a hundred trades nobody builds a house for: porters, clerks, servants, hawkers)
      this.jobs = jobs + (this.offJobs || 0); this.salesDue = sold * 0.25; }
    const workers = Math.max(0, pop * 0.58 - (this.troops || 0)), staff = this.jobs ? Math.min(1, workers / this.jobs) : 1;
    const idle = workers > 0 ? Math.max(0, workers - this.jobs) / workers : 0;
    this.staff = staff; this.idle = idle;
    const skill = [0, 1, 1.3, 1.65, 2.1][A];

    // work
    let shopsWood = 0, made = 0;
    for (const o of this.b) {
      if (o.kind === "woodcutter") {
        let t = 0; const r = 6, spots = [];
        for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
          if (a * a + b * b > r * r || !inside(o.i + a, o.j + b)) continue;
          const k = idx(o.i + a, o.j + b); if (this.trees[k]) { t += this.trees[k]; spots.push([a * a + b * b, k]); }
        }
        o.site = this.site("woodcutter", o.i, o.j, o.w, o.d); o.yield = o.site[0];
        const got = 7 * mulOf(o) * Q * o.yield * staff * (1 + (skill - 1) * 0.6); this.wood += got; o.made = got;
        if (spots.length && R() < staff * Q) { spots.sort((p, q) => p[0] - q[0]); const k = spots[Math.floor(R() * Math.min(40, spots.length))][1]; this.trees[k]--; this.felled = k; this.on("fell", k); }
      } else if (o.kind === "farm" && S === HARVEST) {
        const all = 44 * o.site[0] * (mulOf(o) + 0.14 * (o.fields?.length || 0)) * skill * this.harvestMult * (0.88 + R() * 0.24), hands = o.hands != null ? Math.min(1, o.hands / Math.max(1, postsOf(o))) : staff * jobsOf(o) / Math.max(1, postsOf(o)); o.made = all * hands; o.lost = all - o.made; this.rotted = (this.rotted || 0) + o.lost; this.food += o.made; this.harvested += o.made; o.purse = (o.purse || 0) + o.made * 0.45;        // (the hands who really work this farm, where the town's people are known one by one)
      } else if (o.kind === "workshop") { o.want = 2.4 * Q * staff; o.out = 4 * Q * skill; }
      else if (o.kind === "brickworks") { o.want = 1.6 * Q * staff; o.out = 11 * Q * skill; }
      else if (o.kind === "factory") { o.want = 8 * Q * staff; o.out = 62 * Q * skill; }
      if (o.want) { o.want *= mulOf(o); o.out *= mulOf(o) * o.site[0]; shopsWood += o.want; }
    }
    if (S === HARVEST) { for (const o of this.b) if (o.plan?.g) this.food += stats(o.plan).veg * 0.35 * this.harvestMult; this.harvestWas = this.harvestMult; this.harvestMult = 1; }
    // the boats bring in fish, except when the river's frozen
    if (S !== WINTER) for (const o of this.b) if (o.kind === "quay" || o.kind === "fishport") this.food += (o.kind === "quay" ? 5 : 3.4) * Q * mulOf(o) * staff * skill;
    // barns and stores hold only so much: old corn spoils, and benches stand idle when nobody is buying
    // a bigger town wants more a head: fewer of its mouths grow anything, and there are horses, brewhouses and bakers' ovens to feed besides
    const big = this.big = this.city ? 1 : 1 + Math.min(1.5, pop / 400);
    { const store = this.store = 120 + pop * 2.5 + this.b.reduce((a, o) => a + (o.kind === "granary" && !o.rise ? 400 * Math.max(1, mulOf(o)) : o.kind === "farm" ? 45 * mulOf(o) : 0), 0), over = this.food - store;
      if (over > 0) { this.food = store; this.spoiled = (this.spoiled || 0) + over; }
      if (S === HARVEST) { if (this.rotted > 25 && this.rotted > this.harvested * 0.12) this.say("Corn left standing", `${Math.round(this.rotted)} bushels rotted in the fields: there were not hands enough to bring them in.`, "bad"); this.rotted = 0; }
      if (S === 5) { if (this.spoiled > 30) this.say("Corn spoiled", `${Math.round(this.spoiled)} bushels spoiled for want of a dry floor to keep them on. A granary would have held them.`, "bad"); this.spoiled = 0; } }
    const room0 = 80 + pop * 0.6, glut = this.goods > room0 ? 0.12 : 1; this.glut = glut < 1;
    if (glut < 1) { shopsWood *= glut; for (const o of this.b) if (o.want) o.out *= glut; }
    // fuel first in winter, then the benches; a factory buys coal and wood when the yard is bare
    if (S === WINTER) { const f = pop * 0.12 * big; const got = Math.min(this.wood, f); this.wood -= got; if (f > got) { const c = (f - got) * 2 * fuelPrice(this); this.gold -= c; this.book("bought in", -c); this.boughtWood = (this.boughtWood || 0) + c; } }
    if (shopsWood > this.wood) { const need = shopsWood - this.wood, c = need * 2.1 * fuelPrice(this); this.gold -= c; this.wood += need; this.book("bought in", -c); this.boughtWood = (this.boughtWood || 0) + c; }
    this.wood -= shopsWood;
    const better = madeMore(this); for (const o of this.b) if (o.want) { o.made = o.out * staff * better; made += o.made; o.want = 0; }
    this.goods += made; this.madeGoods = made; this.madeAvg = this.madeAvg == null ? made : this.madeAvg + (made - this.madeAvg) / (TURNS * 2); countryDay(this, S === HARVEST); natureDay(this); linesDay(this); voteDay(this); { const d = this.deal; if (d?.what === "goods" && d.got < d.n) { const g = Math.min(this.goods, made * 0.6, d.n - d.got); this.goods -= g; d.got += g; } }

    // bread
    const eat = pop / TURNS * big; this.hungry = false;
    // corn does not keep for ever: what lies beyond two years' bread goes to rats, weevils and damp, a tenth of it a season
    { const keep = eat * TURNS * 2, old = this.food - keep; if (old > 1 && !this.city) { const lost = old * 0.1; this.food -= lost; this.mice = (this.mice || 0) + lost; } if (S === 5) { if (this.mice > 30) this.say("Old corn lost", `${Math.round(this.mice)} bushels went to rats, weevils and damp this year. Corn does not keep beyond a second winter: a town this size cannot eat what it has laid by.`, "bad"); this.mice = 0; } }
    if (this.food >= eat) this.food -= eat;
    else {
      const short = eat - this.food; this.food = 0;
      const bill = short * (this.city ? CORN : 2.6) * breadPrice(this); this.gold -= bill; this.book(this.city ? "corn by the river" : "bought in", -bill); this.hungry = !this.city; if (!this.city) this.boughtFood = (this.boughtFood || 0) + bill;      // (a great city never fed itself: its corn comes in by barge and wagon, at the market's price)
    }
    // what the households use up
    const use = this.b.reduce((a, o) => a + (o.kind === "house" && o.level > 1 ? capOf(o) * 0.02 * Q * (o.level - 1) : 0), 0) * (this.cap ? pop / this.cap : 0) * big + pop * 0.004 * Q * (big - 1);
    this.supplied = use === 0 ? 0 : Math.min(1, this.goods / use); this.goods = Math.max(0, this.goods - use);

    // trade: the station first (it pays best), then the quay, then the market
    const outs = [["station", 900 * Q, 14], ["quay", 34 * Q * quayTrade(this), 6 * quayPrice(this)], ["market", 8 * Q, 4.5], ["villages", 260 * Q, 5]];
    let income = 0, sold = 0; const dm = demand(this);        // (and the villages that have joined the town buy from it too)
    for (const [k, room, price] of outs) {
      const n = k === "villages" ? dm - 1 : this.b.reduce((a, o) => a + (o.kind === k ? mulOf(o) * (k === "market" ? o.site[0] : 1) : 0), 0); if (!n) continue;
      const q = Math.min(Math.max(0, this.goods - 6), room * n); this.goods -= q; sold += q;
      // (a glut brings the price down)
      income += q * price * (this.war > 0 ? 1.15 : 1) / (1 + sold / (420 * Q * dm));
      const spare = Math.max(0, this.food - pop * 1.3 - 20), f = Math.min(spare, (room * n - q) * 1.5);
      if (f > 0) { this.food -= f; income += f * (this.war > 0 ? 1.05 : 0.7); }
      const logs = Math.min(Math.max(0, this.wood - 200), (room * n - q) * 0.8);
      if (logs > 0) { this.wood -= logs; income += logs * 1.1; }
    }
    this.gold += income; this.book("trade", income);

    // taxes, wages, the crown
    const occ = this.cap ? Math.min(1, pop / this.cap) : 0;
    let tax = 0; for (const o of this.b) if (o.kind === "house") tax += taxOf(o) * occ * (o.robbed > 0 ? 0.6 : 1) * (o.shaken > 0 ? 0.75 : 1);
    tax *= levyOf(this) / TURNS * (this.has("townhall") ? 1.2 : 1) * (this.works?.tramway ? 1.08 : 1) * Math.min(1.14, Math.max(0.9, 0.6 + this.mood / 130)) * 1.1;
    this.gold += tax; this.book("taxes", tax); if (this.salesDue > 0) { this.gold += this.salesDue; this.book("sales tax", this.salesDue); }
    this.growFarms(); this.days = (this.days || 0) + 1; if (this.days % 3 === 0) { const keep = this.keep(); this.gold -= keep; this.book("upkeep", -keep); }      // (the upkeep falls due every third day)
    if (this.troops) { const pay = this.troops * PAY; this.gold -= pay; this.book("soldiers", -pay); }
    // watchmen, lamps, drains, poor relief: a bigger town costs more a head, and more in every age
    const watch = Math.pow(pop, 1.25) * [0, 0.03, 0.16, 0.22, 0.27][A] / TURNS; this.gold -= watch; this.book("watch and relief", -watch);
    if (this.crownAnger > 0) this.crownAnger--; const dues = (this.dues() * this.diff().dues * (this.crownAnger > 0 ? 1.5 : 1) + Math.max(0, this.gold - 8000) * 0.035 + Math.max(0, this.gold - 60000 - 20 * this.pop) * 0.05) / TURNS; this.gold -= dues; this.book("crown's dues", -dues);
    if (this.gold < 0) { const i = -this.gold * this.rate() / TURNS; this.gold -= i; this.book("interest", -i); }

    // mood, and who comes or goes
    const hs = this.b.filter(o => o.kind === "house");
    let m = hs.length ? hs.reduce((a, o) => a + this.houseMood(o) * capOf(o), 0) / Math.max(1, this.cap) : 20;
    m += Math.min(8, this.b.reduce((n, o) => n + (KINDS[o.kind].wonder && !o.rise ? 2 : 0), 0));        // (the town is proud of its great buildings)
    m += 1.5 * (this.charters || 0) + worksMood(this);        // (a chartered town holds its head up)
    if (this.pop > 150 && !this.graveyard()) m -= 4;        // (the dead have nowhere to lie)
    m += levyMood(levyOf(this)) + salesMood(this.sales || 0) + this.supplied * 8 - idle * 45 - (this.hungry ? 18 : 0) + this.moodShock;
    this.moodShock *= 0.88;
    m = Math.max(0, Math.min(100, m)); this.mood += (m - this.mood) * 0.22;
    const target = this.cap * Math.max(0, Math.min(1, (this.mood - 14) / 30));
    { let a = 0, b = 0; for (const o of hs) { const c = capOf(o); a += drawOf(o, this) * c; b += c; } this.pull = b ? a / b : 1; }
    const empty = this.pop < 1 && !this.settled;
    if (this.pop < target) this.pop = Math.min(target, this.pop + Math.max(this.pop < 1 ? 4 : this.pop < 50 ? 2 : 0.5, this.pop * 0.017 + (target - this.pop) * 0.035) * Math.max(0.45, Math.min(3.5, this.pull)));
    else this.pop += (target - this.pop) * 0.08;
    if (empty && this.pop >= 1) { this.settled = 1; if (this.clock <= START + 5) this.say("The first families", "A cart came up the road this morning with beds, hens and a grandmother on it. They have looked the houses over and mean to stay. More will follow while there is room, bread and work.", "good"); }
    this.peakPop = Math.max(this.peakPop, this.pop);

    this.rebuild(R); this.chance(R); expoDay(this, R); this.ambitions();
    for (let k = 0; k < this.trees.length; k++) if (this.trees[k] < this.land.wood[k] && !this.grid[k] && R() < 0.035 * Q) { this.trees[k]++; this.grown = true; }

    this.books.push(this.page || {}); this.page = {}; if (this.books.length > 14) this.books.shift();
    // the year turns
    const q = part(this.season) + 1; this.season = YEAR[q % TURNS]; if (q >= TURNS) {      // (the calendar stops at the new century: the town goes on, year after year, but it stays 1900)
      if (this.year < END) { this.year++; (this.hist ||= []).push([this.year, Math.round(this.pop), Math.round(this.gold), Math.round(this.mood)]); this.newYear(); }
      else { this.past = (this.past || 0) + 1; const nx = AGES[this.age + 1]; if (nx && this.pop >= nx.pop) { this.age++; this.ageWait = false; this.dirty = true; this.on("age", this.age); } }
      rivalYear(this, R); countryYear(this, R); natureYear(this, R); linesYear(this, R); voteYear(this, R);
    }
    this.worstDebt = Math.min(this.worstDebt, this.gold);
    this.fillUp(); this.warn(); this.ruin();
    if (!this.over && this.year >= END && !this.century) { this.century = 1; this.on("century"); }
    this.on("turn");
  }

  rebuild(R) {
    let ch = false;
    for (const o of this.b) {
      if (o.kind === "house") {
        const w = this.wants(o);
        if (w && !w.miss.length && this.mood > 40 && this.pop > this.cap * 0.75 && R() < 0.04 * Q) { o.level++; ch = true; this.on("rebuilt", o); }
        else if (o.level > 1 && this.mood < 18 && R() < 0.012 * Q) { o.level--; ch = true; }
      } else if (o.kind !== "lot" && o.tier < this.age && R() < 0.035 * Q) { o.tier++; ch = true; this.on("rebuilt", o); }
    }
    if (ch) { this.survey(); this.dirty = true; }
  }
  // answer what was asked; left unanswered, it is refused
  answer(yes) { const a = this.ask; if (!a) return false; const P = PETITIONS[a.k], e = yes ? a.yes : P.no; if (yes && (e.gold || 0) < 0 && !this.afford(-e.gold)) return false; this.ask = null; if ((yes || P.either) && P.once) this[P.once] = 1; if (!yes) P.refuse?.(this, a.yes || {}); if (e.deal) this.deal = e.deal; if (P.yes === offerJob) { this.jobLast = a.yes.job?.k; if (yes) this.job = e.job; else this.jobAt = this.clock - 2; } if (e.troops) { const n = Math.min(this.troops, -e.troops); this.troops -= n; this.pop = Math.max(0, this.pop - n); } if (e.loan) this.crownLoan = (this.crownLoan || 0) + Math.round(-e.gold * 1.25); if (e.favour) { this.favour = (this.favour || 0) + 1; this.warFavour = (this.warFavour || 0) + 1; } if (e.anger) this.crownAnger = TURNS; this.gold += e.gold || 0; this.food = Math.max(0, this.food + (e.food || 0)); this.wood = Math.max(0, this.wood + (e.wood || 0)); this.moodShock += e.mood || 0; if (e.gold) this.book("events", e.gold); this.say(P.t, yes ? P.did : P.not, (e.mood || 0) < 0 ? "bad" : ""); return true; }
  // ---- things that happen in the streets: a parade, a wedding, a funeral, a feast day, a crowd before the town hall. Each is really there for the day, and the town feels it
  // the way a procession goes: from the middle of town along the streets as far as they run
  march(o) {
    o ||= this.b.find(b => b.kind === "townhall") || this.b.find(b => b.kind === "market") || this.b.find(b => b.kind === "church") || this.b[0]; if (!o) return null;
    let st = null, bd = 1e9; const ci = o.i + o.w / 2 - 0.5, cj = o.j + o.d / 2 - 0.5; for (let j = Math.max(0, o.j - 3); j < Math.min(N, o.j + o.d + 3); j++) for (let i = Math.max(0, o.i - 3); i < Math.min(N, o.i + o.w + 3); i++) if (this.isRoad(i, j) && !this.isWater(i, j)) { const d = Math.hypot(i - ci, j - cj); if (d < bd) { bd = d; st = [i, j]; } } if (!st) return null;
    // the farthest street tile from here, preferring to keep straight on, and then the farthest from that: a way right through the town past its middle
    const far = from => { const seen = new Map([[idx(...from), null]]), q = [from]; let last = from; for (let h = 0; h < q.length && h < 900; h++) { const c = q[h]; last = c; for (const n of this.streetSteps(c[0], c[1])) { const k = idx(n[0], n[1]); if (seen.has(k) || this.isWater(n[0], n[1])) continue; seen.set(k, c); q.push(n); } } const path = []; for (let c = last; c; c = seen.get(idx(c[0], c[1]))) path.push(c); return path; };
    const a = far(st), p = far(a[0]); return p.length > 44 ? p.slice(0, 44) : p.length >= 5 ? p : null;
  }
  // the way a funeral goes: through the streets to the cemetery gate, from as far off as they run
  toGrave(o) {
    let st = null, bd = 1e9; const ci = o.i + o.w / 2 - 0.5, cj = o.j + o.d / 2 - 0.5; for (let j = Math.max(0, o.j - 3); j < Math.min(N, o.j + o.d + 3); j++) for (let i = Math.max(0, o.i - 3); i < Math.min(N, o.i + o.w + 3); i++) if (this.isRoad(i, j) && !this.isWater(i, j)) { const d = Math.hypot(i - ci, j - cj); if (d < bd) { bd = d; st = [i, j]; } } if (!st) return null;
    const seen = new Map([[idx(...st), null]]), q = [st]; let last = st; for (let h = 0; h < q.length && h < 900; h++) { const c = q[h]; last = c; for (const n of this.streetSteps(c[0], c[1])) { const k = idx(n[0], n[1]); if (seen.has(k) || this.isWater(n[0], n[1])) continue; seen.set(k, c); q.push(n); } }
    const path = []; for (let c = last; c; c = seen.get(idx(c[0], c[1]))) path.push(c); return path.length < 5 ? null : path.slice(-44);
  }
  stage(kind, R = Math.random) {
    const E = SHOWS[kind], yard = kind === "funeral" && this.b.find(b => b.kind === "cemetery" && !b.rise), route = E.at ? null : yard && this.toGrave(yard) || this.march(); if (!E.at && !route) return null; const hall = E.at === "station" ? this.b.find(b => b.kind === "station") : this.b.find(b => b.kind === "townhall" && !b.rise) || this.b.find(b => b.kind === "market" && !b.rise); if (E.at && !hall) return null; const D = hall && [[0, 1], [1, 0], [0, -1], [-1, 0]][hall.rot || 0];
    this.show = { kind, id: this.nextId++, route, at: E.at ? [hall.i + hall.w / 2 + D[0] * hall.w / 2, hall.j + hall.d / 2 + D[1] * hall.d / 2] : null, f: E.at ? D : null, seed: Math.floor(R() * 1000) }; this.moodShock += E.mood; if (E.gold) { const g = Math.round(E.gold * (1 + this.pop / 400)); this.gold += g; this.book("events", g); }
    const to = kind === "train" && (this.lines || []).filter(l => l.open).sort((a, b) => b.open - a.open)[0]; this.say(to ? `The first train to ${to.n}` : E.t, yard ? ["An old neighbour is walked to the cemetery, the cross in front and the street behind. The shutters along the way are closed.", "Black crape and a slow cart to the cemetery gate. The street stands still while it goes by."][Math.floor(R() * 2)] : typeof E.s === "function" ? E.s(this, R) : E.s, E.mood < 0 ? "bad" : "", route ? { i: route[0][0], j: route[0][1], w: 1, d: 1 } : hall); this.on("show", this.show); return this.show;
  }
  paradeCost() { return Math.round(30 + this.pop * 0.25); }
  // the town can order one itself, once a year
  parade() { if (this.paraded === this.clock || this.show) return false; const c = this.paradeCost(), sh = this.stage("parade"); if (!sh) return false; this.gold -= c; this.book("events", -c); this.paraded = this.clock; return true; }
  chance(R) {
    const S = this.season; if (this.ask) this.answer(false); this.show = null; if (this.due) { const k = this.due; this.due = null; this.stage(k, R); }
    if (this.pop > 40 && this.roads > 8 && !this.raid && !this.plague && !this.show) { const k = this.mood < 34 && R() < 0.12 * Q ? "riot" : R() < 0.035 * Q ? "wedding" : R() < (this.b.some(b => b.kind === "cemetery" && !b.rise) ? 0.08 : 0.03) * Q ? "funeral" : (this.has("church") || this.has("cathedral")) && S !== 6 && R() < 0.025 ? "feast" : this.troops > 0 && R() < 0.03 ? "parade" : this.pop > 300 && R() < 0.012 ? "visit" : null; if (k) this.stage(k, R); }
    { const r = rankOf(this.pop); if (r > (this.rank || 0)) { this.rank = r; const [, n, t, gift] = RANKS[r]; this.gold += gift; if (gift) this.book("events", gift); this.moodShock += 3; this.say(n, t + (gift ? ` The province sends ${gift} thalers to mark it.` : "")); this.on("rank", r); } }
    // merchants and the crown come on their own business, oftener than petitioners
    if (this.pop > 25 && !this.ask) { const pri = PETITIONS.map((p, k) => k).filter(k => PETITIONS[k].from && PETITIONS[k].when(this)); if (pri.length && R() < (this.war > 0 ? 0.1 : 0.055)) { const k = pri[Math.floor(R() * pri.length)]; this.ask = { k, yes: PETITIONS[k].yes(this) }; this.on("ask", this.ask); } }
    if (!this.ask && this.pop > 25 && (this.asked = (this.asked || 0) + 1) > 5 && R() < (this.age >= 4 ? 0.12 : 0.07) * Q) { const ok = PETITIONS.map((p, k) => k).filter(k => k !== this.lastAsk && (!PETITIONS[k].when || PETITIONS[k].when(this))); if (this.age >= 4) ok.push(...ok.filter(k => LATE_ASKS.includes(PETITIONS[k])), ...ok.filter(k => LATE_ASKS.includes(PETITIONS[k]))); const k = ok[Math.floor(R() * ok.length)]; this.asked = 0; this.lastAsk = k; this.ask = { k, yes: PETITIONS[k].yes(this) }; this.on("ask", this.ask); }
    { const d = this.deal; if (d) { const w = WARES[d.what][0]; d.got ||= 0; if (d.what !== "goods") { const spare = Math.max(0, d.what === "food" ? this.food - this.pop * 0.8 - 20 : this.wood - 30), g = Math.min(spare * 0.5, d.n - d.got); if (g > 0) { if (d.what === "food") this.food -= g; else this.wood -= g; d.got += g; } }
      if (d.got >= d.n - 0.01) { this.gold += d.pay; this.book("trade", d.pay); this.dealsDone = (this.dealsDone || 0) + 1; this.deal = null; this.moodShock += 2; this.say(`Delivered to ${d.from}`, `${d.n} ${w} are all delivered, and the letter of credit paid ${d.pay.toLocaleString("en-GB")} thalers.`, "good"); }
      else if ((this.days || 0) >= d.by) { this.deal = null; this.dealFail = (this.dealFail || 0) + 1; this.moodShock -= 3; this.say(`The ${d.from} contract has lapsed`, `The town sent ${Math.floor(d.got)} of the ${d.n} ${w} in a year, and gets nothing for them. The factor has told everyone on the Exchange, and the next will be slower to come.`, "bad"); } } }
    if (S === 4 && this.pop > 40 && this.has("market")) { const g = Math.round((8 + this.pop * 0.03) * (1 + (this.year - START) / 100)); this.gold += g; this.book("trade", g); this.moodShock += 1.5; this.say("The harvest fair", `Stalls in the market place and half the country in town. The tolls bring ${g} thalers.`); }
    this.burnOn(R);
    this.disasters(R);
    const hs = this.b.filter(o => o.kind === "house");
    if (hs.length > 5 && R() < 0.007 * Q) {
      const o = hs[Math.floor(R() * hs.length)];
      if (o.serv.firehouse && R() < 0.93) this.say("A fire, put out", "The engine was there inside ten minutes. A scorched gable and a wet parlour.", "", o);
      else if (R() < 0.5) this.say("A fire, put out", "The bucket line held. One chimney down and nobody hurt.", "", o);
      else { this.ignite(o); this.say(o.look?.name ? `${o.look.name} is on fire` : "Fire!", "It has the roof. It will catch whatever stands against it until it is put out or burns itself out. An engine house in reach makes short work of a fire.", "bad", o); }
    }
    this.thieves(R, hs); this.arms1(R);
    if (this.pop > 60 && R() < 0.0034 * Q) this.sickness(0.1, ...[["Fever in the town", "It started in the crowded end."], ["Smallpox", "A pedlar brought it, or so people say."], ["The bloody flux", "The wells were low and the weather was hot."], ["A bad winter cough", "It went from house to house, the old first."]][Math.floor(R() * 4)]);
    if (S === 2 && R() < 0.05) { this.harvestMult *= 1.35; this.say("Fine weather", "The corn stands to a man's chest. It should be a heavy harvest."); }
    if (S === 3 && R() < 0.05) { this.harvestMult *= 0.6; this.say("Blight in the corn", "Expect a thin harvest.", "bad"); }
  }
  // ---- soldiers, walls, raids and war
  // how many of the soldiers carry a musket: the rest have pike and sword
  muskets() { return this.year < 1700 ? 0.3 : this.year < 1760 ? 0.65 : 1; }
  walls() { let n = this.gates.size * 2; for (const o of this.b) if (o.kind === "wall") n++; return n; }
  // what the walls are worth: nothing with none, and a town properly ringed fights at double
  walled() { const n = this.walls(); if (!n) return 0; let k = 0; for (const o of this.b) if (!KINDS[o.kind].prop) k++; return Math.min(1, n / (10 + Math.sqrt(k) * 4)); }
  barracks() { let n = 0; for (const o of this.b) if (o.kind === "barracks" && !o.draft && !o.rise) n++; return n; }
  troopsMax() { return Math.min(Math.floor(this.pop * 0.2), this.barracks() * 40); }
  militia() { let farms = 0; for (const o of this.b) if (o.kind === "farm") farms++; return Math.min(Math.floor(this.pop * 0.05), Math.floor(this.pop * 0.012) + farms * 2); }      // farmers and townsmen with a gun of their own: nobody commands them
  might() { return (this.troops * fightWell(this) * (1 + 0.6 * this.muskets()) + this.militia() * 0.4) * (1 + this.walled()); }
  // take on n soldiers (or pay off -n): each is armed out of the treasury
  // a farm is its lord's own business: what the harvest earns him he lays out on the ground next to his, a field at a time, as long as the town is big enough to eat what it grows
  fieldPrice(o) { return 50 + 22 * (o.fields?.length || 0); }
  fieldsMax() { return Math.min(16, 2 + Math.floor(this.pop / 220)); }
  growFarms() {
    const taken = new Set(); for (const o of this.b) if (o.kind === "farm" && o.fields) { o.fields = o.fields.filter(([i, j]) => inside(i, j) && !this.grid[idx(i, j)] && !this.isWater(i, j) && !taken.has(idx(i, j)) && (taken.add(idx(i, j)), true)); }
    const max = this.fieldsMax();
    for (const o of this.b) { if (o.kind !== "farm" || o.rise) continue; const f = o.fields ||= [], price = this.fieldPrice(o); if (f.length >= max || (o.purse || 0) < price) continue;
      const at = this.fieldSpot(o, taken); if (!at) continue; const [i, j] = at; f.push([i, j]); taken.add(idx(i, j)); this.trees[idx(i, j)] = 0; o.purse -= price; o.bought = (o.bought || 0) + price; this.dirty = true; }
  }
  // the open square nearest a farm that it could take in as a field: beside the yard or beside a field it has, clear of other people's buildings
  fieldSpot(o, taken = null, loose = false) {
    if (!taken) { taken = new Set(); for (const p of this.b) if (p.kind === "farm" && p !== o) for (const [i, j] of p.fields || []) taken.add(idx(i, j)); }
    const f = o.fields || [], own = new Set(f.map(([i, j]) => idx(i, j))), cand = [], look = (i, j) => { if (!inside(i, j) || this.grid[idx(i, j)] || this.isWater(i, j) || taken.has(idx(i, j)) || own.has(idx(i, j))) return; let near = 0; for (const p of this.b) if (p !== o && p.kind !== "farm" && Math.abs(p.i + p.w / 2 - i - 0.5) < p.w / 2 + 1.6 && Math.abs(p.j + p.d / 2 - j - 0.5) < p.d / 2 + 1.6) near++; if (near && !loose) return; let roadBy = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.isRoad(i + a, j + b)) roadBy++; cand.push([Math.hypot(i + 0.5 - o.i - o.w / 2, j + 0.5 - o.j - o.d / 2) + roadBy * 0.8 + (this.trees[idx(i, j)] ? 0.7 : 0), i, j]); };
    for (let a = -1; a <= o.w; a++) { look(o.i + a, o.j - 1); look(o.i + a, o.j + o.d); } for (let b = 0; b < o.d; b++) { look(o.i - 1, o.j + b); look(o.i + o.w, o.j + b); } for (const [i, j] of f) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) look(i + a, j + b);
    // (laid out by the town, a field may lie up against other buildings, and if the farm is hemmed in, on any open square within three of its yard)
    if (!cand.length && loose) for (let b = -3; b < o.d + 3; b++) for (let a = -3; a < o.w + 3; a++) look(o.i + a, o.j + b);
    if (!cand.length) return null; cand.sort((p, q) => p[0] - q[0]); return [cand[0][1], cand[0][2]];
  }
  // the town lays out a field for a farm out of its own purse: dearer than the farmer buys it himself, and up to twenty to a farm, whatever the size of the town
  townField(o) { return Math.round(this.fieldPrice(o) * 1.5); }
  addField(o) {
    this.whyNot = ""; if (!o || o.kind !== "farm" || o.rise || this.over) return false; const f = o.fields ||= []; if (f.length >= 20) return this.whyNot = "Twenty fields is as much as one farm can work.", false;
    const at = this.fieldSpot(o, null, true); if (!at) return this.whyNot = "There is no open ground left near this farm.", false; const c = this.townField(o); if (!this.afford(c)) return false;
    f.push(at); this.trees[idx(at[0], at[1])] = 0; this.gold -= c; this.book("building", -c); this.dirty = true; return true;
  }
  recruit(n) {
    if (this.over) return false;
    if (n < 0) { n = Math.max(n, -this.troops); if (!n) return false; this.troops += n; this.dirty = true; return true; }
    if (!this.barracks()) return this.whyNot = "Build a barracks first: soldiers need quarters.", false;
    n = Math.min(n, this.troopsMax() - this.troops); if (n <= 0) return this.whyNot = this.troops >= this.barracks() * 40 ? "The barracks are full: forty men to each." : "A town can keep one in five under arms, and no more.", false;
    const c = n * ARM * armCost(this); if (!this.afford(c)) return false;
    this.troops += n; this.gold -= c; this.book("arming soldiers", -c); this.dirty = true; return n;
  }
  arms1(R) {
    const pop = this.pop;
    // war comes and goes; while it lasts, and for ever after, there are more armed men on the roads
    if (this.war > 0) { if (--this.war === 0) { this.wars = (this.wars || 0) + 1; this.moodShock += 4; { let t = ""; try { t = treaty(this, R); } catch {} this.say("Peace is signed", (t ? t + " " : "") + "The armies are paid off, and not every man goes home. Broken companies are living off the country: expect raids oftener than before the war.", ""); this.foe = null; } if (this.crownLoan) { this.gold += this.crownLoan; this.book("events", this.crownLoan); this.say("The crown pays its debts", `The war loan comes back with a quarter on top: ${this.crownLoan.toLocaleString("en-GB")} thalers.`, "good"); this.crownLoan = 0; } this.on("peace"); } }
    else if (pop > 120 && this.year >= 1695 && (this.year < END - 8 || this.century) && R() < 0.0055 * Q) { this.war = Math.round((3 + R() * 4) * TURNS); this.moodShock -= 4; this.warFavour = 0; try { this.foe = foeOf(this, R); } catch { this.foe = null; } this.say(this.foe ? `War with ${realmName(this.foe, this.year)}` : "War", "The crown is at war, and the fighting is not far off. Foragers and raiding parties will be on the roads until it ends. Soldiers and walls are what keep a town. Corn and goods fetch more while it lasts, and the crown will be asking for things.", "bad"); this.on("war"); }
    if (this.raid) return this.fight(R);
    if (this.raidIn > 0 && this.sally && this.troops > 0) return this.field(R);
    if (this.raidIn > 0) { this.sally = false; if (--this.raidIn === 0) { this.raid = { n: this.raidN, n0: this.raidN, men0: this.troops, t: 0, a: this.raidA ?? R() * 6.283, luck: [R(), R()] }; this.raids = (this.raids || 0) + 1; this.say("The raiders are here", `${this.raidN} armed men, with torches. ${this.troops ? `${this.troops} soldiers stand to` : "There are no soldiers: the townsmen turn out with what they have"}.`, "bad"); this.on("raid", this.raid); } return; }
    if (pop < 90 || this.year < 1690 || this.year >= END - 1 && !this.century) return;
    const p = this.war > 0 ? 0.07 : 0.011 + 0.009 * Math.min(4, this.wars || 0);
    if (R() < p * Q * this.diff().raid) { this.raidN = Math.max(8, Math.min(420, Math.round((5 + pop * 0.018) * (0.7 + R() * 0.6) * (this.war > 0 ? 1.5 : 1) * (1 + 0.12 * Math.min(4, this.wars || 0)) * (this.raids ? 1 : 0.6)))); this.raidIn = 3; this.raidA = this.landward(R); this.raidN0 = this.raidN; this.sally = false; this.fieldDead = 0;
      this.say("Riders on the road", `A carter counted about ${this.raidN} armed men three days off to the ${compass(this.raidA)}, burning as they come. ${this.troops ? "" : "The town has no soldiers. "}There is time to recruit and to wall.`, "bad"); this.on("raidwarn", this.raidN); }
  }
  // the company rides out and meets them on the road: no walls and no townsmen to help, but nothing burns, and while it lasts the raiders come no nearer
  field(R) {
    const men = this.troops, n0 = this.raidN0 || (this.raidN0 = this.raidN), od = this.order || "hold", oK = od === "charge" ? 1.4 : od === "fire" ? 0.85 + 0.5 * this.muskets() : 1, oH = od === "charge" ? 1.5 : od === "fire" ? 0.9 : 1;
    const kill = Math.min(this.raidN, Math.ceil(men * fightWell(this) * (1 + 0.6 * this.muskets()) * oK * 0.26 * (0.7 + R() * 0.6))), lost = Math.min(men, Math.ceil(this.raidN * 1.3 * 0.17 * (0.7 + R() * 0.6) * 1.1 * oH));
    this.raidN -= kill; this.troops -= lost; this.pop = Math.max(0, this.pop - lost); this.fallen = (this.fallen || 0) + lost; this.fieldDead = (this.fieldDead || 0) + lost; this.on("field", { kill, lost });
    if (this.raidN <= Math.max(3, n0 * 0.3)) { this.wins = (this.wins || 0) + 1; const dead = this.fieldDead; this.raidIn = 0; this.raidN = 0; this.raidN0 = 0; this.sally = false; this.fieldDead = 0; this.raids = (this.raids || 0) + 1; this.moodShock += 7; this.say("Beaten on the road", `The company met them a day's march out, and what is left of them has gone back the way it came. ${dead} of ours dead, and not a roof burned.`); this.on("raidend", "won"); return; }
    if (!this.troops) { this.sally = false; this.fieldDead = 0; this.moodShock -= 4; this.say("The company is lost", `It was cut down on the road. About ${this.raidN} raiders are still coming, ${this.raidIn} day${this.raidIn > 1 ? "s" : ""} off.`, "bad"); return; }
    this.say("A fight on the road", `${kill} of theirs down and ${lost} of ours. ${this.raidN} raiders are left, and they have come no nearer.`, lost > kill ? "bad" : "");
  }
  // raiders come by land: of a handful of roads in, the one with the least water on it
  landward(R) { const h = this.b.find(o => o.kind === "townhall") || this.b.find(o => o.kind === "house") || { i: N / 2, j: N / 2, w: 1, d: 1 }; let best = 0, bw = 1e9; for (let k = 0; k < 10; k++) { const a = R() * 6.283; let w = 0; for (let d = 3; d < 44; d++) { const i = Math.round(h.i + Math.cos(a) * d), j = Math.round(h.j + Math.sin(a) * d); if (!inside(i, j)) break; if (this.isWater(i, j)) w++; } if (w < bw) { bw = w; best = a; } if (!w) break; } return best; }
  // one day of a raid: both sides lose men, whoever gets through burns, and a beaten garrison loses the town hall
  // the least today's fight will cost each side under the order given: what can be shown falling through the day before the day is reckoned
  foresee() { const r = this.raid, men = this.troops; if (!r) return { kill: 0, hurt: 0 }; const wf = this.walled(), od = men ? this.order || "hold" : "hold", oK = od === "charge" ? 1.4 : od === "fire" ? 0.85 + 0.5 * this.muskets() : od === "back" ? 0.65 : 1, oH = od === "charge" ? 1.5 : od === "fire" ? 0.9 : od === "back" ? 0.5 : 1, sd = this.postSide(r), L = r.luck || [0, 0];
    return { kill: Math.min(r.n, Math.ceil(men * fightWell(this) * (1 + 0.6 * this.muskets()) * oK * (1 + wf) * (sd > 0 ? 1.15 : sd < 0 ? 0.88 : 1) * 0.26 * (0.7 + L[0] * 0.6))), hurt: Math.min(men, Math.ceil(r.n * 1.3 * 0.17 * (0.7 + L[1] * 0.6) / (1 + wf) * oH)) }; }
  postSide(r) { const h = this.post && this.troops ? this.b.find(o => o.kind === "townhall") || this.b.find(o => o.kind === "house") : null; if (!h) return 0; const vx = (this.post[0] - h.i - h.w / 2), vz = (this.post[1] - h.j - h.d / 2), l = Math.hypot(vx, vz), al = vx * Math.cos(r.a) + vz * Math.sin(r.a); return l > 1.5 && l < 34 && al / l > 0.6 ? 1 : al < -2 ? -1 : 0; }
  fight(R) {
    const r = this.raid, seen = this.foresee(); r.t++;
    // a strong party brings guns: each day they batter down a length or two of the wall on the side they came from (a gate goes the same way)
    if (r.n >= 30 && this.walls()) { const ws = this.b.filter(o => o.kind === "wall"), hh = this.b.find(o => o.kind === "townhall") || this.b.find(o => o.kind === "house") || { i: N / 2, j: N / 2, w: 1, d: 1 }, sc = o => o.i * Math.cos(r.a) + o.j * Math.sin(r.a) - 3 * Math.abs(-(o.i - hh.i - hh.w / 2 + 0.5) * Math.sin(r.a) + (o.j - hh.j - hh.d / 2 + 0.5) * Math.cos(r.a)) + R() * 1.5, shots = 1 + (r.n >= 70 ? 1 : 0) + (R() < 0.4 ? 1 : 0); let down = 0; ws.sort((x, y) => sc(y) - sc(x));
      for (const o of ws.slice(0, shots)) if (R() < 0.75) { this.on("blast", o); r.burnt = (r.burnt || 0) + this.flash(o, 1.6, 0.25); this.clear(o.i, o.j, true); down++; }
      if (!ws.length || R() < 0.25) { let best = -1, bs = -1e9; for (const g of this.gates) { const v = (g % N) * Math.cos(r.a) + Math.floor(g / N) * Math.sin(r.a); if (v > bs) { bs = v; best = g; } } if (best >= 0) { const at = { i: best % N, j: Math.floor(best / N), w: 1, d: 1 }; this.on("blast", at); r.burnt = (r.burnt || 0) + this.flash(at, 1.6, 0.25); this.gates.delete(best); down++; this.dirty = true; } }
      if (down) { r.breach = (r.breach || 0) + down; if (r.breach === down) this.say("The wall is breached", "The raiders have brought guns up and are battering the wall down, a length at a time. What falls will have to be built again.", "bad"); this.survey(); } }
    const wf = this.walled(), men = this.troops, mil = this.militia(), A = r.n * 1.3;
    // where the soldiers were posted: out on the road the raiders come in by, they meet them before the houses; on the far side of town they come late
    const side = this.postSide(r), L = r.luck || [R(), R()]; r.side = side; r.luck = [R(), R()];
    // the armed townsmen fight as they please, some days well and some days hardly at all, and when the raiders are too many and too close they run
    const milD = r.n > (men * 2 + mil) * 1.2 ? 0 : mil * (0.1 + R() * 0.65); r.fled = mil > 0 && !milD;
    // the order the company is under: hold the line, stand and fire (worth it with muskets), charge (kills more, costs more), or fall back on the town hall (spares the men, lets more of them through)
    const od = men ? this.order || "hold" : "hold", oK = od === "charge" ? 1.4 : od === "fire" ? 0.85 + 0.5 * this.muskets() : od === "back" ? 0.65 : 1, oH = od === "charge" ? 1.5 : od === "fire" ? 0.9 : od === "back" ? 0.5 : 1, oT = od === "charge" ? 0.8 : od === "fire" ? 1.1 : od === "back" ? 1.45 : 0.9; r.order = od;
    const D = (men * fightWell(this) * (1 + 0.6 * this.muskets()) * oK + milD) * (1 + wf) * (side > 0 ? 1.15 : side < 0 ? 0.88 : 1);
    const kill = Math.min(r.n, Math.ceil(D * 0.26 * (0.7 + L[0] * 0.6))), hurt = Math.ceil(A * 0.17 * (0.7 + L[1] * 0.6) / (1 + wf) * oH);
    const lostMen = Math.min(men, hurt), lostFolk = Math.min(mil, Math.max(0, Math.round((hurt - lostMen) * 0.6)) + (milD && R() < 0.5 ? 1 + Math.floor(R() * mil * 0.06) : 0));
    r.n -= kill; this.troops -= lostMen; r.was = Math.max(r.n, r.n + kill - seen.kill); r.wasMen = Math.max(this.troops, men - seen.hurt); this.pop = Math.max(0, this.pop - lostFolk - lostMen); this.fallen = (this.fallen || 0) + lostMen + lostFolk; r.dead = (r.dead || 0) + lostMen + lostFolk;
    // the fires
    const through = Math.max(0, 1 - D / (A + 1) * 0.75) / (1 + wf) * (side > 0 ? 0.55 : side < 0 ? 1.3 : 1) * oT, fires = r.n > 0 ? Math.min(6, Math.floor(r.n / 14 * through + R() * (0.5 + through))) : 0;
    const prey = this.b.filter(o => !KINDS[o.kind].prop && o.kind !== "townhall" && o.kind !== "barracks" && o.kind !== "lot" && !o.draft);
    for (let k = 0; k < fires && prey.length; k++) { const o = prey.splice(Math.floor(R() * prey.length), 1)[0]; if (this.ignite(o)) r.burnt = (r.burnt || 0) + 1; }
    if (fires) this.moodShock -= 1.2 * fires;
    if (!this.troops && r.n > 0) { const loot = Math.min(Math.max(0, this.gold), r.n * 6); if (loot > 0) { this.gold -= loot; this.book("events", -loot); r.loot = (r.loot || 0) + loot; } }
    const tally = `${r.side > 0 ? "The soldiers met them on the road in. " : r.side < 0 ? "The soldiers were posted on the wrong side of town and came late. " : ""}${r.dead || 0} of ours dead${r.burnt ? `, ${r.burnt} building${r.burnt > 1 ? "s" : ""} burned` : ""}${r.loot ? `, ${Math.round(r.loot)} thalers carried off` : ""}.`;
    if (r.n <= 0) { this.wins = (this.wins || 0) + 1; this.raid = null; this.moodShock += 5; this.say("The raiders are beaten", `They broke and ran, leaving their dead. ${tally}`, "", null); this.on("raidend", "won"); this.dirty = true; return; }
    // too many men lost: the line gives, and the raiders have the run of the town
    const broken = r.t >= 2 && r.n > 4 && this.might() < r.n * 1.3 * 0.45 && (r.men0 ? this.troops <= r.men0 * 0.3 : true);
    if (broken) { const hall = this.b.find(o => o.kind === "townhall");
      if (hall) { this.on("fire", hall); this.clear(hall.i, hall.j, true); this.raid = null; this.say("The town hall is burning", `The defence broke. ${tally} The raiders fired the town hall and the town is theirs.`, "bad"); this.dirty = true; this.finish("sacked"); return; }
      const loot = Math.min(Math.max(0, this.gold), r.n * 25); this.gold -= loot; if (loot) this.book("events", -loot); this.moodShock -= 10; this.raid = null; this.say("The town is sacked", `Nobody was left to stop them. ${tally} They took ${Math.round(loot)} thalers more and went. With a town hall standing, that would have been the end.`, "bad"); this.on("raidend", "sacked"); this.dirty = true; return; }
    if (r.t >= 5) { this.wins = (this.wins || 0) + 1; if (r.n0 >= 30) this.siegeHeld = (this.siegeHeld || 0) + 1; this.raid = null; this.say("The raiders draw off", `Five days, and they have had enough. ${tally}`, "", null); this.on("raidend", "held"); this.dirty = true; return; }
    this.dirty = true;
  }
  // thieves: more of them in a big, poor, idle or hard-taxed town; they go for the better houses, and keep clear of the watch
  thieves(R, hs) {
    this.crime = 0; let told = 0; for (const o of hs) { if (o.robbed > 0) o.robbed--; if (o.shaken > 0) o.shaken--; if (!o.casing) continue; if (o.casing === 2) { o.casing = 0; if (o.caught) { o.caught = 0; this.caught = 1; } else if (!told++) this.say("A thief chased off", "The watchman saw him at a shutter and ran him the length of the street, but lost him in the dark.", "", o); continue; } o.casing = 0;      // (marked yesterday, entered in the night)
      const took = Math.round(taxOf(o) * (6 + R() * 10) * (1 + (o.inc || 0) * 0.5)); o.robbed = 14; this.stolen = (this.stolen || 0) + took; this.gold -= took * 0.15; this.book("lost to thieves", -took * 0.15); this.moodShock -= 0.3; this.on("robbed", o);
      if (!told++) this.say(o.look?.name ? `${o.look.name} broken into` : "A house broken into", `In by the back window while they slept, and ${took} thalers gone from the chest. ${o.serv.watch ? "The watch was at the other end of its round." : "There is no watch within call."}`, "bad", o); }
    if (this.pop < 30 || !hs.length) return;
    const want = Math.max(0, 0.35 + (55 - this.mood) / 60 + (this.idle || 0) * 2.5 + Math.max(0, levyOf(this) - 1) * 0.5) * (0.6 + this.age * 0.25), n = this.pop / 4500 * want * (this.quiet > 0 ? 0.25 : 1) * (this.has("powerhouse") ? 0.7 : 1); if (this.quiet > 0) this.quiet--; this.crime = n;
    let k = Math.floor(n) + (R() < n % 1 ? 1 : 0);
    while (k-- > 0) {
      const o = hs[Math.floor(R() * hs.length)]; if (o.draft || o.robbed > 0) continue;
      if (o.serv.watch && R() < 0.88) { if (R() < 0.6) { o.casing = 2; o.caught = R() < 0.3 ? 1 : 0; } continue; }
      o.casing = 1;
    }
  }
  // the worse days: plague that stays for seasons, fires in the workplaces, things that blow up, and the river in the streets
  disasters(R) {
    if (this.flooded && --this.flooded.n <= 0) this.flooded = null;
    for (const o of this.b) if (o.chalk > 0 && !this.plague) o.chalk--;
    if (this.year < 1686 || this.pop < 60 && !this.plague) return; const hs = this.b.filter(o => o.kind === "house" && !o.draft), cared = hs.length ? hs.filter(o => o.serv.infirmary).length / hs.length : 0, name = o => o.look?.name || KINDS[o.kind].name;
    const P = this.plague;
    if (P) { P.t++; const lost = Math.max(1, Math.round(this.pop * (0.012 + R() * 0.03) * (1 - 0.75 * cared))); this.pop = Math.max(5, this.pop - lost); P.dead += lost; this.markPlague(R, 2 + Math.round(lost / 6)); this.moodShock -= 2.5 * (1 - cared * 0.6); const cost = Math.round(lost * 2); this.gold -= cost; this.book("events", -cost);
      if (P.t >= P.len) { this.plague = null; this.say("The plague has passed", `${P.dead} are in the new ground beyond the last houses, and the bells have stopped.${cared > 0.6 ? " The infirmary kept it from being far worse." : cared ? "" : " There was no infirmary to take the sick."}`, "bad"); }
      else if (P.t === 2) this.say("The plague goes on", `${P.dead} dead so far. Doors are chalked, the market is half empty and nobody comes in by the road.`, "bad"); }
    else if (this.pop > 150 && R() < 0.0045 * Q * (this.age >= 4 ? 0.35 : this.age === 3 ? 0.7 : 1) * (1 - cared * 0.5) * (this.works?.sewers ? 0.3 : 1)) { this.plague = { t: 0, len: 3 + Math.floor(R() * 4), dead: 0 }; this.moodShock -= 5; const first = this.markPlague(R, 3); this.on("plague", {}); this.say("Plague", "It came in with a carter, or a bale, or the summer. The first houses are shut up and marked with a red cross on the door. It will run for some seasons before it burns out; an infirmary in reach saves most of those it takes.", "bad", first); }
    // a fire in a place of work
    const works = this.b.filter(o => !o.draft && !o.fire && ["workshop", "mill", "granary", "inn", "brickworks", "factory", "woodcutter", "market", "stables"].includes(o.kind));
    if (works.length > 2 && R() < 0.006 * Q) { const o = works[Math.floor(R() * works.length)], why = { workshop: "A pot of size boiled over on the stove", mill: "The stones ran dry and struck sparks", granary: "Damp corn heated in the heap", inn: "A candle in the hayloft", brickworks: "A kiln cracked in the night", factory: "Oily waste under the shafting", woodcutter: "A spark in the sawdust", market: "A brazier under a stall", stables: "A lantern kicked over in the straw" }[o.kind];
      if (o.serv.firehouse && R() < 0.7) this.say(`A fire at ${/^[AEIOU]/.test(name(o)) ? "the" : "the"} ${name(o).toLowerCase()}, put out`, `${why}. The engine was there before it had the roof.`, "", o);
      else { if (o.kind === "granary") { const f = Math.round(this.food * 0.25); this.food -= f; } this.ignite(o); this.say(`The ${name(o).toLowerCase()} is on fire`, `${why}, and it has the roof.${o.kind === "granary" ? " A quarter of the corn in store is gone with it." : ""} It will catch what stands against it.`, "bad", o); } }
    // something blows up
    const pow = this.b.filter(o => !o.draft && (o.kind === "mill" || o.kind === "barracks" || o.kind === "brickworks" || o.kind === "factory" || o.kind === "quay" && this.age >= 2));
    if (pow.length && R() < 0.0035 * Q) { const o = pow[Math.floor(R() * pow.length)], big = o.kind !== "mill" && o.kind !== "quay", what = { mill: "Flour dust in the air and a spark off the stones", barracks: "The powder store", brickworks: "A kiln blew its crown", factory: "A boiler let go", quay: "Powder kegs on the quay, and a carter with a pipe" }[o.kind];
      const r = this.shock(o, big), dead = Math.min(Math.round(this.pop * 0.01), 1 + Math.floor(R() * (big ? 9 : 3))); this.pop -= dead; this.on("blast", o); if (R() < 0.6) this.ignite(o);
      this.say(`An explosion at the ${name(o).toLowerCase()}`, `${what}. It was heard in the next parish. ${dead} dead, ${r.hit ? `${r.hit} ${r.hit === 1 ? "house" : "houses"} with their windows in` : "and the houses round it shaken"}${r.lost ? `, and ${r.lost} of them alight` : ""}.`, "bad", o); }
    // the river comes up
    if ((this.season === 1 || this.season === 6) && !this.works?.embankment && R() < 0.012 * Q) { const low = this.b.filter(o => !o.draft && !KINDS[o.kind].prop && o.kind !== "quay" && o.kind !== "wall" && [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]].some(([a, b]) => this.isWater(o.i + a, o.j + b)));
      if (low.length > 2) { for (const o of low) if (o.kind === "house") o.shaken = 10; const cost = Math.round(low.length * 14), f = Math.round(this.food * 0.08); this.gold -= cost; this.book("events", -cost); this.food -= f; this.moodShock -= 2 + Math.min(4, low.length / 10); this.flooded = { id: (this.flooded?.id || 0) + 1, n: 2, tiles: this.floodTiles(low) }; this.on("flood", {});
        this.say("The river is in the streets", `${this.season === 6 ? "A thaw and three days of rain" : "The spring melt came down all at once"}. ${low.length} buildings by the water stood in it to the sills; ${cost} thalers to put right, and some of the corn spoiled.`, "bad", low[Math.floor(low.length / 2)]); } }
  }
  // the land by the water that a flood covers: every dry tile within two of the river, near the buildings it reached
  floodTiles(low) { const seen = new Set(), near = (i, j) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (this.isWater(i + a, j + b)) return true; return false; };
    for (const o of low) { const ci = Math.round(o.i + o.w / 2), cj = Math.round(o.j + o.d / 2); for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= N || j >= N || this.isWater(i, j) || !near(i, j)) continue; seen.add(j * N + i); } }
    return [...seen]; }
  // shut up and marked: a few more houses each day of a plague. Returns one of them, for the news
  markPlague(R, n) { const hs = this.b.filter(o => o.kind === "house" && !o.rise && !o.draft); if (!hs.length) return null; let last = null; for (let k = 0; k < n; k++) { const o = hs[Math.floor(R() * hs.length)]; o.chalk = 2; last = o; } return last; }
  sickness(part, t, s) {
    const hs = this.b.filter(o => o.kind === "house"); const cared = hs.length ? hs.filter(o => o.serv.infirmary).length / hs.length : 0;
    const lost = Math.round(this.pop * part * (1 - 0.75 * cared) * (this.works?.sewers ? 0.5 : 1)); this.pop -= lost; this.moodShock -= 8 * (1 - cared);
    this.say(t, `${s} ${lost} dead${cared > 0.6 ? "; without the infirmary it would have been far worse." : cared ? "." : ", and no infirmary to take them."}`, "bad");
  }
  ambitions() {
    if (!this.amb && this.city) { this.amb = {}; for (const L of AMBITIONS) for (const [k, , , test] of L || []) if (test(this)) this.amb[k] = this.year; for (let a = 1; a < AMBITIONS.length; a++) if (AMBITIONS[a].every(([k]) => this.amb[k])) this.amb["charter" + a] = this.year; }        // (a city that starts built is not paid for what it was given)
    { const A = this.deeds ||= {}; for (const [k, t, , test, purse] of DEEDS) if (!A[k] && test(this)) { A[k] = this.year; this.gold += purse; this.book("events", purse); this.moodShock += 3; this.say(t, `A deed the town will tell of. The crown sends ${purse.toLocaleString("en-GB")} thalers.`, "good"); this.on("ambition", k); } }
    const A = this.amb ||= {}; for (let a = 1; a <= this.age; a++) { const L = AMBITIONS[a]; let all = true;
      for (const [k, t, , test, purse] of L) { if (A[k]) continue; if (!test(this)) { all = false; continue; } A[k] = this.year; this.gold += purse; this.book("events", purse); this.moodShock += 3; this.say(t, `The crown takes notice, and sends ${purse.toLocaleString("en-GB")} thalers.`, "good"); this.on("ambition", k); }
      if (all && !A["charter" + a]) { A["charter" + a] = this.year; this.charters = (this.charters || 0) + 1; this.moodShock += 8; this.say(CHARTERS[a], `Everything asked of ${AGES[a].name.replace(/^The /, "the ")} has been done, and the town has it in writing. People will not forget it.`, "good"); this.on("charter", a); } }
  }
  newYear() {
    const h = HISTORY[this.year];
    if (h) {
      if (h.food) this.harvestMult *= h.food;
      if (h.mood) this.moodShock += h.mood;
      let g = (h.gold || 0) - (h.levy ? h.levy * this.dues() * 0.5 : 0) + (h.goldPct && this.gold > 0 ? h.goldPct * this.gold : 0);
      if (g) { this.gold += g; this.book("events", g); }
      const tail = g ? ` (${g > 0 ? "+" : "−"}${Math.abs(Math.round(g)).toLocaleString("en-GB")} thalers)` : "";
      if (h.sick) this.sickness(h.sick, h.t, h.s); else this.say(h.t, h.s + tail, g < 0 || h.food || (h.mood || 0) < 0 ? "bad" : "good");
    }
    const nx = AGES[this.age + 1];
    if (nx && this.year >= nx.year) {
      if (this.pop >= nx.pop) { this.age++; this.ageWait = false; this.dirty = true; this.on("age", this.age); }
      else if (!this.ageWait) { this.ageWait = true; this.say("Left behind", `${nx.name} has begun elsewhere. It will reach this town when ${nx.pop} people live here.`, "bad"); }
    }
  }
  warn() {
    { const D = this.daily(), money = n => Math.round(n).toLocaleString("en-GB");
      if (!D.guess && D.net < -0.5 && this.gold > 0 && this.gold / -D.net < TURNS * 2 && this.lowWarn !== this.clock) { this.lowWarn = this.clock; this.say("The chest is running down", `Leaving aside building, the town is losing ${money(-D.net)} thalers a day. At that rate the chest is empty in about ${Math.ceil(this.gold / -D.net)} days. The town's books (B) show where it goes, and what costs more than it brings.`, "bad"); }
      if (this.gold < -500 && this.season === 0 && this.debtNote !== this.clock) { this.debtNote = this.clock; const i = -this.gold * this.rate() / TURNS; this.say("What the town owes", D.net > i ? `${money(-this.gold)} thalers, costing ${money(i)} a day in interest. The town is making ${money(D.net)} a day, so it is clear in about ${Math.ceil(-this.gold / D.net)} days if nothing more is built on credit.` : `${money(-this.gold)} thalers, costing ${money(i)} a day in interest, and the town is not earning enough to pay it off. Raise the taxes a little, or pull down what costs more than it brings: the town's books (B) show which.`, "bad"); }
      if (this.season === 5) { const loud = !(this.buyNote >= this.clock - 2), inc = (this.ledger().taxes || 0) + (this.ledger().trade || 0); if (loud && (this.boughtWood || 0) > Math.max(150, inc * 0.12)) (this.buyNote = this.clock, this.say("Buying in wood", `${money(this.boughtWood)} thalers went on wood this year: the workshops and the winter fires burned more than the woodcutters brought in. Another woodcutter in thick trees would pay for itself.`, "bad")); if (!this.boughtFood && this.pop >= 150) this.fedYear = 1; if (loud && (this.boughtFood || 0) > Math.max(150, inc * 0.12)) (this.buyNote = this.clock, this.say("Buying in corn", `${money(this.boughtFood)} thalers went on bread this year, because the town did not grow enough. More farms, or fishing boats, would keep that money at home.`, "bad")); this.boughtWood = this.boughtFood = 0; } }
    const d = -this.gold, steps = [[80000, "The bailiffs have been seen at the inn", "At 100,000 of debt the creditors take the town."], [50000, "The bankers write again", "Half way to ruin. Nothing is taken from the town yet, but the interest grows with the debt: see the books (B) for where the money goes, and raise the levy a little or pull down what costs more than it brings."], [20000, "Deep in debt", "Every turn the interest is added on. At 100,000 they take the town."], [0.5, "The treasury is empty", "The town now lives on credit, and pays interest for it."]];
    const lv = steps.findIndex(s => d >= s[0]), n = lv < 0 ? 0 : 4 - lv;
    if (n > this.warned) this.say(steps[lv][1], steps[lv][2], "bad");
    if (n !== this.warned) this.warned = n;
  }
  ruin() { if (!this.over && this.gold <= RUIN) this.finish("ruined"); }
  score() {
    const s = { people: Math.round(this.pop) * 10, contentment: Math.round(this.mood * 20), treasury: Math.round(this.gold / 20), terraces: this.b.filter(o => o.kind === "house" && o.level >= 4).length * 25, years: Math.round((this.clock - START) * 5), charters: (this.charters || 0) * 250 };
    s.total = Math.max(0, Object.values(s).reduce((a, b) => a + b, 0)); return s;
  }
  finish(how) { this.over = how; this.on("over", how); }
  // the years the town has really seen: the calendar stands still at the new century, this does not
  get clock() { return this.year + (this.past || 0); }

  save() {
    const o = {}; for (const k of ["seed", "lv", "place", "name", "nation", "city", "year", "season", "age", "gold", "food", "wood", "goods", "pop", "mood", "moodShock", "tax", "harvestMult", "nextId", "log", "books", "page", "peakPop", "worstDebt", "warned", "roads", "bridges", "ageWait", "over", "asked", "lastAsk", "ask", "hist", "stepsOff", "rank", "carved", "levy", "sales", "stolen", "arms", "quiet", "troops", "raid", "raidIn", "raidN", "war", "wars", "fallen", "raids", "post", "raidA", "blaze", "days", "hard", "eased", "plague", "show", "paraded", "spot", "order", "sally", "raidN0", "fieldDead", "amb", "charters", "offJobs", "deeds", "deal", "dealsDone", "dealFail", "wins", "siegeHeld", "favour", "crownAnger", "crownLoan", "fedYear", "boughtWood", "boughtFood", "buyNote", "shifts", "foe", "warFavour", "past", "works", "flooded", "tram", "rival", "expo", "expos", "expoAt", "expoPaid", "century", "villages", "job", "jobsDone", "jobAt", "jobLast", "nature", "natureAt", "strike", "families", "lines", "vote", "madeAvg", "pilotLamp", "tenHours", "bishopBooks", "garrisonBand", ...LATE_KEYS]) o[k] = this[k];
    o.b = this.b.map(({ graves, id, kind, i, j, rot, w, d, level, tier, born, ext, look, plan, wings, hire, till, robbed, casing, caught, sends, shaken, chalk, fire, rise, riseN, hi, of, sweep, sweepN, fields, purse, bought, fill }) => ({ graves, fields, purse, bought, fill, id, kind, i, j, rot, w, d, level, tier, born, ext, look, plan, wings, hire, till, robbed, casing, caught, sends, shaken, chalk, fire, rise, riseN, hi, of, sweep, sweepN }));
    o.tiles = N; o.diag = [...this.diag]; o.gates = [...this.gates]; o.paved = [...this.paved]; o.grid = Array.from(this.grid); o.trees = Array.from(this.trees); o.v = 1; return o;
  }
  static load(o) {
    const s = new Sim(o.seed, o.lv || 1, o.place); for (const k in o) if (!["b", "grid", "trees", "v", "diag"].includes(k)) s[k] = o[k];
    // once, for a town begun before the game was eased: its debts are struck off, and it starts again from an empty purse
    if (!o.eased && o.gold < 0) { s.gold = 0; s.warned = 0; s.worstDebt = 0; } s.eased = 1;
    // a town saved when the land was smaller sits in the middle of the wider land, on the same ground
    const n0 = Math.round(Math.sqrt(o.grid.length)), off = (N - n0) >> 1, old = n0 !== N;
    s.b = o.b.map(x => ({ ...x, i: x.i + (old ? off : 0), j: x.j + (old ? off : 0), serv: {} }));
    if (!old) { s.grid = Int32Array.from(o.grid); s.trees = Uint8Array.from(o.trees); s.diag = new Set(o.diag || []); }
    else { s.grid = new Int32Array(N * N); s.trees = Uint8Array.from(s.land.wood); for (let j = 0; j < n0; j++) for (let i = 0; i < n0; i++) { const k = idx(i + off, j + off); s.grid[k] = o.grid[j * n0 + i]; s.trees[k] = o.trees[j * n0 + i]; }
      s.diag = new Set((o.diag || []).map(k => { const c = k >> 1; return idx(c % n0 + off, Math.floor(c / n0) + off) * 2 + (k & 1); })); }
    s.gates = new Set(old ? [] : o.gates || []);
    // (a town from before streets were paved one by one: if it had bought its paving, the town's own streets have it)
    s.paved = new Set(old ? [] : (o.paved || []).filter(k => s.grid[k] === -1)); if (!o.paved && o.works?.paving) for (const k of s.townStreets()) s.paved.add(k);
    s.reverge();
    s.season = YEAR[part(s.season)]; s.rand = rng(o.seed * 7 + o.year * TURNS + o.season); s.survey(); if (o.rank == null) s.rank = rankOf(s.pop); s.dirty = true; return s;
  }
}
