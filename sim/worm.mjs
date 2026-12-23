
export const TEMPO = { smooth: 0.05, shift: 0.2, form: "exp", hard: false };
export const PAD = { rise: 0.03, knee: 0.02, hard: false }; // hard: the old hard switch and max, only to compare old with new (sim/run_pad_check.mjs)
export const padMax0 = (x) => PAD.hard ? Math.max(0, x) : 0.5 * (x + Math.sqrt(x * x + PAD.knee * PAD.knee)) - 0.5 * PAD.knee; // smooth max(0, x): 0 at 0, -knee/2 far below

export function parseCsv(text) {
  const [h, ...rows] = text.trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

const KIND = { neuron: "neuron", body_muscle: "muscle", pharynx_muscle: "pharynx", pharynx_support: "pharynx",
               egg_laying_muscle: "muscle", gut_muscle: "muscle", other_cell: "muscle" };
const HEAD = /^(SMD|RMD)(D|V)[LR]$/;
export const groupOf = (c) => (HEAD.test(c.cell) ? c.cls : c.cls);

export const SPEC = {
  power: [0.6, 0.35, 1], chem: [0.6, 0.05, 3], gap: [0.3, 0.02, 2], leak: [3, 0.5, 15], nmj: [1, 0.1, 5], muscle_leak: [3, 0.2, 15],
  muscle_gap: [0.3, 0, 2],
  fb_fwd: [4, 0, 20], fb_fwd_rows: [3, 0.2, 6], fb_back: [4, 0, 20], fb_back_rows: [3, 1, 6],
  fb_head: [6, 0, 30], fb_head_row: [9, 4, 14], fb_SMD: [17.7, 0, 30], fb_SMD_row: [14, 4, 24], fb_neck: [6, 0.5, 30], fb_neck_rows: [3, 1, 8],
  follow: [0, 0, 60], follow_to: [8, 2, 24],
  fb_tail: [4, 0, 30], fb_tail_row: [17, 10, 22],
  bias_AVB: [0.5, -0.6, 1], bias_AVA: [0.2, -0.6, 1], bias_DB: [0, -0.4, 0.4], bias_VB: [0, -0.4, 0.4],
  bias_DA: [-0.1, -0.6, 0.4], bias_VA: [-0.1, -0.6, 0.4], bias_AS: [-0.1, -0.6, 0.4], bias_DD: [0, -0.4, 0.4], bias_VD: [0, -0.4, 0.4],
  bias_headD: [0, -0.4, 0.4], bias_headV: [0, -0.4, 0.4], bias_SAB: [-0.1, -0.6, 0.4], bias_other: [-0.1, -0.5, 0.2],
  bias_PVC: [0, -0.6, 0.6], bias_AVD: [-0.2, -0.6, 0.4], bias_AVE: [-0.2, -0.6, 0.4], bias_muscleD: [0.3, -0.3, 0.9], bias_muscleV: [0.3, -0.3, 0.9],
  out_AVB: [1, 0.1, 10], out_AVA: [3, 0.1, 40], gap_AVB: [15, 0.5, 100], gap_AVA: [8, 0.5, 100],
  cmd_on: [0.2, 0.15, 0.35], cmd_off: [-0.25, -0.4, -0.2], // levels the tuning aims for; not parts
  out_B: [2, 0.2, 10], out_A: [2, 0.2, 10], out_AS: [1, 0, 6], out_D: [1, 0, 8], out_head: [2, 0.2, 10], out_RMD: [0.43, 0.05, 10], out_SAB: [0.3, 0, 4],
  out_other: [0.5, 0.02, 2], 
  nmj_SMB: [0.05, 0.003, 2], nmj_SI: [0.05, 0.003, 2], nmj_IL: [0.05, 0.003, 2], nmj_RME: [0.05, 0.003, 2], nmj_RIV: [0.05, 0.003, 10], nmj_rest: [0.05, 0.003, 2],
  bias_SMBD: [-0.5, -0.6, 0.4], bias_SMBV: [-0.5, -0.6, 0.4], bias_SID: [-0.5, -0.6, 0.4], bias_SIV: [-0.5, -0.6, 0.4],
  switch: [60, 2, 400], switch_back: [60, 2, 400], out_relay: [5, 0.1, 100],
  leak_AVB: [60, 2, 400], leak_AVA: [60, 2, 400], leak_AVD: [5, 0.5, 60], leak_AVE: [5, 0.5, 60], leak_PVC: [5, 0.5, 60], leak_motor: [2, 0.5, 15],
  touch_front: [6, 0.5, 30], touch_tail: [6, 0.5, 30], touch_front_path: [5, 0.2, 100], touch_tail_path: [5, 0.2, 100], gap_touch: [10, 0.5, 200],
  food_in: [5, 0.5, 60], food_after: [5, 0, 250], bias_NSM: [-0.2, -0.6, 0.1], leak_NSM: [3, 0.5, 15], hold_food: [0.3, 0.05, 1.5], after_time: [1.2, 0.3, 4],
  se_in: [4, 0.5, 30], leak_serotonin: [4, 1, 15], bias_serotonin: [-0.1, -0.6, 0], se_MC: [2, 0, 30],
  ar_in: [4, 0.5, 30], leak_arousal: [8, 1, 30], bias_arousal: [-0.1, -0.6, 0],
  bias_AWC: [-0.2, -0.6, 0.1], out_AWC: [10, 0.1, 200], bias_AIB: [-0.2, -0.6, 0.1], out_AIB: [50, 0.1, 3000], out_AIB_cmd: [50, 0.1, 3000], // cmd: its links to the command neurons, the route for light and for searching after food
  leak_MC: [1.2, 0.3, 10], bias_MC: [-0.1, -0.6, 0.6], leak_M3: [1.2, 0.3, 10], bias_M3: [-0.1, -0.6, 0.3], bias_M4: [-0.1, -0.6, 0.3], leak_M4: [2, 0.5, 15],
  out_NSM: [0.02, 0.001, 1], out_MC: [20, 0.5, 400], out_M3: [10, 0.1, 400], out_M4: [5, 0.1, 200], bias_pharynx_muscle: [-0.05, -0.4, 0.3], leak_pharynx_muscle: [2, 0.3, 15],
  ph_gap: [5, 0.3, 60], ph_stretch: [4, 0.5, 30], ph_stop: [4, 0.5, 30], ph_self: [3, 0.2, 30], bias_pharynx_support: [0, -0.4, 0.3], leak_pharynx_support: [2, 0.3, 15],
  light_in: [10, 0.5, 100], out_ASH: [0.2, 0.02, 400], hold_light: [0.8, 0.1, 4],

  faint_front: [0, 0, 10], faint_tail: [0, 0, 10], faint_smell: [0, 0, 10], faint_light: [0, 0, 10],
  cap_AIB: [1, 1, 100], leak_AIB: [6.3151, 0.3, 30], gap_RIV: [1, 0.5, 300], bias_RIV: [-0.5, -0.6, 0.2], leak_RIV: [6.3151, 0.3, 30], turn_SMDV: [1, 0.5, 300], ty_in: [0, 0, 30], ty_out: [0, 0, 60],
  gap_RIM: [1, 0.5, 300], bias_RIM: [-0.5, -0.6, 0.2], leak_RIM: [6.3151, 0.3, 30], out_RIM: [0.16593, 0.02, 300],
  leak_tyramine: [4, 1, 15], bias_tyramine: [-0.1, -0.6, 0],
  hold_front: [1.5, 0.2, 4], hold_tail: [1.5, 0.2, 4], // seconds a touch lingers: a capacitor behind each pad
};
export const NOISE = 0.00005;
export const defaults = () => Object.fromEntries(Object.entries(SPEC).map(([k, v]) => [k, v[0]]));

export const REAL = { max: 10 }, E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1, 10];
export const e24 = (r) => { const d = 10 ** Math.floor(Math.log10(r)), m = r / d; let b = 1; for (const v of E24) if (Math.abs(Math.log(v / m)) < Math.abs(Math.log(b / m))) b = v; return d * b; };
const buyable = (g) => 1 / e24(Math.min(REAL.max, 1 / g)); // conductance of the nearest real resistor; unit 1 MOhm

