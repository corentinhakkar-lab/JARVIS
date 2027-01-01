"use strict";
/* ============ Le cockpit : relevés, rangs, régularité, signaux, minuteur, briefing, armures ============ */
/* Rien n'est stocké ici : tout se lit dans les applis, et chaque bouton passe par elles. */
const NOMB = Object.fromEntries(BOBINES.map(b => [b.k, b.n])),
  JSEM = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
/* Les montants reçoivent une marque : le mode discret les floute. */
const MONTANT = /[−+-]?\d[\d\s\u202f\u00a0]*(?:[.,]\d+)?[\s\u202f\u00a0]?(?:€|euros?\b)/g,
  flou = h => h.replace(MONTANT, m => `<span class="prive">${m}</span>`);
/* Dans les bilans, la conversation, la recherche et les messages, les montants sont marqués dès que le texte arrive, avant d'être affichés. */
function marquer(z) {
  const W = document.createTreeWalker(z, NodeFilter.SHOW_TEXT),
    L = [];
  while (W.nextNode()) {
    const t = W.currentNode;
    MONTANT.lastIndex = 0;
    if (MONTANT.test(t.data) && !t.parentElement.closest(".prive,textarea,option")) L.push(t);
  }
  MONTANT.lastIndex = 0;
  for (const t of L) {
    const s = document.createElement("span");
    s.innerHTML = flou(esc(t.data));
    t.replaceWith(...s.childNodes);
  }
}
for (const id of ["b-corps", "fil", "avis", "pa", "re-r", "li-corps", "dx"]) {
  const z = document.getElementById(id);
  new MutationObserver(() => marquer(z)).observe(z, { childList: true, subtree: true, characterData: true });
  marquer(z);
}

/* --- Quatre relevés autour du réacteur --- */
const RELEVES = {
  fin: () => {
    const a = aDepenser(),
      x = dernierX.fin;
    return a
      ? [eur(a.par_jour), `par jour jusqu'au ${court(a.fin)}`, "fin:dashboard"]
      : x && [eur(x.mois_en_cours.solde), "de solde ce mois-ci", "fin:dashboard"];
  },
  train: x =>
    x.poids
      ? [N1.format(x.poids.tendance_kg) + "\u00a0kg", "poids, en tendance", "train:corps"]
      : [String(x.total_seances), "séances en tout", "train:activity"],
  hub: x =>
    x.shugyo.jour
      ? ["Jour " + x.shugyo.jour, "sur 100 de Shugyo", "hub:s"]
      : x.shugyo.termine_le
        ? ["100 jours", "Shugyo terminé", "hub:s"]
        : ["J−" + x.shugyo.commence_dans, "avant le Shugyo", "hub:s"],
  chess: x => [NF.format(x.niveau_problemes), "niveau en problèmes", "chess:progres"]
};
const peindreReleves = X =>
  poserH(
    $("#anneaux"),
    Object.keys(RELEVES)
      .map(k => {
        const v = X[k] && RELEVES[k](X[k]);
        return v
          ? `<li><button type="button" id="an-${k}" data-ouvre="${v[2]}"><b>${flou(esc(v[0]))}</b><span>${esc(v[1])}</span></button></li>`
          : "";
      })
      .join("")
  );

