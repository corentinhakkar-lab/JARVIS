"use strict";
/* ============ Les vraies applis, chacune dans son cadre ============ */
/* F[appli] : son cadre, sa fenêtre et ses actions (apps/actions/). Une fois ouvert, un cadre reste en vie : on retrouve l'appli où on l'a laissée. */
const F = {},
  voulu = {},
  attend = {};
/* Les écrans de chaque appli. Le premier est son accueil. */
const EC = {
  hub: { o: "Aujourd'hui", n: "Notes", w: "Semaine", q: "Quêtes", s: "Shugyo", y: "Année et objectifs" },
  quetes: { dashboard: "Statut", week: "Semaine", progression: "Progrès", history: "Archives", guide: "Règles" },
  train: {
    dashboard: "Statut",
    train: "Séance en cours",
    sessions: "Séances",
    mesure: "Programme sur mesure",
    exercices: "Bibliothèque d'exercices",
    guide: "Guide",
    corps: "Poids et mesures",
    muscles: "Muscles de la semaine",
    nutrition: "Nutrition",
    activity: "Calendrier",
    history: "Archives",
    progression: "Progrès"
  },
  fin: {
    dashboard: "Statut",
    journal: "Journal",
    mensuel: "Bilan par mois",
    previsions: "Prévisions",
    abonnements: "Abonnements",
    plan: "Plan",
    rangs: "Rangs",
    patrimoine: "Patrimoine"
  },
  chess: {
    jour: "Aujourd'hui",
    parcours: "Parcours",
    tactique: "Tactique",
    ouvertures: "Ouvertures",
    finales: "Finales",
    jouer: "Partie",
    analyse: "Analyse",
    progres: "Progrès"
  },
  courses: {
    menus: "Menus",
    recettes: "Recettes",
    courses: "Liste de courses",
    "budget-mois": "Budget",
    reperes: "Repères"
  }
};
/* Des fenêtres précises, ouvertes par leur nom : l'écran où elles vivent, puis l'action qui les ouvre. */
const FENETRES = {
  fin: { releve: ["journal", "Importer un relevé bancaire"] },
  hub: { calendrier: ["w", "Calendrier et santé du téléphone"] },
  courses: {
    ticket: ["courses", "Ticket de caisse"],
    prix: ["budget-mois", "Évolution des prix"],
    ajoutRecette: ["recettes", "Nouvelle recette"]
  }
};
let vue = "accueil"; // accueil, reglages, ou une appli
const large = matchMedia("(min-width:1000px)");
const cadreDe = k => APPS[k]?.dans || k,
  visible = k => vue === cadreDe(k) && !document.hidden,
  ecranVoulu = k => {
    const e = voulu[k];
    if (k === "hub") delete voulu.hub;
    return e;
  };

