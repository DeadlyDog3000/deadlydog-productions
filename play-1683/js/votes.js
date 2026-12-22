// The town gets the vote. From 1848 it goes to the polls every five years, and what it wants to know is whether the last promise was kept.
// Lose, and somebody else holds the purse until the next time. Nothing here draws.
import { KINDS, WORKS, levyOf } from "./sim.js";
import { linesOpen } from "./rails.js";

export const VOTE = { year: 1848, every: 5, pop: 300 };
const num = v => Math.round(v).toLocaleString("en-GB"), homes = s => s.b.filter(o => o.kind === "house" && !o.draft && !o.rise), pc = (a, b) => b ? Math.floor(100 * a / b) : 100, built = (s, k) => s.b.some(o => o.kind === k && !o.rise && !o.draft);
const reach = (what, t, d, when) => ({ at: s => { const h = homes(s); return pc(h.filter(o => o.serv?.[what]).length, h.length); }, when: s => KINDS[what].age <= s.age && PLEDGES[what].at(s) < 84 && (!when || when(s)), make: s => ({ n: 90, t, d }), say: (v, p) => `${v} homes in 100 so far, and ${p.n} were promised.` });
const smoky = s => homes(s).filter(o => o.foul - o.muck > 0).length;
// each: how it stands now, when it may be offered, the promise itself, and how it reads on the page. `low` means smaller is better
export const PLEDGES = {
  school: reach("school", "A school for every child", "Nine homes in ten, or better, within reach of a school."),
  infirmary: reach("infirmary", "A doctor for every street", "Nine homes in ten, or better, within reach of an infirmary."),
  watch: reach("watch", "Safe streets", "Nine homes in ten, or better, within call of the watch."),
  garden: reach("garden", "Somewhere green", "Nine homes in ten, or better, within a walk of a public garden."),
  air: { low: 1, at: smoky, when: s => smoky(s) >= 10, make: s => ({ n: Math.floor(smoky(s) * 0.6), t: "Clean air", d: "Four in ten of the homes that stand beside smoke and noise, out of it. Move the works, or move the homes." }), say: (v, p) => `${num(v)} homes beside smoke and noise, and no more than ${num(p.n)} were promised.` },
  levy: { low: 1, at: s => Math.round(levyOf(s) * 10) / 10, when: s => levyOf(s) >= 0.9, make: s => { const n = Math.max(0.6, Math.min(1, Math.round((levyOf(s) - 0.3) * 10) / 10)); return { n, t: "Lower taxes", d: `The levy at ${Math.round(n * 10)} in the hundred or less on the day of the vote.` }; }, say: (v, p) => `The levy is at ${Math.round(v * 10)} in the hundred, and ${Math.round(p.n * 10)} was promised.` },
  homes: { at: s => Math.round(s.cap), when: s => s.cap > 0 && s.pop > s.cap * 0.9, make: s => ({ n: Math.ceil(s.cap * 1.12 / 10) * 10, t: "More homes", d: "Beds for an eighth more people than there are now." }), say: (v, p) => `Room for ${num(v)}, and ${num(p.n)} was promised.` },
  debt: { at: s => Math.round(s.gold), when: s => s.gold < -1500, make: () => ({ n: 0, t: "The debt paid off", d: "Not a thaler owing on the day of the vote." }), say: v => v < 0 ? `${num(-v)} thalers still owing.` : "Nothing is owed." },
  work: { at: (s, p) => s.works?.[p.what] ? 1 : 0, when: s => Object.keys(WORKS).some(k => able(s, k)), make: s => { const k = Object.keys(WORKS).filter(k => able(s, k)).sort((a, b) => WORKS[a].cost(s) - WORKS[b].cost(s))[0]; return { n: 1, what: k, t: WORKS[k].name, d: "Bought and built. The town hall has the price." }; }, say: v => v ? "Done." : "Not begun. It is bought at the town hall." },
  line: { at: s => linesOpen(s), when: s => built(s, "station") && !!s.lines?.some(l => !l.paid) && !s.lines.some(l => l.paid && !l.open), make: s => ({ n: linesOpen(s) + 1, t: "Another railway line", d: "Laid, open and running. They take years, so start soon." }), say: (v, p) => v >= p.n ? "Open." : s2(v) },
  light: { at: s => built(s, "powerhouse") ? 1 : 0, when: s => s.clock >= 1882 && !built(s, "powerhouse"), make: () => ({ n: 1, t: "Electric light", d: "An electric works, and the streets lit by it." }), say: v => v ? "Lit." : "The streets are still on gas." },
};
const s2 = v => v ? `${v} line${v === 1 ? "" : "s"} open so far.` : "No line is open yet.", able = (s, k) => !s.works?.[k] && s.age >= WORKS[k].age && !/no water/.test(s.workWhy(k) || "");
export const pledgeNow = s => { const p = s.vote?.pr; if (!p) return null; const P = PLEDGES[p.k], v = P.at(s, p); return { v, kept: P.low ? v <= p.n : v >= p.n, how: P.low ? Math.max(0, Math.min(1, p.from > p.n ? (p.from - v) / (p.from - p.n) : v <= p.n ? 1 : 0)) : Math.max(0, Math.min(1, p.n - p.from ? (v - p.from) / (p.n - p.from) : v >= p.n ? 1 : 0)), say: P.say(v, p) }; };
// how the town would vote today, in a hundred
export function polls(s) {
  const v = s.vote, now = pledgeNow(s), lv = levyOf(s); let n = 50 + (s.mood - 54) * 0.85 + (v?.word || 0) * 1.5; n += now ? now.kept ? 11 : -13 + now.how * 9 : v?.out ? 5 : -5;
  n += lv > 1.3 ? -5 : lv < 0.85 ? 3 : 0; if (s.hungry) n -= 6; if ((s.idle || 0) > 0.08) n -= 5; if (s.gold < -5000) n -= 4; return Math.max(6, Math.min(93, Math.round(n)));
}
export function promises(s, R) {
  const L = Object.keys(PLEDGES).filter(k => k !== s.vote?.pr?.k && PLEDGES[k].when(s)); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return L.slice(0, 3).map(k => { const m = PLEDGES[k].make(s); return { k, ...m, from: PLEDGES[k].at(s, m) }; });
}
export function promise(s, i) { const v = s.vote, o = v?.offer; if (!o) return; const p = o[i]; v.offer = null; v.pr = p || null; if (p) s.moodShock += 2; }
// once a year
export function voteYear(s, R) {
  if (s.over || s.age < 4 || s.clock < VOTE.year) return; let v = s.vote;
  if (!v) { if (s.pop < VOTE.pop) return; v = s.vote = { next: s.clock + VOTE.every, word: 0, won: 0, lost: 0 }; v.offer = promises(s, R); s.on("vote", { k: "first" }); return; }
  if (s.clock === v.next - 1) { const n = polls(s); s.say("A year to the vote", `${v.pr ? `They are asking about "${v.pr.t.toLowerCase()}". ${pledgeNow(s).say} ` : ""}The barber, who is never wrong, says ${n} in a hundred would have you.`, n < 50 ? "bad" : ""); return; }
  if (s.clock < v.next) return;
  const now = pledgeNow(s), got = Math.max(5, Math.min(95, Math.round(polls(s) + (R() - 0.5) * 7))), win = got > 50, had = v.pr; if (had) v.word = Math.max(-3, Math.min(3, (v.word || 0) + (now.kept ? 1 : -1)));
  v.last = { got, win, t: had?.t || "", kept: !!now?.kept, y: s.clock }; v.next = s.clock + VOTE.every; win ? v.won++ : v.lost++; v.out = win ? 0 : 1; v.offer = win ? promises(s, R) : null; if (win) v.pr = null; else { v.pr = null; s.levy = Math.min(levyOf(s), levyTop(s)); s.moodShock += 4; }
  if (win) s.moodShock += 4; s.stage("poll", R); s.say(win ? "The council is returned" : "The council is out", win ? `${got} in a hundred for the mayor's people. The other side has asked for the votes to be counted again, and got the same answer.` : `${got} in a hundred for the mayor's people, and it was not enough. Somebody else has the big chair until ${v.next > 1900 ? "the next vote" : v.next}.`, win ? "good" : "bad"); s.on("vote", { k: win ? "won" : "lost" });
}
// while the others are in, they spend what there is to spend, and the levy may not rise unless the town owes money
export const levyTop = s => s.vote?.out && s.gold >= 0 ? 1 : 2.5;
export const ideas = s => s.vote?.out && s.gold > 0 ? s.pop * 0.7 + s.gold * 0.035 : 0;        // (a year)
export function voteDay(s) { if (!s.vote?.out) return; if (levyOf(s) > levyTop(s)) s.levy = levyTop(s); const c = Math.min(ideas(s) / 7, s.gold); if (!(c > 0)) return; s.gold -= c; s.book("the council's own ideas", -c); }
export const outWhy = s => s.vote?.out ? `Not until the ${s.vote.next > 1900 ? "next" : s.vote.next} vote: the new council won't spend on it.` : null;