/* --- Rangs --- */
function rangs(X) {
  const L = [],
    xp = (x, T) => (x.xp_prochain_niveau ? (x.xp - T[x.niveau - 1]) / (x.xp_prochain_niveau - T[x.niveau - 1]) : 1),
    dit = x =>
      x.xp_prochain_niveau
        ? `Niveau ${x.niveau}, encore ${NF.format(x.xp_prochain_niveau - x.xp)} XP`
        : `Niveau ${x.niveau}, le dernier`;
  if (X.quetes) L.push(["Quêtes", X.quetes.rang, dit(X.quetes), xp(X.quetes, XPQ), "quetes:progression"]);
  if (X.train) L.push(["Sport", X.train.rang, dit(X.train), xp(X.train, XPT), "train:progression"]);
  if (X.fin?.fonds_urgence.cible) {
    const f = X.fin.fonds_urgence,
      S = [
        ["E", 0],
        ["D", 15],
        ["C", 30],
        ["B", 50],
        ["A", 75],
        ["S", 100],
        ["SS", 150]
      ],
      i = S.findIndex(s => s[0] === f.rang),
      n = S[i + 1];
    L.push([
      "Argent",
      f.rang,
      n ? `Rang ${n[0]} à ${eur((f.cible * n[1]) / 100)} de fonds` : "Le dernier rang",
      n ? (f.pourcent - S[i][1]) / (n[1] - S[i][1]) : 1,
      "fin:rangs"
    ]);
  }
  if (X.chess?.palier) {
    const i = PALIER.indexOf(X.chess.palier);
    L.push(["Échecs", String(i + 1), X.chess.palier, (i + 1) / PALIER.length, "chess:parcours"]);
  }
  return L;
}
const peindreRangs = X => {
  const L = rangs(X);
  $("#rangs").hidden = !L.length;
  poserH(
    $("#l-rangs"),
    L.map(
      ([n, r, t, p, o]) =>
        `<li><button type="button" id="rg-${sansAcc(n)}" data-ouvre="${o}"><b>${esc(r)}</b><span><em>${n}</em><small>${flou(esc(t))}</small><i><u style="width:${(Math.max(0, Math.min(1, p || 0)) * 100).toFixed(1)}%"></u></i></span></button></li>`
    ).join("")
  );
};

/* --- Régularité : quatorze jours, une ligne par domaine. Un jour compte dès que quelque chose y est noté. --- */
function activite() {
  const A = {},
    h = lireVivant("hub"),
    q = lireVivant("quetes"),
    t = lireVivant("train"),
    f = lireVivant("fin"),
    c = lireVivant("chess");
  if (h)
    A.hub = d =>
      Math.max(
        (h.sg?.d?.[d]?.c || []).filter(Boolean).length / 6,
        h.sleep?.[d] > 0 || (h.ev || []).some(e => e.done?.[d]) ? 0.25 : 0
      );
  if (q) {
    const W = {};
    for (const w of q.history || [])
      if (Array.isArray(w.days) && w.nd > 0) W[w.weekId] = w.days.map(n => Math.min(1, n / w.nd));
    const L = (q.week?.dailies || []).filter(d => !d.paused);
    if (L.length)
      W[q.week.weekId] = [0, 1, 2, 3, 4, 5, 6].map(i => L.filter(d => d.days?.[i] === true).length / L.length);
    A.quetes = d => W[semISO(P(d))]?.[wd(P(d))] || 0;
  }
  if (t) {
    const S = new Set((t.archive || []).map(a => a.date));
    A.train = d => (S.has(d) ? 1 : 0);
  }
  if (f) {
    const S = new Set(f.tx.map(t => t.date));
    A.fin = d => (S.has(d) ? 1 : 0);
  }
  if (c) A.chess = d => (c.jours?.[d] ? Math.min(1, 0.4 + c.jours[d] / 25) : 0);
  return A;
}
function peindreRegularite() {
  const A = activite(),
    T = jour(),
    J = Array.from({ length: 14 }, (_, i) => plus(T, i - 13)),
    K = BOBINES.map(b => b.k).filter(k => A[k]);
  $("#regularite").hidden = !K.length;
  if (!K.length) return;
  poserH(
    $("#grille"),
    `<span></span>${J.map(d => `<small class="${d === T ? "auj" : ""}" aria-hidden="true">${"LMMJVSD"[wd(P(d))]}</small>`).join("")}<small></small>` +
      K.map(k => {
        let n = 0;
        const C = J.map(d => {
          const v = A[k](d);
          if (v) n++;
          return `<i class="${d === T ? "auj" : ""}" title="${NOMB[k]}, ${esc(long(d))} : ${v ? "noté" : "rien de noté"}"${v ? ` style="--v:${Math.round(30 + v * 70)}%"` : ""}></i>`;
        }).join("");
        return `<span class="qui">${NOMB[k]}</span>${C}<b aria-label="${pl(n, "jour noté", "jours notés")} sur 14">${n} j</b>`;
      }).join("")
  );
}

