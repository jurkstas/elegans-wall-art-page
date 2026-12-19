// Front-panel layout in millimetres, generated from the cell table. x: head (left) to tail, y: up, origin at panel centre.
export const PANEL = {
  w: 640, top: 366, bottom: -688,
  // LED fields with the undulating worm. A: shape only, above the anatomy. B: cells and muscles inside the moving shape.
  fieldA: { x0: -300, x1: 300, y: 288, h: 132, pitch: 4, half: 13, swing: 46 },
  fieldB: { x0: -300, x1: 300, y: 236, h: 236, pitch: 4, half: 33, swing: 76 },
  anatomy: { x0: -300, x1: 300, y: 150, half: 27 },   // body centre line and half height at the thickest point
  muscleRows: { DL: 197, DR: 189, VL: 111, VR: 103 }, // y of the four rows of muscle bars
  chips: { y: 88, rows: 5, dy: 10, dx: 6.3 },
  grid: { x0: -300, top: 30, pitch: 1.27 },
  pads: { food: { x: -290, label: "FOOD" }, light: { x: -235, label: "LIGHT" }, front: { x: -140, label: "TOUCH FRONT" }, tail: { x: 235, label: "TOUCH TAIL" } }, padY: { A: 210, B: 106 }, padR: 6,
};
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// body half height along 0 (nose) .. 1 (tail tip), as a share of the maximum: blunt head, long pointed tail
export const outline = (u) => Math.sqrt(clamp(u / 0.06, 0, 1)) * clamp((1 - u) / 0.22, 0, 1) ** 0.75 * 0.92 + 0.08 * (u > 0 && u < 1 ? 1 : 0);

export function layout(cells) {
  const P = PANEL, A = P.anatomy, W = A.x1 - A.x0, neurons = cells.filter((c) => c.kind === "neuron");
  const ys = neurons.map((c) => +c.y).sort((a, b) => a - b), n = ys.length, lo = ys[0], hi = ys[n - 1];
  // The head holds about 190 of 302 neurons in a sixth of the body, so it is enlarged
  const along = (y) => { let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; ys[m] < y ? (a = m + 1) : (b = m); } return 0.025 + 0.95 * (0.5 * ((y - lo) / (hi - lo)) + 0.5 * (a / (n - 1))); };
  // The model worm is bent. Straighten it using the ventral cord, which runs along the belly.
  const cord = neurons.filter((c) => /^(DA|DB|DD|VA|VB|VC|VD|AS)\d/.test(c.cell)).map((c) => [+c.y, +c.z]).sort((a, b) => a[0] - b[0]);
  const belly = (y) => { const near = cord.map((c) => [Math.abs(c[0] - y), c[1]]).sort((a, b) => a[0] - b[0]).slice(0, 7).map((c) => c[1]).sort((a, b) => a - b); return near[3]; };
  const headZ = neurons.filter((c) => +c.y < -245).map((c) => +c.z).sort((a, b) => a - b), headMid = headZ[headZ.length >> 1];
  const pos = new Map();
  for (const c of neurons) {
    const u = along(+c.y), isCord = /^(DA|DB|DD|VA|VB|VC|VD|AS)\d/.test(c.cell), inHead = +c.y < -235;
    const z = inHead ? (+c.z - headMid) / 15 : isCord ? -0.72 : clamp((+c.z - belly(+c.y)) / 24 - 0.8, -0.85, 0.85);
    pos.set(c.cell, { x: A.x0 + u * W, y: A.y + clamp(z, -0.9, 0.9) * A.half * outline(u), r: 1.3 });
  }
  const fixed = [];
  // Pharynx (throat) as a row of red bars along the middle of the head
  const px = (i) => A.x0 + W * (0.045 + 0.034 * i);
  for (const c of cells) {
    let m;
    if ((m = /^pm(\d)(d|vl|vr)?$/.exec(c.cell))) fixed.push([c.cell, px(+m[1]), A.y + ({ d: 4.6, vl: 0, vr: -4.6 }[m[2]] ?? 0), 14, 3.4]);
    else if ((m = /^mc(\d)(dl|dr|v)$/.exec(c.cell))) pos.set(c.cell, { x: px([1.5, 4.5, 6.5][m[1] - 1] ), y: A.y + { dl: 8.4, dr: -8.4, v: 2.3 }[m[2]], r: 1.1 });
    else if ((m = /^([uv]m)(\d)([ap])([LR])$/.exec(c.cell))) { const k = (m[1] === "vm" ? 0 : 1) * 2 + (+m[2] - 1); fixed.push([c.cell, A.x0 + W * 0.6 + (m[3] === "a" ? -1 : 1) * (5 + k * 8), A.y + (m[4] === "L" ? 3 : -3) - 4, 7, 2.6]); }
  }
  const spot = { hyp: [0.42, 0.75], intestine: [0.5, 0.05], bm: [0.33, 0.1], hmc: [0.36, 0.7], exc_cell: [0.34, -0.15], exc_gl: [0.345, -0.4], intL: [0.82, 0.15], intR: [0.82, -0.15], anal: [0.9, 0.1], sph: [0.91, -0.25] };
  let k = 0;
  for (const c of cells) if (!pos.has(c.cell) && !fixed.some((f) => f[0] === c.cell) && c.kind !== "body_muscle") {
    const s = spot[c.cell] ?? [0.05 + 0.0165 * k++, 0.6 * (k % 2 ? 1 : -1)];
    pos.set(c.cell, { x: A.x0 + W * s[0], y: A.y + s[1] * A.half * outline(s[0]), r: c.kind === "gut_muscle" ? 1.8 : 1.2 });
  }
  for (const [name, x, y, w, h] of fixed) pos.set(name, { x, y, w, h });
  // Push overlapping lights apart, keeping them inside the body
  const free = [...pos.entries()].filter(([, p]) => !p.w).map(([, p]) => ({ p, x0: p.x, y0: p.y })), bars = [...pos.values()].filter((p) => p.w), gap = 5.1;
  for (let it = 0; it < 500; it++) {
    for (let i = 0; i < free.length; i++) {
      const a = free[i].p;
      for (let j = i + 1; j < free.length; j++) { const b = free[j].p, dx = b.x - a.x || 1e-3 * (i - j), dy = b.y - a.y || 1e-3, d = Math.hypot(dx, dy); if (d < gap) { const s = ((gap - d) / d) * 0.5; a.x -= dx * s; a.y -= dy * s; b.x += dx * s; b.y += dy * s; } }
      for (const b of bars) { const dx = a.x - b.x, dy = a.y - b.y, ox = b.w / 2 + 1.7 - Math.abs(dx), oy = b.h / 2 + 2.1 - Math.abs(dy); if (ox > 0 && oy > 0) { if (oy < ox) a.y += oy * Math.sign(dy || 1); else a.x += ox * Math.sign(dx || 1); } }
      if (it < 400) { a.x += (free[i].x0 - a.x) * 0.02; a.y += (free[i].y0 - a.y) * 0.02; }
      a.x = clamp(a.x, A.x0 + 4, A.x1 - 3); const lim = Math.max(1, A.half * outline((a.x - A.x0) / W) - 2.2); a.y = clamp(a.y, A.y - lim, A.y + lim);
    }
  }
  const barW = W / 24;
  for (const c of cells) if (c.kind === "body_muscle") { const x = A.x0 + (+c.muscle_row - 0.5) * barW; pos.set(c.cell, { x, y: P.muscleRows[c.quadrant], w: barW - 3, h: 5.2 }); }
  return pos;
}

