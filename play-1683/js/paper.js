// The town's paper once there is a newspaper office: written articles, a leader, letters, notices, news from abroad,
// and a picture of the town, painted until there are cameras and photographed after.
import { compass } from "./sim.js";

import { running } from "./rails.js";
const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

export const paperName = sim => `The ${sim.name || "Town"} ${["", "Intelligencer", "Gazette", "Courier", "Daily News"][sim.age] || "Intelligencer"}`;
export const hasPress = sim => sim.b.some(o => o.kind === "press" && !o.rise);

// what the post brought from the wider world, in the year it happened
const ABROAD = {
  1683: "Word has come up the river that the Turkish army before Vienna is broken and gone, and the city is relieved. Bells were rung on the strength of it.",
  1687: "Mr Newton of Cambridge has printed a book in Latin which, we are told by one who has tried it, explains the motions of the moon and the tides by a single rule. Few will read it and it will be much talked of.",
  1700: "The crowns of the north have gone to war with the young King of Sweden, who is said to be eighteen and to have beaten them already.",
  1707: "England and Scotland are from this year one kingdom under one parliament. Opinion in both is reported to be divided.",
  1752: "A printer of Philadelphia, Mr Franklin, has drawn the lightning down a kite string and shown it to be the same electrical fire that is made by rubbing glass. He recommends an iron rod upon every steeple.",
  1755: "Lisbon is destroyed. The earth shook on the morning of All Saints, the sea came in after it, and what stood was burned. The dead are reckoned in tens of thousands.",
  1769: "A Scotch instrument maker, Mr Watt, has taken a patent for a fire engine that wants a third of the coal of the old sort. Mine owners are said to be interested.",
  1776: "The English colonies in America have declared themselves free and independent states. London is not of that opinion, and has sent an army.",
  1783: "At Paris two men have risen into the air beneath a paper globe filled with hot smoke, sailed over the roofs and come down unhurt. Our correspondent saw it and still does not quite believe it.",
  1789: "The people of Paris have stormed the old prison of the Bastille and are pulling it down stone by stone. Nobody can say where this will end.",
  1796: "An English country surgeon, Dr Jenner, reports that a scratch of matter from the cow pox preserves a child from the small pox. If it is true, it is the best news in this paper.",
  1804: "General Bonaparte has had himself crowned Emperor of the French, and placed the crown on his own head.",
  1812: "The French Emperor has reached Moscow and found it burning. His army is marching home through the snow, what is left of it.",
  1815: "Bonaparte is beaten for good near a Flemish village called Waterloo, and the long war is over.",
  1825: "In the north of England a steam locomotive has drawn a train of waggons and some hundreds of passengers along iron rails from Stockton to Darlington.",
  1830: "A railway is opened between Liverpool and Manchester on which every train is drawn by steam, and passengers travel at more than twenty miles in the hour.",
  1837: "Messages are now sent along a wire by the electric fluid, faster than any horse. It is called the telegraph.",
  1839: "Monsieur Daguerre of Paris has found a way to fix upon a silvered plate the very picture that the light throws in a camera. A likeness is taken in minutes, and it cannot flatter.",
  1840: "In England a letter now goes to any part of the kingdom for a penny, paid by a small gummed label stuck on the cover.",
  1848: "There is revolution in Paris, Vienna, Berlin and a dozen cities more. Kings have fled and parliaments are meeting. The spring has been called the springtime of the peoples.",
  1851: "London has built a palace of iron and glass in a park and filled it with the manufactures of all nations. Six million people are expected to walk through it.",
  1859: "Mr Darwin, a naturalist, has published a book on the origin of species which the first printing did not satisfy for a day. The bishops have begun to answer it.",
  1861: "The American states are at war with one another, north against south.",
  1866: "A telegraph cable now lies on the bed of the Atlantic, and a message goes from London to New York in minutes.",
  1869: "The canal at Suez is open, and ships pass from the Mediterranean to the Red Sea without rounding Africa.",
  1871: "A German Empire has been proclaimed in the palace of Versailles, with the King of Prussia as Emperor.",
  1876: "An instrument has been shown in America by Mr Bell which carries the human voice along a wire. He calls it the telephone.",
  1879: "Mr Edison of New Jersey has made an electric lamp that burns for many hours in a glass bulb, without flame or smell.",
  1886: "A Mannheim engineer, Herr Benz, has built a carriage that goes by a small gas engine and needs no horse. It frightened several on its first outing.",
  1889: "Paris has opened its Exhibition under an iron tower a thousand feet high, the tallest thing ever built by men.",
  1895: "Professor Röntgen of Würzburg has found rays which pass through flesh and show the bones of the living hand upon a photographic plate.",
  1896: "The Olympic Games of the Greeks have been held again at Athens, with runners and wrestlers from a dozen nations.",
};

