"use strict";
/* ============ Le bilan du mois, toutes applis ============ */
/* Les mêmes données que les applis, du premier au dernier jour du mois. Le mois en cours s'arrête à aujourd'hui et se compare aux mêmes jours du mois d'avant.
   Ce qui n'est pas noté est dit « pas noté » : jamais zéro par défaut. */
const nomMois = (m, an = m.slice(0, 4) !== jour().slice(0, 4)) =>
  P(m + "-01").toLocaleDateString("fr-FR", { month: "long", ...(an && { year: "numeric" }) });
const finMois = m => plus(moisAvant(m, -1) + "-01", -1),
  moisParDefaut = (ici = new Date()) => moisAvant(jour(ici).slice(0, 7), ici.getDate() <= 3 ? 1 : 0); // les trois premiers jours : le mois qui vient de finir
/* Les chiffres bruts entre deux dates. Une rubrique absente : rien de noté. */
function chiffres(du, au) {
  const vif = k => {
      const x = D(k);
      return x?.direct ? x.o : null;
    },
    J = Array.from({ length: ecart(du, au) + 1 }, (_, i) => plus(du, i)),
    X = {},
    somme = L => L.reduce((a, b) => a + b, 0),
    dans = d => d >= du && d <= au;
  {
    const o = vif("quetes");
    if (o) {
      let a = 0,
        b = 0,
        vieux = false;
      const w = o.week,
        T = jour();
      /* Semaine close : cases cochées par jour et cases prévues (np). Avant np, on ne connaît que le nombre de quêtes : chacune compte tous les jours. */
      for (const h of o.history || [])
        if (Array.isArray(h.days) && h.nd > 0)
          h.days.forEach((n, i) => {
            const d = jourDeSem(h.weekId, i);
            if (!dans(d)) return;
            const p = h.np ? h.np[i] : h.nd;
            if (!h.np) vieux = true;
            a += Math.min(n, p);
            b += p;
          });
      if (w)
        for (const q of (w.dailies || []).filter(q => !q.paused))
          for (let i = 0; i < 7; i++) {
            const d = jourDeSem(w.weekId, i);
            if (!dans(d) || d > T || (q.dow && q.dow[i] === false)) continue;
            b++;
            if (q.days?.[i] === true) a++;
          }
      if (b) X.quetes = { a, b, v: a / b, vieux: vieux && (w?.dailies || []).some(q => q.dow?.includes(false)) };
    }
  }
  {
    const o = vif("train");
    if (o) {
      const V = o.archive.filter(a => !a.act),
        A = V.filter(a => dans(a.date)),
        un = V.reduce((m, a) => (a.date < m ? a.date : m), "9");
      if (un <= au) X.seances = { v: A.length, min: somme(A.map(a => +a.durationMin || 0)) };
      const L = (o.bodyLog || [])
          .filter(e => e?.date && isFinite(e.kg))
          .slice()
          .sort((a, b) => (a.date < b.date ? -1 : 1)),
        avant = tendanceAu(L, plus(du, -1));
      if (L.some(e => dans(e.date))) X.poids = { v: tendanceAu(L, au), avant };
    }
  }
  {
    const o = vif("hub");
    if (o) {
      const S = J.map(d => +o.sleep?.[d]).filter(x => x > 0),
        K = J.map(d => +o.pas?.[d]).filter(x => x > 0);
      if (S.length) X.sommeil = { v: somme(S) / S.length, n: S.length };
      if (K.length) X.pas = { v: somme(K) / K.length, n: K.length };
      const st = o.sg?.start,
        E = st && o.sg.booted !== undefined ? J.filter(d => d >= st && ecart(st, d) < 100 && d <= jour()) : [];
      if (E.length) {
        const a = somme(E.map(d => (o.sg.d?.[d]?.c || []).filter(Boolean).length));
        X.shugyo = { a, b: E.length * 6, v: a / (E.length * 6) };
      }
    }
  }
  {
    const o = vif("fin");
    if (o) {
      const G = new Map(o.cats.map(c => [c.id, c])),
        g = t => G.get(t.cat)?.group || "pro",
        L = o.tx.filter(t => dans(t.date)),
        s = f => arr(somme(L.filter(f).map(t => +t.amount || 0)));
      if (L.length) {
        X.revenus = { v: s(t => g(t) === "revenu") };
        X.depenses = { v: s(t => !/^(?:revenu|epargne)$/.test(g(t))) };
        X.epargne = { v: s(t => g(t) === "epargne") };
        const c = catCourses();
        if (c) X.courses = { v: s(t => t.cat === c.id), nom: c.name };
        const C = {};
        for (const t of L)
          if (!/^(?:revenu|epargne)$/.test(g(t))) {
            const n = G.get(t.cat)?.name || "Sans catégorie";
            C[n] = (C[n] || 0) + (+t.amount || 0);
          }
        X.depenses.top = Object.entries(C)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3);
      }
    }
  }
  {
    const o = vif("chess");
    if (o) {
      const un = Object.keys(o.jours || {}).sort()[0],
        H = o.hist || [],
        z = H.filter(h => h[0] <= au).at(-1),
        a = H.filter(h => h[0] < du).at(-1) || H.find(h => dans(h[0]));
      if (un && un <= au)
        X.echecs = {
          v: somme(J.map(d => +o.jours[d] || 0)),
          niveau: z && dans(z[0]) ? z[1] : null,
          ecart: z && a && dans(z[0]) ? z[1] - a[1] : null
        };
    }
  }
  return X;
}
/* Le jour i (0 : lundi) d'une semaine « 2026-S11 ». */
const jourDeSem = (s, i) => {
  const [a, n] = String(s).split("-S").map(Number),
    d = new Date(a, 0, 4);
  d.setDate(d.getDate() - wd(d) + (n - 1) * 7 + i);
  return jour(d);
};
/* sens : 1 si plus haut est mieux, -1 si plus bas est mieux, 0 si on ne juge pas. ecrit : la valeur seule, pour la comparaison. */
const RUBRIQUES = {
  quetes: {
    n: "Quêtes du jour",
    sens: 1,
    dit: x => `${NF.format(x.v * 100)} %, ${NF.format(x.a)} sur ${NF.format(x.b)}`,
    ecrit: x => NF.format(x.v * 100) + " %",
    ouvre: "quetes:history"
  },
  seances: {
    n: "Séances",
    sens: 1,
    dit: x => x.v + (x.min ? `, ${heuresTxt(x.min / 60)}` : ""),
    ecrit: x => String(x.v),
    ouvre: "train:activity"
  },
  poids: {
    n: "Poids, en tendance",
    sens: 0,
    dit: x =>
      N1.format(x.v) +
      " kg" +
      (x.avant == null
        ? ""
        : Math.abs(x.v - x.avant) < 0.05
          ? ", stable"
          : `, ${x.v > x.avant ? "+" : "−"}${N1.format(Math.abs(x.v - x.avant))} kg`),
    ouvre: "train:corps"
  },
  sommeil: {
    n: "Sommeil",
    sens: 1,
    dit: x => `${heuresTxt(x.v)} par nuit, ${pl(x.n, "nuit notée", "nuits notées")}`,
    ecrit: x => heuresTxt(x.v),
    ouvre: "hub:o"
  },
  pas: {
    n: "Pas",
    sens: 1,
    dit: x => `${NF.format(x.v)} par jour, ${pl(x.n, "jour noté", "jours notés")}`,
    ecrit: x => NF.format(x.v),
    ouvre: "hub:o"
  },
  shugyo: {
    n: "Shugyo",
    sens: 1,
    dit: x => `${NF.format(x.a)} engagements sur ${NF.format(x.b)}`,
    ecrit: x => NF.format(x.v * 100) + " %",
    ouvre: "hub:s"
  },
  revenus: { n: "Revenus", sens: 0, dit: x => eur(x.v), ecrit: x => eur(x.v), ouvre: "fin:mensuel" },
  depenses: { n: "Dépenses", sens: -1, dit: x => eur(x.v), ecrit: x => eur(x.v), ouvre: "fin:mensuel" },
  courses: { n: "dont courses", sens: 0, dit: x => eur(x.v), ecrit: x => eur(x.v), ouvre: "courses:budget-mois" },
  epargne: { n: "Mis de côté", sens: 1, dit: x => eur(x.v), ecrit: x => eur(x.v), ouvre: "fin:mensuel" },
  echecs: {
    n: "Échecs",
    sens: 1,
    dit: x =>
      pl(x.v, "exercice") +
      (x.niveau ? `, niveau ${x.niveau}${x.ecart ? ` (${x.ecart > 0 ? "+" : "−"}${Math.abs(x.ecart)})` : ""}` : ""),
    ecrit: x => String(x.v),
    ouvre: "chess:progres"
  }
};
const APPLI_DE = {
  quetes: "quetes",
  seances: "train",
  poids: "train",
  sommeil: "hub",
  pas: "hub",
  echecs: "chess",
  revenus: "fin"
};
function bilanMois(m = moisParDefaut()) {
  const T = jour(),
    enCours = m === T.slice(0, 7),
    du = m + "-01",
    au = enCours ? T : finMois(m),
    prec = moisAvant(m, 1),
    nj = +au.slice(8),
    auP = enCours ? [prec + "-" + pad(nj), finMois(prec)].sort()[0] : finMois(prec),
    X = chiffres(du, au),
    Y = chiffres(prec + "-01", auP),
    L = [];
  for (const [cle, r] of Object.entries(RUBRIQUES)) {
    const x = X[cle],
      y = Y[cle];
    if (!x) {
      if (
        APPLI_DE[cle] &&
        D(APPLI_DE[cle])?.direct &&
        !(cle === "pas" && !Object.keys(D("hub").o.pas || {}).length) &&
        !(cle === "poids" && !D("train").o.bodyLog?.length)
      )
        L.push({ cle, nom: cle === "revenus" ? "Argent" : r.n, v: "pas noté", ouvre: r.ouvre });
      continue;
    }
    /* On ne compare que ce qui se compare : assez de jours, et assez de nuits ou de jours notés des deux côtés. */
    const assez = nj >= 5 && y && (x.n === undefined || (x.n >= 3 && y.n >= 3)),
      d = assez && r.ecrit ? x.v - y.v : null,
      net =
        d !== null &&
        Math.abs(d) >= Math.max(Math.abs(x.v), Math.abs(y.v)) * 0.05 &&
        (cle !== "sommeil" || Math.abs(d) >= 1 / 6);
    L.push({
      cle,
      nom: r.n,
      v: r.dit(x),
      ouvre: r.ouvre,
      avant: assez && r.ecrit ? r.ecrit(y) : "",
      fleche: net ? Math.sign(d) : 0,
      juge: net ? r.sens * Math.sign(d) : 0
    });
  }
  return {
    mois: m,
    enCours,
    du,
    au,
    compare: L.some(l => l.avant) ? { mois: prec, au: auP } : null,
    lignes: L,
    rien: !Object.keys(X).length,
    top: X.depenses?.top || [],
    vieux: !!X.quetes?.vieux,
    mieux: L.filter(l => l.juge > 0).map(l => l.nom),
    moins: L.filter(l => l.juge < 0).map(l => l.nom)
  };
}
const contreDit = b =>
  b.compare &&
  `Comparé ${b.enCours ? `aux mêmes jours de ${nomMois(b.compare.mois)}, du 1er au ${+b.compare.au.slice(8)}` : `à ${nomMois(b.compare.mois)}`}.`;
