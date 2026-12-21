import { PlateNet } from "./plate_net.mjs";
export const PLATES = { agar: { grip: 80, lag: 1350 }, "agar, soft body": { grip: 80, lag: 6400 }, "thin gel": { grip: 10, lag: 100 }, water: { grip: 1.5, lag: 0.035 } };
const R = 24, N = R + 1, M = N + 2, len = Float64Array.from({ length: N }, (_, i) => (i === 0 || i === N - 1 ? 0.5 : 1) / R), ds = 1 / R;
export class Body {
  constructor({ grip, lag, model = "full" }) { this.model = model; this.grip = grip; this.k = 1 / (lag * ds); this.th = new Float64Array(N); this.bend = new Float64Array(R); this.A = Array.from({ length: M }, () => new Float64Array(M)); this.b = new Float64Array(M); this.J = [new Float64Array(M), new Float64Array(M)]; }
  step(want, dt) {
    if (this.model === "none") { this.bend.set(want); return this.bend; } const flat = this.model === "drag";
    const { A, b, J, th, k, grip } = this, K = 1 / grip; for (const r of A) r.fill(0); b.fill(0); const [X, Y] = J; X.fill(0); Y.fill(0); X[0] = 1; Y[1] = 1;
    for (let i = 0; i < N; i++) { const c = flat ? 1 : Math.cos(th[i]), s = flat ? 0 : Math.sin(th[i]), h = len[i] / 2, q = i + 2; X[q] -= h * s; Y[q] += h * c; // speed of the middle of piece i
      const xx = len[i] * (K * c * c + s * s), xy = len[i] * (K - 1) * c * s, yy = len[i] * (K * s * s + c * c); // drag: 1 sideways, 1/grip lengthwise
      for (let p = 0; p <= q; p++) { const u = xx * X[p] + xy * Y[p], v = xy * X[p] + yy * Y[p]; for (let m = 0; m <= p; m++) A[p][m] += u * X[m] + v * Y[m]; }
      A[q][q] += len[i] ** 3 / 12; X[q] -= h * s; Y[q] += h * c; }
    for (let j = 1; j < N; j++) { const p = j + 2, e = k * (th[j] - th[j - 1] - want[j - 1] * ds); b[p] -= e; b[p - 1] += e; A[p][p] += dt * k; A[p - 1][p - 1] += dt * k; A[p][p - 1] -= dt * k; }
    for (let i = 0; i < M; i++) { for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let m = 0; m < j; m++) s -= A[i][m] * A[j][m]; A[i][j] = i === j ? Math.sqrt(s) : s / A[j][j]; } let s = b[i]; for (let m = 0; m < i; m++) s -= A[i][m] * b[m]; b[i] = s / A[i][i]; }
    for (let i = M - 1; i >= 0; i--) { let s = b[i]; for (let m = i + 1; m < M; m++) s -= A[m][i] * b[m]; b[i] = s / A[i][i]; }
    for (let i = 0; i < N; i++) th[i] += dt * b[i + 2]; for (let r = 0; r < R; r++) this.bend[r] = (th[r + 1] - th[r]) / ds; return this.bend;
  }
}
export const REAL = { tol: 0.01, offset: 0.05, mulOffset: 0.002 };
export const onPlate = (p) => (p ? { ...PLATES[p[0]], pull: +p[1], ...(p[2] === "circuit" && { make: (seed = 1) => new PlateNet(PLATES[p[0]], { ...REAL, seed }) }) } : null);
