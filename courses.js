/* Ce que Jarvis sait faire dans Courses et menus. */
{
  const I = window.interne,
    fait = (l, w) => l.home || !!(l.id ? I.it(l.id) : l.x)["c" + w],
    mesPrix = () => Object.keys(I.A).filter(id => I.it(id).p != null || I.it(id).hp);
  /* Une quantité dite (3 kg, 2 paquets, 6…) dans l'unité de l'article. null : on ne peut pas comparer. */
  const MESURE = {
    kg: ["g", 1000],
    g: ["g", 1],
    livre: ["g", 500],
    l: ["ml", 1000],
    dl: ["ml", 100],
    cl: ["ml", 10],
    ml: ["ml", 1]
  };
  function enUnite(id, n, u) {
    const [nom, rayon, base, lot, detail] = I.A[id],
      b = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!(n > 0)) return null;
    if (MESURE[u]) {
      const [sorte, x] = MESURE[u];
      if (b === sorte) return n * x;
      const m = detail.match(sorte === "g" ? /([\d,]+) (kg|g)\b/ : /([\d,]+) (L|cl)\b/);
      return m ? ((n * x) / (parseFloat(m[1].replace(",", ".")) * MESURE[m[2].toLowerCase()][1])) * lot : null;
    }
    if (u === "douzaine") return b === "piece" ? n * 12 : null;
    if (u === b) return n;
    if (!u) return /^(piece|pot|boite|brique)$/.test(b) ? n : b === "g" && !rayon ? null : n * lot; // « 6 pommes » ne se compare pas à 2 kg
    if (/^(tranche|morceau|piece)$/.test(u) || (u === "filet" && /filet/i.test(nom))) return null;
    return n * lot;
  }
  /* Un achat : q dans l'unité de l'article, null si on ne peut pas comparer. Coché si le besoin de la semaine est couvert (à 5 % près), sinon gardé en partie. */
  function prendre(id, q, w = I.W) {
    const o = { ...I.S[id] },
      k = id.slice(2),
      perso = id.startsWith("x-"),
      l = I.month()[w][perso ? "X" : "L"].find(l => (perso ? l.k === id : l.id === k));
    if (!l) throw new Error("Article absent de la liste de la semaine.");
    const nom = perso ? l.x.n : I.A[k][0];
    if (fait(l, w)) return { nom, deja: true, pris: true };
    const voulu = perso ? +l.x.q || 1 : l.voulu,
      dit = v => (perso ? String(v) : I.qty(k, v).replace(/ pièces?$/, ""));
    if (q === "tout") q = voulu;
    if (q == null) return { nom, pris: false, verifie: false, besoin: dit(voulu) };
    const total = (o["a" + w] || 0) + q,
      pris = total >= voulu * 0.95;
    o["a" + w] = total;
    o["c" + w] = pris;
    I.put(id, o);
    I.all();
    return {
      nom,
      pris,
      verifie: true,
      semaine: w + 1,
      cuisine: !perso && /^(c\.|pincée)/.test(I.A[k][2]),
      achete: dit(total),
      besoin: dit(voulu),
      manque: pris ? "" : dit(perso ? voulu - total : I.manque(k, voulu - total))
    };
  }
  Object.assign(I, { enUnite, prendre });
  pont.offrir(
    {
      acheter: (id, n, unite = "", w = I.W) =>
        prendre(id, id.startsWith("x-") ? (MESURE[unite] ? "tout" : n) : enUnite(id.slice(2), n, unite), w),
      /* Le prix payé pour cette quantité, ramené au paquet habituel et gardé dans l'évolution des prix. */
      prixPaye(id, n, unite, total, date) {
        const k = id.slice(2),
          perso = id.startsWith("x-"),
          q = perso ? (MESURE[unite] ? null : n) : enUnite(k, n, unite);
        if (!q || !(total > 0)) return null;
        const v = Prix.retenir(id, perso ? total / q : (total / q) * I.A[k][3], date);
        I.all();
        return v && { nom: perso ? I.S[id].n : I.A[k][0], prix: v, pour: perso ? "l'unité" : I.A[k][4] };
      },
      cocher(id, oui, w = I.W) {
        if (!id.startsWith("x-") && !I.A[id.slice(2)]) throw new Error("Article introuvable.");
        I.put(id, { ...I.S[id], ["c" + w]: oui, ["a" + w]: undefined });
        I.all();
        return id.startsWith("x-") ? I.S[id].n : I.A[id.slice(2)][0];
      },
      /* Un ajout s'efface ; un article des menus passe en « J'ai déjà » pour la semaine : il reste dans les recettes. */
      oterArticle(id, w = I.W) {
        if (id.startsWith("x-")) {
          if (!I.S[id]) throw new Error("Article introuvable.");
          I.put(id, { ...I.S[id], del: true });
          I.all();
          return { nom: I.S[id].n, ajout: true };
        }
        const k = id.slice(2);
        if (!I.A[k]) throw new Error("Article introuvable.");
        I.setI(k, { [I.A[k][6]?.s ? "hs" : "h" + w]: true });
        I.all();
        return { nom: I.A[k][0] };
      },
      changerArticle(id, x) {
        if (!id.startsWith("x-") || !I.S[id])
          throw new Error("Seuls tes ajouts se renomment ici. Un article des menus se change dans sa recette.");
        I.put(id, { ...I.S[id], ...x });
        I.all();
        return I.S[id].n;
      },
      /* Plusieurs à la fois. Remettre à prendre lève aussi « J'ai déjà ». */
      cocherLot(ids, oui, w = I.W) {
        for (const id of ids) {
          const o = { ...I.S[id], ["c" + w]: oui, ["a" + w]: undefined };
          if (!oui) for (const k of ["hs", "h" + w]) if (o[k]) o[k] = false;
          I.put(id, o);
        }
        I.all();
        return ids.length;
      },
      ajouter(nom, nombre = 1, prix = 0) {
        I.put("x-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), {
          n: nom,
          p: prix,
          q: Math.max(1, Math.round(nombre) || 1),
          w: I.W
        });
        I.all();
        return nom;
      },
      repas(jour, soir, plat, w = I.W) {
        if (!I.R[plat]) throw new Error("Plat introuvable.");
        const m = [...I.plan(w)];
        m[jour * 2 + (soir ? 1 : 0)] = plat;
        I.put("plan" + w, { m });
        I.all();
        return I.R[plat].n;
      },
      regler(nom, v) {
        if (nom === "courses_semaine") {
          if (!/^[1-4]$/.test(v)) throw new Error("Choisis une semaine de 1 à 4.");
          I.caler(+v - 1);
          I.all();
          return String(v);
        }
        if (nom === "courses_budget" && !(+v >= 0)) throw new Error("Écris un montant en euros.");
        v = nom === "courses_budget" ? +v : !!v;
        I.put("cfg", { ...I.S.cfg, [nom === "courses_budget" ? "budget" : "pdj"]: v });
        I.all();
        return v;
      },
      effacerPrix() {
        const L = mesPrix();
        for (const id of L) {
          const o = { ...I.it(id) };
          delete o.p;
          delete o.hp;
          I.put("i-" + id, o);
        }
        I.all();
        return L.length;
      },
      effacer() {
        I.vider();
        I.route();
      }
    },
    {
      aller(e) {
        location.hash = e;
        I.route();
      }, // tout de suite : une fenêtre ou une recette peut être demandée juste après
      ticket() {
        const e = document.getElementById("ticket");
        I.deplier(e);
        e.scrollIntoView();
      },
      prix() {
        const e = document.getElementById("prix");
        I.deplier(e);
        e.scrollIntoView();
      },
      recette(id) {
        document.getElementById("r-" + id)?.setAttribute("open", "");
        setTimeout(() => document.getElementById("r-" + id)?.scrollIntoView());
      },
      /* Une recette à écrire : préparée par une phrase ou par Claude, elle s'ouvre dans le formulaire. Rien n'est gardé avant « Enregistrer ». */
      preparerRecette(x) {
        I.prete = x;
      },
      ajoutRecette() {
        const x = I.prete || {};
        delete I.prete;
        I.nouvelleRecette(x);
      },
      semaine(n) {
        I.voirSem(n);
        I.all();
      },
      /* La même synthèse que l'appli affiche, avec de quoi agir. */
      etat() {
        if (I.calendrier()) I.all();
        return {
          semaine: I.W + 1,
          en_cours: I.cur() + 1,
          budget: +I.cfg().budget || 0,
          semaines: I.month().map((m, w) => {
            const p = I.plan(w),
              n = i => I.R[p[i]]?.n || "",
              T = [...m.L, ...m.X];
            return {
              du: I.jourDe(I.dateDe(w)),
              au: I.jourDe(I.dateDe(w, 6)),
              total: Math.round(m.tot * 100) / 100,
              pris: T.filter(l => fait(l, w)).length,
              menus: I.DAY.map((d, j) => ({ jour: d, midi: n(j * 2), soir: n(j * 2 + 1) })),
              a_prendre: T.filter(l => !fait(l, w)).map(l =>
                l.id
                  ? {
                      id: "i-" + l.id,
                      nom: I.A[l.id][0],
                      nombre: l.q,
                      detail: I.A[l.id][4],
                      rayon: I.RAY[I.A[l.id][1]]
                    }
                  : { id: l.k, nom: l.x.n, nombre: +l.x.q || 1, detail: "", rayon: "Mes ajouts" }
              )
            };
          })
        };
      },
      /* Toute la liste de la semaine affichée, ce qui est pris compris. */
      articles: () => {
        const m = I.month()[I.W];
        return [...m.L, ...m.X].map(l => ({
          id: l.id ? "i-" + l.id : l.k,
          nom: l.id ? I.A[l.id][0] : l.x.n,
          pris: fait(l, I.W)
        }));
      },
      /* Les prix relevés, du premier au dernier. */
      prixReleves: () =>
        Prix.suivis().map(({ id, nom, pour, H, ecart, pct }) => ({
          id,
          nom,
          pour,
          prix: H.at(-1)[1],
          le: H.at(-1)[0],
          premier: H[0][1],
          depuis: H[0][0],
          releves: H.length,
          ecart,
          pourcent: pct
        })),
      /* Pour la recherche : les recettes avec leurs ingrédients, et la liste de la semaine affichée. */
      aChercher() {
        return {
          plats: Object.entries(I.R).map(([id, r]) => ({
            id,
            nom: r.n,
            avec: [
              ...Object.keys(r.i)
                .map(i => I.A[i]?.[0])
                .filter(Boolean),
              ...(r.x || []),
              ...(I.CE[id] ? ["Magimix Cook Expert"] : [])
            ],
            temps: I.temps(r)
          })),
          articles: this.articles()
        };
      },
      voirArticle(id) {
        setTimeout(() => {
          const e = document.querySelector(
            id.startsWith("x-") ? `.it[data-x="${CSS.escape(id)}"]` : `.it[data-id="${CSS.escape(id.slice(2))}"]`
          );
          if (!e) return;
          I.deplier(e.closest(".pli"));
          e.scrollIntoView({ block: "center" });
          e.classList.add("vise");
          setTimeout(() => e.classList.remove("vise"), 2500);
        }, 60);
      },
      catalogue: () => Object.entries(I.A).map(([id, a]) => ({ id: "i-" + id, nom: a[0] })),
      plats: () => Object.entries(I.R).map(([id, r]) => ({ id, nom: r.n })),
      reglages: () => ({
        valeurs: {
          courses_budget: +I.cfg().budget || 0,
          courses_petits_dejeuners: !!I.cfg().pdj,
          courses_semaine: String(I.cur() + 1)
        },
        prix: mesPrix().length
      })
    }
  );
}
