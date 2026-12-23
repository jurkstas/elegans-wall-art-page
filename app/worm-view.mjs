import * as THREE from "three"; import { addBoard } from "./board-view.mjs";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildWorm, WormSim, defaults, parseCsv } from "../sim/worm.mjs";
import { Body, onPlate } from "../sim/body.mjs"; import { fastSim } from "../sim/fast.mjs"; import { withGut } from "../sim/gut_worm.mjs"; import { BodyLength } from "../sim/body_length.mjs";
import { PANEL, layout, outline, bodyHalf, wiring, bodyCurve, crawler, follower } from "./layout.mjs";

const $ = (s) => document.querySelector(s);
const BARE = document.body.dataset.page === "look"; // the neutral test page: no pads, labels or camera control
let BOARD = null; // app/board.json: the parts and where they sit (tools/board_view.mjs)
const get = async (u, kind) => { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error(`${u} is missing.`); return r[kind](); };
const ROLE = { sensory: "#12d060", inter: "#1a78ff", motor: "#9a4dff", muscle: "#ff1d0c", other: "#8c8064", state: "#ff9d00" };
const roleOf = (c) => (c.kind === "neuron" ? (ROLE[c.role] ? c.role : "other") : c.kind === "other_cell" ? "other" : "muscle");

try {
  const [cells, links, params, cal, tuning] = await Promise.all([get("../data/cells.csv", "text"), get("../data/connections.csv", "text"), get("../sim/params.json", "json"), get("../sim/out/calibration.json", "json"), get("../sim/published.json", "json"), get("./board.json", "json").then((b) => (BOARD = b))]); // the version the page runs, with its plate (sim/published.json)
  const extra = ["localhost", "127.0.0.1"].includes(location.hostname) && !BARE && document.body.dataset.copy === undefined ? await (await import(new URL("./panel.mjs", import.meta.url))).choose(tuning) : null;
  start(parseCsv(cells), parseCsv(links), params, cal, { ...defaults(), ...(extra?.tuning ?? tuning.tuning) }, extra ? extra.plate : tuning.plate, await gutted(await engine())); extra?.show(window.worm);
  if (!extra && !BARE) { const log = await (await import("./log.mjs")).startLog(window.worm, { name: `version ${tuning.version}`, seed: window.worm.seed, step: window.worm.dt(), plate: tuning.plate, noSave: true }), b = Object.assign(document.createElement("button"), { textContent: "Log", title: "What the worm does, as it happens" }); b.ariaPressed = log.open; b.onclick = () => (b.ariaPressed = log.toggle()); document.querySelector("#bar")?.insertBefore(b, document.querySelector("#about-open")); }
} catch (e) { $("#error").textContent = e.message; throw e; }

async function gutted(Sim) { const on = !BARE && new URLSearchParams(location.search).get("gut") !== "off"; // on everywhere since the goal passed (23 Dec); ?gut=off for the plain worm
 return on ? withGut(Sim) : Sim; }
async function engine() { if (new URLSearchParams(location.search).get("sim") === "js") return WormSim; try { return fastSim(await WebAssembly.compile(await get("../sim/fast/step.wasm", "arrayBuffer"))); } catch { return WormSim; } }

