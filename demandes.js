"use strict";
/* ============ Demandes comprises sans Claude ============ */
/* comprendre(q, lot) : la réponse si la phrase est claire, sinon null. Rien n'est deviné : dans le doute, null, et Claude ou l'utilisateur précise. */
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"],
  MOISN = [
    "janvier",
    "fevrier",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "aout",
    "septembre",
    "octobre",
    "novembre",
    "decembre"
  ];
/* La même phrase sans accents ni majuscules, lettre pour lettre : on peut reprendre le texte d'origine à la même place. */
const plat1 = q =>
  [...q]
    .map(c => {
      const s = c
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return s.length === 1 ? s : c;
    })
    .join("");
const fin1 = (q, m, i) => q.slice(m.index + m[0].length - m[i].length, m.index + m[0].length).trim(); // le groupe i, placé à la fin
const jourDit = s => {
  // un jour à venir : date, et comment le dire
  if (/\bapres-demain\b/.test(s)) return plus(jour(), 2);
  if (/\bdemain\b/.test(s)) return plus(jour(), 1);
  if (/\b(?:aujourd'hui|ce soir|ce midi|ce matin|cet apres-midi)\b/.test(s)) return jour();
  const i = JOURS.findIndex(j => new RegExp(`\\b${j}\\b`).test(s));
  return i < 0 ? null : plus(jour(), (i - wd(new Date()) + 7) % 7);
};
const nomJour = d => (d === jour() ? "Aujourd'hui" : d === plus(jour(), 1) ? "Demain, " + long(d) : majus(long(d)));
/* « ce mois-ci », « le mois dernier », « cette semaine », « en novembre »… : du, au et le nom. */
function periode(s) {
  const T = jour(),
    a = +T.slice(0, 4),
    finM = m => plus(moisAvant(m, -1) + "-01", -1),
    mois = (m, n) => ({ du: m + "-01", au: finM(m), n });
  if (/\baujourd'hui\b/.test(s)) return { du: T, au: T, n: "aujourd'hui" };
  if (/\bhier\b/.test(s)) return { du: plus(T, -1), au: plus(T, -1), n: "hier" };
  const lun = plus(T, -wd(new Date()));
  if (/\bsemaine (?:derniere|passee|precedente)\b/.test(s))
    return { du: plus(lun, -7), au: plus(lun, -1), n: "la semaine dernière" };
  if (/\bsemaine\b/.test(s)) return { du: lun, au: T, n: "cette semaine" };
  if (/\bmois (?:dernier|passe|precedent)\b/.test(s)) return mois(moisAvant(T.slice(0, 7), 1), "le mois dernier");
  if (/\b(?:annee|an) (?:derniere|dernier|passee)\b/.test(s))
    return { du: a - 1 + "-01-01", au: a - 1 + "-12-31", n: "l'année dernière" };
  if (/\bannee\b/.test(s)) return { du: a + "-01-01", au: T, n: "cette année" };
  const i = MOISN.findIndex(m => new RegExp(`\\b${m}\\b`).test(s));
  if (i >= 0) {
    const an = i > +T.slice(5, 7) - 1 ? a - 1 : a,
      m = an + "-" + pad(i + 1);
    return mois(
      m,
      "en " + P(m + "-01").toLocaleDateString("fr-FR", { month: "long", ...(an !== a && { year: "numeric" }) })
    );
  }
  return { du: T.slice(0, 7) + "-01", au: finM(T.slice(0, 7)), n: "ce mois-ci" };
}
const sansPeriode = s =>
  s
    .replace(
      /\b(?:depuis (?:le )?debut (?:du|de la|de l')\s?|de |en |au |du |la |le |l'|cette |ce |cet )*(?:aujourd'hui|avant-hier|hier|semaine(?: derniere| passee| precedente)?|mois(?:-ci| ci| dernier| passe| precedent)?|annee(?: derniere| passee)?|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
/* Une durée : « 7h30 », « 7 heures et demie », « sept heures ». En heures. */
const dureeDite = s => {
  const m =
    enChiffres(s).match(/\b(\d{1,2}(?:\.\d+)?) ?h(?:eures?)?(?: ?(?:et )?(\d{1,2}|demie?|quart)(?!\d))?\b/) ||
    enChiffres(s).match(/\b(\d{1,2})[h:](\d{2})\b/);
  if (!m) return null;
  return +m[1] + (/^demi/.test(m[2] || "") ? 0.5 : m[2] === "quart" ? 0.25 : (+m[2] || 0) / 60);
};
/* Le titre d'un rendez-vous ou d'une tâche, sans sa date ni son heure, avec ses mots d'origine. */
const JS = JOURS.join("|"),
  DATES = [
    / ?\bpour \d+ ?(?:h(?:eures?)?|minutes?|min|mn)(?: ?\d{2})?\b/,
    / ?\b(?:tous les|toutes les|chaque) (?:jours?|matins?|soirs?|semaines?)\b/,
    /,? ?\b(?:(?:(?:a )?(?:la )?fin|(?:le )?dernier jour|(?:le |les )?\d{1,2}(?:er)?),? (?:de |a )?(?:chaque|tous les) mois|(?:tous les|chaque) \d{1,2}(?:er)? du mois|(?:le )?dernier jour du mois|chaque fin de mois|(?:tous les|chaque) mois(?:,? le \d{1,2}(?:er)?(?! ?(?:h|:|\d|janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)))?|(?:tous les|chaque) an(?:s|nees?)?|toutes les annees)(?![a-z])/,
    / ?\b(?:tous les|chaque) (?=\d{1,2}(?:er)? (?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec))/,
    new RegExp(
      `(?:^| )(?:(?:pour|tous|chaque|ce|le|les|a partir de|des|de) )*(?:apres-demain|demain|aujourd'hui|(?:${JS})s?)(?: prochain)?(?: (?:matin|midi|soir|apres-midi))?(?![a-z])`
    ),
    /(?:^| )ce(?:t|tte)? (?:matin|midi|soir|apres-midi)\b/,
    /(?:^| )(?:(?:a|de|vers|des) )?\d{1,2} ?(?:h(?:eures?)?|:)(?: ?\d{2})?(?: ?(?:a|-|jusqu'a) ?\d{1,2} ?(?:h(?:eures?)?|:)(?: ?\d{2})?)?(?![a-z0-9])/,
    /(?:^| )a midi\b/,
    /(?:^| )(?:pour )?(?:le |du )?\d{1,2}(?:er)? (?:janv|jan|fevr|fev|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*\.?(?: \d{4})?/,
    /(?:^| )(?:pour )?(?:le )?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
    /(?:^| )(?:dans|d'ici) \d+ (?:jours?|semaines?)\b/
  ];
function sansDate(t) {
  for (const r of DATES) {
    const m = plat1(t).match(r);
    if (m) t = t.slice(0, m.index) + " " + t.slice(m.index + m[0].length);
  }
  return t
    .replace(/\s+/g, " ")
    .replace(/\s+(?=[,;])/g, "")
    .replace(/\s(?:à|le|pour|au|de)$/i, "")
    .replace(/[ ,:]+$/, "")
    .trim();
}
const exige = (k, quoi) => {
  const x = calc(k);
  if (!x)
    throw new Error(
      `Je n'ai pas encore les données ${APPS[k].t}. ${quoi || `Reprends-les dans l'onglet ${APPS[cadreDe(k)].n}.`}`
    );
  return x;
};
const evtsDits = E => E.map(e => e.titre + (e.heure ? " à " + e.heure : "")).join(", ");
function menusLe(d) {
  const s = calc("courses")?.semaines.find(s => d >= s.du && d <= s.au);
  return s ? s.menus[ecart(s.du, d)] : null;
}

/* ---- Les réponses ---- */
const DIT = {
  reste() {
    exige("fin");
    const a = aDepenser();
    if (!a)
      return "Je ne peux pas le calculer : il me faut des revenus notés ce mois-ci, ou sur l'un des trois derniers mois.";
    return (
      (a.reste < 0
        ? `Ton budget du mois est dépassé de ${eur(-a.reste)}.`
        : `Tu peux dépenser ${eur(a.par_jour)} par jour jusqu'au ${court(a.fin)}, soit ${eur(a.reste)} en tout.`) +
      ` Le calcul : ${calculDit(a)}.` +
      (a.par_jour_objectif !== null && a.reste >= 0
        ? ` Pour mettre aussi de côté ${NF.format(a.objectif_pct)} % de tes revenus : ${eur(a.par_jour_objectif)} par jour.`
        : "")
    );
  },
  budgetCourses() {
    const x = exige("courses"),
      s = x.semaines[x.semaine_en_cours - 1],
      d = depensesCourses(s.du, s.au);
    if (!d)
      return `Budget des courses : ${eur(x.budget_semaine)} par semaine. Je ne trouve pas de catégorie de courses dans Argent, donc je ne peux pas dire ce qui est déjà dépensé.`;
    const r = x.budget_semaine - d.total;
    return `${r >= 0 ? `Il te reste ${euros(arr(r))} pour les courses` : `Tu dépasses de ${euros(arr(-r))} le budget des courses`}, du ${court(s.du)} au ${court(s.au)} : ${euros(d.total)} notés dans ${d.categorie}, sur ${euros(x.budget_semaine)}.`;
  },
  async depenses(s) {
    exige("fin");
    const p = periode(s);
    let q = sansPeriode(s)
      .replace(/^.*?\b(?:depens(?:e|es|er|ees?)|payes?|coutes?|coute)\b/, " ")
      .replace(/[?.!]/g, " ")
      .replace(
        /^\s*(?:(?:j'ai|on a|total|en tout|deja|environ|m'ont|m'a|ont|a|en|pour|dans|chez|au|aux|les?|la|des?|du|mes|ma|mon|je|tu|est-ce que)\s+|[ld]'\s*)+/,
        ""
      )
      .trim();
    if (!q) {
      const m = /cout|pay/.test(s) && s.match(/\b(?:mes|les|le|la|mon|ma)\s+([a-z' -]+?)\s+(?:m'(?:ont|a)|ont|a)\b/);
      if (m) q = m[1];
    }
    const c = q.length > 2 ? await agir("fin", "categorie", q) : null,
      G = D("fin").o,
      dep =
        !q &&
        G.tx.filter(
          t =>
            t.date >= p.du && t.date <= p.au && !/revenu|epargne/.test(G.cats.find(c => c.id === t.cat)?.group || "pro")
        );
    const r = q
      ? operations({ du: p.du, au: p.au, ...(c ? { categorie: c.nom } : { texte: q }) })
      : { nombre: dep.length, total: arr(dep.reduce((a, t) => a + (+t.amount || 0), 0)) };
    const quoi = c ? c.nom : q ? `« ${q} »` : "Dépenses",
      M = p.n;
    if (!r.nombre) return `${quoi}, ${M} : rien de noté dans le journal.`;
    const g =
      !q &&
      Object.entries(
        dep.reduce((a, t) => {
          const n = G.cats.find(c => c.id === t.cat)?.name || "?";
          a[n] = (a[n] || 0) + (+t.amount || 0);
          return a;
        }, {})
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    return (
      `${quoi}, ${M} : ${euros(r.total)}, en ${pl(r.nombre, "opération")}.` +
      (g?.length > 1 ? ` D'abord : ${g.map(([n, v]) => `${n} ${eur(v)}`).join(", ")}.` : "")
    );
  },
  /* Ce qui revient dans le journal. « lequel a augmenté ? » ne donne que les hausses. */
  async abonnements(s) {
    exige("fin");
    const b = await agir("fin", "abonnements"),
      H = b.actifs.filter(a => a.hausse).sort((x, y) => y.hausse.an - x.hausse.an),
      hausse = a =>
        `${a.nom}, + ${euros(a.hausse.plus)} (${euros(a.hausse.de)} → ${euros(a.montant)}) depuis le ${court(a.hausse.le)}`;
    if (!b.actifs.length)
      return "Je ne vois encore rien qui revienne dans ton journal. Il faut avoir noté trois fois le même paiement mensuel, ou deux fois un paiement annuel.";
    if (/\baugment|\bhausse|\bplus cher\b/.test(s))
      return H.length
        ? `En hausse depuis un an :\n${H.map(a => "- " + hausse(a)).join("\n")}`
        : "Aucun prix en hausse depuis un an parmi ce qui revient.";
    return (
      `${pl(b.actifs.length, "paiement revient", "paiements reviennent")} dans ton journal : ${euros(b.par_mois)} par mois en moyenne, ${eur(b.par_an)} par an.\n` +
      b.actifs
        .slice(0, 6)
        .map(
          a =>
            `- ${a.nom} : ${a.montant_variable ? "environ " : ""}${euros(a.montant)} ${a.rythme}, ${eur(a.par_an)} par an`
        )
        .join("\n") +
      (b.actifs.length > 6 ? `\n- et ${b.actifs.length - 6} autres, dans Argent, Abonnements` : "") +
      (H.length ? `\nEn hausse : ${H.map(a => a.nom).join(", ")}.` : "")
    );
  },
  /* Les prix relevés dans Courses. id : un article ; sinon, ce qui a bougé. */
  async prix(id) {
    const L = await agir("courses", "prixReleves"),
      dit = x => `${x.nom}, ${x.pour} : ${euros(x.prix)}`,
      bouge = x =>
        `${euros(x.premier)} le ${court(x.depuis)}, soit ${x.ecart > 0 ? "+ " : "− "}${N1.format(Math.abs(x.pourcent))} %`;
    if (id) {
      const x = L.find(x => x.id === id);
      return (
        x &&
        `${dit(x)}, relevé le ${court(x.le)}.` +
          (x.releves < 2
            ? ""
            : x.ecart
              ? ` Il était à ${bouge(x)}.`
              : ` Il n'a pas bougé depuis le ${court(x.depuis)}.`)
      );
    }
    const H = L.filter(x => x.ecart > 0).sort((a, b) => b.pourcent - a.pourcent),
      B = L.filter(x => x.ecart < 0),
      n = L.filter(x => x.releves > 1).length;
    if (!n)
      return L.length
        ? "Il faut deux relevés d'un même article pour voir son prix bouger. J'en ai un seul de chaque pour l'instant."
        : "Je n'ai encore aucun prix relevé. Colle un ticket de caisse dans Courses, ou dis-moi par exemple « j'ai acheté 3 kg de carottes pour 4,50 € ».";
    return (
      (H.length
        ? `En hausse, sur ${pl(n, "article suivi", "articles suivis")} :
${H.slice(0, 6)
  .map(x => `- ${dit(x)}, contre ${bouge(x)}`)
  .join("\n")}`
        : `Rien en hausse, sur ${pl(n, "article suivi", "articles suivis")}.`) +
      (B.length
        ? `\nEn baisse : ${B.slice(0, 4)
            .map(x => x.nom)
            .join(", ")}.`
        : "")
    );
  },
  repas(s) {
    exige("courses");
    const d = jourDit(s) || jour(),
      m = menusLe(d);
    if (!m) return "Je n'ai pas de menu pour ce jour-là.";
    const h = new Date().getHours(),
      auj = d === jour(),
      soir = /\bsoir\b|\bdiner\b/.test(s),
      midi = /\bmidi\b|\bdejeuner\b/.test(s),
      quand = auj ? "" : nomJour(d) + ". ";
    if (soir && !midi) return `${quand}${auj ? "Ce soir" : "Le soir"} : ${m.soir}.`;
    if (midi && !soir) return `${quand}${auj ? "Ce midi" : "Le midi"} : ${m.midi}.`;
    return auj && h >= 14 ? `Ce soir : ${m.soir}.` : `${quand}Midi : ${m.midi}. Soir : ${m.soir}.`;
  },
  programme(s) {
    const x = exige("hub"),
      sem = /\bsemaine\b/.test(s),
      d = jourDit(s) || jour(),
      E = k => (k === jour() ? x.aujourdhui : x.sept_jours.find(j => j.date === k)?.evenements || []);
    if (sem) {
      const L = [{ date: jour(), evenements: x.aujourdhui }, ...x.sept_jours].filter(j => j.evenements.length);
      return L.length
        ? "Les sept prochains jours :\n" + L.map(j => `- ${majus(long(j.date))} : ${evtsDits(j.evenements)}`).join("\n")
        : "Rien de prévu dans les sept prochains jours.";
    }
    const L = E(d),
      m = menusLe(d);
    return (
      `${nomJour(d)} : ${L.length ? evtsDits(L) : "rien de prévu"}.` +
      (d === jour() && x.priorites.length ? ` Priorités : ${x.priorites.map(p => p.texte).join(", ")}.` : "") +
      (m && F.courses?.J ? ` À table : ${m.midi} à midi, ${m.soir} le soir.` : "")
    );
  },
  poids() {
    const x = exige("train"),
      L = (lireVivant("train")?.bodyLog || [])
        .filter(e => e?.date && isFinite(e.kg))
        .slice()
        .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!x.poids) return "Aucune pesée notée.";
    const a = tendanceAu(L, plus(jour(), -28)),
      t = tendanceAu(L, jour());
    return (
      `Dernière pesée : ${N1.format(x.poids.derniere_pesee_kg)} kg, ${long(x.poids.le)}. En tendance : ${N1.format(x.poids.tendance_kg)} kg` +
      (a != null && Math.abs(t - a) >= 0.05
        ? `, soit ${t > a ? "+" : "−"}${N1.format(Math.abs(t - a))} kg en quatre semaines.`
        : ".")
    );
  },
  sommeil() {
    const x = exige("hub").sommeil;
    return x.moyenne_h === null
      ? "Aucune nuit notée ces sept derniers jours. Dis-moi par exemple « j'ai dormi 7h30 »."
      : `${heuresTxt(x.moyenne_h)} par nuit en moyenne, sur ${pl(x.nuits_notees, "nuit notée", "nuits notées")} ces sept derniers jours.`;
  },
  pas() {
    const x = exige("hub").pas;
    return x
      ? (x.aujourdhui
          ? `${NF.format(x.aujourdhui)} pas aujourd'hui, à la dernière reprise.`
          : "Rien de repris aujourd'hui.") +
          (x.moyenne_7_jours
            ? ` En moyenne ${NF.format(x.moyenne_7_jours)} par jour, sur ${pl(x.jours_notes, "jour noté", "jours notés")} ces sept derniers jours.`
            : "")
      : "Je n'ai aucun nombre de pas. Le raccourci de l'iPhone peut les copier : ouvre « Calendrier et santé du téléphone » dans Journée.";
  },
  point() {
    const B = brief();
    return B.length
      ? B.map(b => "- " + b.t).join("\n")
      : "Je n'ai encore aucune donnée : reprends tes applis depuis l'accueil.";
  }
};
/* Écran désigné par son nom : « mes échecs », « le journal », « les réglages ». */
const AUTRES = [
  [/\bliens?\b/, "liens"],
  [/\brecherche\b/, "recherche"],
  [/\bticket\b(?! resto| restaurant)/, "courses:ticket"],
  [/\bprix\b/, "courses:prix"],
  [/\breleve\b/, "fin:releve"],
  [/\bcalendrier\b.*(?:iphone|telephone)|\bsante\b/, "hub:calendrier"],
  [/reglage|parametre/, "reglages"],
  [/liste (?:de |des )?courses|\bcourses\b/, "courses:courses"],
  [/menu|repas/, "courses:menus"],
  [/(?:ajout\w*|nouvelle|creer?|coller?) .*recette/, "courses:ajoutRecette"],
  [/recette/, "courses:recettes"],
  [/quete/, "quetes:week"],
  [/shugyo/, "hub:s"],
  [/note/, "hub:n"],
  [/sur mesure/, "train:mesure"],
  [/bibliotheque|liste des exercices/, "train:exercices"],
  [/nutrition|calorie|macro/, "train:nutrition"],
  [/mensuration|mes mesures|tour de taille/, "train:corps"],
  [/muscles/, "train:muscles"],
  [/agenda|programme|journee|planning/, "hub:o"],
  [/seance|sport|entrainement|muscu/, "train:sessions"],
  [/journal/, "fin:journal"],
  [/patrimoine/, "fin:patrimoine"],
  [/prevision/, "fin:previsions"],
  [/abonnement|charges? fixe/, "fin:abonnements"],
  [/argent|budget|finance|compte/, "fin:dashboard"],
  [/tactique|probleme|puzzle/, "chess:tactique"],
  [/ouverture/, "chess:ouvertures"],
  [/finale/, "chess:finales"],
  [/echec/, "chess:jour"],
  [/semaine/, "hub:w"]
];

/* La quête de la semaine que compte une séance de sport : « renforcement » ou « muscu » d'abord. Une séance de cardio seul ne compte pas dans celles-là. */
const queteSport = cardio => {
  const x = calc("quetes");
  if (x?.source !== "en direct" || x.semaine_cloturee_a_faire) return null;
  const L = x.hebdomadaires.map(q => ({ q, n: sansAcc(q.nom) }));
  if (cardio)
    return (
      L.find(
        x => /\bcardio|\bcourir|\brunning|\bsport|entrainement|\bseance/.test(x.n) && !/renforcement|muscu/.test(x.n)
      )?.q || null
    );
  return (
    (L.find(x => /renforcement|muscu/.test(x.n)) || L.find(x => /\bsport|entrainement|\bseance/.test(x.n)))?.q || null
  );
};
/* Une séance terminée compte une fois dans la quête, qu'elle vienne du Sport ou d'une phrase. */
async function compterSeance(lot, cardio) {
  const q = queteSport(cardio);
  if (!q) return null;
  if (reg().seance === jour()) return { deja: true, q };
  const avant = etatDe("seance"),
    { r, id } = await faire(() => agir("quetes", "compter", q.id, 1), lot);
  regler({ seance: jour() });
  const ch = lot?.ch || retours[id];
  if (ch) suivre(ch, "seance", avant);
  return { r, q, id };
}

/* « j'ai fini X » : une quête, un rendez-vous du jour, une priorité ou une tâche. Le plus proche, sans égalité. */
function trouverFait(q) {
  const cle = s =>
      new Set(
        sansAcc(s)
          .split(/[^a-z0-9]+/)
          .filter(
            w =>
              w.length > 3 &&
              !/^(fait|faire|fini|finir|termine|avec|sans|pour|minutes|aujourd|quete|jour|viens|coche|tache|priorite)/.test(
                w
              )
          )
          .map(w => w.slice(0, 5))
      ),
    W = cle(q),
    h = calc("hub"),
    v = h?.source === "en direct";
  const L = [
    ...(v
      ? h.aujourdhui
          .filter(e => !e.fait)
          .map(e => ({ t: e.titre, fn: () => agir("hub", "cocher", e.id, jour(), true) }))
      : []),
    ...(v ? h.priorites.map(p => ({ t: p.texte, fn: () => agir("hub", "prioriteFaite", p.rang) })) : []),
    ...liste("tache")
      .filter(t => !t.f)
      .map(t => ({ t: t.t, tache: t.id }))
  ]
    .map(x => {
      const N = [...cle(x.t)];
      return {
        ...x,
        n: N.filter(w => W.has(w)).length,
        part: N.length ? N.filter(w => W.has(w)).length / N.length : 0
      };
    })
    .filter(x => x.part >= 0.5)
    .sort((a, b) => b.n - a.n || b.part - a.part);
  return L[0] && !(L[1] && L[1].n === L[0].n && L[1].part === L[0].part) ? L[0] : null;
}
/* Une réponse courte à une question de Jarvis. */
const demanderSuite = (texte, fn) => {
  attente1 = { h: Date.now(), fn };
  return texte;
};
/* Plusieurs demandes dans un même message : [demande, …], ou null s'il n'y en a qu'une.
   On ne coupe que devant un morceau qui se suffit : un achat avec son montant, une pesée, un rendez-vous avec son heure. */
function enchainees(q0) {
  const q = q0.normalize("NFC").replace(/[’`]/g, "'").trim();
  if (
    /\?\s*$/.test(q) ||
    /^(?:change|corrige|modifie|deplace|decale|supprime|enleve|retire|annule|remplace|remets?|ouvre|affiche|montre|cherche|rappelle|si |combien|est-ce)/.test(
      plat1(q)
    )
  )
    return null;
  const argent = p => /\d ?(?:€|euros?\b)/.test(plat1(p)) || /\d €/.test(preparerDepense(p)?.q || ""),
    achat = p => argent(p) && /[a-z]{3}/.test(plat1(p).replace(/euros?|\bpar\b.*/g, "")),
    seule = p => achat(p) || /^(?:j'ai|on a|je pese) /.test(plat1(p)) || reperes(p).some(x => x.h && x.i > 2),
    M = q.split(
      /^\d/.test(q) // dicté sans virgule : « 12 € boulangerie 5 € pharmacie »
        ? /(\s*\n\s*|\s*[;,](?!\d)\s*(?:(?:et|puis) )?|\.\s+|\s+(?:et|puis)\s+|\s+(?=\d+(?:[.,]\d{1,2})? ?(?:€|euros?)\s))/i
        : /(\s*\n\s*|\s*[;,](?!\d)\s*(?:(?:et|puis) )?|\.\s+|\s+(?:et|puis)\s+)/i
    ),
    P = [];
  for (let i = 0; i < M.length; i += 2) {
    const p = M[i].trim(),
      avant = i ? M[i - 1] : "";
    if (!p) continue;
    if (P.length && seule(p) && seule(P.at(-1).t)) P.push({ t: p, sep: avant });
    else if (P.length) P.at(-1).t += avant + p;
    else P.push({ t: p, sep: "" });
  }
  if (P.length < 2 || !P.some(p => argent(p.t))) return null;
  /* Le jour et le compte joint de chaque morceau. */
  for (const p of P) {
    const c = plat1(p.t).match(COMPTEJ),
      J = argent(p.t) ? reperes(p.t).filter(x => x.d) : [];
    p.compte = c && p.t.slice(c.index, c.index + c[0].length).trim();
    p.jour = J.length === 1 ? p.t.slice(J[0].i, J[0].f).trim() : J.length ? "?" : "";
    p.devant = [c && c.index < 4 && "compte", J[0]?.i < 4 && "jour"];
  }
  const verbe = new RegExp(`^(?:j'ai|on a|je viens) .*\\b${VERBE}\\b`).test(plat1(P[0].t));
  if (
    verbe &&
    !P.slice(1).every(p => /^\d+(?:[.,]\d{1,2})? ?(?:€|euros?) /i.test(p.t)) &&
    P.slice(1).every(p => achat(p.t)) &&
    !P.slice(0, -1).some(p => p.compte || p.jour)
  )
    return null; // lu d'un bloc
  /* « Hier : 12 € boulangerie, 5 € pharmacie », « …, 5 € pharmacie avec le compte joint » : dit une fois, pour tous. */
  const liste = P.slice(1).every(p => !/[\n.]/.test(p.sep));
  for (const k of ["compte", "jour"]) {
    const dits = P.filter(p => p[k]),
      un = dits.length === 1 && dits[0];
    if (un && un[k] !== "?" && ((un === P[0] && un.devant.includes(k)) || (un === P.at(-1) && liste)))
      for (const p of P) if (p !== un && achat(p.t)) p.t += " " + un[k];
  }
  return P.map(p => p.t);
}
/* Plusieurs questions en attente : Jarvis pose la suivante une fois la première réglée. */
function uneParUne([un, ...suite]) {
  attente1 = {
    ...un.a,
    h: Date.now(),
    fn: async (r, lot) => {
      const t = await un.a.fn(r, lot);
      if (!t || !suite.length) return t;
      if (!attente1) return t + "\n" + uneParUne(suite);
      return uneParUne([{ t, a: attente1 }, ...suite]);
    }
  };
  return un.t;
}
/* « 12 € boulangerie », « péage 3,40 € » : la phrase complète d'un achat, ou null. */
function phraseAchat(q) {
  const s = plat1(q);
  let m;
  if (!(
    (m = s.match(
      /^(\d+(?:[.,]\d{1,2})?) ?(?:€|euros?)(?: ?(\d{2}))? (?:(?:de|du|des|en|pour|au|aux|a|chez)(?: (?:la|le|les)(?= )| l')? ?|d'|a l')?([a-z].+)$/
    )) || (m = s.match(/^([a-z][^\d]*?)(?: pour| a|,| :)? (\d+(?:[.,]\d{1,2})?) ?(?:€|euros?)$/))
  ))
    return null;
  const avant = /^\d/.test(m[1]),
    prix = avant ? m[1] + (m[2] ? "," + m[2] : "") : m[2],
    quoi = avant ? fin1(q, m, 3) : q.slice(0, m[1].length).trim();
  if (/^(?:(?:les|des|mes|nos) )?courses?$/.test(plat1(quoi))) return `j'ai dépensé ${prix} € en courses`;
  return new RegExp(`^(?:j'|je |on |nous |il |elle |ajoute|note|rappelle)|\\b${VERBE}\\b`).test(plat1(quoi))
    ? null
    : `j'ai payé ${quoi} ${prix} €`;
}
/* Un revenu ou un versement : la catégorie est prise dans son groupe ; s'il y en a plusieurs, Jarvis demande. */
async function noterMouvement(groupe, mot, montant, libelle, lot) {
  const L = (D("fin")?.o.cats || []).filter(
      c =>
        (c.group || "pro") === groupe &&
        (groupe !== "epargne" || mot || !/rembours|dette|credit|pret\b/.test(sansAcc(c.name)))
    ),
    note = async (c, l2 = lot) =>
      (
        await noterDepense({ date: jour(), libelle: libelle || c.name, montant, c: { id: c.id, nom: c.name } }, l2)
      ).t.replace(/^Dépense notée/, groupe === "revenu" ? "Revenu noté" : "Versement noté");
  if (!L.length)
    return `Il n'y a pas de catégorie ${groupe === "revenu" ? "de revenus" : "d'épargne"} dans Argent. Ajoute-la dans Réglages, Argent.`;
  const M = mot
      ? L.filter(c =>
          sansAcc(c.name)
            .split(/[^a-z]+/)
            .some(w => w.length > 2 && racine(w) === racine(mot))
        )
      : [],
    c = M.length === 1 ? M[0] : L.length === 1 ? L[0] : null;
  if (c) return note(c);
  return demanderSuite(
    `${euros(montant)} : dans quelle catégorie ? ${L.map(c => c.name).join(", ")}.`,
    async (r, l2) => {
      const n = r.replace(/[.!]$/, "").trim(),
        c = L.find(c => sansAcc(c.name) === n) || L.filter(c => sansAcc(c.name).includes(n))[0];
      return n.length > 1 && c ? note(c, l2) : null;
    }
  );
}

/* ---- Déplacer, corriger, supprimer par une phrase ---- */
/* Une ligne se désigne par [genre, id] : ev (événement), t (tâche), op (opération), pri (priorité), but (objectif), note, art (article de la liste de courses). */
const quandEv = e =>
  (e.rep != null
    ? repDit(e)
    : e.date === jour()
      ? "aujourd'hui"
      : jma(e.date) === long(e.date)
        ? long(e.date)
        : P(e.date).toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            ...(e.date.slice(0, 4) > jour().slice(0, 4) && ecart(jour(), e.date) > 300 && { year: "numeric" })
          })) + (e.time ? " à " + e.time : "");
const evDit = e => e.t + ", " + quandEv(e),
  opDit = o => `${o.libelle}, ${euros(+o.montant || 0)}, ${jma(o.date)}, ${o.categorie}`;
function ligneDe([g, id]) {
  const h = lireVivant("hub"),
    f = lireVivant("fin"),
    r = (o, t, dit = t) => (o ? { o, t, dit } : null);
  if (g === "ev") {
    const e = h?.ev?.find(e => String(e.id) === id);
    return e ? r(e, e.t, evDit(e)) : null;
  }
  if (g === "t") {
    const t = M[id];
    return t?.k === "tache" ? r(t, t.t, t.t + (t.ech ? ", pour " + long(t.ech) : "")) : null;
  }
  if (g === "op") {
    const t = f?.tx.find(t => String(t.id) === id),
      c = (t && f.cats.find(c => c.id === t.cat)?.name) || "?";
    return t
      ? r(t, t.label || c, opDit({ libelle: t.label || c, montant: t.amount, date: t.date, categorie: c }))
      : null;
  }
  if (g === "pri") return r(h?.pri?.[id], h?.pri?.[id]?.t);
  if (g === "but") return r(h?.goals?.[id], h?.goals?.[id]?.t);
  if (g === "note") {
    const n = h?.notes?.find(n => String(n.id) === id);
    return n ? r(n, n.t || "Sans titre") : null;
  }
  return null;
}
/* x : ce qui change (t, date, time, dur, rep, montant, cat). fois : une date, pour ne toucher que ce jour-là d'une série. À appeler dans faire(…, lot). Rend la ligne une fois changée. */
async function changerLigne(ref, x, lot, fois = "") {
  const [g, id] = ref;
  if (x.t !== undefined && !String(x.t).trim()) throw new Error("Il manque le nouveau titre.");
  if (g !== "art" && !ligneDe(ref)) throw new Error("Je ne retrouve pas cette ligne : elle a peut-être changé depuis.");
  if (g === "ev") {
    const { montant, cat, ...y } = x;
    return evDit(await agir("hub", "changerEvenement", id, y, fois));
  }
  if (g === "t") {
    const av = fiche(id);
    mettre(id, { ...M[id], ...("t" in x && { t: x.t.slice(0, 300) }), ...("date" in x && { ech: x.date || null }) });
    suivre(lot.ch, "M:" + id, av);
    peindreAccueil(true);
    return ligneDe(ref).dit;
  }
  if (g === "op")
    return opDit(
      await agir("fin", "changerOperation", id, {
        ...("date" in x && { date: x.date }),
        ...("t" in x && { libelle: x.t }),
        ...("montant" in x && { montant: x.montant }),
        ...("cat" in x && { cat: x.cat })
      })
    );
  if (!("t" in x)) throw new Error("Ici, seul le titre peut changer.");
  if (g === "pri") return agir("hub", "changerPriorite", +id, x.t);
  if (g === "but") return agir("hub", "changerObjectif", +id, x.t);
  if (g === "note") return agir("hub", "changerNote", id, x.t);
  if (g === "art") return agir("courses", "changerArticle", id, { n: x.t });
  throw new Error("Cette ligne se change dans son appli.");
}
async function oterLigne(ref, lot, fois = "") {
  const [g, id] = ref,
    l = ligneDe(ref);
  if (g !== "art" && !l) throw new Error("Je ne retrouve pas cette ligne : elle a peut-être changé depuis.");
  if (g === "ev") await agir("hub", "oterEvenement", id, fois);
  else if (g === "t") {
    const av = fiche(id);
    oter(id);
    suivre(lot.ch, "M:" + id, av);
    peindreAccueil(true);
  } else if (g === "op") await agir("fin", "oterOperation", id);
  else if (g === "pri") await agir("hub", "changerPriorite", +id, "");
  else if (g === "but") await agir("hub", "changerObjectif", +id, "");
  else if (g === "note") await agir("hub", "changerNote", id, "");
  else if (g === "art") {
    const r = await agir("courses", "oterArticle", id).catch(async () => ({
      nom: await agir("courses", "cocher", id, true),
      pris: true
    }));
    return (
      r.nom +
      (r.ajout
        ? ", dans la liste de courses"
        : r.pris
          ? ", compté comme pris"
          : ", compté comme déjà à la maison cette semaine")
    );
  } else throw new Error("Cette ligne se retire dans son appli.");
  return fois ? `${l.t}, seulement ${long(fois)}` : l.dit;
}
/* L'événement vient du calendrier du téléphone, ou y a été envoyé : il faut aussi y passer. */
const aussiAilleurs = o =>
  o?.src
    ? " Il vient de ton calendrier : change-le aussi là-bas, sinon la prochaine copie le remet."
    : o?.cal
      ? " Ton téléphone garde l'ancienne version : change-la aussi dans son calendrier."
      : "";

/* Les jours et les heures d'une phrase, avec leur place. Le petit mot devant dit si c'est l'ancien moment (de, du) ou le nouveau (à, au, pour). */
const MOISR = "(?:janv|jan|fevr|fev|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*\\.?",
  PASUN = `(?! ?(?:h(?:eures?)?\\b|:|\\/|€|euros?|%|min|${MOISR}))`;
const REPERE = new RegExp(
  "(^|[ ,])((?:(?:jusqu'a|a|au|aux|pour|vers|de|du|des|le|les|la|en) |d')*)(?:" +
    [
      "(apres-demain|avant-hier|demain|hier|aujourd'hui)(?: (?:matin|midi|soir|apres-midi))?",
      "(ce (?:soir|matin|midi)|cet apres-midi)",
      `(?:(?:${JS}) )?(\\d{1,2})(?:er)? (${MOISR})(?: (\\d{4}))?`,
      `(?:(?:${JS}) )?(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{2,4}))?`,
      `(${JS})(?: (?:prochain|dernier))?(?: (?:matin|soir|apres-midi))?(?: (\\d{1,2})(?:er)?${PASUN})?`,
      "dans (\\d+) (jours?|semaines?)",
      "(semaine prochaine|mois prochain)",
      "(\\d{1,2}) ?(?:h(?:eures?)?|:) ?(\\d{2})?(?: du (?:matin|soir))?",
      "(midi|minuit)",
      `(\\d{1,2})(?:er)?${PASUN}`
    ].join("|") +
    ")(?![a-z0-9])",
  "g"
);
function reperes(t) {
  const s = plat1(t),
    L = [];
  REPERE.lastIndex = 0;
  let m;
  while ((m = REPERE.exec(s))) {
    const [tout, sep, mots] = m,
      x = {
        i: m.index + sep.length,
        f: m.index + tout.length,
        vers: /(?:^| )(?:jusqu'a|a|au|pour|vers|en) (?:(?:le|la|les) )?$/.test(" " + mots),
        de: /(?:^| )(?:de|du|des) (?:(?:le|la|les) )?$|d'$/.test(" " + mots)
      };
    if (m[3]) x.d = { rel: { "avant-hier": -2, hier: -1, "aujourd'hui": 0, demain: 1, "apres-demain": 2 }[m[3]] };
    else if (m[4]) x.d = { rel: 0 };
    else if (m[5])
      x.d = {
        j: +m[5],
        m:
          MOISN.findIndex(
            n => n.startsWith(m[6].replace(".", "").slice(0, 4)) || (n.startsWith(m[6].slice(0, 3)) && !/^ju/.test(n))
          ) + 1,
        a: +m[7] || 0
      };
    else if (m[8]) {
      if (+m[9] < 1 || +m[9] > 12) continue;
      x.d = { j: +m[8], m: +m[9], a: m[10] ? (+m[10] < 100 ? 2000 + +m[10] : +m[10]) : 0 };
    } else if (m[11]) x.d = m[12] ? { j: +m[12] } : { js: JOURS.indexOf(m[11]) };
    else if (m[13]) x.d = { rel: +m[13] * (/^s/.test(m[14]) ? 7 : 1) };
    else if (m[15]) x.d = /^s/.test(m[15]) ? { sem: 1 } : { mois: 1 };
    else if (m[16]) {
      if (+m[16] > 23 || +(m[17] || 0) > 59) continue;
      x.h = pad(+m[16]) + ":" + (m[17] || "00");
    } else if (m[18]) x.h = m[18] === "midi" ? "12:00" : "00:00";
    else {
      if (!/(?:^| )(?:le|du|au) $/.test(" " + mots) || +m[19] < 1) {
        REPERE.lastIndex = x.i + Math.max(1, mots.length + m[19].length);
        continue;
      }
      x.d = { j: +m[19] };
    } // « au 6 », « du 5 » ; un nombre seul n'est pas un jour
    if (x.d?.j > 31 || x.d?.j < 1) continue;
    L.push(x);
  }
  return L;
}
/* Le jour visé. passe : une dépense, donc un jour déjà passé. base : l'ancienne date, pour « au 6 » et « la semaine prochaine ». */
function jourVise(d, { passe = false, base = "", ancien = false } = {}) {
  const T = jour(),
    an = +T.slice(0, 4),
    borne = (a, m, j) => a + "-" + pad(m) + "-" + pad(Math.min(j, new Date(a, m, 0).getDate()));
  if (d.rel !== undefined) return plus(T, d.rel);
  if (d.js !== undefined) {
    const n = (d.js - wd(P(T)) + 7) % 7;
    return passe ? plus(T, n && n - 7) : plus(T, n || (ancien ? 0 : 7));
  }
  if (d.sem) return plus(base || T, 7);
  if (d.mois) return Dettes.mois(base || T, 1);
  if (d.m) {
    if (d.a) return borne(d.a, d.m, d.j);
    const x = borne(an, d.m, d.j);
    return passe && x > T ? borne(an - 1, d.m, d.j) : !passe && x < T ? borne(an + 1, d.m, d.j) : x;
  }
  const mm = n => {
    const [a, b] = moisAvant((base > T ? base : T).slice(0, 7), n)
      .split("-")
      .map(Number);
    return borne(a, b, d.j);
  };
  return passe ? (mm(0) > T ? mm(1) : mm(0)) : mm(0) < T ? mm(-1) : mm(0);
}
const memeJour = (d, date) =>
  d.rel !== undefined
    ? date === plus(jour(), d.rel)
    : d.js !== undefined
      ? wd(P(date)) === d.js
      : d.m
        ? +date.slice(5, 7) === d.m && +date.slice(8) === d.j && (!d.a || +date.slice(0, 4) === d.a)
        : d.j
          ? +date.slice(8) === d.j
          : true;
/* « d'une heure », « de deux jours », « d'une semaine plus tôt » : en minutes, en jours ou en mois. */
const NOMBRES = {
  un: 1,
  une: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
  dix: 10,
  quinze: 15,
  vingt: 20,
  trente: 30,
  "quarante-cinq": 45
};
const DECALE = new RegExp(
  `(?:^| )(?:de |d')(?:(une demi-heure)|(un quart d'heure)|(trois quarts d'heure)|(${Object.keys(NOMBRES).join("|")}|\\d{1,3}) ?(minutes?|min|mn|heures?|h|jours?|semaines?|mois)(?: ?(\\d{2})| et (demie?|quart))?)( plus tot| avant| plus tard| apres)?(?![a-z0-9])`
);
function decalage(s, v) {
  const m = s.match(DECALE);
  if (!m) return null;
  const n = NOMBRES[m[4]] || +m[4] || 0,
    u = (m[5] || "h")[0] === "m" && m[5] !== "mois" ? "min" : (m[5] || "h") === "mois" ? "mois" : (m[5] || "h")[0];
  if (/^\d/.test(m[4] || "") && u === "h" && (n > 6 || m[6]) && v !== "avance" && !m[8]) return null; // « déplace la réunion de 14 h » : l'ancienne heure
  const sens = (v === "avance" && !/tard|apres/.test(m[8] || "")) || /tot|avant/.test(m[8] || "") ? -1 : 1,
    min = m[1]
      ? 30
      : m[2]
        ? 15
        : m[3]
          ? 45
          : u === "min"
            ? n
            : u === "h"
              ? n * 60 + (+m[6] || (/demi/.test(m[7] || "") ? 30 : m[7] ? 15 : 0))
              : 0;
  return {
    i: m.index,
    f: m.index + m[0].length,
    ...(min ? { min: sens * min } : u === "mois" ? { mois: sens * n } : { jours: sens * n * (u === "s" ? 7 : 1) })
  };
}
const PRIXD =
  /(?:(?:^| )(au lieu de|a|de|par|pour|en|:) ?|(?:^| ))(\d{1,3}(?:[ .]\d{3})+|\d+)(?:[.,](\d{1,2}))? ?(?:€|euros?)(?: ?(\d{2}))?(?![a-z0-9])/g;

const CORRIGER =
  /^((?:(?:est-ce que )?tu peux|peux-tu|tu pourrais|je (?:veux|voudrais)) )?(deplace|decale|reporte|repousse|avance|recule|retarde|corrige|modifie|rectifie|change|remplace|renomme|supprime|efface|enleve|retire|annule|mets|passe)(r?)(?:-moi)? (.{2,})$/;
/* Rend une phrase, false si rien n'est trouvé (la demande n'est alors ni notée ni ajoutée), ou null si elle parle d'autre chose. */
async function aCorriger(q, nu1, lot) {
  const m = nu1.match(CORRIGER);
  if (!m || (m[1] && !m[3])) return null;
  const v = m[2],
    z = m[4],
    infinitif = !m[1] && !!m[3],
    place = /^(?:mets|passe)$/.test(v),
    doute = infinitif || place || /^(?:avance|recule|change|remplace|enleve|retire)$/.test(v),
    ote = /^(?:supprime|efface|enleve|retire|annule)$/.test(v),
    bouge = place || /^(?:deplace|decale|reporte|repousse|avance|recule|retarde)$/.test(v);
  if (place && !/^(?:le|la|l'|mon|ma) ?\w.* (?:a|au|pour) /.test(z)) return null; // « mets le dentiste à jeudi » ; « déplacer la voiture demain » reste une chose à faire
  if (
    /^(?:de |d')|\b(?:voix|armure|couleur|theme|minuteur|mode discret)\b/.test(z) ||
    (doute && /\b(?:repas|menu|diner|dejeuner)\b/.test(z))
  )
    return null;
  /* 1. L'ancien moment et l'ancien prix servent à trouver la ligne ; les nouveaux, à la changer. */
  let t = q.replace(/[ ?.!]+$/, "").slice(-z.length);
  const coupe = (i, f) => (t = t.slice(0, i) + " ".repeat(f - i) + t.slice(f)),
    dec = bouge || v === "corrige" || v === "modifie" ? decalage(plat1(t), v) : null;
  if (dec) coupe(dec.i, dec.f);
  const P1 = [...plat1(t).matchAll(PRIXD)].map(p => ({
    mot: p[1] || "",
    v: +(p[2].replace(/[ .]/g, "") + "." + (p[3] || p[4] || "0")),
    i: p.index,
    f: p.index + p[0].length
  }));
  P1.forEach(p => coupe(p.i, p.f));
  if (!ote && !P1.length && /^(?:corrige|modifie|rectifie)$/.test(v)) {
    const p = plat1(t).match(/ (?:a|:|en) ?(\d{1,5})[.,](\d{2})$/);
    if (p) {
      P1.push({ mot: "a", v: +(p[1] + "." + p[2]) });
      coupe(p.index, t.length);
    }
  } // « corrige la boulangerie à 8,50 »
  let vieux = null,
    neuf = null;
  if (ote) vieux = P1[0]?.v ?? null;
  else if (P1.length > 1) {
    const k = P1.findIndex(p => p.mot === "au lieu de");
    vieux = P1[k < 0 ? 0 : k].v;
    neuf = P1[k < 0 ? P1.length - 1 : k ? 0 : 1].v;
  } else if (P1.length) P1[0].mot === "de" ? (vieux = P1[0].v) : (neuf = P1[0].v);
  const L0 = reperes(t);
  L0.forEach(x => coupe(x.i, x.f));
  const G0 = [];
  for (const x of L0) {
    const g = G0.at(-1),
      k = x.d ? "d" : "h";
    if (!g || k in g || (g.de && x.vers)) G0.push({ [k]: x[k], vers: x.vers, de: x.de });
    else g[k] = x[k];
  }
  if (G0.length > 1 && G0[0].vers && G0[0].d && L0.length === 3 && L0[1].h && L0[2].h) {
    G0[0].fin = L0[2].h;
    G0.length = 1;
  } // « à demain de 14 h à 16 h »
  let av = {},
    ap = {};
  if (ote) av = G0[0] || {};
  else if (G0.length > 1) {
    av = G0[0];
    ap = G0.at(-1);
  } else if (G0.length) G0[0].de || dec ? (av = G0[0]) : (ap = G0[0]);
  /* 2. Un nouveau nom : « remplace dentiste par orthodontiste », « renomme X en Y » ; « dans Loisirs » pour une dépense. */
  const serie = /\b(?:toute la serie|toutes les fois|tous les|toutes les|a chaque fois)\b/.test(plat1(t));
  t = t
    .replace(/\b(?:pour )?(?:toute la série|toutes les fois|à chaque fois)/i, " ")
    .replace(/\s+/g, " ")
    .trim();
  let nom = "",
    range = "";
  if (!ote && neuf === null && !dec && !ap.d && !ap.h) {
    const k =
      t.match(/^(.+?)\s+(?:par|en)\s+(.{2,})$/i) ||
      (/^(?:corrige|modifie|rectifie|change|renomme)$/.test(v) && t.match(/^(.+?)\s*:\s*(.{2,})$/));
    if (k) {
      t = k[1];
      nom = k[2].trim();
    }
  }
  if (!ote && !nom) {
    const k = t.match(/^(.+?)\s+(?:dans|vers)\s+(?:la catégorie |les |le |la )?(.{2,})$/i);
    if (k && !/\b(?:liste|courses|programme|notes?)\b/.test(plat1(k[2])) && D("fin")) {
      range = k[2];
      t = k[1];
    }
  }
  /* 3. De quoi il s'agit, puis où le chercher. */
  const genre = [
      [/\b(?:depenses?|operations?|achats?|paiements?|montants?)\b/, "Opérations"],
      [/\btaches?\b/, "À faire"],
      [/\bpriorites?\b|\bobjectifs?\b/, "Objectifs et priorités"],
      [/\bnotes?\b/, "Notes"],
      [/\bquetes?\b/, "Quêtes"],
      [/\brecettes?\b/, "Recettes"],
      [/\b(?:liste|courses)\b/, "Liste de courses"],
      [/\b(?:rendez-vous|rdv|evenements?)\b/, "Programme"]
    ].find(([r]) => r.test(z))?.[1],
    argent = vieux !== null || neuf !== null || !!range,
    derniere = /\bderni(?:er|ere)\b/.test(plat1(t));
  const G = genre
    ? genre === "Liste de courses" && !/\bliste\b/.test(z)
      ? ["Programme", "À faire", genre]
      : [genre]
    : argent && !doute
      ? ["Opérations"]
      : bouge
        ? ["Programme", "À faire", ...(ap.d?.rel < 0 ? ["Opérations"] : [])]
        : /^(?:enleve|retire)$/.test(v)
          ? ["Programme", "À faire", "Objectifs et priorités", "Liste de courses"]
          : ["Programme", "À faire", "Objectifs et priorités", "Opérations", "Liste de courses", "Quêtes", "Notes"];
  if (bouge && genre && !/^(?:Programme|À faire|Opérations|Liste de courses)$/.test(genre))
    return doute
      ? null
      : `Une ${{ Notes: "note", Quêtes: "quête", Recettes: "recette" }[genre] || "priorité"} n'a pas de date : il n'y a rien à déplacer.`;
  t = t.replace(/\s+(?:de|dans|sur) (?:la |ma |mes |les )?(?:liste|courses)(?: de courses| à faire)?$/i, "");
  for (let i = 0; i < 6; i++)
    t = t.replace(
      /^\s*(?:le|la|les|l|mon|ma|mes|un|une|du|de|des|d|chez|pour|montant|prix|date|heure|titre|nom|derni[èe]re?|rendez-vous|rdv|[ée]v[ée]nement|d[ée]pense|op[ée]ration|achat|paiement|t[âa]che|priorit[ée]|objectif|note|qu[êe]te|recette)(?:'\s*|\s+|$)/i,
      ""
    );
  t = t
    .replace(/\s+(?:à|au|de|du|pour|le|en)$/i, "")
    .replace(/^[«"\s]+|[»"\s:,]+$/g, "")
    .trim();
  const mots = motsCherches(t).length > 0;
  if (!mots && !(genre && (derniere || av.d || av.h)) && !(vieux !== null && G[0] === "Opérations"))
    return doute ? null : genre || !t ? "Dis-moi laquelle : son nom, sa date ou son montant." : false;
  const F1 = (await fonds()).filter(g => G.includes(g.nom)),
    vus = mots
      ? trouverPartout(t, F1).map(g => ({ ...g, L: g.L.filter(x => x.n > 1) }))
      : F1.map(g => ({ ...g, L: g.L.map(x => ({ ...x, n: 2 })) }));
  const bon = x => {
    const g = x.r?.[0],
      e = g === "ev" ? ligneDe(x.r)?.o : null;
    if (vieux !== null && !(g === "op" && Math.abs(x.v - vieux) < 0.005)) return false;
    if (
      av.d &&
      !(e?.rep != null
        ? tombe(e, jourVise(av.d, { ancien: true }))
        : e
          ? memeJour(av.d, e.date)
          : x.d && memeJour(av.d, x.d))
    )
      return false;
    return !av.h || e?.time === av.h;
  };
  const tous = vus
      .map(g => ({ ...g, L: g.L.filter(x => !(x.o >= 1e4 + 31)) }))
      .filter(g => g.L.length)
      .sort((a, b) => G.indexOf(a.nom) - G.indexOf(b.nom)),
    R = tous.map(g => ({ ...g, L: g.L.filter(bon) })).filter(g => g.L.length);
  if (!R.length) {
    const x = tous[0]?.L[0];
    return doute
      ? null
      : x && (av.d || av.h || vieux !== null)
        ? mots
          ? `J'ai seulement : ${(x.r && ligneDe(x.r)?.dit) || x.t}. Ça ne correspond pas à ta phrase, donc je n'ai rien changé.`
          : `Je ne trouve ${genre ? { "Opérations": "aucune dépense", "À faire": "aucune tâche", Programme: "aucun rendez-vous" }[genre] || "rien" : "rien"} ${vieux !== null ? "de " + euros(vieux) : "à ce moment-là"}. Je n'ai rien changé.`
        : false;
  }
  /* 4. La bonne ligne : à venir d'abord, la plus récente pour une dépense ; en cas d'égalité, on demande. */
  const g = R[0];
  let C = g.L.filter(x => x.n === g.L[0].n);
  const futurs = C.filter(x => !(x.o >= 1e4));
  if (futurs.length) C = futurs;
  if (derniere) {
    const T1 = g.nom === "Opérations" && lireVivant("fin")?.tx;
    if (T1) {
      const o = C.map(x => ({ x, i: T1.findIndex(t => String(t.id) === x.r[1]) })).sort((a, b) =>
        a.x.d < b.x.d ? 1 : a.x.d > b.x.d ? -1 : b.i - a.i
      );
      C = [o[0].x];
    } else C = [g.nom === "À faire" ? C.at(-1) : C[0]];
  }
  if (g.nom === "Opérations" && C.length > 1) {
    const pres = C.filter(x => x.d >= plus(jour(), -7));
    if (pres.length === 1) C = pres;
  }
  if (doute && !m[1]) C = C.filter(x => !plat1(x.t).startsWith(v.slice(0, -1)));
  if (!C.length) return null; // « Changer les draps samedi » : à refaire, pas à déplacer
  if (C.length > 6) {
    lot.apres = () => ouvrirRecherche(t, "Touche la bonne ligne pour l'ouvrir.");
    return `Il y en a ${C.length} pour « ${t || genre} ». Redis-le avec la date ou le montant, ou touche la bonne ligne.`;
  }
  if (C.length > 1) {
    const i = await question({
      titre: "Laquelle ?",
      choix: [
        [null, "Aucune"],
        ...C.map((x, i) => [i, x.t.slice(0, 60) + (x.s ? ", " + x.s[0].toLowerCase() + x.s.slice(1) : "")])
      ]
    });
    if (i === null) return "D'accord, je ne change rien.";
    C = [C[i]];
  }
  const x = C[0],
    ouvrirLa = () => {
      lot.apres = x.va;
      return `J'ouvre « ${x.t.slice(0, 50)} »${x.s && x.s.length < 60 ? ` (${x.s[0].toLowerCase() + x.s.slice(1)})` : ""}. `;
    };
  if (!x.r)
    return (
      ouvrirLa() +
      "Fais le changement là : je ne change pas une " +
      (g.nom === "Quêtes" ? "quête" : "recette") +
      " à ta place."
    );
  if (
    (infinitif || place) &&
    (await question({
      titre: x.t,
      texte: `Tu veux ${ote ? "retirer" : "changer"} « ${x.t} », déjà noté, ou noter une chose à faire ?`,
      choix: [
        ["non", "Une chose à faire"],
        ["oui", ote ? "Le retirer" : "Le changer", 1]
      ]
    })) !== "oui"
  )
    return null;
  /* 5. Faire le changement. */
  if (ote) {
    const e = x.r[0] === "ev" ? ligneDe(x.r).o : null,
      fois = e?.rep != null ? await quelleFois(e, av.d, serie, true) : "";
    if (fois === null) return "D'accord, je ne change rien.";
    const { r } = await faire(() => oterLigne(x.r, lot, fois), lot);
    lot.L.push("Supprimé : " + r);
    return `Supprimé : ${r}.${fois ? " Le reste de la série ne bouge pas." : ""}${aussiAilleurs(e)}`;
  }
  if (range) {
    const c = await agir("fin", "categorie", range);
    if (!c)
      return `Je ne connais pas la catégorie « ${range} ». Au choix : ${(D("fin")?.o.cats || []).map(c => c.name).join(", ")}.`;
    return changerDit(x.r, { cat: c.id }, lot);
  }
  if (nom) {
    if (x.r[0] === "op") {
      const c = await agir("fin", "categorie", nom);
      if (c && sansAcc(c.nom) === sansAcc(nom)) return changerDit(x.r, { cat: c.id }, lot);
    }
    return changerDit(x.r, { t: majus(nom) }, lot);
  }
  if (neuf !== null)
    return x.r[0] === "op"
      ? changerDit(x.r, { montant: neuf, ...(ap.d && { date: jourVise(ap.d, { passe: true }) }) }, lot)
      : `« ${x.t} » n'a pas de prix : c'est dans ${g.nom.toLowerCase()}. Je n'ai rien changé.`;
  if (dec || ap.d || ap.h) return deplacer(x.r, { dec, ap, av, serie }, lot);
  if (bouge)
    return demanderSuite(`${majus(ligneDe(x.r).dit)} : tu le mets à quand ?`, async (r, lot2) => {
      const L1 = reperes(" " + r),
        d = L1.find(y => y.d)?.d,
        h = L1.find(y => y.h)?.h;
      return d || h ? deplacer(x.r, { ap: { d, h }, av, serie }, lot2) : null;
    });
  if (x.r[0] === "op")
    return demanderSuite(`${ligneDe(x.r).dit} : quel est le bon montant ?`, async (r, lot2) => {
      const n = nombre(
        enChiffres(r)
          .replace(/€|euros?/g, ".")
          .replace(/\s/g, "")
          .replace(/\.$/, "")
      );
      return n > 0 ? changerDit(x.r, { montant: n }, lot2) : null;
    });
  return ouvrirLa() + "Fais le changement là, ou dis-moi quoi mettre : une date, une heure ou un nouveau nom.";
}
/* Une série : seulement cette fois, ou toute la série. Rend une date, "" pour toute la série, null pour ne rien faire. */
async function quelleFois(e, d, serie, ote) {
  if (serie) return "";
  if (d) return jourVise(d, { ancien: true });
  let n = prochaine(e);
  if (n === jour() && e.done?.[n]) n = prochaine(e, plus(n, 1));
  return question({
    titre: e.t,
    texte: `Il revient ${repDit(e)}${e.time ? " à " + e.time : ""}. ${ote ? "Tu retires" : "Tu changes"} quoi ?`,
    choix: [
      [null, "Rien"],
      ["", "Toute la série"],
      [n, "Seulement " + (n === jour() ? "aujourd'hui" : "le " + court(n)), 1]
    ]
  });
}
async function changerDit(ref, x, lot, fois = "") {
  const a = ligneDe(ref),
    { r } = await faire(() => changerLigne(ref, x, lot, fois), lot);
  lot.L.push("Changé : " + r);
  return `C'est changé : ${r}.${fois ? " Le reste de la série ne bouge pas." : a ? ` Avant : ${a.dit}.` : ""}${ref[0] === "ev" ? aussiAilleurs(a?.o) : ""}`;
}
async function deplacer(ref, { dec, ap = {}, av = {}, serie }, lot) {
  const a = ligneDe(ref),
    o = a.o,
    x = {};
  let fois = "",
    suite = "";
  if (ref[0] === "ev") {
    if (o.rep != null) {
      fois = await quelleFois(o, av.d, serie);
      if (fois === null) return "D'accord, je ne change rien.";
    }
    const base = fois || (o.rep != null ? prochaine(o) : o.date);
    if (dec?.min) {
      if (!o.time) return `« ${o.t} » n'a pas d'heure. Dis-moi plutôt « à 15 h ».`;
      const d = P(base),
        [h, m] = o.time.split(":").map(Number);
      d.setHours(h, m + dec.min);
      x.time = pad(d.getHours()) + ":" + pad(d.getMinutes());
      if (jour(d) !== base) x.date = jour(d);
    } else if (dec) x.date = dec.mois ? Dettes.mois(base, dec.mois) : plus(base, dec.jours);
    if (ap.d) x.date = jourVise(ap.d, { base });
    if (ap.h) x.time = ap.h;
    if (ap.fin) {
      const [h, m] = ap.h.split(":").map(Number),
        [k, n] = ap.fin.split(":").map(Number),
        dur = k * 60 + n - h * 60 - m;
      if (dur > 0) x.dur = dur;
    }
    if (x.date && x.date < jour()) suite = " C'est une date passée.";
    if ((x.date ?? base) === base && (x.time ?? o.time) === o.time && !x.dur) return `C'est déjà ça : ${a.dit}.`;
    if (x.date === base && !fois) delete x.date;
  } else if (ref[0] === "t") {
    if (dec?.min || (!dec && !ap.d))
      return `« ${a.t} » est dans ta liste À faire, qui n'a pas d'heure. Donne-moi un jour.`;
    const base = o.ech || jour();
    x.date = dec ? (dec.mois ? Dettes.mois(base, dec.mois) : plus(base, dec.jours)) : jourVise(ap.d, { base });
    if (ap.h) suite = " Sans l'heure : ta liste À faire n'en a pas.";
  } else if (ref[0] === "op") {
    if (dec?.min || (!dec && !ap.d)) return `« ${a.t} » est une dépense : elle a un jour, pas d'heure.`;
    x.date = dec
      ? dec.mois
        ? Dettes.mois(o.date, dec.mois)
        : plus(o.date, dec.jours)
      : jourVise(ap.d, { passe: true, base: o.date });
  } else return "Cette ligne n'a pas de date : il n'y a rien à déplacer.";
  return (await changerDit(ref, x, lot, fois)) + suite;
}
/* Le programme répète chaque jour, chaque semaine, chaque mois ou chaque année. Le reste se note une seule fois, et Jarvis le dit. */
const RARE = new RegExp(
  `\\s*,?\\s*\\b(?:(?:de |a |du )?(?:chaque|tous les|toutes les) (?:trimestres?|semestres?|\\d+ (?:jours|semaines|mois|ans))|(?:une? |le )?(?:semaine|mois|jour|${JS}) sur deux|(?:le |chaque )?(?:premier|1er|deuxieme|troisieme|quatrieme|dernier) (?:${JS})s? (?:de chaque|du) mois)\\b`
);
function uneSeuleFois(t) {
  const r = plat1(t).match(RARE);
  if (!r) return { t, une: "" };
  const dit = t.slice(r.index, r.index + r[0].length).replace(/^[\s,]*(?:de |à |a |du |une? |le )?/i, ""),
    j = r[0].match(/(?:lun|mar|mercre|jeu|vendre|same)di|dimanche/)?.[0] || "";
  return {
    t: `${t.slice(0, r.index)} ${j} ${t.slice(r.index + r[0].length)}`.replace(/\s+/g, " ").trim(),
    une: ` Une seule fois : je ne sais pas répéter « ${dit} ».`
  };
}

/* « loyer tous les mois », « tous les 12 mars » : une répétition au mois ou à l'année se note sans verbe. */
const x0 = z =>
  /\b(?:chaque|tous les|toutes les) (?:mois|an|ans|annees?)\b|\b(?:chaque|tous les) \d{1,2}(?:er)? (?:du mois|janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)/.test(
    z
  ) && z.split(" ").length < 14;
const VERBES_FAITS = "(?:j'ai |on a |je viens (?:de |d'))(?:bien |enfin |deja |juste )?";
/* ============ Plusieurs rendez-vous dans une phrase ============ */
/* « Kiné mardi 5 janvier 12h et vendredi 8 janvier à 12h » : une phrase complète par rendez-vous, ou null s'il n'y en a qu'un.
   On ne coupe à « et », « puis » ou une virgule que si chaque morceau a son jour ou son heure : « dîner avec Paul et Marie vendredi 20h » reste entier.
   Ce qui manque à un morceau (titre, jour, heure, mois) vient de ses voisins. */
const plusieursRdv = (() => {
  const JR = "(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?",
    MO =
      "(?:janv(?:ier)?|fevr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|aout|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?)\\b\\.?(?: \\d{4}\\b)?";
  const HE = "\\d{1,2} ?(?:heures?|h|:)(?: ?\\d{2})?(?![a-z0-9])",
    X = (r, f = "") => new RegExp("(?<![a-z0-9'-])" + r, f);
  const HEURE = [X(`de ${HE} ?(?:a|-|jusqu'a) ?${HE}`), X(`${HE} ?- ?${HE}`), X(`(?:a |vers )?(?:${HE}|midi\\b)`)],
    DUREE = X("pour \\d+ ?(?:minutes?|min|mn|heures?|h)(?: ?\\d{2})?(?![a-z0-9])");
  const DATE = [
    X(`(?:(?:tous les|chaque|le|les|ce) )?(?:${JR} )?(?:le )?\\d{1,2}(?:er)? ${MO}`),
    X(`(?:(?:le|les) )?(?:${JR} )?\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?(?![0-9])`),
    X(`(?:(?:le|les) )?${JR} \\d{1,2}(?:er)?(?![a-z0-9:€])(?! ?(?:h|heures?|euros?|€)\\b)`),
    X(`(?:(?:tous les|chaque|le|les|ce) )?${JR}(?: prochaine?| en huit)?(?![a-z0-9])`),
    X("(?:apres-demain|demain|aujourd'hui)(?: (?:matin|midi|soir))?(?![a-z0-9])"),
    X("dans \\d+ (?:jours?|semaines?)(?![a-z0-9])")
  ];
  const NU = /^(.*?)(?:(?:^|\s)(?:le |les )?)(\d{1,2}(?:er)?)$/;
  const lire = m => {
    let z = plat1(m).replace(/’/g, "'"),
      t = m;
    const prend = L => {
      for (const r of [L].flat()) {
        const x = z.match(r);
        if (x) {
          const v = t.slice(x.index, x.index + x[0].length).trim(),
            vide = " ".repeat(x[0].length);
          t = t.slice(0, x.index) + vide + t.slice(x.index + x[0].length);
          z = z.slice(0, x.index) + vide + z.slice(x.index + x[0].length);
          return v;
        }
      }
      return "";
    };
    const dur = prend(DUREE),
      d = prend(DATE),
      h = prend(HEURE);
    let titre = t.replace(/\s+/g, " ").trim();
    for (let a = ""; a !== titre;) {
      a = titre;
      titre = titre
        .replace(/^(?:à|a|le|les|de|aussi|encore|ensuite|un autre|une autre|[,:;-])(?:\s+|$)/i, "")
        .replace(/(?:^|\s+)(?:à|a|le|les|de|aussi|encore|également|[,:;-])$/i, "")
        .replace(/[ ,:;]+$/, "")
        .trim();
    }
    return { titre, d, h, dur };
  };
  return phrase => {
    const brut = phrase.replace(/\s+/g, " ").trim(),
      M = brut.split(/\s*[,;]\s*(?:et |puis |ensuite )?\s*|\s+(?:et(?: puis)?|puis|ainsi que|&)\s+/i).filter(Boolean);
    if (M.length < 2 || M.length > 12 || RARE.test(plat1(brut))) return null;
    const L = M.map(lire);
    /* « mardi 5 et vendredi 8 janvier », « les 5, 8 et 12 janvier » : le mois vient du morceau suivant. */
    const moisDe = d => plat1(d).match(new RegExp(`\\d{1,2}(?:er)? (${MO})`))?.[1] || "";
    let mois = "";
    for (let i = L.length - 1; i >= 0; i--) {
      const x = L[i],
        a = moisDe(x.d);
      if (a) {
        mois = a;
        continue;
      }
      if (!mois) continue;
      if (/[a-z] \d{1,2}(?:er)?$/i.test(x.d)) {
        x.d += " " + mois;
        continue;
      }
      const n = !x.d && x.titre.match(NU);
      if (n && +n[2].replace("er", "") <= 31) {
        x.titre = n[1].replace(/\s+(?:le|les)$/i, "").trim();
        x.d = n[2] + " " + mois;
        continue;
      }
      mois = "";
    }
    if (L.some(x => !x.d && !x.h)) return null;
    const suit = i => !L[i].titre; // même titre que le précédent
    if (!L[0].titre) {
      const k = L.find(x => x.titre);
      if (!k) return null;
      const seul = L.filter(x => x.titre).length === 1;
      if (!seul) return null;
      L[0].titre = k.titre;
      if (k !== L[0]) k.titre = "";
    }
    const groupe = L.map(() => 0);
    for (let i = 1; i < L.length; i++) groupe[i] = groupe[i - 1] + (suit(i) ? 0 : 1);
    for (let i = 1; i < L.length; i++) {
      if (suit(i)) L[i].titre = L[i - 1].titre;
      if (!L[i].d) L[i].d = L[i - 1].d;
      else {
        const r = plat1(L[i - 1].d).match(/^(?:tous les|chaque) /);
        if (r && groupe[i] === groupe[i - 1] && new RegExp(`^${JR}$`).test(plat1(L[i].d))) L[i].d = r[0] + L[i].d;
      }
    }
    for (const c of ["h", "dur"]) {
      for (let i = L.length - 2; i >= 0; i--) if (!L[i][c] && groupe[i] === groupe[i + 1]) L[i][c] = L[i + 1][c];
      for (let i = 1; i < L.length; i++) if (!L[i][c] && groupe[i] === groupe[i - 1]) L[i][c] = L[i - 1][c];
    }
    if (L.some(x => !x.d)) return null;
    const R = [...new Set(L.map(x => [x.titre, x.d, x.h, x.dur].filter(Boolean).join(" ")))];
    return R.length > 1 ? R.map((t, i) => ({ t, h: !!L[i].h })) : null;
  };
})();

async function comprendre(q0, lot) {
  const q = q0
      .normalize("NFC")
      .replace(/[’`]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^(?:ok |dis |hey |salut |bonjour )?(?:cortex|jarvis)[ ,:]+/i, ""),
    s = plat1(q),
    nu1 = s.replace(/[ ?.!]+$/, "");
  let m;
  {
    const c = await cockpitDit(s, lot);
    if (c !== null) return c;
  }
  /* « j'ai médité et j'ai acheté du lait », « 12 € boulangerie, 5 € pharmacie » : une demande après l'autre. */
  const P1 = q.split(/\s*(?:[.;,]|,?\s+(?:et|puis))\s+(?=(?:j'ai|je viens|on a|je n'ai)\s)/i).filter(p => p.trim()),
    P2 = enchainees(/\n/.test(q0.trim()) ? q0 : q) || (P1.length > 1 ? P1 : null);
  if (P2) {
    const R = [],
      questions = [];
    attente1 = null;
    for (const p of P2) {
      const r = (await comprendre(p, lot)) ?? `Je n'ai pas compris « ${p.trim()} ».`;
      if (attente1) questions.push({ t: r, a: attente1 });
      else R.push(r);
      attente1 = null;
    }
    if (questions.length) R.push(uneParUne(questions));
    return R.every(r => /^Je n'ai pas compris/.test(r)) ? null : [...new Set(R)].join("\n");
  }
  const attendue = attente1;
  if (attente1 && Date.now() - attente1.h < 6e5) {
    const x = preparerDepense(q),
      c = await parlerCourses(x?.q || q, lot, x || {});
    if (c) return c;
  }
  const question =
    /\?\s*$|^(?:est-ce|qu|combien|ou (?:en|j'en)|quel|comment|c'est quoi|j'ai quoi|ai-je|dis-moi (?:si|com|qu)|donne|montre|affiche|rappelle-moi (?:ce|mon|ma|mes|le|la|les)\b)/.test(
      s
    );

  if (
    /^(?:annule[rz]?|defais|enleve ca|retour en arriere)(?: (?:ca|cela|tout|tout ca|la derniere action|le dernier|la derniere))?$/.test(
      nu1
    )
  ) {
    const id = Object.keys(retours).at(-1);
    if (!id) return "Il n'y a rien à annuler depuis l'ouverture de Cortex.";
    const x = msgs().find(m => m.f?.r === id && !m.f.a);
    if (!annuler(id))
      return "Je n'ai pas pu annuler : tes données ont changé depuis. Corrige directement dans l'appli.";
    if (x) ecrire(msgs().map(y => (y.id === x.id ? { ...y, f: { L: y.f.L, a: 1 } } : y)));
    return x ? "C'est annulé : " + x.f.L.join(", ") + "." : "La dernière action est annulée.";
  }

  {
    const c = await aCorriger(q, nu1, lot);
    if (c) return c;
    if (c === false)
      return sample
        ? null
        : "Je ne trouve pas de quoi tu parles dans ton programme, ta liste, ton journal ou tes notes. Redis-le avec le nom exact, ou cherche-le avec la loupe.";
  }

  /* --- Une dépense avec son jour, le compte joint ou un montant sans « € » --- */
  if (!question && COMPTEJ.test(s) && /\b(?:virements?|vire|verse|transfere|transfert)\b/.test(s))
    return "Je ne note pas les virements vers le compte joint : le journal compte déjà ta moitié de chaque dépense faite avec ce compte. Sinon, l'argent serait compté deux fois.";
  {
    const x = question ? null : preparerDepense(q);
    if (x?.dates > 1)
      return "Je vois plusieurs jours pour cette dépense. Redis-les une par une, avec le montant de chacune.";
    if (x && (x.joint || x.date || x.q !== q)) {
      const c = await parlerCourses(phraseAchat(x.q) || x.q, lot, x);
      if (c) return c;
    }
  }

  /* --- Liens entre les données : « est-ce que je fais plus mes quêtes quand je dors bien ? » --- */
  if (/\bliens?\b.*\b(?:donnees|chiffres|habitudes)\b|\bcorrelations?\b/.test(nu1)) {
    ouvrirLiens();
    lot.muet = true;
    return liensDits();
  }
  if ((m = nu1.match(/^(.*?)\b(?:quand|lorsque|les jours ou|apres|si)\b (.*)$/))) {
    const x = /\b(?:dors|dormi|nuits?|sommeil)\b/.test(m[2])
        ? "nuit"
        : /\b(?:marche\w*|pas)\b/.test(m[2])
          ? "pas"
          : /\b(?:seances?|sport|entrain\w*|muscu)\b/.test(m[2])
            ? "seance"
            : null,
      y = /\bquetes?\b/.test(m[1])
        ? "quetes"
        : /\bshugyo\b|\bengagements?\b/.test(m[1])
          ? "shugyo"
          : /\bdepens\w*\b/.test(m[1])
            ? "depenses"
            : /\bechecs?\b/.test(m[1])
              ? "echecs"
              : /\b(?:seances?|sport|entrain\w*)\b/.test(m[1])
                ? "seance"
                : /\b(?:dors|sommeil|nuits?)\b/.test(m[1])
                  ? "nuit"
                  : null;
    if (question && PAIRES.some(p => p[0] === x && p[1] === y)) return liensDits(x, y);
  }
  /* --- « cherche garage », « où j'ai noté le code ? » : dans tout Jarvis, pas dans les mails ni sur internet --- */
  if (
    (m = nu1.match(
      /^(?:(?:re)?cherche[rz]?(?:-moi)?|(?:re)?trouve[rz]?(?:-moi)?|ou (?:est-ce que )?(?:j'ai|ai-je) (?:note|mis|ecrit|range))\s+(?:partout |dans (?:cortex|jarvis|mes (?:notes|donnees)) )?(.{2,})$/
    )) &&
    !/\b(?:mails?|gmail|internet|web|google|en ligne)\b/.test(s)
  ) {
    const t = fin1(q.replace(/[ ?.!]+$/, ""), m, 1).replace(
        /^(?:(?:le|la|les|mon|ma|mes|un|une|des|du|de)\s+|l'|d')/i,
        ""
      ),
      R = trouverPartout(t, await fonds());
    if (R.length) ouvrirRecherche(t);
    lot.muet = R.length > 0;
    return rechercheDite(t, R);
  }

  /* --- Mesures --- */
  if (
    !question &&
    (m = enChiffres(s).match(
      /^(?:(?:ce matin,? )?je (?:pese|fais)|(?:note )?(?:mon |le )?poids(?: du jour| de ce matin| ce matin)?(?: est de)?|(?:note )?(?:ma )?pesee(?: du jour| de ce matin)?(?: est de)?|j'ai pese|je suis a)?[ :]*(\d{2,3}(?:\.\d+)?) ?(?:kg|kilos?)(?: ?(?:et )?(\d))?(?: ce matin| aujourd'hui)?[ .!]*$/
    ))
  ) {
    const { r } = await faire(
      () => agir("train", "peser", +m[1] + (m[2] && !m[1].includes(".") ? +m[2] / 10 : 0)),
      lot
    );
    lot.L.push(`Pesée : ${N1.format(r.kg)} kg`);
    return `Pesée notée : ${N1.format(r.kg)} kg, tendance ${N1.format(r.tendance)} kg.`;
  }
  if (!question && /\bdormi\b|\bsommeil\b|^(?:nuit|ma nuit)\b/.test(s)) {
    const h = dureeDite(s);
    if (h === null)
      return /\bdormi\b/.test(s) ? "Combien d'heures ? Redis-le avec la durée, par exemple « j'ai dormi 7h30 »." : null;
    if (h > 14) return "Je note une nuit de 14 heures au plus.";
    const { r } = await faire(() => agir("hub", "sommeil", h), lot);
    lot.L.push("Sommeil : " + heuresTxt(r));
    return `Nuit notée : ${heuresTxt(r)}.`;
  }
  if (
    !question &&
    (m = enChiffres(s).match(/^(?:j'ai (?:fait|marche) )?(\d{1,3}(?: ?\d{3})?) pas(?: (aujourd'hui|hier))?[ .!]*$/))
  ) {
    const n = +m[1].replace(" ", ""),
      d = m[2] === "hier" ? plus(jour(), -1) : jour();
    exige("hub");
    await faire(() => agir("hub", "pas", n, d), lot);
    lot.L.push(`Pas : ${NF.format(n)}`);
    return `C'est noté : ${NF.format(n)} pas${m[2] === "hier" ? " hier" : " aujourd'hui"}.`;
  }
  if (/^(?:mes|le nombre de) pas$|\bcombien\b.*\bde pas\b|\bnombre de pas\b/.test(nu1)) return DIT.pas();
  if (/\b(?:combien|quel)\b.*\b(?:pese|poids)\b|^(?:mon )?poids$/.test(nu1)) return DIT.poids();
  if (/\b(?:combien|comment)\b.*\b(?:dormi|sommeil|dors)\b|^(?:mon )?sommeil$/.test(nu1)) return DIT.sommeil();

  /* --- Argent --- */
  if (
    /\bcourses\b/.test(s) &&
    /\bbudget\b|\bcombien\b.*\breste\b|\breste\b.*\bcombien\b/.test(s) &&
    !/\b(?:acheter|prendre|articles?)\b/.test(s)
  )
    return DIT.budgetCourses();
  /* « je peux m'offrir un casque à 150 € ? » */
  if (
    (m = s.match(
      /\b(?:(?:je|on) (?:peux|peut|pourrais|pourrait)|puis-je|pourrais-je|peut-on|(?:ai-je|j'ai|on a|a-t-on) les moyens)\b.*?\b(?:offrir|acheter|payer|permettre|depenser|commander|moyens(?= (?:de|d'|pour)))\b(.*)/
    ))
  ) {
    const chiffres = enChiffres(m[1]),
      prix = chiffres.match(/(\d[\d ]*(?:\.\d{1,2})?) ?(?:€|euros?|balles)(?: ?(\d{2})(?!\d))?/),
      quoi = fin1(q, m, 1)
        .replace(
          /\s*(?:qui (?:co[uû]te|vaut)\s+|(?:à|a|pour|de|environ|co[uû]tant)\s+)*\d[\d .,]*(?:€|euros?|balles)(?:\s*\d{2})?/i,
          " "
        )
        .replace(/^\s*(?:(?:de|d'|pour|en|dans|m'|me|l')\s*(?:acheter|offrir|payer)?\s*)?/i, "")
        .replace(/\b(?:ce mois-ci|aujourd'hui|maintenant|cette semaine|quand m[êe]me)\b/gi, " ")
        .replace(/[ ?!.]+$/, "")
        .replace(/\s+/g, " ")
        .trim(),
      nom = quoi.replace(/^(?:un|une|des|du|de la|le|la|les|ce|cette|ces|cet)\s+/i, "");
    if (prix) {
      exige("fin");
      return achatDit(
        +prix[1].replace(/ /g, "") + (prix[2] && !prix[1].includes(".") ? +prix[2] / 100 : 0),
        nom.length > 1 ? nom.slice(0, 60) : ""
      );
    }
    if (nom.length > 1 && !/\bcombien\b|\bdepenser\b/.test(s)) {
      exige("fin");
      return demanderSuite(`À quel prix, ${quoi} ?`, async r => {
        const v = prixDit(r);
        return v > 0 ? achatDit(v, nom.slice(0, 60)) : null;
      });
    }
  }
  if (
    (question ||
      /^(?:(?:mes|les|le|liste|total|cout|de|des|du) )*(?:abonnements?|charges? fixes?|paiements? recurrents?)\b/.test(
        s
      )) &&
    /\babonnements?\b|\bcharges? fixes?\b|\b(?:paiements?|prelevements?|depenses?) (?:recurrent\w*|fixes?|qui revien\w*)\b/.test(
      s
    ) &&
    !(
      /\b(?:depense|paye)/.test(s) &&
      /\b(?:mois|semaine|annee|hier|aujourd'hui|en (?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec))/.test(
        s
      ) &&
      !/\bpar (?:mois|an)/.test(s)
    ) &&
    !/^(?:ouvre|affiche|montre|va)\b/.test(s) &&
    !/\b(?:a venir|prochains?|prochaines?|bientot|tombe\w*|arrivent)\b/.test(s)
  )
    return DIT.abonnements(s);
  if (
    /\b(?:combien|que|qu'est-ce que|il me)\b.*\b(?:reste|puis-je (?:encore )?depenser|peux (?:encore )?depenser)\b|\breste a (?:vivre|depenser)\b|^budget (?:par|du) jour/.test(
      nu1
    ) &&
    !/\b(?:acheter|prendre|courses|articles?|seances?|quetes?|faire|jours?)\b/.test(s.replace(/par jour|du jour/, ""))
  )
    return DIT.reste();
  if (
    (question || /^(?:(?:le|les|l'|mes) )?(?:prix|evolution|hausses?)\b/.test(s)) &&
    /\b(?:prix|coute|coutent|vaut|valent|hausses?|augmente\w*)\b/.test(s) &&
    !/\b(?:mois|semaine|annee|repas|recettes?|plats?|menu|budget)\b/.test(s)
  ) {
    if (
      /\b(?:prix|hausses?|augmente\w*)\b/.test(s) &&
      /\b(?:augmente\w*|hausses?|monte\w*|evolution|bouge\w*|baisse\w*|mes prix|les prix|des prix)\b/.test(s) &&
      !/\b(?:du|de la|de l'|d')\s?(?!s?prix)[a-z]+\b.*\?/.test(
        s.replace(/\b(?:dans|de) (?:mes |les |la liste (?:de |des ))?courses\b/, "")
      )
    )
      return DIT.prix();
    const objet = nu1
      .replace(/^.*?\b(?:prix|coute(?:nt)?|vaut|valent|hausses?|augmente(?:nt)?)\b/, " ")
      .replace(
        /^\s*(?:(?:est|sont|a|ont|sur|en ce moment|du|de la|des|de|le|la|les|un|une)\s+|(?:de l'|d'|l')\s*)*(?:(?:kilos?|litres?|paquets?|boites?|briques?|filets?|sachets?) (?:de |d'))?/,
        ""
      )
      .trim();
    if (objet.length > 2) {
      const c = lireAchats(objet).L,
        A = c.length === 1 ? chercherArticles(c[0], await agir("courses", "prixReleves")) : [],
        x = A.length === 1 && A[0].length === 1 && (await DIT.prix(A[0][0].id));
      if (x) return x;
    }
  }
  if (
    (question || /^(?:mes |total (?:des |de mes )?)?depenses\b/.test(s)) &&
    /\b(?:depens\w*|coute\w*|paye\w*)\b/.test(s)
  )
    return DIT.depenses(nu1);
  if (
    !question &&
    (m = s.match(
      /^(?:j'ai (?:recu|touche|gagne|encaisse)|(?:note )?(?:mon |le )?(salaire|loyer recu|prime|remboursement)(?: recu)?)\b(.*)$/
    ))
  ) {
    const e = enChiffres(m[0]).match(/(\d+(?:[ .]\d{3})*(?:\.\d{1,2})?) ?(?:€|euros?)/),
      n = e && +e[1].replace(/[ ](?=\d{3})/g, "");
    if (n > 0) {
      const mot =
        m[1] ||
        (m[2].match(/(?:€|euros?)\s+(?:de |d'|pour )?(?:mon |ma |le |la |l'|du )?([a-z]+)/) ||
          m[2].match(/(?:mon|ma|le|la|un|une)\s+([a-z]+)/))?.[1] ||
        "";
      exige("fin");
      return noterMouvement("revenu", mot, n, mot && majus(mot), lot);
    }
  }
  if (
    !question &&
    (m = enChiffres(s).match(
      /^(?:j'ai )?(?:mis|epargne|place|verse|vire|mets) (?:.*? )?(\d+(?:\.\d{1,2})?) ?(?:€|euros?)(?: (?:de cote|sur|dans|en|au)\s*(.*))?$/
    )) &&
    /\b(?:cote|epargne|livret|pea|assurance|place|epargn\w*)\b/.test(s)
  ) {
    exige("fin");
    return noterMouvement(
      "epargne",
      (m[2] || "").replace(/^(?:mon |ma |le |la |l')/, "").split(" ")[0],
      +m[1],
      "",
      lot
    );
  }
  if (!question && (m = phraseAchat(q))) return parlerCourses(m, lot);

  /* --- Décider --- */
  if (
    /\b(?:que|quoi|qu'est-ce que)\b.*\b(?:faire|fais|fait)\b.*\b(?:maintenant|premier|d'abord|la)\b|\b(?:maintenant|d'abord|en premier)\b.*\b(?:faire|fais)\b|^(?:et )?maintenant$|\bpar quoi (?:je )?commence|\bprochaine (?:action|chose|etape)\b|^(?:quoi|que) faire$|^je fais quoi$/.test(
      nu1
    )
  )
    return maintenantDit();
  /* « bilan du mois », « mon bilan de novembre », « mon mois s'est bien passé ? » */
  if (
    !/^(?:ajoute|note|rappelle)/.test(s) &&
    (new RegExp(`\\bbilan\\b.*\\b(?:mois|mensuel|${MOISN.join("|")})\\b`).test(nu1) ||
      /\bmon mois s'est passe\b|\bs'est passe (?:mon|le) mois\b|\bou j'en suis\b.*\bmois\b/.test(nu1)) &&
    !/\b(?:argent|budget|finances?|depenses?)\b/.test(nu1)
  ) {
    const pm = periode(s).du.slice(0, 7),
      b = bilanMois(
        /\bmois (?:dernier|passe|precedent)\b/.test(s) || MOISN.some(x => new RegExp(`\\b${x}\\b`).test(s))
          ? pm
          : /\bce mois\b/.test(s)
            ? jour().slice(0, 7)
            : undefined
      );
    if (/^(?:ouvre|affiche|montre|voir|va)\b/.test(nu1)) {
      ouvrirBilanMois(b.mois);
      lot.muet = true;
      return "J'ouvre le bilan du mois.";
    }
    return bilanMoisDit(b);
  }
  /* « bilan de l'année », « bilan 2026 », « comment s'est passée mon année ? » */
  if (
    !/^(?:ajoute|note|rappelle)/.test(s) &&
    (/\bbilan\b.*\b(?:annee|annuel|an|20\d\d)\b/.test(nu1) ||
      /\b(?:mon annee|mon an|l'annee) s'est (?:bien |mal )?passee?\b|\bs'est passee? (?:mon|l')\s?(?:annee|an)\b|\bou j'en suis\b.*\bannee\b|^mon annee(?: 20\d\d)?$/.test(
        nu1
      )) &&
    !/\b(?:argent|budget|finances?|depenses?)\b/.test(nu1)
  ) {
    const n = +(nu1.match(/\b(20\d\d)\b/)?.[1] || 0),
      an = new Date().getFullYear(),
      a =
        n ||
        (/\b(?:annee|an) (?:derniere?|passee|precedente)\b/.test(nu1)
          ? an - 1
          : /\bcette annee\b/.test(nu1)
            ? an
            : anneeParDefaut());
    if (a > an) return `${a} n'a pas encore commencé.`;
    if (/^(?:ouvre|affiche|montre|voir|va)\b/.test(nu1)) {
      ouvrirBilanAnnee(a);
      lot.muet = true;
      return "J'ouvre le bilan de l'année.";
    }
    return bilanAnneeDit(bilanAnnee(a));
  }
  if (
    /\bbilan\b.*\bsemaine\b|\bsemaine\b.*\bbilan\b|\bou j'en suis\b.*\bsemaine\b|^(?:mon |le |fais (?:le|mon) )?bilan$|\bma semaine s'est passee\b/.test(
      nu1
    ) &&
    !/^(?:ajoute|note|rappelle)/.test(s)
  ) {
    const b = bilanSemaine();
    return b.lignes.length ? bilanDit(b) : null;
  }
  if (
    /^(?:ou (?:est-ce que )?j'en suis|(?:fais(?:-moi)? |donne(?:-moi)? )?(?:le |un |mon )?(?:point|brief(?:ing)?|resume)(?: du jour| de (?:la |ma )?journee)?)$/.test(
      nu1
    )
  )
    return DIT.point();
  if (
    (question || /^(?:le |mon |mes )?(?:menu|repas|diner|dejeuner)\b/.test(s)) &&
    /\b(?:mange|manger|menu|repas|dine|diner|dejeune|dejeuner|cuisine|cuisiner|a table)\b/.test(s) &&
    !/\b(?:combien|cout\w*|recette)\b/.test(s) &&
    (question || !/\b\d{1,2} ?(?:h|heures?|:\d\d)/.test(s)) // « dîner avec Paul vendredi 20h » est un rendez-vous
  )
    return DIT.repas(s);
  if (
    (question || /^(?:le |mon |ma |notre )?(?:programme|agenda|planning|journee)\b/.test(s)) &&
    /\b(?:programme|agenda|planning|prevus?|rendez-vous|rdv|journee|evenements?)\b/.test(s) &&
    !/\b(?:propose|google|organise|mails?)\b/.test(s)
  )
    return DIT.programme(s);

  /* --- Séance --- */
  if (
    /^(?:lance|demarre|commence|on (?:lance|commence|y va)|go)\b.*\b(?:seance|entrainement|muscu|sport|entraine)\b/.test(
      nu1
    )
  ) {
    const x = exige("train");
    lot.ouvre = ["train"];
    if (x.en_cours) {
      lot.ouvre = ["train", "train"];
      return "Ta séance est déjà en cours.";
    }
    const n = x.restantes.find(r => s.includes(sansAcc(r.nom))) || x.restantes[0];
    if (!n) {
      lot.ouvre = ["train", "sessions"];
      return "Toutes les séances de la semaine sont faites. Choisis-en une si tu veux continuer.";
    }
    await agir("train", "demarrer", n.id);
    return `C'est parti : ${n.nom}.`;
  }
  if (
    !question &&
    new RegExp(
      `^${VERBES_FAITS}(?:fait|faire|fini|finir|termine[r]?) (?:ma |la |une |mon )?(?:seance|muscu|entrainement|sport|renforcement)\\b`
    ).test(s)
  ) {
    const r = await compterSeance(lot);
    if (r?.deja) return `Ta séance du jour est déjà comptée dans « ${r.q.nom} ».`;
    if (r) {
      lot.L.push(r.r);
      return `C'est compté : ${r.r}. Le détail de la séance se note dans Sport.`;
    }
  }

  /* --- Prélèvements à venir --- */
  if (
    (question &&
      /\b(?:prelevements?|preleve\w*|debite\w*|abonnements?|charges?|factures?)\b/.test(s) &&
      /\b(?:a venir|prochains?|prochaines?|bientot|arrivent|tombent?|va|vont|sera|seront|semaine|quand)\b/.test(s)) ||
    /^(?:(?:mes|les|quels?) )?(?:prochains |prochaines )?prelevements?(?: (?:a venir|prochains|de la semaine|du mois))?$/.test(
      nu1
    )
  ) {
    exige("fin");
    const n = /\bmois\b/.test(s) ? 30 : /\bsemaine\b/.test(s) ? 7 : 30,
      L = prelevementsAVenir(n);
    return L.length
      ? `Dans les ${n} jours, ${euros(arr(L.reduce((t, a) => t + a.montant, 0)))} en tout :\n` +
          L.slice(0, 12)
            .map(a => "- " + prelevement(a))
            .join("\n") +
          (L.length > 12 ? `\n- et ${L.length - 12} de plus` : "")
      : `Je ne vois aucun prélèvement dans les ${n} jours. Je les repère quand un même paiement revient trois fois dans ton journal.`;
  }

  /* --- Sa voix --- */
  if (/^(?:change[rz]?|choisi[rs]?|modifie[rz]?) (?:de |ta |la |ma )?voix\b/.test(nu1)) {
    lot.ouvre = ["reglages", "jarvis"];
    lot.muet = true;
    return aVoix() ? "J'ouvre le choix de la voix." : "Je ne peux pas lire à voix haute ici.";
  }
  if (
    (m = nu1.match(/^parle (?:un peu |beaucoup )?(plus vite|moins vite|plus lentement|moins lentement|normalement)$/))
  ) {
    const i = DEBITS.findIndex(d => +d[0] === +debit()),
      k =
        m[1] === "normalement"
          ? 1
          : Math.max(0, Math.min(DEBITS.length - 1, i + (/^(?:plus vite|moins lentement)$/.test(m[1]) ? 1 : -1)));
    if (k === i && aVoix()) return `C'est déjà la vitesse « ${DEBITS[k][1].toLowerCase()} ».`;
    const { r } = await faire(() => changerReglage("debit", DEBITS[k][0]), lot);
    lot.L.push("Vitesse de lecture : " + r);
    return `Vitesse de lecture : ${r.toLowerCase()}.`;
  }

  /* --- Ticket de caisse, relevé bancaire, calendrier du téléphone --- */
  if (
    /^(?:je (?:veux|voudrais|peux) |j'ai )?(?:coll\w*|scann?e\w*|importe\w*|ajoute\w*|note\w*|lire|lis|un|mon)\b.*\btickets?\b(?! resto| restaurant| de (?:metro|bus|train|tram))(?: de (?:caisse|courses))?$/.test(
      nu1
    )
  ) {
    lot.ouvre = ["courses", "ticket"];
    lot.muet = true;
    return "J'ouvre le ticket de caisse. Copie son texte depuis la photo, puis touche « Coller le ticket ».";
  }
  if (
    /^(?:je (?:veux|voudrais|peux) )?(?:importe\w*|charge\w*|reprend\w*|integre\w*|ajoute\w*|lire|lis)\b.*\breleves?\b(?! d'eau| de note)/.test(
      nu1
    )
  ) {
    exige("fin");
    lot.ouvre = ["fin", "releve"];
    lot.muet = true;
    return "J'ouvre l'import du relevé.";
  }
  if (
    /^(?:je (?:veux|voudrais|peux) )?(?:importe\w*|reprend\w*|envoie\w*|envoyer|copie\w*|synchronise\w*|relie\w*|connecte\w*|mets?|mettre)\b.*\b(?:calendrier|agenda|planning|programme|evenements?|rendez-vous|rdv)\b.*\b(?:iphone|telephone)\b|^(?:je (?:veux|voudrais) )?(?:importe\w*|reprend\w*|mets? a jour|colle\w*|synchronise\w*)\b.*\b(?:sante|sommeil|pas)\b/.test(
      nu1
    )
  ) {
    exige("hub");
    lot.ouvre = ["hub", "calendrier"];
    lot.muet = true;
    return "J'ouvre le lien avec le calendrier et la santé du téléphone.";
  }

  if (
    (m = nu1.match(
      /^(?:je (?:veux|voudrais|peux) )?(?:ajoute\w*|cree\w*|creer|note\w*|ecri\w*|enregistre\w*|colle\w*|importe\w*|nouvelle)\s+(?:(?:une |ma |la |une nouvelle )?(?:nouvelle )?)?recette(?: perso(?:nnelle)?)?(?:\s+(?:de |du |des |d'|pour )?(?:la |le |les |l')?(.{3,}))?$/
    ))
  ) {
    const n = m[1] ? majus(fin1(q.replace(/[ ?.!]+$/, ""), m, 1)) : "";
    exige("courses");
    await agir("courses", "preparerRecette", { n });
    lot.ouvre = ["courses", "ajoutRecette"];
    lot.muet = true;
    return "J'ouvre une nouvelle recette. Écris les ingrédients un par ligne, ou touche « Coller une recette ».";
  }

  /* --- Ouvrir un écran --- */
  if (
    (m = nu1.match(
      /^(?:ouvre(?:-moi)?|va (?:a|dans|sur|voir)|montre(?:-moi)?|affiche(?:-moi)?|emmene-moi (?:a|dans|sur))\s+(?:l'appli |l'onglet |l'ecran )?(.+)$/
    ))
  ) {
    const x = AUTRES.find(([r]) => r.test(m[1]));
    if (x) {
      const [k, e] = x[1].split(":");
      lot.muet = true;
      if (k === "liens") {
        ouvrirLiens();
        return "J'ouvre les liens entre tes données.";
      }
      if (k === "recherche") {
        ouvrirRecherche();
        return "J'ouvre la recherche.";
      }
      if (k !== "reglages") exige(k === "quetes" ? "quetes" : k);
      lot.ouvre = [k, e];
      lot.muet = true;
      return `J'ouvre ${k === "reglages" ? "les réglages" : APPS[k].n + (FENETRES[k]?.[e] ? ", " + FENETRES[k][e][1] : EC[k][e] && EC[k][e] !== APPS[k].n ? ", " + EC[k][e] : "")}.`;
    }
  }

  /* --- Priorité, mémoire, note --- */
  if (
    (m = s.match(
      /^(?:(?:ajoute|mets|note) (?:en |comme )?|ma |mes |la )?priorite(?: du jour| n(?:ume|°)?r?o? ?\d)?\s*(?:est |c'est |:|,|sera )?\s*(?:de |d')?(.{2,})$/
    )) &&
    !question
  ) {
    const { r } = await faire(() => agir("hub", "ajouterPriorite", majus(fin1(q, m, 1))), lot);
    lot.L.push("Priorité : " + r);
    return `Priorité posée : ${r}.`;
  }
  if ((m = s.match(/^(?:retiens|memorise|souviens-toi)(?: que| de| du| qu'| d')?\s*:?\s*(.+)$/))) {
    const t = fin1(q, m, 1);
    suivre(lot.ch, "M:" + memo(t), "");
    lot.L.push("Retenu : " + t);
    return "C'est retenu.";
  }
  if ((m = s.match(/^(?:note|ecris|prends en note|nouvelle note)(?: dans mes notes)?\s*(?:que |qu'|:)\s*(.{3,})$/))) {
    const t = majus(fin1(q, m, 1));
    const { r } = await faire(
      () => agir("hub", "note", t.length > 44 ? t.slice(0, 42).replace(/\s\S*$/, "") + "…" : t, t),
      lot
    );
    lot.L.push("Note : " + r);
    return `Note enregistrée dans Journée, Notes : ${r}` + (/[.…]$/.test(r) ? "" : ".");
  }

  /* --- « Ajoute du lait à la liste » : une liste de courses, sauf si la phrase parle d'une chose à faire --- */
  if (
    (m = s.match(
      /^(?:r?ajoute[rz]?|mets?|note) (.+?)(?: (?:a|sur|dans) (?:la |ma |mes )?(liste|courses)(?: (?:de |des )courses)?)?[ .!]*$/
    )) &&
    !/\ba faire\b|\btaches?\b/.test(s)
  ) {
    const partitif = /^(?:du |de la |de l'|des |d'autres |\d)/.test(m[1]);
    if (partitif || m[2]) {
      const L = lireAchats(m[1]).L,
        cat = partitif && L.length ? await agir("courses", "catalogue") : [],
        connu =
          L.length &&
          L.every(
            l =>
              chercherArticles(l, cat).length ||
              chercherArticles(
                l,
                cat.map(a => ({ ...a, pris: false }))
              ).length ||
              cat.some(a => decouper(a.nom).t[0] === decouper(l.nu).t[0])
          );
      if (m[2] === "courses" || (partitif && (connu || m[2])))
        return parlerCourses(
          `ajoute ${q.slice(m[0].indexOf(m[1]), m[0].indexOf(m[1]) + m[1].length)} à la liste de courses`,
          lot
        );
    }
  }
  const c = await parlerCourses(q, lot);
  if (c) return c;

  /* --- « J'ai médité », « j'ai appelé le garage » --- */
  if (
    /^(?:j'ai|on a|je viens|coche|c'est fait :)/.test(s) &&
    !/^j'ai (?:toujours |encore )?pas\b/.test(s) &&
    !question
  ) {
    const x = trouverQ(q),
      y = trouverFait(q);
    if (y && (!x || y.n > x.n)) {
      if (y.tache) cocherTache(y.tache, lot.ch);
      else await faire(y.fn, lot);
      lot.L.push(y.t + " : fait");
      return `Fait : ${y.t}.`;
    }
    if (x) {
      const { r } = await faire(
        () => (x.jour ? agir("quetes", "cocher", x.q.id, wd(new Date()), true) : agir("quetes", "compter", x.q.id, 1)),
        lot
      );
      lot.L.push(r + (x.jour ? " : fait" : ""));
      return x.jour ? `Quête cochée : ${r}.` : `C'est compté : ${r}.`;
    }
  }

  /* --- À faire et rendez-vous --- */
  const T = s.match(
      /^(?:(?:ajoute|note)(?: (?:a|dans|sur) (?:ma |la )?(?:liste|a faire))?|rappelle[- ]moi(?: (?:de|d'|qu'il faut|que je dois))?|pense[- ]?bete|(?:il )?faut (?:que je |penser a )?|je dois (?:penser a )?|n'oublie pas (?:de |d')?|(?:a|chose a) faire)\s*:?\s*(.+)$/
    ),
    aVenir =
      !question &&
      !/^(?:j'ai|je |on |il |elle |tu |nous |vous |ils |c'est|ce |ca |si |quand|pourquoi|merci|resume|propose|explique|ecris|cherche|trouve|planifie|organise)/.test(
        s
      );
  if (T || aVenir) {
    const brut0 = (T ? fin1(q, T, 1) : q)
      .replace(/^(?:de |d')/i, "")
      .replace(/\s+(?:à|a|dans|sur) (?:la |ma )?(?:liste|liste à faire)$/i, "")
      .replace(/[.!]+$/, "");
    const LR = plusieursRdv(brut0),
      RD = /^(?:r(?:en)?dez-vous|rdv|reunion|anniversaire|visite|dentiste|medecin|coiffeur|kine)\b/;
    if (LR && LR.every(x => x.h || RD.test(plat1(x.t)))) {
      const F = [];
      for (const { t: un } of LR) {
        const x = await agir("hub", "comprendre", un),
          t = majus(sansDate(un) || x.t?.trim() || un);
        await faire(() => agir("hub", "evenement", { ...x, t }), lot);
        const l = `${t}, ${x.date === jour() ? "aujourd'hui" : long(x.date)}${x.time ? " à " + x.time : ""}${x.rep != null ? ", " + repCourt(x.rep) : ""}`;
        lot.L.push(l);
        F.push(l);
      }
      return (
        `${F.length} rendez-vous ajoutés à ton programme :\n` +
        F.map(l => "- " + l).join("\n") +
        (/^(?:rappelle|n'oublie pas)/.test(s)
          ? "\n\nJe ne sonne pas : pour une alerte, passe par le calendrier du téléphone."
          : "")
      );
    }
    const { t: brut, une } = uneSeuleFois(brut0),
      z = plat1(brut),
      heure = /\b\d{1,2} ?(?:h|heures?|:\d\d)|\bmidi\b/.test(z),
      date =
        jourDit(z) !== null ||
        /\b\d{1,2}(?:er)? (?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)|\b\d{1,2}\/\d{1,2}\b|\bdans \d+ (?:jours?|semaines?)\b/.test(
          z
        ),
      repete = /\b(?:tous les|toutes les|chaque)\b/.test(z);
    const rappel = /^(?:rappelle|n'oublie pas)/.test(s),
      rdv =
        /^(?:r(?:en)?dez-vous|rdv|reunion|anniversaire|visite|dentiste|medecin|coiffeur|kine)\b/.test(z) ||
        (/^(?:ajoute|note)\b/.test(s) && date);
    const inf =
      date &&
      /^(?:deplacer|decaler|reporter|avancer|corriger|modifier|changer|remplacer|supprimer|effacer|enlever|retirer|annuler) /.test(
        z
      ); // « retirer le colis demain » : une chose à faire
    let seule = une;
    if (
      T ||
      inf ||
      (seule && date) ||
      (repete && x0(z)) ||
      (heure && (date || repete || z.split(" ").length < 6)) ||
      (rdv && date)
    ) {
      const x = date || heure || repete ? await agir("hub", "comprendre", brut).catch(() => null) : null;
      let t = majus(sansDate(brut) || x?.t?.trim() || brut);
      t = t.replace(/,? à partir(?: du| de)?$/i, "");
      if (x && (heure || rdv || repete || (seule && date))) {
        if (x.rep === "m") t = t.replace(/ le \d{1,2}(?:er)?$/, "");
        await faire(() => agir("hub", "evenement", { ...x, t }), lot);
        const quand = `${x.date === jour() ? "aujourd'hui" : long(x.date)}${x.time ? " à " + x.time : ""}${x.rep != null ? ", " + repCourt(x.rep) : ""}`;
        if (repete && x.rep == null && !seule) seule = " Une seule fois : je n'ai pas compris comment le répéter.";
        lot.L.push(`${t}, ${quand}`);
        if (rappel) lot.alerte = `${(lireVivant("hub")?.ev || []).at(-1)?.id}:${x.date}`;
        return `Ajouté à ton programme : ${t}, ${quand}.${seule}${rappel ? " Je ne sonne pas : pour une alerte, passe par le calendrier du téléphone." : ""}`;
      }
      if (T || inf) {
        suivre(lot.ch, "M:" + tache(t, x?.date), "");
        lot.L.push("À faire : " + t);
        return `Ajouté à ta liste À faire : ${t}${x ? ", pour " + long(x.date) : ""}.${seule}${rappel ? " Je ne sonne pas : pour une alerte, redis-le avec un jour et une heure." : ""}`;
      }
    }
  }
  if (attendue?.encore && !question && s.split(" ").length < 4) {
    attente1 = { ...attendue, h: Date.now() };
    return attendue.encore();
  } // pas une catégorie : on redemande, avec les choix
  return null;
}
