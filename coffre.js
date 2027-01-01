"use strict";
/* ============ Les applis réunies ============ */
/* cle : l'endroit où l'appli garde ses données. page : le vrai code de l'appli, dans apps/. */
const APPS = {
  hub: {
    n: "Journée",
    t: "Dashboard",
    cle: "sys_hub_v1",
    page: "dashboard.html",
    site: "Dashboard",
    ou: [
      "Ouvre ton Dashboard.",
      "Touche ⚙, puis « Sauvegarder tout ».",
      "Reviens ici et choisis le fichier. Il contient aussi tes Quêtes."
    ]
  },
  quetes: { n: "Quêtes", t: "Quêtes", cle: "solo_leveling_v4", dans: "hub", ou: [] },
  chess: {
    n: "Échecs",
    t: "Huitième rangée",
    cle: "huitieme-rangee-1",
    page: "echecs.html",
    site: "Chess",
    ou: ["Ouvre Huitième rangée.", "Progrès, Réglages, « Copier ma progression ».", "Reviens ici et colle le texte."]
  },
  train: {
    n: "Sport",
    t: "Entraînement",
    cle: "sl_training_v1",
    page: "entrainement.html",
    site: "hunter",
    ou: [
      "Ouvre ton appli d'entraînement.",
      "Onglet Système, « Exporter (JSON) ».",
      "Reviens ici, choisis le fichier ou colle le texte."
    ]
  },
  fin: {
    n: "Argent",
    t: "Finances",
    cle: "sl_finance_v1",
    page: "finances.html",
    site: "FS",
    ou: [
      "Ouvre tes Finances.",
      "Paramètres, « Sauvegarde JSON ».",
      "Reviens ici, choisis le fichier ou colle le texte."
    ]
  },
  courses: {
    n: "Courses",
    t: "Courses et menus",
    cle: "courses-famille-1",
    page: "courses.html",
    ou: [],
    neuf: true
  }
};
const DOMS = Object.keys(APPS),
  NOM_DE = Object.fromEntries(DOMS.map(k => [APPS[k].cle, k]));
const BON = {
  hub: o => Array.isArray(o.ev) || !!o.sg || !!o.habits,
  quetes: o => !!o.week && !!o.history,
  train: o => Array.isArray(o.sessions) && Array.isArray(o.archive),
  fin: o => Array.isArray(o.tx) && Array.isArray(o.cats),
  chess: o => "pr" in o && "jours" in o && "parties" in o,
  courses: o => Object.keys(o).every(k => /^(cfg|plan\d|i-|x-|rec-|art-)/.test(k))
};

/* ============ 1. Les petites données de Jarvis : navigateur, puis base privée ============ */
/* M : un petit document par chose (réglages, conversation, tâche, souvenir, en-tête d'une appli). */
const CLE = "jarvis-1";
let M = {},
  sale = new Set(),
  col = null,
  blocs = null,
  pret = false,
  pousse = false;
try {
  const x = JSON.parse(localStorage.getItem(CLE));
  if (x) {
    M = x.M || {};
    sale = new Set(x.sale || []);
  }
} catch {}
function local() {
  if (stocker(CLE, JSON.stringify({ M, sale: [...sale] }))) {
    hors.delete(CLE);
    return;
  }
  hors.add(CLE);
  if (col && pret && !sale.size) retirer(CLE);
  changement(); // tout est en ligne : une copie en retard renverrait de vieilles valeurs
}
const mettre = (id, v) => {
    M[id] = v;
    sale.add(id);
    local();
    pousser();
  },
  oter = id => {
    delete M[id];
    sale.add(id);
    local();
    pousser();
  };
