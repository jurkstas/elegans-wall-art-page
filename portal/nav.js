const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content ?? "";
const root = meta("portal-root") || ".";
const pageId = meta("portal-page") || "";
const reportSlug = meta("portal-report") || "";
const embed = new URLSearchParams(location.search).get("embed") === "1";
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
const hrefOf = (path) => (/^https?:\/\//.test(path) ? path : `${root}/${path}`);
async function init() {
  if (embed || pageId === "look" || !document.body) return;
  const res = await fetch(`${root}/portal/site.json`, { cache: "no-store" });
  if (!res.ok) return;
  const site = await res.json();
  const isLocal = site.mode === "local" && !!site.audit;
  const byId = new Map(site.items.map((item) => [item.id, item]));
  if (pageId) document.body.classList.add(`portal-app-${pageId}`, `portal-page-${pageId}`);
  const nav = el("nav", { id: "portal-nav", "aria-label": "Site navigation" });
  const home = el("a", { href: `${root}/`, class: pageId === "hub" ? "portal-brand active" : "portal-brand", text: site.title });
  nav.append(home);
  for (const id of site.nav) {
    const item = byId.get(id);
    if (!item) continue;
    const isActive = pageId === id || (id === "reports" && pageId === "report");
    const a = el("a", {
      href: hrefOf(item.path),
      class: isActive ? "active" : "",
      text: item.shortTitle,
      ...(item.external ? { target: "_blank", rel: "noopener" } : {}),
    });
    if (isLocal && site.audit.items?.[id]?.status === "local") {
      a.append(el("span", { class: "portal-pill portal-pill-local", text: "local" }));
      a.dataset.localOnly = item.title;
    }
    nav.append(a);
  }
  nav.append(el("span", { class: "portal-spacer" }));
  const relatedReports = pageId && pageId !== "report" ? site.links?.byPage?.[pageId] ?? [] : [];
  const relatedPages = pageId === "report" && reportSlug ? (site.links?.byReport?.[reportSlug] ?? []).map((id) => byId.get(id)).filter(Boolean) : [];
  let relatedBar = null;
  if (relatedReports.length > 0) {
    relatedBar = el("div", { id: "portal-related", hidden: "" }, el("span", { class: "portal-rel-label", text: "Related reports:" }));
    for (const r of relatedReports) {
      relatedBar.append(el("a", { href: `${root}/reports/${r.slug}/report.html`, text: r.short, title: r.title }));
    }
    const toggle = el("button", { type: "button", class: "portal-links-toggle", "aria-expanded": "false", "aria-controls": "portal-related", text: `Reports (${relatedReports.length})` });
    toggle.onclick = () => {
      const open = relatedBar.hidden;
      relatedBar.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    };
    nav.append(toggle);
  }
  if (isLocal) {
    const auditBtn = el("button", {
      type: "button",
      class: "portal-audit-toggle",
      "aria-pressed": "false",
      title: "Highlight every page, worm, panel, or link that is omitted from the public static build",
      text: "Highlight non-public",
    });
    auditBtn.onclick = () => {
      const on = document.body.classList.toggle("audit-highlight");
      auditBtn.setAttribute("aria-pressed", String(on));
    };
    nav.append(auditBtn);
  }
  document.body.prepend(nav);
  if (relatedBar) nav.after(relatedBar);
  if (relatedPages.length > 0) {
    const bar = el("div", { class: "portal-report-bar" }, el("strong", { text: "Explore live:" }));
    for (const item of relatedPages) {
      bar.append(el("a", { href: hrefOf(item.path), text: item.title }));
    }
    const h1 = document.querySelector("main h1");
    if (h1) h1.after(bar);
  }
  if (isLocal && (pageId === "report" || pageId === "reports")) {
    const reportsRoot = new URL(`${root}/reports/`, location.href).pathname;
    const bundledReportPath = /^(?:|index\.html|coverage\.html|2026-[^/]+\/report\.html)$/;
    for (const a of document.querySelectorAll("main a[href]")) {
      const h = a.getAttribute("href") || "";
      if (!h || h.startsWith("#") || /^(?:https?:|mailto:|data:)/i.test(h)) continue;
      const target = new URL(h, location.href);
      const inside = target.origin === location.origin && target.pathname.startsWith(reportsRoot);
      const rel = inside ? target.pathname.slice(reportsRoot.length) : "";
      if (!inside || !bundledReportPath.test(rel)) {
        a.dataset.localOnly = "Repo-only link (plain text in public build)";
        a.after(el("span", { class: "repo-only-tag", text: "repo only" }));
      }
    }
  }
}
init().catch(() => {   });
