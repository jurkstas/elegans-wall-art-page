export const LENGTH_DEFAULTS = { gain_len: 0.2, tau_len: 10 };
export class BodyLength {
  constructor(sim, o = {}) { Object.assign(this, LENGTH_DEFAULTS, o); this.sim = sim; const m = sim.worm.muscle; this.rows = Array.from({ length: 24 }, (_, r) => ["DL", "DR", "VL", "VR"].map((k) => m.get(k + (r + 1))).filter((i) => i !== undefined)); this.slow = null; this.short = new Float64Array(24); }
  common(r) { const o = this.sim.out, ids = this.rows[r]; let s = 0; for (const i of ids) s += o[i]; return s / ids.length; }
  update(dt) { // call after each step; returns the shortening of each row (0.05 = 5 % shorter)
    if (!this.slow) this.slow = Float64Array.from({ length: 24 }, (_, r) => this.common(r));
    const f = dt / this.tau_len; for (let r = 0; r < 24; r++) { const c = this.common(r); this.slow[r] += f * (c - this.slow[r]); this.short[r] = this.gain_len * (c - this.slow[r]); }
    return this.short;
  }
  total() { let s = 0; for (const x of this.short) s += x; return s / 24; } // shortening of the whole body
}