async function pousser() {
  if (!col || !pret || pousse) return;
  pousse = true;
  for (let tour = 0; sale.size && tour < 200; tour++) {
    const id = [...sale][0],
      v = M[id];
    try {
      v ? await col.doc(id).set(v) : await col.doc(id).delete();
      pannes.delete(CLE);
      if (M[id] === v) sale.delete(id);
    } catch (e) {
      if (e?.code === "invalid_argument" || e?.code === "quota_exceeded") {
        sale.delete(id);
        avis("Une donnée n'a pas pu être enregistrée en ligne. Elle reste sur cet appareil.");
      } else {
        pannes.add(CLE);
        break;
      }
    }
  }
  pousse = false;
  local();
}
const liste = k =>
  Object.entries(M)
    .filter(([, v]) => v?.k === k)
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => (a.c || 0) - (b.c || 0));
const reg = () => M.reglages || { k: "reglages", voix: false, consignes: "" },
  regler = x => mettre("reglages", { ...reg(), ...x });
const msgs = () => M.conv?.m || [];
const ecrire = m => {
  let L = m.slice(-40);
  while (L.length > 4 && JSON.stringify(L).length > 9e4) L = L.slice(2);
  mettre("conv", { k: "conv", m: L });
};

/* ============ 2. Les données des applis ============ */
/* Le navigateur garde la copie de travail, sous la clé d'origine de chaque appli. La base privée garde la copie durable :
   des morceaux (lists/blocs), puis un en-tête « h-appli » écrit en dernier. Un autre appareil ne lit donc jamais une copie à moitié écrite. */
const mem = new Map(),
  TETES = "jarvis-coffre",
  TAILLE = 7e4;
let T = {};
try {
  T = JSON.parse(localStorage.getItem(TETES)) || {};
} catch {}
const garderT = () => stocker(TETES, JSON.stringify(T));
const lire = k => {
  if (!mem.has(k)) {
    let v = null;
    try {
      v = localStorage.getItem(k);
    } catch {}
    mem.set(k, v);
  }
  return mem.get(k);
};
/* La place. Une réserve est occupée d'avance : le jour où il faut la rendre, tout s'enregistre encore, et Jarvis prévient.
   Une fois tout plein, la copie déjà enregistrée reste en place ; « hors » retient ce qui n'est qu'en mémoire, et chaque occasion de l'enregistrer est saisie. */
const RESERVE = "jarvis-reserve",
  hors = new Set(),
  retirer = k => {
    try {
      localStorage.removeItem(k);
    } catch {}
  };
const pannes = new Set();
let serre = false; // pannes : ce dont le dernier envoi en ligne a échoué
const rendre = () => {
  try {
    if (localStorage.getItem(RESERVE) === null) return false;
  } catch {
    return false;
  }
  retirer(RESERVE);
  serre = true;
  changement();
  return true;
};
function reserver(large) {
  do
    try {
      if (localStorage.getItem(RESERVE) === null) localStorage.setItem(RESERVE, " ".repeat(131072));
      if (serre) {
        serre = false;
        changement();
      }
      return;
    } catch {}
  while (large && alleger());
  try {
    serre = localStorage.length > 0;
  } catch {}
}
/* Vrai si c'est écrit. Quand la place manque, les versions d'avant partent d'abord, la réserve ensuite. */
function stocker(k, v) {
  for (;;) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      if (!alleger() && !rendre()) return false;
    }
  }
}
const rattraper = () => {
  for (const k of [...hors]) k === CLE ? local() : poser(k, mem.get(k));
};
/* « pleine » : des changements ne sont que dans cette page. « serrée » : la réserve a servi, tout est encore enregistré. Avec la base en ligne, seul un envoi raté compte. */
const perdables = () => [...hors].filter(k => !col || pannes.has(NOM_DE[k] || CLE)),
  place = () => (perdables().length ? "pleine" : serre && !col ? "serree" : "");
const horsDit = () =>
  perdables()
    .map(k => (k === CLE ? "ta liste et tes réglages" : APPS[NOM_DE[k]].n))
    .join(", ");
