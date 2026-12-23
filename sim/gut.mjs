
export const GUT_DEFAULTS = {
  rings: 9,
  tau_v: 0.2, a: 1, knee: 0.5, c_w: 1, bias: 0, bias_back: 0.03, w_rest: -0.6, w_top: 1, w_on: 0.3, w_knee: 0.1, tau_rise: 4, tau_fall: 37, gap: 0.6,
  tau_pep: 1.5, pep_gain: 1, tau_n: 0.1, n_bias: -0.4, n_w_top: 2, n_tau_rise: 0.5, n_tau_fall: 5, avl_pep: 1.2, dvb_pep: 0.9, avl_dvb_gap: 1,
  tau_hmc: 0.3, hmc_gain: 1, tau_neck: 0.3, neck_gap: 1, tau_pbm: 0.3, pbm_gain: 1, tau_ent: 1.5, ent_gain: 1, ent_in: 5, ent_tau: 1.5, act_knee: 0.15,
  food: 1, tau_q: 20, fill: 0.02, drift: 0.3, mix: 3, expel: 1, // in the worm expel is 30 (gut_worm.mjs; a guess: about half the back ring per expulsion)
  fed_gate: 0, tau_fed: 300, fed_full: 0.67, fed_knee: 0.15,
  eat_knee: 0.08, eat_at: 0.33, push: 5, tau_dig: 300,
  hose: 0, sq_gain: 2, tau_hose: 10, tau_out: 1, anus_at: 1, anus_knee: 0.12,
};

const V = (n) => ({ s: `(V(${n})-V(mid))`, f: (x) => x[n], u: [n] });
const K = (k) => ({ s: `(${+k})`, f: () => +k, u: [] });
const join2 = (a, b, op, fn) => ({ s: `(${a.s}${op}${b.s})`, f: (x) => fn(a.f(x), b.f(x)), u: [...a.u, ...b.u] });
const add = (...t) => t.reduce((a, b) => join2(a, b, "+", (p, q) => p + q));
const sub = (a, b) => join2(a, b, "-", (p, q) => p - q);
const mul = (...t) => t.reduce((a, b) => join2(a, b, "*", (p, q) => p * q));
const tanh = (a) => ({ s: `tanh(${a.s})`, f: (x) => Math.tanh(a.f(x)), u: a.u });
const sig = (a) => ({ s: `(1/(1+exp(-${a.s})))`, f: (x) => 1 / (1 + Math.exp(-a.f(x))), u: a.u });
const on = (n, knee, at = 0) => sig(mul(K(1 / knee), sub(V(n), K(at))));

