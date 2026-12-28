"use strict";
/* ============ Décider : quoi faire maintenant, combien dépenser, quoi corriger ============ */
/* Tout se calcule sur les données des applis. Rien n'est inventé : ce qui n'est pas noté est dit « pas noté ». */

/* ---- Argent : ce qu'on peut dépenser par jour ---- */
const arr = v => Math.round(v * 100) / 100;
const proche = (a, b) => Math.abs(a - b) <= Math.max(1, a * 0.025);
/* La catégorie des courses, d'après son nom. */
const catCourses = () => {
  const L = (D("fin")?.o.cats || []).filter(c => !/revenu|epargne/.test(c.group || "pro"));
  for (const m of ["courses alimentaires", "courses", "aliment", "supermarche"]) {
    const c = L.find(c => sansAcc(c.name).includes(m));
    if (c) return c;
  }
  return null;
};
const depensesCourses = (du, au) => {
  const c = catCourses();
  if (!c) return null;
  const L = D("fin").o.tx.filter(t => t.cat === c.id && t.date >= du && t.date <= au);
  return { categorie: c.name, n: L.length, total: arr(L.reduce((a, t) => a + (+t.amount || 0), 0)) };
};
const moisAvant = (m, n) => {
  const [a, b] = m.split("-").map(Number),
    d = new Date(a, b - 1 - n, 1);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1);
};
/* Revenus du mois, moins ce qui est dépensé ou épargné, moins les charges fixes pas encore passées, divisé par les jours qui restent.
   Revenus : ceux du mois s'ils sont arrivés (80 % au moins de la moyenne des trois derniers mois), sinon cette moyenne.
   Charge fixe : même catégorie et même montant, à 2,5 % près, les deux mois d'avant. */
function aDepenser() {
  const s = D("fin");
  if (!s?.direct) return null;
  const o = s.o,
    T = jour(),
    mk = T.slice(0, 7),
    G = new Map(o.cats.map(c => [c.id, c.group || "pro"])),
    g = t => G.get(t.cat) || "pro",
    v = t => +t.amount || 0;
  const du = m => o.tx.filter(t => t.date.startsWith(m)),
    som = (L, f) => arr(L.filter(f).reduce((a, t) => a + v(t), 0)),
    rev = t => g(t) === "revenu",
    epa = t => g(t) === "epargne",
    dep = t => !rev(t) && !epa(t);
  const la = du(mk),
    m1 = du(moisAvant(mk, 1)),
    m2 = du(moisAvant(mk, 2)),
    R = [1, 2, 3].map(n => som(du(moisAvant(mk, n)), rev)).filter(x => x > 0),
    attendu = R.length ? arr(R.reduce((a, x) => a + x, 0) / R.length) : 0,
    recu = som(la, rev);
  const revenus = recu >= attendu * 0.8 ? recu : attendu;
  if (!(revenus > 0)) return null;
  const vues = [],
    venir = m1.filter(t => {
      const x = v(t);
      if (!(x > 0) || rev(t)) return false;
      const meme = y => y.cat === t.cat && proche(v(y), x);
      if (!m2.some(meme) || la.some(meme) || vues.some(meme)) return false;
      vues.push(t);
      return true;
    });
  const depense = som(la, dep),
    epargne = som(la, epa),
    charges = som(venir, dep),
    epargneVenir = som(venir, epa),
    reste = arr(revenus - depense - epargne - charges - epargneVenir),
    jours = ecart(T, plus(moisAvant(mk, -1) + "-01", -1)) + 1;
  const but = ((+o.settings?.goalPct || 0) / 100) * revenus,
    manque = Math.max(0, arr(but - epargne - epargneVenir));
  return {
    revenus,
    estime: revenus !== recu,
    recu,
    depense,
    epargne: arr(epargne + epargneVenir),
    charges,
    reste,
    jours,
    par_jour: arr(reste / jours),
    objectif_pct: +o.settings?.goalPct || 0,
    a_epargner: manque,
    par_jour_objectif: manque > 0 ? arr((reste - manque) / jours) : null,
    fin: plus(T, jours - 1)
  };
}
/* Les dépenses hors charges fixes entre deux dates. Charge fixe : même catégorie et même montant le mois d'avant ou d'après (loyer, abonnement). */
function depensesCourantes(o) {
  const G = new Map(o.cats.map(c => [c.id, c.group || "pro"])),
    M = o.tx.reduce((m, t) => ((m[t.cat + t.date.slice(0, 7)] ||= []).push(+t.amount || 0), m), {}),
    fixe = t =>
      [1, -1].some(n => (M[t.cat + moisAvant(t.date.slice(0, 7), n)] || []).some(v => proche(v, +t.amount || 0)));
  return (du, au) =>
    o.tx.filter(t => t.date >= du && t.date <= au && !/revenu|epargne/.test(G.get(t.cat) || "pro") && !fixe(t));
}
const calculDit = a =>
  `${eur(a.revenus)} de revenus${a.estime ? " attendus" : ""} − ${eur(a.depense)} dépensés${a.epargne ? ` − ${eur(a.epargne)} d'épargne` : ""}${a.charges ? ` − ${eur(a.charges)} de charges à venir` : ""} = ${eur(a.reste)}, pour ${pl(a.jours, "jour")}`;

