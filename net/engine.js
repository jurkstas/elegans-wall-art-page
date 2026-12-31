import { RunningWorm } from "./running-worm.js";
export function askWorker() {
  const worker = new Worker(new URL("./engine-worker.js", import.meta.url), { type: "module" }), waiting = [];
  worker.onmessage = ({ data }) => { const { resolve, reject } = waiting.shift(); data.error ? reject(new Error(data.error)) : resolve(data); };
  worker.onerror = (e) => { for (const w of waiting.splice(0)) w.reject(new Error(e.message || "The worm could not be started in this browser.")); };
  return (what, question) => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); worker.postMessage({ what, ...question }); });
}
export async function openWorm({ seed }) { const ask = askWorker(); return new RunningWorm(await ask("open", { seed }), (question) => ask("advance", question)); }
export async function openBare({ seed }) { const ask = askWorker(); await ask("open bare", { seed }); return (question) => ask("voltages", question); }
