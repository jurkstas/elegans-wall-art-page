// The full worm as a circuit: every resistor, with where it came from. No file access, so it runs in the browser too.
// Units: conductance in unit synapses (1 = 1 MOhm), voltages relative to mid-supply.

export function parseCsv(text) {
  const [h, ...rows] = text.trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

const KIND = { neuron: "neuron", body_muscle: "muscle", pharynx_muscle: "pharynx", pharynx_support: "pharynx",
               egg_laying_muscle: "muscle", gut_muscle: "muscle", other_cell: "muscle" };
// Dorsal/ventral halves of these classes work in opposition, so they get their own group
const HEAD = /^(SMD|RMD)(D|V)[LR]$/;
export const groupOf = (c) => (HEAD.test(c.cell) ? c.cls : c.cls);

// Tunable values and their start, low and high. Everything here is "tuned" in the plan's sense.
export const SPEC = {
  // overall strength of measured links; "power" compresses the huge weight range
  power: [0.6, 0.35, 1], chem: [0.6, 0.05, 3], gap: [0.3, 0.02, 2], leak: [3, 0.5, 15], nmj: [1, 0.1, 5], muscle_leak: [3, 0.5, 15],
  muscle_gap: [0.3, 0, 2],
  // added body-feedback links
  fb_fwd: [4, 0, 20], fb_fwd_rows: [3, 1, 6], fb_back: [4, 0, 20], fb_back_rows: [3, 1, 6],
  fb_head: [6, 0, 30], fb_head_row: [9, 4, 14], fb_tail: [4, 0, 30], fb_tail_row: [17, 10, 22],
  // resting level of each group, volts
  bias_AVB: [0.5, -0.6, 1], bias_AVA: [0.2, -0.6, 1], bias_DB: [0, -0.4, 0.4], bias_VB: [0, -0.4, 0.4],
  bias_DA: [-0.1, -0.6, 0.4], bias_VA: [-0.1, -0.6, 0.4], bias_AS: [-0.1, -0.6, 0.4], bias_DD: [0, -0.4, 0.4], bias_VD: [0, -0.4, 0.4],
  bias_headD: [0, -0.4, 0.4], bias_headV: [0, -0.4, 0.4], bias_SAB: [-0.1, -0.6, 0.4], bias_other: [-0.1, -0.5, 0.2],
  bias_PVC: [0, -0.6, 0.6], bias_AVD: [-0.2, -0.6, 0.4], bias_AVE: [-0.2, -0.6, 0.4], bias_muscleD: [0.3, -0.3, 0.9], bias_muscleV: [0.3, -0.3, 0.9],
  // output strength of key groups, relative to the measured pattern
  out_AVB: [1, 0.1, 10], out_AVA: [3, 0.1, 40], gap_AVB: [15, 0.5, 100], gap_AVA: [8, 0.5, 100],
  cmd_on: [0.2, 0.15, 0.35], cmd_off: [-0.25, -0.4, -0.2], // levels the tuning aims for; not parts
  out_B: [2, 0.2, 10], out_A: [2, 0.2, 10], out_AS: [1, 0, 6], out_D: [1, 0, 8], out_head: [2, 0.2, 10], out_SAB: [0.3, 0, 4],
  out_other: [0.5, 0.02, 2], out_other_nmj: [0.2, 0, 2], switch: [60, 2, 400], switch_back: [60, 2, 400], out_relay: [5, 0.1, 100],
  leak_AVB: [60, 2, 400], leak_AVA: [60, 2, 400], leak_AVD: [5, 0.5, 60], leak_AVE: [5, 0.5, 60], leak_PVC: [5, 0.5, 60], leak_motor: [2, 0.5, 15],
  // touch pads
  touch_front: [6, 0.5, 30], touch_tail: [6, 0.5, 30], touch_front_path: [5, 0.2, 100], touch_tail_path: [5, 0.2, 100], gap_touch: [10, 0.5, 200],
  // food: pad strength, and the slow "serotonin" line from NSM
  food_in: [5, 0.5, 60], food_after: [5, 0, 60], bias_NSM: [-0.2, -0.6, 0.1], leak_NSM: [3, 0.5, 15], hold_food: [0.3, 0.05, 1.5], after_time: [1.2, 0.3, 4],
  se_in: [4, 0.5, 30], leak_serotonin: [4, 1, 15], bias_serotonin: [-0.1, -0.6, 0], se_MC: [2, 0, 30],
  // tail touch: the "arousal" line from PLM
  ar_in: [4, 0.5, 30], leak_arousal: [8, 1, 30], bias_arousal: [-0.1, -0.6, 0],
  bias_AWC: [-0.2, -0.6, 0.1], out_AWC: [10, 0.1, 200], bias_AIB: [-0.2, -0.6, 0.1], out_AIB: [50, 0.1, 3000],
  // throat rhythm
  leak_MC: [1.2, 0.3, 10], bias_MC: [-0.1, -0.6, 0.6], leak_M3: [1.2, 0.3, 10], bias_M3: [-0.1, -0.6, 0.3], bias_M4: [-0.1, -0.6, 0.3], leak_M4: [2, 0.5, 15],
  out_NSM: [0.02, 0.001, 1], out_MC: [20, 0.5, 400], out_M3: [10, 0.1, 400], out_M4: [5, 0.1, 200], bias_pharynx_muscle: [-0.05, -0.4, 0.3], leak_pharynx_muscle: [2, 0.3, 15],
  ph_gap: [5, 0.3, 60], ph_stretch: [4, 0.5, 30], ph_stop: [4, 0.5, 30], ph_self: [3, 0.2, 30], bias_pharynx_support: [0, -0.4, 0.3], leak_pharynx_support: [2, 0.3, 15],
  light_in: [10, 0.5, 100], out_ASH: [0.2, 0.02, 400], hold_light: [0.8, 0.1, 4],
  hold_front: [1.5, 0.2, 4], hold_tail: [1.5, 0.2, 4], // seconds a touch lingers: a capacitor behind each pad
};
export const defaults = () => Object.fromEntries(Object.entries(SPEC).map(([k, v]) => [k, v[0]]));

const TOUCH = new Set(["ALM", "AVM", "PLM"]);
const CMD = new Set(["AVA", "AVB", "AVD", "AVE", "PVC"]);

export function buildWorm(cells, connections, T) {
  const ix = new Map(cells.map((c, i) => [c.cell, i]));
  const isHead = (c) => c.cls === "SMD" || c.cls === "RMD";
  const side = (c) => /^(SMD|RMD)D[LR]$/.test(c.cell) ? "D" : /^(SMD|RMD)V[LR]$/.test(c.cell) ? "V" : "";
  const isBody = (c) => c.kind === "body_muscle";
  const strength = (w) => Math.pow(+w, T.power);
  const outOf = (c) => ({ AVB: T.out_AVB, AVA: T.out_AVA, DB: T.out_B, VB: T.out_B, DA: T.out_A, VA: T.out_A, AS: T.out_AS,
    DD: T.out_D, VD: T.out_D, SMD: T.out_head, AVD: T.out_relay, AVE: T.out_relay, PVC: T.out_relay, RMD: T.out_head, SAB: T.out_SAB }[c.cls]);

  const nodes = cells.map((c) => {
    let bias = T.bias_other, leak = T.leak;
    if (isBody(c)) { bias = c.quadrant[0] === "D" ? T.bias_muscleD : T.bias_muscleV; leak = T.muscle_leak; }
    else if (c.kind !== "neuron") { bias = T["bias_" + c.kind] ?? 0; leak = T["leak_" + c.kind] ?? T.muscle_leak; }
    else if (isHead(c)) { bias = side(c) === "D" ? T.bias_headD : side(c) === "V" ? T.bias_headV : (T.bias_headD + T.bias_headV) / 2; leak = T.leak_motor; }
    else {
      bias = T["bias_" + c.cls] ?? bias;
      leak = T["leak_" + c.cls] ?? (/^(DA|DB|VA|VB|AS|DD|VD|SAB)$/.test(c.cls) ? T.leak_motor : leak);
    }
    return { name: c.cell, kind: KIND[c.kind], bias, leak };
  });

  const syn = [], gaps = [];
  for (const r of connections) {
    const a = ix.get(r.pre), b = ix.get(r.post), A = cells[a], B = cells[b];
    if (r.type === "gap") {
      let g = strength(r.weight) * (isBody(A) && isBody(B) ? T.muscle_gap : T.gap);
      const pair = [A.cls, B.cls];
      if (pair.includes("AVB") && pair.some((x) => /^(DB|VB)$/.test(x))) g *= T.gap_AVB;
      if (pair.includes("AVA") && pair.some((x) => /^(DA|VA|AS)$/.test(x))) g *= T.gap_AVA;
      if (pair.some((x) => TOUCH.has(x)) && pair.some((x) => CMD.has(x))) g *= T.gap_touch;
      if (A.kind.startsWith("pharynx") && B.kind.startsWith("pharynx")) g *= T.ph_gap;
      if (g > 0) gaps.push({ a, b, g, origin: "measured" });
      continue;
    }
    if (a === b) continue; // one node cannot drive itself usefully through its own output here; listed in PLAN.md
    let sign = r.sign === "-" ? -1 : 1, g = strength(r.weight), origin = r.sign ? r.sign_status : "license";
    // Open signs: forward and backward command neurons oppose each other (our choice, see PLAN.md)
    if (!r.sign && CMD.has(A.cls) && CMD.has(B.cls)) {
      const fwd = (x) => x === "AVB" || x === "PVC";
      if (fwd(A.cls) !== fwd(B.cls)) { sign = -1; g *= fwd(A.cls) ? T.switch : T.switch_back; }
    }
    // ARTISTIC LICENSE: touch neurons inhibit the command neurons they reach chemically. Ablation studies show which
    // command neurons serve which direction, but we found no source for these signs, and the gene-based prediction
    // says "excite". Without this, front touch strengthens forward crawling.
    if (TOUCH.has(A.cls) && CMD.has(B.cls)) { sign = -1; origin = "license"; }
    // ARTISTIC LICENSE: AIB promotes turning back, so it opposes the forward command neuron. The prediction says "excite".
    if (A.cls === "AIB" && B.cls === "AVB") { sign = -1; origin = "license"; }
    // M3 ends each contraction of the throat muscle: published physiology, unlike the general rule for glutamate
    if (A.cls === "M3" && B.kind === "pharynx_muscle") { sign = -1; origin = "published_override"; }
    if (isBody(B)) g *= T.nmj * (outOf(A) ?? T.out_other_nmj);
    else g *= T.chem * (outOf(A) ?? (/^(ALM|AVM)$/.test(A.cls) ? T.touch_front_path : A.cls === "PLM" ? T.touch_tail_path : T["out_" + A.cls] ?? T.out_other));
    if (T.extra) g *= T.extra(A, B, r) ?? 1;
    if (g > 0) syn.push({ pre: a, post: b, g, sign, origin });
  }

  // Added links: each motor neuron feels the bend of nearby muscle rows.
  const rowsOf = new Map();
  for (const r of connections) {
    const B = cells[ix.get(r.post)];
    if (r.type === "chemical" && isBody(B)) { const e = rowsOf.get(r.pre) ?? [0, 0]; e[0] += r.weight * B.muscle_row; e[1] += +r.weight; rowsOf.set(r.pre, e); }
  }
  const muscle = new Map(cells.map((c, i) => [c.quadrant + c.muscle_row, i]).filter(([k]) => k));
  const feel = (post, row, g, dir, why) => { // dir +1: excited by dorsal bend, -1: excited by ventral bend
    if (!(g > 0)) return;
    const lo = Math.max(1, Math.min(24, Math.floor(row))), hi = Math.max(1, Math.min(24, lo + 1)), f = Math.max(0, Math.min(1, row - lo));
    for (const [r, w] of [[lo, 1 - f], [hi, f]]) for (const q of ["DL", "DR", "VL", "VR"]) {
      const m = muscle.get(q + r);
      if (m !== undefined && w > 0.02) syn.push({ pre: m, post, g: (g * w) / 4, sign: (q[0] === "D" ? 1 : -1) * dir, origin: "added", why });
    }
  };
  cells.forEach((c, i) => {
    if (c.kind !== "neuron") return;
    const e = rowsOf.get(c.cell), row = e ? e[0] / e[1] : 0;
    if (/^(DB|VB)$/.test(c.cls)) feel(i, row - T.fb_fwd_rows, T.fb_fwd, c.cls === "DB" ? 1 : -1, "forward stretch");
    if (/^(DA|VA)$/.test(c.cls)) {
      const last = row > 20.2;
      if (last) feel(i, T.fb_tail_row, T.fb_tail, c.cls === "DA" ? -1 : 1, "tail rhythm");
      else feel(i, row + T.fb_back_rows, T.fb_back, c.cls === "DA" ? 1 : -1, "backward stretch");
    }
    if (c.cls === "SAB") feel(i, 4 + T.fb_back_rows, T.fb_back, c.cell === "SABD" ? 1 : -1, "backward stretch");
    if (isHead(c) && side(c)) feel(i, T.fb_head_row, T.fb_head, side(c) === "D" ? -1 : 1, "head rhythm");
  });

  // Added links: food. NSM charges one slow node, which stands for serotonin spreading through the body.
  const add = (pre, post, g, sign, why) => { if (g > 0) syn.push({ pre, post, g, sign, origin: "added", why }); };
  const all = (re) => cells.flatMap((c, i) => (c.kind === "neuron" && re.test(c.cell) ? [i] : []));
  const serotonin = nodes.length;
  nodes.push({ name: "serotonin", kind: "slow", bias: T.bias_serotonin, leak: T.leak_serotonin });
  for (const i of all(/^NSM/)) add(i, serotonin, T.se_in, 1, "serotonin");
  const arousal = nodes.length;
  nodes.push({ name: "arousal", kind: "slow", bias: T.bias_arousal, leak: T.leak_arousal });
  for (const i of all(/^PLM/)) add(i, arousal, T.ar_in, 1, "arousal");
  for (const i of all(/^MC/)) add(serotonin, i, T.se_MC, 1, "serotonin");
  // Added links: throat rhythm. MC starts a contraction (measured), M3 feels it and stops MC.
  const throat = cells.flatMap((c, i) => (/^pm[345]/.test(c.cell) ? [i] : []));
  for (const m3 of all(/^M3/)) { for (const m of throat) add(m, m3, T.ph_stretch / throat.length, 1, "throat rhythm"); for (const mc of all(/^MC/)) add(m3, mc, T.ph_stop / 2, -1, "throat rhythm"); }

  // MC keeps itself going once started (one resistor each way between the pair and to itself), so each pump is all or nothing.
  for (const a of all(/^MC/)) for (const b of all(/^MC/)) add(a, b, T.ph_self / 2, 1, "throat rhythm");

  const group = (names) => names.map((n) => ix.get(n)).filter((i) => i !== undefined);
  const inputs = {
    front: group(["ALML", "ALMR", "AVM"]).map((post) => ({ post, g: T.touch_front })),
    tail: group(["PLML", "PLMR"]).map((post) => ({ post, g: T.touch_tail })),
    food: [...group(["AWAL", "AWAR", "CEPDL", "CEPDR", "CEPVL", "CEPVR", "ADEL", "ADER", "PDEL", "PDER", "NSML", "NSMR"]).map((post) => ({ post, g: T.food_in })),
      ...group(["AWCL", "AWCR"]).map((post) => ({ post, g: T.food_in, sign: -1 }))],
    // light: cells reported to respond to light in C. elegans; they reach the backward command cells by measured synapses
    light: group(["ASJL", "ASJR", "ASKL", "ASKR", "AWBL", "AWBR", "ASHL", "ASHR"]).map((post) => ({ post, g: T.light_in })),
    after: group(["AWCL", "AWCR"]).map((post) => ({ post, g: T.food_after })), // food pad through a capacitor: a pulse on release
  };
  const hold = { front: T.hold_front, tail: T.hold_tail, food: T.hold_food, light: T.hold_light };
  return { cells, ix, nodes, syn, gaps, inputs, muscle, hold, afterTime: T.after_time, tempo: { serotonin, arousal, muscles: [...muscle.values()] } };
}

// Fast simulation of a built worm. Same equations as model.mjs, flattened for speed.
export class WormSim {
  // parts: optional real-world spread, { cap: factor per node, offset: op-amp offset per node in volts }
  constructor(worm, params, cal, { seed = 1, noise = 0.004, parts = null } = {}) {
    this.offset = parts?.offset ?? new Float64Array(worm.nodes.length);
    const n = (this.n = worm.nodes.length), G = 1 / params.unit_synapse_ohm;
    this.worm = worm; this.t = 0; this.noise = noise; this.vmid = params.supply.vmid;
    let s = seed >>> 0 || 1; this.rand = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 - 0.5; };
    const K = Object.keys(cal.kinds); this.curves = K.map((k) => cal.kinds[k]);
    this.kind = Uint8Array.from(worm.nodes, (x) => K.indexOf(x.kind));
    this.gc = Float64Array.from(worm.nodes, (x) => G / params.kinds[x.kind].c_mem);
    const syn = [...worm.syn].sort((a, b) => a.post - b.post);
    this.sp = new Uint32Array(n + 1); syn.forEach((x) => this.sp[x.post + 1]++); for (let i = 0; i < n; i++) this.sp[i + 1] += this.sp[i];
    this.pre = Uint16Array.from(syn, (x) => (x.sign < 0 ? x.pre + n : x.pre)); this.sg = Float64Array.from(syn, (x) => x.g);
    this.ga = Uint16Array.from(worm.gaps, (x) => x.a); this.gb = Uint16Array.from(worm.gaps, (x) => x.b); this.gg = Float64Array.from(worm.gaps, (x) => x.g);
    this.base = new Float64Array(n); this.drive = new Float64Array(n);
    worm.nodes.forEach((x, i) => { this.base[i] = x.leak; this.drive[i] = x.leak * x.bias; });
    for (const x of syn) this.base[x.post] += x.g;
    for (const x of worm.gaps) { this.base[x.a] += x.g; this.base[x.b] += x.g; }
    const tp = params.tempo; this.tempo = { ...worm.tempo, g: tp.g_on_units, full: tp.v_full, kf: G / tp.c_fast, ks: G / tp.c_slow, uf: new Float64Array(worm.tempo.muscles.length), us: new Float64Array(worm.tempo.muscles.length) };
    for (const m of worm.tempo.muscles) this.gc[m] = G / (params.kinds.muscle.c_mem - tp.c_fast);
    if (parts?.cap) for (let i = 0; i < n; i++) this.gc[i] /= parts.cap[i];
    this.v = Float64Array.from({ length: n }, () => this.rand() * 0.02);
    this.out = new Float64Array(2 * n); this.led = new Float64Array(n); this.I = new Float64Array(n); this.slow = new Float64Array(n);
    this.pads = Object.entries(worm.inputs).map(([name, list]) => ({ name, list, level: 0, hold: worm.hold[name] ?? 0.1 })); this.press = {}; this.lag = 0; this.padVolts = params.slice.pad_on_v - params.supply.vmid;
    this.outputs();
  }
  outputs() {
    const { n, v, out, kind, curves, vmid } = this;
    for (let i = 0; i < n; i++) {
      const c = curves[kind[i]], p = (v[i] + this.offset[i] + vmid - c.pos.x0) / c.pos.dx, j = p < 0 ? 0 : p > c.pos.y.length - 2 ? c.pos.y.length - 2 : p | 0, f = p - j;
      out[i] = c.pos.y[j] + (c.pos.y[j + 1] - c.pos.y[j]) * f - vmid;
      out[i + n] = c.neg.y[j] + (c.neg.y[j + 1] - c.neg.y[j]) * f - vmid;
    }
  }
  leds() {
    const { n, v, kind, curves, vmid } = this;
    for (let i = 0; i < n; i++) {
      const c = curves[kind[i]].led, p = (v[i] + this.offset[i] + vmid - c.x0) / c.dx, j = p < 0 ? 0 : p > c.y.length - 2 ? c.y.length - 2 : p | 0;
      this.led[i] = c.y[j] + (c.y[j + 1] - c.y[j]) * (p - j);
    }
    return this.led;
  }
  step(dt) {
    const { n, v, out, I, sp, pre, sg, ga, gb, gg, base, drive, gc, slow } = this;
    const a = dt / 0.4, b = this.noise * Math.sqrt(2 * a) * Math.sqrt(12);
    for (let i = 0; i < n; i++) {
      let s = drive[i]; const e = sp[i + 1];
      for (let k = sp[i]; k < e; k++) s += sg[k] * out[pre[k]];
      slow[i] += -a * slow[i] + b * this.rand();
      I[i] = s + slow[i] * base[i];
    }
    for (let k = 0; k < gg.length; k++) { I[ga[k]] += gg[k] * v[gb[k]]; I[gb[k]] += gg[k] * v[ga[k]]; }
    // Switched capacitors: each is a separate node tied to its muscle by a transistor that acts as a resistor
    const tp = this.tempo, on1 = (x) => Math.min(1, Math.max(0, out[x] / tp.full)), gf = tp.g * (1 - on1(tp.arousal)), gs = tp.g * on1(tp.serotonin);
    const ef = 1 - Math.exp(-dt * gf * tp.kf), es = 1 - Math.exp(-dt * gs * tp.ks), gt = gf + gs;
    for (let k = 0; k < tp.muscles.length; k++) { const m = tp.muscles[k]; I[m] += gf * tp.uf[k] + gs * tp.us[k]; tp.uf[k] += (v[m] - tp.uf[k]) * ef; tp.us[k] += (v[m] - tp.us[k]) * es; }
    const tempoMuscle = this.isTempo ??= (() => { const a = new Uint8Array(n); for (const m of tp.muscles) a[m] = 1; return a; })();
    let extra = null; // pads: resistor to a voltage that rises on touch and fades with the pad capacitor
    { const food = this.pads.find((p) => p.name === "food").level; this.lag += (food - this.lag) * (1 - Math.exp(-dt / this.worm.afterTime)); }
    for (const p of this.pads) { if (p.name === "after") p.level = Math.max(0, this.lag - this.pads.find((q) => q.name === "food").level); else { const want = this.press[p.name] ?? 0; p.level += (want - p.level) * (1 - Math.exp(-dt / (want > p.level ? 0.03 : p.hold))); } const on = p.level; { extra ??= new Map(); for (const x of p.list) { const e = extra.get(x.post) ?? [0, 0]; e[0] += x.g; e[1] += x.g * this.padVolts * on * (x.sign ?? 1); extra.set(x.post, e); } } }
    for (let i = 0; i < n; i++) {
      let g = base[i] + (tempoMuscle[i] ? gt : 0), q = I[i];
      if (extra !== null && extra.has(i)) { const e = extra.get(i); g += e[0]; q += e[1]; }
      const target = q / g; v[i] = target + (v[i] - target) * Math.exp(-dt * g * gc[i]);
    }
    if (this.clamp) for (const [i, x] of this.clamp) v[i] = x; // test probe only, never part of the circuit
    this.outputs(); this.t += dt;
  }
  // Mean output of the main throat muscles
  throat() { const id = (this.throatIds ??= this.worm.cells.flatMap((c, i) => (/^pm[345]/.test(c.cell) ? [i] : []))); let s = 0; for (const i of id) s += this.out[i]; return s / id.length; }
  // Dorsal minus ventral muscle output for each of the 24 rows: what the motion display shows
  bend(into = new Float64Array(24)) {
    const { out, worm: { muscle } } = this;
    for (let r = 1; r <= 24; r++) {
      const q = (k) => { const i = muscle.get(k + r); return i === undefined ? null : out[i]; };
      const d = (q("DL") + q("DR")) / 2, l = q("VL"), rr = q("VR");
      into[r - 1] = d - (l === null ? rr : rr === null ? l : (l + rr) / 2);
    }
    return into;
  }
}

