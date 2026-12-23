import { WormSim } from "./worm.mjs"; import { PlateNet } from "./plate_net.mjs";
export function fastPlate(module, x) {
  if (x.constructor !== PlateNet || x.knee !== Infinity || x.fast) return x; const memory = new WebAssembly.Memory({ initial: 2, maximum: 2 }), E = new WebAssembly.Instance(module, { env: { memory } }).exports, at = 65536; if (E.__heap_base.value > at) throw new Error("WebAssembly code needs more room");
  let top = at; const move = (y) => { const z = new Float64Array(memory.buffer, top, y.length); z.set(y); top += z.byteLength; return z; };
  for (const k of ["k", "m", "C", "u", "w", "p", "off"]) x[k] = move(x[k]); for (const k of ["mo", "mg", "a"]) x[k] = x[k].map(move); for (const D of [x.there, x.back]) for (const k of ["lo", "mid", "hi"]) D[k] = move(D[k]);
  x.bend = move(x.bend); const want = move(new Float64Array(24)); x.far = move(Float64Array.from(x.far)); const q = move(Float64Array.of(x.V, x.P.grip, x.P.lag, 0)); Object.defineProperty(x, "V", { get: () => q[0], set: (y) => { q[0] = y; }, configurable: true }); x.fast = true;
  x.step = (bends, dt) => { const K = Math.ceil(dt / x.h - 1e-6), h = dt / K; q[3] = 1 - Math.exp(-h * x.leak); want.set(bends); E.plate(at, K, h); return x.bend; }; return x;
}
const PTR = ["v", "out", "drive", "base", "gc", "shift", "slow", "extraG", "extraI", "i0", "i1", "g0", "g1", "v0", "sg", "gg", "uf", "us", "tf", "ts", "clampV", "table", "sp", "pre", "ga", "gb", "muscles", "clampI"];
export const fastSim = (module) => class FastSim extends WormSim {
  constructor(...a) {
    super(...a); if (this.plate) fastPlate(module, this.plate.body); const { n, tempo: tp, curves, kind } = this, m = tp.muscles.length, N = n + (n & 1), zero = (k) => new Float64Array(k), pad = (x, k = N) => { const y = zero(k); y.set(x); return y; }, int = (x) => Uint32Array.from(x);
    const c0 = curves[0].pos; for (const c of curves) for (const q of [c.pos, c.neg]) if (q.x0 !== c0.x0 || q.dx !== c0.dx || q.y.length !== c0.y.length) throw new Error("cell curves on different grids");
    const len = c0.y.length, tables = zero(2 * len * curves.length); curves.forEach((c, k) => c.pos.y.forEach((y, j) => { tables[2 * (k * len + j)] = y; tables[2 * (k * len + j) + 1] = c.neg.y[j]; }));
    const A = { v: pad(this.v), out: pad(this.out, 2 * n + 48), drive: pad(this.drive), base: pad(this.base), gc: pad(this.gc), shift: pad(this.offset), slow: pad(this.slow), extraG: zero(N), extraI: zero(N), i0: zero(N), i1: zero(N), g0: zero(N), g1: zero(N), v0: zero(N),
      sg: this.sg, gg: this.gg, uf: tp.uf, us: tp.us, tf: zero(m), ts: zero(m), clampV: zero(N), tables, table: new Uint32Array(n), sp: this.sp, pre: int(this.pre), ga: int(this.ga), gb: int(this.gb), muscles: int(tp.muscles), clampI: new Uint32Array(N), kfs: tp.kfs ?? new Float64Array(m).fill(tp.kf), kss: tp.kss ?? new Float64Array(m).fill(tp.ks) };
    let top = 65536 + 512; const place = {}; for (const [k, x] of Object.entries(A)) { place[k] = top; top = (top + x.byteLength + 15) & ~15; }
    const memory = new WebAssembly.Memory({ initial: Math.ceil(top / 65536), maximum: Math.ceil(top / 65536) }), B = memory.buffer, E = (this.code = new WebAssembly.Instance(module, { env: { memory } }).exports); if (E.__heap_base.value > 65536) throw new Error("WebAssembly code needs more room");
    for (const [k, x] of Object.entries(A)) { A[k] = new x.constructor(B, place[k], x.length); A[k].set(x); } for (let i = 0; i < n; i++) A.table[i] = place.tables + kind[i] * len * 16;
    const at = (this.at = 65536), head = new Uint32Array(B, at, 36); PTR.forEach((k, i) => (head[i] = place[k])); this.head = head; head.set([n, this.gg.length, m, 0, tp.serotonin, tp.arousal, 0, len], 28);
    new Float64Array(B, at + 144, 8).set([this.vmid, c0.x0, c0.dx, tp.g, tp.full, tp.kf, tp.ks, this.noise]); new Uint32Array(B, at + 208, 2).set([place.kfs, place.kss]);
    head[34] = this.seedNow(); this.rand = () => { let x = head[34]; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; head[34] = x; return x / 4294967296 - 0.5; };
    const own = (k, len2) => new Float64Array(B, place[k], len2 ?? n); Object.assign(this, { v: own("v"), out: own("out", 2 * n + 48), drive: own("drive"), base: own("base"), gc: own("gc"), offset: own("shift"), slow: own("slow"), extraG: own("extraG"), extraI: own("extraI"), sg: A.sg, gg: A.gg }); tp.uf = A.uf; tp.us = A.us; this.clampI = A.clampI; this.clampV = A.clampV;
  }
  step(dt) {
    const { code: E, at, head } = this, a = dt / 0.4, b = this.noise * Math.sqrt(2 * a) * Math.sqrt(12); E.drift(at, a, b); this.senses(dt);
    const C = this.clamp; head[31] = C ? C.length : 0; if (C) for (let k = 0; k < C.length; k++) { this.clampI[k] = C[k][0]; this.clampV[k] = C[k][1]; }
    E.advance(at, dt); this.t += dt; this.feel(dt);
  }
};
