// Playing together: friends with the town's code build in it at the same time.
// The town belongs to the player who opened it, the host: his copy is the true one and his clock is the clock. Whatever anybody does is done at
// once on his own screen and sent on, by name, to be done on the others'; the host puts them in order. Every new day the host sends the whole
// town round, so whatever small thing has come apart (two people on one plot at the same moment) is put right by the next morning at the latest.
import { Sim, KINDS, WORKS, EXTRAS, goodLook } from "./sim.js";
import { goodPlan } from "./plan.js";
import { N } from "./land.js";
import { clean, read } from "./townfile.js";

// what a player can do to the town by its own methods; everything else he can do goes through acts, given by main.js
const METHODS = ["put", "clear", "sweep", "plant", "pave", "gate", "link", "construct", "takeGround", "alter", "copyLook", "addField", "parade", "buyWork", "answer", "recruit"];
const MINE = ["stepsOff", "ambHide"];                 // (whether the lists of things to do have been put away is each player's own affair)
export const COLOURS = ["#e2b04a", "#7fb6d9", "#d98a7a", "#93c28a"];
const SUMS = ["gold", "wood", "food", "goods", "pop", "mood", "troops"];
const real = v => v && typeof v === "object" && Number.isInteger(v.id) && Number.isInteger(v.i) && Number.isInteger(v.j) && typeof v.kind === "string";
const small = v => v === null || typeof v === "number" || typeof v === "string" || typeof v === "boolean";
async function pack(text) { return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); }
async function unpack(bytes, most = 6e7) {         // (never more than so much: a small parcel can hold a very large one)
  const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader(), out = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > most) { r.cancel(); throw new Error("too big"); } out.push(value); } return new Blob(out).text();
}

export class Coop {
  // ui: what main.js does when something happens: sim(), folk(), acts, clock(), dawn(d), tookClock(c), event(k, d), did(name, by), people(), says(p, t), lost(why), asked(p, k, v)
  constructor(url, version, ui) { this.url = url; this.version = version; this.ui = ui; this.off(); }
  off() { this.ws = null; this.on = false; this.host = false; this.id = 0; this.code = ""; this.key = ""; this.who = new Map(); this.depth = 0; this.far = false; this.n = 0; this.waiting = []; this.acks = {}; this.out = Promise.resolve(); this.in = Promise.resolve(); this.ev = null; this.away = false; this.synced = 0; this.leaving = false; this.ready = false; this.again = 0; }
  get guest() { return this.on && !this.host; }
  get others() { return [...this.who.values()].filter(p => p.id !== this.id); }