/* Ce que chaque chose occupe ici, en part du total : [[nom, part], …]. Toutes les pages d'une même adresse partagent la place. */
function parts() {
  const G = {};
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i),
        n = k.length + localStorage.getItem(k).length;
      if (k === RESERVE) continue;
      total += n;
      const g = NOM_DE[k]
        ? APPS[NOM_DE[k]].n
        : k.startsWith("jarvis-avant-")
          ? "Versions d'avant"
          : /^jarvis-|^(?:sys_tab|sl_qopen|courses-famille-1-(?:w|plis))$/.test(k)
            ? "Liste, conversation, réglages"
            : "Autres pages de cette adresse";
      G[g] = (G[g] || 0) + n;
    }
  } catch {}
  return Object.entries(G)
    .map(([g, n]) => [g, n / total])
    .sort((a, b) => b[1] - a[1]);
}
function poser(k, v) {
  const moins = (lire(k)?.length || 0) > (v?.length || 0);
  mem.set(k, v);
  if (v === null) {
    retirer(k);
    hors.delete(k);
  } else if (stocker(k, v)) {
    if (hors.delete(k)) changement();
  } else if (NOM_DE[k]) {
    hors.add(k);
    changement();
    if (!col)
      avis(
        `Mémoire pleine : ton dernier changement dans ${APPS[NOM_DE[k]].n} n'est pas enregistré. Fais une sauvegarde.`,
        ["Sauvegarder", sauvegarder]
      );
  }
  if (moins && !hors.has(k)) {
    if (hors.size) rattraper();
    if (serre && !hors.size) reserver();
  } // de la place s'est libérée
}
let changeT;
const changement = () => {
  clearTimeout(changeT);
  changeT = setTimeout(() => peindreAccueil(), 60);
};
/* Appelé par les applis. geste : l'utilisateur a agi. Sans geste, une appli qui réécrit ses données en s'ouvrant ne compte pas comme un changement à envoyer. */
function ecrireAppli(app, k, v, geste) {
  const ici = lire(k);
  if (ici === v) return;
  const n = NOM_DE[k];
  if (n && geste && ici && T[n]?.copie !== jour()) {
    copieAvant(n, ici, T[n]?.modif, "avant les changements du " + court(jour()), true);
    T[n] = { ...T[n], copie: jour() };
  }
  poser(k, v);
  if (n && geste) {
    toucher(n);
    if (n === "hub" || n === "quetes") autoBientot();
  }
  changement();
}
function effacerAppli(app, k, geste) {
  if (lire(k) === null) return;
  poser(k, null);
  if (NOM_DE[k] && geste) changement();
}
const minuteurs = {},
  enCours = {},
  dernier = {};
