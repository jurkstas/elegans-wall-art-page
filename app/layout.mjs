// Front-panel layout in millimetres, generated from the cell table. x: head (left) to tail, y: up, origin at panel centre.
export const PANEL = {
  w: 640, top: 404, bottom: -688,
  // Crawling display: a 640 x 480 pixel screen above the anatomy, drawn by a microcontroller from the muscle voltages.
  // x, y: centre on the panel in mm. mm: size of one pixel, here a 10.4 inch screen.
  screen: { x: 0, y: 312, w: 640, h: 480, mm: 0.33, frame: 6 },
  // The worm on it, in pixels. length, half: body length and half thickness, about 1:16 as in a real adult (roughly 1 mm by 65 to 80 um); short enough to fit the screen in every direction.
  // bend: how strongly the muscle signals curve the body, set so that its bends match 12 recorded worms (sim/lifelike.mjs).
  // limit: softly caps very strong bends, so that a reversal does not fold the body up.
  crawl: { length: 440, half: 14, bend: 11, limit: 3 },
  // Dim dots sliding past under the worm, in pixels. dot: radius. clear: gap around the worm. grip: how many times harder the body slides sideways than lengthwise. 80: recorded worms
  // then travel as far as they really did (sim/run_slip.mjs); on agar a worm lies in its own groove.
  ground: { spacing: 64, dot: 3, clear: 9, grip: 80 },
  // How the view follows the worm. rate: lower is smoother (per second). reach: distance from the middle, in pixels, at which it follows twice as quickly.
  follow: { rate: 0.4, reach: 45 },
  anatomy: { x0: -300, x1: 300, y: 150, half: 27 },   // body centre line and half height at the thickest point
  muscleRows: { DL: 197, DR: 189, VL: 111, VR: 103 }, // y of the four rows of muscle bars
  chips: { y: 88, rows: 5, dy: 10, dx: 6.3 },
  grid: { x0: -300, top: 30, pitch: 1.27 },
  pads: { food: { x: -290, label: "FOOD" }, light: { x: -235, label: "LIGHT" }, front: { x: -140, label: "TOUCH FRONT" }, tail: { x: 235, label: "TOUCH TAIL" } }, padY: 210, padR: 6,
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

// The crawling worm's centre line: a curve of fixed length. Each bend turns everything beyond it, so the direction at a place is
// the sum of the bends before it, and the position is the sum of all the short steps in those directions. Deeper bends therefore
// bring nose and tail closer together instead of stretching the body. The result is centred and levelled.
export function bodyCurve(N = 150) {
  const F = PANEL.crawl, ds = F.length / N, x = new Float64Array(N + 1), y = new Float64Array(N + 1), turn = new Float64Array(N), B = { N, ds, x, y, turn, update };
  const soft = (b) => b / (1 + (b / F.limit) ** 4) ** 0.25;
  function update(bend) {
    let a = 0, mx = 0, my = 0, level = 0, total = 0;
    for (let k = 0; k < N; k++) { // direction along the body: bends added up, each a blend of the two nearest muscle rows
      const u = (k + 0.5) / N, p = clamp(u * 24 - 0.5, 0, 23), i = Math.min(22, Math.floor(p)), step = (F.bend * lerp(soft(bend[i]), soft(bend[i + 1]), p - i)) / N;
      turn[k] = a + step / 2; a += step; level += u * (1 - u) * turn[k]; total += u * (1 - u);
    }
    x[0] = y[0] = 0; level /= total; // level: average direction, the middle of the body counting most
    for (let k = 0; k < N; k++) { const t = (turn[k] -= level); x[k + 1] = x[k] + ds * Math.cos(t); y[k + 1] = y[k] + ds * Math.sin(t); }
    for (let k = 0; k <= N; k++) { mx += x[k] / (N + 1); my += y[k] / (N + 1); }
    for (let k = 0; k <= N; k++) { x[k] -= mx; y[k] -= my; }
    return B;
  }
  return B;
}

// Free crawling: where the body goes and which way it faces, from its changing shape alone. Every piece of the body resists sliding
// sideways `grip` times more than sliding lengthwise (resistive force theory). At every moment the worm moves and turns so that all
// pushes along x, all pushes along y and all turning moments add up to zero. x, y: distance travelled in pixels; heading in radians, 0 = facing left.
export function crawler() {
  let ox, oy, ot; const W = { x: 0, y: 0, heading: 0, move };
  function move(B, dt) {
    if (ox) {
      const K = PANEL.ground.grip, m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; // three balances for: speed along x, speed along y, turning
      for (let k = 1; k < B.N; k += 3) {
        const x = (B.x[k] + ox[k]) / 2, y = (B.y[k] + oy[k]) / 2, t = (B.turn[k] + ot[k]) / 2, c = Math.cos(t), q = Math.sin(t), vx = (B.x[k] - ox[k]) / dt, vy = (B.y[k] - oy[k]) / dt;
        const a = c * c + K * q * q, b = (1 - K) * c * q, d = q * q + K * c * c, ta = x * b - y * a, td = x * d - y * b, fx = a * vx + b * vy, fy = b * vx + d * vy; // drag of this piece
        m[0][0] += a; m[0][1] += b; m[0][2] += ta; m[0][3] -= fx; m[1][1] += d; m[1][2] += td; m[1][3] -= fy; m[2][2] += x * td - y * ta; m[2][3] -= x * fy - y * fx;
      }
      m[1][0] = m[0][1]; m[2][0] = m[0][2]; m[2][1] = m[1][2];
      for (let p = 0; p < 3; p++) for (let j = 0; j < 3; j++) if (j !== p) { const f = m[j][p] / m[p][p]; for (let k = p; k < 4; k++) m[j][k] -= f * m[p][k]; }
      const u = m[0][3] / m[0][0], v = m[1][3] / m[1][1], turn = (m[2][3] / m[2][2]) * dt, h = W.heading + turn / 2;
      W.x += (Math.cos(h) * u - Math.sin(h) * v) * dt; W.y += (Math.sin(h) * u + Math.cos(h) * v) * dt; W.heading += turn;
    }
    ox = Float64Array.from(B.x); oy = Float64Array.from(B.y); ot = Float64Array.from(B.turn); return W;
  }
  return W;
}

// The view follows the worm the way eyes do: it picks up the worm's average speed and glides, so the push of every single stroke shows
// as a small surge of the worm in the picture, not as a jerk of the ground. The further the worm gets from the middle, the quicker it follows.
export function follower() {
  let u = 0, v = 0; const E = { x: 0, y: 0, follow };
  function follow(target, dt) {
    const { rate, reach } = PANEL.follow, a = target.x - E.x, b = target.y - E.y, q = rate * (1 + (a * a + b * b) / (reach * reach));
    u += q * q * a * dt; v += q * q * b * dt; E.x += (u + 2 * q * a) * dt; E.y += (v + 2 * q * b) * dt; return E;
  }
  return E;
}