const SAID = {
  bad: ["I have lived here all my life and never thought to see it", "We shall want more than fine words from the town hall after this", "Somebody will have to pay for it, and I can guess who", "It could have been a good deal worse, and I thank God it was not", "My wife says we should have gone to her sister's in the spring", "You may print that I am not surprised", "I heard it before I saw it, and I do not want to hear it again"],
  good: ["About time, and I said so at the inn before anybody", "It does a body good to see the town get on", "My father would not have believed it", "I'll allow it is handsome. Whether it was cheap is another matter", "The children talk of nothing else", "I shall believe it when it has stood a winter, but I am glad of it"],
  plain: ["We shall see what comes of it", "I only know what I was told at the pump", "It makes no odds to me, but people will talk", "Ask me again in a year", "There is more in it than they are telling, you mark me"],
};
const CLOSE = { bad: ["This paper will say more when more is known.", "We print what we were told and vouch for what we saw.", "The council is expected to speak of it. We shall be there."], good: ["We wish it well.", "It is the sort of news we should like to set in type more often.", ""], plain: ["", "More next issue, if there is more.", ""] };

const GRUMBLE = [
  "the boys who slide on the ice by the church steps will kill an old woman before the winter is out, and I should like to know whose business it is to stop them",
  "the carter who waters his horses at the pump every morning leaves the ground a bog, and those of us who fetch water in shoes have had enough of it",
  "your paper spelled my name wrong on Tuesday, and my late father's with it",
  "the clock on the tower has been six minutes slow since the hay came in, and a town that cannot agree what hour it is cannot agree about anything",
  "there were dogs loose at the market again, and one of them made off with a pound of sausage that I had paid for",
  "the young people stand about at the corner of an evening with nothing to do, and in my day there was always something to do",
  "I do not see why the levy should be gathered in the week before the fair, when a man most needs his money",
];
const LATE = [      // (what people write in about once there are trains)
  "the 5.40 blows its whistle under my window every morning of my life, and I have never once been going anywhere",
  "a gentleman read his newspaper on the tram so widely that I was obliged to read it too, and it was yours",
  "I was rung up on the telephone during dinner by a person who wanted the butcher",
  "the new lamps are so bright that my wife can see the dust, and I am the one who has suffered for it",
  "a young woman went past my door on two wheels, and what is worse, she waved",
  "the advertisements at the station have now covered the clock",
];
const ADS = [
  [], // by age
  ["LOST between the market and the mill, a grey mare with one white foot. Whoever brings her to the inn shall be rewarded and no questions asked.", "WANTED, a sober man who can read and cast accounts, as clerk. Apply at this office.", "JUST COME by the carrier: Dutch bulbs, lamp oil, and a parcel of almanacs for the new year.", "A SERVANT MAID seeks a place in a quiet household. Can bake and brew. Enquire of the sexton.", "STRAYED into my yard, a spotted sow. The owner may have her for the cost of her keep and of this notice."],
  ["A COURSE of six lectures upon the electrical fluid, with experiments, will be given in the long room. Ladies admitted.", "TEETH DRAWN with the least pain by a practitioner lately from the capital. He stays one week only.", "COFFEE, chocolate and the foreign papers every morning at the coffee room. Gentlemen may be shaved on the premises.", "TO BE SOLD, a harpsichord, little used, the property of a lady leaving the town.", "A DANCING MASTER will attend families on Tuesdays and Fridays. Minuet and the newest country dances."],
  ["THE STEAM PACKET leaves the quay on Mondays and Thursdays at seven, wind or no wind.", "PATENT STOVES that burn half the fuel of an open grate. May be seen working at the ironmonger's.", "LIVES ASSURED and houses insured against fire by a company of the first standing. Agent at this office.", "A CIRCULATING LIBRARY of twelve hundred volumes. Novels, voyages and sermons lent by the week.", "WANTED at the mill, forty steady hands. Regular wages paid every Saturday."],
  ["LIKENESSES taken by the photographic process in a glass room with a north light. Six cartes for a thaler.", "SEWING MACHINES on easy weekly terms. A child can work one.", "EXCURSION TRAIN to the coast on Sunday. There and back in the day, third class one thaler.", "SAFETY BICYCLES with pneumatic tyres, for ladies and gentlemen. Lessons given.", "A PIANOFORTE in every parlour: new instruments from the makers, carriage paid.", "DR HARTWIG'S LUNG TONIC. A sure friend in the winter months. Of all chemists."],
];
const ARTISTS = ["J. Lindner", "A. Vogt", "C. Behrens", "M. Hartmann", "F. Krüger", "L. Brandt", "H. Kessler", "W. Reimers"];