/* --- Signaux : ce qu'aucune appli ne voit toute seule --- */
const paques = a => {
  const g = a % 19,
    c = (a / 100) | 0,
    h = (c - ((c / 4) | 0) - (((8 * c + 13) / 25) | 0) + 19 * g + 15) % 30,
    i = h - ((h / 28) | 0) * (1 - ((29 / (h + 1)) | 0) * (((21 - g) / 11) | 0)),
    j = (a + ((a / 4) | 0) + i + 2 - c + ((c / 4) | 0)) % 7,
    l = i - j,
    m = 3 + (((l + 40) / 44) | 0);
  return `${a}-${pad(m)}-${pad(l + 28 - 31 * ((m / 4) | 0))}`;
};
const ferie = d => {
  const p = paques(+d.slice(0, 4));
  return (
    {
      "01-01": "jour de l'An",
      "05-01": "fête du Travail",
      "05-08": "8 mai",
      "07-14": "14 juillet",
      "08-15": "15 août",
      "11-01": "Toussaint",
      "11-11": "11 novembre",
      "12-25": "Noël"
    }[d.slice(5)] ||
    { [plus(p, 1)]: "lundi de Pâques", [plus(p, 39)]: "Ascension", [plus(p, 50)]: "lundi de Pentecôte" }[d] ||
    ""
  );
};
let lienNet = null;
function signaux(X, ici = new Date()) {
  const L = [],
    T = jour(ici),
    h = ici.getHours(),
    j = wd(ici),
    vif = k => (X[k]?.source === "en direct" ? X[k] : null),
    s = (t, d, b, a) => L.push({ t, d: d.replace(/\.\.$/, "."), b, a });
  const hub = vif("hub"),
    tr = vif("train"),
    fin = vif("fin"),
    co = vif("courses"),
    q = vif("quetes"),
    ch = vif("chess"),
    o = lireVivant("hub");
  /* Demain */
  const dem = (hub?.sept_jours.find(x => x.date === plus(T, 1))?.evenements || []).filter(
      e => e.heure || !hub.aujourdhui.some(a => a.id === e.id)
    ),
    fe = ferie(plus(T, 1));
  /* sans ce qui revient chaque jour */ if (dem.length || fe)
    s(
      "Demain" + (fe ? `, ${fe}` : ""),
      dem.length
        ? dem
            .slice(0, 3)
            .map(e => e.titre + (e.heure ? " à " + e.heure : ""))
            .join(", ") + "."
        : "Jour férié.",
      "Voir la semaine",
      `data-ouvre="hub:w"`
    );
  /* Prélèvements de la semaine et prix qui viennent de monter */
  if (fin) {
    const V = prelevementsAVenir(7),
      H = haussesRecentes();
    if (V.length)
      s(
        V.length > 1 ? `${V.length} prélèvements dans les sept jours` : "Un prélèvement dans les sept jours",
        (V.length > 1 ? `${euros(arr(V.reduce((t, a) => t + a.montant, 0)))} en tout : ` : "") +
          V.slice(0, 3).map(prelevement).join(" ; ") +
          (V.length > 3 ? ` ; et ${V.length - 3} de plus` : "") +
          ".",
        "Voir les abonnements",
        `data-ouvre="fin:abonnements"`
      );
    if (H.length)
      s(
        H.length > 1 ? `${H.length} abonnements ont augmenté` : "Un abonnement a augmenté",
        H.slice(0, 3).map(hausseDite).join(" ; ").replace(/\.?$/, ".") +
          ` ${H.length > 1 ? "En tout, " : "Soit "}${euros(arr(H.reduce((t, x) => t + x.h.an, 0)))} de plus par an.`,
        "Voir les abonnements",
        `data-ouvre="fin:abonnements"`
      );
  }
  /* Sport et agenda : une soirée libre pour la prochaine séance. Ni jour férié, ni veille de fête. */
  const n = tr?.restantes[0],
    reste = tr ? tr.objectif_semaine - tr.seances_semaine : 0,
    dejaPrevu = d => [...(d === T ? hub.aujourdhui : hub.sept_jours.find(x => x.date === d)?.evenements || [])];
  if (hub && n && reste > 0 && !tr.en_cours) {
    const libres = [];
    let prevue = false;
    for (let i = 0; i <= 6 - j; i++) {
      const d = plus(T, i),
        E = dejaPrevu(d);
      if (E.some(e => sansAcc(e.titre).includes(sansAcc(n.nom)) && !e.fait)) prevue = true;
      if (ferie(d) || /-12-(24|31)$/.test(d) || (i === 0 && (h >= 18 || tr.derniere?.date === T))) continue;
      if (!E.some(e => e.heure >= "17:00")) libres.push(d);
    }
    const arret = !tr.seances_semaine && (!tr.derniere || ecart(tr.derniere.date, T) > 10),
      nom = d => (d === T ? "ce soir" : JSEM[wd(P(d))]);
    if (libres.length && !prevue)
      s(
        arret
          ? "Reprise en douceur"
          : reste > 1
            ? `Encore ${reste} séances cette semaine`
            : "Encore une séance cette semaine",
        (arret
          ? `${tr.derniere ? `Dernière séance le ${court(tr.derniere.date)} ` : ""}Une séance, même courte, suffit pour reprendre. `
              .replace(/\.? Une/, ". Une")
              .replace(/^\. /, "")
          : "") + `${libres.length > 1 ? "Soirées libres" : "Soirée libre"} : ${libres.map(nom).join(", ")}.`,
        `Caler ${nom(libres[0])} à 18 h 30`,
        `data-caler="${libres[0]}"`
      );
  }
  /* Sommeil et sport */
  const nuit = +o?.sleep?.[T];
  if (hub && nuit > 0 && nuit < 6.5)
    s(
      "Nuit courte",
      `${heuresTxt(nuit)} de sommeil.` +
        (n && reste > 0 && tr.derniere?.date !== T
          ? " Si tu t'entraînes aujourd'hui, garde de la marge."
          : " Vise une soirée plus calme."),
      null
    );
  /* Courses et argent */
  const a = fin && aDepenser(),
    sem = co?.semaines[co.semaine_en_cours - 1];
  if (
    a &&
    sem &&
    a.reste > 0 &&
    !sem.pris &&
    sem.a_prendre.length &&
    !(depensesCourses(sem.du, sem.au) > 0) &&
    sem.total > a.reste * 0.5
  )
    s(
      "Les courses pèsent sur la fin de mois",
      `La liste de la semaine est à ${eur(sem.total)}, et il reste ${eur(a.reste)} jusqu'au ${court(a.fin)}.`,
      "Voir la liste",
      `data-ouvre="courses:courses"`
    );
  if (fin) {
    const M = fin.mois_precedents.filter(m => m.depenses > 0),
      moy = M.length ? M.reduce((t, m) => t + m.depenses, 0) / M.length : 0,
      m = fin.mois_en_cours,
      g = m.plus_grosses_categories?.[0];
    if (moy && m.depenses > moy * 1.03)
      s(
        "Un mois plus cher que d'habitude",
        `${eur(m.depenses)} dépensés, contre ${eur(moy)} en moyenne.${g ? ` Premier poste : ${g.nom}, ${eur(g.montant)}.` : ""}`,
        "Voir le mois",
        `data-ouvre="fin:mensuel"`
      );
  }
  /* Le lien le plus net entre deux domaines, calculé par « Liens entre données » */
  if (lienNet) s("Un lien dans tes données", lienNet, "Tous les liens", "data-liens");
  /* Séries et paliers */
  const S = [],
    sq = lireVivant("quetes")?.streak;
  if (h >= 17 && q?.serie_jours > 1 && sq?.last < T) S.push(`Quêtes, ${q.serie_jours} jours`);
  if (h >= 17 && ch?.jours_de_suite > 1 && !lireVivant("chess")?.jours?.[T])
    S.push(`Échecs, ${ch.jours_de_suite} jours`);
  if (S.length)
    s(S.length > 1 ? "Des séries à prolonger ce soir" : "Une série à prolonger ce soir", S.join(" ; ") + ".", null);
  for (const [nom, , t, p, ou] of rangs(X).slice(0, 2))
    if (p >= 0.88 && p < 1) s(`${nom} : le niveau suivant est proche`, t + ".", "Voir", `data-ouvre="${ou}"`);
  const jr = hub?.shugyo.jour;
  if ([26, 51, 76].includes(jr))
    s(
      "Le Shugyo change de phase",
      `Jour ${jr} : ${["Régularité", "Résistance", "Identité"][(jr - 26) / 25]} commence.`,
      "Ouvrir",
      `data-ouvre="hub:s"`
    );
  return L.slice(0, 6);
}
const peindreSignaux = X => {
  const L = signaux(X);
  $("#signaux").hidden = !L.length;
  poserH(
    $("#l-signaux"),
    L.map(
      (x, i) =>
        `<li><strong>${esc(x.t)}</strong><p>${flou(esc(x.d))}</p>${x.b ? `<button type="button" class="lien" id="sg-${i}" ${x.a}>${esc(x.b)}</button>` : ""}</li>`
    ).join("")
  );
};
const chercherLien = () => {
  try {
    const r = liensDonnees().R.find(r => r.etat === "net"),
      t = r && lienDit(r);
    lienNet = t ? majus(t).replace(/\.?$/, ".") : null;
    if (lienNet) peindreAccueil(true);
  } catch {}
};

