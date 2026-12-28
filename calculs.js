"use strict";
/* ============ Calculs, repris des applis (tests/modules.js les confronte aux vraies applis) ============ */
const XPQ = [
    0, 500, 1000, 2000, 2500, 4000, 6000, 8000, 10000, 15000, 20000, 25000, 30000, 50000, 70000, 80000, 110000, 140000,
    170000, 200000
  ],
  XPT = [
    0, 300, 700, 1200, 1800, 2600, 3500, 4500, 5600, 7000, 8600, 10500, 12500, 15000, 18000, 21500, 25500, 30000, 35000,
    41000
  ];
const niveau = (xp, T) => {
  let i = 0;
  while (i < 19 && xp >= T[i + 1]) i++;
  const l = i + 1;
  return {
    niveau: l,
    rang: l < 5 ? "E" : l < 9 ? "D" : l < 13 ? "C" : l < 16 ? "B" : l < 20 ? "A" : "S",
    xp,
    xp_prochain_niveau: T[i + 1] ?? null
  };
};
const PALIER = [
  "Ne plus rien donner",
  "Les premiers motifs",
  "Forcer le mat",
  "Calculer deux coups",
  "Attaquer le roi",
  "Jouer avec un plan",
  "Comprendre les structures",
  "Transformer l'avantage",
  "Au-delà de 2000"
];
/* Les répétitions du programme, comme dans le Dashboard. rep : "d" chaque jour, 0 à 6 chaque semaine, "m" chaque mois, "y" chaque année ; jm : le jour voulu quand un mois est trop court ; sauf : les jours retirés. */
const tombe = (e, d) => {
  if (e.sauf?.[d]) return false;
  if (e.date === d) return true;
  if (e.rep == null || d < e.date) return false;
  if (e.rep === "d") return true;
  if (typeof e.rep === "number") return wd(P(d)) === e.rep;
  if (e.rep === "y" && d.slice(5, 7) !== e.date.slice(5, 7)) return false;
  const x = P(d);
  return x.getDate() === Math.min(e.jm || +e.date.slice(8), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate());
};
const prochaine = (e, T = jour()) => {
  let d = e.date > T ? e.date : T;
  if (e.rep != null) for (let i = 0; i < 800; i++, d = plus(d, 1)) if (tombe(e, d)) return d;
  return e.date;
};
const REPS = { jour: "d", mois: "m", annee: "y" },
  repCourt = r =>
    r == null
      ? ""
      : r === "d"
        ? "chaque jour"
        : r === "m"
          ? "chaque mois"
          : r === "y"
            ? "chaque année"
            : "chaque semaine";