export function gutParts(G0 = {}, { remove = [] } = {}) {
  const G = { ...GUT_DEFAULTS, ...G0 }, P = [], Cbase = 1e-6, sheet = "gut";
  const C = (net, tau_unused, note) => P.push({ ref: `${net}.C`, type: "C", value: Cbase, pins: { 1: net, 2: "mid" }, sheet, note });
  const I = (ref, net, e, note) => P.push({ ref, type: "IDEAL", value: e, pins: { 1: "mid", 2: net }, sheet, ideal: true, note, into: net });
  const R = (ref, a, b, ohm, note) => P.push({ ref, type: "R", value: ohm, pins: { 1: a, 2: b }, sheet, note });
  const g = (tau) => Cbase / tau; // conductance that gives this time constant with the base capacitor
  const cell = (name, { tau, a, knee, cw, w_rest, w_top, w_on, w_knee, tau_rise, tau_fall }, drive) => {
    const v = `${name}.v`, w = `${name}.w`;
    C(v, tau, "membrane"); R(`${name}.Rl`, v, "mid", 1 / g(tau), "leak");
    I(`${name}.Bfb`, v, mul(K(g(tau) * a), tanh(mul(K(1 / knee), V(v)))), "positive feedback, smooth knee: OTA (tanh), not designed yet");
    I(`${name}.Bw`, v, mul(K(-g(tau) * cw), V(w)), "recovery pulls the cell down: not designed yet");
    I(`${name}.Bin`, v, mul(K(g(tau)), drive), "bias and inputs: not designed yet");
    C(w, tau_fall, "recovery");
    I(`${name}.Brise`, w, mul(K(g(tau_rise)), on(v, w_knee, w_on), sub(K(w_top), V(w))), "recovery charges while the cell is high: smooth switch, not designed yet");
    I(`${name}.Bfall`, w, mul(K(g(tau_fall)), sub(K(w_rest), V(w))), "recovery leaks back: not designed yet");
  };
  const ring = { tau: G.tau_v, a: G.a, knee: G.knee, cw: G.c_w, w_rest: G.w_rest, w_top: G.w_top, w_on: G.w_on, w_knee: G.w_knee, tau_rise: G.tau_rise, tau_fall: G.tau_fall };
  const hunger = G.fed_gate ? (C("fed", G.tau_fed), R("fed.Rl", "fed", "mid", 1 / g(G.tau_fed), "fed leaks: not designed yet"), I("fed.Bin", "fed", mul(K(g(G.tau_fed) / G.fed_full), V("pump")), "pumping charges fed: not designed yet"),
    mul(K(-G.fed_gate), sub(K(1), sig(mul(K(1 / G.fed_knee), sub(V("fed"), K(0.5))))))) : K(0);
  for (let i = 1; i <= G.rings; i++) cell(`gut${i}`, ring, add(K(G.bias + (i === G.rings ? G.bias_back : 0)), hunger));
  for (let i = 1; i < G.rings; i++) R(`gut.G${i}`, `gut${i}.v`, `gut${i + 1}.v`, 1 / (g(G.tau_v) * G.gap), "gap junction between rings");
  C("pep", G.tau_pep); R("pep.Rl", "pep", "mid", 1 / g(G.tau_pep), "peptide fades");
  I("pep.Bin", "pep", mul(K(g(G.tau_pep) * G.pep_gain / G.rings), add(...Array.from({ length: G.rings }, (_, k) => on(`gut${k + 1}.v`, G.act_knee)))), "peptide release from active rings: not designed yet");
  const nrn = { tau: G.tau_n, a: G.a, knee: G.knee, cw: G.c_w, w_rest: 0, w_top: G.n_w_top, w_on: G.w_on, w_knee: G.w_knee, tau_rise: G.n_tau_rise, tau_fall: G.n_tau_fall };
  cell("AVL", nrn, add(K(G.n_bias), mul(K(G.avl_pep), V("pep"))));
  cell("DVB", nrn, add(K(G.n_bias), mul(K(G.dvb_pep), V("pep"))));
  R("AVL_DVB.G", "AVL.v", "DVB.v", 1 / (g(G.tau_n) * G.avl_dvb_gap), "gap junction AVL-DVB");
  const leaky = (name, tau, e, note) => { C(name, tau); R(`${name}.Rl`, name, "mid", 1 / g(tau), "leak"); if (e) I(`${name}.Bin`, name, mul(K(g(tau)), e), note); };
  leaky("hmc", G.tau_hmc, mul(K(G.hmc_gain), on("AVL.v", G.act_knee)), "AVL to hmc (peptide FLP-22 and synapse): not designed yet");
  leaky("neck", G.tau_neck, null); R("hmc_neck.G", "hmc", "neck", 1 / (g(G.tau_neck) * G.neck_gap), "gap junction hmc to neck muscles");
  leaky("pbm", G.tau_pbm, mul(K(G.pbm_gain), on(`gut${G.rings}.v`, G.act_knee)), "back of the gut to back body muscles (acid, no synapse): not designed yet");
  leaky("entsyn", G.tau_ent, mul(K(G.ent_gain), add(on("AVL.v", G.act_knee), on("DVB.v", G.act_knee))), "AVL and DVB to enteric muscles (excitatory GABA): not designed yet");
  cell("ent", { ...nrn, tau: G.ent_tau }, add(K(G.n_bias), mul(K(G.ent_in), V("entsyn"))));
  for (let i = 1; i <= G.rings; i++) C(`q${i}`, G.tau_q, "gut content");
  const eating = on("pump", G.eat_knee, G.eat_at);
  I("q.fill", "q1", G.fed_gate ? mul(K(g(G.tau_q) * G.fill), eating) : K(g(G.tau_q) * G.fill * G.food), "filling: fixed (gut alone), or while the throat pumps (in the worm): not designed yet");
  const press = (i) => mul(V(`q${i}`), add(K(1), mul(K(G.sq_gain), V(`sq${i}`))));
  if (G.hose) for (let i = 1; i < G.rings; i++) {
    const flow = mul(K(g(G.tau_hose)), sub(press(i), press(i + 1)));
    I(`q.H${i}a`, `q${i}`, mul(K(-1), flow), "tube between rings: flow by pressure difference (analog multiplier for the squeeze), not designed yet"); I(`q.H${i}b`, `q${i + 1}`, flow, "");
  }
  else for (let i = 1; i < G.rings; i++) {
    const carry = G.fed_gate ? add(mul(K(g(G.tau_q) * G.drift), eating), mul(K(g(G.tau_q) * G.push), on("pbm", G.act_knee))) : K(g(G.tau_q) * G.drift);
    const flow = add(mul(carry, V(`q${i}`)), mul(K(g(G.tau_q) * G.mix), on(`gut${i}.v`, G.act_knee), sub(V(`q${i}`), V(`q${i + 1}`))));
    I(`q.F${i}a`, `q${i}`, mul(K(-1), flow), "carried back while eating and at the rear squeeze, mixed by contraction: not designed yet"); I(`q.F${i}b`, `q${i + 1}`, flow, "");
  }
  if (G.fed_gate) for (let i = 1; i <= G.rings; i++) R(`q${i}.Rd`, `q${i}`, "mid", 1 / g(G.tau_dig), "digestion (a guess, not measured)");
  if (G.hose) I("q.out", `q${G.rings}`, mul(K(-g(G.tau_out)), on("anus", G.anus_knee, G.anus_at), press(G.rings)), "outflow while the anal depressor opens the end: smooth switch, not designed yet");
  else I("q.out", `q${G.rings}`, mul(K(-g(G.tau_q) * G.expel), on("ent.v", G.act_knee), V(`q${G.rings}`)), "pushed out by expulsion: not designed yet");
  const gone = (n) => remove.some((c) => n.startsWith(c + ".") || n === c);
  const keep = P.filter((q) => !Object.values(q.pins).some(gone) && !(q.type === "IDEAL" && q.value.u.some(gone)));
  return { parts: keep, G };
}