const who = (folk, R, ok = () => true) => { for (let k = 0; k < 30; k++) { const p = folk.all[Math.floor(R() * folk.all.length)]; if (p && folk.age(p) > 19 && ok(p)) return p; } return null; };
const called = (folk, p) => `${p.n} ${p.s}`;

// set the paper in type: P is what the day's count came to, lead the day's news
export function write(sim, folk, P) {
  const R = rng(P.no * 31 + (sim.land?.seed || 1)), pick = l => l[Math.floor(R() * l.length)], n = (v, one, many) => `${v} ${v === 1 ? one : many}`, out = { name: paperName(sim), stories: [], notices: [] };
  const lead = []; for (const a of P.lead) { const k = lead.findIndex(q => q.t === a.t); if (k >= 0) lead.splice(k, 1); lead.push(a); }      // (one article to a headline, and the five latest)
  for (const a of lead.slice(-5)) {
    const tone = a.tone === "bad" ? "bad" : a.tone === "good" ? "good" : "plain", p = who(folk, R), body = [a.s];
    if (p) { const t = folk.trade(p), tag = /^(a |out of|past)/.test(t) ? "" : `, ${t}`; body.push(`“${pick(SAID[tone])},” ${called(folk, p)}${tag}${tag ? "," : ""} told this paper. ${pick(CLOSE[tone])}`.trim()); }
    out.stories.push({ t: a.t, body, at: a.at, tone });
  }
  if (!out.stories.length) out.stories.push({ t: "A quiet day in the town", body: ["Nothing happened yesterday that anybody thought worth a line, which is how most people like it. The pump was busy, the smith was at his anvil by six, and a dog slept in the middle of the street till a cart moved him.", P.wet > 0.5 ? "It rained for the greater part of the day, and those who had no business out of doors kept in." : P.wet > 0.1 ? "There were showers, between which the washing went out and came in again." : "The day was dry, and the washing was out along every fence."] });
  // the leader: what the editor thinks the town ought to do
  { const need = sim.needs?.().find(q => /^[a-z]/.test(q[1]) && q[0] >= 1), count = need && `By our count ${Math.round(need[0]).toLocaleString("en-GB")} ${need[1]}`, L = [];
    if (sim.raid || sim.raidIn > 0) L.push("The town under arms", "This is not a day for opinions. There are armed men at or near our doors, and every householder knows his duty without being told it by a newspaper. We say only this: that walls and a trained company are paid for in quiet years or not at all, and that when this is over the council should remember what it felt like.");
    else if (sim.war) L.push("The war", "The war goes on, and we are a long way from those who decide it. It takes our sons, raises the price of bread and sends us nothing back but rumours. We hope for peace and we advise the council to keep the granary full while it waits.");
    else if (sim.vote?.pr && sim.vote.next - sim.clock === 1) L.push("A year to the vote", `The town votes next year. ${sim.vote.won + sim.vote.lost ? "At the last one" : "When it was given the vote"} it was promised something, and the words were ${`"${sim.vote.pr.t.toLowerCase()}"`}. We have them here in type, for anybody who has mislaid them. We don't tell our readers how to vote. We only suggest that before they do, they walk round the town and see whether it was done.`);
    else if (sim.vote?.out && R() < 0.5) L.push("The new council", pick(["The new council has met eleven times and formed nine committees. One of them is to look into the number of committees. We were told there would be savings, and we expect to be told so again.", "The gentlemen now at the town hall promised to do everything differently, and they have begun by moving the furniture. We'll give them a year, which is what we gave the others.", "We notice that nothing large has been started since the vote. The council calls it prudence. The builders have another word."]));
    else if (sim.gold < -2000) L.push("The town's debts", `The town owes ${Math.round(-sim.gold).toLocaleString("en-GB")} thalers. A debt is not a disgrace: a bridge or a school may be worth borrowing for. But interest is paid every day, whether trade is good or bad, and this paper would like to hear from the mayor how the sum is to come down and by when.`);
    else if (P.mood < 40) L.push("An unhappy town", `There is no use in pretending otherwise: people here are angry. ${need ? count + ". " : ""}A town is not its hall or its walls. It is the people in its houses, and when they have had enough they leave by the same road they came in on.`);
    else if (need && need[0] > 2) L.push(pick(["What the town wants", "A word to the council", "Something to be done"]), `${count}. We have said it before and we shall go on saying it. The cost of mending it is known and so is the cost of doing nothing, which is paid by those who can least afford it. We ask the council to look to it before the year is out.`);
    else if (P.levy >= 1.6) L.push("The levy", `The levy now stands at ${Math.round(P.levy * 10)} in the hundred. Nobody has ever liked paying it, and this paper does not ask that it be given away. We ask what it is for. A town that takes a great deal and shows a great deal for it is forgiven. A town that takes it and shows nothing is not.`);
    else if (P.idle > Math.max(4, sim.pop * 0.05)) L.push("Hands without work", `There are ${n(P.idle, "pair of hands", "pairs of hands")} in this town without work. They are not idle by choice. A farm, a workshop or a quay would employ them and pay the town for the trouble. Until then they stand at the corner, and we cannot blame them for it.`);
    else L.push(pick(["A town in good heart", "No complaints", "How we stand"]), pick(["It is the custom of newspapers to find fault, and we look for it as hard as anybody. This week we have found little. The streets are quiet, there is bread, and people have work. We set it down here so that it may be remembered when things are otherwise.", `We count ${Math.round(sim.pop).toLocaleString("en-GB")} people in the town, most of them housed, fed and in work. That did not happen by itself. We say so plainly, and reserve the right to say the opposite next week.`]));
    out.leader = { t: L[0], body: L[1] }; }
  { const y = sim.year, a = ABROAD[y]; if (a && P.season >= 1 && P.season <= 3) out.abroad = a; else if (sim.war && sim.foe) out.abroad = pick(["There is no certain news of the armies. Carriers say the roads to the frontier are full of waggons going one way and wounded coming the other.", "A peace is talked of in the capital, as it has been talked of before. We shall print it when it is signed."]); }
  // the market, in words
  { const per = P.food / Math.max(1, sim.pop), corn = per > 6 ? "Corn is plentiful and cheap" : per > 2.5 ? "Corn holds its price" : per > 0.8 ? "Corn is dear and getting dearer" : "There is hardly corn to be had at any price", wood = P.wood > sim.pop * 0.4 ? "firewood is easily come by" : P.wood > 15 ? "firewood is steady" : "firewood is scarce", goods = P.goods > sim.pop * 0.5 ? "The workshops have more on their shelves than buyers for it." : P.goods > 5 ? "Made goods sell as fast as they are finished." : "";
    out.market = `${corn}, and ${wood}. ${goods} ${Math.abs(P.net) < 0.5 ? "The town chest neither gained nor lost on the day." : `The town chest ${P.net > 0 ? "gained" : "lost"} ${Math.round(Math.abs(P.net)).toLocaleString("en-GB")} thalers on the day.`}`.replace(/\s+/g, " "); }
  // a letter from somebody who lives here, about something that is true of where they live
  { const p = who(folk, R, q => q.h), h = p && folk.at.get(p.h), miss = h && sim.wants?.(h)?.miss?.[0]; if (p) { const t = folk.trade(p);
      out.letter = { body: miss ? `Sir, I keep a household in this town and pay what is asked of me, and there is still not ${/^(a|an|the) /.test(miss) ? miss : (/^[aeiou]/.test(miss) ? "an " : "a ") + miss} within a decent walk of my door. I do not ask for a palace. I ask for what other streets have had these many years. I am, Sir, your constant reader,` : P.crime > 0.12 && R() < 0.6 ? "Sir, my neighbour's shutters were forced on Thursday night and mine were tried. Is there a watch in this town or is there not? If there is, I should like to meet him. I am, Sir, yours in some anxiety," : `Sir, I write to complain that ${pick(sim.age >= 4 && sim.has("station") && R() < 0.6 ? LATE.filter((_, k) => (k !== 2 || sim.exchange) && (k !== 3 || sim.has("powerhouse")) && (k !== 4 || sim.year >= 1886) && (k !== 1 || sim.works?.tramway)) : GRUMBLE)}. I am, Sir, your obedient servant,`, sign: `${called(folk, p)}${/^(a |out of|past)/.test(t) ? "" : ", " + t}` }; } }
  // notices: what the town really has, and what the age sells
  { const open = running(sim), N = out.notices, inn = sim.has("inn"), ch = sim.has("church"), st = sim.has("station"), sc = sim.has("school"), m = who(folk, R, q => folk.at.get(q.j)?.kind === "workshop");
    if (m) N.push(`${called(folk, m).toUpperCase()}, ${folk.trade(m)}, thanks his customers and begs to say that he has taken on new work and will not be undersold.`.replace("his customers", m.x ? "her customers" : "his customers").replace("that he has", m.x ? "that she has" : "that he has"));
    const own = [inn && "AT THE INN, a fresh barrel is broached and there is a fire in the parlour. Travellers' horses baited.", ch && (P.season === 4 ? "HARVEST THANKSGIVING at the church on Sunday. The collection is for the poor of the parish." : "THE CHURCHWARDENS give notice that pew rents fall due at the quarter."), (open.length ? `TRAINS for ${open.map(l => l.n).join(", ").replace(/, ([^,]*)$/, " and $1")} at eight, one and six. Dogs travel in the van.` : st && "TRAINS leave the station for the capital morning and evening. Parcels booked at the office."), sc && P.season !== 4 && "THE SCHOOL has room for six more children who can already tell their letters."].filter(Boolean);
    if (own.length) N.push(pick(own)); const pool = ADS[sim.age] || ADS[1], a = pick(pool); N.push(a); const b = pick(pool); if (b !== a) N.push(b); }
  out.bmd = [P.born && n(P.born, "child was born", "children were born"), P.wed && n(P.wed, "couple was married", "couples were married"), P.died && n(P.died, "neighbour was buried", "neighbours were buried"), P.came && n(P.came, "newcomer came in by the road", "newcomers came in by the road"), P.left && `${P.left} left to try their luck elsewhere`].filter(Boolean).join("; ");
  return out;
}

