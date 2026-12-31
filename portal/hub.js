const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...kids);
  return node;
};
const hrefOf = (path) => (/^https?:\/\//.test(path) ? path : `./${path}`);
function pillFor(status) {
  if (status === "public") return el("span", { class: "portal-pill portal-pill-public", text: "Public" });
  if (status === "partial") return el("span", { class: "portal-pill portal-pill-partial", text: "Public + local" });
  if (status === "blocked") return el("span", { class: "portal-pill portal-pill-blocked", text: "Blocked" });
  return el("span", { class: "portal-pill portal-pill-local", text: "Local only" });
}
async function start() {
  const res = await fetch("./portal/site.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`portal/site.json: HTTP ${res.status}`);
  const site = await res.json();
  const isLocal = site.mode === "local" && !!site.audit;
  $("title").textContent = site.title;
  $("subtitle").textContent = site.reportCount > 0 ? `${site.subtitle} — ${site.reportCount} experiment reports.` : site.subtitle;
  const byId = new Map(site.items.map((i) => [i.id, i]));
  const ctas = $("ctas");
  if (byId.has("worm")) ctas.append(el("a", { class: "cta primary", href: hrefOf(byId.get("worm").path), text: "Open Live 3D Worm" }));
  if (byId.has("reports")) ctas.append(el("a", { class: "cta", href: hrefOf(byId.get("reports").path), text: "Read Experiment Reports" }));
  if (byId.has("slice")) ctas.append(el("a", { class: "cta", href: hrefOf(byId.get("slice").path), text: "Start at Day 1: One Neuron" }));
  const groups = new Map();
  for (const item of site.items) {
    if (item.unlisted) continue;
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  const sections = $("sections");
  for (const [groupName, items] of groups) {
    const grid = el("div", { class: "grid" });
    for (const item of items) {
      const auditInfo = isLocal ? site.audit.items?.[item.id] : null;
      const card = el("a", {
        class: `card${auditInfo?.status === "local" ? " is-local" : ""}`,
        href: hrefOf(item.path),
        ...(item.external ? { target: "_blank", rel: "noopener" } : {}),
      });
      if (auditInfo && auditInfo.status !== "public") card.dataset.localOnly = item.title;
      const head = el("div", { class: "card-head" }, el("h3", { text: item.title }));
      if (auditInfo) head.append(pillFor(auditInfo.status));
      const desc = item.id === "reports" && site.reportCount > 0
        ? item.description.replace("experiment reports", `${site.reportCount} experiment reports`)
        : item.description;
      card.append(head, el("p", { text: desc }));
      if (auditInfo?.localExtras?.length) {
        card.append(el("div", { class: "extras", text: `Local extras: ${auditInfo.localExtras.join(" · ")}` }));
      }
      grid.append(card);
    }
    sections.append(el("h2", { text: groupName }), grid);
  }
  if (site.recentReports?.length) {
    $("recent-wrap").hidden = false;
    const ul = $("recent");
    for (const r of site.recentReports) {
      ul.append(el("li", {}, el("a", { href: `./reports/${r.slug}/report.html` }, el("strong", { text: r.short }), el("span", { text: r.result || r.title }))));
    }
  }
  if (isLocal) {
    const details = el("details", { class: "audit-box", open: "" });
    details.append(el("summary", { text: `What goes into public/ — Visual Audit (comparing local against profile "${site.audit.publicProfile}")` }));
    details.append(el("p", { style: "color:var(--dim);font-size:13px;margin:8px 0 0", text: "Shown only on the local server. Public static builds omit all local-only pages, worms, datasets, and this audit panel." }));
    const tbody = el("tbody");
    for (const row of site.audit.rows ?? []) {
      tbody.append(el("tr", {},
        el("td", { text: row.kind }),
        el("td", { text: row.name }),
        el("td", {}, pillFor(row.status)),
        el("td", { text: row.licence }),
        el("td", { text: row.reason || "—" }),
      ));
    }
    details.append(el("div", { class: "audit-table-wrap" }, el("table", { class: "audit-table" },
      el("thead", {}, el("tr", {}, ...["Kind", "Item", "In public/", "Verified licence", "Notes"].map((h) => el("th", { text: h })))),
      tbody,
    )));
    $("audit-mount").append(details);
  }
  if (site.mode === "local") {
    $("stamp").textContent = "Local .NET server — fast WebSockets & visual audit enabled.";
  } else {
    const note = await fetch("./checked.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    $("stamp").textContent = note
      ? `Version ${note.version}, checked against reference model on ${note.checked.slice(0, 10)}. Fingerprint ${note.fingerprint.slice(0, 16)}.`
      : "Static build (not yet stamped by worm site).";
  }
}
start().catch((e) => { $("stamp").textContent = e.message; });
