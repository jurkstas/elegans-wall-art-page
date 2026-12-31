import { bodyCurve, crawler } from "../app/layout.js";
const shapes = await (await fetch(new URL("../data/body_shapes.json", import.meta.url))).json(), N = 100, M = 5, sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length;
export const HZ = 16; const DT = 1 / HZ;
export function ourModes(rows, every) {
  const B = bodyCurve(N), out = []; let lost = 0, all = 0;
  for (let t = 0; t < (rows.length - 1) * every; t += DT) { const p = t / every, i = Math.floor(p), f = p - i; B.update(rows[i].map((v, r) => v + (rows[i + 1][r] - v) * f)); const m = mean([...B.turn]), th = Array.from(B.turn, (v) => v - m), a = Array.from({ length: M }, (_, k) => th.reduce((s, v, j) => s + v * shapes[j][k], 0)); out.push(a); const e = sum(th.map((v) => v * v)); all += e; lost += e - sum(a.map((v) => v * v)); }
  return { modes: out, lost: lost / all };
}
function moves(modes) {
  const a = modes.map((x) => x), n = a.length; for (let i = 1; i < n; i++) if (!a[i]) { let j = i; while (j < n && !a[j]) j++; if (a[i - 1] && j < n && j - i <= 8) for (let k = i; k < j; k++) { const f = (k - i + 1) / (j - i + 1); a[k] = a[i - 1].map((v, q) => v + (a[j][q] - v) * f); } else i = j; }
  const P = 60, F = Array(n).fill(null); let c = null;
  for (let i = 0; i < n; i++) { if (!a[i]) { c = null; continue; } if (!c) c = crawler();
    const th = new Float64Array(P), x = new Float64Array(P + 1), y = new Float64Array(P + 1); for (let k = 0; k < P; k++) { const j = Math.min(N - 1, Math.round(((k + 0.5) / P) * N - 0.5)); for (let q = 0; q < M; q++) th[k] += shapes[j][q] * a[i][q]; x[k + 1] = x[k] + Math.cos(th[k]) / P; y[k + 1] = y[k] + Math.sin(th[k]) / P; }
    const mx = mean([...x]), my = mean([...y]); for (let k = 0; k <= P; k++) { x[k] -= mx; y[k] -= my; }
    const px = c.x, py = c.y, h = c.heading, fresh = !F[i - 1]; c.move({ N: P, x, y, turn: th }, DT);
    const p = Math.cos(c.heading), s = Math.sin(c.heading);
    F[i] = { X: Float32Array.from(x, (u, k) => c.x + p * u - s * y[k]), Y: Float32Array.from(x, (u, k) => c.y + s * u + p * y[k]), a: a[i], v: fresh ? 0 : -((c.x - px) * Math.cos(h) + (c.y - py) * Math.sin(h)) / DT, go: fresh ? 0 : Math.hypot(c.x - px, c.y - py) / DT, h: c.heading, bend: Array.from({ length: 24 }, (_, r) => { const lo = Math.max(0, Math.round(r * 2.5 - 2.5)), hi = Math.min(P - 1, lo + 6); return ((th[hi] - th[lo]) / (hi - lo)) * P; }) }; }
  return F;
}
const smooth = (x, w) => x.map((_, i) => { let s = 0, n = 0; for (let k = -w; k <= w; k++) if (x[i + k] != null) { s += x[i + k]; n++; } return x[i] == null ? null : s / n; });
export const track = (modes) => { const F = moves(modes), v = smooth(F.map((f) => (f ? f.v : null)), HZ >> 1); return { F, v }; };