// where the artist sets up his easel, or the photographer his tripod
export function subject(sim, P, TILE, HALF) {
  const R = rng(P.no * 17 + 5), built = sim.b.filter(o => !o.rise && !o.draft && o.kind !== "wall" && o.kind !== "road"), of = o => { const side = R() < 0.5 ? -1 : 1; return { x: (o.i + o.w / 2) * TILE - HALF, z: (o.j + o.d / 2) * TILE - HALF, yaw: (o.rot || 0) * Math.PI / 2 + (o.skew || 0) + side * (0.35 + R() * 0.35), dist: 24 + 9 * Math.max(o.w, o.d), pitch: 0.3 + R() * 0.1 }; };
  const a = P.lead.findLast?.(q => q.at); if (a) return { pose: { x: a.at[0] * TILE - HALF, z: a.at[1] * TILE - HALF, yaw: R() * 6.28, dist: 64, pitch: 0.56 }, what: a.t };
  const find = k => built.filter(o => o.kind === k), opts = [];
  for (const [k, t] of [["townhall", "The town hall"], ["church", "The parish church"], ["market", "The market place"], ["press", "The office of this paper"], ["inn", "The inn"], ["station", "The railway station"], ["school", "The school"], ["mill", "The mill"]]) { const l = find(k); if (l.length) opts.push([l[Math.floor(R() * l.length)], t]); }
  const newest = built.filter(o => o.kind !== "house").sort((x, y) => (y.id || 0) - (x.id || 0))[0];
  const hs = find("house"); if (hs.length && R() < 0.3 || !opts.length) { if (!hs.length && !built.length) return null; const l = hs.length ? hs : built, cx = l.reduce((s, o) => s + o.i + o.w / 2, 0) / l.length, cz = l.reduce((s, o) => s + o.j + o.d / 2, 0) / l.length, yaw = R() * 6.28; return { pose: { x: cx * TILE - HALF, z: cz * TILE - HALF, yaw, dist: 120 + Math.min(110, Math.sqrt(l.length) * 9), pitch: 0.42 }, what: `The town from the ${compass(Math.PI / 2 - yaw)}` }; }
  if (newest && R() < 0.3) return { pose: of(newest), what: "Lately built" };
  const [o, t] = opts[Math.floor(R() * opts.length)]; return { pose: of(o), what: t };
}
export const byline = (sim, year) => { const a = ARTISTS[((sim.land?.seed || 0) + Math.floor(year / 30)) % ARTISTS.length]; return year < 1840 ? `From a painting by ${a}` : `Photograph by ${a}`; };