export const WANDER = { names: ["faint_front", "faint_tail", "faint_smell", "faint_light"], rms: 0.5, max: 1.2, tau: [2, 2, 4, 3] };
const NMJ = { SMB: "SMB", SIA: "SI", SIB: "SI", IL1: "IL", URA: "IL", RME: "RME", RIV: "RIV" };
const TOUCH = new Set(["ALM", "AVM", "PLM"]);
const CMD = new Set(["AVA", "AVB", "AVD", "AVE", "PVC"]);

export function buildWorm(cells, connections, T) {
  const ix = new Map(cells.map((c, i) => [c.cell, i]));
  const isHead = (c) => c.cls === "SMD" || c.cls === "RMD";
  const side = (c) => /^(SMD|RMD)D[LR]$/.test(c.cell) ? "D" : /^(SMD|RMD)V[LR]$/.test(c.cell) ? "V" : "";
  const isBody = (c) => c.kind === "body_muscle";
  const strength = (w) => Math.pow(+w, T.power);
  const outOf = (c) => ({ AVB: T.out_AVB, AVA: T.out_AVA, DB: T.out_B, VB: T.out_B, DA: T.out_A, VA: T.out_A, AS: T.out_AS,
    DD: T.out_D, VD: T.out_D, SMD: T.out_head, AVD: T.out_relay, AVE: T.out_relay, PVC: T.out_relay, RMD: T.out_RMD, SAB: T.out_SAB }[c.cls]);

  const nodes = cells.map((c) => {
    let bias = T.bias_other, leak = T.leak;
    if (isBody(c)) { bias = c.quadrant[0] === "D" ? T.bias_muscleD : T.bias_muscleV; leak = T.muscle_leak; }
    else if (c.kind !== "neuron") { bias = T["bias_" + c.kind] ?? 0; leak = T["leak_" + c.kind] ?? T.muscle_leak; }
    else if (isHead(c)) { bias = side(c) === "D" ? T.bias_headD : side(c) === "V" ? T.bias_headV : (T.bias_headD + T.bias_headV) / 2; leak = T.leak_motor; }
    else {
      const half = /^(SMB|SIA|SIB)([DV])/.exec(c.cell); // back and belly halves rest at their own levels
      bias = half ? T[`bias_${half[1] === "SMB" ? "SMB" : "SI"}${half[2]}`] : T["bias_" + c.cls] ?? bias;
      leak = T["leak_" + c.cls] ?? (/^(DA|DB|VA|VB|AS|DD|VD|SAB)$/.test(c.cls) ? T.leak_motor : leak);
    }
    return { name: c.cell, kind: KIND[c.kind], bias, leak, cap: c.cls === "AIB" ? T.cap_AIB : 1 };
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
      if (pair.includes("RIM") && pair.some((x) => x === "AVA" || x === "AVE")) g *= T.gap_RIM;
      if (pair.includes("RIV") && pair.includes("AIB")) g *= T.gap_RIV;
      if (pair.includes("RIV") && /^SMDV/.test(A.cls === "RIV" ? B.cell : A.cell)) g *= T.turn_SMDV;
      if (A.kind.startsWith("pharynx") && B.kind.startsWith("pharynx")) g *= T.ph_gap;
      if (g > 0) gaps.push({ a, b, g, origin: "measured" });
      continue;
    }
    let sign = r.sign === "-" ? -1 : 1, g = strength(r.weight), origin = r.sign ? r.sign_status : "license";
    if (!r.sign && CMD.has(A.cls) && CMD.has(B.cls)) {
      const fwd = (x) => x === "AVB" || x === "PVC";
      if (fwd(A.cls) !== fwd(B.cls)) { sign = -1; g *= fwd(A.cls) ? T.switch : T.switch_back; }
    }
    if (TOUCH.has(A.cls) && CMD.has(B.cls)) { sign = -1; origin = "license"; }
    if (A.cls === "AIB" && B.cls === "AVB") { sign = -1; origin = "license"; }
    if (A.cls === "RIM" && /^(AVB|RMD|SMD)$/.test(B.cls)) { sign = -1; origin = "published_override"; }
    if (A.cls === "M3" && B.kind === "pharynx_muscle") { sign = -1; origin = "published_override"; }
    if (a === b) g *= T.chem * T.out_other;
    else if (A.cls === "AIB" && CMD.has(B.cls)) g *= T.chem * T.out_AIB_cmd;
    else if (isBody(B)) g *= T.nmj * (outOf(A) ?? T["nmj_" + (NMJ[A.cls] ?? "rest")]);
    else g *= T.chem * (outOf(A) ?? (/^(ALM|AVM)$/.test(A.cls) ? T.touch_front_path : A.cls === "PLM" ? T.touch_tail_path : T["out_" + A.cls] ?? T.out_other));
    if (A.cls === "RIV" && /^SMDV/.test(B.cell)) g *= T.turn_SMDV;
    if (T.extra) g *= T.extra(A, B, r) ?? 1;
    if (g > 0) syn.push({ pre: a, post: b, g, sign, origin });
  }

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
      if (m !== undefined && w > 0.02) syn.push({ pre: m, post, g: (g * w) / 4, sign: (q[0] === "D" ? 1 : -1) * dir, origin: "added", why, senses: why === "body wall" ? undefined : { row: r, dir } });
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
    if (isHead(c) && side(c)) feel(i, c.cls === "SMD" ? T.fb_SMD_row : T.fb_head_row, c.cls === "SMD" ? T.fb_SMD : T.fb_head, side(c) === "D" ? -1 : 1, "head rhythm");
    if (/^(SMB|SIA|SIB)[DV]/.test(c.cell)) feel(i, row - T.fb_neck_rows, T.fb_neck, c.cell[3] === "D" ? 1 : -1, "neck stretch");
  });

  if (T.follow > 0) for (const [k, i] of muscle) { const r = +k.slice(2), fit = Math.min(1, Math.max(0, T.follow_to + 1 - r)); if (r >= 2 && fit > 0) feel(i, r - 1, T.follow * fit, k[0] === "D" ? 1 : -1, "body wall"); }

  const add = (pre, post, g, sign, why) => { if (g > 0) syn.push({ pre, post, g, sign, origin: "added", why }); };
  const all = (re) => cells.flatMap((c, i) => (c.kind === "neuron" && re.test(c.cell) ? [i] : []));
  const serotonin = nodes.length;
  nodes.push({ name: "serotonin", kind: "slow", bias: T.bias_serotonin, leak: T.leak_serotonin });
  for (const i of all(/^NSM/)) add(i, serotonin, T.se_in, 1, "serotonin");
  const arousal = nodes.length;
  nodes.push({ name: "arousal", kind: "slow", bias: T.bias_arousal, leak: T.leak_arousal });
  for (const i of all(/^PLM/)) add(i, arousal, T.ar_in, 1, "arousal");
  const tyramine = nodes.length;
  nodes.push({ name: "tyramine", kind: "slow", bias: T.bias_tyramine, leak: T.leak_tyramine });
  for (const i of all(/^RIM/)) add(i, tyramine, T.ty_in, 1, "tyramine");
  for (const i of all(/^VD\d/)) add(tyramine, i, T.ty_out, -1, "tyramine");
  for (const i of all(/^MC/)) add(serotonin, i, T.se_MC, 1, "serotonin");
  const throat = cells.flatMap((c, i) => (/^pm[345]/.test(c.cell) ? [i] : []));
  for (const m3 of all(/^M3/)) { for (const m of throat) add(m, m3, T.ph_stretch / throat.length, 1, "throat rhythm"); for (const mc of all(/^MC/)) add(m3, mc, T.ph_stop / 2, -1, "throat rhythm"); }

  for (const a of all(/^MC/)) for (const b of all(/^MC/)) add(a, b, T.ph_self / 2, 1, "throat rhythm");

  const group = (names) => names.map((n) => ix.get(n)).filter((i) => i !== undefined);
  const inputs = {
    front: group(["ALML", "ALMR", "AVM"]).map((post) => ({ post, g: T.touch_front })),
    tail: group(["PLML", "PLMR"]).map((post) => ({ post, g: T.touch_tail })),
    food: [...group(["AWAL", "AWAR", "CEPDL", "CEPDR", "CEPVL", "CEPVR", "ADEL", "ADER", "PDEL", "PDER", "NSML", "NSMR"]).map((post) => ({ post, g: T.food_in })),
      ...group(["AWCL", "AWCR"]).map((post) => ({ post, g: T.food_in, sign: -1 }))],
    light: group(["ASJL", "ASJR", "ASKL", "ASKR", "AWBL", "AWBR", "ASHL", "ASHR"]).map((post) => ({ post, g: T.light_in })),
    after: group(["AWCL", "AWCR"]).map((post) => ({ post, g: T.food_after })), // food pad through a capacitor: a pulse on release
  };
  if (T.co2_in > 0) inputs.co2 = group(["BAGL", "BAGR"]).map((post) => ({ post, g: T.co2_in }));
  if (T.co2_rise > 0) inputs.co2rise = group(["BAGL", "BAGR"]).map((post) => ({ post, g: T.co2_rise }));
  const wander = [inputs.front, inputs.tail, inputs.food, inputs.light].flatMap((list, source) => { const g = T[WANDER.names[source]] ?? 0; return g > 0 ? list.map((x) => ({ source, post: x.post, g: buyable(g), sign: x.sign ?? 1 })) : []; });
  const hold = { front: T.hold_front, tail: T.hold_tail, food: T.hold_food, light: T.hold_light, co2: T.hold_co2 ?? 1 };
  for (const x of [...syn, ...gaps, ...Object.values(inputs).flat()]) x.g = buyable(x.g);
  for (const x of nodes) x.leak = buyable(x.leak);
  return { cells, ix, nodes, syn, gaps, inputs, wander, muscle, hold, afterTime: T.after_time, co2Adapt: T.co2_adapt ?? 60, tempo: { serotonin, arousal, muscles: [...muscle.values()] }, tempoAt: T.tempoAt ?? null }; // tempoAt: where the tempo capacitors sit, from the tuning (version 9 on: the motor neurons); null = on the body muscles
}