function toucher(n) {
  T[n] = { ...T[n], sale: true, modif: Date.now() };
  garderT();
  programmer(n);
  peindreEtat();
}
function programmer(n, ms) {
  if (!col) return;
  clearTimeout(minuteurs[n]);
  minuteurs[n] = setTimeout(() => envoyer(n), ms ?? Math.max(4000, 15000 - (Date.now() - (dernier[n] || 0))));
}
const vider = () => {
  for (const n of DOMS)
    if (T[n]?.sale) {
      clearTimeout(minuteurs[n]);
      envoyer(n);
    }
};
const purger = (n, lot, nb) => {
  for (let i = 0; i < nb; i++)
    blocs
      ?.doc(`${n}-${lot}-${i}`)
      .delete()
      .catch(() => {});
};
let pleinDit = false;
async function envoyer(n) {
  if (!col || !pret || enCours[n] || !T[n]?.sale) return;
  const h = M["h-" + n];
  if (h && h.lot !== T[n].lot) return recevoir();
  const txt = lire(APPS[n].cle);
  if (txt === null) return;
  enCours[n] = true;
  const lot = uid(),
    nb = Math.max(1, Math.ceil(txt.length / TAILLE));
  let ok = false;
  T[n].essai = { lot, nb };
  garderT();
  peindreEtat();
  try {
    await Promise.all(
      Array.from({ length: nb }, (_, i) =>
        blocs.doc(`${n}-${lot}-${i}`).set({ lot, i, v: txt.slice(i * TAILLE, (i + 1) * TAILLE) })
      )
    );
    const tete = { k: "tete", lot, nb, rev: (h?.rev || 0) + 1, at: Date.now() };
    await col.doc("h-" + n).set(tete);
    M["h-" + n] = tete;
    local();
    ok = true;
    dernier[n] = Date.now();
    T[n] = { lot, at: tete.at, sale: lire(APPS[n].cle) !== txt, modif: T[n].modif, copie: T[n].copie };
    garderT();
    if (h) purger(n, h.lot, h.nb);
    pannes.delete(n);
    if (hors.has(APPS[n].cle)) retirer(APPS[n].cle); // la copie du navigateur est en retard : à la prochaine ouverture, celle en ligne fait foi
    for (const id of Object.keys(M)) if (M[id]?.k === "app" && M[id].app === n) oter(id); // l'ancienne copie allégée ne sert plus
  } catch (e) {
    pannes.add(n);
    changement();
    if (e?.code === "quota_exceeded" && !pleinDit) {
      pleinDit = true;
      avis("L'espace en ligne est plein : tes changements restent sur cet appareil.");
    }
  }
  enCours[n] = false;
  if (T[n].sale) programmer(n, ok ? undefined : 30000);
  recevoir();
  peindreEtat();
}
/* Un autre appareil a enregistré une version plus récente. */
function recevoir() {
  if (!pret) return;
  for (const n of DOMS) {
    const h = M["h-" + n];
    if (!h || (h.lot === T[n]?.lot && lire(APPS[n].cle) !== null) || enCours[n]) continue;
    enCours[n] = true;
    tirer(n, h)
      .catch(() => false)
      .then(ok => {
        enCours[n] = false;
        const x = M["h-" + n];
        if (x && x.lot !== T[n]?.lot) setTimeout(recevoir, ok ? 0 : 5000);
      });
  }
}
async function tirer(n, h) {
  const L = await Promise.all(Array.from({ length: h.nb }, (_, i) => blocs.doc(`${n}-${h.lot}-${i}`).get()));
  if (L.some(s => !s.exists)) return false;
  const txt = L.map(s => s.data().v).join(""),
    cle = APPS[n].cle,
    ici = lire(cle);
  JSON.parse(txt);
  const T0 = { lot: h.lot, at: h.at, copie: T[n]?.copie };
  if (ici === txt) {
    T[n] = T0;
    garderT();
    peindreEtat();
    return true;
  }
  let garder = "la";
  if (T[n]?.sale && ici !== null)
    garder =
      (await question({
        titre: `${APPS[n].t} : deux versions différentes`,
        texte: `Cette appli a été modifiée ici ${moment(T[n].modif || Date.now())}, et sur un autre appareil ${moment(h.at)}. Laquelle garder ? L'autre reste récupérable dans Réglages, Données, sur cet appareil.`,
        choix: [
          ["la", "Celle de l'autre appareil"],
          ["ici", "Celle d'ici", 1]
        ]
      })) || "ici";
  if (garder === "ici") {
    copieAvant(n, txt, h.at, "l'autre appareil");
    T[n] = { ...T[n], lot: h.lot, sale: true };
    garderT();
    programmer(n, 500);
    return true;
  }
  if (T[n]?.sale && ici !== null) copieAvant(n, ici, T[n].modif, "cet appareil");
  poser(cle, txt);
  if (hors.has(cle)) retirer(cle);
  T[n] = T0;
  garderT();
  recharger(n);
  changement();
  peindreEtat();
  return true;
}
/* Versions d'avant, sur cet appareil : la plus récente d'abord. Deux au plus prises d'office (une par jour, avant le premier changement) et deux avant un gros changement. */
const cleV = n => "jarvis-avant-" + n;
const avants = n => {
  try {
    const v = JSON.parse(lire(cleV(n)));
    return Array.isArray(v) ? v : v ? [v] : [];
  } catch {
    return [];
  }
};
function garderAvants(n, L) {
  for (; L.length; L = L.slice(0, -1))
    try {
      const v = JSON.stringify(L);
      localStorage.setItem(cleV(n), v);
      mem.set(cleV(n), v);
      return;
    } catch {}
  mem.set(cleV(n), null);
  try {
    localStorage.removeItem(cleV(n));
  } catch {}
}
function copieAvant(n, txt, at, pourquoi, auto) {
  if (auto && avants(n).some(x => x.txt === txt)) return; // déjà gardée, avec une raison plus précise
  const L = [{ at: at || Date.now(), txt, pourquoi, auto: !!auto }, ...avants(n).filter(x => x.txt !== txt)],
    deux = o => L.filter(x => !!x.auto === o).slice(0, 2);
  garderAvants(
    n,
    [...deux(true), ...deux(false)].sort((a, b) => b.at - a.at)
  );
}
const garderVersion = (n, pourquoi) => {
  const ici = lire(APPS[n].cle);
  if (ici) copieAvant(n, ici, Date.now(), pourquoi);
};
/* Retire la plus ancienne version d'avant, toutes applis confondues. Faux s'il n'en reste pas. */
function alleger() {
  const [n] = DOMS.filter(n => avants(n).length).sort((a, b) => avants(a).at(-1).at - avants(b).at(-1).at);
  if (n) garderAvants(n, avants(n).slice(0, -1));
  return !!n;
}
/* L'entraînement tenait ses propres points de restauration : les deux derniers rejoignent la liste commune. */
/* Hors de Claude, l'ancienne page d'entraînement peut être à la même adresse : ses points lui restent. */
{
  const S = "sl_training_snaps",
    fait = "jarvis-points-repris";
  let L = null;
  if (!lire(fait))
    try {
      L = JSON.parse(lire(S));
    } catch {}
  if (Array.isArray(L)) {
    for (const x of L.slice(-2))
      if (x?.js) copieAvant("train", x.js, new Date(x.d + "T12:00").getTime(), x.l || "gardée par l'appli");
  }
  if (lire(S) !== null) window.claude ? poser(S, null) : poser(fait, "1");
}
reserver(true);
/* Remplace les données d'une appli (reprise d'une sauvegarde, annulation, retour en arrière). */
function remplacer(n, txt, { copie = true, pourquoi = "avant la reprise d'une sauvegarde" } = {}) {
  if (lire(APPS[n].cle) === txt) return;
  if (copie) garderVersion(n, pourquoi);
  poser(APPS[n].cle, txt);
  toucher(n);
  programmer(n, 800);
  recharger(n);
  changement();
}

