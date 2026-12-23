import { WormSim } from "./worm.mjs"; import { gutParts } from "./gut.mjs";

export function gutStepper(parts, start = {}) {
  const names = [...new Set(parts.flatMap((q) => Object.values(q.pins)))].filter((n) => n !== "mid"), idx = new Map(names.map((n, i) => [n, i]));
  const cap = new Float64Array(names.length), x = Object.fromEntries(names.map((n) => [n, start[n] ?? 0]));
  for (const q of parts) if (q.type === "C") cap[idx.get(q.pins[1])] += q.value;
  const Rs = parts.filter((q) => q.type === "R"), Bs = parts.filter((q) => q.type === "IDEAL").map((q) => [q.into, q.value.f]), dI = Object.fromEntries(names.map((n) => [n, 0]));
  const step = (dt) => {
    for (const n of names) dI[n] = 0;
    for (const q of Rs) { const a = q.pins[1], b = q.pins[2], i = ((x[a] ?? 0) - (b === "mid" ? 0 : x[b])) / q.value; dI[a] -= i; if (b !== "mid") dI[b] += i; }
    for (const [n, f] of Bs) dI[n] += f(x);
    for (const n of names) x[n] += (dt * dI[n]) / cap[idx.get(n)];
  };
  return { x, step };
}

export const gutStart = (rings = 9) => Object.fromEntries(Array.from({ length: rings }, (_, k) => [[`gut${k + 1}.v`, -0.9], [`gut${k + 1}.w`, 0.1 - 0.02 * k]]).flat());

export const withGut = (Base) => class extends Base {
  constructor(worm, params, cal, opt = {}) {
    super(worm, params, cal, opt);
    const { parts, G } = gutParts({ fed_gate: 0.4, expel: 30, hose: 1, ...(opt.gut ?? {}), food: 0 }); this.gutParts = parts; // pumping fills the front of the gut (part q.fill in gut.mjs; 0.67, the throat on food, gives the old fixed fill)
    this.G = G; this.gutS = gutStepper(parts, { ...gutStart(G.rings), fed: 1 }); this.gutS.x.pump = 0; this.gutDt = 1e-3; this.gutDue = 0; this.gutLink = opt.gutLink ?? 10;
    const at = (name) => worm.cells.findIndex((c) => c.cell === name);
    this.gutCells = [["AVL.v", at("AVL")], ["DVB.v", at("DVB")], ["ent.v", at("intL")], ["ent.v", at("intR")], ["ent.v", at("anal")]].filter(([, i]) => i >= 0);
    const sph = at("sph"); this.sphRelax = (opt.sphRelax ?? true) && sph >= 0; this.sphCell = sph; this.sphTone = opt.sphTone ?? 0.1;
    const rows = (a, b) => ["dBWML", "dBWMR", "vBWML", "vBWMR"].flatMap((m) => Array.from({ length: b - a + 1 }, (_, k) => at(m + (a + k)))).filter((i) => i >= 0);
    this.sqRows = Array.from({ length: G.rings }, (_, k) => [...rows(4 + 2 * k, 5 + 2 * k), ...(k === G.rings - 1 ? [at("intL"), at("intR")].filter((i) => i >= 0) : [])]);
    this.anusCell = at("anal");
    for (let k = 0; k < G.rings; k++) this.gutS.x[`sq${k + 1}`] = 0; this.gutS.x.anus = 0;
    this.gutMuscle = opt.gutMuscle ?? 4; this.gutRows = [["pbm", rows(17, 24), 1], ["neck", rows(1, 4), 0.26]]; // [stage, muscles, the stage's peak in the gut (JS, 22 Dec)]. No clamp: both stages stay between 0 and about their peak by themselves (smooth parts only)
  }
  gutAct(net) { return 1 / (1 + Math.exp(-this.gutS.x[net] / this.G.act_knee)); }
  senses(dt) {
    super.senses(dt);
    this.gutS.x.pump = this.throat();
    if (this.G.hose) { const o = this.out; this.sqRows.forEach((l, k) => { let t = 0; for (const i of l) t += o[i]; this.gutS.x[`sq${k + 1}`] = t / l.length; }); this.gutS.x.anus = this.anusCell >= 0 ? o[this.anusCell] : 0; } // no clamp: off food it sits at 0 (JS: -0.0002)
    for (this.gutDue += dt; this.gutDue >= this.gutDt / 2; this.gutDue -= this.gutDt) this.gutS.step(this.gutDt);
    if (this.gutMuscle) for (const [net, list, top] of this.gutRows) { const g = (this.gutMuscle * this.gutS.x[net]) / top, e = g * this.padVolts; for (const i of list) { this.extraG[i] += g; this.extraI[i] += e; } }
    for (const [net, i] of this.gutCells) { const g = this.gutLink * this.gutAct(net); this.extraG[i] += g; this.extraI[i] += g * this.padVolts; }
    if (this.sphRelax) { const i = this.sphCell, t = this.gutLink * this.sphTone, g = this.gutLink * this.gutAct("ent.v"); this.extraG[i] += t + g; this.extraI[i] += (t - g) * this.padVolts; }
  }
};
export const GutWormSim = withGut(WormSim);

