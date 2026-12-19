// The whole worm as a board, lit by the fast circuit model running live.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildWorm, WormSim, defaults, parseCsv } from "../sim/worm.mjs";
import { PANEL, layout, outline, wiring, bodyLine } from "./layout.mjs";

const $ = (s) => document.querySelector(s);
const BARE = document.body.dataset.page === "look"; // the neutral test page: no pads, labels or camera control
const get = async (u, kind) => { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error(`${u} is missing.`); return r[kind](); };
const ROLE = { sensory: "#12d060", inter: "#1a78ff", motor: "#9a4dff", muscle: "#ff1d0c", other: "#8c8064" };
const roleOf = (c) => (c.kind === "neuron" ? (ROLE[c.role] ? c.role : "other") : c.kind === "other_cell" ? "other" : "muscle");

try {
  const [cells, links, params, cal, tuning] = await Promise.all([get("../data/cells.csv", "text"), get("../data/connections.csv", "text"), get("../sim/params.json", "json"), get("../sim/out/calibration.json", "json"), get("../sim/tuning.json", "json")]);
  start(parseCsv(cells), parseCsv(links), params, cal, { ...defaults(), ...tuning });
} catch (e) { $("#error").textContent = e.message; throw e; }

function start(cells, links, params, cal, T) {
  const worm = buildWorm(cells, links, T), sim = new WormSim(worm, params, cal, { seed: 1 + (Date.now() % 1e6) }), pos = layout(cells), wires = wiring(worm, pos);
  const peak = worm.nodes.map((x) => Math.max(...cal.kinds[x.kind].led.y));
  let DT = 1e-3; for (let i = 0; i < 2500; i++) sim.step(2e-3); // let the wave settle before the first picture

  const view = $("#view"), renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; view.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#08090b");
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.16;
  const key = new THREE.DirectionalLight("#fff4e2", 0.5); key.position.set(-300, 500, 700); scene.add(key);
  const camera = new THREE.PerspectiveCamera(28, 1, 10, 8000), controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.minDistance = 120; controls.maxDistance = 4000;
  if (BARE) { controls.enabled = false; renderer.domElement.style.touchAction = "auto"; }

  const std = (o) => new THREE.MeshStandardMaterial(o), H = PANEL.top - PANEL.bottom, MID = (PANEL.top + PANEL.bottom) / 2;
  const gold = std({ color: "#d8a94a", metalness: 1, roughness: 0.42 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(PANEL.w, H, 3), std({ color: "#0e1012", roughness: 0.75 })); board.position.set(0, MID, -1.5); scene.add(board);

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function many(list, geo, mat, place, parent = scene) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); place(p, dummy, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.frustumCulled = false; parent.add(m); return m; }

  // Grid: copper lines as thin strips, resistors as small blocks
  const g = PANEL.grid, n = cells.length, copper = std({ color: "#8a6a32", metalness: 0.9, roughness: 0.5, transparent: true }), unit = new THREE.BoxGeometry(1, 1, 1);
  many(Array.from({ length: n }, (_, i) => g.x0 + i * g.pitch), unit, copper, (x, d) => { d.position.set(x, (g.top + 6 + wires.bottom) / 2, 0.02); d.scale.set(0.16, g.top + 6 - wires.bottom, 0.08); });
  many(Array.from({ length: wires.rows }, (_, i) => g.top - i * g.pitch), unit, copper, (y, d) => { d.position.set((wires.left + wires.right) / 2, y, 0.01); d.scale.set(wires.right - wires.left, 0.12, 0.06); });
  const diag = []; for (let i = 0; i < n; i++) { const x = g.x0 + i * g.pitch; diag.push([x, (wires.right - x) / 2, 1], [x, (x - wires.left) / 2, -1]); }
  many(diag, unit, copper, ([x, len, s], d) => { d.position.set(x + (s * len) / 2, wires.bottom - len / 2, 0.02); d.rotation.z = (-s * Math.PI) / 4; d.scale.set(Math.max(0.01, len * Math.SQRT2), 0.12, 0.06); });
  // From far away the lines are finer than a pixel and would shimmer, so they fade into an even tint
  const tint = new THREE.MeshBasicMaterial({ color: "#33260f", transparent: true, depthWrite: false }), outlineShape = new THREE.Shape([[wires.left, g.top + 6], [wires.right, g.top + 6], [wires.right, wires.bottom], [(wires.left + wires.right) / 2, wires.bottom - (wires.right - wires.left) / 2], [wires.left, wires.bottom]].map(([x, y]) => new THREE.Vector2(x, y)));
  const sheet = new THREE.Mesh(new THREE.ShapeGeometry(outlineShape), tint); sheet.position.z = 0.03; scene.add(sheet);
  const fade = () => { const px = (2 * camera.position.distanceTo(controls.target) * Math.tan((camera.fov * Math.PI) / 360)) / view.clientHeight; copper.opacity = Math.max(0, Math.min(1, (0.6 - px) / 0.35)); tint.opacity = 1 - copper.opacity; };
  const chip = new THREE.BoxGeometry(1.0, 0.75, 0.45), RES = { plus: "#b9b4a6", minus: "#b5533f", license: "#c99a3a", gap: "#5f93bd", added: "#f0ece0" };
  const resist = (list, color, turn) => { const m = many(list, chip, std({ color: "#ffffff", roughness: 0.5 }), (p, d) => { d.position.set(p.x, p.y, 0.3); d.rotation.z = turn; }); list.forEach((p, i) => m.setColorAt(i, col.set(color(p)))); };
  resist(wires.synapses, (p) => (p.license ? RES.license : p.sign < 0 ? RES.minus : RES.plus), 0); resist(wires.gaps, () => RES.gap, 0); resist(wires.added, () => RES.added, 0);

  // One quad op-amp package per cell
  const C = PANEL.chips, perRow = Math.ceil(n / C.rows), sorted = [...Array(n).keys()].sort((a, b) => pos.get(cells[a].cell).x - pos.get(cells[b].cell).x);
  many(sorted, new THREE.BoxGeometry(5, 4.4, 1.1), std({ color: "#17181c", roughness: 0.5 }), (_, d, i) => d.position.set(-300 + 3 + Math.floor(i / C.rows) * C.dx, C.y - (i % C.rows) * C.dy, 0.7));
  const pins = []; sorted.forEach((_, i) => { for (let k = 0; k < 7; k++) for (const e of [-1, 1]) pins.push([-300 + 3 + Math.floor(i / C.rows) * C.dx + (k - 3) * 0.65, C.y - (i % C.rows) * C.dy + e * 2.7]); });
  many(pins, new THREE.BoxGeometry(0.26, 1, 0.2), std({ color: "#8d9196", metalness: 0.6, roughness: 0.6 }), ([x, y], d) => d.position.set(x, y, 0.12));

  // Lights. Colours above 1 spill over as glow.
  const lamp = () => new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const paint = (m, i, c, b, idle = 0.05) => { const k = idle + b; m.instanceColor.array[3 * i] = c.r * k + 0.004; m.instanceColor.array[3 * i + 1] = c.g * k + 0.004; m.instanceColor.array[3 * i + 2] = c.b * k + 0.004; };
  const colour = cells.map((c) => new THREE.Color(ROLE[roleOf(c)])), A = new THREE.Group(), B = new THREE.Group(); scene.add(A, B);
  const round = cells.map((c, i) => i).filter((i) => !pos.get(cells[i].cell).w), bars = cells.map((c, i) => i).filter((i) => pos.get(cells[i].cell).w);
  const white = (m) => { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); return m; };
  const dots = white(many(round, new THREE.CylinderGeometry(1, 1, 0.8, 20), lamp(), (i, d) => { const p = pos.get(cells[i].cell); d.position.set(p.x, p.y, 0.5); d.rotation.x = Math.PI / 2; d.scale.set(p.r, 1, p.r); }, A));
  const strips = white(many(bars, unit, lamp(), (i, d) => { const p = pos.get(cells[i].cell); d.position.set(p.x, p.y, 0.8); d.scale.set(p.w, p.h, 1.4); }, A));
  { const a = PANEL.anatomy, up = [], down = []; for (let i = 0; i <= 160; i++) { const u = i / 160, x = a.x0 + u * (a.x1 - a.x0), h = a.half * outline(u) + 1.5; up.push(new THREE.Vector3(x, a.y + h, 0.1)); down.unshift(new THREE.Vector3(x, a.y - h, 0.1)); } A.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...up, ...down]), new THREE.LineBasicMaterial({ color: "#6b5730" }))); }

  function field(F, parent) {
    const list = [], nx = Math.round((F.x1 - F.x0) / F.pitch), ny = Math.round(F.h / F.pitch); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) list.push({ u: (i + 0.5) / nx, i, x: F.x0 + (i + 0.5) * F.pitch, y: F.y - F.h / 2 + (j + 0.5) * F.pitch });
    return { F, nx, list, line: new Float64Array(nx), mesh: white(many(list, new THREE.CylinderGeometry(1.15, 1.15, 0.7, 10), lamp(), (p, d) => { d.position.set(p.x, p.y, 0.4); d.rotation.x = Math.PI / 2; }, parent)) };
  }
  const fa = field(PANEL.fieldA, A), fb = field(PANEL.fieldB, B), warm = new THREE.Color("#ffd9a0");
  // View B: which cell shows at a place inside the body. s: -1 belly .. 1 back
  const inside = (() => {
    const a = PANEL.anatomy, NU = fb.nx, NS = 17, map = new Int16Array(NU * NS), free = cells.map((c, i) => ({ i, c, p: pos.get(c.cell) })).filter((x) => x.c.kind === "neuron" || /pharynx_muscle/.test(x.c.kind));
    for (let k = 0; k < NU; k++) for (let q = 0; q < NS; q++) { const u = (k + 0.5) / NU, x = a.x0 + u * (a.x1 - a.x0), y = a.y + ((q / (NS - 1)) * 2 - 1) * a.half * outline(u) * 0.95; let best = -1, d = 150; for (const f of free) { const e = (f.p.x - x) ** 2 + (f.p.y - y) ** 2; if (e < d) { d = e; best = f.i; } } map[k * NS + q] = best; }
    return (k, s) => map[k * NS + Math.round(((s + 1) / 2) * (NS - 1))];
  })();

  // Touch pads
  const pads = {}; for (const [name, p] of Object.entries(PANEL.pads)) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(PANEL.padR, PANEL.padR, 0.5, 48), gold.clone()); m.rotation.x = Math.PI / 2; m.name = name;
    const c = document.createElement("canvas"); c.width = 512; c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#d9d6cc"; x.font = "600 40px system-ui, sans-serif"; x.textBaseline = "middle"; x.fillText(p.label, 4, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const label = new THREE.Mesh(new THREE.PlaneGeometry(64, 8), new THREE.MeshBasicMaterial({ map: t, transparent: true })); pads[name] = { m, label, p }; m.visible = label.visible = !BARE; scene.add(m, label);
  }

  let mode, framing = "worm";
  function frame() {
    const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    const [lo, hi] = framing === "worm" ? [84, PANEL.top] : [PANEL.bottom, PANEL.top], t = Math.tan((camera.fov * Math.PI) / 360), dist = Math.max((PANEL.w * 1.04) / (2 * t * camera.aspect), ((hi - lo) * 1.06) / (2 * t));
    controls.target.set(0, (lo + hi) / 2, 0); camera.position.set(0, (lo + hi) / 2 - dist * 0.12, dist); controls.update();
  }
  const press = (attr, v) => document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset[attr] === v));
  function setMode(m) { mode = m; A.visible = m === "A"; B.visible = m === "B"; for (const { m: pad, label, p } of Object.values(pads)) { pad.position.set(p.x, PANEL.padY[m], 0.3); label.position.set(p.x + PANEL.padR + 35, PANEL.padY[m], 0.2); } press("mode", m); }

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 1.0)); composer.addPass(new OutputPass());
  setMode("A"); press("frame", framing); new ResizeObserver(frame).observe(view); frame();
  document.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  document.querySelectorAll("[data-frame]").forEach((b) => (b.onclick = () => { framing = b.dataset.frame; press("frame", framing); frame(); }));

  const held = {}, touch = (name, on) => { held[name] = on ? 1 : 0; const b = $(`[data-pad=${name}]`); b?.classList.toggle("on", !!on); pads[name].m.material.emissive.set(on ? "#6b4a10" : "#000000"); };
  const down = (name) => touch(name, $(`[data-pad=${name}]`).dataset.toggle === undefined ? 1 : !held[name]);
  document.querySelectorAll("[data-pad]").forEach((b) => { b.addEventListener("pointerdown", () => down(b.dataset.pad)); b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down(b.dataset.pad); } }); b.addEventListener("keyup", release); });
  function release() { for (const k in held) if ($(`[data-pad=${k}]`)?.dataset.toggle === undefined && held[k]) touch(k, 0); }
  for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, release);
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), discs = Object.values(pads).map((p) => p.m), hit = (e) => { const r = renderer.domElement.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, camera); return ray.intersectObjects(discs)[0]?.object.name; };
  if (!BARE) renderer.domElement.addEventListener("pointerdown", (e) => { const p = hit(e); if (p) { e.stopImmediatePropagation(); down(p); } }, true);
  if (!BARE) renderer.domElement.addEventListener("pointermove", (e) => { renderer.domElement.style.cursor = hit(e) ? "pointer" : "grab"; });

  const bend = new Float64Array(24), bright = new Float64Array(n);
  function light() {
    const led = sim.leds(); for (let i = 0; i < n; i++) bright[i] = led[i] / peak[i]; sim.bend(bend);
    if (mode === "A") {
      round.forEach((i, k) => paint(dots, k, colour[i], 4.5 * bright[i], 0.07)); bars.forEach((i, k) => paint(strips, k, colour[i], 2.6 * bright[i], 0.05)); dots.instanceColor.needsUpdate = strips.instanceColor.needsUpdate = true;
    }
    const f = mode === "A" ? fa : fb, F = f.F, M = sim.worm.muscle; for (let k = 0; k < f.nx; k++) f.line[k] = F.y + F.swing * bodyLine(bend, (k + 0.5) / f.nx);
    const side = (q, u) => { const p = u * 24 - 0.5, i = Math.max(0, Math.min(23, Math.floor(p))), j = Math.min(23, i + 1), w = Math.max(0, Math.min(1, p - i)), v = (r) => { const l = M.get(q + "L" + (r + 1)), rr = M.get(q + "R" + (r + 1)); return l === undefined ? bright[rr] : rr === undefined ? bright[l] : (bright[l] + bright[rr]) / 2; }; return v(i) * (1 - w) + v(j) * w; };
    f.list.forEach((p, k) => {
      const hw = F.half * outline(p.u), dy = p.y - f.line[p.i], cover = Math.max(0, Math.min(1, (hw - Math.abs(dy)) / F.pitch + 0.5));
      if (mode === "A") { paint(f.mesh, k, warm, 1.5 * cover, 0.012); return; }
      if (cover === 0) { paint(f.mesh, k, warm, 0, 0.012); return; }
      const s = Math.max(-1, Math.min(1, dy / hw));
      if (Math.abs(s) > 0.62) paint(f.mesh, k, colour[M.get("DL1")], cover * (0.22 + 2.6 * side(s > 0 ? "D" : "V", p.u)), 0.012);
      else { const i = inside(p.i, s / 0.62); i < 0 ? paint(f.mesh, k, warm, 0.1 * cover, 0.012) : paint(f.mesh, k, colour[i], cover * (0.12 + 3.5 * bright[i]), 0.012); }
    }); f.mesh.instanceColor.needsUpdate = true;
  }
  let last = performance.now(), load = 0, slow = 16;
  renderer.setAnimationLoop((now) => {
    sim.press = held; const gap = now - last, steps = Math.round(Math.min(gap / 1000, 0.1) / DT), t0 = performance.now(); last = now; for (let i = 0; i < steps; i++) sim.step(DT);
    // Slow device: take coarser steps (the behaviour tests also pass at 2 ms) and draw fewer pixels
    if (steps > 4 && gap < 500) { load += ((performance.now() - t0) / (steps * DT * 1000) - load) * 0.03; slow += (gap - slow) * 0.03; if (load > 0.35) DT = 2e-3; if (slow > 40 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); composer.setPixelRatio(1); frame(); slow = 16; } }
    light(); controls.update(); fade(); composer.render();
  });
  // For testing: jump ahead without waiting
  $("#loading")?.remove();
  window.worm = { sim, setMode, touch, speed: () => ({ load, frame: slow, DT, ratio: renderer.getPixelRatio() }), skip(s, p = held) { sim.press = p; for (let i = 0; i < s / DT; i++) sim.step(DT); light(); composer.render(); return Array.from(sim.bend(), (x) => +x.toFixed(2)); } };
}
