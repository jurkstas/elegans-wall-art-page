import { dotnet } from "./dotnet/dotnet.js";
const runtime = (async () => {
  const { getAssemblyExports, getConfig } = await dotnet.create();
  return (await getAssemblyExports(getConfig().mainAssemblyName)).Worm.Browser.BrowserWorm;
})();
const textCache = new Map();
async function fetchText(rel) {
  if (!textCache.has(rel)) {
    const r = await fetch(new URL(rel, import.meta.url));
    if (!r.ok) throw new Error(`${rel} is missing.`);
    textCache.set(rel, await r.text());
  }
  return textCache.get(rel);
}
const pads = ({ front, tail, food, light } = {}) => [front, tail, food, light].map((x) => +x || 0), send = (list) => { const numbers = Float64Array.from(list); postMessage(numbers, [numbers.buffer]); };
onmessage = async ({ data: { what, ...x } }) => {
  try {
    const worm = await runtime;
    if (what === "open") { const parts = await fetchText("../worm.json"); postMessage(JSON.parse(worm.Open(parts, x.seed))); }
    else if (what === "advance") send(worm.Advance(x.steps, x.dt, ...pads(x.held)));
    else if (what === "open bare") { const parts = await fetchText("../worm.json"); worm.OpenBare(parts, x.seed); postMessage({}); }
    else if (what === "voltages") send(worm.Voltages(x.steps, x.dt, x.every, ...pads(x.held)));
    else if (what === "open film") {
      const wormsJson = await fetchText("../filters/worms.json");
      const allowed = new Set(JSON.parse(wormsJson).map((w) => w.id));
      const id = allowed.has(x.worm) ? x.worm : "v9";
      const [parts, cellsCsv] = await Promise.all([
        fetchText(id === "v9" ? "../worm.json" : `../filters/worms/${id}.json`),
        fetchText("../data/cells.csv"),
      ]);
      postMessage(JSON.parse(worm.OpenFilm(parts, cellsCsv, id, x.plate ?? "", x.seed, wormsJson)));
    }
    else if (what === "advance film") send(worm.AdvanceFilm(x.frames, x.within ?? 0, ...pads(x.held)));
    else if (what === "panel film") postMessage(JSON.parse(worm.PanelFilm(x.shown, x.picked, !!x.solo)));
  } catch (e) { postMessage({ error: String(e.message ?? e) }); }
};