const repDit = e => {
  const j = e.jm || +e.date.slice(8),
    d = j === 1 ? "1er" : j;
  return e.rep === "m"
    ? `chaque mois, le ${d}${j > 28 ? " ou le dernier jour" : ""}`
    : e.rep === "y"
      ? `chaque année, le ${d} ${P(e.date.slice(0, 8) + "01").toLocaleDateString("fr-FR", { month: "long" })}`
      : typeof e.rep === "number"
        ? "chaque " + ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][e.rep]
        : repCourt(e.rep);
};
const src = s => (s.direct ? "en direct" : "ancienne copie du " + jour(s.ref));
const C = {
  hub() {
    const s = D("hub");
    if (!s) return null;
    const o = s.o,
      T = jour(),
      r = jour(s.ref),
      ev = o.ev || [];
    const occ = d =>
      ev
        .filter(e => tombe(e, d))
        .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))
        .map(e => ({
          id: String(e.id),
          titre: e.t,
          heure: e.time || null,
          duree_min: e.time ? e.dur || 60 : undefined,
          fait: !!e.done?.[d],
          ...(e.rep != null && { repete: repDit(e) })
        }));
    const st = o.sg?.start || "2026-11-28",
      n = ecart(st, r) + 1,
      nuits = [0, 1, 2, 3, 4, 5, 6].map(i => o.sleep?.[plus(r, -i)]).filter(Boolean);
    let run = 0,
      d = r;
    const c6 = k => (o.sg?.d?.[k]?.c || []).filter(Boolean).length;
    if (c6(d) < 6) d = plus(d, -1);
    while (c6(d) === 6) {
      run++;
      d = plus(d, -1);
    }
    return {
      source: src(s),
      date: r,
      prenom: o.name || "",
      mot_annee: o.word || "",
      aujourdhui: occ(T),
      sept_jours: [1, 2, 3, 4, 5, 6, 7]
        .map(i => ({ date: plus(T, i), evenements: occ(plus(T, i)) }))
        .filter(x => x.evenements.length),
      priorites: (o.pri || [])
        .map((p, i) => ({ rang: i, texte: p?.t, faite: !!p?.x }))
        .filter(p => p.texte && !p.faite),
      shugyo:
        n < 1
          ? { commence_dans: 1 - n }
          : n > 100
            ? { termine_le: plus(st, 99) }
            : { jour: n, engagements_tenus: c6(r), sur: 6, jours_pleins_de_suite: run },
      sommeil: {
        moyenne_h: nuits.length ? +(nuits.reduce((a, b) => a + b, 0) / nuits.length).toFixed(1) : null,
        nuits_notees: nuits.length
      },
      ...(Object.keys(o.pas || {}).length && {
        pas: (() => {
          const L = [1, 2, 3, 4, 5, 6, 7].map(i => o.pas[plus(T, -i)]).filter(Boolean);
          return {
            aujourdhui: o.pas[T] || null,
            moyenne_7_jours: L.length ? Math.round(L.reduce((a, b) => a + b, 0) / L.length) : null,
            jours_notes: L.length
          };
        })()
      }),
      objectifs: (o.goals || []).map(g => ({ texte: g.t, atteint: !!g.x }))
    };
  },
  quetes() {
    const s = D("quetes");
    if (!s) return null;
    const o = s.o,
      ti = wd(s.ref),
      ok = o.week.weekId === semISO(s.ref),
      ds = (o.week.dailies || []).filter(d => !d.paused),
      A = ds.filter(d => !d.dow || d.dow[ti] !== false),
      f = d => ok && d.days?.[ti] === true;
    let xp = 0;
    (o.history || []).forEach(h => (xp += h.xp || 0));
    [...(o.boss || []), ...(o.monthly || [])].forEach(b => {
      if (b.status === "accompli") xp += b.xp || 0;
    });
    xp += (o.vault?.xp || 0) + Object.keys(o.gates || {}).length * 75 + (o.loot?.xp || 0);
    const k = o.streak,
      m = jour(s.ref).slice(0, 7);
    return {
      source: src(s),
      date: jour(s.ref),
      semaine_cloturee_a_faire: !ok,
      faites: A.filter(f).length,
      total: A.length,
      quotidiennes: A.map(d => ({
        id: d.id,
        nom: d.label,
        xp: d.xp,
        moment: d.moment && d.moment !== "any" ? d.moment : undefined,
        faite: f(d),
        auto: d.auto || undefined,
        jours_faits_semaine: (d.days || []).filter(v => v === true).length
      })),
      hebdomadaires: (o.week.weeklies || [])
        .filter(w => !w.paused)
        .map(w => ({ id: w.id, nom: w.label, fait: w.current || 0, objectif: w.objective || 0 })),
      mensuelles_en_cours: (o.monthly || [])
        .filter(q => q.status !== "accompli" && (!q.month || q.month === m))
        .map(q => ({
          id: q.id,
          nom: q.label,
          compteur: q.target ? (q.cur || 0) + " sur " + q.target + (q.unit ? " " + q.unit : "") : undefined
        })),
      boss_en_cours: (o.boss || [])
        .filter(q => q.status !== "accompli")
        .map(q => ({
          id: q.id,
          nom: q.label,
          compteur: q.target ? (q.cur || 0) + " sur " + q.target + (q.unit ? " " + q.unit : "") : undefined
        })),
      serie_jours: k && k.last >= plus(jour(s.ref), -1) ? k.count : 0,
      ...niveau(xp, XPQ)
    };
  },
  train() {
    const s = D("train");
    if (!s) return null;
    const o = s.o,
      r = jour(s.ref),
      wk = semISO(s.ref),
      a = (o.archive || []).slice().sort((x, y) => (x.date < y.date ? -1 : 1)),
      prog = ["maison", "salle", "hautbas", "mesure"].includes(o.prog) ? o.prog : "hautbas",
      ses = (o.sessions || []).filter(x => x.prog === prog),
      W = a.filter(h => h.weekId === wk && !h.act),
      der = a
        .filter(h => !h.act)
        .at(-1); /* act : une activité notée à part (course, foot, mobilité), pas une séance du programme */
    const xp = a.filter(h => !o.resetDate || h.date >= o.resetDate).reduce((n, h) => n + (h.xp || 0), 0);
    let T = null,
      pv = null;
    const L = (o.bodyLog || [])
      .filter(e => e?.date && isFinite(e.kg))
      .slice()
      .sort((x, y) => (x.date < y.date ? -1 : 1));
    L.forEach(e => {
      if (T == null) T = e.kg;
      else T += (1 - 0.9 ** Math.max(1, ecart(pv, e.date))) * (e.kg - T);
      pv = e.date;
    });
    const faites = new Set(W.map(h => h.name)),
      sem = o.progStart ? Math.max(1, Math.floor(ecart(o.progStart, r) / 7) + 1) : null;
    return {
      source: src(s),
      date: r,
      seances_semaine: W.length,
      objectif_semaine: ses.length || 4,
      en_cours: !!o.active,
      restantes: ses
        .filter(x => !faites.has(x.name))
        .map(x => ({
          id: x.id,
          nom: x.name,
          exercices: x.exos
            .filter(e => !e.variant || e.variant === "A")
            .map(e => e.name + (e.target ? " (" + e.target + ")" : ""))
            .concat(x.dit || []),
          ...(x.exos.length ? {} : { bloc: x.dit?.[0] })
        })),
      derniere: der
        ? {
            date: der.date,
            nom: der.name,
            minutes: der.durationMin,
            series: der.sets,
            volume_kg: Math.round(der.volume || 0),
            complete: !!der.full
          }
        : null,
      cycle_semaine: sem,
      cycle_sur: (prog === "mesure" && o.plan?.semaines?.length) || 12,
      poids: T == null ? null : { tendance_kg: +T.toFixed(1), derniere_pesee_kg: L.at(-1).kg, le: L.at(-1).date },
      total_seances: a.filter(h => !h.act).length,
      ...niveau(xp, XPT)
    };
  },
  fin() {
    const s = D("fin");
    if (!s) return null;
    const o = s.o,
      mk = jour(s.ref).slice(0, 7),
      cat = new Map(o.cats.map(c => [c.id, c])),
      g = t => cat.get(t.cat)?.group || "pro",
      ef = c =>
        typeof o.ef?.[c] === "boolean"
          ? o.ef[c]
          : !/remboursement|dette|cr[ée]dit|pr[êe]t|invest|\bpea\b|actions|crypto|bourse|\bper\b|assurance[- ]vie/i.test(
              cat.get(c)?.name || ""
            ),
      S = o.settings || {};
    const mois = m => {
      const a = { revenu: 0, essentiel: 0, loisir: 0, pro: 0, epargne: 0 },
        c = {};
      let n = 0;
      o.tx.forEach(t => {
        if (!t.date.startsWith(m)) return;
        const v = +t.amount || 0,
          k = g(t);
        a[k] += v;
        n++;
        if (k !== "revenu" && k !== "epargne") {
          const nom = cat.get(t.cat)?.name || "?";
          c[nom] = (c[nom] || 0) + v;
        }
      });
      const dep = a.essentiel + a.loisir + a.pro,
        R = x => Math.round(x * 100) / 100;
      return {
        mois: m,
        operations: n,
        revenus: R(a.revenu),
        depenses: R(dep),
        essentiel: R(a.essentiel),
        loisirs: R(a.loisir),
        pro_divers: R(a.pro),
        epargne_versee: R(a.epargne),
        solde: R(a.revenu - dep - a.epargne),
        plus_grosses_categories: Object.entries(c)
          .sort((x, y) => y[1] - x[1])
          .slice(0, 6)
          .map(([nom, v]) => ({ nom, montant: R(v) }))
      };
    };
    const pleins = [...new Set(o.tx.map(t => t.date.slice(0, 7)))].filter(m => m < mk).sort(),
      w = +S.avgMonths || 0,
      F = isNaN(+S.avgMonths) ? 12 : w;
    let base = (F > 0 ? pleins.slice(-F) : pleins).map(mois).filter(x => x.depenses > 0);
    if (!base.length) base = [mois(mk)].filter(x => x.depenses > 0);
    const cible =
        +S.manualTarget > 0
          ? +S.manualTarget
          : base.length
            ? (base.reduce((a, x) => a + x.depenses, 0) / base.length) * (+S.efMonths || 4)
            : 0,
      cum =
        (+S.startSavings || 0) + o.tx.reduce((a, t) => a + (g(t) === "epargne" && ef(t.cat) ? +t.amount || 0 : 0), 0),
      p = cible > 0 ? (cum / cible) * 100 : 0;
    const act = (o.patrimoine?.assets || []).reduce((a, x) => a + (+x.value || 0) * Dettes.part(x), 0) + mois(mk).solde,
      det = (o.patrimoine?.debts || []).reduce((a, x) => a + Dettes.etat(x, jour(s.ref)).capital * Dettes.part(x), 0);
    return {
      source: src(s),
      date: jour(s.ref),
      mois_en_cours: mois(mk),
      mois_precedents: pleins.slice(-3).map(m => {
        const { plus_grosses_categories, ...x } = mois(m);
        return x;
      }),
      fonds_urgence: {
        epargne: Math.round(cum),
        cible: Math.round(cible),
        pourcent: +p.toFixed(1),
        rang: p >= 150 ? "SS" : p >= 100 ? "S" : p >= 75 ? "A" : p >= 50 ? "B" : p >= 30 ? "C" : p >= 15 ? "D" : "E"
      },
      patrimoine_net: Math.round(act - det),
      dettes_restantes: Math.round(det),
      categories: o.cats.map(c => c.name),
      plan_a_faire: (o.plan?.items || []).filter(i => !i.done).map(i => i.t)
    };
  },
  chess() {
    const s = D("chess");
    if (!s) return null;
    const o = s.o,
      r = jour(s.ref),
      a = o.auj?.d === r ? o.auj : null;
    let n = 0,
      k = o.jours?.[r] ? 0 : 1;
    while (o.jours?.[plus(r, -k)]) {
      n++;
      k++;
    }
    return {
      source: src(s),
      date: r,
      niveau_problemes: o.pr,
      problemes_resolus: o.pn || 0,
      palier: o.lvl == null ? null : PALIER[o.lvl],
      problemes_du_jour: Math.min(10, Math.max(0, (a?.pz || 0) - (a?.rev || 0))),
      sur: 10,
      jours_de_suite: n,
      evolution_30j: (() => {
        const h = (o.hist || []).filter(x => x[0] >= plus(r, -30));
        return h.length > 1 ? h.at(-1)[1] - h[0][1] : null;
      })(),
      dernieres_parties: (o.parties || []).slice(0, 5).map(p => ({
        date: p.d,
        adversaire: p.lv === 3000 ? "Stockfish" : p.lv + " Elo",
        resultat: p.r === 1 ? "gagnée" : p.r ? "nulle" : "perdue"
      }))
    };
  }
};
/* Courses et menus se calcule dans l'appli : on garde sa dernière réponse tant que ses données ne changent pas. */
let etatC = null;
C.courses = () => {
  const J = F.courses?.J;
  if (!J) return null;
  const v = lire(APPS.courses.cle) + "|" + lire(APPS.courses.cle + "-w") + jour();
  if (etatC?.v !== v) {
    const o = J.etat(),
      s = o.semaines[o.en_cours - 1];
    etatC = { v: s.du <= jour() && jour() <= s.au ? v : null, o };
  }
  /* gardé seulement s'il contient la date du jour */ const o = etatC.o,
    w = o.semaines[o.semaine - 1],
    i = (new Date().getDay() + 1) % 7,
    j = o.semaines[o.en_cours - 1].menus[i];
  return {
    source: "en direct",
    date: jour(),
    semaine_en_cours: o.en_cours,
    semaine_affichee: o.semaine,
    note: "Quatre semaines qui tournent, du samedi au vendredi. repas_aujourdhui vient de la semaine en cours ; articles_a_prendre et total_semaine, de la semaine affichée.",
    repas_aujourdhui: j ? { midi: j.midi, soir: j.soir } : null,
    articles_a_prendre: w.a_prendre.length,
    total_semaine: w.total,
    budget_semaine: o.budget,
    semaines: o.semaines.map((s, n) => ({ semaine: n + 1, ...s }))
  };
};
const calc = k => {
  try {
    return C[k]();
  } catch {
    return null;
  }
};
const operations = ({ du, au, texte, categorie, groupe }) => {
  const s = D("fin");
  if (!s) throw new Error("Finances pas encore reprises dans Jarvis.");
  const nz = x => sansAcc(x || ""),
    cat = new Map(s.o.cats.map(c => [c.id, c]));
  const L = s.o.tx
    .map(t => ({
      date: t.date,
      libelle: t.label || "",
      categorie: cat.get(t.cat)?.name || "?",
      groupe: cat.get(t.cat)?.group || "pro",
      montant: +t.amount || 0
    }))
    .filter(
      t =>
        (!du || t.date >= du) &&
        (!au || t.date <= au) &&
        (!texte || nz(t.libelle + " " + t.categorie).includes(nz(texte))) &&
        (!categorie || nz(t.categorie).includes(nz(categorie))) &&
        (!groupe || t.groupe === groupe)
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return {
    source: src(s),
    nombre: L.length,
    total: Math.round(L.reduce((a, t) => a + t.montant, 0) * 100) / 100,
    operations: L.slice(0, 40),
    liste_tronquee: L.length > 40
  };
};
const exercice = nom => {
  const s = D("train");
  if (!s) throw new Error("Entraînement pas encore repris dans Jarvis.");
  const q = sansAcc(nom || ""),
    R = [];
  (s.o.archive || [])
    .slice()
    .reverse()
    .forEach(h =>
      (h.detail || []).forEach(d => {
        if (sansAcc(d.name).includes(q) && R.length < 12)
          R.push({
            date: h.date,
            exercice: d.name,
            poids_du_corps: !!d.bw,
            series: (d.sets || []).map(x =>
              +x.t > 0
                ? x.t + " s"
                : (x.b || d.el ? ("élastique " + (x.b || "")).trim() : (x.w || "0") + " kg") + " × " + x.r
            )
          });
      })
    );
  return { source: src(s), performances: R };
};
const notes = q => {
  const s = D("hub");
  if (!s) throw new Error("Dashboard pas encore repris dans Jarvis.");
  q = String(q || "").toLowerCase();
  return {
    source: src(s),
    notes: (s.o.notes || [])
      .filter(n => (n.t + " " + n.b).toLowerCase().includes(q))
      .slice(0, 6)
      .map(n => ({ titre: n.t, texte: String(n.b || "").slice(0, 1500) })),
    lignes_du_jour: Object.entries(s.o.line || {})
      .filter(([, v]) => String(v).toLowerCase().includes(q))
      .sort()
      .slice(-14)
      .map(([date, texte]) => ({ date, texte }))
  };
};

/* ============ 5. Réponses sans IA ============ */
const quand = x => (x.source === "en direct" || x.date === jour() ? "" : " (au " + court(x.date) + ")");
const PH = {
  hub(x) {
    const r = [],
      h = pad(new Date().getHours()) + ":" + pad(new Date().getMinutes()),
      n = x.aujourdhui.filter(e => !e.fait),
      p = n.find(e => e.heure && e.heure >= h);
    r.push(
      p
        ? `Prochain rendez-vous : ${p.titre} à ${p.heure}.`
        : n.length
          ? `Au plan du jour : ${n.map(e => e.titre).join(", ")}.`
          : "Rien de prévu aujourd'hui dans ton Dashboard."
    );
    if (x.priorites.length) r.push("Priorités : " + x.priorites.map(p => p.texte).join(", ") + ".");
    if (x.shugyo.jour)
      r.push(`Shugyo jour ${x.shugyo.jour} : ${x.shugyo.engagements_tenus} engagements sur 6${quand(x)}.`);
    else if (x.shugyo.termine_le) r.push("Shugyo : les 100 jours sont terminés.");
    return r.join(" ");
  },
  quetes(x) {
    const r = x.quotidiennes.filter(q => !q.faite).map(q => q.nom);
    return x.source !== "en direct" && x.date !== jour()
      ? `Quêtes : ${x.faites} sur ${x.total} au ${court(x.date)}.`
      : x.semaine_cloturee_a_faire
        ? "La semaine de quêtes est à clôturer."
        : !x.total
          ? "Aucune quête quotidienne aujourd'hui."
          : r.length
            ? `${pl(x.faites, "quête")} sur ${x.total}. Reste : ${r.join(", ")}.`
            : `Les ${x.total} quêtes du jour sont faites.`;
  },
  train(x) {
    const n = x.restantes[0];
    return (
      `${x.seances_semaine} séance${x.seances_semaine > 1 ? "s" : ""} sur ${x.objectif_semaine} cette semaine${quand(x)}.` +
      (x.seances_semaine < x.objectif_semaine && n ? ` Prochaine : ${n.nom}.` : "") +
      (x.poids ? ` Poids, en tendance : ${N1.format(x.poids.tendance_kg)} kg.` : "")
    );
  },
  fin(x) {
    const m = x.mois_en_cours;
    return (
      `Solde de ${P(m.mois + "-01").toLocaleDateString("fr-FR", { month: "long" })} : ${eur(m.solde)}${quand(x)}, pour ${eur(m.depenses)} de dépenses.` +
      (x.fonds_urgence.cible ? ` Fonds d'urgence à ${NF.format(x.fonds_urgence.pourcent)} % de la cible.` : "")
    );
  },
  chess(x) {
    return `${x.problemes_du_jour} problèmes d'échecs sur 10${quand(x)}, niveau ${x.niveau_problemes}.`;
  },
  courses(x) {
    const r = x.repas_aujourdhui,
      h = new Date().getHours();
    return `Courses, semaine ${x.semaine_affichee}${x.semaine_affichee === x.semaine_en_cours ? "" : " (pas celle en cours)"} : ${r ? (h < 14 ? `ce midi, ${r.midi}. Ce soir, ${r.soir}. ` : `ce soir, ${r.soir}. `) : ""}${x.articles_a_prendre ? pl(x.articles_a_prendre, "article") + " à prendre" : "tout est pris"}, ${eur(x.total_semaine)} sur ${eur(x.budget_semaine)}${quand(x)}.`;
  }
};
const brief = () =>
  DOMS.map(k => {
    const x = calc(k);
    return x && { k, t: PH[k](x) };
  }).filter(Boolean);
