const note = await fetch(new URL("../checked.json", import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
document.getElementById("stamp").textContent = note ? `Version ${note.version}, checked against the reference model on ${note.checked.slice(0, 10)}. Fingerprint ${note.fingerprint.slice(0, 16)}.` : "This copy has not been checked against the reference model.";
