// Crokinole online: pairs players, referees every shot with the same rules file the page uses, and keeps ratings.
//   node crokinole.cjs      CROK_PORT (47840), CROK_HOST (127.0.0.1), CROK_DATA (./crok-data), CROK_SAMEIP=1 rates two players on one address (tests)
// It keeps, per player: a scrambled form of the key their browser made, the name they typed, their rating and their win, loss and draw counts.
// Internet addresses are held in memory only, to limit connections and to leave matches between two players on one address unrated.
// Chat and reactions are passed on to the two players and anyone watching, and are never written down: only how many were sent each day.
// For the studio's admin page it also keeps counts by day (matches, players, chat lines) and the results of the last 60 matches,
// read at /crok/stats with the key in <data>/stats.key (no key file, no such page).
"use strict";
const http = require("node:http"), crypto = require("node:crypto"), fs = require("node:fs"), path = require("node:path");
const RULES = require(fs.existsSync(path.join(__dirname, "rules.js")) ? "./rules.js" : "../rules.js");
const PORT = +process.env.CROK_PORT || 47840, HOST = process.env.CROK_HOST || "127.0.0.1", DATA = process.env.CROK_DATA || path.join(__dirname, "crok-data");
const SAMEIP = process.env.CROK_SAMEIP === "1";
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11", ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ORIGINS = /^(https:\/\/deadlydog3000\.github\.io|crok:\/\/game|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/;      // the website, the desktop app, and local testing
const PER_IP = 8, SOCKS = 800, ROOMS = 400, MSG = 2048, SHOT_MS = +process.env.CROK_SHOT || 60e3, GRACE_MS = +process.env.CROK_GRACE || 60e3, ROUND_MS = +process.env.CROK_ROUND || 7e3, MIX_MS = +process.env.CROK_MIX || 20e3, IDLE_ROOM_MS = 15 * 60e3, COLOURS = ["Red", "Black"];
let socks = 0;
const byIp = new Map(), rooms = new Map(), live = new Map(), queue = [];      // live: player id -> connection

// ---------- one WebSocket line (text frames only) ----------
class Sock {
  constructor(s) {
    this.s = s; this.buf = Buffer.alloc(0); this.parts = []; this.len = 0; this.dead = false; this.beat = Date.now(); this.onmsg = this.onend = () => {};
    s.setNoDelay(true); s.on("data", d => { try { this.take(d); } catch { this.end(); } }); s.on("error", () => this.end()); s.on("end", () => this.end()); s.on("close", () => this.end());
  }
  take(d) {
    if (this.dead) return; this.beat = Date.now(); this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; if (this.buf.length > MSG * 4) return this.end();
    for (;;) {
      const b = this.buf; if (b.length < 2) return; const fin = b[0] & 128, op = b[0] & 15, masked = b[1] & 128; let n = b[1] & 127, at = 2; if (!masked || b[0] & 112) return this.end();
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); at = 4; } else if (n === 127) return this.end();
      if (n > MSG || this.len + n > MSG || op > 7 && (n > 125 || !fin)) return this.end(); if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4), p = Buffer.from(b.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= mask[i & 3]; this.buf = b.subarray(at + 4 + n);
      if (op === 8) return this.end(); if (op === 9) { this.frame(10, p); continue; } if (op === 10) continue; if (op === 2) return this.end();
      this.parts.push(p); this.len += n; if (this.parts.length > 8) return this.end(); if (!fin) continue;
      const m = this.parts.length === 1 ? p : Buffer.concat(this.parts); this.parts = []; this.len = 0; this.onmsg(m.toString("utf8")); if (this.dead) return;
    }
  }
  frame(op, p) {
    if (this.dead) return; if (this.s.writableLength > 1 << 20) return this.end(); const n = p.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126) { h[0] = 128 | op; if (n < 65536) { h[1] = 126; h.writeUInt16BE(n, 2); } else { h[1] = 127; h.writeUInt32BE(0, 2); h.writeUInt32BE(n, 6); } } this.s.write(h); this.s.write(p);
  }
  say(o) { this.frame(1, Buffer.from(JSON.stringify(o))); }
  end() { if (this.dead) return; this.dead = true; this.s.end(); setTimeout(() => this.s.destroy(), 2000).unref(); this.onend(); }
}
// one household is one address; with the long kind of address, that is its first half
const net = a => { if (!a.includes(":") || a.includes(".")) return a; const [h, t] = a.split("::"), l = h ? h.split(":") : [], e = t ? t.split(":") : [], full = a.includes("::") ? [...l, ...Array(Math.max(0, 8 - l.length - e.length)).fill("0"), ...e] : l; return full.slice(0, 4).map(x => parseInt(x, 16) || 0).join(":"); };
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>&"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

