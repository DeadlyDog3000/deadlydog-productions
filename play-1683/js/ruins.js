// What a fire leaves: the house comes down in front of you, and the rubble lies there until it is cleared.
import * as THREE from "../lib/three.module.min.js";
import { S, Builder } from "./shape.js";

// the heap itself: broken walls, a chimney left standing, charred beams, ash. w and d in tiles; hi is how many storeys stood there
export function rubble(w, d, seed, hi = 2) {
  let n = (seed * 9301 + 49297) % 233280; const R = () => (n = (n * 9301 + 49297) % 233280) / 233280, b = new Builder(), W = w * 8 * 0.74, D = d * 8 * 0.74, SOOT = [0x4b352d, 0x3d302b, 0x55504a, 0x5c4034], CHAR = 0x17130f;
  b.add(new THREE.SphereGeometry(1, 10, 6).scale(W * 0.6, 0.34, D * 0.6), 0x2c2825, S.soil, 0, 0.02, 0);
  for (let k = 0; k < 4 + w * d; k++) { const r = 0.8 + R() * 1.3; b.add(new THREE.SphereGeometry(1, 7, 5).scale(r, 0.35 + R() * 0.45, r * (0.7 + R() * 0.6)), R() < 0.5 ? 0x5a3d33 : 0x47423d, R() < 0.6 ? S.brick : S.stone, (R() - 0.5) * W * 0.8, 0.1, (R() - 0.5) * D * 0.8, R() * 3); }
  // what is left of the walls: ragged, highest at the corners
  const top = Math.min(6.5, 1.6 + hi * 1.1);
  for (const [x0, z0, x1, z1] of [[-W / 2, D / 2, W / 2, D / 2], [W / 2, D / 2, W / 2, -D / 2], [W / 2, -D / 2, -W / 2, -D / 2], [-W / 2, -D / 2, -W / 2, D / 2]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), col = SOOT[Math.floor(R() * 4)]; let u = 0;
    while (u < len - 0.3) { const l = Math.min(len - u, 0.7 + R() * 1.5), e = Math.min(u, len - u - l) / len, h = R() < 0.22 ? 0 : (e < 0.12 ? 0.5 + R() * 0.5 : R() * R() * 0.8) * top + 0.25, f = (u + l / 2) / len;
      if (h) { b.box(l + 0.02, h, 0.34, col, S.brick, x0 + (x1 - x0) * f, 0, z0 + (z1 - z0) * f, ry); if (h > 1.2 && R() < 0.6) b.box(l * 0.45, 0.3 + R() * 0.6, 0.34, col, S.brick, x0 + (x1 - x0) * (f + (R() - 0.5) * l * 0.5 / len), h, z0 + (z1 - z0) * (f + (R() - 0.5) * l * 0.5 / len), ry);
        if (h > 2.6 && l > 1.1) b.box(0.6, 0.95, 0.4, 0x0c0a09, S.plain, x0 + (x1 - x0) * f, 1.1, z0 + (z1 - z0) * f, ry); }        // (a window with nothing behind it)
      u += l; }
  }
  // the chimney, black and alone
  for (let k = 0; k < (w * d > 2 ? 2 : 1); k++) { const x = (R() - 0.5) * W * 0.5, z = (R() - 0.5) * D * 0.4, h = top + 1.5 + R() * 2.5; b.box(0.85, h, 0.85, 0x3a2c27, S.brick, x, 0, z, 0.1); b.box(1.25, 0.9, 1.05, 0x3a2c27, S.brick, x, 0, z, 0.1); b.box(0.95, 0.16, 0.95, 0x2c2320, S.stone, x, h - 0.5, z, 0.1); b.smoke.push([x, h + 0.3, z, 0.5]); }
  // the beams, burnt through and fallen anyhow
  for (let k = 0; k < 7 + w * d * 3; k++) { const l = 1.6 + R() * 3.4; b.add(new THREE.BoxGeometry(0.2, 0.2, l), CHAR, S.wood, (R() - 0.5) * W * 0.8, 0.35 + R() * 0.5 + (R() < 0.3 ? l * 0.2 : 0), (R() - 0.5) * D * 0.8, R() * 6.3, (R() - 0.5) * (R() < 0.3 ? 1.5 : 0.35)); }
  for (let k = 0; k < 2; k++) { const x = (R() - 0.5) * W * 0.6, z = (R() - 0.5) * D * 0.6, ry = R() * 3; b.box(0.2, 2.1, 0.2, CHAR, S.wood, x, 0, z, ry); b.add(new THREE.BoxGeometry(0.2, 0.2, 2.6), CHAR, S.wood, x + Math.sin(ry) * 0.9, 1.5, z + Math.cos(ry) * 0.9, ry, 0.75); }
  for (let k = 0; k < 14; k++) b.box(0.22, 0.11, 0.11, 0x6a4034, S.brick, (R() - 0.5) * W * 1.15, 0.02, (R() - 0.5) * D * 1.15, R() * 3);
  for (let k = 0; k < 5; k++) b.box(0.2, 0.08, 0.2, 0xff7a2a, S.lamp, (R() - 0.5) * W * 0.6, 0.3 + R() * 0.25, (R() - 0.5) * D * 0.6, R() * 3);
  return b.done();
}

