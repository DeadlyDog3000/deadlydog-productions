// A fight you can watch: every soldier and every raider is his own man. He walks to his place in the line, loads, presents
// and fires, closes with the bayonet or the sword, and falls where he is hit. The numbers are the town's; this is how they look.
import * as THREE from "../lib/three.module.min.js";
import { act, grip, LEN } from "./figures.js";
import { Builder, S, paint } from "./shape.js";
import { GLTFLoader } from "../lib/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/libs/meshopt_decoder.module.js";

// Reckoning's musket: its walnut, browned iron and brass read off its own pictures point by point, laid with the barrel forward, and a bayonet fixed
async function realMusket() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); const gltf = await l.loadAsync(new URL("../models/musket.glb", import.meta.url).href), b = new Builder(), c = new THREE.Color(); gltf.scene.updateMatrixWorld(true);
  const turn = new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), n = g.attributes.position.count, own = new Float32Array(n * 3), uv = g.attributes.uv, im = o.material.map?.image; let px = null, iw = 0, ih = 0;
    if (im) { const cv = document.createElement("canvas"); iw = cv.width = Math.min(256, im.width); ih = cv.height = Math.min(256, im.height); const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, iw, ih); px = x.getImageData(0, 0, iw, ih).data; }
    for (let i = 0; i < n; i++) { if (px && uv) { const x = Math.floor(((uv.getX(i) % 1) + 1) % 1 * (iw - 1)), y = Math.floor(((uv.getY(i) % 1) + 1) % 1 * (ih - 1)), q = (y * iw + x) * 4; c.setRGB(px[q] / 255, px[q + 1] / 255, px[q + 2] / 255, THREE.SRGBColorSpace); } else c.copy(o.material.color); own[i * 3] = c.r; own[i * 3 + 1] = c.g; own[i * 3 + 2] = c.b; }
    g.applyMatrix4(turn); { const I = g.index; if (I) for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, t); } } g.computeVertexNormals(); b.parts.push(paint(g, 0xffffff, S.plain, own)); });
  b.add(new THREE.CylinderGeometry(0.004, 0.011, 0.42, 4).rotateX(Math.PI / 2), 0xb9bcc0, S.plain, 0, 0.012, 1.34); return b.done();
}

const V3 = THREE.Vector3, up = new V3(0, 1, 0), X = new V3(1, 0, 0), rnd = (a, b) => a + Math.random() * (b - a);
function musket() { const b = new Builder(); b.add(new THREE.BoxGeometry(0.06, 0.1, 0.5), 0x4a3423, S.wood, 0, 0, -0.2); b.add(new THREE.BoxGeometry(0.045, 0.06, 0.75), 0x5a3f2a, S.wood, 0, 0.02, 0.4); b.add(new THREE.CylinderGeometry(0.014, 0.016, 1.05, 6).rotateX(Math.PI / 2), 0x2c2c2e, S.plain, 0, 0.05, 0.55); b.add(new THREE.BoxGeometry(0.03, 0.07, 0.09), 0x2c2c2e, S.plain, 0.03, 0.06, 0.02); b.add(new THREE.CylinderGeometry(0.004, 0.011, 0.42, 4).rotateX(Math.PI / 2), 0xb9bcc0, S.plain, 0, 0.03, 1.28); return b.done(); }
function sword() { const b = new Builder(); b.add(new THREE.BoxGeometry(0.035, 0.035, 0.16), 0x3a2a1e, S.wood, 0, 0, -0.06); b.add(new THREE.BoxGeometry(0.16, 0.03, 0.03), 0x8a7a48, S.plain, 0, 0, 0.03); b.add(new THREE.BoxGeometry(0.012, 0.045, 0.8), 0xc3c6ca, S.plain, 0, 0, 0.44); return b.done(); }
function colour() { const b = new Builder(); b.add(new THREE.CylinderGeometry(0.022, 0.022, 3, 6), 0x5b442d, S.wood, 0, 0, 0); b.add(new THREE.ConeGeometry(0.04, 0.16, 6), 0xc9a544, S.plain, 0, 1.58, 0); return b.done(); }