// the raw view of the town, worked up as a painting in oils or as a photographic print
export function develop(src, year, seed) {
  const W = src.width, H = src.height, k = document.createElement("canvas"); k.width = W; k.height = H; const c = k.getContext("2d", { willReadFrequently: true }); c.drawImage(src, 0, 0);
  const im = c.getImageData(0, 0, W, H), d = im.data, R = rng(seed + 9);
  if (year < 1840) {
    // oils: every patch takes the colour of the calmest quarter round it, so that edges stay and detail goes to brushwork
    const s = new Uint8ClampedArray(d), r = 3, q = [[-r, -r], [0, -r], [-r, 0], [0, 0]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let best = 1e12, br = 0, bg = 0, bb = 0;
      for (const [ox, oy] of q) { let sr = 0, sg = 0, sb = 0, s2 = 0, m = 0; for (let v = 0; v <= r; v += 1) { const yy = y + oy + v; if (yy < 0 || yy >= H) continue; for (let u = 0; u <= r; u += 1) { const xx = x + ox + u; if (xx < 0 || xx >= W) continue; const i = (yy * W + xx) * 4, l = s[i] + s[i + 1] + s[i + 2]; sr += s[i]; sg += s[i + 1]; sb += s[i + 2]; s2 += l * l; m++; } }
        if (!m) continue; const mean = (sr + sg + sb) / m, va = s2 / m - mean * mean; if (va < best) { best = va; br = sr / m; bg = sg / m; bb = sb / m; } }
      const i = (y * W + x) * 4, weave = ((x + y) % 2 ? 3 : -3) + (R() - 0.5) * 8, l = (br + bg + bb) / 3, sat = 1.22; d[i] = (l + (br - l) * sat) * 1.04 + 8 + weave; d[i + 1] = (l + (bg - l) * sat) * 0.99 + 5 + weave; d[i + 2] = (l + (bb - l) * sat) * 0.84 + weave; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, e = Math.hypot((x / W - 0.5) * 1.5, (y / H - 0.5) * 1.5), v = 1 - Math.max(0, e - 0.45) * 0.55; d[i] *= v; d[i + 1] *= v; d[i + 2] *= v * 0.97; }
    c.putImageData(im, 0, 0);
  } else {
    const early = year < 1865, late = year >= 1885;
    if (early) { c.putImageData(im, 0, 0); try { const t = document.createElement("canvas"); t.width = W; t.height = H; const tc = t.getContext("2d"); tc.filter = "blur(1.1px)"; tc.drawImage(k, 0, 0); c.drawImage(t, 0, 0); } catch {} const b = c.getImageData(0, 0, W, H); d.set(b.data); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; let l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      l = early ? 0.08 + 0.9 * Math.pow(l, 0.85) : l; l = l * l * (3 - 2 * l) * 0.75 + l * 0.25;           // the hard curve of an old plate
      const e = Math.hypot((x / W - 0.5) * 1.45, (y / H - 0.5) * 1.45); l *= 1 - Math.max(0, e - (early ? 0.3 : 0.42)) * (early ? 1.25 : 0.7); l += (R() - 0.5) * (early ? 0.09 : 0.05);
      if (late) { const u = (x + y) * 0.7071 / 2.1, v = (x - y) * 0.7071 / 2.1, dot = (Math.cos(u * Math.PI) * Math.cos(v * Math.PI) + 1) / 2; l = l * 0.72 + (l > dot * 0.9 + 0.05 ? 0.28 : 0) * 1; }      // the screen of dots a press prints a photograph through
      l = Math.max(0, Math.min(1, l)) * 255; const sp = late ? 0.35 : 1; d[i] = l * (1 + 0.06 * sp) + 12 * sp; d[i + 1] = l * (1 - 0.04 * sp) + 6 * sp; d[i + 2] = l * (1 - 0.2 * sp); }
    c.putImageData(im, 0, 0);
  }
  return k;
}