const titreMois = b =>
  majus(nomMois(b.mois)) + (b.enCours ? `, jusqu'au ${+b.au.slice(8) === 1 ? "1er" : +b.au.slice(8)}` : "");
const bilanMoisDit = b =>
  b.rien
    ? `Rien de noté ${b.enCours ? "ce mois-ci" : "en " + nomMois(b.mois)}.`
    : `${titreMois(b)} :\n` +
      b.lignes.map(l => `- ${majus(l.nom)} : ${l.v}${l.avant ? ` (avant : ${l.avant})` : ""}`).join("\n") +
      (b.compare ? `\n\n${contreDit(b)}` : "") +
      (b.mieux.length ? `\nEn mieux : ${b.mieux.join(", ").toLowerCase()}.` : "") +
      (b.moins.length ? `\nEn moins bien : ${b.moins.join(", ").toLowerCase()}.` : "");
/* Le premier mois où quelque chose est noté : on ne remonte pas plus loin. */
function premierMois() {
  const h = D("hub")?.o,
    L = [
      ...(D("fin")?.o.tx || []).map(t => t.date),
      ...(D("train")?.o.archive || []).map(a => a.date),
      ...Object.keys(h?.sleep || {}),
      ...Object.keys(h?.pas || {}),
      ...Object.keys(D("chess")?.o.jours || {}),
      ...(D("quetes")?.o.history || []).map(w => jourDeSem(w.weekId, 0))
    ].filter(d => /^\d{4}-\d\d-\d\d$/.test(d));
  return L.reduce((a, b) => (b < a ? b : a), jour()).slice(0, 7);
}
/* En haut de la fenêtre : la semaine, le mois ou l'année. */
const choixBilan = ici =>
  `<div class="rang choix-b" role="group" aria-label="Période">${[
    ["semaine", "Semaine"],
    ["mois", "Mois"],
    ["annee", "Année"]
  ]
    .map(
      ([k, t]) =>
        `<button type="button" class="pastille${k === ici ? " on" : ""}" data-periode="${k}" aria-pressed="${k === ici}">${t}</button>`
    )
    .join("")}</div>`;