async function base() {
  if (!window.claude?.use) return libre();
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]),
      id = await user?.id();
    if (!db || !id) return libre();
    const c = db.collection("data/users/" + id);
    blocs = db.collection("data/users/" + id + "/lists/blocs");
    c.onSnapshot(s => {
      if (s.metadata.fromCache) return;
      const vu = new Set();
      let conv = false;
      for (const d of s.docs) {
        vu.add(d.id);
        const v = d.data();
        if (d.id === "conv" && sale.has("conv") && !pret) {
          const t = new Map([...(v.m || []), ...msgs()].map(m => [m.id, m]));
          M.conv = { k: "conv", m: [...t.values()].sort((a, b) => a.h - b.h).slice(-40) };
          conv = true;
        } else if (!sale.has(d.id)) {
          if (d.id === "conv" && JSON.stringify(v) !== JSON.stringify(M.conv)) conv = true;
          M[d.id] = v;
        }
      }
      for (const id of Object.keys(M))
        if (!vu.has(id) && !sale.has(id)) {
          delete M[id];
          if (id === "conv") conv = true;
        }
      const premier = !pret;
      pret = true;
      local();
      recevoir();
      if (premier) {
        for (const n of DOMS) {
          const e = T[n]?.essai;
          if (e) {
            if (M["h-" + n]?.lot !== e.lot) purger(n, e.lot, e.nb);
            delete T[n].essai;
          }
        }
        garderT();
        vider();
        attendreTetes();
      }
      peindre(conv);
      pousser();
    }, libre);
    col = c;
  } catch {
    libre();
  }
}
/* Les applis s'ouvrent quand on sait s'il existe une copie plus récente. */
let attente = !!window.claude?.use,
  lent = false;
