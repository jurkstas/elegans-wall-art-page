// Neutral test page: one display design per visitor, three open questions, answers sent back by the visitor.
import "./worm-view.mjs";
const $ = (id) => document.getElementById(id), worm = window.worm;
const QUESTIONS = ["Watch for a moment. What do you see?", "Press the button a few times and keep watching. What happens?", "There are different kinds of lights. What do you think they stand for?"];

// ?design=a or ?design=b fixes the design. Otherwise it is random, and stays the same if the page is reloaded.
let design = new URLSearchParams(location.search).get("design")?.toUpperCase();
if (design !== "A" && design !== "B") {
  try { design = localStorage.getItem("look-design"); } catch { design = null; }
  if (design !== "A" && design !== "B") design = Math.random() < 0.5 ? "A" : "B";
  try { localStorage.setItem("look-design", design); } catch { /* private mode: no memory, still works */ }
}
worm.setMode(design);

const answers = []; let presses = 0, timer;
function show(focus) {
  const i = answers.length; $("question").textContent = QUESTIONS[i]; $("step").textContent = `${i + 1} of ${QUESTIONS.length}`; $("tap").hidden = i !== 1; $("answer").value = "";
  if (focus) $("question").focus();
}
const press = () => { presses++; worm.touch("front", 1); $("tap").classList.add("on"); clearTimeout(timer); timer = setTimeout(() => { worm.touch("front", 0); $("tap").classList.remove("on"); }, 500); };
$("tap").addEventListener("click", press);
addEventListener("pointerup", () => { if ($("tap").classList.contains("on")) worm.touch("front", 1); }); // the press lasts half a second even after a quick tap
$("ask").addEventListener("submit", (e) => {
  e.preventDefault(); answers.push($("answer").value.trim() || "(no answer)");
  if (answers.length < QUESTIONS.length) { show(true); return; }
  $("result").value = `Version ${design === "A" ? 1 : 2}, button presses: ${presses}\n\n` + QUESTIONS.map((q, i) => `${q}\n${answers[i]}`).join("\n\n");
  $("ask").hidden = true; $("done").hidden = false; $("thanks").focus();
});
const canShare = !!navigator.share && matchMedia("(pointer: coarse)").matches; if (canShare) $("send").textContent = "Send answers";
$("send").onclick = async () => {
  const text = $("result").value;
  try { if (canShare) await navigator.share({ text }); else await navigator.clipboard.writeText(text); $("sent").textContent = canShare ? "" : "Copied. Now paste it into a message."; }
  catch (e) { if (e.name !== "AbortError") { $("result").select(); $("sent").textContent = "Copying is blocked here. The text is selected, so copy it yourself."; } }
};
if (location.pathname.includes("/app/")) $("reveal").href = "worm.html"; // running from the project folder instead of the built site
show(false); document.querySelector("main").hidden = false;