export function driveWorm(worm, { avbBias = 1, avaBias = 1, avbLinks = 1, avaLinks = 1, arAVB = 0, seAVB = 0 }) {
  const cls = (i) => worm.cells[i]?.cls, B = /^(DB|VB)$/, A = /^(DA|VA|AS)$/, f = (a, b) => (cls(a) === "AVB" && B.test(cls(b))) || (cls(b) === "AVB" && B.test(cls(a))) ? avbLinks : (cls(a) === "AVA" && A.test(cls(b))) || (cls(b) === "AVA" && A.test(cls(a))) ? avaLinks : 1;
  const nodes = worm.nodes.map((x, i) => (cls(i) === "AVB" ? { ...x, bias: x.bias * avbBias } : cls(i) === "AVA" ? { ...x, bias: x.bias * avaBias } : x));
  const syn = worm.syn.map((x) => { const k = f(x.pre, x.post); return k === 1 ? x : { ...x, g: x.g * k }; }), gaps = worm.gaps.map((x) => { const k = f(x.a, x.b); return k === 1 ? x : { ...x, g: x.g * k }; });
  for (const i of ["AVBL", "AVBR"].map((n) => worm.ix.get(n))) { if (arAVB > 0) syn.push({ pre: worm.tempo.arousal, post: i, g: arAVB / 2, sign: 1, origin: "added", why: "arousal" }); if (seAVB > 0) syn.push({ pre: worm.tempo.serotonin, post: i, g: seAVB / 2, sign: -1, origin: "added", why: "serotonin" }); }
  return { ...worm, nodes, syn, gaps };
}