/* ---- Maintenant ---- */
const PLUS_TARD = "jarvis-plus-tard";
let tard = {};
try {
  tard = JSON.parse(localStorage.getItem(PLUS_TARD)) || {};
} catch {}
/* Deux heures par défaut ; sinon jusqu'à une heure précise. 0 : tout de suite. */
const remettrePlusTard = (cle, jusqua = Date.now() + 72e5) => {
  const n = Date.now();
  tard = Object.fromEntries(Object.entries(tard).filter(([, t]) => t > n));
  if (jusqua) tard[cle] = jusqua;
  else delete tard[cle];
  try {
    localStorage.setItem(PLUS_TARD, JSON.stringify(tard));
  } catch {}
};
const demainMatin = () => {
  const d = P(plus(jour(), 1));
  d.setHours(5);
  return +d;
};
const minutes = t => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  },
  dans = n => (n < 60 ? n + " min" : Math.floor(n / 60) + " h" + (n % 60 ? " " + pad(n % 60) : ""));
const quandMoment = h => (h < 12 ? "matin" : h < 14 ? "midi" : h < 18 ? "aprem" : "soir");
/* Ce qu'il y a à faire, le plus pressé d'abord : { cle, t, d (détail), b (bouton), a (ce que fait le bouton) }. */
function aFaireMaintenant(ici = new Date()) {
  const X = Object.fromEntries(
      DOMS.map(k => {
        const x = calc(k);
        return [k, x?.source === "en direct" ? x : null];
      })
    ),
    h = ici.getHours() + ici.getMinutes() / 60,
    n = Math.floor(h * 60),
    T = jour(ici),
    j = wd(ici),
    L = [];
  const p = (cle, force, t, d, b, a) => {
    if (!(tard[cle] > Date.now())) L.push({ cle, force, t, d, b, a });
  };
  if (X.train?.en_cours)
    p("encours", 1000, "Séance en cours", "Tes séries sont gardées.", "Reprendre", "ouvre=train:train");
  if (X.hub) {
    const x = X.hub;
    for (const e of x.aujourdhui) {
      if (e.fait) continue;
      const f = "fait=e:" + e.id;
      if (!e.heure) p("e" + e.id, h < 18 ? 350 : 540, e.titre, "Prévu aujourd'hui", "Fait", f);
      else {
        const m = minutes(e.heure) - n;
        if (m > 60) p("e" + e.id, 300 - m / 100, e.titre, `à ${e.heure}, dans ${dans(m)}`, "Fait", f);
        else if (m > 0) p("e" + e.id, 900 - m, e.titre, `à ${e.heure}, dans ${dans(m)}`, "Fait", f);
        else if (m > -e.duree_min) p("e" + e.id, 899, e.titre, "depuis " + e.heure, "Fait", f);
        else p("e" + e.id, 380, e.titre, "prévu à " + e.heure, "Fait", f);
      }
    }
    const o = lireVivant("hub"),
      nuits = [1, 2, 3, 4, 5, 6, 7].some(i => o.sleep?.[plus(T, -i)]);
    if (h >= 5 && h < 12 && nuits && !o.sleep?.[T])
      p("nuit", 700, "Ta nuit", "Combien d'heures as-tu dormi ?", "Noter", "noter=J'ai dormi ");
    if (x.priorites[0])
      p(
        "pri" + x.priorites[0].texte,
        h < 18 ? 600 : 545,
        x.priorites[0].texte,
        "Priorité du jour",
        "Fait",
        "fait=pri:" + x.priorites[0].rang
      );
    else if (h >= 5 && h < 12)
      p(
        "choix",
        500,
        "Ta priorité du jour",
        "Une seule chose qui compte, à finir aujourd'hui.",
        "Choisir",
        "noter=Ma priorité : "
      );
    if (h >= 20 && x.shugyo.jour && x.shugyo.jour <= 100 && x.shugyo.engagements_tenus < 6)
      p("shugyo", 535, "Shugyo", `${x.shugyo.engagements_tenus} engagements tenus sur 6`, "Ouvrir", "ouvre=hub:s");
  }
  if (X.train) {
    const x = X.train,
      s = x.restantes[0],
      reste = x.objectif_semaine - x.seances_semaine;
    if (h >= 5 && h < 11 && x.poids && x.poids.le !== T && ecart(x.poids.le, T) <= 21)
      p(
        "poids",
        690,
        "Pesée du matin",
        `Dernière : ${N1.format(x.poids.derniere_pesee_kg)} kg, ${court(x.poids.le)}`,
        "Noter",
        "noter=Je pèse "
      );
    if (!x.en_cours && s && reste > 0 && x.derniere?.date !== T && h >= 8 && h < 21.5)
      p(
        "seance",
        reste >= 7 - j ? 630 : 450,
        s.nom,
        reste >= 7 - j
          ? `Il reste ${pl(reste, "séance")} et ${pl(7 - j, "jour")} cette semaine`
          : `${s.bloc || pl(s.exercices.length, "exercice")}, ${x.seances_semaine} séance${x.seances_semaine > 1 ? "s" : ""} sur ${x.objectif_semaine} cette semaine`,
        "Commencer",
        "seance=" + s.id
      );
  }
  if (X.quetes && !X.quetes.semaine_cloturee_a_faire) {
    const Q = X.quetes.quotidiennes.filter(q => !q.faite),
      m = quandMoment(h),
      rangM = { matin: 0, midi: 1, aprem: 2, soir: 3 };
    Q.forEach((q, i) =>
      p(
        "q" + q.id,
        (q.moment === m ? 650 : q.moment && rangM[q.moment] > rangM[m] ? 220 : h >= 18 ? 550 : 400) - i,
        q.nom,
        `Quête, ${q.xp} XP${q.auto ? ", " + autoOu(q.auto) : ""}`,
        "Fait",
        "fait=q:" + q.id
      )
    );
  }
  for (const t of liste("tache").filter(t => !t.f))
    if (t.ech && t.ech <= T)
      p(t.id, 640, t.t, t.ech < T ? "En retard, " + long(t.ech) : "Pour aujourd'hui", "Fait", "fait=t:" + t.id);
    else p(t.id, 200, t.t, t.ech ? "Pour " + long(t.ech) : "À faire", "Fait", "fait=t:" + t.id);
  if (X.courses) {
    const x = X.courses,
      r = x.repas_aujourdhui;
    if (r && h >= 11 && h < 13.5) p("midi", 580, r.midi, "À midi", "Voir la recette", "recette=" + r.midi);
    if (r && h >= 17 && h < 20) p("soir", 585, r.soir, "Ce soir", "Voir la recette", "recette=" + r.soir);
    if (j === 5 && h < 20 && x.articles_a_prendre)
      p(
        "courses",
        620,
        "Courses de la semaine",
        `${pl(x.articles_a_prendre, "article")}, environ ${eur(x.total_semaine)}`,
        "Ouvrir la liste",
        "ouvre=courses:courses"
      );
  }
  if (X.chess?.problemes_resolus && h >= 12 && X.chess.problemes_du_jour < 10)
    p(
      "echecs",
      250,
      "Problèmes d'échecs",
      `${X.chess.problemes_du_jour} sur 10 aujourd'hui`,
      "Résoudre",
      "ouvre=chess:tactique"
    );
  if (j === 6 && h >= 17 && reg().bilan !== semISO(ici))
    p(
      "bilan",
      610,
      "Bilan de la semaine",
      "Quêtes, séances, sommeil, dépenses, et une seule chose à corriger.",
      "Faire le bilan",
      "bilan=1"
    );
  const der = moisAvant(T.slice(0, 7), 1);
  if (ici.getDate() <= 3 && h >= 8 && reg().bilanMois !== der && der >= premierMois())
    p(
      "bilan-mois",
      560,
      `Bilan de ${nomMois(der)}`,
      "Quêtes, sport, sommeil, argent, échecs : le mois entier, comparé au précédent.",
      "Voir le bilan",
      "bilan=mois"
    );
  {
    const a = anneeParDefaut(ici),
      fini = a < ici.getFullYear();
    if (
      h >= 8 &&
      (fini ? ici.getDate() <= 15 : ici.getMonth() === 11 && ici.getDate() >= 26) &&
      reg().bilanAn !== a + (fini ? "" : "-encours") &&
      premierMois() < a + "-12"
    )
      p("bilan-an", 555, `Bilan de l'année ${a}`, "Ton année, mois par mois.", "Voir le bilan", "bilan=annee");
  }
  return L.sort((a, b) => b.force - a.force);
}
const maintenantDit = () => {
  const L = aFaireMaintenant();
  if (!L.length) return "Rien ne presse : tout ce qui était prévu est fait.";
  const [x, ...S] = L;
  return (
    `${majus(x.t)} (${x.d[0].toLowerCase() + x.d.slice(1).replace(/\.$/, "")}).` +
    (S.length
      ? " Ensuite : " +
        S.slice(0, 3)
          .map(s => s.t)
          .join(", ") +
        "."
      : "")
  );
};