// ---------- ratings on disk ----------
fs.mkdirSync(DATA, { recursive: true });
const FILE = path.join(DATA, "ratings.json");
let players = {};      // id -> {name, r, w, l, d, seen}
try { players = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
let dirty = false;
const save = () => { if (!dirty) return; dirty = false; try { fs.writeFileSync(FILE + ".tmp", JSON.stringify(players)); fs.renameSync(FILE + ".tmp", FILE); } catch (e) { console.error("save failed", e.message); dirty = true; } };
setInterval(save, 5000).unref();
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => { save(); saveStats(); saveFolk(); process.exit(0); });
const START = 100, FLOOR = 1; // everyone starts at 100 Elo; a rating never drops below 1
const record = id => players[id] || { name: "", r: START, w: 0, l: 0, d: 0, seen: 0 };
// the country a player says they are from: two capital letters, shown as a flag beside their name
const flagOf = v => typeof v === "string" && /^[A-Z]{2}$/.test(v) ? v : "";
const card = (id, name) => { const p = record(id); return { id, name: name || p.name || "Player", r: p.r, w: p.w, l: p.l, d: p.d, lg: p.lg || 0, tp: p.wk === week() ? p.tp || 0 : 0, mv: p.mv || 0 }; };
// ---------- weekly leagues ----------
// Seven leagues, Wood up to Ruby. A rated win earns 10 trophies and a draw 3; the week ends on Monday at 00:00 UTC, when the
// top three of each league (who earned any) move up one, and anyone above Wood who earned none moves down one.
const NLEAGUES = 7, UP = 3, WIN_TP = 10, DRAW_TP = 3, WEEK_MS = +process.env.CROK_WEEK || 7 * 864e5, WEEK_OFF = process.env.CROK_WEEK ? 0 : 3 * 864e5;
const week = () => Math.floor((Date.now() + WEEK_OFF) / WEEK_MS), weekEnd = () => (week() + 1) * WEEK_MS - WEEK_OFF;
const LFILE = path.join(DATA, "league.json");
let lwk = 0; try { lwk = JSON.parse(fs.readFileSync(LFILE, "utf8")).wk | 0; } catch {}
function roll() {
  const wk = week(); if (lwk === wk) return;
  if (lwk) {
    const by = Array.from({ length: NLEAGUES }, () => []);
    for (const p of Object.values(players)) { const got = p.wk === lwk ? p.tp || 0 : 0; p.mv = 0; if (got > 0) by[p.lg || 0].push(p); else if ((p.lg || 0) > 0) { p.lg--; p.mv = -1; } }
    by.forEach((list, k) => { if (k < NLEAGUES - 1) list.sort((a, b) => b.tp - a.tp || b.r - a.r).slice(0, UP).forEach(p => { p.lg = k + 1; p.mv = 1; }); });
    dirty = true;
  }
  lwk = wk; try { fs.writeFileSync(LFILE, JSON.stringify({ wk })); } catch (e) { console.error("league save failed", e.message); }
}
function trophies(p, n) { const wk = week(); if (p.wk !== wk) { p.wk = wk; p.tp = 0; } p.tp += n; if (!p.lg) p.lg = 0; }
function leagueBody(k) {
  roll(); const wk = week(), rows = Object.values(players).filter(p => (p.lg || 0) === k && p.wk === wk && p.tp > 0).sort((a, b) => b.tp - a.tp || b.r - a.r);
  return JSON.stringify({ league: k, ends: weekEnd() - Date.now(), up: k < NLEAGUES - 1 ? UP : 0, players: rows.length, rows: rows.slice(0, 50).map(p => ({ name: p.name || "Player", cc: p.cc || "", tp: p.tp, r: p.r })) });
}
const elo = (mine, theirs, score, games) => Math.round(mine + (games < 10 ? 48 : 32) * (score - 1 / (1 + Math.pow(10, (theirs - mine) / 400))));
// ---------- counts for the studio's admin page: by UTC day, and the last matches' results ----------
const SFILE = path.join(DATA, "stats.json"), KEYFILE = path.join(DATA, "stats.key");
let stats = { since: "", days: {}, ids: { d: "", list: [] }, recent: [] };
try { const j = JSON.parse(fs.readFileSync(SFILE, "utf8")); if (j && j.days) stats = Object.assign(stats, j); } catch {}
let sdirty = false; const today = () => new Date().toISOString().slice(0, 10);
const saveStats = () => { if (!sdirty) return; sdirty = false; try { fs.writeFileSync(SFILE + ".tmp", JSON.stringify(stats)); fs.renameSync(SFILE + ".tmp", SFILE); } catch (e) { console.error("stats save failed", e.message); } };
setInterval(saveStats, 15000).unref();
function day() {
  const d = today(); if (!stats.since) stats.since = d;
  if (stats.ids.d !== d) stats.ids = { d, list: [] };
  if (!stats.days[d]) { stats.days[d] = { p: 0, m: 0, rated: 0, classic: 0, rounds: 0, chat: 0, react: 0, peak: 0, secs: 0, play: 0 }; const ks = Object.keys(stats.days).sort(); while (ks.length > 400) delete stats.days[ks.shift()]; }
  sdirty = true; return stats.days[d];
}
const bump = (k, n) => { day()[k] += n === undefined ? 1 : n; };
// The admin numbers leave out the studio's own browsers (they say so in hello) and count one address as one person,
// so the owner's play, and one person playing both sides, never show up as players or matches.
const seenIp = { d: "", by: new Map() };      // today's addresses, in memory only
const counted = () => { const ips = new Set(); for (const c of live.values()) if (!c.own) ips.add(c.ip); return ips.size; };
const skipRoom = r => r.skip || (!SAMEIP && r.ips[0] === r.ips[1]);
function met(c) {
  if (c.own) return;
  const D = day(); if (seenIp.d !== stats.ids.d) { seenIp.d = stats.ids.d; seenIp.by.clear(); }
  const first = seenIp.by.get(c.ip); if (SAMEIP || !first || first === c.id) { if (!first) seenIp.by.set(c.ip, c.id); if (!stats.ids.list.includes(c.id)) { stats.ids.list.push(c.id); D.p = stats.ids.list.length; } }
  const n = counted(); if (n > D.peak) D.peak = n;
}
function statsBody() {
  const all = Object.values(players).filter(p => !p.own), played = all.filter(p => p.w + p.l + p.d > 0).sort((a, b) => b.r - a.r), now = Date.now(), gl = [];
  for (const r of rooms.values()) if (r.p[1] && !r.over && !skipRoom(r)) gl.push({ names: r.names, ratings: r.p.map(id => record(id).r), mode: r.G.mode, round: r.G.round, pts: r.G.pts, watching: r.w.size, rated: r.rated, mins: Math.round((now - r.made) / 60000) });
  const ks = Object.keys(stats.days).sort().slice(-120);
  return JSON.stringify({ at: now, since: stats.since, online: counted(), queue: queue.filter(c => !c.own).length, watching: [...rooms.values()].reduce((n, r) => n + [...r.w].filter(c => !c.own).length, 0), games: gl, rated: played.length,
    seen7: all.filter(p => now - p.seen < 7 * 864e5).length, matches: Object.values(stats.days).reduce((n, d) => n + d.m, 0),
    days: ks.map(d => Object.assign({ d }, stats.days[d])), recent: stats.recent.slice(-60).reverse(), top: played.slice(0, 20).map(p => ({ name: p.name || "Player", r: p.r, w: p.w, l: p.l, d: p.d, seen: p.seen })) });
}
let top = { at: 0, body: "" };
function topList() {
  const now = Date.now(); if (now - top.at < 5000) return top.body;
  const all = Object.values(players).filter(p => p.w + p.l + p.d > 0).sort((a, b) => b.r - a.r);
  top = { at: now, body: JSON.stringify({ players: all.length, online: live.size, top: all.slice(0, 50).map(p => ({ name: p.name || "Player", cc: p.cc || "", r: p.r, w: p.w, l: p.l, d: p.d })) }) };
  return top.body;
}