export function tempoPlan(worm, params, tempoAt = worm.tempoAt) {
  const tp = params.tempo, cm = worm.nodes.map((x) => params.kinds[x.kind].c_mem * (x.cap ?? 1)), muscles = worm.tempo.muscles;
  if (!tempoAt) { for (const m of muscles) cm[m] = (params.kinds.muscle.c_mem - tp.c_fast) * (worm.nodes[m].cap ?? 1); return { list: muscles, cf: tp.c_fast, cs: tp.c_slow, g: tp.g_on_units, cm }; }
  const pick = { command: /^(AVA|AVB|AVD|PVC)$/, motor: /^(DA|DB|DD|VA|VB|VD|AS)$/ }[tempoAt.cells], list = tempoAt.cells === "none" ? [] : pick ? worm.cells.flatMap((c, i) => (c.kind === "neuron" && pick.test(c.cls) ? [i] : [])) : muscles;
  const r = tempoAt.scale ?? (pick ? params.kinds.neuron.c_mem / params.kinds.muscle.c_mem : 1), cf = tp.c_fast * r, cs = tp.c_slow * r;
  for (const m of list) if (!(pick && tempoAt.scale)) cm[m] -= cf;
  if (pick && tempoAt.bare) for (const m of muscles) cm[m] = params.kinds.muscle.c_mem - tp.c_fast;
  return { list, cf, cs, g: tempoAt.g ?? tp.g_on_units, cm };
}