// How strongly, how fast and which way a body wave travels. rows: array of 24-long bend samples, dt seconds apart.
export function waveStats(rows, dt) {
  const T = rows.length, N = 24, mean = new Float64Array(N), rms = new Float64Array(N);
  for (const x of rows) for (let r = 0; r < N; r++) mean[r] += x[r] / T;
  for (const x of rows) for (let r = 0; r < N; r++) rms[r] += (x[r] - mean[r]) ** 2 / T;
  const total = rms.reduce((a, b) => a + b, 0) + 1e-12; for (let r = 0; r < N; r++) rms[r] = Math.sqrt(rms[r]);
  let best = { p: -1 };
  for (let f = 0.1; f <= 2.5; f += f < 1.2 ? 0.02 : 0.1) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let t = 0; t < T; t++) { const w = 1 - Math.cos((2 * Math.PI * (t + 0.5)) / T), c = Math.cos(2 * Math.PI * f * t * dt) * w, s = Math.sin(2 * Math.PI * f * t * dt) * w; for (let r = 0; r < N; r++) { const y = rows[t][r] - mean[r]; re[r] += y * c; im[r] -= y * s; } }
    let p = 0; for (let r = 0; r < N; r++) p += re[r] ** 2 + im[r] ** 2;
    if (p > best.p) best = { p, f, re, im };
  }
  const at = (k) => { let a = 0, b = 0; for (let r = 0; r < N; r++) { const h = (2 * Math.PI * k * r) / N, c = Math.cos(h), s = Math.sin(h); a += best.re[r] * c - best.im[r] * s; b += best.re[r] * s + best.im[r] * c; } return (a * a + b * b) / (N * best.p + 1e-12); };
  let fwd = 0, back = 0, waves = 0;
  for (let k = 0.3; k <= 2.4; k += 0.1) { const x = at(k), y = at(-k); if (x > fwd) { fwd = x; if (x >= back) waves = k; } if (y > back) { back = y; if (y > fwd) waves = -k; } }
  const tone = Math.min(1, (2 * best.p) / (T * T) / total * (2 / 1)); // share of movement at the main frequency
  return { freq: best.f, forward: fwd, backward: back, waves, tone, rms: Array.from(rms), amplitude: rms.reduce((a, b) => a + b, 0) / N, offset: mean.reduce((a, b) => a + Math.abs(b), 0) / N };
}
