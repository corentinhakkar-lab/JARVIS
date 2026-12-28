/* Ce qui revient dans le journal : abonnements et charges fixes, repérés aux dates et aux montants.
   Rien n'est demandé à la banque : tout se lit dans les opérations déjà notées. Chargé après marchand.js. */
"use strict";

const Abos = (() => {
  const J = d => {
      const [a, b, c] = d.split("-").map(Number);
      return Date.UTC(a, b - 1, c) / 864e5;
    },
    iso = n => new Date(n * 864e5).toISOString().slice(0, 10),
    arr = v => Math.round(v * 100) / 100;
  /* nom, mois entre deux paiements, écart admis en jours, nombre de paiements qu'il faut avoir vus, retard toléré avant de dire « plus vu » */
  const RYTHMES = [
    ["chaque mois", 1, 25, 36, 3, 12],
    ["tous les trois mois", 3, 82, 100, 3, 25],
    ["tous les six mois", 6, 172, 192, 2, 35],
    ["chaque année", 12, 350, 381, 2, 45]
  ];
  const egal = (a, b) => Math.abs(a - b) < 0.005,
    proche = (a, b) => Math.abs(a - b) <= Math.max(1, a * 0.025),
    ecart = (a, b) => Math.abs(a - b) / Math.max(a, b);
  const plusMois = (d, n) => {
    const [a, b, c] = d.split("-").map(Number),
      f = new Date(Date.UTC(a, b - 1 + n, 1)),
      der = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
    return iso(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), Math.min(c, der)) / 864e5);
  };

  /* Des suites de paiements espacés comme il faut. À montant égal d'abord, puis un montant qui a changé d'un tiers au plus. */
  function suites(L, [, mois, min, max]) {
    const S = [];
    for (const t of L) {
      const ok = S.filter(s => {
          const e = t.j - s.at(-1).j;
          return (e >= min && e <= max) || (mois === 1 && e >= 55 && e <= 68);
        }),
        v = t.v;
      const s =
        ok.find(s => egal(s.at(-1).v, v)) ||
        ok.find(s => proche(s.at(-1).v, v)) ||
        ok.filter(s => ecart(s.at(-1).v, v) <= 0.34).sort((a, b) => ecart(a.at(-1).v, v) - ecart(b.at(-1).v, v))[0];
      s ? s.push(t) : S.push([t]);
    }
    return S;
  }
  const mediane = L => {
    L = [...L].sort((a, b) => a - b);
    return L[L.length >> 1];
  };
  /* Même jour du mois, à cinq jours près : un café pris deux fois par mois n'est pas un abonnement. */
  const regulier = (s, marge = 5) => {
    const Q = s.map(t => +t.date.slice(8)),
      m = mediane(Q),
      loin = Q.filter(q => {
        const e = Math.abs(q - m);
        return Math.min(e, 30.4 - e) > marge;
      }).length;
    return loin <= s.length * 0.2;
  };

  function juger(s, L, r) {
    if (s.length < r[4]) return null;
    const pas = s.slice(1).map((t, i) => [s[i].v, t.v]),
      fixes = pas.filter(([a, b]) => egal(a, b)).length,
      proches = pas.filter(([a, b]) => proche(a, b)).length,
      dans = L.filter(t => t.j >= s[0].j && t.j <= s.at(-1).j && !s.includes(t));
    const memes = dans.filter(t => s.some(x => proche(x.v, t.v))).length;
    if (memes > s.length * 2) return null; // un achat courant au même prix
    if (memes > s.length / 2 && !(s.length > 4 && regulier(s, 2))) return null; // deux contrats au même prix : même jour chaque mois, sinon c'est une habitude
    if (r[1] === 1 && !regulier(s)) return null;
    if (r[1] >= 6 && dans.length > s.length) return null;
    if (dans.length > s.length && fixes < pas.length * 0.7) return null; // magasin fréquenté : seul un prix identique compte
    if (r[1] >= 6 && !dans.length && pas.every(([a, b]) => ecart(a, b) <= 0.15)) return { variable: false };
    const stable =
      fixes >= pas.length * 0.6 ||
      proches === pas.length ||
      (pas.length < 3 && proches >= pas.length / 2 && dans.length === 0);
    if (stable)
      return {
        variable:
          fixes < pas.length * 0.5 &&
          proches === pas.length &&
          pas.length > 2 &&
          new Set(s.map(t => t.v)).size > s.length / 2
      };
    return s.length >= 4 && dans.length <= s.length * 0.3 ? { variable: true } : null;
  }

  const sansAccents = s =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  /* tx : opérations ; cats : catégories ; T : aujourd'hui ; caches : ce que la personne a retiré de la liste. */
  function lister(tx, cats, T, caches = {}) {
    const C = new Map(cats.map(c => [c.id, c])),
      M = new Map();
    let fin = "";
    for (const t of tx) {
      const g = C.get(t.cat)?.group || "pro",
        v = arr(+t.amount || 0);
      if (t.date > T) continue;
      if (t.date > fin) fin = t.date;
      if (!(v > 0) || g === "revenu" || g === "epargne") continue;
      const k = Marchand.cle(t.label || "") || "?";
      if (!M.has(k)) M.set(k, []);
      M.get(k).push({ ...t, v, j: J(t.date) });
    }
    const R = [];
    for (const [k, L0] of M) {
      let L = L0.sort((a, b) => a.j - b.j);
      if (L.length < 2) continue;
      /* Toutes les quatre semaines, au jour près : treize fois par an. */
      const quatre = [];
      for (const t of L) {
        const s = quatre.find(s => Math.abs(t.j - s.at(-1).j - 28) <= 1 && ecart(s.at(-1).v, t.v) <= 0.34);
        s ? s.push(t) : quatre.push([t]);
      }
      for (const s of quatre)
        if (s.length >= 4 && !regulier(s)) {
          const q = juger(s, L, ["", 0, 0, 0, 4]);
          if (q) {
            R.push(faire(k, s, ["toutes les quatre semaines", 12 / 13, 0, 0, 4, 10], q));
            L = L.filter(t => !s.includes(t));
          }
        }
      for (const r of RYTHMES)
        for (const s of suites(L, r)) {
          const q = juger(s, L, r);
          if (q) {
            R.push(faire(k, s, r, q));
            L = L.filter(t => !s.includes(t));
          }
        }
    }
    function faire(k, s, r, q) {
      const d = s.at(-1),
        c = C.get(d.cat),
        un = 12 / r[1],
        an = s.filter(t => t.j > d.j - 366),
        montant = q.variable ? arr(an.reduce((a, t) => a + t.v, 0) / an.length) : d.v,
        prochain = r[1] < 1 ? iso(d.j + 28) : plusMois(d.date, r[1]),
        H = [];
      if (!q.variable)
        s.slice(1).forEach((t, i) => {
          if (!egal(s[i].v, t.v)) H.push({ le: t.date, de: s[i].v, a: t.v });
        });
      const cle = k + "|" + r[0],
        mots = k.split(" "),
        V = [...new Set(s.map(t => t.v))],
        tous = m => s.every(t => sansAccents(t.label || "").includes(m));
      return {
        cle,
        montants: V,
        mot: tous(k) ? k : tous(mots[0]) ? mots[0] : d.label,
        nom: d.label || c?.name || "?",
        categorie: c?.name || "?",
        groupe: c?.group || "pro",
        rythme: r[0],
        fois: Math.round(un),
        montant,
        annuel: arr(montant * un),
        mensuel: arr((montant * un) / 12),
        variable: q.variable,
        n: s.length,
        depuis: s[0].date,
        jourDuMois: mediane(s.map(t => +t.date.slice(8))),
        dernier: d.date,
        prochain,
        arrete: J(fin) > J(prochain) + r[5],
        hausses: H,
        cache: (caches[cle] || []).some(v => V.includes(v))
      };
    }
    return R.sort((a, b) => b.annuel - a.annuel);
  }
  /* Ce qui coûte plus qu'au début, dans les douze derniers mois. */
  const hausse = (a, T) => {
    const H = a.hausses.filter(h => h.le >= plusMois(T, -12));
    if (!H.length) return null;
    const de = H[0].de,
      d = arr(a.montant - de);
    return d > 0
      ? { de, a: a.montant, le: H.at(-1).le, plus: d, an: arr(d * a.fois), pc: Math.round((d / de) * 100) }
      : null;
  };
  const bilan = (L, T) => {
    const V = L.filter(a => !a.arrete && !a.cache),
      s = f => arr(V.reduce((n, a) => n + f(a), 0));
    return {
      actifs: V,
      arretes: L.filter(a => a.arrete && !a.cache),
      caches: L.filter(a => a.cache),
      annuel: s(a => a.annuel),
      mensuel: s(a => a.mensuel),
      hausses: V.map(a => ({ a, h: hausse(a, T) }))
        .filter(x => x.h)
        .sort((x, y) => y.h.an - x.h.an)
    };
  };
  return { lister, hausse, bilan };
})();