// ---------- matches ----------
const newCode = () => { for (;;) { const c = Array.from(crypto.randomBytes(4), b => ABC[b % ABC.length]).join(""); if (!rooms.has(c)) return c; } };
const left = r => Math.max(0, r.due - Date.now());
const view = (r, seat) => ({ t: "match", code: r.code, seat, names: r.names, flags: r.flags, ratings: r.p.map(id => id ? record(id).r : 0), leagues: r.p.map(id => id ? record(id).lg || 0 : 0), rated: r.rated, friendly: !!r.friendly, pal: seat >= 0 && !!r.p[1] && !!folk[r.p[seat]] && folk[r.p[seat]].f.includes(r.p[1 - seat]), here: r.c.map(c => !!c), left: left(r), away: r.gdue.map((d, i) => r.c[i] ? 0 : Math.max(0, d - Date.now())), state: RULES.snap(r.G), result: r.result || null });
const tell = (r, o) => { for (const c of r.c) if (c) c.k.say(o); for (const c of r.w) c.k.say(o); };
const tellAll = r => { r.c.forEach((c, i) => { if (c) c.k.say(view(r, i)); }); for (const c of r.w) c.k.say(view(r, -1)); };
function clock(r) {
  clearTimeout(r.timer); r.timer = null; r.due = 0; if (r.over || !r.p[1]) return;
  if (r.G.phase === "aim") { r.due = Date.now() + SHOT_MS; r.timer = setTimeout(() => timeUp(r), SHOT_MS); }
  else if (r.G.phase === "roundEnd") { r.due = Date.now() + ROUND_MS; r.timer = setTimeout(() => { RULES.nextRoundState(r.G); r.G.n++; clock(r); tell(r, { t: "state", left: left(r), state: RULES.snap(r.G) }); }, ROUND_MS); }
}
function timeUp(r) {
  const G = r.G, s = G.turn; if (r.over || G.phase !== "aim") return;
  r.slow[s]++; if (r.slow[s] >= 3) return finishMatch(r, 1 - s, COLOURS[s] + " ran out of time three times and forfeits the match.");
  G.left[s]--; G.n++; G.note = COLOURS[s] + " ran out of time and loses a disc.";
  if (G.left[0] + G.left[1] === 0) RULES.closeRound(G); else G.turn = G.left[1 - s] > 0 ? 1 - s : s;
  after(r, { t: "state", state: RULES.snap(G) });
}
function after(r, msg) {
  if (r.G.phase === "matchEnd") { const p = r.G.pts; return finishMatch(r, p[0] === p[1] ? -1 : p[0] > p[1] ? 0 : 1, "", msg); }
  clock(r); msg.left = left(r); tell(r, msg);
}
// winner: a seat, or -1 for a draw. A match that barely began ends without touching ratings.
function finishMatch(r, winner, why, msg) {
  if (r.over) return; r.over = true; clearTimeout(r.timer); r.due = 0; r.again = [false, false];
  const G = r.G, begun = G.round > 1 || G.n >= 2;
  if (G.phase !== "matchEnd") { G.phase = "matchEnd"; G.n++; if (why) G.note = why; if (!G.hist.length || G.hist.length < G.round) G.hist.push([RULES.score(G, 0), RULES.score(G, 1)]); }
  const res = { winner, why: why || "", rated: r.rated && begun, change: [null, null] };
  if (res.rated) {
    const a = record(r.p[0]), b = record(r.p[1]), ra = a.r, rb = b.r, sa = winner === 0 ? 1 : winner === 1 ? 0 : 0.5;
    a.r = Math.max(FLOOR, elo(ra, rb, sa, a.w + a.l + a.d)); b.r = Math.max(FLOOR, elo(rb, ra, 1 - sa, b.w + b.l + b.d));
    if (sa === 1) { a.w++; b.l++; } else if (sa === 0) { a.l++; b.w++; } else { a.d++; b.d++; }
    a.name = r.names[0]; b.name = r.names[1]; if (r.flags[0]) a.cc = r.flags[0]; if (r.flags[1]) b.cc = r.flags[1]; if (r.c[0] && r.c[0].own) a.own = true; if (r.c[1] && r.c[1].own) b.own = true; a.seen = b.seen = Date.now(); players[r.p[0]] = a; players[r.p[1]] = b; dirty = true; top.at = 0;
    roll(); if (sa === 1) trophies(a, WIN_TP); else if (sa === 0) trophies(b, WIN_TP); else { trophies(a, DRAW_TP); trophies(b, DRAW_TP); }
    res.change = [[ra, a.r], [rb, b.r]]; res.tp = [sa === 1 ? WIN_TP : sa === 0 ? 0 : DRAW_TP, sa === 0 ? WIN_TP : sa === 1 ? 0 : DRAW_TP];
  }
  r.result = res;
  if (begun && !skipRoom(r)) {
    const D = day(), secs = Math.round((Date.now() - r.made) / 1000); D.m++; if (res.rated) D.rated++; D[G.mode === "classic" ? "classic" : "rounds"]++; D.secs += secs;
    stats.recent.push({ at: Date.now(), names: r.names.slice(), pts: G.pts.slice(), mode: G.mode, rounds: G.hist.length, winner, why: why || "", rated: res.rated, change: res.change, secs }); if (stats.recent.length > 60) stats.recent.shift();
  }
  if (msg) tell(r, Object.assign(msg, { left: 0 }));
  const end = { t: "end", result: res, ratings: r.p.map(id => record(id).r), state: RULES.snap(G) };
  r.c.forEach(c => { if (c) { c.k.say(end); c.k.say({ t: "you", me: card(c.id, c.name), online: live.size }); } }); for (const c of r.w) c.k.say(end);
  if (!r.c[0] || !r.c[1]) closeRoom(r);
}
function closeRoom(r, why) {
  if (rooms.get(r.code) !== r) return; rooms.delete(r.code); clearTimeout(r.timer); r.grace.forEach(t => clearTimeout(t));
  r.c.forEach(c => { if (c) { c.room = null; if (why) c.k.say({ t: "closed", why }); } });
  for (const c of r.w) { c.watch = null; c.k.say({ t: "closed", why: "That match is over." }); } r.w.clear();
}
function makeRoom(c) {
  if (rooms.size >= ROOMS) return c.k.say({ t: "no", why: "The server is full. Try again in a few minutes." });
  const r = { code: newCode(), p: [c.id, ""], names: [c.name, ""], flags: [c.cc || "", ""], ips: [c.ip, ""], c: [c, null], G: RULES.freshMatch(1, 0, c.kind, c.board), rated: false, w: new Set(), over: false, slow: [0, 0], again: [false, false], grace: [null, null], gdue: [0, 0], timer: null, due: 0, result: null, made: Date.now() };
  rooms.set(r.code, r); c.room = r; return r;
}
function seat(r, c) {
  r.p[1] = c.id; r.names[1] = c.name; r.flags[1] = c.cc || ""; r.ips[1] = c.ip; r.c[1] = c; c.room = r; r.rated = !r.friendly && (SAMEIP || r.ips[0] !== r.ips[1]); r.skip = !!(r.c[0] && r.c[0].own) || !!c.own; r.made = Date.now();
  clock(r); tellAll(r);
}
// Quick play: two waiting players are paired once their ratings are close enough. The longer one of them has waited,
// the wider "close enough" gets, so a thin queue still makes a match within about a minute.
function pair() {
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].k.dead || queue[i].room) queue.splice(i, 1);
  const now = Date.now(), reach = c => 100 + (now - c.since) / 1000 * 25;
  for (;;) {
    let best = null, gap = Infinity;
    for (let i = 0; i < queue.length; i++) for (let j = i + 1; j < queue.length; j++) {
      const a = queue[i], b = queue[j], d = Math.abs(record(a.id).r - record(b.id).r);
      // the same scoring is preferred; after 20 s of waiting either will do, and the one who waited longer gets theirs
      const other = a.kind !== b.kind; if (other && now - Math.min(a.since, b.since) < MIX_MS) continue;
      const cost = d + (other ? 1000 : 0);
      if (d <= Math.max(reach(a), reach(b)) && cost < gap) { best = a.since <= b.since ? [a, b] : [b, a]; gap = cost; }
    }
    if (!best) return; queue.splice(queue.indexOf(best[0]), 1); queue.splice(queue.indexOf(best[1]), 1);
    const r = makeRoom(best[0]); if (!r) return; seat(r, best[1]);
  }
}
setInterval(pair, 2000).unref();
function games() {
  const out = []; for (const r of rooms.values()) { if (!r.p[1] || r.over) continue; out.push({ code: r.code, names: r.names, ratings: r.p.map(id => record(id).r), mode: r.G.mode, round: r.G.round, pts: r.G.pts, watching: r.w.size }); if (out.length >= 30) break; }
  return JSON.stringify({ games: out, online: live.size });
}
function leave(c, gone) {
  const q = queue.indexOf(c); if (q >= 0) queue.splice(q, 1);
  if (c.watch) { c.watch.w.delete(c); c.watch = null; }
  const r = c.room; if (!r) return; const i = r.c.indexOf(c); if (i < 0) { c.room = null; return; }
  if (!r.p[1] || r.over) { r.c[i] = null; c.room = null; tell(r, { t: "opp", here: false, gone: true }); return closeRoom(r); }
  if (gone) {       // the line dropped: hold the seat for a minute
    r.c[i] = null; c.room = null; r.gdue[i] = Date.now() + GRACE_MS; tell(r, { t: "opp", here: false, wait: GRACE_MS });
    r.grace[i] = setTimeout(() => finishMatch(r, 1 - i, COLOURS[i] + " left the match."), GRACE_MS);
  } else { finishMatch(r, 1 - i, COLOURS[i] + " left the match."); r.c[i] = null; c.room = null; tell(r, { t: "opp", here: false, gone: true }); closeRoom(r); }
}
function rejoin(c) {
  for (const r of rooms.values()) { const i = r.p.indexOf(c.id); if (i < 0 || r.over && !r.c[1 - i]) continue; clearTimeout(r.grace[i]); r.grace[i] = null; r.c[i] = c; c.room = r; c.k.say(view(r, i)); tell(r, { t: "opp", here: true, seat: i }); return true; }
  return false;
}
// ---------- friends ----------
// Kept by player id in friends.json: each player's name, their friends and who has asked to be one. A friend link carries the
// owner's id, so opening it makes the two friends at once; asking the player you just met needs their yes.
const FFILE = path.join(DATA, "friends.json"), FMAX = 60, ASKMAX = 30, INVITE_MS = 60e3;
let folk = {}, fdirty = false;      // id -> { n: name, f: [ids], a: [ids who asked] }
try { folk = JSON.parse(fs.readFileSync(FFILE, "utf8")); } catch {}
const saveFolk = () => { if (!fdirty) return; fdirty = false; try { fs.writeFileSync(FFILE + ".tmp", JSON.stringify(folk)); fs.renameSync(FFILE + ".tmp", FFILE); } catch (e) { console.error("friends save failed", e.message); fdirty = true; } };
setInterval(saveFolk, 5000).unref();
const isId = v => typeof v === "string" && /^[0-9a-f]{24}$/.test(v);
const known = id => !!(folk[id] || players[id] || live.get(id));
const mine = c => { const e = folk[c.id] || (folk[c.id] = { n: c.name, f: [], a: [] }); e.n = c.name; fdirty = true; return e; };
const nameOf = id => { const l = live.get(id); return l ? l.name : folk[id] && folk[id].n || players[id] && players[id].name || "Player"; };
function sayFriends(c) {
  const e = folk[c.id] || { f: [], a: [] };
  c.k.say({ t: "friends", list: e.f.map(id => { const l = live.get(id); return { id, name: nameOf(id), r: record(id).r, on: !!l, busy: !!(l && l.room && l.room.p[1] && !l.room.over) }; }), asks: e.a.map(id => ({ id, name: nameOf(id) })) });
}
const nudge = id => { const e = folk[id]; if (e) for (const f of e.f) { const l = live.get(f); if (l) sayFriends(l); } };      // tell my friends who are here that something about me changed
function befriend(a, b) { const A = folk[a], B = folk[b]; if (!A.f.includes(b)) A.f.push(b); if (!B.f.includes(a)) B.f.push(a); A.a = A.a.filter(x => x !== b); B.a = B.a.filter(x => x !== a); fdirty = true; }
function friendMsg(c, m, said) {
  const k = c.k, no = why => k.say({ t: "fno", why });
  if (m.t === "friends") { if (m.make === 1) mine(c); return sayFriends(c); }
  if (m.t === "friend") {
    const r = c.room, viaOpp = m.opp === 1, id = viaOpp ? (r && r.p[1] ? r.p[1 - r.c.indexOf(c)] : "") : m.id;
    if (!isId(id) || id === c.id || !known(id)) return no(viaOpp ? "There is nobody to add." : "That friend link did not work.");
    const me = mine(c), them = folk[id] || (folk[id] = { n: nameOf(id), f: [], a: [] });
    if (me.f.includes(id)) return sayFriends(c);
    if (me.f.length >= FMAX || them.f.length >= FMAX) return no("That friends list is full.");
    if (!viaOpp || me.a.includes(id)) { befriend(c.id, id); k.say({ t: "fyes", name: nameOf(id) }); const l = live.get(id); if (l) { l.k.say({ t: "fyes", name: c.name }); sayFriends(l); } return sayFriends(c); }
    if (!them.a.includes(c.id)) { if (them.a.length >= ASKMAX) them.a.shift(); them.a.push(c.id); fdirty = true; const l = live.get(id); if (l) { l.k.say({ t: "fask", name: c.name }); sayFriends(l); } }
    return k.say({ t: "fsent", name: nameOf(id) });
  }
  if (m.t === "unfriend") {      // also the way to turn a request down
    if (!isId(m.id) || !folk[c.id]) return; const me = folk[c.id], them = folk[m.id];
    me.f = me.f.filter(x => x !== m.id); me.a = me.a.filter(x => x !== m.id); if (them) them.f = them.f.filter(x => x !== c.id); fdirty = true;
    const l = live.get(m.id); if (l && them) sayFriends(l); return sayFriends(c);
  }
  if (m.t === "invite") {      // ask a friend who is here for a match
    if (c.room) return; const e = folk[c.id], l = isId(m.id) && live.get(m.id);
    if (!e || !e.f.includes(m.id)) return no("You can only invite your friends.");
    if (!l) return no(nameOf(m.id) + " is not online.");
    if (l.room) return no(nameOf(m.id) + " is in a match.");
    const now = Date.now(); if (c.inv && now - c.inv.at < 3000) return; c.inv = { to: m.id, mode: m.mode === "classic" ? "classic" : "rounds", board: m.board === "half" ? "half" : "quarter", at: now };
    l.k.say({ t: "invite", from: { id: c.id, name: c.name, r: record(c.id).r }, mode: c.inv.mode, board: c.inv.board, ms: INVITE_MS }); return k.say({ t: "invited", id: m.id, name: l.name, ms: INVITE_MS });
  }
  if (m.t === "uninvite") { const v = c.inv; c.inv = null; const l = v && live.get(v.to); if (l) l.k.say({ t: "uninvite", id: c.id }); return; }
  if (m.t === "accept" || m.t === "decline") {
    const l = isId(m.id) && live.get(m.id), v = l && l.inv; if (!v || v.to !== c.id) return m.t === "accept" ? no("That invitation is no longer open.") : undefined;
    l.inv = null;
    if (m.t === "decline") return l.k.say({ t: "declined", name: c.name });
    if (Date.now() - v.at > INVITE_MS || l.room || c.room) return no("That invitation is no longer open.");
    for (const x of [l, c]) { const q = queue.indexOf(x); if (q >= 0) queue.splice(q, 1); if (x.watch) { x.watch.w.delete(x); x.watch = null; } x.inv = null; met(x); }
    l.kind = v.mode; l.board = v.board; const r = makeRoom(l); l.board = "quarter"; if (!r) return; r.friendly = true; seat(r, c); nudge(l.id); nudge(c.id);
  }
}
const FRIEND_T = new Set(["friends", "friend", "unfriend", "invite", "uninvite", "accept", "decline"]);