function start(cells, links, params, cal, T, plate, Sim) {
  const worm = buildWorm(cells, links, T), seed = 1 + (Date.now() % 1e6), sim = new Sim(worm, params, cal, { seed, plate: plate ? { body: onPlate(plate).make?.(seed) ?? new Body(onPlate(plate)), pull: plate[1], bend: PANEL.crawl.bend, limit: PANEL.crawl.limit } : null }), pos = layout(cells), wires = wiring(worm, pos);
  const peak = worm.nodes.map((x) => Math.max(...cal.kinds[x.kind].led.y));
  let DT = 2e-3; for (let i = 0; i < 2500; i++) sim.step(2e-3); // let the wave settle before the first picture

  const view = $("#view"), renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; view.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#08090b");
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.16; // brighter room (user, 23 Dec: too dark); all parts are matte, so this adds light but no reflections
  const key = new THREE.DirectionalLight("#fff4e2", 0.5); key.position.set(-300, 500, 700); scene.add(key);
  const camera = new THREE.PerspectiveCamera(28, 1, 4, 8000), controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.minDistance = 30; controls.maxDistance = 4000;
  controls.zoomToCursor = true; controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }; controls.maxPolarAngle = Math.PI * 0.9; controls.minPolarAngle = Math.PI * 0.1; controls.minAzimuthAngle = -1.2; controls.maxAzimuthAngle = 1.2;
  if (BARE) { controls.enabled = false; renderer.domElement.style.touchAction = "auto"; }

  const std = (o) => new THREE.MeshStandardMaterial(o), H = PANEL.top - PANEL.bottom, MID = (PANEL.top + PANEL.bottom) / 2;
  const gold = std({ color: "#a8823c", metalness: 0, roughness: 0.9 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(PANEL.w, H, 3), std({ color: "#0e1012", roughness: 0.75 })); board.position.set(0, MID, -1.5); scene.add(board);

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function many(list, geo, mat, place, parent = scene) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); place(p, dummy, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.frustumCulled = false; parent.add(m); return m; }

  const g = PANEL.grid, n = cells.length, unit = new THREE.BoxGeometry(1, 1, 1), parts = addBoard(scene, renderer, BOARD);
  const ink = [], measure = document.createElement("canvas").getContext("2d"), inkText = (label, font, px, w, h, x0, y) => { measure.font = font; ink.push({ kind: "text", label, x0, x1: x0 + Math.min(measure.measureText(label).width, px) * w, y0: y - h, y1: y + h }); };
  const fade = () => { const px = (2 * camera.position.distanceTo(controls.target) * Math.tan((camera.fov * Math.PI) / 360)) / view.clientHeight; parts.fade(px); names.material.opacity = Math.max(0, Math.min(1, (0.27 - px) / 0.07)); names.visible = !BARE && names.material.opacity > 0; };
  const lamp = () => new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const paint = (m, i, c, b, idle = 0.05) => { const k = idle + b; m.instanceColor.array[3 * i] = c.r * k + 0.004; m.instanceColor.array[3 * i + 1] = c.g * k + 0.004; m.instanceColor.array[3 * i + 2] = c.b * k + 0.004; };
  const colour = cells.map((c) => new THREE.Color(ROLE[roleOf(c)]));
  const round = cells.map((c, i) => i).filter((i) => !pos.get(cells[i].cell).w), bars = cells.map((c, i) => i).filter((i) => pos.get(cells[i].cell).w);
  const white = (m) => { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); return m; };
  const ledsOf = new Map();
  const dots = white(many(round, new THREE.CylinderGeometry(1, 1, 0.8, 20), lamp(), (i, d) => { const p = pos.get(cells[i].cell); d.position.set(p.x, p.y, 0.5); d.rotation.x = Math.PI / 2; d.scale.set(p.r, 1, p.r); ink.push({ kind: "dot", label: cells[i].cell, x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r }); }));
  const strips = white(many(bars, unit, lamp(), (i, d) => { const p = pos.get(cells[i].cell); d.position.set(p.x, p.y, 0.8); d.scale.set(p.w, p.h, 1.4); ink.push({ kind: "bar", label: cells[i].cell, x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2 }); }));

  { const a = PANEL.anatomy, up = [], down = []; for (let i = 0; i <= 320; i++) { const x = a.x0 - 14 + (i / 320) * (a.x1 - a.x0 + 28), h = bodyHalf(x); if (h <= 0) continue; up.push(new THREE.Vector3(x, a.y + h, 0.1)); down.unshift(new THREE.Vector3(x, a.y - h, 0.1)); } scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...up, ...down]), new THREE.LineBasicMaterial({ color: "#6b5730" }))); }

  const gut = sim.gutS ? (() => {
    const R = sim.G.rings, { x0, x1, y } = PANEL.gutRows, w = (x1 - x0) / R, ring = new THREE.Color("#ff4f8b"), food = new THREE.Color("#9dff3a"); // gut contents: GFP green, as in feeding studies with GFP-labelled E. coli (OP50::GFP); shifted to yellow-green to stay apart from the senses green
    const H = PANEL.gutRows.half, cellH = 3.4, contH = 2 * (H - cellH - 0.6) + 1.6, cy = H + 0.8 - cellH / 2, gutCells = [];
    for (let k = 0; k < R; k++) { const a = x0 + k * w + 0.6, b = a + w - 1.2, n = k === 0 ? 2 : 1, cw = (b - a - 0.6 * (n - 1)) / n;
      for (const side of [1, -1]) for (let j = 0; j < n; j++) gutCells.push({ k, x: a + cw / 2 + j * (cw + 0.6), y: y + side * cy, w: cw, name: k === 0 ? `int1${side > 0 ? "D" : "V"}${j ? "R" : "L"}` : `int${k + 1}${side > 0 ? "L" : "R"}` }); }
    const rings = white(many(gutCells, unit, lamp(), (c, d) => { d.position.set(c.x, c.y, 0.3); d.scale.set(c.w, cellH, 0.3); ink.push({ kind: "bar", label: c.name, x0: c.x - c.w / 2, x1: c.x + c.w / 2, y0: c.y - cellH / 2, y1: c.y + cellH / 2 }); }));
    const squeeze = white(many([...Array(R).keys()], unit, lamp(), (k, d) => { const cx = x0 + (k + 0.5) * w, sy = y + H + 1.6; d.position.set(cx, sy, 0.3); d.scale.set(w - 1.2, 1.0, 0.3); ink.push({ kind: "bar", label: `squeeze ${k + 1}`, x0: cx - (w - 1.2) / 2, x1: cx + (w - 1.2) / 2, y0: sy - 0.5, y1: sy + 0.5 }); }));
    const fill = white(many([...Array(R).keys()], unit, lamp(), (k, d) => { const cx = x0 + (k + 0.5) * w; d.position.set(cx, y, 0.3); d.scale.set(w - 1.2, contH, 0.3); ink.push({ kind: "bar", label: `contents ${k + 1}`, x0: cx - (w - 1.2) / 2, x1: cx + (w - 1.2) / 2, y0: y - contH / 2, y1: y + contH / 2 }); }));
    return { R, x0, x1, w, y, rings, fill, squeeze, squeezeColour: new THREE.Color(ROLE.muscle), gutCells, ring, food, p: { was: false, before: 0 } };
  })() : null;
  const GUT_FULL = 0.015;
  const gutLight = () => {
    if (!gut) return; const X = sim.gutS.x;
    for (let k = 0; k < gut.R; k++) {
      const q = Math.min(1, Math.max(0, X[`q${k + 1}`] / GUT_FULL)); paint(gut.fill, k, gut.food, 1.1 * q, 0.03);
      paint(gut.squeeze, k, gut.squeezeColour, 2 * Math.min(1, Math.max(0, X[`sq${k + 1}`] / 0.8)), 0.03);
      gut.gutCells.forEach((c, i) => c.k === k && paint(gut.rings, i, gut.ring, 1.6 * sim.gutAct(`gut${k + 1}.v`), 0.04));
    }
    const P = gut.p, open = (X.anus ?? 0) > sim.G.anus_at, back = X[`q${gut.R}`]; if (open && !P.was) { P.before = back; P.mark = null; }
    if (open && P.before - back > 0.0005) { if (!P.mark) { const c = Math.cos(path.heading), q = Math.sin(path.heading), N = body.N; P.mark = { x: wrap(path.x + c * body.x[N] - q * body.y[N]), y: wrap(path.y + q * body.x[N] + c * body.y[N]), r: 0 }; marks.push(P.mark); if (marks.length > 3000) marks.shift(); } P.mark.r = 3 + 60 * Math.sqrt(P.before - back); }
    P.was = open;
    gut.rings.instanceColor.needsUpdate = gut.fill.instanceColor.needsUpdate = gut.squeeze.instanceColor.needsUpdate = true;
  };

  const names = (() => {
    const W = 128, H = 32, across = 16, down = Math.ceil(n / across), c = document.createElement("canvas"); c.width = W * across; c.height = H * down; const p = c.getContext("2d"); p.fillStyle = "#c9c6bc"; p.font = "600 24px system-ui, sans-serif"; p.textAlign = "center"; p.textBaseline = "middle";
    const at = [], uv = [], index = []; cells.forEach((x, i) => {
      const q = pos.get(x.cell), a = i % across, b = Math.floor(i / across), tall = q.w ? (q.h > 4 ? 2.2 : 1.1) : 1.5, half = (tall * W) / H / 2, low = q.w ? 0 : Math.min(q.y - q.r, ...(ledsOf.get(x.cell) ?? []).map((p) => p[2] - BOARD.packages.LED0805[1] / 2 - 0.1)), y = q.w ? q.y - q.h / 2 - tall / 2 - 0.05 : low - tall / 2 - 0.1; p.fillText(x.cell, (a + 0.5) * W, (b + 0.5) * H, W - 4); { measure.font = p.font; const wd = (Math.min(measure.measureText(x.cell).width, W - 4) / W) * tall * 4; ink.push({ kind: "name", label: x.cell, x0: q.x - wd / 2, x1: q.x + wd / 2, y0: y - 0.3 * tall, y1: y + 0.3 * tall }); }
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(q.x + dx * half, y + (dy * tall) / 2, 1.6); uv.push((a + (dx + 1) / 2) / across, 1 - (b + (1 - dy) / 2) / down); } index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); scene.add(m); return m;
  })();

  const S = PANEL.screen, F = PANEL.crawl, G = PANEL.ground, body = bodyCurve(), path = crawler(), eye = follower(), picture = document.createElement("canvas"); let since = 0;
  picture.width = S.w; picture.height = S.h; const pen = picture.getContext("2d"), glass = new THREE.CanvasTexture(picture); glass.colorSpace = THREE.SRGBColorSpace; glass.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(S.w * S.mm + 2 * S.frame, S.h * S.mm + 2 * S.frame, 4), std({ color: "#1b1d20", roughness: 0.6 })); bezel.position.set(S.x, S.y, 2);
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(S.w * S.mm, S.h * S.mm), new THREE.MeshBasicMaterial({ map: glass, toneMapped: false })); shown.position.set(S.x, S.y, 4.05); scene.add(bezel, shown);
  const marks = []; // what left the gut, fixed in the world (the last 3000)
  const MM = PANEL.crawl.length, L = 15 * MM, NC = 150, CELL = L / NC, EAT = 0.5, DISH = new URLSearchParams(location.search).get("dish") !== "off";
  const lawn = new Float32Array(NC * NC); for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) { const x = (i + 0.5) * CELL - L / 2, y = L / 2 - (j + 0.5) * CELL; lawn[j * NC + i] = 1 / (1 + Math.exp((Math.hypot(x, y) - 5 * MM) / (0.05 * MM))); }
  const lawnPic = document.createElement("canvas"); lawnPic.width = lawnPic.height = NC; const lawnPen = lawnPic.getContext("2d"), lawnImg = lawnPen.createImageData(NC, NC); let lawnDue = 0;
  const paintLawn = () => { for (let k = 0; k < NC * NC; k++) { const f = lawn[k]; lawnImg.data.set([150, 140, 70, Math.round(200 * f)], 4 * k); } lawnPen.putImageData(lawnImg, 0, 0); }; paintLawn();
  const wrap = (v) => v - L * Math.floor((v + L / 2) / L); // into -L/2 .. L/2
  const around = (x, y) => { const u = (wrap(x) + L / 2) / CELL - 0.5, v = (L / 2 - wrap(y)) / CELL - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (p, q) => ((q + NC) % NC) * NC + ((p + NC) % NC);
    return [[at(i, j), (1 - a) * (1 - b)], [at(i + 1, j), a * (1 - b)], [at(i, j + 1), (1 - a) * b], [at(i + 1, j + 1), a * b]]; };
  const mouth = () => { const c = Math.cos(path.heading), q = Math.sin(path.heading); return [path.x + c * body.x[0] - q * body.y[0], path.y + q * body.x[0] + c * body.y[0]]; };
  const foodAt = () => { const [x, y] = mouth(); let f = 0; for (const [k, w] of around(x, y)) f += w * lawn[k]; return f; };
  function dishStep(dt) { // keep the worm in the dish, and eat
    for (const k of ["x", "y"]) { const v = wrap(path[k]); if (v !== path[k]) { eye[k] += v - path[k]; path[k] = v; } }
    const [x, y] = mouth(), pump = Math.max(0, sim.throat()); for (const [k, w] of around(x, y)) lawn[k] -= w * EAT * pump * lawn[k] * dt;
    if ((lawnDue += dt) > 0.5) { lawnDue = 0; paintLawn(); }
  }
  let zoom = 1; const ZOOMS = [S.h / (15 * PANEL.crawl.length), 0.25, 0.5, 1, 2, 4]; // the first shows the whole 15 mm dish, held still (no wrapped copies): the zoom stops there
  function draw() {
    const whole = DISH && zoom === ZOOMS[0], E = whole ? { x: 0, y: 0 } : eye; // the whole dish: the view holds still on its middle
    const c = Math.cos(path.heading), q = Math.sin(path.heading), w = S.w / 2, h = S.h / 2, wx = path.x - E.x, wy = path.y - E.y, disc = (x, y, R) => { pen.moveTo(w + x + R, h - y); pen.arc(w + x, h - y, R, 0, 2 * Math.PI); };
    const blob = (colour, more) => { pen.fillStyle = colour; pen.beginPath(); for (let k = 0; k <= body.N; k++) disc(wx + c * body.x[k] - q * body.y[k], wy + q * body.x[k] + c * body.y[k], F.half * outline(Math.min(0.999, Math.max(0.001, k / body.N))) + more); pen.fill(); };
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = "#0b0a08"; pen.fillRect(0, 0, S.w, S.h);
    pen.setTransform(zoom, 0, 0, zoom, w * (1 - zoom), h * (1 - zoom)); const vw = w / zoom, vh = h / zoom; // zoom about the middle of the screen; vw, vh: half the view in world pixels
    if (ground && zoom >= 0.25) { // dots fixed in the world, seen from the moving worm
      const rise = G.spacing / 2; pen.fillStyle = "#6e5c40"; pen.beginPath();
      for (let b = Math.floor((E.y - vh) / rise); b * rise <= E.y + vh + rise; b++) for (let a = Math.floor((E.x - vw) / G.spacing) - 1; a * G.spacing <= E.x + vw + G.spacing; a++) disc((a + (b & 1) / 2) * G.spacing - E.x, b * rise - E.y, G.dot);
      pen.fill(); blob("#0b0a08", G.clear);
    }
    if (DISH) { // the lawn and the dish's edges, drawn in each of the nearby copies of the dish (it wraps)
      pen.imageSmoothingEnabled = true; const sx = Math.round(E.x / L), sy = Math.round(E.y / L), n = whole ? 0 : 1;
      for (let a = sx - n; a <= sx + n; a++) for (let b = sy - n; b <= sy + n; b++) { const X = w + a * L - L / 2 - E.x, Y = h - (b * L + L / 2 - E.y); pen.drawImage(lawnPic, X, Y, L, L); pen.strokeStyle = "#3a3020"; pen.lineWidth = 2 / zoom; pen.strokeRect(X, Y, L, L); }
    }
    pen.fillStyle = "#8a5a2b"; pen.beginPath(); for (const m of marks) { const dx = wrap(m.x - E.x), dy = wrap(m.y - E.y); if (Math.abs(dx) < vw + 50 && Math.abs(dy) < vh + 50) disc(dx, dy, m.r); } pen.fill();
    blob("#ffdca6", 0); glass.needsUpdate = true;
  }
  let ground = new URLSearchParams(location.search).get("ground") !== "off";

  const text = (label, h, x, y) => { const font = "600 40px system-ui, sans-serif"; measure.font = font; const c = document.createElement("canvas"); c.width = Math.max(64, Math.ceil(measure.measureText(label).width) + 8); c.height = 64; const p = c.getContext("2d"); p.fillStyle = "#d9d6cc"; p.font = font; p.textBaseline = "middle"; p.fillText(label, 4, 34); const wide = (c.width / 64) * h; inkText(label, font, c.width, h / 64, 0.21 * h, x + (4 * h) / 64, y);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(x + wide / 2, y, 0.2); m.visible = !BARE; scene.add(m); return m; };
  const pads = {}; for (const [name, p] of Object.entries(PANEL.pads)) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(PANEL.padR, PANEL.padR, 0.5, 48), gold.clone()); m.rotation.x = Math.PI / 2; m.name = name;
    pads[name] = { m, p, label: text(p.label, 8, p.x + PANEL.padR + 3, PANEL.padY) }; m.visible = false; pads[name].label.visible = false; // no touch pads on the board (user, 23 Dec); the buttons below the view press them m.position.set(p.x, PANEL.padY, 0.3); scene.add(m);
  }
  if (gut && !BARE) text("GUT", 5, gut.x0 + gut.R * gut.w + 1, gut.y + 9);
  const states = PANEL.states.filter((s) => (s.gut ? !!sim.gutS && !BARE : s.side || s.slide ? plate?.[2] === "circuit" : s.node || !BARE)).map((s) => ({ ...s, i: worm.nodes.findIndex((x) => x.name === s.node), from: sim.pads.find((p) => p.name === s.pad) })), amber = new THREE.Color(ROLE.state);