// the fall: the house as it stood, blackened, sagging, then down
export class Ruins {
  constructor(world) { this.w = world; this.falls = []; }
  fall(o, shapes, G) {
    if (o.cx == null) return; const g = new THREE.Group(), a = o.rot * Math.PI / 2 + (o.skew || 0); g.position.set(o.cx, o.y, o.cz); g.rotation.y = a;
    for (const [name, dx, dz, t] of shapes) { const src = G[name]; if (!src || !src.attributes.color) continue; const q = new THREE.BufferGeometry(); for (const k of ["position", "normal", "aSurf"]) if (src.attributes[k]) q.setAttribute(k, src.attributes[k]); if (src.index) q.setIndex(src.index);
      const c = new Float32Array(src.attributes.color.array); for (let i = 0; i < c.length; i += 3) { const l = (c[i] + c[i + 1] + c[i + 2]) / 3 * 0.3; c[i] = c[i] * 0.2 + l; c[i + 1] = c[i + 1] * 0.14 + l * 0.9; c[i + 2] = c[i + 2] * 0.1 + l * 0.8; } q.setAttribute("color", new THREE.BufferAttribute(c, 3));
      const m = new THREE.Mesh(q, this.w.mat); m.position.set(dx, 0, dz); m.rotation.y = t; m.castShadow = true; g.add(m); }
    if (!g.children.length) return; this.w.scene.add(g); this.falls.push({ g, t: 0, o: { x: o.cx, y: o.y, z: o.cz, r: Math.max(o.w, o.d) * 4 }, lean: [(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3], hit: false, born: performance.now() });
  }
  tick(dt) {
    // (a fall never outstays its welcome: with the clock stopped, or a frame that never comes, the blackened house is taken away after a few seconds all the same, so that no piece of it is left standing on the plot)
    if (this.falls.length) { const now = performance.now(), old = this.falls.filter(f => now - f.born > 8000); if (old.length) { for (const f of old) { this.w.scene.remove(f.g); for (const m of f.g.children) m.geometry.dispose(); } this.falls = this.falls.filter(f => !old.includes(f)); } }
    if (!this.falls.length || !dt) return; const W = this.w, R = Math.random;
    for (const f of this.falls) { f.t += dt; const u = Math.min(1, f.t / 2.7), g = f.g, { x, y, z, r } = f.o;
      if (u < 0.4) { const k = u / 0.4; g.scale.set(1, 1 - 0.07 * k, 1); g.rotation.z = Math.sin(f.t * 43) * 0.007 * k; g.rotation.x = Math.cos(f.t * 37) * 0.006 * k; if (R() < dt * 9) W.puff(x + (R() - 0.5) * r, y + 3 + R() * 6, z + (R() - 0.5) * r, { s: 5 + R() * 4, life: 4, vy: 3, a: 0.4, dark: 1 }); }
      else { const e = Math.pow((u - 0.4) / 0.6, 2.3); g.scale.set(1 + 0.07 * e, Math.max(0.03, 0.93 * (1 - e)), 1 + 0.07 * e); g.rotation.z = f.lean[0] * e; g.rotation.x = f.lean[1] * e; g.position.y = y - 0.3 * e;
        if (e > 0.45 && !f.hit) { f.hit = true; W.onFall?.(f.o); for (let k = 0; k < 26; k++) { const a = R() * 6.283, d = r * (0.3 + R() * 0.9); W.puff(x + Math.cos(a) * d, y + 0.6 + R() * 2.4, z + Math.sin(a) * d, { s: 6 + R() * 7, life: 3.5 + R() * 3, vx: Math.cos(a) * (3 + R() * 5), vz: Math.sin(a) * (3 + R() * 5), vy: 0.6 + R() * 2.4, a: 0.5, dark: k % 3 ? 1 : 0, drag: 1.4 }); } for (let k = 0; k < 4; k++) (W.fires ||= []).push({ x: x + (R() - 0.5) * r, z: z + (R() - 0.5) * r, w: 2.2, y, t: 2 + R() * 6 }); W.flameKey = null; } } }
    for (const f of this.falls) if (f.t >= 2.7) { W.scene.remove(f.g); for (const m of f.g.children) m.geometry.dispose(); } this.falls = this.falls.filter(f => f.t < 2.7);
  }
}
