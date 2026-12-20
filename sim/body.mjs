// A springy worm body lying on a plate, as a measuring stick for the circuit: not a part of the piece. Muscles pull, the body resists bending, the plate resists sliding.
// 25 stiff pieces joined at the 24 muscle rows. Inertia is far too small to matter in a worm of 1 mm, so at every moment all forces add up to zero.
// Units: body lengths and seconds. "lag" = sideways drag x length^4 / bending stiffness, in seconds: how slowly the plate lets the body bend.
// SOURCES, each marked as measured, published or assumed
//   body length 1 mm                                  published, round number
//   bending stiffness 9.5e-14 N m2                    published, measured: Fang-Yen et al. 2010 (PNAS, PMC2996704). Denham et al. 2018 (PMC6158217) use 2e-14, an estimate
//   sideways drag on agar 128 N s/m2 (0.128 kg/s over 1 mm)  published, calculated: Boyle et al. 2012 (doi 10.3389/fncom.2012.00010), from a drag measured on glass fibres and a ratio of 40
//   sideways drag in water 3.3 x viscosity            published, calculated: Fang-Yen et al. 2010
//   grip (sideways / lengthwise): agar 80             measured by us on recordings (run_slip.mjs); water 1.5  published
//   internal damping                                  published as too small to measure (Fang-Yen): left out
//   pull: how strongly the muscles act                ASSUMED, set so that the bends come out as large as in real worms
export const PLATES = { agar: { grip: 80, lag: 1350 }, "agar, soft body": { grip: 80, lag: 6400 }, "thin gel": { grip: 10, lag: 100 }, water: { grip: 1.5, lag: 0.035 } };
const R = 24, N = R + 1, M = N + 2, len = Float64Array.from({ length: N }, (_, i) => (i === 0 || i === N - 1 ? 0.5 : 1) / R), ds = 1 / R;
export class Body {
  constructor({ grip, lag }) { this.grip = grip; this.k = 1 / (lag * ds); this.th = new Float64Array(N); this.bend = new Float64Array(R); this.A = Array.from({ length: M }, () => new Float64Array(M)); this.b = new Float64Array(M); this.J = [new Float64Array(M), new Float64Array(M)]; }
  // want: the bend each row would take with no plate, in radians per body length. Moves the body on by dt seconds
  step(want, dt) {
    const { A, b, J, th, k, grip } = this, K = 1 / grip; for (const r of A) r.fill(0); b.fill(0); const [X, Y] = J; X.fill(0); Y.fill(0); X[0] = 1; Y[1] = 1;
    for (let i = 0; i < N; i++) { const c = Math.cos(th[i]), s = Math.sin(th[i]), h = len[i] / 2, q = i + 2; X[q] -= h * s; Y[q] += h * c; // speed of the middle of piece i
      const xx = len[i] * (K * c * c + s * s), xy = len[i] * (K - 1) * c * s, yy = len[i] * (K * s * s + c * c); // drag: 1 sideways, 1/grip lengthwise
      for (let p = 0; p <= q; p++) { const u = xx * X[p] + xy * Y[p], v = xy * X[p] + yy * Y[p]; for (let m = 0; m <= p; m++) A[p][m] += u * X[m] + v * Y[m]; }
      A[q][q] += len[i] ** 3 / 12; X[q] -= h * s; Y[q] += h * c; }
    for (let j = 1; j < N; j++) { const p = j + 2, e = k * (th[j] - th[j - 1] - want[j - 1] * ds); b[p] -= e; b[p - 1] += e; A[p][p] += dt * k; A[p - 1][p - 1] += dt * k; A[p][p - 1] -= dt * k; }
    for (let i = 0; i < M; i++) { for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let m = 0; m < j; m++) s -= A[i][m] * A[j][m]; A[i][j] = i === j ? Math.sqrt(s) : s / A[j][j]; } let s = b[i]; for (let m = 0; m < i; m++) s -= A[i][m] * b[m]; b[i] = s / A[i][i]; }
    for (let i = M - 1; i >= 0; i--) { let s = b[i]; for (let m = i + 1; m < M; m++) s -= A[m][i] * b[m]; b[i] = s / A[i][i]; }
    for (let i = 0; i < N; i++) th[i] += dt * b[i + 2]; for (let r = 0; r < R; r++) this.bend[r] = (th[r + 1] - th[r]) / ds; return this.bend;
  }
}