/* ---- Le bilan de la semaine : du lundi à aujourd'hui, ou la semaine dernière le lundi matin ---- */
function tendanceAu(L, d) {
  let t = null,
    p;
  for (const e of L) {
    if (e.date > d) break;
    t = t == null ? e.kg : t + (1 - 0.9 ** Math.max(1, ecart(p, e.date))) * (e.kg - t);
    p = e.date;
  }
  return t;
}
function bilanSemaine(ici = new Date()) {
  const veille = wd(ici) === 0 && ici.getHours() < 12,
    fin = veille ? plus(jour(ici), -1) : jour(ici),
    deb = plus(fin, -wd(P(fin))),
    nj = ecart(deb, fin) + 1,
    sem = semISO(P(fin)),
    J = Array.from({ length: nj }, (_, i) => plus(deb, i)),
    S = [];
  /* r : la part tenue, de 0 à 1 ; elle classe les points. */
  const s = (cle, nom, v, r, fort, faible, ouvre, pri) => S.push({ cle, nom, v, r, fort, faible, ouvre, pri }),
    vif = k => {
      const x = D(k);
      return x?.direct ? x.o : null;
    };
  {
    const o = vif("quetes"),
      w = o?.week;
    if (w?.weekId === sem) {
      let ok = 0,
        tot = 0,
        pire = null;
      for (const d of (w.dailies || []).filter(d => !d.paused)) {
        let a = 0,
          b = 0;
        for (let i = 0; i < nj; i++)
          if (!d.dow || d.dow[i] !== false) {
            b++;
            if (d.days?.[i] === true) a++;
          }
        ok += a;
        tot += b;
        if (b && (!pire || a / b < pire.r)) pire = { r: a / b, a, b, nom: d.label };
      }
      if (tot)
        s(
          "quetes",
          "Quêtes du jour",
          `${ok} sur ${tot}`,
          ok / tot,
          "Tes quêtes du jour sont presque toutes tenues.",
          `« ${pire.nom} » : ${pire.a} fois sur ${pire.b}. Commence par elle demain.`,
          "quetes:week",
          pire.nom
        );
      const W = (w.weeklies || []).filter(x => !x.paused),
        f = W.filter(x => (x.current || 0) >= (x.objective || 0));
      if (W.length) s("hebdo", "Quêtes de la semaine", `${f.length} sur ${W.length}`, null, "", "", "quetes:week");
    } else if (o) {
      const h = (o.history || []).find(h => h.weekId === sem);
      s("quetes", "Quêtes", h ? NF.format(h.xp) + " XP" : "semaine à clôturer", null, "", "", "quetes:week");
    }
  }
  {
    const o = vif("train"),
      x = o && calc("train");
    if (o) {
      const n = o.archive.filter(a => !a.act && a.date >= deb && a.date <= fin).length,
        b = x.objectif_semaine;
      s(
        "seances",
        "Séances",
        `${n} sur ${b}`,
        Math.min(1, n / b),
        "Toutes tes séances sont faites.",
        `Il manque ${pl(b - n, "séance")}. Choisis tout de suite leurs jours dans ta semaine.`,
        "train:sessions",
        "Fixer les jours de mes séances"
      );
      const L = (o.bodyLog || [])
          .filter(e => e?.date && isFinite(e.kg))
          .slice()
          .sort((a, b) => (a.date < b.date ? -1 : 1)),
        a = tendanceAu(L, plus(deb, -1)),
        z = tendanceAu(L, fin);
      if (z != null)
        s(
          "poids",
          "Poids, en tendance",
          N1.format(z) +
            " kg" +
            (a == null || Math.abs(z - a) < 0.05 ? "" : `, ${z > a ? "+" : "−"}${N1.format(Math.abs(z - a))} kg`),
          null,
          "",
          "",
          "train:corps"
        );
    }
  }
  {
    const o = vif("hub");
    if (o) {
      const N = J.map(d => o.sleep?.[d]).filter(Boolean);
      if (N.length) {
        const m = N.reduce((a, b) => a + b, 0) / N.length;
        s(
          "sommeil",
          "Sommeil",
          `${heuresTxt(m)} par nuit, ${pl(N.length, "nuit notée", "nuits notées")}`,
          Math.min(1, m / 7),
          `Tu dors ${heuresTxt(m)} en moyenne.`,
          `${heuresTxt(m)} de sommeil en moyenne. Couche-toi 30 minutes plus tôt.`,
          "hub:o",
          "Me coucher 30 minutes plus tôt"
        );
      } else s("sommeil", "Sommeil", "pas noté", null, "", "", "hub:o");
      const K = J.filter(d => o.pas?.[d]);
      if (K.length)
        s(
          "pas",
          "Pas",
          `${NF.format(K.reduce((a, d) => a + o.pas[d], 0) / K.length)} par jour, ${pl(K.length, "jour noté", "jours notés")}`,
          null,
          "",
          "",
          "hub:o"
        );
      const E = J.filter(d => d >= (o.sg?.start || "9") && ecart(o.sg.start, d) < 100);
      if (E.length && o.sg?.booted !== undefined) {
        const c = E.reduce((a, d) => a + (o.sg?.d?.[d]?.c || []).filter(Boolean).length, 0);
        s(
          "shugyo",
          "Shugyo",
          `${c} engagements sur ${E.length * 6}`,
          c / (E.length * 6),
          "Ton Shugyo est tenu.",
          `Shugyo : ${c} engagements tenus sur ${E.length * 6}. Choisis-en un seul à ne jamais manquer.`,
          "hub:s",
          "Tenir un engagement du Shugyo chaque jour"
        );
      }
    }
  }
  {
    const o = vif("fin");
    if (o) {
      const G = new Map(o.cats.map(c => [c.id, c])),
        dep = depensesCourantes(o),
        som = L => L.reduce((a, t) => a + (+t.amount || 0), 0),
        A = [1, 2, 3, 4].map(i => som(dep(plus(deb, -7 * i), plus(fin, -7 * i)))),
        ref = A.some(x => x) ? A.reduce((a, b) => a + b, 0) / 4 : 0,
        L = dep(deb, fin),
        v = som(L),
        C = {};
      L.forEach(t => {
        const n = G.get(t.cat)?.name || "?";
        C[n] = (C[n] || 0) + (+t.amount || 0);
      });
      const g = Object.entries(C).sort((a, b) => b[1] - a[1])[0];
      s(
        "depenses",
        "Dépenses, hors charges fixes",
        eur(v) + (ref ? `, contre ${eur(ref)} d'habitude` : ""),
        ref ? Math.max(0, Math.min(1, 1.6 - (0.6 * v) / ref)) : null,
        "Tu as moins dépensé que d'habitude.",
        `${eur(v - ref)} de plus que d'habitude${g ? `, surtout dans ${g[0]} (${eur(g[1])})` : ""}.`,
        "fin:journal",
        g ? "Dépenser moins : " + g[0] : "Dépenser moins cette semaine"
      );
      if (ref && v <= ref) S.at(-1).r = 1;
    }
  }
  {
    const o = vif("chess");
    if (o) {
      const n = J.reduce((a, d) => a + (+o.jours?.[d] || 0), 0);
      s("echecs", "Échecs", pl(n, "exercice"), null, "", "", "chess:progres");
    }
  }
  const C = S.filter(x => x.r != null).sort((a, b) => b.r - a.r),
    faible = C.at(-1);
  return {
    du: deb,
    au: fin,
    lignes: S,
    fort: C[0]?.r >= 0.7 ? C[0].fort : "",
    corriger: faible && faible.r < 0.85 ? faible : null
  };
}
const heuresTxt = h => {
  const m = Math.round(h * 60);
  return Math.floor(m / 60) + " h" + (m % 60 ? " " + pad(m % 60) : "");
};
const bilanDit = b =>
  `Semaine du ${court(b.du)} au ${court(b.au)} :\n` +
  b.lignes.map(l => `- ${l.nom} : ${l.v}`).join("\n") +
  (b.fort ? `\n\nPoint fort : ${b.fort}` : "") +
  (b.corriger
    ? `\nÀ corriger : ${b.corriger.faible}`
    : b.lignes.length
      ? "\nRien d'urgent à corriger : garde ce rythme."
      : "");