  // ---- the line to the others
  connect(q) {
    return new Promise((yes, no) => {
      const u = new URL(this.url); for (const k in q) if (q[k] != null) u.searchParams.set(k, q[k]); u.searchParams.set("v", this.version); let ws, done = false; try { ws = new WebSocket(u); } catch { return no("line"); }
      ws.binaryType = "arraybuffer"; const late = setTimeout(() => { if (!done) { done = true; ws.close(); no("line"); } }, 12000);
      ws.onmessage = e => {
        if (done === "in") return this.ws === ws && this.hear(e.data); if (typeof e.data !== "string" || !e.data.startsWith("0:")) return; const m = JSON.parse(e.data.slice(2)); clearTimeout(late);
        if (m.t === "in") { done = "in"; const old = this.ws; this.ws = ws; if (old && old !== ws) old.close(); yes(m); } else { done = true; ws.close(); m.t === "look" ? yes(m) : no(m.why || "line"); }
      };
      ws.onclose = ws.onerror = () => { clearTimeout(late); if (!done) { done = true; no("line"); } else if (done === "in" && this.ws === ws) this.dropped(); };
    });
  }
  look(code) { return this.connect({ code, look: 1 }); }
  async open(name, town) { if (this.on) this.leave(); this.leaving = false; const m = await this.connect({ host: 1, name, tiles: N, town }); this.begin(m, true); this.key = m.key; this.ready = true; this.hold(); return m; }
  async join(code, name) { if (this.on) this.leave(); this.leaving = false; const m = await this.connect({ code, name }); if (m.tiles !== N) { this.leaving = true; this.ws.close(); this.off(); throw "size"; } this.begin(m, false); return m; }
  begin(m, host) { this.on = true; this.host = host; this.id = m.id; this.code = m.code; this.away = false; this.who = new Map(m.who.map(([id, name]) => [id, { id, name: String(name).slice(0, 18) }])); this.ui.people(); }
  leave() { this.leaving = true; const w = this.ws; this.off(); if (w) w.close(); }
  turnOut(id) { if (this.host && id !== 1) this.raw(new Uint8Array([33, id])); }
  // the line went dead: the host takes his own room up again, a friend comes back in with the code
  async dropped() {
    if (this.leaving || !this.on) return; this.away = true; this.ws = null; this.ui.people(); const host = this.host, name = this.who.get(this.id)?.name, code = this.code, key = this.key;
    for (const wait of [1, 2, 4, 8, 15, 20, 20]) {
      await new Promise(r => setTimeout(r, wait * 1000)); if (!this.on || this.code !== code) return;
      try { const m = await this.connect(host ? { host: 1, code, key, name } : { code, name }); if (!this.on || this.code !== code) return this.ws?.close(); if (!host) this.waiting = []; this.begin(m, host); if (host) this.sendTown(0); else this.ready = false; return; } catch (e) { if (e === "code" || e === "version") break; }
    }
    if (this.on && this.code === code) { this.off(); this.ui.lost(host ? "line" : "gone"); }
  }
  raw(d) { if (this.ws?.readyState === 1) this.ws.send(d); }
  // everything the host sends keeps its order, though a whole town takes a moment to be packed
  post(to, o) { const t = to + JSON.stringify(o); if (this.host) this.out = this.out.then(() => this.raw(t)).catch(() => {}); else this.raw(t); }
  toOne(id, o) { const t = "#" + String.fromCharCode(id) + JSON.stringify(o); this.out = this.out.then(() => this.raw(t)).catch(() => {}); }
  sendTown(to, extra = {}) {
    const sim = this.ui.sim(), s = sim.save(), more = {}, saved = new Set(Object.keys(s)), b = {}; for (const k in sim) if (!saved.has(k) && small(sim[k])) more[k] = sim[k]; const bare = Object.keys(s).filter(k => s[k] === undefined);
    if (s.b[0]) { const had = new Set(Object.keys(s.b[0])); for (const o of sim.b) { const m = {}; for (const k in o) if (!had.has(k) && small(o[k]) && k !== "draftKind" && k !== "sheets") m[k] = o[k]; b[o.id] = m; } }
    const text = JSON.stringify({ town: { ...s, folk: this.ui.folk().save() }, more, b, bare, acks: this.acks, clock: this.ui.clock(), ...extra });
    this.out = this.out.then(async () => { const z = await pack(text), d = new Uint8Array(z.length + (to ? 2 : 1)); if (to) { d[0] = 35; d[1] = to; d.set(z, 2); } else { d[0] = 42; d.set(z, 1); } this.raw(d); }).catch(() => {});
  }
  hear(d) {
    if (typeof d !== "string") { this.in = this.in.then(() => this.town(new Uint8Array(d, 1))).catch(e => console.warn("co-op", e)); return; }
    const c = d.indexOf(":"), from = +d.slice(0, c); let m; try { m = JSON.parse(d.slice(c + 1)); } catch { return; } this.in = this.in.then(() => from ? this.told(from, clean(m)) : this.relay(m)).catch(e => console.warn("co-op", e));
  }
  relay(m) {
    if (m.t === "came") { this.who.set(m.id, { id: m.id, name: String(m.name).slice(0, 18) }); if (m.id === 1) { this.away = false; if (this.guest) for (const w of this.waiting) this.post(">", { k: "do", ...w }); }      // (what was done while the host's line was down is told him now; he skips what he has had already)
      if (this.host) { this.acks[m.id] = 0; this.sendTown(m.id); } this.ui.people(m.id, true); }
    else if (m.t === "went") { const p = this.who.get(m.id); this.who.delete(m.id); delete this.acks[m.id]; this.ui.people(m.id, false, p); }
    else if (m.t === "away") { this.away = true; this.ui.people(); }
    else if (m.t === "shut") { this.leave(); this.ui.lost(m.why); }
  }
  told(from, m) {
    const p = this.who.get(from); if (!p) return; if (m.k === "at") { Object.assign(p, { x: +m.x || 0, z: +m.z || 0, has: m.h ? String(m.h).slice(0, 40) : "", when: performance.now() }); return; }
    if (m.k === "say") return this.ui.says(p, String(m.s).slice(0, 160));
    if (this.host) {
      if (m.k === "do") { const n = +m.n || 0; if (n <= (this.acks[from] || 0)) return; this.acks[from] = n; const ok = this.play(m.f, m.a, from); if (ok) for (const q of this.others) if (q.id !== from) this.toOne(q.id, { k: "do", f: m.f, a: m.a, by: from }); if (!ok) this.sync(from); }
      else if (m.k === "sync") this.sync(from); else if (m.k === "speed" || m.k === "next") this.ui.asked(p, m.k, +m.v || 0);
    } else if (from === 1) { if (m.k === "do") { if (this.ready && !this.play(m.f, m.a, +m.by || 1)) this.needSync(); } else if (m.k === "ack") this.waiting = this.waiting.filter(w => w.n > m.n); else if (m.k === "clock" && this.ready) this.ui.tookClock(m); }
  }
  // somebody's copy has come apart from the host's: the town as it stands is sent to him, at most once a second or so
  sync(id) { const p = this.who.get(id); if (!p || p.sync) return; p.sync = 1; setTimeout(() => { p.sync = 0; if (this.on && this.host && this.who.has(id)) this.sendTown(id); }, 700); }
  needSync() { const t = performance.now(); if (t - this.synced < 1500) return; this.synced = t; this.post(">", { k: "sync" }); }