/* --- Tout ce que l'accueil ajoute, redessiné avec lui --- */
/* Le domaine d'une chose à faire, d'après ce que fait son bouton. */
function domaineDe(x) {
  if (!x) return null;
  const a = x.a;
  if (a.startsWith("fait=q:")) return "quetes";
  if (/^fait=(e|pri):/.test(a) || /^noter=(J'ai dormi|Ma priorit)/.test(a)) return "hub";
  if (/^seance=|^noter=Je p/.test(a)) return "train";
  if (a.startsWith("recette=")) return "courses";
  const m = a.match(/^ouvre=(\w+):/);
  return m && NOMB[m[1]] ? m[1] : null;
}
function peindreCockpit(X) {
  dernierX = X;
  document.body.classList.toggle("discret", !!reg().discret);
  $("#discret").setAttribute("aria-pressed", !!reg().discret);
  peindreReacteur(X);
  peindreReleves(X);
  peindreRangs(X);
  peindreRegularite();
  peindreSignaux(X);
  peindreOr(X);
}

/* --- Les bobines ouvrent leur carte --- */
function montrerCarte(k) {
  const z = $("#c-" + k);
  if (!z || z.hidden) return ouvrir(k);
  const d = z.firstElementChild,
    deja = d.open && z.classList.contains("choisie");
  document.querySelectorAll("#cartes article").forEach(a => {
    a.classList.toggle("choisie", a === z && !deja);
    if (large.matches && a !== z) a.firstElementChild.open = false;
  });
  d.open = !deja;
  toile.querySelectorAll(".bobine").forEach(g => g.classList.toggle("choisie", !deja && g.dataset.bob === k));
  if (!deja) {
    d.firstElementChild.focus({ preventScroll: true });
    z.scrollIntoView({ block: large.matches ? "nearest" : "start", behavior: calme.matches ? "auto" : "smooth" });
  }
}
toile.addEventListener("click", e => {
  const g = e.target.closest("[data-bob]");
  if (g) montrerCarte(g.dataset.bob);
});
toile.addEventListener("keydown", e => {
  const g = e.target.closest("[data-bob]");
  if (g && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    montrerCarte(g.dataset.bob);
  }
});
$("#v-accueil").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.caler) {
    const n = calc("train")?.restantes[0];
    if (n)
      geste(
        () => agir("hub", "evenement", { t: n.nom, date: d.caler, time: "18:30" }),
        `${n.nom} : ${d.caler === jour() ? "ce soir" : long(d.caler)} à 18 h 30.`
      );
  } else if ("suite" in d) {
    toutVoir = !toutVoir;
    peindreAccueil(true);
  } else if ("briefing" in d) briefing();
});
$("#discret").onclick = () => {
  regler({ discret: !reg().discret });
  peindreCockpit(dernierX);
};