const lights = white(many(states, new THREE.CylinderGeometry(1.9, 1.9, 0.8, 24), lamp(), (s, d) => { d.position.set(s.x, s.y, 0.5); d.rotation.x = Math.PI / 2; d.scale.setScalar(s.r ?? 1); ink.push({ kind: "dot", label: s.label ?? "", x0: s.x - 1.9 * (s.r ?? 1), x1: s.x + 1.9 * (s.r ?? 1), y0: s.y - 1.9 * (s.r ?? 1), y1: s.y + 1.9 * (s.r ?? 1) }); })); for (const s of states) if (s.label) text(s.label, 4, s.x + (s.dx ?? 3), s.y);
  if (states.some((s) => s.side)) { text("PLATE CIRCUIT: HOW FAR EACH MUSCLE ROW BENDS TOWARDS THE BACK", 3.2, -289, 207); text("PLATE CIRCUIT: HOW FAR EACH MUSCLE ROW BENDS TOWARDS THE BELLY", 3.2, -289, 93); }
  const part = (x) => Math.min(1, Math.max(0, x)), charge = (s, led) => (s.gut ? part(sim.gutS.x[s.gut] / s.full) : s.side ? part((s.side * sim.plate.body.bend[s.row]) / PANEL.crawl.bend) : s.slide ? part((-s.slide * sim.plate.body.V) / 0.9) : s.node ? led[s.i] / peak[s.i] : Math.min(1, s.from.level));

  let framing = "worm"; // null once the viewer has moved the board: a change of window size then leaves the view alone
  function frame() {
    const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (!framing) return;
    const backSide = framing === "back"; scene.rotation.y = backSide ? Math.PI : 0; key.position.set(backSide ? 300 : -300, 500, backSide ? -700 : 700);
    const [lo, hi] = framing === "worm" ? [PANEL.bottom, PANEL.top] : backSide ? [BOARD.back.y0 - 6, BOARD.back.y1 + 6] : [PANEL.bottom, PANEL.top], wide = backSide ? BOARD.back.x1 - BOARD.back.x0 + 12 : PANEL.w, t = Math.tan((camera.fov * Math.PI) / 360), dist = Math.max((wide * 1.04) / (2 * t * camera.aspect), ((hi - lo) * 1.06) / (2 * t));
    controls.target.set(0, (lo + hi) / 2, 0); camera.position.set(0, (lo + hi) / 2 - dist * 0.12, dist); controls.update();
  }
  const tip = Object.assign(document.createElement("div"), { className: "parttip" }); Object.assign(tip.style, { position: "fixed", pointerEvents: "none", background: "rgba(10,10,12,0.88)", color: "#e8e6df", font: "12px system-ui, sans-serif", padding: "3px 7px", borderRadius: "4px", border: "1px solid #444", display: "none", zIndex: 5 }); document.body.append(tip);
  const ray2 = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3();
  if (!BARE) renderer.domElement.addEventListener("pointermove", (e) => { const r = renderer.domElement.getBoundingClientRect(), back = scene.rotation.y > 1; ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray2.setFromCamera(ndc, camera);
    const q = ray2.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), back ? -3 : 0), hitP) && parts.partAt(back ? "B" : "F", ...(scene.worldToLocal(hitP), [hitP.x, hitP.y]));
    if (!q) { tip.style.display = "none"; return; } tip.textContent = `${q.ref}  ${q.label}  ${q.pk}  ${q.sheet}`; Object.assign(tip.style, { display: "block", left: e.clientX + 14 + "px", top: e.clientY + 12 + "px" }); });
  renderer.domElement.addEventListener("pointerleave", () => (tip.style.display = "none"));
  const press = (attr, v) => document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset[attr] === v));

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 1.0)); composer.addPass(new OutputPass());
  controls.addEventListener("start", () => { framing = null; press("frame", framing); });
  const ahead = new THREE.Vector3(), keep = () => {
    controls.update(); if (framing) return; camera.getWorldDirection(ahead); if (ahead.z > -0.05) return; const t = controls.target.copy(camera.position).addScaledVector(ahead, -camera.position.z / ahead.z), x = Math.min(PANEL.w / 2, Math.max(-PANEL.w / 2, t.x)), y = Math.min(PANEL.top, Math.max(PANEL.bottom, t.y));
    camera.position.x += x - t.x; camera.position.y += y - t.y; t.x = x; t.y = y;
  };
  press("frame", framing); new ResizeObserver(frame).observe(view); frame();
  document.querySelectorAll("[data-frame]").forEach((b) => (b.onclick = () => { framing = b.dataset.frame; press("frame", framing); frame(); }));

  const setGround = (on) => { ground = on; $("[data-ground]")?.setAttribute("aria-pressed", on); }; setGround(ground);
  $("[data-ground]")?.addEventListener("click", () => setGround(!ground));
  const setZoom = (z) => { zoom = z; const el = $("[data-zoom-label]"); if (el) el.textContent = DISH && z === ZOOMS[0] ? "whole dish 15 mm" : `screen ${(S.w / PANEL.crawl.length / z).toFixed(z < 0.5 ? 0 : 1)} mm`; }; setZoom(1);
  for (const b of document.querySelectorAll("[data-zoom]")) b.addEventListener("click", () => { const k = ZOOMS.indexOf(zoom) + +b.dataset.zoom; if (k >= 0 && k < ZOOMS.length) setZoom(ZOOMS[k]); });

  const held = {}, touch = (name, on) => { held[name] = on ? 1 : 0; const b = $(`[data-pad=${name}]`); b?.classList.toggle("on", !!on); pads[name].m.material.emissive.set(on ? "#6b4a10" : "#000000"); };
  const down = (name) => touch(name, $(`[data-pad=${name}]`).dataset.toggle === undefined ? 1 : !held[name]);
  document.querySelectorAll("[data-pad]").forEach((b) => { b.addEventListener("pointerdown", () => down(b.dataset.pad)); b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down(b.dataset.pad); } }); b.addEventListener("keyup", release); });
  function release() { for (const k in held) if ($(`[data-pad=${k}]`)?.dataset.toggle === undefined && held[k]) touch(k, 0); }
  for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, release);
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), discs = [], hit = (e) => { const r = renderer.domElement.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, camera); return ray.intersectObjects(discs)[0]?.object.name; };
  if (!BARE) renderer.domElement.addEventListener("pointerdown", (e) => { const p = hit(e); if (p) { e.stopImmediatePropagation(); down(p); } }, true);
  if (!BARE) renderer.domElement.addEventListener("pointermove", (e) => { renderer.domElement.style.cursor = hit(e) ? "pointer" : "grab"; });

  const bend = new Float64Array(24), bright = new Float64Array(n);
  function light() {
    const led = sim.leds(); for (let i = 0; i < n; i++) bright[i] = led[i] / peak[i]; sim.bend(bend);
    round.forEach((i, k) => paint(dots, k, colour[i], 4.5 * bright[i], 0.07)); bars.forEach((i, k) => paint(strips, k, colour[i], 2.6 * bright[i], 0.05));
    states.forEach((s, k) => paint(lights, k, amber, 4 * charge(s, led), 0.07)); gutLight(); body.update(bend, len?.short); draw();
    for (const m of [dots, strips, lights]) m.instanceColor.needsUpdate = true;
  }
  let hear = null, beat = 0;
  const len = sim.gutS ? new BodyLength(sim) : null; // body shortening (goal G4; local page with the gut only)
  const advance = (steps) => { for (let i = 0; i < steps; i++) { sim.step(DT); len?.update(DT); if ((since += DT) > 0.0099) { eye.follow(path.move(body.update(sim.bend(bend), len?.short), since), since); if (DISH) { dishStep(since); sim.press = { ...held, food: Math.max(held.food ?? 0, foodAt()) }; } since = 0; if (hear && ++beat % 4 === 0) hear(sim); } } };
  let last = performance.now(), load = 0, slow = 16;
  const SPEED = [0.25, 0.5, 1, 2, 4, 8, 16]; let speedAt = 2;
  const showSpeed = () => { const el = $("[data-speed-label]"); if (el) el.textContent = `speed ${SPEED[speedAt] < 1 ? "1/" + 1 / SPEED[speedAt] : SPEED[speedAt]}×`; const up = $('[data-speed="1"]'); if (up) up.disabled = speedAt === SPEED.length - 1 || SPEED[speedAt + 1] * Math.max(load, 0.01) > 0.7; };
  for (const b of document.querySelectorAll("[data-speed]")) b.addEventListener("click", () => { const k = speedAt + +b.dataset.speed; if (k >= 0 && k < SPEED.length && (k < speedAt || SPEED[k] * Math.max(load, 0.01) <= 0.7)) speedAt = k; showSpeed(); });
  setInterval(() => { if (speedAt > 2 && SPEED[speedAt] * load > 0.9) speedAt--; showSpeed(); }, 2000); // too slow a device for this speed: step down
  renderer.setAnimationLoop((now) => {
    if (!DISH) sim.press = held; const gap = now - last, steps = Math.round((Math.min(gap / 1000, 0.1) * SPEED[speedAt]) / DT), t0 = performance.now(); last = now; advance(steps);
    if (steps > 4 && gap < 500) { load += ((performance.now() - t0) / (steps * DT * 1000) - load) * 0.03; slow += (gap - slow) * 0.03; if (load > 0.35) DT = 4e-3; if (slow > 40 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); composer.setPixelRatio(1); frame(); slow = 16; } }
    light(); keep(); fade(); composer.render();
  });
  $("#loading")?.remove();
  window.worm = { ink, camera, controls, states: () => Object.fromEntries(states.map((s) => [s.node ?? s.pad ?? s.gut ?? (s.slide ? `slide ${s.slide}` : `${s.side > 0 ? "back" : "belly"} ${s.row + 1}`), +charge(s, sim.leds()).toFixed(3)])), sim, worm, T, seed, listen: (f) => (hear = f), path, dt: () => DT, touch, setGround, eye, speed: () => ({ load, frame: slow, DT, ratio: renderer.getPixelRatio() }), skip(s, p = held) { sim.press = p; advance(Math.round(s / DT)); light(); composer.render(); return Array.from(sim.bend(), (x) => +x.toFixed(2)); } };
}