  // ---- a building goes over the line as the square it stands on, a person by number
  enc(v) { const s = this.ui.sim(); return v === undefined ? { $u: 1 } : real(v) && s.b.includes(v) ? { $b: [v.i, v.j] } : v && typeof v === "object" && v.id && v.n && "h" in v ? { $p: v.id } : v; }
  dec(v) { const s = this.ui.sim(); if (v?.$u) return undefined; if (v?.$b) { const o = s.at(v.$b[0], v.$b[1]); if (!o) throw "gone"; return o; } if (v?.$p) { const p = this.ui.folk().by.get(v.$p); if (!p) throw "gone"; return p; } return v; }

  // ---- doing things together
  // the town's methods are wrapped, once for each town: what a player does himself is sent on when it comes off
  hold() {
    const s = this.ui.sim(), f = this.ui.folk(), me = this; if (!this.on || !s) return;
    const wrap = (o, m, name) => { const was = o[m]; if (typeof was !== "function" || was.co) return; o[m] = function (...a) { if (!me.on || me.depth) return was.apply(this, a); const sent = a.map(x => me.enc(x)); me.depth++; let r; try { r = was.apply(this, a); } finally { me.depth--; } if (r || m === "assign") me.sent(name, sent); return r;      // (a house can be tied to a place though nobody in it is free to go yet)
      }; o[m].co = 1; };
    const inside = (o, m) => { const was = o[m]; if (typeof was !== "function" || was.co) return; o[m] = function (...a) { me.depth++; try { return was.apply(this, a); } finally { me.depth--; } }; o[m].co = 1; };
    for (const m of METHODS) wrap(s, m, m); for (const m of ["step", "labour"]) inside(s, m); for (const m of ["assign", "place"]) wrap(f, m, "folk." + m); inside(f, "turn");
    if (!s.on.co) { const was = s.on; s.on = (k, d) => { if (me.on && me.ev) me.ev.push([k, me.show(d)]); if (me.far && k === "broke") return; return was(k, d); }; s.on.co = 1; }
  }
  // what an event was about, plain enough to send
  show(d) { if (!real(d)) return d === undefined ? null : JSON.parse(JSON.stringify(d)); const o = {}; for (const k in d) if (small(d[k])) o[k] = d[k]; return { $e: o }; }
  // the other things a player can do, by name
  act(name, ...a) {
    const f = this.ui.acts[name]; if (!this.on || this.depth) return f(...a); this.depth++; let r; try { r = f(...a); } finally { this.depth--; } if (r) this.sent(name, a.map(x => this.enc(x))); return r;
  }
  sent(f, a) { if (this.host) this.post("*", { k: "do", f, a, by: 1 }); else { const w = { n: ++this.n, f, a }; this.waiting.push(w); if (this.waiting.length > 4000) this.waiting.shift(); this.post(">", { k: "do", ...w }); } }
  // is this something a player could have done: buildings that stand in the town, plans that are plans, numbers that are numbers
  fair(f, x) {
    const s = this.ui.sim(), B = v => s.b.includes(v), P = v => this.ui.folk().by.get(v?.id) === v && !!v, I = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, T = (i, j) => I(i, 0, N - 1) && I(j, 0, N - 1), At = v => Array.isArray(v) && v.length === 2 && T(...v), none = v => v === null || v === undefined;
    switch (f) {
      case "put": return Object.hasOwn(KINDS, x[0]) && T(x[1], x[2]) && I(x[3] ?? 0, 0, 3) && !x[4] && (none(x[5]) || goodPlan(x[5]));
      case "clear": case "plant": case "pave": case "gate": case "ungate": return T(x[0], x[1]);
      case "sweep": case "addField": case "untie": return B(x[0]);
      case "link": return At(x[0]) && At(x[1]);
      case "construct": return B(x[0]) && Object.hasOwn(KINDS, x[1]) && goodPlan(x[2]);
      case "takeGround": return B(x[0]) && I(x[1], 0, 2);
      case "copyLook": return B(x[1]) && (B(x[0]) || !!x[0] && Object.hasOwn(KINDS, x[0].kind) && (none(x[0].plan) || goodPlan(x[0].plan)) && ["wall", "roof", "trim", "front", "hand"].every(k => none(x[0].look?.[k]) || goodLook(k, x[0].look[k])));
      case "alter": return B(x[0]) && (x[1] === "name" ? typeof x[2] === "string" : x[1] === "plan" ? goodPlan(x[2]) : x[1] === "extra" ? Object.hasOwn(EXTRAS, x[2]) : x[1] === "extend" || x[1] === "turn" || ["wall", "roof", "trim", "front", "hand"].includes(x[1]) && goodLook(x[1], x[2]));
      case "buyWork": return Object.hasOwn(WORKS, x[0]);
      case "recruit": return I(x[0], -1e5, 1e5);
      case "line": case "village": return I(x[0], 0, 40);
      case "promise": return I(x[0], -1, (s.vote?.offer?.length || 0) - 1);
      case "folk.assign": return B(x[0]) && B(x[1]);
      case "folk.place": return P(x[0]) && (none(x[1]) || B(x[1]));
      case "letgo": return P(x[0]);
      case "unlay": return !!x[0] && Array.isArray(x[0].tiles) && Array.isArray(x[0].links) && x[0].tiles.length <= N * 4 && x[0].tiles.every(At);
      default: return true;
    }
  }
  play(f, a, by, quiet) {
    const s = this.ui.sim(); if (!Array.isArray(a) || a.length > 8) return false; const had = SUMS.map(k => s[k]); this.depth++; this.far = true;
    try {
      const x = a.map(v => this.dec(v)); let r; if (!this.fair(f, x)) return false;
      if (METHODS.includes(f)) { if (f === "put") { x[3] = (x[3] | 0) & 3; x[4] = false; } if (f === "pave" || f === "gate") x.length = Math.min(x.length, f === "pave" ? 3 : 2); r = s[f](...x); }
      else if (f === "folk.assign" || f === "folk.place") r = this.ui.folk()[f.slice(5)](...x); else if (Object.hasOwn(this.ui.acts, f)) r = this.ui.acts[f](...x); else return false;
      if (f === "folk.assign") r = true; if (r && !quiet) this.ui.did(f, this.who.get(by), x, r); return !!r;
    } catch (e) { if (e !== "gone") console.warn("co-op", f, e); return false; } finally { this.depth--; this.far = false; SUMS.forEach((k, i) => { if (Number.isFinite(had[i]) && !Number.isFinite(s[k])) s[k] = had[i]; }); }
  }