function charger(k) {
  k = cadreDe(k);
  if (!APPS[k] || F[k]?.el || attente || !ouvrable(k)) return;
  const el = document.createElement("iframe");
  el.title = APPS[k].t;
  el.allow = "clipboard-read; clipboard-write; fullscreen; autoplay; screen-wake-lock";
  el.dataset.app = k;
  el.src = APPS[k].page;
  F[k] = { el };
  $("#cadres").append(el);
  el.classList.toggle("on", vue === k);
}
function appliPrete(k, J, win) {
  F[k] = { ...F[k], J, win };
  if (voulu[k] && k !== "hub") {
    const e = voulu[k];
    delete voulu[k];
    try {
      J.aller(e);
    } catch {}
  }
  (attend[k] || []).forEach(f => f(J));
  delete attend[k];
  if (k === "hub" && lireVivant("quetes"))
    setTimeout(() => {
      try {
        J.quetes();
      } catch {}
    }, 60);
  appliquerPrefs();
  peindreAccueil();
  peindreReglages();
}
/* Fait agir une appli, en l'ouvrant derrière si besoin. */
async function agir(k, fn, ...a) {
  if (!ouvrable(k))
    throw new Error(`${APPS[k].t} : reprends d'abord tes données dans Cortex (onglet ${APPS[cadreDe(k)].n}).`);
  charger(k);
  if (k === "quetes" && !F.quetes?.J) agir("hub", "quetes").catch(() => {});
  const J =
    F[k]?.J ||
    (await new Promise((ok, ko) => {
      const t = setTimeout(() => ko(new Error(APPS[k].t + " ne répond pas. Réessaie.")), 20000);
      (attend[k] ||= []).push(J => {
        clearTimeout(t);
        ok(J);
      });
    }));
  if (typeof J[fn] !== "function")
    throw new Error(
      `${APPS[k].t} : cette page n'est pas à jour. Remplace aussi ${APPS[cadreDe(k)].page.replace(/^.*\//, "")} par la nouvelle version.`
    );
  return J[fn](...a);
}
/* Ses données ont changé ailleurs : l'appli repart de la nouvelle version. */
function recharger(k) {
  if (k === "quetes") {
    const q = F.hub?.win?.document.getElementById("f-q");
    delete F.quetes;
    if (q) q.contentWindow.location.reload();
    return;
  }
  const f = F[k];
  if (!f?.el) return;
  delete f.J;
  delete f.win;
  if (k === "hub") delete F.quetes;
  f.el.contentWindow.location.reload();
}
function ouvrir(k, ecran) {
  if (k === "jarvis") return parler(true);
  if (k === "reglages") {
    section = SECTIONS[ecran] ? ecran : null;
    if (!large.matches) parler(false);
  }
  const fen = FENETRES[k]?.[ecran] && ecran;
  if (fen) ecran = FENETRES[k][fen][0];
  const c = cadreDe(k);
  if (c !== vue) document.querySelectorAll("dialog[open]").forEach(d => d.close());
  if (ecran && APPS[k]) {
    if (F[k]?.J) {
      try {
        F[k].J.aller(ecran);
      } catch {}
    } else voulu[k] = ecran;
  }
  if (k === "quetes") {
    if (F.hub?.J) F.hub.J.aller("q");
    else voulu.hub = "q";
  }
  aller(c);
  if (fen && ouvrable(k)) agir(k, fen).catch(e => avis(e.message));
}
/* Nouvel appui sur l'onglet déjà ouvert : l'accueil remonte, une appli revient à son premier écran. */
function auDebut(v) {
  if (APPS[v]) return F[v]?.J?.debut?.(Object.keys(EC[v])[0]);
  $("#v-accueil").scrollTo({
    top: 0,
    behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"
  });
}
function aller(v) {
  vue = v;
  document.body.dataset.vue = v;
  charger(v);
  const app = !!APPS[v];
  $("#v-accueil").hidden = v !== "accueil";
  $("#v-reglages").hidden = v !== "reglages";
  $("#v-app").classList.toggle("on", app);
  for (const k in F) {
    F[k].el?.classList.toggle("on", k === v);
    try {
      F[k].win?.pont.voir(visible(k));
    } catch {}
  }
  if (v === "hub")
    try {
      F.hub?.J?.rafraichir();
    } catch {}
  document
    .querySelectorAll("#rail [data-v]")
    .forEach(b => (b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  peindreReprise();
  if (v === "accueil") peindreAccueil();
  dessinR = "";
  peindreReglages();
}
/* Onglet d'une appli dont les données ne sont pas encore dans Jarvis. */
function peindreReprise() {
  const z = $("#reprise"),
    k = vue;
  z.hidden = !APPS[k] || (!attente && ouvrable(k));
  if (z.hidden) return;
  if (attente) {
    z.innerHTML = `<div class="feuille"><p class="mut">${lent ? "Je n'arrive pas à joindre tes données pour l'instant. Je continue d'essayer." : "J'ouvre tes données…"}</p></div>`;
    return;
  }
  if (z.dataset.k === k && z.querySelector("textarea")) return;
  z.dataset.k = k;
  z.innerHTML = `<div class="feuille"><h1>Reprends tes données ${esc(APPS[k].t)}</h1><p>Une seule fois. Ensuite, tout se gère ici et se retrouve sur tes appareils.</p>
    <ol>${APPS[k].ou.map(t => `<li>${esc(t)}</li>`).join("")}</ol><p><a href="https://corentinhakkar-lab.github.io/${APPS[k].site}/" target="_blank" rel="noopener">Ouvrir ${esc(APPS[k].t)} en ligne</a></p>
    ${k === "chess" ? "" : `<label class="b p fich">Choisir le fichier<input type="file" data-fich accept=".json,.txt,application/json,text/plain"></label>`}
    <label>${k === "chess" ? "Colle ta progression" : "Ou colle son contenu"}<textarea rows="3" data-colle></textarea></label><div class="rang"><button type="button" class="b${k === "chess" ? " p" : ""}" data-reprend>Reprendre ce texte</button><button type="button" class="b nu" data-neuf="${k}">Commencer sans reprise</button></div></div>`;
}
function demarrerApplis() {
  peindreReprise();
  charger("hub");
  if (APPS[vue]) charger(vue);
  setTimeout(() => charger("courses"), 900);
  setTimeout(autoBientot, col ? 6000 : 0);
} // les quêtes automatiques : après l'arrivée des changements d'un autre appareil
async function bilanReprise(L, vieux) {
  if (!L.length)
    return dire(
      vieux
        ? "C'est l'ancienne copie allégée de Cortex : il y manque des données. Prends plutôt la sauvegarde faite dans l'appli."
        : "Je n'ai pas reconnu de sauvegarde de tes applis."
    );
  const R = await reprendre(L);
  if (!R.length) return;
  peindre();
  peindreReprise();
  demarrerApplis();
  avis("Repris : " + R.map(k => APPS[k].t).join(", ") + ".");
}
