"use strict";
/* ============ Recherche partout : un seul champ pour tout ce qui est noté dans Jarvis ============ */
/* Un résultat : t (titre), s (détail), va (ce qui l'ouvre). On compare au début des mots, sans accents ni pluriel ; la date et le genre (« note », « recette ») comptent aussi, mais jamais seuls. */
const VIDES = new Set(
  "de du des d la le les l un une et a au aux en ou mon ma mes avec pour dans sur que qui".split(" ")
);
const motsDe = s =>
    sansAcc(s)
      .replace(/(\d)[.,](\d)/g, "$1v$2")
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  motsCherches = q => {
    const L = motsDe(q),
      U = L.filter(m => !VIDES.has(m));
    return [...new Set((U.length ? U : L).map(racine))].filter(m => m.length > 1 || /\d/.test(m));
  };
const jma = d =>
    P(d).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: d.slice(0, 4) === jour().slice(0, 4) ? undefined : "numeric"
    }),
  dateEnMots = d =>
    d ? P(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
function extrait(texte, M) {
  const t = String(texte || "")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < 90) return t;
  const s = [...t].map(c => sansAcc(c)[0] || " ").join(""),
    i = Math.max(
      0,
      (Math.min(
        ...M.map(m => {
          const j = s.search(new RegExp("\\b" + m));
          return j < 0 ? 1e9 : j;
        }).concat(1e9)
      ) %
        1e9) -
        30
    );
  return (i ? "…" + t.slice(i).replace(/^\S*\s/, "") : t).slice(0, 88).replace(/\s\S*$/, "") + "…";
}
/* 0 : non. 3 : le titre commence par la recherche. 2 : tout est dans le titre. 1 : le reste. */
function accord(M, x, genre) {
  const T = motsDe(x.t),
    C = motsDe(x.c || ""),
    A = motsDe(genre + " " + dateEnMots(x.d)),
    a = L => m => L.some(w => w.startsWith(m));
  let titre = 0,
    texte = 0;
  for (const m of M)
    if (a(T)(m)) {
      titre++;
      texte++;
    } else if (a(C)(m)) texte++;
    else if (!a(A)(m)) return 0;
  return !texte ? 0 : titre === M.length ? (T[0]?.startsWith(M[0]) ? 3 : 2) : 1;
}
/* Tout ce qu'on peut trouver, par genre. */
async function fonds() {
  const T = jour(),
    vif = k => {
      const x = D(k);
      return x?.direct && ouvrable(k) ? x.o : null;
    },
    G = [],
    g = (nom, genre, L) => L.length && G.push({ nom, genre, L }),
    va =
      (k, e, fn, ...a) =>
      () => {
        ouvrir(k, e);
        if (fn) agir(k, fn, ...a).catch(x => avis(x.message));
      };
  const h = vif("hub");
  if (h) {
    g(
      "Programme",
      "rendez-vous evenement agenda",
      (h.ev || [])
        .map(e => {
          const d = prochaine(e, T),
            quand = majus(e.rep != null ? repDit(e) : jma(d));
          return {
            t: e.t,
            d,
            r: ["ev", String(e.id)],
            s: quand + (e.time ? " à " + e.time : ""),
            va: va("hub", "w", "voirEvenement", e.id, d),
            o: d >= T ? ecart(T, d) : 1e4 + ecart(d, T)
          };
        })
        .sort((a, b) => a.o - b.o)
    );
    g(
      "Notes",
      "note",
      (h.notes || [])
        .filter(n => n.t || n.b)
        .map(n => ({
          t: n.t || "Sans titre",
          c: n.b,
          corps: 1,
          r: ["note", String(n.id)],
          va: va("hub", "n", "voirNote", n.id)
        }))
    );
    g(
      "Une ligne par jour",
      "ligne jour",
      Object.entries(h.line || {})
        .filter(([, v]) => String(v || "").trim())
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .map(([d, v]) => ({ t: String(v), d, s: majus(jma(d)), va: va("hub", "o", "voirJour", d) }))
    );
    g("Objectifs et priorités", "objectif priorite", [
      ...(h.pri || [])
        .map((p, i) => ({
          t: p?.t,
          r: ["pri", String(i)],
          s: p?.x ? "Priorité, faite" : "Priorité",
          va: va("hub", "o")
        }))
        .filter(p => p.t),
      ...(h.goals || []).map((x, i) => ({
        t: x.t,
        r: ["but", String(i)],
        s: x.x ? "Objectif atteint" : "Objectif de l'année",
        va: va("hub", "y")
      }))
    ]);
  }
  g(
    "À faire",
    "tache a faire",
    liste("tache").map(t => ({
      t: t.t,
      d: t.ech,
      r: ["t", t.id],
      s: t.f ? "Fait" : t.ech ? "Pour le " + jma(t.ech) : "",
      va: () => {
        aller("accueil");
        const a = $("#c-taches");
        a.querySelector("details").open = true;
        a.scrollIntoView({ block: "start" });
      }
    }))
  );
  const f = vif("fin");
  if (f) {
    const C = new Map(f.cats.map(c => [c.id, c.name]));
    g(
      "Opérations",
      "operation depense paiement",
      f.tx
        .slice()
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .map(t => ({
          t: t.label || C.get(t.cat) || "Sans libellé",
          c: (C.get(t.cat) || "") + " " + N2.format(+t.amount || 0),
          d: t.date,
          r: ["op", String(t.id)],
          v: +t.amount || 0,
          s: `${euros(+t.amount || 0)}, ${jma(t.date)}, ${C.get(t.cat) || "?"}`,
          va: va("fin", "journal", "chercher", t.label || "", t.date.slice(0, 7))
        }))
    );
  }
  const s = vif("train");
  if (s) {
    const A = (s.archive || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
      E = new Map();
    A.forEach(a =>
      (a.detail || []).forEach(d => {
        const k = d.name.toLowerCase().trim(),
          e = E.get(k);
        e ? e.n++ : E.set(k, { nom: d.name, n: 1, d: a.date });
      })
    );
    g(
      "Exercices",
      "exercice",
      [...E.values()].map(e => ({
        t: e.nom,
        s: `${pl(e.n, "séance")}, la dernière le ${jma(e.d)}`,
        va: va("train", "progression", "voirExercice", e.nom)
      }))
    );
    g(
      "Séances",
      "seance entrainement",
      A.map(a => ({
        t: a.name,
        d: a.date,
        s: majus(jma(a.date)) + (a.durationMin ? `, ${a.durationMin} min` : ""),
        va: va("train", "history", "voirSeance", a.id)
      }))
    );
  }
  if (ouvrable("courses"))
    try {
      const c = await agir("courses", "aChercher");
      g(
        "Recettes",
        "recette plat repas",
        c.plats.map(p => ({
          t: p.nom,
          c: p.avec.join(", "),
          s: p.temps,
          avec: p.avec,
          va: va("courses", "recettes", "recette", p.id)
        }))
      );
      g(
        "Liste de courses",
        "article courses",
        c.articles.map(a => ({
          t: a.nom,
          r: ["art", a.id],
          s: a.pris ? "Pris cette semaine" : "À prendre cette semaine",
          va: va("courses", "courses", "voirArticle", a.id)
        }))
      );
    } catch {}
  const q = vif("quetes");
  if (q)
    g(
      "Quêtes",
      "quete",
      [
        [q.week?.dailies, "Quête du jour"],
        [q.week?.weeklies, "Quête de la semaine"],
        [q.monthly, "Quête du mois"],
        [q.boss, "Boss"]
      ].flatMap(([L, s]) =>
        (L || []).map(x => ({
          t: x.label,
          s: s + (x.status === "accompli" ? ", accompli" : x.paused ? ", en pause" : ""),
          va: va("quetes", "week")
        }))
      )
    );
  g(
    "Ce que je retiens",
    "memoire",
    liste("memoire").map(m => ({ t: m.t, s: "Mémoire de Cortex", va: () => ouvrir("reglages", "jarvis") }))
  );
  g(
    "Écrans",
    "ecran ouvrir",
    [
      ["Revue du dimanche", "Accueil", () => ouvrirRevue()],
      ["Bilan de la semaine", "Accueil", ouvrirBilan],
      ["Bilan du mois", "Accueil", () => ouvrirBilanMois()],
      ["Bilan de l'année", "Accueil", () => ouvrirBilanAnnee()],
      ["Liens entre mes données", "Accueil", () => ouvrirLiens()],
      ["Je peux me l'offrir ?", "Argent", () => ouvrirAchat()],
      ...DOMS.filter(k => ouvrable(k)).flatMap(k => [
        ...Object.entries(EC[k])
          .filter(([e]) => !(k === "hub" && e === "q"))
          .map(([e, t]) => [t, APPS[k].n, va(k, e)]),
        ...Object.entries(FENETRES[k] || {}).map(([e, x]) => [x[1], APPS[k].n, va(k, e)])
      ]),
      ...Object.entries(SECTIONS).map(([k, x]) => [x[0], "Réglages", () => ouvrir("reglages", k), x[1]])
    ].map(([t, s, va, c]) => ({ t, s, c, va }))
  );
  return G;
}
/* Rend les genres qui ont des résultats, le plus proche d'abord. */
function trouverPartout(q, G) {
  const M = motsCherches(q);
  if (!M.length) return [];
  return G.map((g, i) => {
    const L = g.L.map((x, j) => ({ ...x, n: accord(M, x, g.genre), j }))
      .filter(x => x.n)
      .sort((a, b) => b.n - a.n || a.j - b.j);
    for (const x of L)
      if (x.corps) x.s = extrait(x.c, M);
      else if (x.avec && x.n === 1)
        x.s =
          "Avec " +
          x.avec
            .filter(a => M.some(m => motsDe(a).some(w => w.startsWith(m))))
            .join(", ")
            .toLowerCase();
    return { nom: g.nom, L, n: L[0]?.n || 0, i };
  })
    .filter(g => g.L.length)
    .sort((a, b) => b.n - a.n || a.i - b.i);
}

/* ---- La fenêtre ---- */
let trouves = [],
  fondsLus = null,
  ouverts = new Set(),
  motRe = "";
function peindreRecherche() {
  const q = $("#re-q").value.trim(),
    z = $("#re-r");
  trouves = fondsLus && motsCherches(q).length ? trouverPartout(q, fondsLus) : [];
  const n = trouves.reduce((a, g) => a + g.L.length, 0);
  z.innerHTML = !motsCherches(q).length
    ? '<p class="mut">Notes, rendez-vous, opérations, recettes, séances, quêtes, écrans et réglages. Tout reste sur ton appareil.</p>'
    : !fondsLus
      ? '<p class="mut">Je cherche…</p>'
      : !n
        ? `<p>Rien pour « ${esc(q)} ». Essaie un seul mot, ou le début du mot.</p>`
        : `<p class="mut petit" role="status">${pl(n, "résultat")}.${motRe ? " " + esc(motRe) : ""}</p>` +
          trouves
            .map((g, k) => {
              const tout = ouverts.has(g.nom) ? 60 : 4;
              return `<section><h3>${esc(g.nom)}</h3><ul>${g.L.slice(0, tout)
                .map(
                  (x, j) =>
                    `<li><button type="button" data-va="${k}:${j}"><b>${esc(x.t.length > 110 ? x.t.slice(0, 108).replace(/\s\S*$/, "") + "…" : x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ""}</button></li>`
                )
                .join(
                  ""
                )}</ul>${g.L.length > tout ? (tout === 4 ? `<button type="button" class="lien" data-plus="${esc(g.nom)}">${g.L.length === 5 ? "Voir l'autre" : `Voir les ${g.L.length - 4} autres`}</button>` : `<p class="petit mut">Et ${g.L.length - 60} de plus : précise ta recherche.</p>`) : ""}</section>`;
            })
            .join("");
}
async function ouvrirRecherche(q = "", mot = "") {
  motRe = mot;
  ouverts = new Set();
  fondsLus = null;
  $("#re-q").value = q;
  if (!$("#re").open) $("#re").showModal();
  peindreRecherche();
  $("#re").scrollTop = 0;
  if (!q) $("#re-q").focus();
  const G = await fonds();
  fondsLus = G;
  peindreRecherche();
}
$("#re-q").addEventListener("input", () => {
  ouverts = new Set();
  peindreRecherche();
});
$("#f-re").addEventListener("submit", e => {
  e.preventDefault();
  $("#re-q").blur();
});
$("#re-r").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.plus) {
    ouverts.add(b.dataset.plus);
    peindreRecherche();
    return;
  }
  const [g, j] = (b.dataset.va || "").split(":"),
    x = trouves[g]?.L[j];
  if (!x) return;
  $("#re").close();
  if (!large.matches) parler(false);
  x.va();
});
/* La même recherche, en quelques lignes. */
const rechercheDite = (q, R) => {
  const n = R.reduce((a, g) => a + g.L.length, 0);
  return n
    ? `${pl(n, "résultat")} pour « ${q} » :\n` +
        R.slice(0, 4)
          .flatMap(g => g.L.slice(0, 2).map(x => `- ${g.nom} : ${x.t}${x.s ? ` (${x.s})` : ""}`))
          .slice(0, 6)
          .join("\n")
    : `Je n'ai rien trouvé pour « ${q} ».`;
};
