import { bodyCurve, crawler } from "../app/layout.mjs"; import { waveStats } from "./worm.mjs";
const inNode = !!globalThis.process?.versions?.node, get = (u) => { const x = new XMLHttpRequest(); x.open("GET", u, false); x.send(); return x.responseText; };
const { readFileSync, readdirSync, existsSync, writeFileSync } = inNode ? await import("node:fs") : { readFileSync: get, existsSync: (u) => String(u).endsWith("targets.json"), readdirSync: () => [] };
export const HZ = 16, DT = 1 / HZ; const N = 100, M = 5, root = new URL("../data/real/foraging/Foraging/", import.meta.url);
const num = (f) => readFileSync(new URL(f, root), "utf8").trim().split(/\r?\n/).map((l) => l.trim().split(/\s+/).map(Number));
const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length, sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); }, med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN);
const corr = (a, b) => { const p = mean(a), q = mean(b); return mean(a.map((x, i) => (x - p) * (b[i] - q))) / (sd(a) * sd(b) + 1e-12); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const targetFile = new URL("../data/lifelike_targets.json", import.meta.url), saved = existsSync(targetFile) ? JSON.parse(readFileSync(targetFile, "utf8")) : null;
export const haveData = existsSync(root), shapes = saved?.shapes ?? num("eigenworms.txt").map((r) => r.slice(0, M));
export const names = haveData ? readdirSync(root).filter((d) => existsSync(new URL(d + "/tracking.txt", root))).sort((a, b) => +/(\d+)$/.exec(a)[1] - +/(\d+)$/.exec(b)[1]) : [];
export const ASIDE = [2, 5, 8, 11]; // every third worm, chosen before looking at any result

export const realModes = (name) => num(name + "/tracking.txt").map((r) => { const a = Array.from({ length: M }, (_, k) => r[k] ?? 0); return a.slice(0, 4).every(Number.isFinite) ? a.map((v) => (Number.isFinite(v) ? v : 0)) : null; });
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
const slide = (F, i) => { const A = F[i - 3], B = F[i + 3], C = F[i]; if (!A || !B || !C) return null; let n = 0, l = 0; for (let k = 10; k <= 50; k += 2) { const tx = C.X[k + 1] - C.X[k - 1], ty = C.Y[k + 1] - C.Y[k - 1], q = tx * tx + ty * ty, vx = B.X[k] - A.X[k], vy = B.Y[k] - A.Y[k]; l += (vx * tx + vy * ty) ** 2 / q; n += (vx * ty - vy * tx) ** 2 / q; } return Math.sqrt(n / l); };
const uneven = (R, freq) => { const ph = Array.from({ length: 11 }, (_, j) => { const k = 1 + 2 * j, m = mean(R.map((b) => b[k])); let c = 0, s = 0; R.forEach((b, i) => { c += (b[k] - m) * Math.cos(6.2832 * freq * i * DT); s += (b[k] - m) * Math.sin(6.2832 * freq * i * DT); }); return Math.atan2(s, c); }); return sd(ph.slice(1).map((p, j) => wrap(p - ph[j]))) * 57.3; };
export const track = (modes) => { const F = moves(modes), v = smooth(F.map((f) => (f ? f.v : null)), HZ >> 1); return { F, v }; };

export const LEVELS = {
  posture: { wave_size: 1, belly_back_swing: 1, shape4_size: 1, shape5_size: 1, bend_front: 1, bend_middle: 1, bend_rear: 1 },
  wave: { tempo: 1, waves_on_body: 0, front_delay: 0, speed: 1, distance_per_wave: 1, quick_nose: 1, tempo_varies: 1, size_varies: 1, stroke_unevenness: 1, sliding: 1, uneven_delay: 1 },
  links: { faster_tempo_faster_travel: 0, bigger_wave_faster_travel: 0, bend_steers: 0, curving: 1 },
  behaviour: { backward_share: 0, pause_share: 0, reversals_per_min: 1, reversal_seconds: 1, forward_run_seconds: 1, turn_after_reversal: 0, deep_turns_per_min: 1 } };
const FWD = 0.04;
export function measures(modes) {
  const { F, v } = track(modes), n = F.length, o = {}, known = v.filter((x) => x !== null), phase = F.map((f, i) => (f && F[i - 1] ? -wrap(Math.atan2(f.a[1], f.a[0]) - Math.atan2(F[i - 1].a[1], F[i - 1].a[0])) * HZ / 6.2832 : null)), pace = smooth(phase, HZ >> 1);
  const runs = (ok, secs) => { const out = []; let s = -1; for (let i = 0; i <= n; i++) { const g = i < n && v[i] !== null && ok(v[i], i); if (g && s < 0) s = i; if (!g && s >= 0) { if ((i - s) * DT >= secs) out.push([s, i]); s = -1; } } return out; };
  const fwd = runs((x) => x > FWD, 0.5), long = fwd.flatMap(([a, b]) => { const c = Math.floor(((b - a) * DT) / 8); return Array.from({ length: c }, (_, k) => [a + k * 8 * HZ, a + (k + 1) * 8 * HZ]); }), inF = fwd.flatMap(([a, b]) => F.slice(a, b)), rms = (a) => Math.sqrt(mean(a.map((x) => x * x)));
  if (long.length) {
    o.wave_size = rms(inF.map((f) => Math.hypot(f.a[0], f.a[1]))); o.belly_back_swing = sd(inF.map((f) => f.a[2])); o.shape4_size = sd(inF.map((f) => f.a[3])); o.shape5_size = sd(inF.map((f) => f.a[4]));
    const rows = (lo, hi) => rms(inF.flatMap((f) => f.bend.slice(lo, hi))); o.bend_front = rows(0, 6); o.bend_middle = rows(9, 15); o.bend_rear = rows(18, 24);
    const S = long.map(([a, b]) => { const w = waveStats(F.slice(a, b).map((f) => f.bend), DT), p = pace.slice(a, b).filter((x) => x !== null), size = F.slice(a, b).map((f) => Math.hypot(f.a[0], f.a[1])); let slow = 0, fast = 0; for (let q = 0.1; q < 4; q += 0.06) { let c = 0, s = 0; for (let i = a; i < b; i++) { const y = F[i].bend[0]; c += y * Math.cos(6.2832 * q * i * DT); s += y * Math.sin(6.2832 * q * i * DT); } if (q > 1.6 * w.freq) fast += c * c + s * s; else slow += c * c + s * s; }
      const h = F.slice(a, b).map((f) => f.h), m = (h.length - 1) / 2, turn = sum(h.map((x, i) => (i - m) * x)) / sum(h.map((_, i) => (i - m) ** 2)) * HZ * 57.3; const sl = []; for (let i = a; i < b; i++) { const q = slide(F, i); if (q !== null) sl.push(q); }
      return { sliding: med(sl), jump: uneven(F.slice(a, b).map((f) => f.bend), w.freq), tempo: mean(p), waves: w.waves, lag: w.headLag, speed: mean(v.slice(a, b)), quick: Math.sqrt(fast / slow), size: mean(size), uneven: sd(p) / Math.abs(mean(p)), turn, a3: mean(F.slice(a, b).map((f) => f.a[2])) }; });
    const g = (k) => S.map((s) => s[k]); o.tempo = med(g("tempo")); o.waves_on_body = med(g("waves")); o.front_delay = med(g("lag")); o.speed = med(g("speed")); o.distance_per_wave = med(S.map((s) => s.speed / s.tempo)); o.quick_nose = med(g("quick")); o.tempo_varies = sd(g("tempo")) / mean(g("tempo")); o.size_varies = sd(g("size")) / mean(g("size")); o.stroke_unevenness = med(g("uneven")); o.sliding = med(g("sliding")); o.uneven_delay = med(g("jump"));
    o.faster_tempo_faster_travel = corr(g("tempo"), g("speed")); o.bigger_wave_faster_travel = corr(g("size"), S.map((s) => s.speed / s.tempo)); o.bend_steers = corr(g("a3"), g("turn")); o.curving = rms(g("turn"));
  }
  const min = known.length * DT / 60, rev = runs((x) => x < -FWD, 0.5), at = (i, s) => { const t = []; for (let k = 0; k < 10 * HZ && t.length < 2 * HZ; k++) { const j = i + s * k; if (!F[j]) return null; if (v[j] > FWD) t.push(F[j].h); else t.length = 0; } return t.length < 2 * HZ ? null : mean(t); };
  o.backward_share = known.filter((x) => x < -FWD).length / known.length; o.pause_share = known.filter((x) => Math.abs(x) <= FWD).length / known.length; o.reversals_per_min = rev.length / min; o.reversal_seconds = rev.length ? med(rev.map(([a, b]) => (b - a) * DT)) : 0; o.forward_run_seconds = med(fwd.map(([a, b]) => (b - a) * DT));
  const ch = rev.map(([a, b]) => { const p = at(a - 1, -1), q = at(b, 1); return p === null || q === null ? null : Math.abs(wrap(q - p)) * 57.3; }).filter((x) => x !== null); o.turn_after_reversal = ch.length ? mean(ch) : NaN;
  let deep = 0, on = false; for (const f of F) { if (!f) continue; const b = Math.abs(f.a[2]); if (!on && b > 15) { deep++; on = true; } if (b < 7) on = false; } o.deep_turns_per_min = deep / min;
  return o;
}
const form = (x, log) => (x === undefined || !Number.isFinite(x) ? null : log ? Math.log(Math.max(x, 0.02)) : x);
export const targets = (list) => Object.fromEntries(Object.values(LEVELS).flatMap((l) => Object.entries(l)).map(([k, log]) => { const x = list.map((m) => form(m[k], log)).filter((y) => y !== null), m = mean(x), s = Math.sqrt(sum(x.map((y) => (y - m) ** 2)) / (x.length - 1)) * Math.sqrt(1 + 1 / x.length); return [k, { m, s: Math.max(s, log ? 0.05 : 0.02 * Math.abs(m)), log }]; }));
export function score(o, T) {
  const z = {}, parts = {}, level = {}; for (const [l, ks] of Object.entries(LEVELS)) { const e = []; for (const k of Object.keys(ks)) { const x = form(o[k], T[k].log); z[k] = x === null ? 9 : (x - T[k].m) / T[k].s; parts[k] = Math.exp(-0.5 * (Math.max(0, Math.abs(z[k]) - 1) / 1.5) ** 2); e.push(Math.log(Math.max(0.02, parts[k]))); } level[l] = Math.exp(mean(e)); }
  return { total: Math.exp(mean(Object.values(level).map(Math.log))), level, parts, z };
}
export const passes = (s, limits) => Object.entries(s.level).filter(([k, v]) => v < limits[k]).map(([k]) => k);