/* --- Minuteur : il tourne au centre du réacteur, même si la page est rechargée --- */
const CLE_MIN = "jarvis-minuteur";
let minuteur = null,
  tMin = 0;
try {
  const m = JSON.parse(localStorage.getItem(CLE_MIN));
  if (m?.fin > Date.now() && m.duree > 0) minuteur = m;
} catch {}
function lancerMinuteur(s, nom = "") {
  minuteur = { fin: Date.now() + s * 1000, duree: s * 1000, nom: nom.slice(0, 24) };
  try {
    localStorage.setItem(CLE_MIN, JSON.stringify(minuteur));
  } catch {}
  rythmer();
  peindreCentre();
}
function arreterMinuteur() {
  minuteur = null;
  try {
    localStorage.removeItem(CLE_MIN);
  } catch {}
  clearInterval(tMin);
  peindreCentre();
}
function rythmer() {
  clearInterval(tMin);
  tMin = setInterval(() => {
    if (!minuteur) return clearInterval(tMin);
    if (minuteur.fin <= Date.now()) {
      const n = minuteur.nom;
      arreterMinuteur();
      sonner();
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {}
      const t = n ? `${majus(n)} : c'est l'heure.` : "Le minuteur est terminé.";
      avis(t);
      if (vocal()) lireVoix(t, "minuteur");
    } else if (vue === "accueil") peindreCentre();
  }, 500);
}
let acM = null;
function sonner() {
  if (!SONS) return;
  try {
    acM ||= new (window.AudioContext || window.webkitAudioContext)();
    acM.resume?.();
    [0, 0.24, 0.48].forEach((t0, i) => {
      const o = acM.createOscillator(),
        g = acM.createGain(),
        t = acM.currentTime + t0;
      o.type = "triangle";
      o.frequency.value = i > 1 ? 1318 : 988;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g);
      g.connect(acM.destination);
      o.start(t);
      o.stop(t + 0.35);
    });
  } catch {}
}
const dureeMinuteur = s =>
  s % 3600 === 0
    ? pl(s / 3600, "heure")
    : s % 60 === 0
      ? pl(s / 60, "minute")
      : s < 60
        ? pl(s, "seconde")
        : `${Math.floor(s / 60)} min ${pad(s % 60)} s`;

