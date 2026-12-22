// The drawing board: first the outline, the storeys and the garden, then what sort of building it is to be.
import { GARDEN, gardenNote, HOUSES, typeOf, ROOFS, LAYOUTS, MAX_FLOORS, CAN_PLAN, asLot, built, mask, ready, outline, drawHouse, clearHouse, drawGarden, step, addFloor, dropFloor, withRoof, withDoor, withType, stats, wrong, charm, PER } from "./plan.js";
import { KINDS, AGES, capOf, jobsOf, taxOf, fillRate, lotsOf } from "./sim.js";

const DESIGNS = "1683.designs";
const svgPlan = (cols, cells) => { const n = "http://www.w3.org/2000/svg", s = document.createElementNS(n, "svg"), rows = cells.length / cols; s.setAttribute("viewBox", `-0.5 -0.5 ${cols + 1} ${rows + 1}`); const p = document.createElementNS(n, "path"); p.setAttribute("d", cells.map((v, i) => v ? `M${i % cols} ${Math.floor(i / cols)}h1v1h-1z` : "").join("")); s.append(p); return s; };
export const designs = () => { try { return (JSON.parse(localStorage.getItem(DESIGNS)) || []).map(d => ({ ...d, plan: asLot(d.kind, d.plan) })); } catch { return []; } };
const keep = l => { try { localStorage.setItem(DESIGNS, JSON.stringify(l)); } catch {} };
export const forget = d => keep(designs().filter(x => x.name !== d.name));
// a few to start from
export const STOCK = [
  { name: "One room", kind: "house", plan: ready(1, 1, "block", 1, "side", "mud"), look: {} },
  { name: "Cottage", kind: "house", plan: ready(1, 1, "block", 1, "side", "cottage"), look: {} },
  { name: "Town house", kind: "house", plan: ready(1, 1, "block", 2, "side", "house"), look: {} },
  { name: "Shop house", kind: "house", plan: ready(1, 1, "full", 3, "front", "shop"), look: {} },
  { name: "Courtyard house", kind: "house", plan: ready(2, 2, "court", 2, "hip", "house"), look: {} },
  { name: "Villa", kind: "house", plan: ready(3, 3, "u", 2, "hip", "villa"), look: {} },
  { name: "Workshop", kind: "workshop", plan: ready(1, 1, "ell", 2, "side"), look: {} },
];
const DRAW = { "+": ["Draw", "Drag across the lot to add to the building."], u: ["Raise", "Drag over part of the building to give it another storey."], d: ["Lower", "Drag over part of the building to take a storey off."], x: ["Clear", "Drag to take the building away."], e: ["Entrance", "Click where the door should be."] };

export class Editor {
  constructor(c) { Object.assign(this, c); this.o = null; }        // c: world, snd, el, fmt, panel, art(kind, type), sim(), after()
  open(o, want) {
    document.body.classList.add("draw"); this.o = o; const sim = this.sim(); this.kind = o.kind === "lot" ? null : o.kind; this.was = this.p = asLot(o.kind, sim.planOf(o)); if (o.kind === "house" && !this.p.k) this.was = this.p = withType(this.p, "house"); this.wasKind = this.kind; if (want) { this.kind = want.kind; if (want.kind === "house") this.p = this.was = withType(this.p, want.k || "house"); }
    this.past = []; this.tool = "+"; this.from = null; this.view = null; this.tab = 0; this.show(); this.snd.play("parchment", 0.4);
  }
  shut() { const o = this.o; if (!o) return; document.body.classList.remove("draw"); delete o.draft; delete o.draftKind; delete o.sheets; this.o = null; this.from = null; this.world.planMark(null); this.world.planGrid(null); this.tip(""); this.sim().dirty = true; }
  // is the ground just over the edge of the lot, at this square, somewhere a person could step out onto? (not a neighbour's wall, nor water)
  outside(x, z) { const o = this.o, s = this.sim(), a = (o.rot || 0) * Math.PI / 2, u = (x + 0.5 - this.p.W / 2) / PER, v = (z + 0.5 - this.p.D / 2) / PER, i = Math.floor(o.i + o.w / 2 + u * Math.cos(a) + v * Math.sin(a) + 1e-6), j = Math.floor(o.j + o.d / 2 - u * Math.sin(a) + v * Math.cos(a) + 1e-6), b = s.at(i, j); return s.isRoad(i, j) || i >= 0 && j >= 0 && (!b || b.kind === "lot" || b.kind === "garden") && !s.isWater(i, j); }
  bad(kind, p) { return wrong(kind, p, this.sim().age, (x, z) => this.outside(x, z)); }
  tip(t, bad) { const w = document.querySelector("#why"); w.hidden = !t; if (t) { w.className = bad ? "bad" : ""; w.textContent = t; w.style.left = this.mx + "px"; w.style.top = this.my + "px"; } }
  set(p, sound = "quill", kind = this.kind) { if (!p) return; this.past.push([this.p, this.kind]); if (this.past.length > 80) this.past.shift(); this.p = p; this.kind = kind; this.snd.play(sound, 0.35); this.show(); }
  undo() { if (this.past.length) { [this.p, this.kind] = this.past.pop(); this.show(); this.snd.play("parchment", 0.25); } else this.snd.play("stake", 0.12); }
  show() {
    const o = this.o, real = this.tab === 1 && this.kind; o.draft = this.p; o.draftKind = this.kind || "lot"; o.sheets = !real; this.sim().dirty = true; this.world.planMark(null); this.world.planGrid(real ? null : o); this.tip("");
    const v = this.tab ? "out" : "in"; if (v !== this.view) { this.view = v; this.world[this.tab ? "lookAcross" : "lookDown"](o, this.p.f.length); } this.sheet();
  }

