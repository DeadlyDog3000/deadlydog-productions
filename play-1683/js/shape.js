// The pieces everything built in code is put together from: painted boxes, roofs, windows, chimneys.
import * as THREE from "../lib/three.module.min.js";
import { mergeGeometries, mergeVertices } from "../lib/utils/BufferGeometryUtils.js";

// what a face is made of; the shader reads it
export const S = { plain: 0, glass: 1, brick: 2, roof: 3, wood: 4, plaster: 5, stone: 6, thatch: 7, lamp: 8, cloth: 9, leaf: 10, lawn: 11, gravel: 12, flags: 13, soil: 14, pond: 15, sheet: 16, veg: 22, bloom: 23 };
export const surfOf = n => /glass/.test(n) ? S.glass : /brick/.test(n) ? S.brick : /tiles|roof/.test(n) ? S.roof : /wood|log/.test(n) ? S.wood : /plaster/.test(n) ? S.plaster : /stone|clay/.test(n) ? S.stone : S.plain;

const _c = new THREE.Color();
export function paint(g, color, surf, own) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), s = new Float32Array(n).fill(surf);
  _c.set(color); for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
  if (own) c.set(own);                     // (a Reckoning model carries its own paint, point by point)
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setAttribute("aSurf", new THREE.BufferAttribute(s, 1));
  for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color", "aSurf"].includes(k)) g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
}

export class Builder {
  constructor() { this.parts = []; this.smoke = []; }
  add(g, color, surf = S.plain, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
    g = paint(g, color, surf); g.applyMatrix4(m); this.parts.push(g); return this;
  }
  // a box standing on y
  box(w, h, d, color, surf, x = 0, y = 0, z = 0, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, surf, x, y, z, ry); }
  cyl(r0, r1, h, color, surf, x = 0, y = 0, z = 0, n = 14) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), color, surf, x, y, z); }
  ball(r, color, surf, x, y, z, sy = 1) { return this.add(new THREE.SphereGeometry(r, 10, 7).scale(1, sy, 1), color, surf, x, y, z); }
  // a pitched roof, ridge along x, with gable ends of the wall's own stuff
  roof(w, d, h, color, surf, x, y, z, { over = 0.4, gable = null, gsurf = S.plaster, ry = 0, hip = 0, thick = 0.16 } = {}) {
    const W = w / 2 + over, D = d / 2 + over, drop = h * over / (d / 2), t = thick, H = w / 2 * hip;
    const P = [], q = (...v) => { for (const i of [0, 1, 2, 0, 2, 3]) P.push(...v[i]); }, tri = (...v) => { for (const a of v) P.push(...a); };
    const r0 = [-W + H, h + t, 0], r1 = [W - H, h + t, 0], f0 = [-W, -drop + t, D], f1 = [W, -drop + t, D], b0 = [-W, -drop + t, -D], b1 = [W, -drop + t, -D];
    const dn = v => [v[0], v[1] - t * 1.3, v[2]];
    q(f0, f1, r1, r0); q(b1, b0, r0, r1); q(dn(f0), dn(f1), f1, f0); q(dn(b1), dn(b0), b0, b1); q(dn(b0), dn(b1), dn(f1), dn(f0));
    if (hip) { tri(f1, b1, r1); tri(b0, f0, r0); q(dn(f1), dn(b1), b1, f1); q(dn(b0), dn(f0), f0, b0); }
    else { q(dn(f1), dn(r1), r1, f1); q(dn(r1), dn(b1), b1, r1); q(dn(r0), dn(f0), f0, r0); q(dn(b0), dn(r0), r0, b0); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    this.add(g, color, surf, x, y, z, ry);
    if (gable !== null && !hip) {
      const G = [], a = w / 2, b = d / 2;
      G.push(a, 0, b, a, 0, -b, a, h, 0, -a, 0, -b, -a, 0, b, -a, h, 0);
      const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(G, 3)); gg.computeVertexNormals();
      this.add(gg, gable, gsurf, x, y, z, ry);
    }
    return this;
  }
  // a row of windows on the wall facing +z (or -z) at depth z
  windows(n, w, y, z, { ww = 0.8, wh = 1.3, frame = 0xd9d2c0, face = 1, x = 0, sill = true, lintel = null } = {}) {
    for (let i = 0; i < n; i++) {
      const wx = x + (n === 1 ? 0 : -w / 2 + w * i / (n - 1));
      this.box(ww + 0.16, wh + 0.16, 0.08, frame, S.plain, wx, y - 0.08, z + face * 0.02);
      for (const s of [-1, 1]) this.box(ww / 2 - 0.05, wh - 0.04, 0.06, 0x39424a, S.glass, wx + s * ww / 4, y + 0.02, z + face * 0.06);
      if (sill) this.box(ww + 0.3, 0.1, 0.22, lintel ?? frame, S.stone, wx, y - 0.16, z + face * 0.08);
      if (lintel !== null) this.box(ww + 0.3, 0.2, 0.14, lintel, S.stone, wx, y + wh + 0.06, z + face * 0.05);
    }
    return this;
  }
  stack(h, color, x, y, z, w = 0.6, smoke = 0.5) { this.box(w, h, w, color, S.brick, x, y, z); this.box(w + 0.16, 0.16, w + 0.16, color, S.stone, x, y + h - 0.3, z); this.cyl(0.11, 0.09, 0.4, 0x9a5b3c, S.plain, x, y + h, z, 7); this.smoke.push([x, y + h + 0.5, z, smoke]); return this; }
  done() { const raw = mergeGeometries(this.parts); for (const p of this.parts) p.dispose(); const g = mergeVertices(raw, 1e-4); raw.dispose(); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.smoke = this.smoke; return g; }
}

export const THATCH = 0x9b8556, PLASTER = 0xd8cbb0, OAK = 0x4b3626, BRICK = 0x8c4a35, SLATE = 0x4d545c, STONE = 0x9b9484, SOOTBRICK = 0x74412f, IRON = 0x2b2d2f, CREAM = 0xcfc4a6;