/* --- Briefing : dans Claude, l'assistant le prépare avec l'agenda et les mails ; ailleurs, il se compose ici --- */
function briefingDit() {
  const X = Object.fromEntries(DOMS.map(k => [k, calc(k)])),
    h = new Date().getHours(),
    R = [`${h < 18 ? "Bonjour" : "Bonsoir"}${PRENOM ? " " + PRENOM : ""}. Nous sommes ${long(jour())}.`];
  if (!DOMS.some(k => X[k] && k !== "courses"))
    return R[0] + " Reprends d'abord tes données, et je te ferai le point chaque jour.";
  R.push(maintenantDit());
  for (const k of ["hub", "quetes", "train", "fin", "courses", "chess"]) if (X[k]) R.push(PH[k](X[k]));
  const S = signaux(X).slice(0, 2);
  if (S.length) R.push(S.map(s => `${s.t} : ${s.d[0].toLowerCase() + s.d.slice(1)}`).join(" "));
  return R.join("\n");
}
function briefing() {
  if (occupe) return;
  if (sample) return void demander(IDEES[0][1], { voix: true });
  const t = briefingDit(),
    h = Date.now(),
    m = { id: uid(), r: "j", t, h: h + 1 };
  ecrire([...msgs(), { id: uid(), r: "u", t: "Briefing", h }, m]);
  parler(true);
  peindreFil(true);
  if (aVoix()) lireVoix(t, m.id, true);
}