  // ---- the hand on the plan
  spot(e, level) { this.mx = e.clientX; this.my = e.clientY; return this.tab ? null : this.world.planPoint(e.clientX, e.clientY, this.o, level); }
  over(q) { const { W, D } = this.p; return q && q[0] >= 0 && q[1] >= 0 && q[0] < W && q[1] < D; }
  down(e) { const q = this.spot(e); if (e.button || !this.over(q)) return false; this.from = q.map(Math.floor); this.cell = -1; this.snd.play("stake", 0.22); this.move(e); return true; }
  move(e) {
    const o = this.o, p = this.p, { W, D } = p, t = this.tool, gd = t[0] === "g" ? GARDEN[t[1]] : null, q = this.spot(e, this.from ? this.from[2] : undefined); if (!this.from && !this.over(q)) { this.world.planMark(null); return this.tip(""); } if (!q) return;
    const c = [Math.max(0, Math.min(W - 1, Math.floor(q[0]))), Math.max(0, Math.min(D - 1, Math.floor(q[1])))], a = t === "gt" ? c : this.from || c; this.to = c; if (this.from && this.cell !== c[1] * W + c[0]) { if (this.cell >= 0) this.snd.play(gd ? (gd === GARDEN.a || gd === GARDEN.w ? "stStone" : "stLeaves") : t === "x" || t === "d" ? "stDirt" : "stStone", 0.1); this.cell = c[1] * W + c[0]; } const x0 = Math.min(a[0], c[0]), x1 = Math.max(a[0], c[0]) + 1, z0 = Math.min(a[1], c[1]), z1 = Math.max(a[1], c[1]) + 1, i = c[1] * W + c[0], n = p.f.reduce((s, f) => s + (f.c[i] ? 1 : 0), 0);
    this.world.planMark(o, this.from ? this.from[2] : n, x0, z0, x1, z1, t === "x" || t === "d" ? 0xb5452f : gd ? gd.ink : 0xd9b45a, 0.12);
    this.tip(this.from ? `${gd ? gd.name : DRAW[t][0]}, ${x1 - x0} by ${z1 - z0}` : n ? `${n} storey${n > 1 ? "s" : ""}` : GARDEN[p.g[i]]?.name || "", this.from && (t === "x" || t === "d"));
  }
  up() { if (!this.from) return; const a = this.from.slice(0, 2), b = this.to || a, t = this.tool, p = this.p; this.from = null; this.set(t === "gt" ? drawGarden(p, b, b, p.g[b[1] * p.W + b[0]] === "t" ? "l" : "t") : t[0] === "g" ? drawGarden(p, a, b, t[1]) : t === "+" ? drawHouse(p, a, b) : t === "e" ? withDoor(p, b[0], b[1]) : t === "x" ? clearHouse(p, a, b) : step(p, a, b, t === "u", MAX_FLOORS[this.sim().age]), t === "+" || t === "u" ? "matsDrop" : t === "e" ? "doorShut" : t === "d" ? "saw" : t[0] === "g" ? ({ l: "reap", f: "stLeaves", h: "stLeaves", t: "stLeaves", a: "shuffle", w: "stStone", v: "dig", o: "dig" })[t[1]] || "dig" : "dig"); if (t === "+" || t === "u") this.snd.strokes("hammer", 2, 170, 0.22); }

