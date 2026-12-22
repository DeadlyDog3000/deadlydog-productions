// What the town sounds like: recordings of real things only (see CREDITS.md). With ?mute
// nothing is fetched and no audio device is ever opened.
const COUNT = { musket: 5, parry: 5, clang: 5, war: 6, bodyfall: 4, halt: 5, musketUp: 4, death: 9, pain: 6, grunt: 8, ordReady: 3, ordPresent: 3, ordFire: 3, ordVolley: 3, ordCharge: 3, ordHold: 3, ordFallback: 3, ordAdvance: 3, ordColumn: 3, ordLine: 3, hammer: 4, saw: 4, build: 2, coin: 4, purse: 2, quill: 3, parchment: 3, seal: 3, crash: 3, fellStart: 2, chop: 4, stake: 4, matsDrop: 3, timberFall: 3, burn: 3, anvil: 3, gull: 4, dig: 4, reap: 4, hoofStone: 4, bell: 2, handbell: 2, cheer: 2, cartCreak: 5, doorShut: 2, doorOpen: 2, knock: 2, hoof: 6, snort: 4, goat: 3, stDirt: 6, stStone: 6, blackbird: 3, chaffinch: 3, greattit: 3, pigeon: 2, crow: 3, cuckoo: 2, talkM: 10, talkF: 10, talkX: 6, laugh: 7, rooster: 2, dog: 3, kids: 6, hawker: 6, owl: 3, frog: 3, duck: 4, woodpecker: 3, thunderFar: 3, thunderNear: 2, stSnow: 8, stLeaves: 8, shout: 5, mineblast: 2, shuffle: 3, file: 4, baby: 1, cough: 2, hum: 2, sneeze: 1, whistle: 2 };
import { TILE, HALF } from "./land.js";
const DUMB = { wall: 1, rubble: 1, bench: 1, shrub: 1, flowers: 1, lamp: 1, statue: 1, fountain: 1, well: 1, monument: 1, cemetery: 1 }, WORKING = { mill: 1, woodcutter: 1, workshop: 1, quay: 1, farm: 1, market: 1, factory: 1, brickworks: 1, stables: 1, granary: 1, garden: 1 };
const BEDS = { leaves: "leaves.ogg", wind: "loop_wind.ogg", murmur: "loop_murmur.ogg", harbour: "loop_harbour.ogg", rain: "loop_rainLight.ogg", pour: "loop_rainHeavy.ogg", brook: "loop_brook.ogg" };
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Sound {
  constructor(mute) { this.mute = mute; this.on = !mute; this.buf = {}; this.beds = {}; this.next = 4; this.work = 3; this.vol = 1; this.tune = 1; this.foot = this.hoof = this.creak = this.bleat = 0; }
  level(v, t) { this.vol = v; this.tune = t; if (this.main && this.on) this.main.gain.setTargetAtTime(0.8 * v, this.ac.currentTime, 0.1); if (this.song) this.song.volume = 0.3 * t; }
  start() {
    if (this.mute || this.ac) { this.ac?.resume?.(); return; }
    const a = this.ac = new AudioContext(); this.main = a.createGain(); this.main.gain.value = this.on ? 0.8 * this.vol : 0; this.main.connect(a.destination);
    for (const [k, f] of Object.entries(BEDS)) this.get(f).then(b => { if (!b) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.main); s.start(); this.beds[k] = g; });
    for (const k of ["hammer", "stake", "coin", "quill", "matsDrop", "dig"]) for (let i = 0; i < COUNT[k]; i++) this.get(`${k}_0${i}.ogg`);
    this.song = new Audio(); this.song.volume = 0.3 * this.tune; this.song.addEventListener("ended", () => setTimeout(() => this.music(), 45000)); setTimeout(() => this.music(), 6000);
  }
  music() { if (!this.ac || !this.on) return; if (!this.songs?.length) { const l = ["cello_prelude", "barricades", "scarlatti_k159", "fireworks_minuet", ...((this.age || 1) >= 2 ? ["nachtmusik_romance", "nachtmusik_minuet"] : [])].sort(() => Math.random() - 0.5); this.songs = this.played ? [...l, "goldberg_aria"] : ["goldberg_aria", ...l]; this.played = 1; } this.song.src = `art/music/${this.songs.shift()}.ogg`; this.song.play().catch(() => {}); }
  get(f) { return this.buf[f] || (this.buf[f] = fetch("art/sfx/" + f).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b)).catch(() => null)); }
  // while the town is being raised: the windmill on the cover turning, and a ratchet clicking round as the bar goes up. A browser keeps
  // quiet until the page has been touched, so there it joins in at the first key or click; the app plays from the start
  loading(vol = 1) {
    if (this.mute || !vol) return { to() {}, stop() {} };
    const a = new AudioContext(), out = a.createGain(), B = [], wake = () => a.resume().catch(() => {}); out.gain.value = vol; out.connect(a.destination); let last = 0, next = 0, over = false;
    const get = f => fetch("art/sfx/" + f).then(r => r.arrayBuffer()).then(b => a.decodeAudioData(b)).catch(() => null);
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, wake);
    get("loop_mill.ogg").then(b => { if (!b || over) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(0.55, a.currentTime + 0.8); s.connect(g).connect(out); s.start(); });
    for (let i = 0; i < 3; i++) get(`tick_0${i}.ogg`).then(b => { if (b) B.push(b); });
    return {
      // the bar has got to p (0 to 1): a click for every fiftieth it has gained, laid out ahead on the sound card's own clock so a busy moment can't bunch them
      to: p => { const n = Math.floor(p * 50 + 1e-6); if (n <= last) return; const k = n - last; last = n; if (over || !B.length || a.state !== "running") return; let t = Math.max(a.currentTime + 0.01, next);
        for (let i = 0; i < k && t < a.currentTime + 1.2; i++) { const s = a.createBufferSource(), g = a.createGain(); s.buffer = B[Math.floor(Math.random() * B.length)]; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = 0.3 + Math.random() * 0.12; s.connect(g).connect(out); s.start(t); t += 0.055 + Math.random() * 0.02; } next = t; },
      stop: () => { if (over) return; over = true; for (const e of ["pointerdown", "keydown"]) removeEventListener(e, wake); out.gain.setTargetAtTime(0, a.currentTime + 0.3, 0.5); setTimeout(() => a.close().catch(() => {}), 3500); },
    };
  }
  toggle() { if (this.mute) return; this.on = !this.on; if (this.main) this.main.gain.setTargetAtTime(this.on ? 0.8 * this.vol : 0, this.ac.currentTime, 0.1); if (this.song) { if (this.on) this.song.src ? this.song.play().catch(() => {}) : this.music(); else this.song.pause(); } }
  async play(k, vol = 1, pan = 0) {
    if (!this.ac || !this.on || !COUNT[k]) return; const b = await this.get(`${k}_0${Math.floor(Math.random() * COUNT[k])}.ogg`); if (!b) return;
    const s = this.ac.createBufferSource(), g = this.ac.createGain(), p = this.ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = vol; p.pan.value = pan; s.connect(g).connect(p).connect(this.main); s.start();
  }
  // a voice: never the same speaker twice running. Each is pitched and paced as somebody else, says a different part of what was recorded, and is sometimes answered
  async voice(k, vol = 1, pan = 0, answer = true) {
    if (!this.ac || !this.on || !COUNT[k]) return; const b = await this.get(`${k}_0${Math.floor(Math.random() * COUNT[k])}.ogg`); if (!b) return;
    const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), f = ac.createBiquadFilter(); let r = 0.82 + Math.random() * 0.4; if (Math.abs(r - (this.lastVoice || 0)) < 0.06) r += r < 1 ? 0.1 : -0.1; this.lastVoice = r;
    const whole = Math.random() < 0.35, len = whole ? b.duration : Math.min(b.duration, 0.9 + Math.random() * 2.2), from = whole ? 0 : Math.random() * (b.duration - len), t = ac.currentTime, out = len / r;
    s.buffer = b; s.playbackRate.value = r; f.type = "peaking"; f.frequency.value = 500 + Math.random() * 2200; f.Q.value = 0.8; f.gain.value = Math.random() * 7 - 2;       // (a different mouth and a different room)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + Math.max(0.07, out - 0.12)); g.gain.linearRampToValueAtTime(0, t + out); p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.main); s.start(t, from, len);
    if (answer && /^talk/.test(k) && Math.random() < 0.45) setTimeout(() => this.voice(Math.random() < 0.5 ? (k === "talkM" ? "talkF" : "talkM") : k, vol * (0.7 + Math.random() * 0.3), Math.max(-1, Math.min(1, pan + (Math.random() - 0.5) * 0.5)), false), (out + 0.15 + Math.random() * 0.6) * 1000);
  }
  // a run of strokes, as a man works: never two alike
  strokes(k, n, gap, vol) { for (let i = 0; i < n; i++) setTimeout(() => this.play(k, vol * (0.7 + Math.random() * 0.3), Math.random() * 0.6 - 0.3), i * gap * (0.85 + Math.random() * 0.3)); }
  // how much of the town is within hearing of the spot looked at: the crowd (0 to 1), and the works, farms and bell near enough to be heard. From high up the ear takes in more ground, more faintly
  around(sim, x, z, dist) {
    const R = 48 + dist * 0.5, k = { town: 0, farm: 0, bell: 0, work: [] };
    for (const o of sim.b) { if (o.draft || o.rise || o.kind === "lot" || DUMB[o.kind]) continue; const d = Math.hypot((o.i + o.w / 2) * TILE - HALF - x, (o.j + o.d / 2) * TILE - HALF - z); if (o.kind === "church" || o.kind === "cathedral") k.bell = Math.max(k.bell, 1 - d / (R + 260)); if (d >= R) continue; const v = (1 - d / R) ** 1.5;
      if (o.kind === "farm") k.farm = Math.max(k.farm, v); else if (o.kind !== "woodcutter" && o.kind !== "mill") k.town += v * (o.kind === "market" ? 3 : 1); if (WORKING[o.kind]) k.work.push([o, v]); }
    k.town = Math.min(1, k.town / 7); return k;
  }
  tick(dt, { sim, x = 0, z = 0, dist, night, season, paused, river, near: crowd = null, dawn = false, wet = 0 }) {
    this.age = sim.age; if (!this.ac || !this.on) return; const near = Math.max(0.15, 1 - dist / 420), t = this.ac.currentTime, set = (k, v) => this.beds[k]?.gain.setTargetAtTime(v, t, 0.8), winter = season >= 5; if (!this.ear || (this.earT -= dt) < 0) { this.earT = 0.25; this.ear = this.around(sim, x, z, dist); } const ear = this.ear;
    set("rain", Math.min(1, wet * 2.2) * 0.42 * (0.45 + 0.55 * near)); set("pour", Math.max(0, wet - 0.6) * 1.1 * (0.45 + 0.55 * near)); set("leaves", winter ? 0.05 : 0.3 * near + 0.1); set("wind", (winter ? 0.28 : 0.08) + (1 - near) * 0.14); set("murmur", paused ? 0 : Math.min(0.4, sim.pop / 1500) * ear.town * near * (1 - night * 0.85)); set("harbour", 0.35 * near * river);
    set("brook", river * river * (season === 6 ? 0.06 : 0.2) * (0.4 + 0.6 * near));
    if (paused) return;
    // the night and the river have their own voices; a downpour in the warm months brings thunder
    if (night > 0.6 && (this.hoot = (this.hoot ?? 9) - dt) < 0) { this.hoot = 24 + Math.random() * 44; this.play("owl", 0.13 + Math.random() * 0.07, Math.random() * 1.6 - 0.8); }
    if (river > 0.25 && night > 0.6 && season >= 1 && season <= 3 && (this.croak = (this.croak ?? 3) - dt) < 0) { this.croak = 2.5 + Math.random() * 7; this.play("frog", 0.1 * river, Math.random() * 1.6 - 0.8); }
    if (river > 0.4 && night < 0.3 && season < 6 && (this.quack = (this.quack ?? 8) - dt) < 0) { this.quack = 16 + Math.random() * 30; this.play("duck", 0.13 * river, Math.random() * 1.6 - 0.8); }
    // what's passing close by: boots, hooves and wheels, a door
    if (crowd && dist < 110) {
      const c = Math.max(0, 1 - dist / 110) * 0.8 + 0.2, pave = sim.isPaved(Math.floor((x + HALF) / TILE), Math.floor((z + HALF) / TILE)); if (crowd.feet && (this.foot -= dt * Math.min(6, crowd.feet)) < 0) { this.foot = 0.55; this.play(season === 6 ? "stSnow" : pave ? "stStone" : "stDirt", 0.16 * c, Math.random() - 0.5); }
      if (crowd.coaches) { if ((this.hoof -= dt) < 0) { this.hoof = 0.17 + Math.random() * 0.05; this.play(pave ? "hoofStone" : "hoof", 0.2 * c, Math.random() * 0.6 - 0.3); } if ((this.creak -= dt) < 0) { this.creak = 3 + Math.random() * 4; this.play("cartCreak", 0.2 * c); if (Math.random() < 0.3) this.play("snort", 0.2 * c); } }
      if (crowd.talk?.length && (this.chat = (this.chat ?? 1) - dt * Math.min(2.5, crowd.talk.length)) < 0) { this.chat = 3.2 + Math.random() * 2.5; this.voice(Math.random() < 0.14 ? "laugh" : "talk" + pick(crowd.talk), 0.34 * c * c, Math.random() * 1.2 - 0.6); }
      // the smaller noises people make: a cough, a sneeze, somebody whistling or humming as they go by
      if (crowd.talk?.length && (this.small = (this.small ?? 6) - dt * Math.min(2, crowd.talk.length)) < 0) { this.small = 9 + Math.random() * 14; const k = pick(["cough", "cough", "whistle", "whistle", "hum", "hum", "sneeze"]); if (k === "cough" || k === "sneeze") this.voice(k, 0.26 * c * c, Math.random() * 1.2 - 0.6); else this.play(k, 0.2 * c * c, Math.random() * 1.2 - 0.6); }
      if (night && sim.pop > 30 && crowd.homes !== 0 && (this.babyT = (this.babyT ?? 30) - dt) < 0) { this.babyT = 50 + Math.random() * 90; this.play("baby", 0.1 * c * c, Math.random() * 1.2 - 0.6); }
      if (crowd.kids && (this.play_ = (this.play_ ?? 3) - dt * Math.min(2, crowd.kids)) < 0) { this.play_ = 7 + Math.random() * 9; this.play("kids", 0.2 * c * c, Math.random() * 1.2 - 0.6); }
      if (crowd.stall && (this.cry = (this.cry ?? 4) - dt) < 0) { this.cry = 9 + Math.random() * 14; this.play("hawker", 0.2 * c * c, Math.random() * 1.2 - 0.6); }
      if (crowd.stall && season === 4 && sim.pop > 40 && (this.fair = (this.fair ?? 6) - dt) < 0) { this.fair = 14 + Math.random() * 18; this.play(Math.random() < 0.5 ? "cheer" : "laugh", 0.16 * c * c, Math.random() * 1.2 - 0.6); }
      if (!crowd.school) this.rung = 0; else if (!this.rung) { this.rung = 1; this.strokes("handbell", 4, 420, 0.3 * c * c); }
      if (crowd.inn && (this.ale = (this.ale ?? 2) - dt) < 0) { this.ale = 4 + Math.random() * 7; this.voice(pick(["laugh", "talkM", "talkX", "talkF", "talkM"]), 0.2 * c * c, Math.random() * 1.2 - 0.6); }
      if (crowd.doors) this.play(Math.random() < 0.5 ? "doorShut" : "doorOpen", 0.04 * c, Math.random() - 0.5);
    }
    if (dawn && ear.bell > 0.04) this.strokes("bell", 3, 1700, 0.22 * ear.bell);
    if (dawn && ear.farm > 0.05 && dist < 220) setTimeout(() => this.play("rooster", 0.16 * Math.min(1, 0.3 + ear.farm), Math.random() - 0.5), 1800 + Math.random() * 2500);
    if (dist < 170 && ear.town > 0.08 && sim.pop > 20 && (this.bark = (this.bark ?? 12) - dt) < 0) { this.bark = 25 + Math.random() * 50; if (!paused) this.play("dog", (0.1 + Math.random() * 0.06) * Math.min(1, 0.35 + ear.town), Math.random() * 1.6 - 0.8); }
    if (dist < 160 && (this.bleat -= dt) < 0) { this.bleat = 14 + Math.random() * 25; if (ear.farm > 0.05 && night < 0.3) this.play("goat", 0.14 * Math.min(1, 0.3 + ear.farm), Math.random() - 0.5); }
    if ((this.next -= dt) < 0) { this.next = 4 + Math.random() * 11; if (night < 0.4) this.play(river > 0.6 ? "gull" : winter ? "crow" : pick(season < 3 ? ["blackbird", "chaffinch", "greattit", "pigeon", "cuckoo", "woodpecker"] : ["blackbird", "pigeon", "crow"]), 0.35 * near + 0.08, Math.random() * 1.6 - 0.8); }
    if ((this.work -= dt) < 0) { this.work = 5 + Math.random() * 9; if (night < 0.3 && near > 0.35) { const ks = ear.work.map(([o, v]) => [({ mill: "cartCreak", woodcutter: pick(["chop", "chop", "saw"]), workshop: pick(["anvil", "saw", "hammer"]), quay: "cartCreak", farm: season === 4 ? "reap" : season === 1 ? "dig" : null, market: "hoofStone", factory: "anvil", brickworks: pick(["dig", "matsDrop"]), stables: pick(["snort", "hoof"]), granary: "matsDrop", garden: season < 5 ? "stLeaves" : null, lot: null })[o.kind], v]).filter(q => q[0]); if (ks.length) { const [k, v] = pick(ks); this.strokes(k, k === "cartCreak" || k === "matsDrop" || k === "snort" ? 1 : 3 + Math.floor(Math.random() * 3), k === "hoofStone" ? 320 : 720, 0.3 * near * Math.min(1, 0.2 + v)); } } }
  }
}