export class Battle {
  constructor(scene, mat) {
    this.ours = []; this.foes = []; this.dead = []; this.t = 0; this.calm = 0; this.clock = 0;
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
    this.guns = mk(musket(), 140); realMusket().then(g => { const old = this.guns.geometry; this.guns.geometry = g; old.dispose(); }).catch(e => console.warn("musket", e)); this.blades = mk(sword(), 80); { const g = new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 1; i < P.count; i++) { const k = 0.72 + 0.5 * Math.abs(Math.sin(i * 2.4)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } this.blood = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x4a0606, roughness: 0.35, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 320); this.blood.frustumCulled = false; this.blood.count = 0; this.blood.receiveShadow = true; this.blood.renderOrder = 2; scene.add(this.blood); } this.pole = mk(colour(), 2); this.flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1, 6, 1).translate(0.78, 0, 0), new THREE.MeshStandardMaterial({ color: 0x8a1f1c, side: THREE.DoubleSide, roughness: 0.9 })); this.flag.visible = false; this.flag.castShadow = true; scene.add(this.flag);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.p = new V3(); this.one = new V3(1, 1, 1); this.vd = new V3(); this.vu = new V3(); this.v0 = new V3();
  }
  clear() { this.ours = []; this.foes = []; this.dead = []; }
  say(c, k, gap) { const t = (this.said ||= {}); if (this.t - (t[k] ?? -99) < gap) return; t[k] = this.t; c.cmd?.(k); }
  // where man k of n stands: ours in a marching column or a line two deep, theirs in a loose crowd
  slot(side, k, n, u, col) {
    let lane, row; if (side) { lane = (k % 10 - Math.min(n, 10) / 2 + 0.5) * 1.9 + Math.sin(k * 7.3) * 0.5; row = Math.floor(k / 10) * 2.3 + Math.cos(k * 3.1) * 0.6; }
    else if (col) { const [x, z, h] = u.trail(Math.floor(k / 3) * 1.5 + 0.6), ln = (k % 3 - 1) * 1.15; return [x + Math.cos(h) * ln, z - Math.sin(h) * ln, Math.floor(k / 3)]; } else { const W = Math.max(1, Math.ceil(n / 2)); lane = (k % W - (W - 1) / 2) * 1.05; row = Math.floor(k / W) * 1.6; }
    const fx = Math.sin(u.a), fz = Math.cos(u.a); return [u.x - fx * row + fz * lane, u.z - fz * row - fx * lane, Math.floor(k / (side ? 10 : col ? 4 : Math.max(1, Math.ceil(n / 2))))];
  }
  sync(list, side, n, u, col, peace) {
    const live = list.filter(a => a.st !== "dying"), well = live.filter(a => a.doom == null); let extra = well.length - n;
    // the town's count has fallen: that many of them are hit, over the next few seconds, the ones in the thick of it first
    // (paid off in peace, they hand in their pieces and go home: nobody is shot for it)
    if (extra > 0 && peace) { const out = new Set(well.slice(well.length - extra)); for (let i = list.length - 1; i >= 0; i--) if (out.has(list[i])) list.splice(i, 1); extra = 0; }
    if (extra > 0) { well.sort((a, b) => (b.opp ? 1 : 0) - (a.opp ? 1 : 0) + (a.rank - b.rank) * 0.3 + Math.random() - 0.5); const spread = Math.min(14, 2 + extra * 0.5); for (let i = 0; i < extra; i++) well[i].doom = 0.3 + Math.random() * spread; }
    const add = Math.max(0, n - well.length);
    for (let i = 0; i < add; i++) { const k = list.length, [x, z] = this.slot(side, k, Math.max(n, k + 1), u, col); list.push({ id: (side ? -90000 : -91000) - (this.serial = (this.serial || 0) + 1) % 900, side, x: x - Math.sin(u.a) * (list.length && !side ? 6 : 0), z: z - Math.cos(u.a) * (list.length && !side ? 6 : 0), a: u.a, ph: Math.random() * 9, st: "form", t: rnd(0.5, 4), sw: side ? k % 5 < 2 : false, col: !side && k === 0, seed: Math.random(), rank: 0, v: 0 }); }
  }
  // can this man go straight at that one, with no wall or house between them
  sees(c, a, e) { const d = Math.hypot(e.x - a.x, e.z - a.z), n = Math.ceil(d / 1.4); for (let k = 1; k < n; k++) { const f = k / n; if (!c.free(a.x + (e.x - a.x) * f, a.z + (e.z - a.z) * f)) return false; } return true; }
  // has he a clear shot at any of them: looked for again every half second or so, at the nearest few
  shotAt(c, a, enemy, T) { if (!c.free) return true; if (a.los != null && T < a.losT) return a.los; a.losT = T + 0.45 + a.seed * 0.3; const near = enemy.filter(e => e.st !== "dying").map(e => [Math.hypot(e.x - a.x, e.z - a.z), e]).sort((p, q) => p[0] - q[0]).slice(0, 5); a.los = near.some(([, e]) => this.sees(c, a, e)); return a.los; }
  tick(c) {
    const dt = c.dt, O = this.ours, F = this.foes; this.t += dt; const T = this.t;
    if (!c.show) { if (O.length || F.length || this.dead.length) { this.calm += dt; if (this.calm > 1) this.clear(); } this.draw(c); return; } this.calm = 0;
    if (!c.on && F.length) { for (const a of F) if (a.st !== "dying") { a.st = "dying"; a.t = 9; a.gone = true; } }                 // (the raid is over: what is left of them is gone)
    { const mode = !O.length ? "" : c.melee ? "charge" : c.ours.go && !c.close ? "column" : c.close ? "line" : c.ours.go ? "column" : "halt"; if (mode !== this.mode) { if (mode && (this.mode || mode !== "halt")) this.say(c, mode, 2); this.mode = mode; } }
    this.sync(O, 0, c.ours.n, c.ours, c.ours.go && !c.close, !c.on); if (c.on) this.sync(F, 1, c.foes.n, c.foes, false);
    // the company fires by ranks on a clock; the raiders as each man is ready
    this.clock += dt; const vol = 17, vph = this.clock % vol;
    for (const [list, enemy, u, side] of [[O, F, c.ours, 0], [F, O, c.foes, 1]]) {
      const live = list.filter(a => a.st !== "dying"), col = !side && u.go && !c.close; let k = 0, kb = 0;
      for (const a of list) {
        if (a.st === "dying") { a.t += dt; continue; }
        if (a.doom != null && (a.doom -= dt) <= 0) { a.st = "dying"; a.t = 0; a.doom = null; if (a.opp) a.opp.opp = null; a.fa = a.a + rnd(-0.5, 0.5); c.fell?.(a); continue; }
        let [sx, sz, rank] = this.slot(side, k, live.length, u, col); const P = !side && !u.go && !c.melee && c.posts ? c.posts[k] : null; if (P) { sx = P[0]; sz = P[1]; rank = k % 2; } else if (c.free && !c.free(sx, sz)) { if (!side) [sx, sz] = this.slot(0, k, live.length, u, true); for (let h = 0; h < 5 && !c.free(sx, sz); h++) { sx = (sx + u.x) / 2; sz = (sz + u.z) / 2; } } k++; { const th = P && Math.hypot(sx - a.x, sz - a.z) < 3.4 ? P[2] : 0; a.h = (a.h || 0) + (th - (a.h || 0)) * Math.min(1, dt * 2.4); }
        a.rank = rank; let gx = sx, gz = sz, sp = side ? 2.4 : col ? (u.sp || 2.4) * 1.25 : 3, face = u.a, fight = false;
        if (c.melee && enemy.length) {
          if (!a.opp || a.opp.st === "dying") { let best = null, bd = 1e9; for (const e of enemy) { if (e.st === "dying") continue; const d = Math.hypot(e.x - a.x, e.z - a.z) + (e.opp && e.opp !== a ? 5 : 0); if (d < bd) { bd = d; best = e; } } a.opp = best; if (best && !best.opp) best.opp = a; }
          if (a.opp && c.free && !this.sees(c, a, a.opp)) { a.opp = null; if (!side) { [gx, gz] = this.slot(0, kb++, live.length, u, true); sp = 4.6; } }
          if (a.opp) { const e = a.opp, d = Math.hypot(e.x - a.x, e.z - a.z) || 1; gx = e.x - (e.x - a.x) / d * 1.15; gz = e.z - (e.z - a.z) / d * 1.15; sp = 4.6; face = Math.atan2(e.x - a.x, e.z - a.z); fight = d < 1.7; }
        } else a.opp = null;
        const ex = gx - a.x, ez = gz - a.z, d = Math.hypot(ex, ez); if (d > 5) sp = Math.max(sp, 4.4);
        if (d > 0.25 && !fight) { const st = Math.min(d, sp * dt); let nx = a.x + ex / d * st, nz = a.z + ez / d * st; if (c.free && !c.free(nx, nz) && c.free(a.x, a.z)) { if (a.opp) { a.mv = false; a.opp = null; continue; }
            // (nobody walks through a house or a wall: he goes along it, the way that gains most ground, and round the corner)
            const along = Math.abs(ex) >= Math.abs(ez) ? [[Math.sign(ex) * st, 0], [0, (Math.sign(ez) || (a.seed < 0.5 ? 1 : -1)) * st], [0, -(Math.sign(ez) || (a.seed < 0.5 ? 1 : -1)) * st]] : [[0, Math.sign(ez) * st], [(Math.sign(ex) || (a.seed < 0.5 ? 1 : -1)) * st, 0], [-(Math.sign(ex) || (a.seed < 0.5 ? 1 : -1)) * st, 0]]; if (a.sl != null && a.slT > T) along.unshift(a.sl); let ok = false; for (const [ux, uz] of along) if (c.free(a.x + ux, a.z + uz) && c.free(a.x + ux * 4, a.z + uz * 4)) { nx = a.x + ux; nz = a.z + uz; if (a.sl == null || a.slT <= T) { a.sl = [ux, uz]; a.slT = T + 2.5; } ok = true; break; } if (!ok) { a.mv = false; continue; } } a.x = nx; a.z = nz; let da = Math.atan2(ex, ez) - a.a; da = Math.atan2(Math.sin(da), Math.cos(da)); a.a += da * Math.min(1, dt * 9); a.ph += st * (sp > 4 ? 0.36 : 0.62); a.v = sp; a.mv = true; a.mvT = T + 0.6; a.lin = false; if (a.st !== "form") { a.st = "form"; a.t = rnd(0.4, 2.5); } continue; }
        a.mv = false; a.lin = !side && u.go && a.mvT > T && a.v <= 4; if (a.lin) a.ph += (u.sp || 2.4) * dt * 0.62;      // (a man who has caught his place up in a moving column keeps the step, not a halt and a start every pace)
        { let da = face - a.a; da = Math.atan2(Math.sin(da), Math.cos(da)); a.a += da * Math.min(1, dt * 7); }
        if (fight) { if (a.st !== "melee") { a.st = "melee"; a.t = rnd(0, 0.8); a.blow = "Guard"; } a.t -= dt; if (a.flinch > 0) a.flinch -= dt;
          if (a.t <= 0) { a.blow = a.blow === "Guard" || Math.random() < 0.5 ? (a.sw ? (Math.random() < 0.6 ? "Slash" : "Overhead") : (Math.random() < 0.65 ? "Hit" : "Overhead")) : "Guard"; a.t = a.blow === "Guard" ? rnd(0.5, 1.1) : 0.95; a.bt = T; if (a.blow !== "Guard") { if (Math.random() < 0.5) c.clash?.(a); if (a.opp && Math.random() < 0.4) { a.opp.flinch = 0.45; a.opp.bled = 6; } } } continue; }
        if (!c.close || a.sw && side) { a.st = "form"; continue; }
        // load, present, fire
        if (a.st === "form") { a.st = "load"; a.t = side ? rnd(2, 14) : 99; }
        // (nobody fires into a house: a man with a wall between him and all of them keeps his piece loaded and waits)
        if (!a.sw && a.st !== "fire" && !this.shotAt(c, a, enemy, T)) { if (a.st === "aim") { a.st = "load"; if (side) a.t = rnd(0.5, 2); } if (side) a.t = Math.max(a.t, 0.4); else continue; }
        if (!side && !a.sw) { const mine = (vph - rank * vol / 2 + vol) % vol; if (a.st === "load" && mine > vol - 1.8 - a.seed * 0.3) { a.st = "aim"; this.say(c, "present", 3); } else if (a.st === "aim" && mine < 1 && mine >= a.seed * 0.22) { a.st = "fire"; a.t = 0.5; this.say(c, "fire", 1.5); c.shot?.(a, face); } else if (a.st === "fire" && (a.t -= dt) <= 0) { a.st = "load"; this.say(c, "ready", 5); } }
        else if (!a.sw) { a.t -= dt; if (a.t <= 0) { if (a.st === "load") { a.st = "aim"; a.t = rnd(0.7, 1.5); } else if (a.st === "aim") { a.st = "fire"; a.t = 0.5; c.shot?.(a, face); } else { a.st = "load"; a.t = rnd(13, 20); } } }
      }
    }
    // men of one side never stand in one another: shoulder to shoulder at the closest
    if (c.melee) for (const list of [O, F]) for (let i = 0; i < list.length; i++) { const a = list[i]; if (a.st === "dying") continue; for (let j = i + 1; j < list.length; j++) { const b = list[j]; if (b.st === "dying") continue; let ex = b.x - a.x, ez = b.z - a.z, d = Math.hypot(ex, ez); if (d >= 0.9) continue; if (d < 0.01) { ex = Math.cos(i * 2.4 + j); ez = Math.sin(i * 2.4 + j); d = 1; } const p = (0.9 - d) / 2 / d * Math.min(1, dt * 8), ax = a.x - ex * p, az = a.z - ez * p, bx = b.x + ex * p, bz = b.z + ez * p; if (!c.free || c.free(ax, az)) { a.x = ax; a.z = az; } if (!c.free || c.free(bx, bz)) { b.x = bx; b.z = bz; } } }
    for (const list of [O, F]) for (let i = list.length - 1; i >= 0; i--) { const a = list[i]; if (a.st === "dying" && (a.gone || a.t > 1.3)) { list.splice(i, 1); if (!a.gone) { a.t = 0; this.dead.push(a); if (this.dead.length > 70) this.dead.shift(); } } }
    for (const a of this.dead) a.t += dt; if (!c.on) this.dead = this.dead.filter(a => a.t < 40);
    this.draw(c);
  }
  draw(c) {
    const { m, q, q2, p, one } = this, T = this.t; let ng = 0, nb = 0, np = 0; this.flag.visible = false;
    const arm = (mesh, i, a, y, lx, ly, lz, rx, rz = 0) => { const s = Math.sin(a.a), co = Math.cos(a.a); q.setFromAxisAngle(up, a.a); q2.setFromAxisAngle(X, rx); q.multiply(q2); if (rz) { q2.setFromAxisAngle(new V3(0, 0, 1), rz); q.multiply(q2); } mesh.setMatrixAt(i, m.compose(p.set(a.x + co * lx + s * lz, y + ly, a.z - s * lx + co * lz), q, one)); };
    // a piece laid through a point of the man (his own space: right at -x, forward +z), along a line, the point `at` along its length sitting there
    const lay = (mesh, i, a, y, P, D, at, back = 0) => { const s = Math.sin(a.a), co = Math.cos(a.a), w = (x, z) => [co * x + s * z, -s * x + co * z], [dx, dz] = w(D[0], D[2]), d = this.vd.set(dx, D[1], dz).normalize(), [px, pz] = w(P[0], P[2]); this.vu.set(-s * 0.35, 1, -co * 0.35); if (Math.abs(d.y) > 0.9) this.vu.set(-s, 0.2, -co); m.lookAt(d, this.v0, this.vu); q.setFromRotationMatrix(m); mesh.setMatrixAt(i, m.compose(p.set(a.x + px - d.x * (at + back), y + P[1] - d.y * (at + back), a.z + pz - d.z * (at + back)), q, one)); };
    if (c.show || this.dead.length) for (const list of c.show ? [this.ours, this.foes, this.dead] : [this.dead]) for (const a of list) {
      const pal = a.side ? c.foes.coat : c.ours.coat, y = c.ground(a.x, a.z) + (a.h || 0), lying = list === this.dead;
      if (lying || a.st === "dying") { const f = lying ? 1 : Math.min(1, Math.max(0, (a.t - 0.35) / 0.75)), e = f * f * (3 - 2 * f); c.lay(a.id, pal, a.x, a.z, a.fa ?? a.a, e, lying ? -1 : act("HitHead", Math.min(a.t, 0.5) * 0.9), a.h || 0); if (!a.gone && ng < 140 && !a.sw) arm(this.guns, ng++, { x: a.x + 0.6, z: a.z + 0.2, a: (a.fa ?? a.a) + 0.8 }, y, 0, 0.07 + (1 - e) * 1.1, 0, 0); continue; }
      // every pose is one the hands were set for: the piece is laid through the palms, wherever they are
      let pose = "Port", pt = T * 0.4 + a.seed * 7, hold = "two";
      if (a.mv || a.lin) { if (a.mv && a.v > 4) { pose = a.sw ? "Run" : "Charge"; pt = a.ph * 0.5 * (a.sw ? 1 : 1 / (LEN.Run || 1)); } else if (a.sw) { pose = null; } else { pose = "March"; pt = a.ph; hold = "slope"; } }
      else if (a.st === "melee") { const bl = a.flinch > 0 ? "HitChest" : a.blow, u = Math.min(0.99, (T - (a.bt || 0)) / 0.95); if (bl === "HitChest") { pose = bl; pt = T + a.seed * 3; hold = "one"; } else if (a.sw) { pose = bl; pt = bl === "Guard" ? T + a.seed * 3 : u * (LEN[bl] || 1); } else if (bl === "Guard") { pose = "Port"; } else { pose = "Thrust"; pt = u * 0.95; } }
      else if (a.st === "aim" || a.st === "fire") { pose = "Aim"; pt = 0; }
      else if (a.st === "load") { pose = "Load"; pt = T + a.seed * 5; hold = "up"; }
      else if (a.sw) { pose = "Guard"; pt = T + a.seed * 9; }
      const step = pose ? act(pose, pt) : a.ph, G = pose ? grip(pose, pt) : null;
      c.put(a.id, pal, a.x, a.z, a.a, step, a.h || 0);
      if (a.sw) { if (nb < 80) { if (G) lay(this.blades, nb++, a, y, [G[0], G[1], G[2]], [(G[0] - G[6]) * 0.6, (G[1] - G[7]) * 0.6 + 0.75, (G[2] - G[8]) * 0.6 + 0.35], 0); else arm(this.blades, nb++, a, y, 0.3, 0.92, 0.12, 0.95); } }
      else if (ng < 140 && G) {
        if (hold === "slope") lay(this.guns, ng++, a, y, [G[3], G[4], G[5]], [-0.02, 0.95, -0.34], -0.4);
        else if (hold === "up") lay(this.guns, ng++, a, y, [G[3], G[4], G[5]], [0, 1, 0.03], 0.6);
        else if (hold === "one") lay(this.guns, ng++, a, y, [G[0], G[1], G[2]], [G[0] - G[6], G[1] - G[7] + 0.25, G[2] - G[8] + 0.2], -0.06);
        else lay(this.guns, ng++, a, y, [G[0], G[1], G[2]], [G[3] - G[0], G[4] - G[1], G[5] - G[2]], -0.06, a.st === "fire" ? 0.05 : 0);
      }
      // the colours, carried by the man on the right of the line
      if (a.col && np < 1) { arm(this.pole, np++, a, y, -0.28, 1.6, 0.1, 0); this.flag.visible = true; this.flag.position.set(a.x - Math.cos(a.a) * 0.28, y + 2.5, a.z + Math.sin(a.a) * 0.28); this.flag.rotation.set(0, a.a + Math.PI / 2 + Math.sin(T * 1.7) * 0.25, 0); if (c.banner) { if (this.flag.material.map !== c.banner) { this.flag.material.map = c.banner; this.flag.material.needsUpdate = true; } this.flag.material.color.setHex(0xffffff); } else { if (this.flag.material.map) { this.flag.material.map = null; this.flag.material.needsUpdate = true; } this.flag.material.color.copy(c.ours.coat.a); } const P = this.flag.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 4 - T * 5) * 0.09 * P.getX(i)); P.needsUpdate = true; }
    }
    // the townsmen who have turned out with their own guns
    for (const [x, z, an, y, pose, pt] of this.extra || []) { const G = grip(pose, pt); if (ng < 140 && G) lay(this.guns, ng++, { x, z, a: an }, y, [G[0], G[1], G[2]], [G[3] - G[0], G[4] - G[1], G[5] - G[2]], -0.06); } if (this.extra) this.extra.length = 0;
    // blood: a pool that spreads under each man down, and spatters round where he was hit
    { let n = 0; const B = this.blood, e0 = new THREE.Euler(); for (const list of [this.dead, this.ours, this.foes]) for (const a of list) { const down = list === this.dead; if (!down && a.st !== "dying" && !(a.bled > 0)) continue; if (!down && a.st !== "dying") { a.bled -= 0.016; } const age = down ? a.t + 1.3 : a.st === "dying" ? a.t : 0.4, y = c.ground(a.x, a.z) + 0.035 + (a.h || 0), sd = a.seed * 97;
        const spot = (ox, oz, r) => { if (n >= 320 || r <= 0.01) return; q.setFromEuler(e0.set(0, sd + ox * 7, 0)); B.setMatrixAt(n++, m.compose(p.set(a.x + ox, y, a.z + oz), q, this.vd.set(r, 1, r * 0.8))); };
        if (down || a.st === "dying") spot(0.25 * Math.sin(sd), 0.25 * Math.cos(sd), Math.min(0.62, 0.1 + age * 0.06) * (0.75 + (sd % 1) * 0.5));
        for (let k = 0; k < 4; k++) { const an = sd + k * 1.9, rr = 0.5 + ((sd * (k + 2)) % 1) * 0.9; spot(Math.sin(an) * rr, Math.cos(an) * rr, Math.min(1, age * 2.5) * (0.06 + ((sd * (k + 5)) % 1) * 0.1)); } }
      B.count = n; B.instanceMatrix.needsUpdate = true; }
    this.guns.count = ng; this.blades.count = nb; this.pole.count = np; for (const im of [this.guns, this.blades, this.pole]) im.instanceMatrix.needsUpdate = true;
  }
}