/* --- Ce que le cockpit comprend, écrit ou dicté. Rend null si la phrase n'est pas pour lui. --- */
async function cockpitDit(s, lot) {
  let m;
  s = s.replace(/[ ?.!]+$/, "");
  if ((m = s.match(/^(?:mets |enfile |change |passe (?:en |a )?|active )?(?:l'|la |une |d')?armure\b ?(.*)$/))) {
    const w = m[1]
        .replace(/\b(?:3|trois)\b/, "iii")
        .replace(/\b(?:2|deux)\b/, "ii")
        .trim(),
      A = ARMURES.find(a => sansAcc(a.n) === w) || (w && ARMURES.find(a => sansAcc(a.n).includes(w)));
    if (!A) return `Armures disponibles : ${ARMURES.map(a => a.n).join(", ")}.`;
    await faire(() => changerReglage("armure", A.id), lot);
    lot.L.push("Armure : " + A.n);
    return `Armure ${A.n} en place.`;
  }
  if (
    (m = s.match(/^(?:(active|mets|passe en|desactive|coupe|enleve|quitte) )?(?:le |en )?mode discret$/)) ||
    (m = s.match(/^(masque|cache|floute|montre|affiche) (?:les |mes )montants$/))
  ) {
    const oui = !/^(?:desactive|coupe|enleve|quitte|montre|affiche)/.test(m[1] || "");
    await faire(() => changerReglage("discret", oui), lot);
    lot.L.push("Mode discret : " + (oui ? "oui" : "non"));
    peindreCockpit(dernierX);
    return oui
      ? "Mode discret : les montants sont floutés sur l'accueil, dans les bilans et dans la conversation. Tes applis les montrent toujours."
      : "Les montants sont de nouveau visibles.";
  }
  if (/^(?:fais|faire|lance|ouvre|commence|on fait)?(?:-moi)? ?(?:la |ma )?revue(?: d(?:u dimanche|e (?:la |ma )?semaine))?$/.test(s)) {
    if (!revueSemaine()) return "Je n'ai pas encore de quêtes notées pour cette semaine.";
    ouvrirRevue();
    return "J'ouvre ta revue.";
  }
  if (/^(?:arrete|stoppe|annule|coupe|enleve) (?:le |mon )?minuteur$/.test(s)) {
    if (!minuteur) return "Aucun minuteur en cours.";
    arreterMinuteur();
    return "Minuteur arrêté.";
  }
  if (
    (m = s.match(
      /^(?:mets |lance |demarre |fais |programme )?(?:moi )?(?:un |le )?minuteur(?: (?:de |pour )?(\d{1,3}) ?(h|heures?|min|minutes?|mn|s|sec|secondes?)?)?(?: (?:pour )?(?:les |le |la )?(.*))?$/
    ))
  ) {
    if (!m[1]) return "Dis-moi une durée, par exemple « minuteur 10 minutes ».";
    const u = m[2] || "min",
      n = +m[1] * (/^h/.test(u) ? 3600 : /^s/.test(u) ? 1 : 60);
    if (!n || n > 36000) return "Choisis une durée entre une seconde et dix heures.";
    lancerMinuteur(n, m[3] || "");
    return `Minuteur lancé : ${dureeMinuteur(n)}${m[3] ? ", " + m[3] : ""}.`;
  }
  if (!sample && /^(?:fais(?:-moi)? |lance |donne(?:-moi)? )?(?:le |mon |un )?briefing(?: du jour)?$/.test(s))
    return briefingDit();
  return null;
}