  // ---- the sheet beside it
  sheet() {
    const { el, fmt, o, p, kind } = this, sim = this.sim(), k = [], max = MAX_FLOORS[sim.age], h = (t, ...r) => k.push(el("h3", {}, t, ...r)), btn = (t, on, f, more = {}) => el("button", { textContent: t, className: on ? "on" : "", onclick: f, ...more }), has = built(p), go = n => () => { this.tab = n; this.snd.play("parchment", 0.3); this.show(); };
    k.push(el("h2", { textContent: o.look?.name || (kind === "house" ? typeOf(p).name : kind ? KINDS[kind].name : "Your lot") })); k.push(el("div", { className: "tabs" }, btn("Floorplan", !this.tab, go(0)), btn(kind ? "Look and type" : "Type", this.tab === 1, go(1), { disabled: !has })));
    if (!this.tab) {
      const pickT = t => () => { this.tool = t; this.show(); this.snd.play("quill", 0.25); };
      h("Floorplan"); k.push(el("div", { className: "seg wrap" }, btn("Paint", this.tool === "+", pickT("+")), btn("Rub out", this.tool === "x", pickT("x"), { disabled: !has }), btn("Tree", this.tool === "gt", pickT("gt")), btn("Entrance", this.tool === "e", pickT("e"), { disabled: !has })));
      h("Garden"); k.push(el("div", { className: "seg wrap" }, ...["l", "f", "h", "g", "v", "a", "w", "o", ...(["market", "inn", "garden"].includes(this.kind) ? ["s"] : [])].map(m => btn(GARDEN[m].name, this.tool === "g" + m, pickT("g" + m)))));
      h("Storeys", el("div", { className: "step" }, btn("−", false, () => this.set(dropFloor(p), "dig"), { disabled: p.f.length < 2, ariaLabel: "Take off a storey" }), el("b", { textContent: has ? p.f.length : 0 }), btn("+", false, () => this.set(addFloor(p), "matsDrop"), { disabled: !has || p.f.length >= max, ariaLabel: "Add a storey", title: p.f.length >= max ? `${max} at most in this age` : "" })));
      k.push(el("p", { className: "sub", textContent: this.tool === "gt" ? "Click open ground to plant a tree. Click a tree to take it away." : this.tool === "gg" ? "Click to hang a gate. It keeps the ground it stands on, and lawn, gravel, flagstones or a bed laid over it afterwards goes under it. Click a gate to take it away." : this.tool[0] === "g" ? `Drag over open ground to lay ${GARDEN[this.tool[1]].name.toLowerCase()}. It will not go under the building${"lawfv".includes(this.tool[1]) ? ", and it goes under a gate without moving it" : ""}.` : this.tool === "e" ? "Click the ground outside the wall the door should be in: front, side or back. Click again to move it round." : this.tool === "gg" ? "Click a gap in a hedge to hang a gate there. People going in and out use it, and it swings open for them." : this.tool === "x" ? "Drag over the building to rub it out." : "Drag across the lot to paint where the building stands." }));
    } else {
      const card = (kd, t, name, age, text) => { const late = age > sim.age, one = !late && KINDS[kd].one && sim.b.some(x => x !== o && x.kind === kd), bad = !late && !one && this.bad(kd, t ? withType(p, t) : p), on = kind === kd && (!t || p.k === t), b = btn("", on, () => this.set(t ? withType(p, t) : p, "hammer", kd), { disabled: late || one, className: "ty" + (on ? " on" : "") + (bad ? " dim" : ""), title: late ? `Comes in ${AGES[age].year}` : one ? "The town already has one" : bad || text }); b.append(this.art(kd, t), el("span", { textContent: name }), ...(late ? [el("small", { textContent: AGES[age].year })] : [])); return b; };
      h("Homes"); k.push(el("div", { className: "types" }, ...Object.entries(HOUSES).map(([t, d]) => card("house", t, d.name, d.age, d.text)))); h("Work and town"); k.push(el("div", { className: "types" }, ...Object.keys(CAN_PLAN).filter(x => x !== "house").map(x => card(x, null, KINDS[x].name, KINDS[x].age, KINDS[x].text))));
      if (kind) { k.push(el("p", { className: "sub", textContent: kind === "house" ? typeOf(p).text : KINDS[kind].text })); h("Roof"); k.push(el("div", { className: "seg wrap" }, ...ROOFS.map(([id, n]) => btn(n, p.r === id, () => this.set(withRoof(p, id), "hammer"))))); }
    }
    const foot = [], bad = kind && this.bad(kind, p), w = kind && !bad ? sim.work(o, kind, p) : null, same = p === this.was && kind === this.wasKind, d = { ...o, kind: kind || "lot", plan: p, level: kind === o.kind ? o.level : 1 };
    if (kind && !bad) foot.push(el("p", { className: "fact" }, kind === "house" ? `Sleeps ${capOf(d)}${jobsOf(d) ? `, work for ${jobsOf(d)}` : ""}` : `Work for ${jobsOf(d)}`, el("span", { textContent: kind === "house" ? `pays ${(taxOf(d) / 7).toFixed(1)} a day` : "" }))); if (kind === "house" && !bad) { const big = lotsOf(d) > 1, r = fillRate(d), n = Math.ceil(0.8 / r), full = capOf({ ...d, fill: 1 }); foot.push(el("p", { className: "sub", textContent: big ? `A house over more than one plot fills by degrees: a fifth of its ${full} beds are taken at once, and the rest in about ${n} season${n === 1 ? "" : "s"} here. It fills faster where people are better off and a church, school, garden or inn is near. ${charmWord(charm(p))}` : "A house on one plot is full the day it is finished." })); }
    if (bad) foot.push(el("p", { className: "neg", textContent: bad })); if (w?.short) foot.push(el("p", { className: "sub", textContent: `With ${w.short} wood bought in.` }));
    const main = this.tab === 0 && !kind ? btn("Next: pick a type", false, go(1), { className: "act main", disabled: !has }) : btn(!kind ? "Pick a type" : same || !w ? "Build" : `Build for ${fmt(w.gold)}`, false, () => this.build(), { className: "act main", disabled: same || !w });
    foot.push(el("div", { className: "acts" }, main, btn("Undo", false, () => this.undo(), { className: "act", disabled: !this.past.length }), btn(o.kind === "lot" ? "Leave it empty" : "Cancel", false, () => this.leave(), { className: "act" })));
    if (this.tab && kind && !bad) { const inp = el("input", { placeholder: "Keep this design as…", maxLength: 28, ariaLabel: "Name for this design", onkeydown: e => { e.stopPropagation(); if (e.key === "Escape") inp.blur(); if (e.key === "Enter") save(); } }), save = () => { const n = inp.value.trim(); if (!n) return inp.focus(); const look = JSON.parse(JSON.stringify(o.look || {})); delete look.name; keep([...designs().filter(d => d.name !== n), { name: n, kind, plan: p, look }]); inp.value = ""; inp.placeholder = "Kept"; inp.blur(); this.snd.play("quill", 0.5); }; k.push(el("div", { className: "keep" }, inp, btn("Keep", false, save, { className: "act" }))); }
    k.push(el("div", { className: "foot" }, ...foot)); this.panel(...k);
  }
  build() { const o = this.o, p = this.p, k = this.kind; this.shut(); this.sim().construct(o, k, p); this.world.look(o); this.after(o); }
  leave() { const o = this.o; this.shut(); this.after(o); }
}
// what the house's own garden and shape do for how fast it lets
export const charmWord = c => c >= 1.6 ? "A garden like this and a house of this shape let far faster than a plain one." : c >= 1.2 ? "Its garden and shape help it let faster than a plain box on a lawn would." : c >= 0.9 ? "More in the garden than lawn (beds, hedges, trees, paths, a pond) and a house with wings or corners would let faster." : "A plain box on a bare lawn lets slowest of all: plant the garden and give the house some shape.";
