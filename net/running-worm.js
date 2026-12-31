import { blocks } from "./blocks.js";
const MOST_STEPS = 5000, GUT = ["anus", "fed", "pep", "pump", "pbm", "neck", "AVL.v"];
export class SeenWorm {
  #parts; #now;
  constructor(about) {
    this.#parts = new Map(about.parts.map((p) => [p.name, p])); this.pads = about.pads.map((name) => ({ name, level: 0 })); this.tempo = { muscles: about.tempoCells };
    this.G = { rings: this.#parts.get("rings").length, anus_at: about.opensFrom }; this.gutS = { x: {} }; this.plate = { body: {} }; this.body = { N: this.#parts.get("bodyX").length - 1 };
  }
  get picture() { return this.#now; }
  #part(name) { const p = this.#parts.get(name); return this.#now.subarray(p.start, p.start + p.length); }
  take(picture) {
    this.#now = picture; const all = (name) => this.#part(name);
    [this.t] = all("time"); this.v = all("voltages"); this.out = all("outputs"); this.lights = all("lights"); [this.eye, this.path] = ["eye", "path"].map((name) => { const [x, y, heading] = all(name); return { x, y, heading }; });
    const [front, tail, food, light] = all("press"); this.press = { front, tail, food, light }; all("pads").forEach((level, i) => (this.pads[i].level = level)); [this.plate.body.bend, [this.plate.body.V]] = [all("plateBend"), all("plateSpeed")];
    all("contents").forEach((x, k) => (this.gutS.x[`q${k + 1}`] = x)); all("squeeze").forEach((x, k) => (this.gutS.x[`sq${k + 1}`] = x)); all("gut").forEach((x, k) => (this.gutS.x[GUT[k]] = x));
    [this.body.x, this.body.y, this.tail] = [all("bodyX"), all("bodyY"), all("tail")]; }
  bend() { return this.#part("bend"); }
  throat() { return this.#part("throat")[0]; }
  ringActivity(k) { return this.#part("rings")[k]; }
}
export class RunningWorm {
  #ask;
  constructor(about, ask) { this.about = about; this.#ask = ask; this.sim = new SeenWorm(about); this.lawn = null; this.lawnVersion = 0; }
  async advance(steps, dt, held, hear) {
    let all = 0; steps = Math.max(0, steps);
    do {
      const now = Math.min(steps, MOST_STEPS), [[ms], lawn, ...pictures] = blocks(await this.#ask({ steps: now, dt, held })); steps -= now; all += ms;
      if (lawn.length) { this.lawn = lawn; this.lawnVersion++; }
      pictures.forEach((picture, i) => { this.sim.take(picture); if (i < pictures.length - 1) hear?.(this.sim); });
    } while (steps > 0);
    return all;
  }
}