function ouvrirBilan() {
  const b = bilanSemaine(),
    c = b.corriger,
    deja = calc("hub")?.priorites.length >= 3;
  $("#h-b").textContent = "Bilan de la semaine";
  $("#b-corps").innerHTML =
    choixBilan("semaine") +
    `<p class="mut">Du ${esc(court(b.du))} au ${esc(court(b.au))}.</p>` +
    (b.lignes.length
      ? `<ul class="bilan">${b.lignes.map(l => `<li><span>${esc(l.nom)}</span><b>${esc(l.v)}</b></li>`).join("")}</ul>`
      : "<p>Aucune donnée pour cette semaine.</p>") +
    (b.lignes.length ? '<button type="button" class="lien" data-liens>Liens entre mes données</button>' : "") +
    (b.fort ? `<section class="point"><h3>Point fort</h3><p>${esc(b.fort)}</p></section>` : "") +
    (c
      ? `<section class="point"><h3>À corriger</h3><p>${esc(c.faible)}</p><div class="rang">${calc("hub")?.source === "en direct" && !deja ? '<button type="button" class="b p" id="b-pri">En faire ma priorité</button>' : ""}<button type="button" class="b" data-ouvre="${esc(c.ouvre)}">Ouvrir ${esc(APPS[c.ouvre.split(":")[0]].n)}</button></div></section>`
      : b.lignes.length
        ? '<section class="point"><h3>À corriger</h3><p>Rien d\'urgent. Garde ce rythme.</p></section>'
        : "");
  const pr = $("#b-pri");
  if (pr)
    pr.onclick = () => {
      $("#db").close();
      geste(
        () => agir("hub", "ajouterPriorite", c.pri),
        r => `Priorité ajoutée : ${r}.`
      );
    };
  regler({ bilan: semISO(P(b.au)) });
  if (!$("#db").open) $("#db").showModal();
  $("#db").scrollTop = 0;
  peindreAccueil();
}