// chat: a line of plain text to the other player (and anyone watching); the worst words are starred out
const FOUL = /\b(n[i1]gg(?:er|a)s?|f[a4]gg?(?:ot)?s?|retard(?:ed|s)?|k[i1]kes?|sp[i1]cs?|ch[i1]nks?|tr[a4]nn(?:y|ies)|cunts?|wh[o0]res?|sluts?|rap(?:e|ed|ist)|kys|kill (?:yo)?ur ?self)\b/gi;
const polite = t => t.replace(FOUL, w => "*".repeat(w.length));
const REACTS = 12;
const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null;

function serve(k, ip) {
  const c = { k, ip, id: "", name: "", room: null, watch: null, since: 0 }; let n = 0, from = Date.now(), said = [];
  k.onmsg = text => {
    const now = Date.now(); if (now - from > 5000) { n = 0; from = now; } if (++n > 40) return k.end();
    let m; try { m = JSON.parse(text); } catch { return k.end(); } if (!m || typeof m !== "object") return k.end();
    if (m.t === "ping") return k.say({ t: "pong" });
    if (m.t === "hello") {
      if (c.id || typeof m.key !== "string" || m.key.length < 20 || m.key.length > 80) return k.end();
      c.id = crypto.createHash("sha256").update("crokinole:" + m.key).digest("hex").slice(0, 24); c.name = clean(m.name, 16) || "Player " + (parseInt(c.id.slice(0, 4), 16) % 9000 + 1000);
      const old = live.get(c.id); if (old && old !== c) { old.id = ""; old.k.say({ t: "closed", why: "You opened the game somewhere else." }); old.k.end(); }
      c.cc = flagOf(m.cc); if (players[c.id] && c.cc && players[c.id].cc !== c.cc) { players[c.id].cc = c.cc; dirty = true; top.at = 0; }
      c.own = m.own === 1; if (c.own && players[c.id] && !players[c.id].own) { players[c.id].own = true; dirty = true; }
      roll(); live.set(c.id, c); k.say({ t: "you", me: card(c.id, c.name), online: live.size }); if (players[c.id] && players[c.id].mv) { players[c.id].mv = 0; dirty = true; } if (rejoin(c)) met(c); if (folk[c.id]) { folk[c.id].n = c.name; fdirty = true; sayFriends(c); nudge(c.id); } return;
    }
    if (!c.id) return k.end();
    const r = c.room;
    if (m.t === "flag") { c.cc = flagOf(m.cc); if (players[c.id]) { players[c.id].cc = c.cc; dirty = true; top.at = 0; } if (r && !r.over) { const i = r.p.indexOf(c.id); if (i >= 0) { r.flags[i] = c.cc; tellAll(r); } } return; }
    if (m.t === "name") { const nm = clean(m.name, 16); if (nm) { c.name = nm; if (folk[c.id]) { folk[c.id].n = nm; fdirty = true; } if (players[c.id]) { players[c.id].name = nm; dirty = true; top.at = 0; } } return k.say({ t: "you", me: card(c.id, c.name), online: live.size }); }
    if (m.t === "find") { if (r) return; if (c.watch) { c.watch.w.delete(c); c.watch = null; } c.kind = m.mode === "classic" ? "classic" : "rounds"; c.board = "quarter"; met(c); if (!queue.includes(c)) { c.since = Date.now(); queue.push(c); } k.say({ t: "queue", online: live.size }); return pair(); }
    if (m.t === "watch") {
      if (r) return; const room = rooms.get(clean(m.code, 8).toUpperCase());
      if (!room || !room.p[1]) return k.say({ t: "no", why: "That match has ended." }); if (room.w.size >= 60) return k.say({ t: "no", why: "That match has too many people watching." });
      const q = queue.indexOf(c); if (q >= 0) queue.splice(q, 1); if (c.watch) c.watch.w.delete(c); c.watch = room; room.w.add(c); return k.say(view(room, -1));
    }
    if (FRIEND_T.has(m.t)) return friendMsg(c, m);
    if (m.t === "leave") return leave(c, false);
    if (!r) return;
    const i = r.c.indexOf(c), G = r.G; if (i < 0) return;
    if (m.t === "chat" || m.t === "react") {      // six in any twelve seconds, then they wait
      if (!r.p[1]) return; const now2 = Date.now(); said = said.filter(t => now2 - t < 12e3); if (said.length >= 6) return k.say({ t: "hush" }); said.push(now2);
      if (m.t === "react") { const kk = m.k; if (!Number.isInteger(kk) || kk < 0 || kk >= REACTS) return; if (!skipRoom(r)) bump("react"); return tell(r, { t: "react", seat: i, k: kk }); }
      const text = polite(clean(m.text, 120)); if (!text) return; if (!skipRoom(r)) bump("chat"); return tell(r, { t: "chat", seat: i, text });
    }
    if (m.t === "aim") {       // where the shooter is aiming, passed on so the other player and anyone watching can see the shot coming
      if (r.over || !r.p[1] || G.phase !== "aim" || G.turn !== i) return;
      const sp = RULES.spanOf(G), place = num(m.place, -sp, sp), ang = num(m.ang, -7, 7), l = num(m.l, 0, RULES.MAXPULL); if (place === null || ang === null || l === null) return;
      const o = { t: "aim", by: i, place, ang, l }; if (r.c[1 - i]) r.c[1 - i].k.say(o); for (const w of r.w) w.k.say(o); return;
    }
    if (m.t === "shot") {
      if (r.over || !r.p[1] || G.phase !== "aim" || G.turn !== i) return;
      const sp = RULES.spanOf(G), place = num(m.place, -sp, sp), ang = num(m.ang, -7, 7), v = num(m.v, 0, RULES.VMAX); if (place === null || ang === null || v === null) return;
      r.slow[i] = 0; RULES.fire(G, place, ang, v); RULES.runOut(G); RULES.finish(G, COLOURS); G.n++;
      return after(r, { t: "shot", by: i, place, ang, v, state: RULES.snap(G) });
    }
    if (m.t === "again") {
      if (!r.over || !r.c[0] || !r.c[1]) return; r.again[i] = true; if (!r.again[0] || !r.again[1]) return tell(r, { t: "again", seat: i });
      r.G = RULES.freshMatch(G.match + 1, G.match % 2 === 1, G.mode, G.board); r.over = false; r.result = null; r.slow = [0, 0]; r.again = [false, false]; r.made = Date.now(); clock(r); return tellAll(r);
    }
  };
  k.onend = () => { const id = c.id; if (id && live.get(id) === c) live.delete(id); if (c.inv) { const l = live.get(c.inv.to); if (l) l.k.say({ t: "uninvite", id }); } leave(c, true); if (id) nudge(id); };
}

