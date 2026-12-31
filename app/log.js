import { Notice } from "../sim/notice.js"; import { ourModes } from "../sim/lifelike.js"; import { seconds } from "../sim/notice.js";
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; }, KEEP = 12, AFTER = 6;
const CSS = `#log { position:absolute; left:12px; top:12px; width:min(330px,44%); max-height:min(46%,380px); display:flex; flex-direction:column; background:#0c0e11e6; border:1px solid var(--line); border-radius:6px; font-size:12.5px; line-height:1.35; }
#log[hidden] { display:none; } #log header { display:flex; gap:8px; align-items:baseline; padding:7px 10px; border-bottom:1px solid var(--line); } #log header b { font-weight:600; } #log header span { color:var(--dim); margin-left:auto; } #log header button { padding:1px 8px; font-size:12px; }
#log ol { margin:0; padding:6px 10px; list-style:none; overflow:auto; flex:1; } #log li { display:grid; grid-template-columns:44px 1fr; gap:6px; padding:1px 0; } #log li::before { content:none; } #log time { color:var(--dim); font-variant-numeric:tabular-nums; text-align:right; }
#log .odd { color:#ffb09e; } #log .outside { color:#f2d08a; } #log .over { color:var(--dim); } #log .you { color:#8fc4ff; } #log .saved { color:var(--dim); }`;
const NAME = { front: "front", tail: "tail", light: "light", food: "food" };
export async function startLog(w, about) {
  const R = await (await fetch(new URL("../data/normal_ranges.json", import.meta.url))).json(), notice = new Notice(R), list = el("ol"), count = el("span"), box = el("section", { id: "log", ariaLabel: "Log of what the worm does" }, el("header", {}, el("b", { textContent: "Log" }), count, el("button", { textContent: "Clear", onclick: () => list.replaceChildren() })), list);
  document.head.append(el("style", { textContent: CSS })); document.querySelector("#view").append(box); box.hidden = localStorage.getItem("log") === "closed";
  const stamp = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, entry = (t, kind, text) => { const low = list.scrollHeight - list.scrollTop - list.clientHeight < 30; const li = el("li", { className: kind }, el("time", { textContent: stamp(t) }), el("span", { textContent: text })); li.at = t; let after = list.lastChild; while (after && after.at > t) after = after.previousSibling; after ? after.after(li) : list.prepend(li);
    while (list.children.length > 300) list.firstChild.remove(); if (low) list.scrollTop = list.scrollHeight; };
  const id = (n) => w.worm.ix.get(n), A = ["AVAL", "AVAR"].map(id), B = ["AVBL", "AVBR"].map(id), mus = w.sim.tempo.muscles, t0 = w.sim.t, presses = [], story = []; let frames = [], was = {}, odd = 0, clip = null;
  entry(0, "saved", `Start: ${about.name}, random seed ${about.seed}`);
  const save = async () => { const c = clip; clip = null; const ok = await fetch("../sim/odd", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }).then((r) => (r.ok ? r.json() : null)).catch(() => null); entry(w.sim.t - t0, "saved", ok ? `Recording saved: ${ok.file}` : "The recording could not be saved"); };
  w.listen((sim) => {
    const t = sim.t - t0, v = (x) => (sim.out[x[0]] + sim.out[x[1]]) / 2, bend = Array.from(sim.bend()); let full = 0; for (const m of mus) if (sim.out[m] > 1.5) full++;
    if (sim.gutS) {
      const x = sim.gutS.x, top = (k) => Math.max(...Array.from({ length: 9 }, (_, i) => x[`q${i + 1}`] ?? 0));
      for (const [net, say] of [["pbm", "gut: rear body squeeze (pBoc), muscle rows 17-24"], ["neck", "gut: front squeeze (aBoc), rows 1-4"], ["AVL.v", "gut: AVL and DVB fire (expulsion signal)"]]) {
        const on = x[net] > (net === "neck" ? 0.13 : 0.5) ; if (on && !was["gut " + net]) { entry(t, "outside", say + (net === "pbm" ? `; fullest part ${Math.max(0, top()).toFixed(3)}, fed ${(x.fed ?? 0).toFixed(2)}` : "")); } was["gut " + net] = on; }
      const R = sim.G.rings, ent = (x.anus ?? 0) > sim.G.anus_at, back = x[`q${R}`]; if (ent && !was.gutEnt) was.gutBack = back; if (!ent && was.gutEnt) { const out = was.gutBack - back; entry(t, "outside", out > 0.0005 ? `gut: anus opened, ${out.toFixed(4)} of ${was.gutBack.toFixed(4)} left the back ring (mark on the screen)` : "gut: anus opened, nothing left"); } was.gutEnt = ent; }
    for (const k in NAME) { const on = (+sim.press[k] || 0) > 0.5  ; if (on !== !!was[k]) { was[k] = on; presses.push([+t.toFixed(3), k, on ? 1 : 0]); entry(t, "you", `${NAME[k]} ${on ? (k === "food" ? "given" : k === "light" ? "on" : "touched") : k === "food" ? "taken away" : k === "light" ? "off" : "released"}`); } }
    const f = { t, bend, F: v(B), B: v(A), full: full / mus.length, throat: sim.throat() }; frames.push(f); if (frames.length > 25 * KEEP) frames.shift(); if (clip) { clip.frames.push(f); if (t > clip.until) save(); }
    if (frames.length < 110 || Math.floor(t) === Math.floor(t - 0.0401)) return;
    const near = frames.slice(-102), L = seconds(ourModes(near.map((x) => x.bend), 0.04).modes), x = L[1]; if (!x) return;
    const from = near[0].t + x.t, part = near.filter((y) => y.t >= from && y.t < from + 1), mean = (k) => part.reduce((s, y) => s + y[k], 0) / part.length; Object.assign(x, { t: from, F: mean("F"), B: mean("B"), full: mean("full") }); story.push(x); if (story.length > 600) story.shift();
    for (const e of notice.add(x)) { entry(e.t, e.kind, e.text); if (e.kind !== "odd" && e.kind !== "outside") continue; odd++; count.textContent = `${odd} odd`; if (clip) { clip.events.push(e); clip.until = Math.min(clip.until + 2, clip.frames[0].t + 60); } else if (!about.noSave) clip = { ...about, page: true, until: t + AFTER, events: [e], presses, seconds: story.slice(-30), frames: [...frames] }; }
  });
  return { toggle: () => { box.hidden = !box.hidden; localStorage.setItem("log", box.hidden ? "closed" : ""); return !box.hidden; }, open: !box.hidden };
}