  // ---- the host's day, and everybody else's
  startDay() { if (this.on && this.host) this.ev = []; }
  endDay() { if (!this.ev) return; const ev = this.ev; this.ev = null; if (this.others.length) this.sendTown(0, { dawn: 1, ev }); }
  async town(bytes) {
    if (this.host) return; const d = clean(JSON.parse(await unpack(bytes))), t = read(JSON.stringify({ game: "1683", v: 1, town: d.town }), KINDS, true); if (!this.on || t.grid.length !== N * N) return;
    this.waiting = this.waiting.filter(w => w.n > (+d.acks?.[this.id] || 0)); const first = !this.ready; if (first) this.waiting = [];
    const t0 = performance.now(); this.ui.took(t, d, first); this.took = Math.round(performance.now() - t0); this.ready = true; this.hold(); for (const w of this.waiting) this.play(w.f, w.a, this.id, true);
  }
  // the host's town laid over this one, building by building, so that what is open on the screen stays open
  absorb(sim, t, d) {
    const mine = {}; for (const k of MINE) mine[k] = sim[k]; const fresh = Sim.load(t), old = new Map(sim.b.map(o => [o.id, o]));
    for (const k of new Set([...Object.keys(t), ...Object.keys(d.town || {})])) if (typeof sim[k] !== "function" && !["b", "grid", "trees", "v", "diag", "gates", "paved", "folk", "tiles"].includes(k)) sim[k] = fresh[k];      // (what has ended with the host has ended here)
    for (const k of ["season", "rank"]) sim[k] = fresh[k];
    sim.b = fresh.b.map(n => { const o = old.get(n.id); if (!o || o.i !== n.i || o.j !== n.j || o.kind !== n.kind) return n; for (const k in o) if (o[k] === undefined || !(k in n)) if (k in SAVED || k in d.b?.[n.id]) delete o[k]; return Object.assign(o, n); });
    sim.grid.set(fresh.grid); sim.trees.set(fresh.trees); sim.diag = fresh.diag; sim.gates = fresh.gates; sim.paved = fresh.paved; sim.reverge(); sim.survey();
    for (const k of Array.isArray(d.bare) ? d.bare : []) if (typeof sim[k] !== "function") delete sim[k];
    for (const k in d.more || {}) if (k !== "dirty" && typeof sim[k] !== "function") sim[k] = d.more[k]; for (const o of sim.b) Object.assign(o, d.b?.[o.id]); Object.assign(sim, mine); sim.dirty = true;
  }
  seen(e) { return e?.$e ? (q => q || e.$e)(this.ui.sim().b.find(o => o.id === e.$e.id)) : e === null ? undefined : e; }
  tick(dt) {        // the host's clock goes round twice a second
    if (!this.on || !this.host || this.others.length === 0) return; const c = this.ui.clock(), key = `${c.speed}|${c.held}|${c.rush > 0}`; this.tk = (this.tk || 0) - dt; if (this.tk > 0 && key === this.ck) return; this.tk = 0.5; this.ck = key; this.post("*", { k: "clock", ...c }); for (const p of this.others) if (this.acks[p.id] !== p.told) { p.told = this.acks[p.id]; this.toOne(p.id, { k: "ack", n: p.told }); }
  }
}
const SAVED = Object.fromEntries("graves fields purse bought fill look plan wings hire till robbed casing caught sends shaken chalk fire rise riseN hi of sweep sweepN born ext tier level out lost want made inc foul hands".split(" ").map(k => [k, 1]));
