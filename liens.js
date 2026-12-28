"use strict";
/* ============ Liens entre les données : deux groupes de jours comparés, et le hasard écarté autant que possible ============ */
/* Chaque question est choisie d'avance. On coupe les jours en deux (nuits longues ou courtes, avec ou sans séance), on compare les moyennes, puis on mélange les jours 4 000 fois
   pour voir si le hasard en ferait autant. Le mélange reste dans la même quinzaine, semaine et week-end à part : une habitude qui change avec le temps ou le samedi ne compte pas comme un lien.
   Plus on pose de questions, plus on exige (correction de Bonferroni). */
const LIEN = { min: 10, jours: 180, tirages: 4000 };
const PAIRES = [
  ["nuit", "quetes", 0, "Sommeil et quêtes du jour"],
  ["nuit", "shugyo", 0, "Sommeil et Shugyo"],
  ["nuit", "depenses", 0, "Sommeil et dépenses"],
  ["nuit", "seance", 0, "Sommeil et sport"],
  ["nuit", "echecs", 0, "Sommeil et échecs"],
  ["seance", "quetes", 0, "Sport et quêtes du jour"],
  ["seance", "nuit", 1, "Sport et nuit suivante"],
  ["seance", "depenses", 0, "Sport et dépenses"],
  ["pas", "nuit", 1, "Pas et nuit suivante"],
  ["pas", "quetes", 0, "Pas et quêtes du jour"]
];
const CAUSES = {
  nuit: {
    nom: "Nuits notées",
    pas: 0.25,
    dit: s => [`Nuit de ${heuresTxt(s)} ou plus`, "Nuit plus courte"],
    phrase: s => `après une nuit de ${heuresTxt(s)} ou plus`
  },
  pas: {
    nom: "Jours avec des pas",
    pas: 500,
    dit: s => [`${NF.format(s)} pas ou plus`, "Moins de pas"],
    phrase: s => `les jours à ${NF.format(s)} pas ou plus`
  },
  seance: { nom: "Jours de séance", dit: () => ["Avec séance", "Sans séance"], phrase: () => "les jours de séance" }
};
const EFFETS = {
  quetes: {
    nom: "Jours de quêtes",
    dit: v => NF.format(v * 100) + " %",
    quoi: "des quêtes faites",
    phrase: (a, b) => `tu fais ${NF.format(a * 100)} % de tes quêtes, contre ${NF.format(b * 100)} %`
  },
  shugyo: {
    nom: "Jours de Shugyo",
    dit: v => N1.format(v) + " sur 6",
    quoi: "engagements tenus",
    phrase: (a, b) => `tu tiens ${N1.format(a)} engagements sur 6, contre ${N1.format(b)}`
  },
  depenses: {
    nom: "Jours de dépenses",
    dit: v => eur(v),
    quoi: "par jour, hors charges fixes",
    phrase: (a, b) => `tu dépenses ${eur(a)} par jour, contre ${eur(b)}`
  },
  seance: {
    nom: "Jours de séance",
    dit: v => NF.format(v * 100) + " %",
    quoi: "des jours avec séance",
    phrase: (a, b) => `tu t'entraînes ${NF.format(a * 100)} % des jours, contre ${NF.format(b * 100)} %`
  },
  echecs: {
    nom: "Jours d'échecs",
    dit: v => N1.format(v),
    quoi: "exercices par jour",
    phrase: (a, b) => `tu fais ${N1.format(a)} exercices d'échecs par jour, contre ${N1.format(b)}`
  },
  nuit: {
    nom: "Nuits notées",
    dit: v => heuresTxt(v),
    quoi: "de sommeil",
    phrase: (a, b) => `tu dors ${heuresTxt(a)} la nuit suivante, contre ${heuresTxt(b)}`
  }
};
/* Les valeurs de chaque jour, jusqu'à hier. Un jour vide compte zéro seulement dans une semaine où quelque chose est noté : une semaine sans rien est une semaine sans saisie. */
function seriesJours() {
  const T = jour(),
    J = Array.from({ length: LIEN.jours }, (_, i) => plus(T, i - LIEN.jours)),
    vif = k => {
      const x = D(k);
      return x?.direct ? x.o : null;
    },
    X = { nuit: {}, pas: {}, seance: {}, quetes: {}, shugyo: {}, depenses: {}, echecs: {} },
    sem = {};
  for (const d of J) sem[d] = semISO(P(d));
  const semaines = (k, v) => {
    const S = {};
    for (const d of J) {
      const x = v(d);
      if (x === null) continue;
      (S[sem[d]] ||= []).push([d, x]);
    }
    for (const L of Object.values(S)) if (L.some(x => x[1] > 0)) for (const [d, x] of L) X[k][d] = x;
  };
  const h = vif("hub"),
    t = vif("train"),
    f = vif("fin"),
    c = vif("chess"),
    q = vif("quetes");
  if (h) {
    for (const d of [...J, T]) {
      if (h.sleep?.[d] > 0) X.nuit[d] = +h.sleep[d];
      if (d < T && h.pas?.[d] > 0) X.pas[d] = +h.pas[d];
    }
    if (h.sg?.booted !== undefined)
      semaines("shugyo", d =>
        d < (h.sg.start || "9") || ecart(h.sg.start, d) > 99 ? null : (h.sg.d?.[d]?.c || []).filter(Boolean).length
      );
  }
  if (t) {
    const A = new Set((t.archive || []).map(a => a.date)),
      un = [...A].sort()[0];
    if (un) for (const d of J) if (d >= un) X.seance[d] = A.has(d) ? 1 : 0;
  }
  if (f) {
    const L = depensesCourantes(f)(J[0], J.at(-1)),
      S = {},
      un = f.tx.reduce((a, t) => (t.date < a ? t.date : a), T);
    for (const t of L) S[t.date] = (S[t.date] || 0) + (+t.amount || 0);
    semaines("depenses", d => (d < un ? null : S[d] || 0));
  }
  if (c) {
    const un = Object.keys(c.jours || {}).sort()[0];
    if (un) semaines("echecs", d => (d < un ? null : +c.jours[d] || 0));
  }
  if (q) {
    const W = {};
    for (const w of q.history || [])
      if (Array.isArray(w.days) && w.nd > 0) W[w.weekId] = w.days.map(n => Math.min(1, n / w.nd));
    const w = q.week,
      L = (w?.dailies || []).filter(d => !d.paused);
    if (L.length) W[w.weekId] = [0, 1, 2, 3, 4, 5, 6].map(i => L.filter(d => d.days?.[i] === true).length / L.length);
    semaines("quetes", d => W[sem[d]]?.[wd(P(d))] ?? null);
  }
  return X;
}
const moyenne = L => L.reduce((a, b) => a + b, 0) / L.length;
/* Toujours les mêmes tirages : le résultat ne change pas d'une ouverture à l'autre. */
const hasard = g => () => {
  g = (g + 0x6d2b79f5) | 0;
  let t = Math.imul(g ^ (g >>> 15), 1 | g);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/* L : [jour, dans le premier groupe, valeur]. Rend la part des mélanges au moins aussi éloignés que la réalité. */
function partDuHasard(L) {
  const B = {},
    T = jour();
  for (const x of L) (B[Math.floor((ecart(x[0], T) - 1) / 14) + (wd(P(x[0])) > 4 ? "w" : "s")] ||= []).push(x);
  const G = Object.values(B).map(L => ({
    v: L.map(x => x[2]),
    k: L.filter(x => x[1]).length,
    s: L.reduce((a, x) => a + (x[1] ? x[2] : 0), 0)
  }));
  /* Dans chaque bloc, la somme attendue du premier groupe si le hasard décidait. */
  const libres = G.filter(g => g.k && g.k < g.v.length),
    ecartVrai = libres.reduce((a, g) => a + g.s - g.k * moyenne(g.v), 0),
    al = hasard(20260101);
  if (!libres.length) return { p: 1, sens: 0 };
  let n = 0;
  for (let i = 0; i < LIEN.tirages; i++) {
    let e = 0;
    for (const g of libres) {
      const v = g.v;
      let s = 0;
      for (let j = 0; j < g.k; j++) {
        const r = j + Math.floor(al() * (v.length - j)),
          x = v[r];
        v[r] = v[j];
        v[j] = x;
        s += x;
      }
      e += s - g.k * moyenne(v);
    }
    if (Math.abs(e) >= Math.abs(ecartVrai) - 1e-9) n++;
  }
  return { p: (n + 1) / (LIEN.tirages + 1), sens: Math.sign(ecartVrai) };
}
let liensLus = null;
function liensDonnees() {
  const cle = [jour(), ...["hub", "quetes", "train", "fin", "chess"].map(lireVivant)];
  if (liensLus && cle.every((x, i) => x === liensLus.cle[i])) return liensLus; // rien n'a changé
  const X = seriesJours(),
    R = [],
    attente = [];
  for (const [x, y, plusTard, titre] of PAIRES) {
    const L = Object.keys(X[x])
      .map(d => [d, X[x][d], X[y][plusTard ? plus(d, 1) : d]])
      .filter(l => l[2] !== undefined && l[0] < jour());
    let seuil = 0.5;
    if (CAUSES[x].pas && L.length) {
      const V = L.map(l => l[1]).sort((a, b) => a - b),
        pas = CAUSES[x].pas,
        m = Math.round(V[V.length >> 1] / pas) * pas,
        petit = s => Math.min(L.filter(l => l[1] >= s).length, L.filter(l => l[1] < s).length);
      seuil = [m, m + pas, m - pas].sort((a, b) => petit(b) - petit(a))[0];
    } // une valeur ronde, au plus près du milieu
    const A = L.filter(l => l[1] >= seuil),
      B = L.filter(l => l[1] < seuil),
      n = Math.min(A.length, B.length),
      o = { x, y, titre, seuil, na: A.length, nb: B.length };
    if (n < LIEN.min) {
      attente.push({ ...o, manque: LIEN.min - n });
      continue;
    }
    const a = moyenne(A.map(l => l[2])),
      b = moyenne(B.map(l => l[2]));
    R.push({ ...o, a, b, ...partDuHasard(L.map(l => [l[0], l[1] >= seuil, l[2]])) });
  }
  /* Net : le hasard ferait aussi bien moins d'une fois sur vingt, toutes questions comprises. Et la différence affichée va dans le même sens que celle qui est calculée à période égale. */
  for (const r of R) {
    const va = r.a !== r.b && Math.sign(r.a - r.b) === r.sens;
    r.etat = va && r.p * R.length < 0.05 ? "net" : va && r.p < 0.05 ? "piste" : "rien";
  }
  R.sort((a, b) => a.p - b.p);
  return (liensLus = {
    cle,
    R,
    attente,
    comptes: Object.fromEntries(
      Object.entries({ ...CAUSES, ...EFFETS }).map(([k, c]) => [
        k,
        k === "seance" ? Object.values(X.seance).filter(Boolean).length : Object.keys(X[k]).length
      ])
    )
  });
}
const lienDit = r => `${majus(CAUSES[r.x].phrase(r.seuil))}, ${EFFETS[r.y].phrase(r.a, r.b)} sinon`,
  verdictLien = r =>
    r.etat === "net"
      ? "Différence nette."
      : r.etat === "piste"
        ? "Une piste, à confirmer avec plus de jours."
        : "Pas de différence nette : le hasard peut l'expliquer.";
const CAUSE_NON = "Un lien ne prouve pas une cause.";
function liensDits(x, y) {
  const { R, attente } = liensDonnees();
  if (x) {
    const r = R.find(r => r.x === x && r.y === y),
      a = attente.find(r => r.x === x && r.y === y);
    if (r)
      return (
        `${lienDit(r)}. ${verdictLien(r)} Compté sur ${r.na} jours contre ${r.nb}.` +
        (r.etat === "rien" ? "" : " " + CAUSE_NON)
      );
    if (a)
      return `Pas encore assez de jours pour le dire : il en faut ${LIEN.min} de chaque côté, j'en ai ${a.na} et ${a.nb}.`;
  }
  const N = R.filter(r => r.etat === "net"),
    Q = R.filter(r => r.etat === "piste");
  if (!R.length)
    return `Pas encore assez de jours notés pour comparer. Il en faut au moins ${LIEN.min} de chaque côté, par exemple ${LIEN.min} nuits longues et ${LIEN.min} nuits courtes.`;
  return N.length || Q.length
    ? [
        ...N.map(r => `- ${lienDit(r)}. Différence nette.`),
        ...Q.map(r => `- ${lienDit(r)}. Une piste, à confirmer.`)
      ].join("\n") + `\n${CAUSE_NON}`
    : `Aucune différence nette pour l'instant, sur ${pl(R.length, "comparaison")}.`;
}
function ouvrirLiens() {
  const { R, attente, comptes } = liensDonnees(),
    barre = (nom, v, r, fort) =>
      `<div class="lb${fort ? " fort" : ""}"><span>${esc(nom)}</span><i><u style="width:${Math.max(1.5, (v / (Math.max(r.a, r.b) || 1)) * 100)}%"></u></i><b>${esc(EFFETS[r.y].dit(v))}</b></div>`;
  const carte = r => {
    const [a, b] = CAUSES[r.x].dit(r.seuil);
    return `<section class="li"><h3>${esc(r.titre)}</h3><p class="petit mut">${esc(majus(EFFETS[r.y].quoi))}</p>${barre(`${a} (${pl(r.na, "jour")})`, r.a, r, true)}${barre(`${b} (${pl(r.nb, "jour")})`, r.b, r)}<p class="petit v-${r.etat}">${esc(verdictLien(r))}</p></section>`;
  };
  const vus = R.filter(r => r.etat !== "rien"),
    non = R.filter(r => r.etat === "rien");
  $("#li-corps").innerHTML =
    (R.length
      ? vus.length
        ? vus.map(carte).join("")
        : `<p>Aucune différence nette pour l'instant, sur ${pl(R.length, "comparaison")}. C'est aussi une réponse : rien ne dit que l'un change l'autre.</p>`
      : `<p>Pas encore assez de jours notés. Il en faut au moins ${LIEN.min} de chaque côté : par exemple ${LIEN.min} nuits longues et ${LIEN.min} nuits courtes. Compte plusieurs semaines.</p>`) +
    (non.length
      ? `<details><summary>Sans différence nette (${non.length})</summary><div class="lis">${non.map(carte).join("")}</div></details>`
      : "") +
    (attente.length
      ? `<details${R.length ? "" : " open"}><summary>Pas encore assez de jours (${attente.length})</summary><div><ul class="bilan">${attente.map(r => `<li><span>${esc(r.titre)}</span><b>encore ${pl(r.manque, "jour")}</b></li>`).join("")}</ul><p class="petit mut">Noté sur six mois : ${Object.entries(
          {
            nuit: "nuits",
            pas: "jours avec des pas",
            seance: "séances",
            quetes: "jours de quêtes",
            shugyo: "jours de Shugyo",
            depenses: "jours de dépenses",
            echecs: "jours d'échecs"
          }
        )
          .map(([k, n]) => `${comptes[k]} ${n}`)
          .join(", ")}.</p></div></details>`
      : "") +
    `<p class="petit mut">${CAUSE_NON} Une bonne nuit et une bonne journée peuvent venir toutes les deux d'un jour calme.</p><details><summary>Comment c'est calculé</summary><p class="petit">Je prends les six derniers mois, sans aujourd'hui, et je coupe les jours en deux groupes au plus près du milieu. Je mélange ensuite les jours ${NF.format(LIEN.tirages)} fois, dans la même quinzaine, semaine et week-end à part. « Différence nette » : le hasard ferait aussi bien moins d'une fois sur vingt, en tenant compte du nombre de comparaisons. « Piste » : moins d'une fois sur vingt pour celle-ci seule.</p></details>`;
  if (!$("#li").open) $("#li").showModal();
  $("#li").scrollTop = 0;
}
