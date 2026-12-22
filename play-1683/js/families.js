// Four families the town keeps an eye on. They are real people out of folk.js: the head of the house is somebody you can find in the street, and when they die the next one is their child.
// Their money goes up and down over the generations, and the town talks about it.
import { KINDS } from "./sim.js";
const num = v => Math.round(v).toLocaleString("en-GB"), TRADES = ["workshop", "market", "quay", "inn", "brickworks", "press", "mill", "factory", "stables", "farm", "woodcutter"];
export const STANDING = w => w < 12 ? "ruined" : w < 28 ? "hard up" : w < 48 ? "getting along" : w < 68 ? "comfortable" : w < 86 ? "rich" : "the richest people anybody here has met";
const an = n => (/^[AEIOU]/.test(n) ? "an " : "a ") + n;
const pick = (R, a) => a[Math.floor(R() * a.length)], nm = p => p.n, he = p => p.x ? "she" : "he", his = p => p.x ? "her" : "his";
export const livingOf = (folk, f) => f.ids.map(id => folk.by.get(id)).filter(p => p && !p.gone);
// the head: the oldest of the blood who is of age, and the old hand it over at seventy-five if there is somebody to take it
export function headOf(folk, f) { const L = livingOf(folk, f).filter(p => p.s === f.s && folk.age(p) >= 18).sort((a, b) => a.b - b.b); return L.find(p => folk.age(p) < 75) || L[0] || livingOf(folk, f).sort((a, b) => a.b - b.b)[0] || null; }
export const ownerOf = (s, o) => s.families?.list.find(f => f.own === o.id) || null;
const note = (s, f, t) => { f.ev.push([Math.min(1900, s.year) + (s.past || 0), t]); if (f.ev.length > 14) f.ev.splice(1, 1); };
const tell = (s, f, t, d, tone, o) => { note(s, f, t); s.say(t, d, tone, o); };

