import { askWorker } from "./engine.js"; import { blocks } from "./blocks.js";
export class SeenFilm {
  #ask; #parts; #ring = []; #marks = 0;
  static async open(settings = {}) {
    const film = new SeenFilm();
    film.#ask = askWorker();
    const about = await film.#ask("open film", { worm: settings.worm ?? "v9", plate: settings.plate ?? "", seed: settings.seed ?? 1 });
    film.#start(about);
    await film.advance(0);
    return film;
  }
  #start(about) {
    this.about = about; this.#parts = about.parts; this.every = about.frameSeconds; this.per = about.framesPerPoint; this.size = Math.round(about.keepSeconds / this.every) + 1; this.newest = -1;
    this.plate = about.plate && { ...about.plate, n: about.plate.places, marks: [], food: null };
  }
  get oldest() { return Math.max(0, this.newest + 1 - this.size); }
  frame(i) { return this.#ring[Math.max(this.oldest, Math.min(this.newest, i)) % this.size]; }
  touch(held) { this.held = { ...held }; }
  async advance(frames, within) {
    const [food, ...pictures] = blocks(await this.#ask("advance film", { frames, within, held: this.held }));
    if (food.length) this.plate.food = Float32Array.from(food);
    for (const picture of pictures) this.#take(picture);
    return pictures.length;
  }
  #take(picture) {
    const p = Object.fromEntries(this.#parts.map(({ name, start, length }) => [name, picture.subarray(start, name === "eaten" ? undefined : start + length)])), [front, tail, food, light] = p.press, [serotonin, tyramine, arousal] = p.chemicals, [made, mx, my, mt, mr] = p.mark;
    const f = { i: p.number[0], t: p.time[0], v: p.voltages, glow: p.glow, bend: p.bend, short: p.shorter, gut: p.gut, food: p.contents, x: p.path[0], y: p.path[1], heading: p.path[2], ex: p.eye[0], ey: p.eye[1], far: p.far[0], throat: p.throat[0], press: { front, tail, food, light }, chem: { serotonin, tyramine, arousal }, under: p.underMouth[0], ate: p.eaten };
    this.newest = f.i; this.#ring[f.i % this.size] = f; if (!this.plate) return;
    for (let q = 0; q < f.ate.length; q += 2) this.plate.food[f.ate[q]] -= f.ate[q + 1];
    const { marks } = this.plate; if (made > this.#marks) { this.#marks = made; marks.push({}); if (marks.length > 500) marks.shift(); } if (made) Object.assign(marks.at(-1), { x: mx, y: my, t: mt, r: mr });
  }
  panel(shown, picked, real, solo) { return this.#ask("panel film", { shown, picked, solo: !!solo && !real }); }
}