export function gutSpice(parts) {
  const id = (r) => r.replace(/[^A-Za-z0-9_]/g, "_");
  return parts.map((q) => q.type === "R" ? `R${id(q.ref)} ${q.pins[1]} ${q.pins[2]} ${q.value}` : q.type === "C" ? `C${id(q.ref)} ${q.pins[1]} ${q.pins[2]} ${q.value}` : `B${id(q.ref)} mid ${q.into} I=${q.value.s}`).join("\n");
}

export function gutRun(parts, { T = 600, dt = 1e-3, every = 0.01, start = {}, nets }) {
  const names = [...new Set(parts.flatMap((q) => Object.values(q.pins)))].filter((n) => n !== "mid"), idx = new Map(names.map((n, i) => [n, i]));
  const cap = new Float64Array(names.length), x = Object.fromEntries(names.map((n) => [n, start[n] ?? 0]));
  for (const q of parts) if (q.type === "C") cap[idx.get(q.pins[1])] += q.value;
  const Rs = parts.filter((q) => q.type === "R"), Bs = parts.filter((q) => q.type === "IDEAL").map((q) => [q.into, q.value.f]);
  const dI = Object.fromEntries(names.map((n) => [n, 0])), out = { t: [], ...Object.fromEntries(nets.map((n) => [n, []])) }, rec = Math.round(every / dt);
  for (let s = 0; s <= Math.round(T / dt); s++) {
    if (s % rec === 0) { out.t.push(s * dt); for (const n of nets) out[n].push(x[n]); }
    for (const n of names) dI[n] = 0;
    for (const q of Rs) { const a = q.pins[1], b = q.pins[2], i = ((x[a] ?? 0) - (b === "mid" ? 0 : x[b])) / q.value; dI[a] -= i; if (b !== "mid") dI[b] += i; }
    for (const [n, f] of Bs) dI[n] += f(x);
    for (const n of names) x[n] += (dt * dI[n]) / cap[idx.get(n)];
  }
  return out;
}

export function events(t, y, from = 0, level = null) {
  const k0 = t.findIndex((s) => s >= from), part = y.slice(k0), lo = Math.min(...part), hi = Math.max(...part), h = level ?? (lo + hi) / 2, E = [];
  if (hi - lo < 0.05 || hi < h) return { E, lo, hi };
  for (let k = Math.max(1, k0); k < y.length; k++) if (y[k - 1] < h && y[k] >= h) E.push(t[k - 1] + ((h - y[k - 1]) / (y[k] - y[k - 1])) * (t[k] - t[k - 1]));
  return { E, lo, hi };
}