export function familyTurn(folk, R = Math.random) {
  const s = folk.sim; if (s.over) return; const F = s.families ||= { list: [], year: 0 };
  // the first four to put down roots: a married couple, with a child if there is one, and a name nobody else on the list has
  if (F.list.length < 4 && folk.all.length >= 30 + F.list.length * 25) {
    const had = new Set(F.list.map(f => f.s)), c = folk.all.filter(p => !p.x && p.m && folk.age(p) < 45 && !had.has(p.s)), par = new Set(folk.all.map(p => p.pa)); const p = pick(R, c.filter(q => par.has(q.id)).length ? c.filter(q => par.has(q.id)) : c);
    if (p) { const f = { s: p.s, since: s.year + (s.past || 0), w: 22 + R() * 38, own: 0, ids: folk.all.filter(q => q.id === p.id || q.id === p.m || q.pa === p.id).map(q => q.id), ev: [], head: p.id }; note(s, f, `${nm(p)} and ${nm(folk.by.get(p.m) || p)} settle here`); F.list.push(f); }
  }
  folk.kin = new Map(); const byId = new Map(); for (const f of F.list) for (const id of f.ids) byId.set(id, f);
  for (const p of folk.all) if (!byId.has(p.id)) { const f = byId.get(p.pa) || byId.get(p.ma); if (f && f.s === p.s) { f.ids.push(p.id); byId.set(p.id, f); } else { const w = folk.by.get(p.m), g = w && byId.get(w.id); if (g && g.s === p.s && p.x) { g.ids.push(p.id); byId.set(p.id, g); } } }
  for (const f of F.list) {
    f.ids = f.ids.filter(id => folk.by.has(id)); let L = livingOf(folk, f), h = headOf(folk, f);
    if (!L.some(p => p.s === f.s && !p.x || p.s === f.s && p.m) && !L.some(p => p.s === f.s && folk.age(p) < 40)) {        // the name would end here: somebody comes home to it
      const home = L[0]?.h || folk.all[0]?.h; if (home) { const now = folk.now, c = folk.person({ s: f.s, b: now - 24 - R() * 8, h: home, a: s.year }), w = folk.person({ x: 1, s: f.s, b: now - 21 - R() * 7, h: home, a: s.year, m: c.id }); c.m = w.id; f.ids.push(c.id, w.id); f.w = f.w * 0.8 + 6; const from = pick(R, ["Riga", "Amsterdam", "Batavia", "Danzig", "Trieste", "Philadelphia"]); tell(s, f, `${an(f.s).replace(/^a/, "A")} comes home`, `There was nobody left to carry the name. Then ${nm(c)} ${f.s} stepped off a cart from ${from} with a wife, a trunk and a letter from a lawyer.`, "", folk.at?.get(home)); L = livingOf(folk, f); h = headOf(folk, f); }
    }
    if (h && f.head !== h.id) { const old = f.head; f.head = h.id; if (!folk.by.has(old) && folk.all.length > 60) { const child = h.pa === old || h.ma === old; note(s, f, `${nm(h)} is head of the family`); if (f.w > 60) s.say(`The ${f.s} house has a new head`, `${nm(h)} ${f.s} has ${his(h)} ${child ? "father's" : "family's"} chair now, and ${his(h)} own ideas. ${he(h)[0].toUpperCase() + he(h).slice(1)} is ${folk.age(h)}, and ${folk.trait(h)}.`, "", folk.at?.get(h.h)); } }
    if (f.own && !s.b.some(o => o.id === f.own && TRADES.includes(o.kind))) { f.own = 0; f.w -= 10; note(s, f, "They lose their place of business"); }
    for (const p of L) folk.kin.set(p.id, L.length);
  }
  const yr = s.year + (s.past || 0); if (F.year === yr || s.raid) return; F.year = yr;
  const L = F.list.filter(f => headOf(folk, f)); let said = 0; const word = (...a) => { said++; tell(s, ...a); };
  for (const f of L) {
    f.w += (R() - 0.5) * 9 + (s.mood - 52) * 0.03 + (f.own ? 0.35 : -0.15) + (48 - f.w) * 0.02 + (s.plague || s.raids && R() < 0.02 ? -4 : 0); f.w = Math.max(3, Math.min(97, f.w));
    const h = headOf(folk, f), H = `${nm(h)} ${f.s}`, home = folk.at?.get(h.h), x = R(); if (said) continue;
    if (!f.own && f.w > 42 && x < 0.3) { const used = new Set(F.list.map(g => g.own)), o = pick(R, s.b.filter(q => TRADES.includes(q.kind) && !q.rise && !q.draft && !used.has(q.id))); if (o) { f.own = o.id; f.w -= 6; const k = KINDS[o.kind].name.toLowerCase(); word(f, `The ${f.s} family buys ${/^[aeiou]/.test(k) ? "an" : "a"} ${k}`, `${H} paid for it in small coin, out of three bags. It took the notary all afternoon.`, "good", o); } }
    else if (f.own && f.w < 16 && x < 0.4) { const o = s.b.find(q => q.id === f.own); f.own = 0; f.w += 7; word(f, `The ${f.s} family sells up`, `The ${KINDS[o?.kind]?.name.toLowerCase() || "business"} went under the hammer on Thursday. ${H} stood at the back and left before the end.`, "bad", o); }
    else if (f.w > 74 && x < 0.07) { const n = Math.round(Math.min(4000, 150 + s.pop * 0.7) / 10) * 10; f.w -= 9; s.gold += n; s.book("events", n); s.moodShock += 2; word(f, `A gift from the ${f.s} family`, `${H} has given the town ${num(n)} thalers. ${he(h)[0].toUpperCase() + he(h).slice(1)} says it's for the poor. ${pick(R, ["There will be a plaque.", "It is a very large portrait that came with it.", "Nobody can think what they did."])}`, "good", home); }
    else if (f.w > 55 && x < 0.1) { f.w -= 20; word(f, `Bad paper at the ${f.s} house`, `${H} put everything into ${pick(R, s.year < 1760 ? ["a ship that hasn't come back", "tulips, of all things", "a silver mine with no silver in it"] : s.year < 1840 ? ["a canal that doesn't hold water", "a ship that hasn't come back", "army boots, and then there was peace"] : ["a railway to nowhere in particular", "guano", "shares in a tunnel"])}.`, "bad", home); }
    else if (f.w < 34 && x < 0.09) { f.w += 22; word(f, `Luck for the ${f.s} family`, `${pick(R, [`${H} sold a patent for a better cork.`, "An aunt nobody had written to for years has died and forgiven them.", `${H} has the contract for the army's buttons. All of them.`])} The shutters have been painted.`, "good", home); }
    else if (L.length > 1 && x > 0.955) {
      const g = pick(R, L.filter(q => q !== f)); if (f.feud === g.s) {
        const a = livingOf(folk, f).find(p => p.s === f.s && !p.m && folk.age(p) >= 19 && folk.age(p) < 36), b = a && livingOf(folk, g).find(p => p.s === g.s && p.x !== a.x && !p.m && folk.age(p) >= 19 && folk.age(p) < 36);
        f.feud = g.feud = null; if (a && b) { const [m, w] = a.x ? [b, a] : [a, b], fm = a.x ? g : f, fw = a.x ? f : g; m.m = w.id; w.m = m.id; w.s = m.s; w.h = m.h; fw.ids = fw.ids.filter(id => id !== w.id); fm.ids.push(w.id); note(s, g, `Married into the ${f.s} family`); word(f, `${an(f.s).replace(/^a/, "A")} marries ${an(g.s)}`, `${nm(m)} and ${nm(w)}, who weren't supposed to be speaking. Their fathers shook hands at the church door, one finger each.`, "good", folk.at?.get(m.h)); s.moodShock += 2; }
        else { note(s, g, `Peace with the ${f.s} family`); word(f, `The ${f.s} and ${g.s} families make it up`, "Nobody can remember what it was about. There was a dinner. It went on for two days.", "good", home); }
      } else if (!f.feud && !g.feud) { f.feud = g.s; g.feud = f.s; note(s, g, `Falls out with the ${f.s} family`); word(f, `The ${f.s} and ${g.s} families fall out`, pick(R, ["It is about a wall. It has been about the wall for some time.", "Somebody's dog, somebody's geese, and then a lawyer.", `${H} said something at a christening. It can't be unsaid, and it was very good.`]), "bad", home); }
    }
  }
}
