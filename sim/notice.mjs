import { track, HZ } from "./lifelike.mjs";
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const SAY = { curl: ["total bend, nose to tail", "radians"], deepest: ["deepest local bend", "radians per body length"], size: ["size of the bends", "radians per body length"], change: ["speed of shape change", ""], travel: ["travel", "body lengths a second"], turning: ["turning", "degrees a second"] };
export function seconds(modes) { // 16 sets of shape numbers a second -> one line per second
  const { F, v } = track(modes), out = []; for (let i = 0; i + HZ < F.length; i += HZ) { const W = F.slice(i, i + HZ + 1); if (W.some((f) => !f)) continue; const b = W.map((f) => f.bend);
    out.push({ t: i / HZ, curl: Math.abs(mean(b.map((x) => mean(x)))), deepest: Math.max(...b.flatMap((x) => x.map(Math.abs))), size: Math.sqrt(mean(b.flatMap((x) => x.map((y) => y * y)))), change: Math.sqrt(mean(b.slice(1).flatMap((x, k) => x.map((y, r) => ((y - b[k][r]) * HZ) ** 2)))), travel: mean(v.slice(i, i + HZ)), turning: Math.abs(wrap(W.at(-1).h - W[0].h)) * 57.3 }); }
  return out;
}
const still = (x, R) => x.change < R.change[0] && Math.abs(x.travel) < 0.04, curled = (x, R) => x.curl > R.curl[3];
export const does = (x, R) => (curled(x, R) ? (still(x, R) ? "curled up, still" : "curled up") : still(x, R) ? "still" : x.travel > 0.04 ? "crawling forward" : x.travel < -0.04 ? "backing up" : "on the spot");
export const ODD = [
  ["curled up", 2, curled], ["frozen", 2, still], ["moving on the spot", 4, (x, R) => x.change >= R.change[2] && Math.abs(x.travel) < 0.04], ["backing up without end", 9, (x) => x.travel < -0.04],
  ["going round in circles", 6, (x) => (x.turnMean ?? x.turning) > 45], ["forward and backward neurons both on", 2, (x) => x.F > 0.25 && x.B > 0.25], ["forward and backward neurons both off", 2, (x) => x.F < 0.1 && x.B < 0.1],
  ["more than a third of the muscles at their limit", 2, (x) => x.full > 0.33], ["backward neuron on, but not backing up", 2, (x) => x.B > 0.25 && x.F < 0.1 && x.travel > -0.02] ];
export const outside = (x, R, k) => { const [lo, , , hi] = R[k], low = k === "travel" || k === "change" || k === "size"; return x[k] > hi || (low && x[k] < lo); };
export class Notice {
  constructor(R) { this.R = R; this.state = null; this.run = new Map(); this.last = []; this.next = null; }
  add(x) {
    const { R } = this, out = [], d = does(x, R); this.last.push(x); if (this.last.length > 5) this.last.shift(); x.turnMean = this.last.length < 5 ? 0 : mean(this.last.map((y) => y.turning));
    if (d === this.state) this.next = null; else if (this.state === null || d === this.next) { this.state = d; this.next = null; out.push({ kind: "does", t: x.t, text: d }); } else this.next = d; // a new state counts once seen twice
    const check = (name, need, on, text, kind) => { const n = this.run.get(name) ?? { secs: 0, told: false, from: x.t }; if (on) { if (!n.secs) n.from = x.t; n.secs++; if (n.secs >= need && !n.told) { n.told = true; out.push({ kind, t: n.from, text: text() }); } } else { if (n.told) out.push({ kind: "over", t: x.t, text: `${name}: over after ${n.secs} s` }); n.secs = 0; n.told = false; } this.run.set(name, n); };
    for (const [name, need, ok] of ODD) check(name, need, ok(x, R), () => name, "odd");
    for (const k of Object.keys(SAY)) check(`unusual ${SAY[k][0]}`, 2, outside(x, R, k), () => `unusual ${SAY[k][0]}: ${`${x[k].toFixed(2)} ${SAY[k][1]}`.trim()}, real worms ${R[k][0].toFixed(2)} to ${R[k][3].toFixed(2)}`, "outside");
    return out;
  }
}
