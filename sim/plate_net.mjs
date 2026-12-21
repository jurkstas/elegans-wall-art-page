export const R = 24, END = [1.686, 0.616, 3.984, 0.877]; const E = R + 2, R2 = R * R;
export class PlateNet {
  constructor(P, { tol = 0, offset = 0, mulOffset = 0, knee = Infinity, leak = 100, seed = 1, h = 0.00025 } = {}) {
    let s = (seed * 2654435761) >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s / 4294967296) * 2 - 1; }, row = (f) => Float64Array.from({ length: E }, f), e = () => 1 + tol * rnd(), z = () => new Float64Array(E), four = (f) => Array.from({ length: 4 }, () => row(f)); for (let i = 0; i < 9; i++) rnd();
    Object.assign(this, { P, leak, knee, h, V: 0, bend: new Float64Array(R), k: z(), m: z(), C: z(), u: z(), w: z(), p: z(), off: row(() => offset * rnd()), mo: four(() => mulOffset * rnd()), mg: four(e), a: Array.from({ length: 6 }, () => row(e)) });
    const [a, a2, b, g] = END, ladder = () => { const lo = row(() => 1), mid = row(() => 2), hi = row(() => 1); lo[0] = mid[0] = 0; hi[E - 1] = mid[E - 1] = 0; return { lo, mid, hi }; };
    const there = ladder(), back = ladder(); for (const D of [there, back]) { D.mid[1] = D.mid[R] = b; } there.hi[0] = there.lo[E - 1] = a; there.hi[1] = there.lo[R] = g; back.lo[1] = back.hi[R] = a; back.lo[2] = back.hi[R - 1] = g;
    this.far = [a2 * e(), a2 * e(), a2 * e(), a2 * e()]; for (const D of [there, back]) for (const k of ["lo", "mid", "hi"]) D[k] = D[k].map((x) => x * e()); this.there = there; this.back = back;
  }
  step(want, dt) {
    const { P, bend: b, k, m, C, u, w, p, a, mo, mg, knee, off, there: D, back: B, far } = this, K = Math.ceil(dt / this.h - 1e-6), h = dt / K, G = P.lag, slow = 1 - Math.exp(-h * this.leak);
    const flat = (x, F) => (knee === Infinity ? x : knee * F * Math.tanh(x / knee / F)), mul = (j, r, x, F) => mg[j][r] * flat(k[r], 16) * flat(x, F) + mo[j][r] * 16 * F; // F: full scale
    for (let q = 0; q < K; q++) {
      for (let r = 1; r <= R; r++) { k[r] = b[r - 1]; m[r] = (want[r - 1] - b[r - 1] + off[r]) / G; }
      let c = 0; for (let r = 1; r <= R; r++) { const d = mul(0, r, ((m[r + 1] * a[0][r] - m[r - 1] * a[1][r]) / 2) * R, 100 / G) / R; C[r] = c + d / 2; c += d; }
      this.V += slow * (-P.grip * c - this.V); for (let r = 1; r <= R; r++) u[r] = mul(1, r, C[r] * a[2][r] - ((r - 0.5) / R) * c * a[3][r], 50 / G);
      for (let r = 0; r < E; r++) w[r] = ((r ? D.lo[r] * m[r - 1] : 0) - D.mid[r] * m[r] + (r < E - 1 ? D.hi[r] * m[r + 1] : 0)) * R2 + u[r]; w[0] += far[0] * m[2] * R2; w[E - 1] += far[1] * m[R - 1] * R2;
      let t = 0, mean = 0; for (let r = 1; r <= R; r++) { const d = mul(2, r, w[r], 2000 / G) / R; C[r] = t + d / 2; t += d; mean += C[r] / R; } for (let r = 1; r <= R; r++) p[r] = mul(3, r, this.V + C[r] - mean, 1);
      for (let r = 1; r <= R; r++) b[r - 1] += h * ((B.lo[r] * w[r - 1] - B.mid[r] * w[r] + B.hi[r] * w[r + 1]) * R2 + (r === 1 ? p[2] * a[4][1] - p[1] * a[5][1] : r === R ? p[R] * a[4][R] - p[R - 1] * a[5][R] : (p[r + 1] * a[4][r] - p[r - 1] * a[5][r]) / 2) * R);
      b[1] += h * far[2] * w[0] * R2; b[R - 2] += h * far[3] * w[E - 1] * R2;
    }
    return b;
  }
}
