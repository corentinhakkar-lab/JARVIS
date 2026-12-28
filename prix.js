/* L'évolution des prix : chaque prix payé, noté depuis un ticket, une phrase ou la liste, ramené au paquet habituel de l'article.
   Gardé dans l'article lui-même : hp = [[date, prix]…], un prix par jour. Chargé après le script de Courses. */
"use strict";
const Prix = (() => {
  const I = window.interne,
    arr = v => Math.round(v * 100) / 100,
    esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
    eur = n => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const jourDit = (s, an) =>
    new Date(s + "T12:00").toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      ...(an && { year: "numeric" })
    });
  /* Le prix en cours est le dernier relevé : un vieux ticket collé après coup ne le change pas. */
  function retenir(id, v, date) {
    v = arr(v);
    if (!(v > 0) || !/^\d{4}-\d\d-\d\d$/.test(date)) return null;
    const o = { ...I.S[id] };
    o.hp = [...(o.hp || []).filter(h => h[0] !== date), [date, v]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-60);
    o.p = o.hp.at(-1)[1];
    I.put(id, o);
    return v;
  }
  const suivis = () =>
    Object.entries(I.S)
      .filter(
        ([k, o]) => /^[ix]-/.test(k) && Array.isArray(o?.hp) && o.hp.length && (k[0] === "x" ? o.n : I.A[k.slice(2)])
      )
      .map(([id, o]) => {
        const H = o.hp,
          a = H[0][1],
          b = H.at(-1)[1],
          A = I.A[id.slice(2)];
        return {
          id,
          nom: id[0] === "x" ? o.n : A[0],
          pour: id[0] === "x" ? "l'unité" : A[4],
          H,
          ecart: arr(b - a),
          pct: Math.round((b / a - 1) * 1000) / 10
        };
      })
      .sort(
        (x, y) =>
          (y.H.length > 1) - (x.H.length > 1) || Math.abs(y.pct) - Math.abs(x.pct) || x.nom.localeCompare(y.nom, "fr")
      );
  const pourcent = p => (p > 0 ? "+ " : p < 0 ? "− " : "") + Math.abs(p).toLocaleString("fr-FR") + " %";

  /* Une seule courbe par article : le prix du paquet dans le temps, un point par relevé. */
  function courbe(x, W) {
    const H = 146,
      g = 8,
      d = 8,
      h = 26,
      b = 38,
      T = x.H.map(r => Date.parse(r[0])),
      V = x.H.map(r => r[1]),
      t0 = T[0],
      dt = T.at(-1) - t0 || 1,
      lo = Math.min(...V),
      hi = Math.max(...V),
      e = (hi - lo) * 0.15 || hi * 0.05,
      X = t => g + 5 + ((t - t0) / dt) * (W - g - d - 10),
      Y = v => h + ((hi + e - v) / (hi - lo + 2 * e)) * (H - h - b);
    const P = V.map((v, i) => [X(T[i]), Y(v)]),
      bout = (i, a) =>
        `<text x="${P[i][0].toFixed(1)}" y="${(P[i][1] + (i && V[i] < V[i - 1] ? 20 : -11)).toFixed(1)}" text-anchor="${a}" style="fill:var(--texte);font-weight:600">${eur(V[i])}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Prix de ${esc(x.nom)}, ${x.H.length} relevés, de ${eur(V[0])} à ${eur(V.at(-1))}"><line x1="0" x2="${W}" y1="${H - 22}" y2="${H - 22}" stroke="var(--ligne)"/>
<polyline points="${P.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--or2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${P.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" fill="var(--or2)" stroke="var(--carte)" stroke-width="2"/>`).join("")}
${bout(0, "start")}${P.length > 1 ? bout(P.length - 1, "end") : ""}<text x="0" y="${H - 5}">${jourDit(x.H[0][0])}</text><text x="${W}" y="${H - 5}" text-anchor="end">${jourDit(x.H.at(-1)[0])}</text></svg>`;
  }
  const el = () => document.getElementById("px");
  let ouverts = new Set();
  function peindre() {
    const L = suivis(),
      D = L.filter(x => x.H.length > 1),
      a = arr(D.reduce((n, x) => n + x.H[0][1], 0)),
      b = arr(D.reduce((n, x) => n + x.H.at(-1)[1], 0)),
      p = a ? Math.round((b / a - 1) * 1000) / 10 : 0;
    if (!L.length)
      return void (el().innerHTML =
        "<p class=\"m\">Rien encore. Chaque prix que tu corriges dans la liste, que tu dictes ou que tu reprends d'un ticket s'ajoute ici.</p>");
    el().innerHTML =
      `<p class="m">${D.length ? `${D.length === 1 ? "Un article a" : D.length + " articles ont"} au moins deux relevés. Un paquet de chaque : ${eur(a)} au premier relevé, ${eur(b)} au dernier, soit ${pourcent(p)}. Les dates diffèrent d'un article à l'autre.` : "Il faut deux relevés d'un même article pour voir son évolution."}</p>` +
      L.map(x => {
        const n = x.H.length,
          S =
            n < 2
              ? ["egal", "1 relevé"]
              : x.ecart > 0
                ? ["hausse", "▲ " + pourcent(x.pct)]
                : x.ecart < 0
                  ? ["baisse", "▼ " + pourcent(x.pct)]
                  : ["egal", "stable"];
        return `<details class="pxl" data-px="${esc(x.id)}"${ouverts.has(x.id) ? " open" : ""}><summary><b>${esc(x.nom)}</b><span class="v">${eur(x.H.at(-1)[1])}</span><span class="m">${esc(x.pour)}</span><span class="${S[0]}">${S[1]}</span></summary><div class="in"></div></details>`;
      }).join("");
    el().querySelectorAll(".pxl[open]").forEach(detailler);
  }
  function detailler(d) {
    const x = suivis().find(x => x.id === d.dataset.px),
      c = d.querySelector(".in");
    if (!x || !c) return;
    const n = x.H.length;
    c.innerHTML =
      (n > 1
        ? `<p class="lu" aria-live="polite">Touche la courbe pour lire un relevé.</p>${courbe(x, Math.max(260, c.clientWidth || 320))}`
        : "") +
      `<table><thead><tr><th>Date</th><th style="text-align:right">Prix, ${esc(x.pour)}</th></tr></thead><tbody>${[
        ...x.H
      ]
        .reverse()
        .slice(0, 12)
        .map(h => `<tr><td>${jourDit(h[0], true)}</td><td style="text-align:right">${eur(h[1])}</td></tr>`)
        .join("")}</tbody></table>`;
    const s = c.querySelector("svg");
    if (s)
      s.onpointermove = s.onpointerdown = e => {
        const r = s.getBoundingClientRect(),
          k = ((e.clientX - r.left) / r.width) * s.viewBox.baseVal.width,
          C = [...s.querySelectorAll("circle")],
          i = C.reduce(
            (m, p, j) => (Math.abs(p.cx.baseVal.value - k) < Math.abs(C[m].cx.baseVal.value - k) ? j : m),
            0
          );
        C.forEach((p, j) => p.setAttribute("r", j === i ? 6.5 : 4.5));
        c.querySelector(".lu").innerHTML = `<b>${eur(x.H[i][1])}</b>, le ${jourDit(x.H[i][0], true)}`;
      };
  }
  el().addEventListener(
    "toggle",
    e => {
      const d = e.target;
      if (!d.matches?.(".pxl")) return;
      d.open ? ouverts.add(d.dataset.px) : ouverts.delete(d.dataset.px);
      if (d.open) detailler(d);
    },
    true
  );
  return { retenir, suivis, peindre, pourcent };
})();
window.Prix = Prix;
if (document.body.dataset.tab === "budget-mois") Prix.peindre();