/* ---- Ce qui se note une seule fois ---- */
/* Une appli signale un fait : Jarvis le reporte ailleurs. */
async function signaler(app, quoi) {
  if (["seance", "cardio"].includes(quoi))
    try {
      const r = await compterSeance(undefined, quoi === "cardio");
      if (r?.r)
        avis(`Séance comptée dans tes quêtes : ${r.r}.`, r.id && ["Annuler", () => annuler(r.id) && avis("Annulé.")]);
    } catch {} // la semaine de quêtes est peut-être à clôturer
}
/* Le ticket de caisse, noté depuis Courses. avec : ce que Courses change en même temps (articles, prix) ; tout s'annule ensemble. Montant 0 : pas de dépense. */
async function noterTicket(montant, date = jour(), avec) {
  if (!montant && avec)
    return (
      (await geste(
        async () => avec(),
        t => (t ? majus(t) + "." : "Ticket rangé.")
      )) !== null
    );
  const c = catCourses();
  if (!c) {
    avis("Crée d'abord une catégorie « Courses » dans Réglages, Argent.");
    return false;
  }
  const deja = await agir("fin", "doublon", { date, montant, cat: c.id }).catch(() => null);
  if (
    deja &&
    !(await confirmer(
      `Tu as déjà « ${deja} », ${N2.format(montant)} €, le même jour dans ${c.name}. L'ajouter quand même ?`,
      "Ajouter"
    ))
  )
    return false;
  let t = "";
  return (
    (await geste(
      async () => {
        const r = await agir("fin", "ajouter", { date, libelle: "Courses", montant, cat: c.id });
        t = avec?.() || "";
        return r;
      },
      r => `${t && majus(t) + ". "}${N2.format(montant)} € notés dans Argent, ${r.categorie}.`
    )) !== null
  );
}