const playAt = new Map();
const server = http.createServer((q, s) => {
  const o = q.headers.origin || "", cors = ORIGINS.test(o) ? { "Access-Control-Allow-Origin": o, Vary: "Origin" } : {};
  if (q.url === "/crok/ok") { s.writeHead(200, { "Content-Type": "text/plain" }); return s.end("ok"); }
  if (q.url === "/crok/games") { s.writeHead(200, Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, cors)); return s.end(games()); }
  if (/^\/crok\/league\?l=[0-6]$/.test(q.url)) { s.writeHead(200, Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, cors)); return s.end(leagueBody(+q.url.slice(-1))); }
  if (q.url === "/crok/top") { s.writeHead(200, Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, cors)); return s.end(topList()); }
  // time played: the page says "a minute was played here" once a minute while the game is in front and somebody is at it.
  // Only the day's total is kept. One count a minute from an address at most (the address is held in memory for that only),
  // and the owner's own play is left out.
  if (q.method === "POST" && q.url === "/crok/play") {
    if (!ORIGINS.test(o)) { s.writeHead(403); return s.end(); }
    const ip = net(String(q.headers["x-forwarded-for"] || "").split(",").pop().trim() || q.socket.remoteAddress || ""), now = Date.now();
    let body = ""; q.on("data", d => { body += d; if (body.length > 200) q.destroy(); });
    q.on("end", () => { try { const j = JSON.parse(body || "{}"); if (!j.own && now - (playAt.get(ip) || 0) >= 50000) { if (playAt.size > 20000) playAt.clear(); playAt.set(ip, now); const D = day(); D.play = (D.play || 0) + 60; } } catch {} s.writeHead(204, cors); s.end(); });
    return;
  }
  if (q.url === "/crok/stats") {      // the studio's admin panel only: it sends the key kept beside the ratings
    let key = ""; try { key = fs.readFileSync(KEYFILE, "utf8").trim(); } catch {}
    const got = crypto.createHash("sha256").update(String(q.headers.authorization || "")).digest(), want = crypto.createHash("sha256").update("Bearer " + key).digest();
    if (key.length < 20 || !crypto.timingSafeEqual(got, want)) { s.writeHead(403); return s.end(); }
    s.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return s.end(statsBody());
  }
  s.writeHead(404); s.end();
});
server.on("upgrade", (q, s) => {
  s.on("error", () => {}); let u; try { u = new URL(q.url, "http://x"); } catch { return s.destroy(); } const key = q.headers["sec-websocket-key"]; if (u.pathname !== "/crok/ws" || !key || !ORIGINS.test(q.headers.origin || "")) return s.destroy();
  const from = String(q.headers["x-forwarded-for"] || "").split(",").pop().trim() || q.socket.remoteAddress || "", ip = net(from), n = byIp.get(ip) || 0; if (n >= PER_IP || socks >= SOCKS) return s.destroy(); socks++; byIp.set(ip, n + 1); s.on("close", () => { socks--; const n = byIp.get(ip) - 1; n > 0 ? byIp.set(ip, n) : byIp.delete(ip); });
  s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash("sha1").update(key + GUID).digest("base64")}\r\n\r\n`); try { serve(new Sock(s), ip); } catch { s.destroy(); }
});
setInterval(() => {
  const now = Date.now();
  for (const c of live.values()) if (now - c.k.beat > 70e3) c.k.end(); else c.k.frame(9, Buffer.alloc(0));
  for (const r of rooms.values()) if (now - r.made > IDLE_ROOM_MS && (!r.p[1] || r.over)) closeRoom(r, "The match was closed after sitting idle.");
}, 20e3).unref();
roll(); setInterval(roll, 60e3).unref();
server.listen(PORT, HOST, () => console.log(`crokinole server on ${HOST}:${PORT}, ${Object.keys(players).length} rated players`));
