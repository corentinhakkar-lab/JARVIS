/* Ce que Jarvis sait faire dans les Finances. */
{
  const nu = s =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const fini = () => {
      save();
      renderAll();
      checkRankUp();
    },
    cat = id => {
      const c = catById(id);
      if (!c) throw new Error("Catégorie introuvable.");
      return c;
    };
  const nomLibre = (nom, id) => {
    nom = String(nom).trim().slice(0, 80);
    if (!nom) throw new Error("Donne un nom à la catégorie.");
    if (st.cats.some(c => c.id !== id && c.name.toLowerCase() === nom.toLowerCase()))
      throw new Error("Une catégorie porte déjà ce nom.");
    return nom;
  };
  const positif = v => {
    v = +v;
    if (!(v >= 0)) throw new Error("Écris un nombre positif.");
    return v;
  };
  const groupe = k => {
    if (!groupByK(k)) throw new Error("Groupe inconnu.");
    return k;
  };
  /* Les cinq réglages : [clé dans les Finances, contrôle de la valeur] */
  const REG = {
    epargne_objectif: ["goalPct", positif],
    fonds_mois: [
      "efMonths",
      v => {
        v = Math.round(positif(v));
        if (v < 1) throw new Error("Il faut au moins un mois.");
        return v;
      }
    ],
    fonds_cible: ["manualTarget", positif],
    epargne_depart: ["startSavings", positif],
    moyenne_mois: [
      "avgMonths",
      v => {
        if (![0, 6, 12, 24].includes(+v)) throw new Error("Choisis 6, 12, 24 mois, ou 0 pour tout l'historique.");
        return +v;
      }
    ]
  };
  pont.offrir(
    {
      ajouter({ date, libelle, montant, cat: id, notes = "", partage = false }) {
        const c = cat(id);
        if (!(Math.abs(montant) > 0)) throw new Error("Montant invalide.");
        const t = {
          id: uid(),
          date,
          label: libelle,
          amount: Math.round(montant * 100) / 100,
          cat: id,
          notes,
          split: !!partage
        };
        st.tx.push(t);
        fini();
        return { id: t.id, categorie: c.name, groupe: c.group };
      },
      /* x : ce qui change (date, libelle, montant, cat). */
      changerOperation(id, x) {
        const t = st.tx.find(t => String(t.id) === String(id));
        if (!t) throw new Error("Opération introuvable.");
        if ("cat" in x) cat(x.cat);
        if ("montant" in x && !(+x.montant > 0)) throw new Error("Montant invalide.");
        if ("date" in x) t.date = x.date;
        if ("libelle" in x) t.label = x.libelle;
        if ("montant" in x) t.amount = Math.round(x.montant * 100) / 100;
        if ("cat" in x) t.cat = x.cat;
        fini();
        return { libelle: t.label, montant: t.amount, date: t.date, categorie: cat(t.cat).name };
      },
      oterOperation(id) {
        const t = st.tx.find(t => String(t.id) === String(id));
        if (!t) throw new Error("Opération introuvable.");
        st.tx = st.tx.filter(x => x !== t);
        fini();
        return t.label;
      },
      regler(nom, v) {
        const [k, bon] = REG[nom];
        v = st.settings[k] = bon(v);
        fini();
        return v;
      },
      /* Catégories */
      catAjouter(nom, g) {
        const c = { id: uid(), name: nomLibre(nom), group: groupe(g) };
        st.cats.push(c);
        fini();
        return c.name;
      },
      catChanger(id, x) {
        const c = cat(id);
        if ("nom" in x) c.name = nomLibre(x.nom, id);
        if ("groupe" in x) c.group = groupe(x.groupe);
        if ("classe" in x && WIN_META[x.classe]) st.wins[id] = x.classe;
        if ("fonds" in x) st.ef[id] = !!x.fonds;
        fini();
        return c.name;
      },
      catBouger(id, sens) {
        const c = cat(id),
          G = st.cats.filter(x => x.group === c.group),
          b = G[G.indexOf(c) + sens];
        if (!b) return c.name;
        const i = st.cats.indexOf(c),
          j = st.cats.indexOf(b);
        st.cats[i] = b;
        st.cats[j] = c;
        fini();
        return c.name;
      },
      catSupprimer(id) {
        const c = cat(id),
          n = st.tx.filter(t => t.cat === id).length;
        if (n) throw new Error(`Impossible : ${n} opération${n > 1 ? "s utilisent" : " utilise"} « ${c.name} ».`);
        st.cats = st.cats.filter(x => x !== c);
        fini();
        return c.name;
      },
      catOrdre(mode) {
        if (!["manual", "alpha", "count"].includes(mode)) throw new Error("Ordre inconnu.");
        if (mode === "manual") st.cats = GROUPS.flatMap(g => sortedCats(g.k));
        st.settings.catSort = mode;
        fini();
        return mode;
      }, // « à la main » part de l'ordre affiché
      effacer() {
        magasin.removeItem(KEY);
        st = load();
        save();
        renderAll();
      }
    },
    {
      aller(e) {
        montrerEcran(e);
      },
      operations(id) {
        catGoto(id);
      },
      releve() {
        montrerEcran("journal");
        ouvrirReleve();
      },
      chercher(texte, mois) {
        chercherJournal(texte, mois);
      },
      /* Ce qui revient dans le journal, son coût et ses hausses. */
      abonnements() {
        const b = mesAbos(),
          T = todayISO(),
          x = a => {
            const h = Abos.hausse(a, T);
            return {
              nom: a.nom,
              categorie: a.categorie,
              rythme: a.rythme,
              montant: a.montant,
              ...(a.variable && { montant_variable: true }),
              par_an: a.annuel,
              dernier: a.dernier,
              ...(a.arrete ? {} : { prochain: a.prochain }),
              ...(h && { hausse: h })
            };
          };
        return { par_mois: b.mensuel, par_an: b.annuel, actifs: b.actifs.map(x), plus_vus: b.arretes.map(x) };
      },
      categorie(nom) {
        const n = nu(nom),
          c =
            st.cats.find(c => c.id === nom) ||
            st.cats.find(c => nu(c.name) === n) ||
            st.cats.filter(c => nu(c.name).includes(n))[0];
        return c ? { id: c.id, nom: c.name, groupe: c.group } : null;
      },
      /* Même montant, même jour, même catégorie : l'appli prévient d'un doublon, Jarvis aussi. */
      doublon: ({ date, montant, cat }) =>
        st.tx.find(t => t.date === date && t.cat === cat && Math.abs((+t.amount || 0) - montant) < 0.005)?.label ||
        null,
      reglages() {
        const n = idx().nByCat;
        return {
          valeurs: Object.fromEntries(Object.entries(REG).map(([k, [c]]) => [k, +st.settings[c] || 0])),
          ordre: st.settings.catSort || "manual",
          coffre: cumulSavings(),
          hors: cumulOutsideEF(),
          groupes: GROUPS.map(g => ({
            k: g.k,
            nom: g.lab,
            cats: sortedCats(g.k).map(c => ({
              id: c.id,
              nom: c.name,
              n: n[c.id] || 0,
              ...(g.k === "epargne" ? { fonds: efOf(c.id) } : g.k === "revenu" ? {} : { classe: winOf(c.id) })
            }))
          }))
        };
      }
    }
  );
}