export class WormSim {
  constructor(worm, params, cal, { seed = 1, noise = NOISE, parts = null, plate = null, tempoAt = worm.tempoAt ?? null, drive = null } = {}) {
    if (drive) worm = driveWorm(worm, drive); // trial only (sim/_drive.html): command neurons driving the motor neurons harder or softer
    this.offset = parts?.offset ?? new Float64Array(worm.nodes.length);
    const n = (this.n = worm.nodes.length), G = 1 / params.unit_synapse_ohm;
    this.worm = worm; this.t = 0; this.noise = noise; this.vmid = params.supply.vmid;
    let s = seed >>> 0 || 1; this.rand = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 - 0.5; }; this.seedNow = () => s; // where the random numbers stand, for fast.mjs
    const K = Object.keys(cal.kinds); this.curves = K.map((k) => cal.kinds[k]);
    this.kind = Uint8Array.from(worm.nodes, (x) => K.indexOf(x.kind));
    this.gc = Float64Array.from(worm.nodes, (x) => G / params.kinds[x.kind].c_mem);
    const syn = [...worm.syn].sort((a, b) => a.post - b.post);
    this.sp = new Uint32Array(n + 1); syn.forEach((x) => this.sp[x.post + 1]++); for (let i = 0; i < n; i++) this.sp[i + 1] += this.sp[i];
    this.pre = Uint16Array.from(syn, (x) => (plate && x.senses ? 2 * n + x.senses.row - 1 + (x.senses.dir > 0 ? 0 : 24) : x.sign < 0 ? x.pre + n : x.pre)); this.plate = plate; this.sg = Float64Array.from(syn, (x) => x.g);
    this.ga = Uint16Array.from(worm.gaps, (x) => x.a); this.gb = Uint16Array.from(worm.gaps, (x) => x.b); this.gg = Float64Array.from(worm.gaps, (x) => x.g);
    this.base = new Float64Array(n); this.drive = new Float64Array(n);
    worm.nodes.forEach((x, i) => { this.base[i] = x.leak; this.drive[i] = x.leak * x.bias; this.gc[i] /= x.cap ?? 1; });
    for (const x of syn) this.base[x.post] += x.g;
    for (const x of worm.gaps) { this.base[x.a] += x.g; this.base[x.b] += x.g; }
    const tp = params.tempo;
    if (!tempoAt) { this.tempo = { ...worm.tempo, g: tp.g_on_units, full: tp.v_full, kf: G / tp.c_fast, ks: G / tp.c_slow, uf: new Float64Array(worm.tempo.muscles.length), us: new Float64Array(worm.tempo.muscles.length) };
      for (const m of worm.tempo.muscles) this.gc[m] = G / (params.kinds.muscle.c_mem - tp.c_fast); }
    else { // from the tuning (T.tempoAt, version 9 on) or trials (sim/_tempo_where.mjs): the same two switched capacitors on other cells. tempoAt: { cells: "muscle" | "command" | "motor", g: switch conductance in units }
      const pick = { command: /^(AVA|AVB|AVD|PVC)$/, motor: /^(DA|DB|DD|VA|VB|VD|AS)$/ }[tempoAt.cells], list = tempoAt.cells === "none" ? [] : pick ? worm.cells.flatMap((c, i) => (c.kind === "neuron" && pick.test(c.cls) ? [i] : [])) : worm.tempo.muscles;
      const r = tempoAt.scale ?? (pick ? params.kinds.neuron.c_mem / params.kinds.muscle.c_mem : 1), cf = tp.c_fast * r, cs = tp.c_slow * r;
      this.tempo = { ...worm.tempo, muscles: list, g: tempoAt.g ?? tp.g_on_units, full: tp.v_full, kf: G / cf, ks: G / cs, uf: new Float64Array(list.length), us: new Float64Array(list.length) };
      for (const m of list) if (!(pick && tempoAt.scale)) this.gc[m] = G / (G / this.gc[m] - cf);
      if (pick && tempoAt.bare) for (const m of worm.tempo.muscles) this.gc[m] = G / (params.kinds.muscle.c_mem - tp.c_fast); }
    if (parts?.cap) for (let i = 0; i < n; i++) this.gc[i] /= parts.cap[i];
    if (parts?.tempoF) { const T = this.tempo; T.kfs = Float64Array.from(T.muscles, (m) => T.kf / parts.tempoF[m]); T.kss = Float64Array.from(T.muscles, (m) => T.ks / parts.tempoS[m]); } // per-cell tempo capacitors (JS only so far; WebAssembly and GPU still use one value)
    this.v = Float64Array.from({ length: n }, () => this.rand() * 0.02);
    this.out = new Float64Array(2 * n + 48); this.led = new Float64Array(n); this.I = new Float64Array(n); this.slow = new Float64Array(n);
    this.pads = Object.entries(worm.inputs).map(([name, list]) => ({ name, list, level: 0, hold: worm.hold[name] ?? 0.1 })); this.press = {}; this.lag = 0; this.padVolts = params.slice.pad_on_v - params.supply.vmid;
    this.wander = new Float64Array(WANDER.names.length); this.wanderOn = worm.wander.length > 0; for (const x of worm.wander) this.base[x.post] += x.g;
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
  flows(I, g, uf, us) {
    const { n, v, out, sp, pre, sg, ga, gb, gg, base, drive, slow, extraG, extraI } = this, tp = this.tempo;
    for (let i = 0; i < n; i++) { let s = drive[i]; const e = sp[i + 1]; for (let k = sp[i]; k < e; k++) s += sg[k] * out[pre[k]]; I[i] = s + slow[i] * base[i] + extraI[i]; g[i] = base[i] + extraG[i]; }
    for (let k = 0; k < gg.length; k++) { I[ga[k]] += gg[k] * v[gb[k]]; I[gb[k]] += gg[k] * v[ga[k]]; }
    const on1 = (x) => { const y = (out[x] / tp.full - TEMPO.shift) / (1 - 2 * TEMPO.shift), e = TEMPO.smooth; if (TEMPO.hard) return Math.min(1, Math.max(0, y)); if (TEMPO.form === "exp") { const sp = (z) => (z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z))); return e * (sp(y / e) - sp((y - 1) / e)); } return 0.5 * (Math.sqrt(y * y + e * e) - Math.sqrt((y - 1) * (y - 1) + e * e) + 1); }, gf = tp.g * (1 - on1(tp.arousal)), gs = tp.g * on1(tp.serotonin);
    for (let k = 0; k < tp.muscles.length; k++) { const m = tp.muscles[k]; I[m] += gf * uf[k] + gs * us[k]; g[m] += gf + gs; }
    return [gf, gs];
  }
  senses(dt) {
    const food = this.pads.find((p) => p.name === "food"); this.lag += (food.level - this.lag) * (1 - Math.exp(-dt / this.worm.afterTime)); this.extraG.fill(0); this.extraI.fill(0);
    for (const p of this.pads) {
      if (p.name === "after") p.level = padMax0(this.lag - food.level); else if (p.name === "co2rise") { const c = this.pads.find((q) => q.name === "co2"), lv = c ? c.level : 0; this.co2lag = (this.co2lag ?? 0) + (lv - (this.co2lag ?? 0)) * (1 - Math.exp(-dt / this.worm.co2Adapt)); p.level = padMax0(lv - this.co2lag); } else if (PAD.hard) { const want = this.press[p.name] ?? 0, d = want - p.level; p.level += d * (1 - Math.exp(-dt / (d > 0 ? PAD.rise : p.hold))); }
      else { // the stimulus (22 Dec): an onset starts the receptor's response (rise PAD.rise), a release starts its decay (the sense's hold time); two linear filters, level = their difference
        const want = this.press[p.name] ?? 0, dw = want - (p.want ?? 0); p.want = want; if (dw > 0) p.on = (p.on ?? 0) + dw; else if (dw < 0) p.off = (p.off ?? 0) - dw; // bookkeeping of the stimulus: onsets and releases are separate events
        p.x = (p.x ?? 0) + ((p.on ?? 0) - (p.x ?? 0)) * (1 - Math.exp(-dt / PAD.rise)); p.y = (p.y ?? 0) + ((p.off ?? 0) - (p.y ?? 0)) * (1 - Math.exp(-dt / p.hold)); p.level = p.x - p.y;
        if (p.off > 1e3) { const m = p.off; p.on -= m; p.off -= m; p.x -= m; p.y -= m; } } // keep the numbers small on long runs (an exact shift)
      for (const x of p.list) { this.extraG[x.post] += x.g; this.extraI[x.post] += x.g * this.padVolts * p.level * (x.sign ?? 1); }
    }
    if (this.wanderOn) { // wanderPlan: recorded values instead of random ones, so that SPICE and this model can get the same
      const W = this.wander;
      if (this.wanderPlan) W.set(this.wanderPlan(this.t)); else for (let k = 0; k < W.length; k++) { const q = dt / WANDER.tau[k]; W[k] = Math.max(-WANDER.max, Math.min(WANDER.max, W[k] - q * W[k] + WANDER.rms * Math.sqrt(24 * q) * this.rand())); }
      for (const x of this.worm.wander) this.extraI[x.post] += x.g * x.sign * W[x.source];
    }
  }
  step(dt) {
    const { n, v, gc, slow } = this, tp = this.tempo, M = tp.muscles.length;
    const t = (this.tmp ??= { I0: new Float64Array(n), I1: new Float64Array(n), g0: new Float64Array(n), g1: new Float64Array(n), v0: new Float64Array(n), f: new Float64Array(M), s: new Float64Array(M) });
    this.extraG ??= new Float64Array(n); this.extraI ??= new Float64Array(n);
    const a = dt / 0.4, b = this.noise * Math.sqrt(2 * a) * Math.sqrt(12); for (let i = 0; i < n; i++) slow[i] += -a * slow[i] + b * this.rand();
    this.senses(dt);
    const go = (I, g) => { for (let i = 0; i < n; i++) { const target = I[i] / g[i]; v[i] = target + (t.v0[i] - target) * Math.exp(-dt * g[i] * gc[i]); } if (this.clamp) for (const [i, x] of this.clamp) v[i] = x; }; // clamp: test probe only
    t.v0.set(v);
    const [f0, s0] = this.flows(t.I0, t.g0, tp.uf, tp.us); go(t.I0, t.g0); this.outputs();
    const charge = (to, u, gx, k1, ks) => { const e = 1 - Math.exp(-dt * gx * k1); for (let k = 0; k < M; k++) { const m = tp.muscles[k]; to[k] = u[k] + ((t.v0[m] + v[m]) / 2 - u[k]) * (ks ? 1 - Math.exp(-dt * gx * ks[k]) : e); } };
    charge(t.f, tp.uf, f0, tp.kf, tp.kfs); charge(t.s, tp.us, s0, tp.ks, tp.kss);
    const [f1, s1] = this.flows(t.I1, t.g1, t.f, t.s); for (let i = 0; i < n; i++) { t.I0[i] = (t.I0[i] + t.I1[i]) / 2; t.g0[i] = (t.g0[i] + t.g1[i]) / 2; }
    go(t.I0, t.g0); this.outputs(); charge(tp.uf, tp.uf, (f0 + f1) / 2, tp.kf, tp.kfs); charge(tp.us, tp.us, (s0 + s1) / 2, tp.ks, tp.kss); this.t += dt; this.feel(dt);
  }
  feel(dt) {
    const { n } = this; if (this.plate && (this.due = (this.due ?? 0) + dt) > 0.0049) { const P = this.plate, b = this.pull(), soft = (x) => { const q = (x / P.limit) * (x / P.limit); return x / Math.sqrt(Math.sqrt(1 + q * q)); }; /* not **: its last digit depends on the version of Node */ for (let r = 0; r < 24; r++) b[r] = P.bend * P.pull * soft(b[r]); P.body.step(b, this.due); this.due = 0; for (let r = 0; r < 24; r++) { const x = P.body.bend[r] / P.bend / 2; this.out[2 * n + r] = x; this.out[2 * n + 24 + r] = -x; } }
  }
  throat() { const id = (this.throatIds ??= this.worm.cells.flatMap((c, i) => (/^pm[345]/.test(c.cell) ? [i] : []))); let s = 0; for (const i of id) s += this.out[i]; return s / id.length; }
  bend(into = new Float64Array(24)) { if (!this.plate) return this.pull(into); for (let r = 0; r < 24; r++) into[r] = this.plate.body.bend[r] / this.plate.bend; return into; }
  pull(into = new Float64Array(24)) {
    const { out, worm: { muscle } } = this;
    for (let r = 1; r <= 24; r++) {
      const q = (k) => { const i = muscle.get(k + r); return i === undefined ? null : out[i]; };
      const d = (q("DL") + q("DR")) / 2, l = q("VL"), rr = q("VR");
      into[r - 1] = d - (l === null ? rr : rr === null ? l : (l + rr) / 2);
    }
    return into;
  }
}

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
  let lag = 0; for (let r = 1; r < 8; r++) { const c = best.re[r - 1] * best.re[r] + best.im[r - 1] * best.im[r], d = best.im[r - 1] * best.re[r] - best.re[r - 1] * best.im[r]; lag += (Math.atan2(d, c) * 180) / Math.PI; }
  return { headLag: lag, freq: best.f, forward: fwd, backward: back, waves, tone, rms: Array.from(rms), amplitude: rms.reduce((a, b) => a + b, 0) / N, offset: mean.reduce((a, b) => a + Math.abs(b), 0) / N };
}