function libre() {
  attente = false;
  peindre();
  demarrerApplis();
}
async function attendreTetes() {
  for (let i = 0; i < 100 && DOMS.some(n => enCours[n] && lire(APPS[n].cle) === null); i++)
    await new Promise(r => setTimeout(r, 100));
  if (attente) libre();
}
const enregistre = () =>
  !col ? "local" : DOMS.some(n => T[n]?.sale || (enCours[n] && T[n]?.essai)) || sale.size ? "attente" : "ok";

/* ============ 3. Lire les données ============ */
const cacheO = {};
const lireVivant = k => {
  const v = lire(APPS[k].cle);
  if (!v) return null;
  if (cacheO[k]?.v !== v) {
    let o = null;
    try {
      o = JSON.parse(v);
    } catch {}
    cacheO[k] = { v, o: o && typeof o === "object" && BON[k](o) ? o : null };
  }
  return cacheO[k].o;
};
/* Copies allégées de la première version de Jarvis : montrées en lecture, à leur date, tant que l'appli n'est pas reprise en entier. */
const cacheS = {};
const lireSauve = k => {
  const D = Object.values(M).filter(v => v?.k === "app" && v.app === k);
  if (!D.length) return null;
  const lot = D.reduce((a, b) => (b.at > a.at || (b.at === a.at && b.lot > a.lot) ? b : a)).lot,
    p = D.filter(d => d.lot === lot).sort((a, b) => a.i - b.i);
  if (p.length !== p[0].n) return null;
  if (cacheS[k]?.lot !== lot) {
    try {
      cacheS[k] = { lot, at: p[0].at, data: JSON.parse(p.map(x => x.v).join("")) };
    } catch {
      return null;
    }
  }
  return cacheS[k];
};
const D = k => {
  const v = lireVivant(k);
  if (v) return { o: v, ref: new Date(), direct: true };
  const s = lireSauve(k);
  return s ? { o: s.data, ref: new Date(s.at), direct: false } : null;
};
const ouvrable = k => {
  const n = APPS[k].dans || k;
  return !!APPS[n].neuf || !!lireVivant(n) || !!T[n]?.neuf;
};