function ouvrirBilanMois(m = moisParDefaut()) {
  const b = bilanMois(m),
    un = premierMois(),
    fl = l =>
      l.fleche
        ? `<i class="${l.juge > 0 ? "mieux" : l.juge < 0 ? "moins" : ""}" aria-hidden="true">${l.fleche > 0 ? "▲" : "▼"}</i> `
        : "";
  $("#h-b").textContent = "Bilan du mois";
  $("#b-corps").innerHTML =
    choixBilan("mois") +
    `<div class="mois-n"><button type="button" class="b" data-mois="${moisAvant(m, 1)}" aria-label="Mois d'avant"${m <= un ? " disabled" : ""}>‹</button><h3>${esc(titreMois(b))}</h3><button type="button" class="b" data-mois="${moisAvant(m, -1)}" aria-label="Mois d'après"${b.enCours ? " disabled" : ""}>›</button></div>` +
    (b.rien
      ? "<p>Rien de noté sur ce mois.</p>"
      : `<ul class="bilan">${b.lignes.map(l => `<li class="${l.cle === "courses" ? "sous" : ""}"><span>${esc(l.nom)}</span><b>${esc(l.v)}${l.avant ? `<small>${fl(l)}contre ${esc(l.avant)}</small>` : ""}</b></li>`).join("")}</ul>`) +
    (b.compare
      ? `<p class="petit mut">${esc(contreDit(b))}</p>`
      : b.enCours && !b.rien && +b.au.slice(8) < 5
        ? '<p class="petit mut">Trop tôt dans le mois pour comparer.</p>'
        : "") +
    (b.vieux
      ? '<p class="petit mut">Les semaines closes avant cette version comptent chaque quête sept jours sur sept, même celles prévues certains jours seulement.</p>'
      : "") +
    (b.mieux.length
      ? `<section class="point"><h3>En mieux</h3><p>${esc(majus(b.mieux.join(", ").toLowerCase()))}.</p></section>`
      : "") +
    (b.moins.length
      ? `<section class="point"><h3>En moins bien</h3><p>${esc(majus(b.moins.join(", ").toLowerCase()))}.</p></section>`
      : "") +
    (b.top.length
      ? `<section class="point"><h3>Où est parti l'argent</h3><p>${b.top.map(([n, v]) => `${esc(n)} ${eur(v)}`).join(", ")}.</p></section>`
      : "") +
    (b.rien ? "" : '<div class="rang"><button type="button" class="b" id="b-copie">Copier ce bilan</button></div>');
  const c = $("#b-copie");
  if (c)
    c.onclick = async () => {
      try {
        await navigator.clipboard.writeText(bilanMoisDit(b));
        c.textContent = "Copié";
      } catch {
        c.textContent = "Copie impossible ici";
      }
    };
  if (!b.enCours && reg().bilanMois !== m && m === moisAvant(jour().slice(0, 7), 1)) regler({ bilanMois: m });
  if (!$("#db").open) $("#db").showModal();
  $("#db").scrollTop = 0;
  peindreAccueil();
}
$("#b-corps").addEventListener("click", e => {
  const b = e.target.closest("[data-periode],[data-mois],[data-annee]");
  if (!b || b.disabled) return;
  const { mois, annee, periode } = b.dataset;
  if (mois) ouvrirBilanMois(mois);
  else if (annee) ouvrirBilanAnnee(+annee);
  else periode === "mois" ? ouvrirBilanMois() : periode === "annee" ? ouvrirBilanAnnee() : ouvrirBilan();
  $(
    mois
      ? `#b-corps [data-mois="${mois}"]`
      : annee
        ? `#b-corps [data-annee="${annee}"]`
        : `#b-corps [data-periode="${periode}"]`
  )?.focus();
});

