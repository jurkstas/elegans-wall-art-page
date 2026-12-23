import * as THREE from "three";

const LOOK = { res: "#141414", cap: "#b38b5d", led: "#0d0d0d", diode: "#191919", sot: "#1b1b1b", qfn: "#232427", tssop: "#18181a", header: "#121212", can: "#c9ccd0" };
const INK = { res: "#eeeeea", cap: "#3b2c1c", diode: "#cfcfc8", sot: "#cfcfc8", qfn: "#cfd0cc", tssop: "#cfd0cc", header: "#cfd0cc", can: "#30343a" };

export function addBoard(scene, renderer, B) {
  const kinds = B.pkNames.map((n) => B.packages[n]), unit = new THREE.BoxGeometry(1, 1, 1), all = [];
  const PK_LED = B.packages.LED0805;
  const back = B.backParts.map((p) => ({ side: "B", pk: B.pkNames[p[0]], dim: kinds[p[0]], x: p[1], y: p[2], label: B.labels[p[3]], ref: p[4], sheet: B.sheets[p[5]] }));
  const front = B.frontParts.map((p) => ({ side: "F", pk: B.pkNames[p[0]], dim: kinds[p[0]], x: p[1], y: p[2], label: B.labels[p[3]], ref: p[4], sheet: B.sheets[p[5]], colour: p[6] }));
  all.push(...back);
  const zTop = (q, h) => (q.side === "F" ? h : -3 - h), zMid = (q, h) => (q.side === "F" ? h / 2 : -3 - h / 2);

  const boxes = (list, mat) => { const m = new THREE.InstancedMesh(unit, mat, Math.max(1, list.length)), d = new THREE.Object3D(), c = new THREE.Color(); m.count = list.length;
    list.forEach(([x, y, z, sx, sy, sz, col], i) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); c.set(col); const j = 1 + 0.06 * (Math.sin(i * 12.9898) * 43758.5453 % 1); c.multiplyScalar(j); m.setColorAt(i, c); });
    m.frustumCulled = false; scene.add(m); return m; };
  const body = [], metal = [], gold = [], cans = [];
  for (const q of all) { const [L, W, H, look] = q.dim, z = zMid(q, H);
    if (look === "res" || look === "cap" || look === "led") { body.push([q.x, q.y, z, L - 0.62, W, H, LOOK[look]]); for (const s of [-1, 1]) metal.push([q.x + s * (L / 2 - 0.15), q.y, z, 0.3, W + 0.02, H + 0.02, look === "led" ? "#060606" : "#8c8c88"]); }
    else if (look === "diode") { body.push([q.x, q.y, z, L, W, H, LOOK.diode]); metal.push([q.x - L / 2 + 0.22, q.y, zMid(q, H + 0.01), 0.16, W, H + 0.01, "#8f8f8a"]); }
    else if (look === "sot") { body.push([q.x, q.y, z, L, 0.8, H, LOOK.sot]); for (const [dx, dy] of [[-0.4, -0.5], [0.4, -0.5], [0, 0.5]]) metal.push([q.x + dx, q.y + dy, zMid(q, 0.15), 0.3, 0.22, 0.15, "#bdbdb7"]); }
    else if (look === "qfn") { body.push([q.x, q.y, z, L - 0.08, W - 0.08, H, LOOK.qfn]); metal.push([q.x, q.y, zMid(q, 0.08), L, W, 0.08, "#b9b9b3"]); }
    else if (look === "tssop") { const bw = 4.4; body.push([q.x, q.y, z, L, bw, H, LOOK.tssop]); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) metal.push([q.x + (k - 3) * 0.65, q.y + s * (bw / 2 + 0.5), zMid(q, 0.2), 0.25, 1.0, 0.2, "#bdbdb7"]); }
    else if (look === "header") { body.push([q.x, q.y, zMid(q, 2.5), L, W, 2.5, LOOK.header]); for (const s of [-1, 1]) gold.push([q.x + s * 1.27, q.y, z, 0.64, 0.64, H, "#d8b25a"]); }
    else if (look === "can") cans.push(q); }
  const std = (o) => new THREE.MeshStandardMaterial(o);
  boxes(body, std({ color: "#ffffff", roughness: 0.9 })); boxes(metal, std({ color: "#ffffff", metalness: 0, roughness: 0.9 })); boxes(gold, std({ color: "#ffffff", metalness: 0, roughness: 0.9 }));
  if (cans.length) { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 32), std({ color: "#9a9ca0", metalness: 0, roughness: 0.9 }), cans.length), d = new THREE.Object3D();
    cans.forEach((q, i) => { const [L, , H] = q.dim; d.position.set(q.x, q.y, zMid(q, H)); d.rotation.set(Math.PI / 2, 0, 0); d.scale.set(L - 0.3, H, L - 0.3); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); scene.add(m); }

  const marked = back.filter((q) => q.dim[3] !== "led"), texts = [...new Set(marked.map((q) => q.label))], across = 16, CW = 256, CH = 64, rows = Math.ceil(texts.length / across);
  const cv = document.createElement("canvas"); cv.width = CW * across; cv.height = CH * rows; const g = cv.getContext("2d"); g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
  texts.forEach((t, i) => { let f = 46; g.font = `600 ${f}px system-ui, sans-serif`; const wd = g.measureText(t).width; if (wd > CW - 12) { f = Math.floor((f * (CW - 12)) / wd); g.font = `600 ${f}px system-ui, sans-serif`; } g.fillText(t, ((i % across) + 0.5) * CW, (Math.floor(i / across) + 0.5) * CH + 2); });
  const at = [], uv = [], col = [], idx = [], c = new THREE.Color();
  marked.forEach((q, n) => { const [L, W, H, look] = q.dim, i = texts.indexOf(q.label), a = i % across, b = Math.floor(i / across); let qw = (look === "tssop" ? 4.6 : look === "res" || look === "cap" ? L - 0.62 : L) * 0.92, qh = qw / 4;
    const top = look === "tssop" ? 4.4 : look === "sot" ? 0.8 : W; if (qh > top * 0.72) { qh = top * 0.72; qw = qh * 4; }
    const z = zTop(q, look === "header" ? 2.5 : H) - 0.006; c.set(INK[look] ?? "#cccccc");
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(q.x - (dx * qw) / 2, q.y + (dy * qh) / 2, z); uv.push((a + (dx + 1) / 2) / across, 1 - (b + (1 - dy) / 2) / rows); col.push(c.r, c.g, c.b); }
    idx.push(4 * n, 4 * n + 1, 4 * n + 2, 4 * n, 4 * n + 2, 4 * n + 3); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.generateMipmaps = true;
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); mg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); mg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); mg.setIndex(idx);
  const marks = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); marks.frustumCulled = false; scene.add(marks);

  const seg = []; for (const q of all) { const [L, W] = q.dim, h = q.dim[3] === "tssop" ? 6.4 : W, x0 = q.x - L / 2 - 0.1, x1 = q.x + L / 2 + 0.1, y0 = q.y - h / 2 - 0.1, y1 = q.y + h / 2 + 0.1, z = q.side === "F" ? 0.012 : -3.012;
    seg.push(x0, y0, z, x1, y0, z, x1, y0, z, x1, y1, z, x1, y1, z, x0, y1, z, x0, y1, z, x0, y0, z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
  const silk = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: "#45443f", transparent: true, depthWrite: false })); silk.frustumCulled = false; scene.add(silk);

  const hash = { F: new Map(), B: new Map() }, S = 4;
  for (const q of all) { const [L, W] = q.dim, h = q.dim[3] === "tssop" ? 6.4 : W; for (let gx = Math.floor((q.x - L / 2) / S); gx <= Math.floor((q.x + L / 2) / S); gx++) for (let gy = Math.floor((q.y - h / 2) / S); gy <= Math.floor((q.y + h / 2) / S); gy++) { const k = gx + "," + gy; if (!hash[q.side].has(k)) hash[q.side].set(k, []); hash[q.side].get(k).push(q); } }
  const partAt = (side, x, y) => (hash[side].get(Math.floor(x / S) + "," + Math.floor(y / S)) ?? []).find((q) => { const [L, W] = q.dim, h = q.dim[3] === "tssop" ? 6.4 : W; return Math.abs(x - q.x) <= L / 2 + 0.1 && Math.abs(y - q.y) <= h / 2 + 0.1; });

  const fade = (px) => { marks.material.opacity = Math.max(0, Math.min(1, (0.075 - px) / 0.03)); marks.visible = marks.material.opacity > 0; silk.material.opacity = 0.6 * Math.max(0, Math.min(1, (0.35 - px) / 0.15)); silk.visible = silk.material.opacity > 0; };
  const leds = (xy) => { const L = PK_LED; const bd = [], mt = []; for (const [x, y] of xy) { bd.push([x, y, L[2] / 2, L[0] - 0.62, L[1], L[2], LOOK.led]); for (const s of [-1, 1]) mt.push([x + s * (L[0] / 2 - 0.15), y, L[2] / 2, 0.3, L[1] + 0.02, L[2] + 0.02, "#060606"]); }
    boxes(bd, std({ color: "#ffffff", roughness: 0.9 })); boxes(mt, std({ color: "#ffffff", metalness: 0, roughness: 0.9 }));
    const add = []; for (const [x, y] of xy) { const x0 = x - L[0] / 2 - 0.1, x1 = x + L[0] / 2 + 0.1, y0 = y - L[1] / 2 - 0.1, y1 = y + L[1] / 2 + 0.1, z = 0.012; add.push(x0, y0, z, x1, y0, z, x1, y0, z, x1, y1, z, x1, y1, z, x0, y1, z, x0, y1, z, x0, y0, z); }
    const old = sg.getAttribute("position").array, both = new Float32Array(old.length + add.length); both.set(old); both.set(add, old.length); sg.setAttribute("position", new THREE.Float32BufferAttribute(both, 3)); };
  return { fade, partAt, leds, count: { back: back.length, front: front.length } };
}