// Resistor grid. Every cell has one column, its membrane, sorted along the body so it hangs below the cell's light.
// Rows are sending cells. A chemical synapse sits where row and column cross. Below the rows the columns turn
// diagonal, and a gap junction between two cells sits where their diagonals meet.
export function wiring(worm, pos) {
  const G = PANEL.grid, n = worm.cells.length, order = [...Array(n).keys()].sort((a, b) => pos.get(worm.cells[a].cell).x - pos.get(worm.cells[b].cell).x), col = new Map(order.map((c, i) => [c, i]));
  const senders = new Set(worm.syn.filter((s) => s.origin !== "added").map((s) => s.pre)), rows = order.filter((i) => senders.has(i)), row = new Map(rows.map((c, i) => [c, i]));
  const X = (i) => G.x0 + col.get(i) * G.pitch, bottom = G.top - rows.length * G.pitch - 6, synapses = [], gaps = [], added = [];
  for (const s of worm.syn) {
    if (s.origin === "added") added.push({ x: 305.5 + (added.length % 6) * 2.2, y: G.top - 5 - Math.floor(added.length / 6) * 3.4, sign: s.sign, pre: s.pre, post: s.post });
    else synapses.push({ x: X(s.post), y: G.top - row.get(s.pre) * G.pitch, sign: s.sign, license: s.origin === "license", pre: s.pre, post: s.post });
  }
  for (const g of worm.gaps) gaps.push({ x: (X(g.a) + X(g.b)) / 2, y: bottom - Math.abs(X(g.a) - X(g.b)) / 2, a: g.a, b: g.b });
  return { synapses, gaps, added, rows: rows.length, bottom, left: G.x0, right: G.x0 + (n - 1) * G.pitch };
}

// Where the body's centre line is, from the 24 bend signals. For a travelling wave the sideways position is the
// bend upside down, so each column needs only its own muscles' signals and a resistor divider between neighbours.
export function bodyLine(bend, u) { // u: 0 nose .. 1 tail; returns about -1..1
  const at = (r) => { const b = (k) => bend[Math.max(0, Math.min(23, k))]; return (b(r - 1) + 2 * b(r) + b(r + 1)) / 4; };
  const p = u * 24 - 0.5, i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f);
  return -Math.tanh((at(i) * (1 - s) + at(i + 1) * s) * 1.1);
}