/* ============ Le bilan de l'année ============ */
/* Les mêmes rubriques, du 1er janvier au 31 décembre, avec le détail mois par mois. En janvier, l'année qui vient de finir. */
const anneeParDefaut = (ici = new Date()) => ici.getFullYear() - (ici.getMonth() === 0 ? 1 : 0);
/* Les rubriques dessinées mois par mois : comment on lit une valeur, et comment on appelle le mois le plus haut. */
const PARMOIS = {
  quetes: [x => NF.format(x.v * 100) + " %", "Meilleur mois"],
  seances: [x => pl(x.v, "séance"), "Meilleur mois"],
  sommeil: [x => heuresTxt(x.v) + " par nuit", "Meilleur mois"],
  pas: [x => NF.format(x.v) + " par jour", "Meilleur mois"],
  depenses: [x => eur(x.v), "Mois le plus cher"],
  epargne: [x => eur(x.v), "Meilleur mois"],
  echecs: [x => pl(x.v, "exercice"), "Meilleur mois"]
};
const MOYENNES = new Set(["quetes", "sommeil", "pas", "shugyo"]); // le reste s'additionne : on ne compare que des années aussi bien notées
function bilanAnnee(a = anneeParDefaut()) {
  const T = jour(),
    enCours = a === +T.slice(0, 4),
    du = a + "-01-01",
    au = enCours ? T : a + "-12-31",
    auP = jour(P(a - 1 + au.slice(4))),
    X = chiffres(du, au),
    Y = chiffres(a - 1 + "-01-01", auP),
    L = [];
  const parMois = (an, fin) =>
      Array.from({ length: 12 }, (_, i) => {
        const m = an + "-" + pad(i + 1);
        return m + "-01" > fin ? null : chiffres(m + "-01", [finMois(m), fin].sort()[0]);
      }),
    M = parMois(a, au),
    N = Object.keys(Y).length ? parMois(a - 1, auP) : [];
  if (X.poids && X.poids.avant == null) {
    const B = D("train")
      .o.bodyLog.filter(e => e?.date >= du && isFinite(e.kg))
      .sort((x, y) => (x.date < y.date ? -1 : 1));
    X.poids.avant = B[0]?.kg ?? null;
  }
  const la = (S, cle) => S.map(m => m?.[cle]).filter(x => x && (x.v || x.a || x.n)).length;
  for (const [cle, r] of Object.entries(RUBRIQUES)) {
    const x = X[cle],
      y = Y[cle];
    if (!x) continue;
    const nx = la(M, cle),
      ny = la(N, cle),
      assez = y && (MOYENNES.has(cle) ? nx > 1 && ny > 1 : ny >= 3 && ny >= nx * 0.9),
      d = assez && r.ecrit ? x.v - y.v : null,
      net =
        d !== null &&
        Math.abs(d) >= Math.max(Math.abs(x.v), Math.abs(y.v)) * 0.05 &&
        (cle !== "sommeil" || Math.abs(d) >= 1 / 6);
    const [ecrit, mot] = PARMOIS[cle] || [],
      V = ecrit
        ? M.map((m, i) => ({
            i,
            v: m?.[cle]?.v ?? null,
            t: m?.[cle] && (m[cle].v || MOYENNES.has(cle)) ? ecrit(m[cle]) : m ? "rien de noté" : "à venir"
          }))
        : null,
      pleins = V?.filter(z => z.v > 0) || [],
      haut = pleins.length > 2 ? pleins.reduce((p, z) => (z.v > p.v ? z : p)) : null;
    L.push({
      cle,
      nom: r.n,
      v:
        r.dit(x) +
        (cle === "epargne" && X.revenus?.v > 0 && x.v > 0
          ? `, ${NF.format((x.v / X.revenus.v) * 100)} % des revenus`
          : ""),
      avant: assez && r.ecrit ? r.ecrit(y) : "",
      fleche: net ? Math.sign(d) : 0,
      juge: net ? r.sens * Math.sign(d) : 0,
      mois: pleins.length > 2 ? V : null,
      haut: haut && `${mot} : ${nomMois(a + "-" + pad(haut.i + 1), false)}, ${haut.t}`
    });
  }
  const q = D("quetes"),
    Q = q?.direct ? (q.o.monthly || []).filter(x => String(x.month || "").startsWith(a + "-")) : [];
  if (Q.length)
    L.splice(L.findIndex(l => l.cle === "quetes") + 1, 0, {
      cle: "qmois",
      nom: "Quêtes du mois",
      v: `${pl(Q.filter(x => x.status === "accompli").length, "accomplie")} sur ${Q.length}`
    });
  const un = premierMois();
  return {
    annee: a,
    enCours,
    du,
    au,
    lignes: L,
    rien: !Object.keys(X).length,
    depuis: un > a + "-01" && un <= au.slice(0, 7) ? un : "",
    compare: L.some(l => l.avant),
    top: Object.entries(topAnnee(du, au))
      .sort((x, y) => y[1] - x[1])
      .slice(0, 5),
    mieux: L.filter(l => l.juge > 0).map(l => l.nom),
    moins: L.filter(l => l.juge < 0).map(l => l.nom)
  };
}
/* Les dépenses par catégorie entre deux dates. */
function topAnnee(du, au) {
  const x = D("fin"),
    C = {};
  if (!x?.direct) return C;
  const G = new Map(x.o.cats.map(c => [c.id, c]));
  for (const t of x.o.tx)
    if (t.date >= du && t.date <= au && !/^(?:revenu|epargne)$/.test(G.get(t.cat)?.group || "pro")) {
      const n = G.get(t.cat)?.name || "Sans catégorie";
      C[n] = (C[n] || 0) + (+t.amount || 0);
    }
  return C;
}
const titreAnnee = b =>
    `Année ${b.annee}` +
    (b.enCours ? `, jusqu'au ${P(b.au).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""),
  contreAnnee = b => (b.compare ? `Comparé à ${b.annee - 1}${b.enCours ? ", aux mêmes dates" : ""}.` : ""),
  depuisDit = b => (b.depuis ? `Noté depuis ${nomMois(b.depuis, false)} : l'année n'est pas entière.` : "");
const bilanAnneeDit = b =>
  b.rien
    ? `Rien de noté en ${b.annee}.`
    : `${titreAnnee(b)} :\n` +
      b.lignes
        .map(
          l =>
            `- ${majus(l.nom)} : ${l.v}${l.avant ? ` (${b.annee - 1} : ${l.avant})` : ""}${l.haut ? `. ${l.haut}` : ""}`
        )
        .join("\n") +
      (b.top.length ? `\n\nOù est parti l'argent : ${b.top.map(([n, v]) => `${n} ${eur(v)}`).join(", ")}.` : "") +
      (b.mieux.length ? `\nEn mieux : ${b.mieux.join(", ").toLowerCase()}.` : "") +
      (b.moins.length ? `\nEn moins bien : ${b.moins.join(", ").toLowerCase()}.` : "") +
      (b.depuis ? "\n" + depuisDit(b) : "");
/* Douze barres, une par mois. Toucher une barre écrit sa valeur dessous. */
function barresMois(l) {
  const max = Math.max(...l.mois.map(m => m.v || 0)),
    nom = i => majus(nomMois("2026-" + pad(i + 1), false));
  return `<div class="barres" role="img" aria-label="${esc(l.nom)} par mois. ${esc(
    l.mois
      .filter(m => m.v !== null)
      .map(m => `${nom(m.i)} : ${m.t}`)
      .join(". ")
  )}">${l.mois.map(m => `<i data-dit="${esc(nom(m.i) + " : " + m.t)}"${m.v > 0 && m.v === max ? ' class="maxi"' : ""}><u style="height:${m.v > 0 ? Math.max(6, (m.v / max) * 100).toFixed(0) : 0}%"></u><s>${nom(m.i)[0]}</s></i>`).join("")}</div><small class="lu" data-repos="${esc(l.haut || "")}">${esc(l.haut || "")}</small>`;
}
function ouvrirBilanAnnee(a = anneeParDefaut()) {
  const b = bilanAnnee(a),
    un = +premierMois().slice(0, 4),
    fl = l =>
      l.fleche
        ? `<i class="${l.juge > 0 ? "mieux" : l.juge < 0 ? "moins" : ""}" aria-hidden="true">${l.fleche > 0 ? "▲" : "▼"}</i> `
        : "";
  $("#h-b").textContent = "Bilan de l'année";
  $("#b-corps").innerHTML =
    choixBilan("annee") +
    `<div class="mois-n"><button type="button" class="b" data-annee="${a - 1}" aria-label="Année d'avant"${a <= un ? " disabled" : ""}>‹</button><h3>${esc(titreAnnee(b))}</h3><button type="button" class="b" data-annee="${a + 1}" aria-label="Année d'après"${b.enCours ? " disabled" : ""}>›</button></div>` +
    (b.rien
      ? "<p>Rien de noté sur cette année.</p>"
      : `<ul class="bilan an">${b.lignes.map(l => `<li class="${l.cle === "courses" ? "sous" : ""}"><span>${esc(l.nom)}</span><b>${esc(l.v)}${l.avant ? `<small>${fl(l)}contre ${esc(l.avant)}</small>` : ""}</b>${l.mois && l.cle !== "sommeil" ? barresMois(l) : l.haut ? `<small class="lu">${esc(l.haut)}</small>` : ""}</li>`).join("")}</ul>`) +
    [contreAnnee(b), depuisDit(b)]
      .filter(Boolean)
      .map(t => `<p class="petit mut">${esc(t)}</p>`)
      .join("") +
    (b.mieux.length
      ? `<section class="point"><h3>En mieux</h3><p>${esc(majus(b.mieux.join(", ").toLowerCase()))}.</p></section>`
      : "") +
    (b.moins.length
      ? `<section class="point"><h3>En moins bien</h3><p>${esc(majus(b.moins.join(", ").toLowerCase()))}.</p></section>`
      : "") +
    (b.top.length
      ? `<section class="point"><h3>Où est parti l'argent</h3><p>${b.top.map(([n, v]) => `${esc(n)} ${eur(v)}`).join(", ")}.</p></section>`
      : "") +
    (b.rien ? "" : '<div class="rang"><button type="button" class="b" id="b-copie">Copier ce bilan</button></div>');
  const c = $("#b-copie");
  if (c)
    c.onclick = async () => {
      try {
        await navigator.clipboard.writeText(bilanAnneeDit(b));
        c.textContent = "Copié";
      } catch {
        c.textContent = "Copie impossible ici";
      }
    };
  if (a === anneeParDefaut()) regler({ bilanAn: a + (b.enCours ? "-encours" : "") });
  if (!$("#db").open) $("#db").showModal();
  $("#db").scrollTop = 0;
  peindreAccueil();
}
for (const t of ["pointerover", "click"])
  $("#b-corps").addEventListener(t, e => {
    const i = e.target.closest(".barres i"),
      z = i?.closest("li").querySelector(".lu");
    if (z) z.textContent = i.dataset.dit;
  });
$("#b-corps").addEventListener("pointerout", e => {
  const z =
    e.target.closest(".barres") &&
    !e.relatedTarget?.closest?.(".barres") &&
    e.pointerType === "mouse" &&
    e.target.closest("li").querySelector(".lu");
  if (z) z.textContent = z.dataset.repos;
});
