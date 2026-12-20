// The colours a company carries: its crown's flag as it was flown in these years, painted once and kept.
import * as THREE from "../lib/three.module.min.js";

const W = 240, H = 176, made = {};
const eagle = (x, cx, cy, s, col, two) => {
  x.fillStyle = col; x.strokeStyle = col; x.lineCap = "round";
  x.beginPath(); x.ellipse(cx, cy + 4 * s, 9 * s, 17 * s, 0, 0, 7); x.fill();
  for (const d of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const a = -0.25 - k * 0.3; x.lineWidth = 5.5 * s; x.beginPath(); x.moveTo(cx + d * 6 * s, cy - 4 * s); x.lineTo(cx + d * (8 + Math.cos(a) * 32) * s, cy + (-4 - Math.sin(-a) * 30 + k * 13) * s); x.stroke(); }
    x.lineWidth = 3.5 * s; x.beginPath(); x.moveTo(cx + d * 5 * s, cy + 16 * s); x.lineTo(cx + d * 14 * s, cy + 30 * s); x.stroke();
    for (let t = -1; t <= 1; t++) { x.lineWidth = 2 * s; x.beginPath(); x.moveTo(cx + d * 14 * s, cy + 30 * s); x.lineTo(cx + (d * 17 + t * 4) * s, cy + 36 * s); x.stroke(); }
  }
  x.beginPath(); x.moveTo(cx - 8 * s, cy + 18 * s); x.lineTo(cx, cy + 38 * s); x.lineTo(cx + 8 * s, cy + 18 * s); x.fill();
  for (const d of two ? [-1, 1] : [-1]) { const hx = cx + d * (two ? 9 : 4) * s, hy = cy - 21 * s; x.lineWidth = 6 * s; x.beginPath(); x.moveTo(cx, cy - 8 * s); x.lineTo(hx, hy); x.stroke(); x.beginPath(); x.arc(hx, hy, 5 * s, 0, 7); x.fill(); x.beginPath(); x.moveTo(hx, hy - 3 * s); x.lineTo(hx + d * 12 * s, hy + 1 * s); x.lineTo(hx, hy + 3 * s); x.fill(); }
};
const lily = (x, cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy - 2 * s, 2.6 * s, 8 * s, 0, 0, 7); x.fill(); for (const d of [-1, 1]) { x.beginPath(); x.ellipse(cx + d * 5 * s, cy, 2.2 * s, 5.5 * s, d * 0.6, 0, 7); x.fill(); } x.fillRect(cx - 6 * s, cy + 3 * s, 12 * s, 2.4 * s); x.beginPath(); x.moveTo(cx - 3 * s, cy + 5 * s); x.lineTo(cx, cy + 10 * s); x.lineTo(cx + 3 * s, cy + 5 * s); x.fill(); };
const bands = (x, cols) => cols.forEach((c, k) => { x.fillStyle = c; x.fillRect(0, Math.round(H * k / cols.length), W, Math.ceil(H / cols.length)); });
const field = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
const nordic = (x, f, c) => { field(x, f); x.fillStyle = c; x.fillRect(66, 0, 30, H); x.fillRect(0, H / 2 - 15, W, 30); };
const saltire = (x, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = "butt"; for (const d of [0, 1]) { x.beginPath(); x.moveTo(-10, d ? H + 8 : -8); x.lineTo(W + 10, d ? -8 : H + 8); x.stroke(); } };