/* ============ 4. Reprendre et sauvegarder ============ */
/* Reconnaît une sauvegarde. Renvoie [[appli, données], …]. */
function reconnaitre(txt) {
  let o;
  try {
    o = JSON.parse(txt);
  } catch {
    return [];
  }
  if (!o || typeof o !== "object") return [];
  if (o.app === "jarvis" && o.donnees)
    return DOMS.filter(k => o.donnees[k] && typeof o.donnees[k] === "object" && BON[k](o.donnees[k])).map(k => [
      k,
      o.donnees[k]
    ]);
  if (o.app === "jarvis") return []; // ancienne copie allégée : incomplète
  if (o.hub)
    return [
      ["hub", o.hub],
      ["quetes", o.quetes]
    ].filter(([k, x]) => x && typeof x === "object" && BON[k](x));
  const k = ["fin", "train", "quetes", "chess", "hub"].find(k => BON[k](o));
  return k ? [[k, o]] : [];
}
const vieilleCopie = txt => {
  try {
    const o = JSON.parse(txt);
    return o.app === "jarvis" && !o.donnees;
  } catch {
    return false;
  }
};
/* Un export de Forge, l'autre appli de musculation : il s'ajoute à Sport, sans rien remplacer. */
const deForge = txt => {
  try {
    const o = JSON.parse(txt);
    return o?.app === "forge-fitness" && o.M && typeof o.M === "object" ? o.M : null;
  } catch {
    return null;
  }
};
async function reprendre(L) {
  // L : [[appli, données], …]
  const la = L.filter(([k, o]) => lireVivant(k) && JSON.stringify(lireVivant(k)) !== JSON.stringify(o)).map(
    ([k]) => APPS[k].t
  );
  if (
    la.length &&
    !(await confirmer(
      `Remplacer les données actuelles (${la.join(", ")}) par cette sauvegarde ? La version d'avant reste récupérable dans Réglages, Données, sur cet appareil.`,
      "Remplacer"
    ))
  )
    return [];
  for (const [k, o] of L) remplacer(k, JSON.stringify(o));
  return L.map(([k]) => k);
}
function toutSauver() {
  const donnees = {};
  for (const k of DOMS) {
    const o = lireVivant(k);
    if (o) donnees[k] = o;
  }
  const J = Object.fromEntries(Object.entries(M).filter(([, v]) => ["tache", "memoire", "reglages", "revue"].includes(v?.k)));
  return enregistrer(
    "cortex-sauvegarde-" + jour() + ".json",
    new Blob([JSON.stringify({ app: "jarvis", v: 2, at: new Date().toISOString(), donnees, jarvis: J })], {
      type: "application/json"
    })
  );
}

/* ============ 5. Fichiers ============ */
let telecharge = null;
async function enregistrer(nom, blob) {
  if (telecharge) {
    try {
      await telecharge.save({ filename: nom, data: blob });
      return true;
    } catch (e) {
      if (e?.code === "declined") return false;
    }
  } else if (!window.claude) {
    /* Sur l'écran d'accueil de l'iPhone, la feuille de partage propose « Enregistrer dans Fichiers ». */
    const f = new File([blob], nom, { type: blob.type });
    if (navigator.standalone && navigator.canShare?.({ files: [f] }))
      try {
        await navigator.share({ files: [f] });
        return true;
      } catch (e) {
        if (e?.name === "AbortError") return false;
      }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  }
  $("#ft-nom").textContent = nom;
  $("#ft-texte").value = await blob.text();
  $("#df").showModal();
  return false;
}
window.Jarvis = {
  dansClaude: !!window.claude,
  lire,
  ecrire: ecrireAppli,
  effacer: effacerAppli,
  confirmer: t => confirmer(t),
  dire,
  enregistrer,
  couleurs: () => COUL,
  prenom: () => PRENOM,
  sons: () => SONS,
  copie: garderVersion,
  reglages: s => ouvrir("reglages", s),
  visible: a => visible(a),
  ecranVoulu: a => ecranVoulu(a),
  pret: (a, J, w) => appliPrete(a, J, w),
  signaler: (a, x) => signaler(a, x),
  parJour: () => {
    const a = aDepenser();
    return a && { ...a, calcul: calculDit(a) };
  },
  depensesCourses: (du, au) => depensesCourses(du, au),
  noterTicket: (m, d, avec) => noterTicket(m, d, avec),
  achat: () => ouvrirAchat(),
  sommeil: () => {
    const h = +lireVivant("hub")?.sleep?.[jour()];
    return h > 0 ? h : null;
  },
  poids: (L, defaire) => agir("train", defaire ? "depeser" : "peserLot", L)
};
addEventListener("visibilitychange", () => {
  if (document.hidden) {
    rattraper();
    vider();
  }
});
addEventListener("pagehide", vider);
addEventListener("beforeunload", e => {
  if (place() === "pleine") e.preventDefault();
}); // le navigateur demande avant de fermer, quand il le permet