export function gutJoins(sim, U, m, p, padV, x = sim.gutS.x, len = null) { // x: the gut's start voltages
  const parts = sim.gutParts, id = (r) => r.replace(/[^A-Za-z0-9_]/g, "_"), out = [];
  for (const q of parts) out.push(q.type === "R" ? `R${id(q.ref)} ${q.pins[1]} ${q.pins[2]} ${q.value}` : q.type === "C" ? `C${id(q.ref)} ${q.pins[1]} ${q.pins[2]} ${q.value} IC=${x[q.pins[1]]}` : `B${id(q.ref)} mid ${q.into} I=${q.value.s}`);
  sim.throat(); const throat = sim.throatIds;
  out.push(`* pumping: the throat's mean output, as a voltage on net pump`, `Bpump pump mid V=(${throat.map((i) => `(V(${p(i)})-V(mid))`).join("+")})/${throat.length}`);
  const sw = (ref, i, gExpr) => out.push(`B${ref} mid ${m(i)} I=(${gExpr})/${U}*(${padV}-(V(${m(i)})-V(mid)))`);
  if (sim.G.hose) { sim.sqRows.forEach((l, k) => out.push(`Bsq${k + 1} sq${k + 1} mid V=(${l.map((i) => `(V(${p(i)})-V(mid))`).join("+")})/${l.length}`)); out.push(`Banus anus mid V=(V(${p(sim.anusCell)})-V(mid))`); }
  for (const [net, i] of sim.gutCells) sw(`gut_${id(net)}_${i}`, i, `${sim.gutLink}/(1+exp(-(V(${net})-V(mid))/${sim.G.act_knee}))`);
  if (sim.sphRelax) { const i = sim.sphCell; out.push(`Bgut_sph_tone mid ${m(i)} I=${sim.gutLink * sim.sphTone}/${U}*(${padV}-(V(${m(i)})-V(mid)))`, `Bgut_sph_relax mid ${m(i)} I=(${sim.gutLink}/(1+exp(-(V(ent.v)-V(mid))/${sim.G.act_knee})))/${U}*(-${padV}-(V(${m(i)})-V(mid)))`); }
  for (const [net, list, top] of sim.gutRows) for (const i of list) sw(`gut_${id(net)}_${i}`, i, `${sim.gutMuscle / top}*(V(${net})-V(mid))`);
  if (len) { // body shortening (G4, body_length.mjs): per row the muscles' mean, an RC high-pass (C to node lhp, R to mid), and the whole body's shortening on net lent
    const C = 1e-6, R = len.tau_len / C, hp = [];
    len.rows.forEach((ids, r) => { const c0 = len.c0 ? len.c0[r] : len.common(r); out.push(`Blen${r + 1} len${r + 1} mid V=(${ids.map((i) => `(V(${p(i)})-V(mid))`).join("+")})/${ids.length}`, `Clen${r + 1} len${r + 1} lhp${r + 1} ${C} IC=${c0}`, `Rlen${r + 1} lhp${r + 1} mid ${R}`); hp.push(`(V(lhp${r + 1})-V(mid))`); });
    out.push(`Blent lent mid V=${len.gain_len}*(${hp.join("+")})/24`);
  }
  return out.join("\n");
}