/* ---- L'écran ---- */
const mesAbos = () => {
  const T = todayISO();
  return Abos.bilan(Abos.lister(st.tx, st.cats, T, st.settings.pasAbo), T);
};
/* Retiré : on retient ses montants, pour ne pas cacher un autre abonnement du même marchand. */
function cacherAbo(a, oui) {
  const P = (st.settings.pasAbo = { ...st.settings.pasAbo }),
    L = (P[a.cle] || []).filter(v => !a.montants.includes(v));
  if (oui) L.push(...a.montants);
  if (L.length) P[a.cle] = L;
  else delete P[a.cle];
  save();
  renderAll();
}
/* Le journal, réduit à un mot. */
function chercherJournal(texte, mois = "") {
  montrerEcran("journal");
  $("f-month").value = mois;
  $("f-group").value = $("f-cat").value = "";
  $("f-search").value = texte;
  renderJournal();
}
/* Le classement choisi : « montant » (le plus cher sur l'année d'abord) ou « date » (du 1er au 31 ; ce qui ne tombe pas chaque mois suit, par prochaine échéance). */
const parDate = L => {
  const mois = a => a.rythme === "chaque mois";
  return [...L].sort(
    (a, b) =>
      mois(b) - mois(a) ||
      (mois(a) ? a.jourDuMois - b.jourDuMois : a.prochain < b.prochain ? -1 : a.prochain > b.prochain ? 1 : 0) ||
      b.annuel - a.annuel
  );
};
function renderAbonnements() {
  const tri = st.settings.triAbo === "date" ? "date" : "montant",
    classer = L => (tri === "date" ? parDate(L) : L);
  const z = $("ab-corps"),
    b = mesAbos(),
    jour = d => fdate(d),
    fois = a => a.rythme[0].toUpperCase() + a.rythme.slice(1),
    un = (n, a, c) => n + " " + (n > 1 ? c : a);
  if (!b.actifs.length && !b.arretes.length && !b.caches.length) {
    z.innerHTML =
      '<div class="panel"><h3>Abonnements</h3><p>Rien ne revient encore dans ton journal.</p><p class="dim" style="margin-top:8px">Il faut avoir vu trois fois le même paiement mensuel, ou deux fois un paiement annuel, avec le même libellé. Un relevé de plusieurs mois suffit.</p><button class="btn" style="margin-top:14px" id="ab-rel">Importer un relevé</button></div>';
    $("ab-rel").onclick = () => {
      montrerEcran("journal");
      ouvrirReleve();
    };
    return;
  }
  const tous = [...b.actifs, ...b.arretes, ...b.caches],
    ligne = a => {
      const i = tous.indexOf(a);
      const h = Abos.hausse(a, todayISO());
      return (
        '<div class="ab"><button class="abn" data-abv="' +
        i +
        '"><b>' +
        esc(a.nom) +
        '</b><span class="dim">' +
        (tri === "date" && a.rythme === "chaque mois"
          ? "Le " + (a.jourDuMois === 1 ? "1er" : a.jourDuMois) + " du mois"
          : esc(fois(a))) +
        (a.arrete ? ", plus vu depuis le " + jour(a.dernier) : ", prochain vers le " + jour(a.prochain)) +
        "</span>" +
        (h ? '<span class="abh">+ ' + eur2(h.plus) + " (" + eur2(h.de) + " → " + eur2(h.a) + ")</span>" : "") +
        '</button><div class="abm"><b class="amount">' +
        (a.variable ? "≈ " : "") +
        eur2(a.montant) +
        '</b><span class="dim">' +
        eur(a.annuel) +
        ' par an</span></div><button class="icobtn nu" data-abx="' +
        i +
        '" aria-label="' +
        esc((a.cache ? "Remettre " : "Retirer ") + a.nom) +
        '">' +
        (a.cache ? "↺" : "✕") +
        "</button></div>"
      );
    };
  const som = L => L.reduce((n, a) => n + a.annuel, 0),
    G = GROUPS.map(g => [g, b.actifs.filter(a => a.groupe === g.k)]).filter(x => x[1].length),
    plus = b.hausses.reduce((n, x) => n + x.h.an, 0);
  z.innerHTML =
    '<div class="panel"><h3>Ce qui revient</h3><div class="grille"><div class="stat"><span class="v">' +
    eur2(b.mensuel) +
    '</span><span class="c">par mois en moyenne</span></div><div class="stat"><span class="v">' +
    eur(b.annuel) +
    '</span><span class="c">par an, ' +
    un(b.actifs.length, "paiement repéré", "paiements repérés") +
    "</span></div>" +
    (b.hausses.length
      ? '<div class="stat"><span class="v" style="color:var(--warn)">+ ' +
        eur2(plus) +
        '</span><span class="c">par an, ' +
        un(b.hausses.length, "prix en hausse", "prix en hausse") +
        " depuis un an</span></div>"
      : "") +
    '</div><div class="puces" role="group" aria-label="Classer par" style="align-items:center;margin-top:14px"><span class="dim" style="margin-right:4px">Classer par</span>' +
    [
      ["montant", "Montant"],
      ["date", "Date du mois"]
    ]
      .map(
        ([k, n]) =>
          '<button type="button" class="chip' +
          (k === tri ? " on" : "") +
          '" data-abt="' +
          k +
          '" aria-pressed="' +
          (k === tri) +
          '">' +
          n +
          "</button>"
      )
      .join("") +
    "</div></div>" +
    G.map(
      ([g, L]) =>
        '<div class="panel"><div class="tete"><h3 style="color:' +
        g.c +
        '">' +
        esc(g.lab) +
        '</h3><span class="dim">' +
        eur(som(L)) +
        " par an</span></div>" +
        classer(L).map(ligne).join("") +
        "</div>"
    ).join("") +
    [
      ["Plus vus récemment", b.arretes],
      ["Retirés de la liste", b.caches]
    ]
      .filter(x => x[1].length)
      .map(
        ([t, L]) =>
          '<details class="panel"><summary>' +
          t +
          " (" +
          L.length +
          ")</summary>" +
          classer(L).map(ligne).join("") +
          "</details>"
      )
      .join("") +
    '<details class="aide"><summary>Comment c\'est repéré</summary><p class="dim">Le même marchand, un montant proche et des dates régulières : trois fois pour un paiement mensuel, deux fois pour un paiement annuel. Le coût par an est le dernier montant multiplié par le nombre de paiements ; « ≈ » indique un montant qui varie, compté en moyenne sur un an. Un achat habituel peut s\'y glisser : retire-le avec ✕, il reste dans ton journal.</p></details>';
  z.querySelectorAll("[data-abt]").forEach(
    x =>
      (x.onclick = () => {
        if (x.dataset.abt === tri) return;
        st.settings.triAbo = x.dataset.abt;
        save();
        renderAbonnements();
        z.querySelector('[data-abt="' + x.dataset.abt + '"]')?.focus({ preventScroll: true });
      })
  );
  z.querySelectorAll("[data-abx]").forEach(
    x =>
      (x.onclick = () => {
        const a = tous[x.dataset.abx];
        cacherAbo(a, !a.cache);
        toast(a.cache ? a.nom + " : remis dans la liste." : a.nom + " : retiré de la liste.");
      })
  );
  z.querySelectorAll("[data-abv]").forEach(x => (x.onclick = () => chercherJournal(tous[x.dataset.abv].mot)));
}