const DRAW = {
  hre: x => { field(x, "#e2b93a"); eagle(x, W / 2, H / 2 - 6, 1.75, "#16130f", true); },
  austria: x => bands(x, ["#b3262a", "#ece7d8", "#b3262a"]),
  england: x => { field(x, "#ece7d8"); x.fillStyle = "#b3262a"; x.fillRect(W / 2 - 16, 0, 32, H); x.fillRect(0, H / 2 - 16, W, 32); },
  scotland: x => { field(x, "#2a5a9e"); saltire(x, "#ece7d8", 30); },
  dutch: x => bands(x, ["#b3262a", "#ece7d8", "#27448a"]),
  france: x => { field(x, "#ece7d8"); for (let r = 0; r < 3; r++) for (let k = 0; k < (r % 2 ? 3 : 4); k++) lily(x, (r % 2 ? 60 : 30) + k * 60, 34 + r * 54, 1.9, "#c9a02c"); },
  sweden: x => nordic(x, "#2a5a9e", "#e6c23a"),
  denmark: x => nordic(x, "#b3262a", "#ece7d8"),
  brandenburg: x => { field(x, "#ece7d8"); eagle(x, W / 2, H / 2 - 6, 1.75, "#b3262a", false); },
  poland: x => { field(x, "#b3262a"); eagle(x, W / 2, H / 2 - 6, 1.75, "#ece7d8", false); },
  russia: x => bands(x, ["#ece7d8", "#27448a", "#b3262a"]),
  swiss: x => { field(x, "#b3262a"); x.fillStyle = "#ece7d8"; x.fillRect(W / 2 - 14, 34, 28, H - 68); x.fillRect(W / 2 - 54, H / 2 - 14, 108, 28); },
  ottoman: x => { field(x, "#b3262a"); x.fillStyle = "#ece7d8"; x.beginPath(); x.arc(W / 2 - 6, H / 2, 46, 0, 7); x.fill(); x.fillStyle = "#b3262a"; x.beginPath(); x.arc(W / 2 + 10, H / 2, 38, 0, 7); x.fill(); },
  // the ragged cross of Burgundy
  spain: x => { field(x, "#ece7d8"); saltire(x, "#b3262a", 15); x.fillStyle = "#b3262a"; for (const d of [0, 1]) for (let k = 1; k < 9; k++) { const t = k / 9, px = W * t, py = d ? H * (1 - t) : H * t; x.save(); x.translate(px, py); x.rotate(Math.atan2(d ? -H : H, W)); x.fillRect(-5, k % 2 ? -17 : 5, 10, 12); x.restore(); } },
  // the royal arms on white
  portugal: x => { field(x, "#ece7d8"); const cx = W / 2, cy = H / 2 + 6; const shield = (w, h, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx - w, cy - h); x.lineTo(cx + w, cy - h); x.lineTo(cx + w, cy + h * 0.2); x.quadraticCurveTo(cx + w, cy + h, cx, cy + h * 1.15); x.quadraticCurveTo(cx - w, cy + h, cx - w, cy + h * 0.2); x.fill(); }; shield(44, 48, "#b3262a"); shield(30, 34, "#ece7d8"); x.fillStyle = "#27448a"; for (const [a, b] of [[0, -18], [-16, 0], [16, 0], [0, 0], [0, 18]]) x.fillRect(cx + a - 5, cy + b - 9, 10, 13); x.fillStyle = "#c9a02c"; for (let k = 0; k < 7; k++) { const a = Math.PI * (1 + k / 6); x.fillRect(cx + Math.cos(a) * 37 - 4, cy - 8 - Math.sin(-a) * 0 + (k === 0 || k === 6 ? 0 : -34 + Math.abs(k - 3) * 9) - 3, 8, 8); } x.fillRect(cx - 30, cy - 66, 60, 12); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx - 24 + k * 12, cy - 68, 5, 0, 7); x.fill(); } },
  // Saint Mark's lion, gold on red
  venice: x => { field(x, "#8f2230"); x.strokeStyle = "#c9a02c"; x.lineWidth = 8; x.strokeRect(8, 8, W - 16, H - 16); x.fillStyle = "#c9a02c"; x.lineCap = "round"; const cx = W / 2, cy = H / 2 + 8; x.beginPath(); x.ellipse(cx, cy, 44, 19, 0, 0, 7); x.fill(); x.beginPath(); x.arc(cx - 50, cy - 20, 20, 0, 7); x.fill(); x.lineWidth = 11; for (const lx of [-34, -14, 18, 36]) { x.beginPath(); x.moveTo(cx + lx, cy + 8); x.lineTo(cx + lx - 3, cy + 42); x.stroke(); } x.lineWidth = 6; x.beginPath(); x.moveTo(cx + 42, cy - 4); x.quadraticCurveTo(cx + 78, cy - 10, cx + 66, cy - 46); x.stroke(); x.beginPath(); x.moveTo(cx - 14, cy - 12); x.lineTo(cx + 34, cy - 62); x.lineTo(cx + 26, cy - 10); x.fill(); },
};
export function banner(nation) {
  if (nation in made) return made[nation]; const d = DRAW[nation]; if (!d || typeof document === "undefined") return made[nation] = null;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; d(cv.getContext("2d")); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return made[nation] = t;
}
