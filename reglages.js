"use strict";
/* ============ Un seul menu Réglages pour Jarvis et ses applis ============ */

/* --- Couleur, prénom et sons : un seul choix, appliqué partout --- */
const TEINTES = [
  ["Or", "#D4AF37", "#E5C158"],
  ["Orange", "#FF5A1F", "#FF8A3D"],
  ["Violet", "#8B7BFF", "#B9A8FF"],
  ["Cyan", "#2DD4F5", "#8CEBFF"],
  ["Émeraude", "#20D9A6", "#7DF0CE"],
  ["Corail", "#FF4D6D", "#FF8FA3"],
  ["Jaune", "#F5C542", "#FFE08A"],
  ["Bleu", "#4D8BFF", "#8FB5FF"],
  ["Pourpre", "#B84DFF", "#D9A0FF"],
  ["Vert", "#8BE04D", "#C2F08F"],
  ["Rose", "#FF7AC6", "#FFADDB"],
  ["Turquoise", "#00C2A8", "#6FE8D6"],
  ["Blanc", "#E8E8E8", "#FFFFFF"]
];
const estHex = c => /^#[0-9a-f]{6}$/i.test(c || ""),
  rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  enHex = L =>
    "#" +
    L.map(c => Math.round(c).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
const melange = (a, b, p) => {
  const y = rvb(b);
  return enHex(rvb(a).map((c, i) => c + (y[i] - c) * p));
};
const clarte = h => {
  const [r, v, b] = rvb(h).map(c => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a, b) => {
  const [x, y] = [clarte(a), clarte(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/* Les armures : le fond, les cartes, les traits, l'écriture et la lueur. « Ardoise » garde la couleur choisie et l'habillage d'avant ; les autres ont la leur, qu'on peut remplacer (teinte). */
const SAIRA = {
  titre: '"Saira Condensed","Arial Narrow",sans-serif',
  corps: 'Saira,Bahnschrift,"Segoe UI",system-ui,sans-serif'
};
const ARMURES = [
  {
    id: "reacteur",
    n: "Réacteur",
    a: "#63DCFF",
    fond: "#0C1826",
    carte: "#13283B",
    ligne: "#27485F",
    texte: "#E6F6FF",
    mut: "#9DB8C9",
    halo: "#17577D",
    fixe: "#FFBE55",
    ...SAIRA
  },
  {
    id: "or",
    n: "Or noir",
    a: "#F0B84E",
    fond: "#0A0807",
    carte: "#1A1511",
    ligne: "#3B3126",
    texte: "#F6F1E8",
    mut: "#D6CAB5",
    halo: "#4A2E0C",
    fixe: "#FFDC8F",
    titre: "Inter,system-ui,sans-serif",
    corps: "Inter,system-ui,sans-serif"
  },
  {
    id: "mark3",
    n: "Mark III",
    a: "#FFCF5C",
    fond: "#1D0F12",
    carte: "#2F181C",
    ligne: "#5B2E34",
    texte: "#FFF3E6",
    mut: "#D3B2AB",
    halo: "#7A1F22",
    fixe: "#FF9D4A",
    ...SAIRA
  },
  {
    id: "mark2",
    n: "Mark II",
    a: "#DBE6EE",
    fond: "#15191E",
    carte: "#21272E",
    ligne: "#3D4751",
    texte: "#F2F6F9",
    mut: "#A9B4BE",
    halo: "#46525E",
    fixe: "#FFBE55",
    ...SAIRA
  },
  {
    id: "furtif",
    n: "Furtif",
    a: "#A3B0FF",
    fond: "#10132A",
    carte: "#1B2042",
    ligne: "#363F73",
    texte: "#ECEEFF",
    mut: "#ABB2D8",
    halo: "#35408F",
    fixe: "#FFBE55",
    ...SAIRA
  },
  {
    id: "ardoise",
    n: "Ardoise",
    a: "#D4AF37",
    fond: "#111827",
    carte: "#1F2937",
    ligne: "#374151",
    texte: "#F3F4F6",
    mut: "#A7AFBD",
    halo: "#33415C",
    fixe: "#F3C078",
    titre: 'Oswald,"Arial Narrow",sans-serif',
    corps: "Inter,system-ui,sans-serif"
  }
];
const armure = () => ARMURES.find(a => a.id === reg().armure) || ARMURES[0];
/* a : la couleur choisie, éclaircie tant qu'elle se confond avec le fond des cartes ou qu'aucun texte ne s'y lit. b : sa version claire, lisible en texte. encre : le texte posé dessus. */
function gamme(choix, carte = "#1F2937") {
  const T = TEINTES.find(t => t[1] === choix.toUpperCase());
  let a = choix.toUpperCase(),
    b = T ? T[2] : melange(a, "#FFFFFF", 0.35);
  while (contraste(a, carte) < 3 || Math.max(contraste(a, "#111827"), contraste(a, "#FFFFFF")) < 4.5)
    a = melange(a, "#FFFFFF", 0.08);
  while (contraste(b, carte) < 4.5) b = melange(b, "#FFFFFF", 0.08);
  return {
    choix,
    a,
    b,
    rgb: rvb(a).join(),
    rgb2: rvb(b).join(),
    encre: contraste(a, "#111827") >= contraste(a, "#FFFFFF") ? "#111827" : "#FFFFFF"
  };
}
/* Tant que rien n'est choisi ici, Jarvis reprend la couleur du Dashboard, et reste muet si une des applis l'était. */
const couleurVoulue = () => {
  const A = armure();
  if (A.id !== "ardoise") return reg().teinte && estHex(reg().couleur) ? reg().couleur : A.a;
  if (estHex(reg().couleur)) return reg().couleur;
  const h = lireVivant("hub");
  return estHex(h?.accC) ? h.accC : (h?.pal2 && TEINTES[h.acc]?.[1]) || TEINTES[0][1];
};
const sonsVoulus = () =>
  reg().sons ??
  !(
    lireVivant("fin")?.sound === false ||
    lireVivant("train")?.soundOn === false ||
    lireVivant("quetes")?.soundOn === false
  );
let COUL = gamme(TEINTES[0][1]),
  SONS = true,
  PRENOM = "";
/* L'armure vaut partout : la page de Jarvis, et chaque appli dans son cadre. */
function vetir(doc, A = armure()) {
  const r = doc.documentElement,
    s = r.style;
  if (r.dataset.armure === A.id) return;
  if (doc === document) dessinee.fill(-1); // les bobines changent d'épaisseur
  r.dataset.armure = A.id;
  if (doc !== document) r.dataset.cadre = ""; // une appli dans son cadre : voir la fin de commun.css
  for (const c of ["fond", "carte", "ligne", "texte", "mut", "titre", "corps"]) s.setProperty("--" + c, A[c]);
  s.setProperty("--chiffres", A.id === "ardoise" ? A.titre : A.corps);
  s.setProperty("--halo", A.halo);
  s.setProperty("--fixe", A.fixe);
  const m = doc.querySelector('meta[name="theme-color"]');
  if (m) m.content = A.id === "or" ? "#4B3A2E" : A.fond;
  if (doc !== document && doc.head && !doc.getElementById("ecriture"))
    doc.head.append(
      Object.assign(doc.createElement("link"), {
        id: "ecriture",
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@500;600&family=Saira:wdth,wght@50..125,300..700&display=swap"
      })
    );
}
const vetirCadres = (w = window) => {
  for (let i = 0; i < w.length; i++)
    try {
      if (w[i].document) {
        vetir(w[i].document);
        vetirCadres(w[i]);
      }
    } catch {}
};
Jarvis.couleurs = () => {
  vetirCadres();
  return COUL;
}; // une appli demande ses couleurs avant de s'afficher
const habiller = () => {
  for (const k in F)
    try {
      F[k].win?.pont.habiller();
    } catch {}
};
function teindre(c) {
  const A = armure();
  if (c === COUL.choix && COUL.arm === A.id) return;
  COUL = { ...gamme(c, A.carte), arm: A.id };
  vetir(document, A);
  vetirCadres();
  const r = document.documentElement.style;
  for (const [k, v] of [
    ["--or", COUL.a],
    ["--or2", COUL.b],
    ["--quetes", COUL.a],
    ["--encre", COUL.encre]
  ])
    r.setProperty(k, v);
  habiller();
  if (calme.matches) requestAnimationFrame(tracer);
}
const appliquerPrefs = () => {
  const p = lireVivant("hub")?.name || "";
  if (p !== PRENOM) {
    PRENOM = p;
    habiller();
  }
  teindre(couleurVoulue());
  SONS = sonsVoulus();
};

/* --- Tous les réglages simples : l'écran et l'assistant lisent la même liste ---
   a : l'appli qui l'enregistre (sinon Jarvis). t : type. d : aide. u : unité. dit : la valeur en mots. */
const REGL = {
  prenom: { a: "hub", t: "texte", n: "Prénom", d: "Affiché à l'accueil et dans tes applis." },
  armure: {
    t: "choix",
    n: "Armure",
    o: ARMURES.map(a => [a.id, a.n]),
    pose: v => {
      regler({ armure: v, teinte: false });
      appliquerPrefs();
    }
  },
  couleur: { t: "couleur", n: "Couleur" },
  discret: {
    t: "oui",
    n: "Mode discret",
    d: "Floute les montants sur l'accueil, dans les bilans et dans la conversation. Tes applis les montrent toujours."
  },
  sons: { t: "oui", n: "Sons", d: "Quêtes, séances, finances, alarme de repos et bienvenue du jour." },
  bienvenue: { t: "oui", n: "Bienvenue du jour", d: "Le réacteur s'allume à la première ouverture de la journée." },
  voix_nom: {
    t: "choix",
    n: "Voix",
    get o() {
      return choixVoix();
    },
    pose: v => regler({ [cleVoix()]: v })
  }, // la liste dépend de l'appareil
  debit: {
    t: "choix",
    n: "Vitesse de lecture",
    get o() {
      return aVoix() ? DEBITS : [];
    },
    pose: v => regler({ debit: +v })
  },
  shugyo_depart: { a: "hub", t: "date", n: "Départ du Shugyo" },
  echecs_palier: { a: "chess", t: "choix", n: "Palier", d: "Le niveau à partir duquel ton parcours commence." },
  echecs_pseudo: {
    a: "chess",
    t: "texte",
    n: "Mon pseudo",
    d: "Le nom écrit dans tes parties PGN : l'analyse sait alors quelle couleur tu avais."
  },
  sport_programme: { a: "train", t: "choix", n: "Programme" },
  sport_debut: { a: "train", t: "date", n: "Début du cycle", d: "La semaine en cours se compte depuis cette date." },
  sport_sexe: {
    a: "train",
    t: "choix",
    n: "Sexe",
    d: "Sert aux calories et à la masse grasse.",
    o: [
      ["", "À choisir"],
      ["f", "Femme"],
      ["h", "Homme"],
      ["x", "Ne pas préciser"]
    ]
  },
  sport_an: { a: "train", t: "nombre", n: "Année de naissance", u: "", dit: v => (v ? String(v) : "vide") },
  sport_taille: {
    a: "train",
    t: "nombre",
    n: "Taille",
    u: "cm",
    dit: v => (v ? N2.format(v).replace(/,00$/, "") + " cm" : "vide")
  },
  sport_pas: {
    a: "train",
    t: "nombre",
    n: "Plus petit ajout de charge",
    u: "kg",
    d: "Pour « Préremplir », quand toutes tes séries sont au plafond."
  },
  epargne_objectif: { a: "fin", t: "nombre", n: "Objectif d'épargne", u: "%", d: "Part des revenus à mettre de côté." },
  fonds_mois: {
    a: "fin",
    t: "nombre",
    n: "Fonds d'urgence",
    u: "mois",
    d: "Nombre de mois de dépenses essentielles à couvrir."
  },
  fonds_cible: {
    a: "fin",
    t: "nombre",
    n: "Cible fixée à la main",
    u: "€",
    d: "Vide ou 0 : Cortex la calcule à partir des mois ci-dessus.",
    dit: v => (v ? N2.format(v) + " €" : "calculée")
  },
  epargne_depart: {
    a: "fin",
    t: "nombre",
    n: "Épargne de départ",
    u: "€",
    d: "Ce que tu avais déjà avant la première opération."
  },
  moyenne_mois: {
    a: "fin",
    t: "choix",
    n: "Moyenne calculée sur",
    o: [
      ["6", "6 derniers mois"],
      ["12", "12 derniers mois"],
      ["24", "24 derniers mois"],
      ["0", "Tout l'historique"]
    ]
  },
  courses_budget: { a: "courses", t: "nombre", n: "Budget par semaine", u: "€" },
  courses_semaine: {
    a: "courses",
    t: "choix",
    n: "Semaine du plan en cours",
    o: [
      ["1", "Semaine 1"],
      ["2", "Semaine 2"],
      ["3", "Semaine 3"],
      ["4", "Semaine 4"]
    ],
    d: "Elle avance toute seule chaque samedi. Change-la si tu en suis une autre."
  },
  courses_petits_dejeuners: {
    a: "courses",
    t: "oui",
    n: "Petits-déjeuners et goûters",
    d: "Ajoute leurs ingrédients, les fruits et les laitages à la liste."
  }
};
const RV = {}; // dernière lecture des réglages de chaque appli
const options = c => REGL[c].o || RV[REGL[c].a]?.options?.[c] || [];
const enMots = (c, v) => {
  const r = REGL[c];
  return r.dit
    ? r.dit(v)
    : r.t === "oui"
      ? v
        ? "oui"
        : "non"
      : r.t === "couleur"
        ? TEINTES.find(t => t[1] === v)?.[0] || v
        : r.t === "date"
          ? long(v)
          : r.t === "choix"
            ? options(c).find(o => o[0] === String(v))?.[1] || String(v)
            : r.t === "nombre"
              ? N2.format(v).replace(/,00$/, "") + " " + r.u
              : v || "vide";
};
/* Enregistre un réglage et renvoie sa valeur en mots. */
async function changerReglage(c, v) {
  const r = REGL[c];
  if (!r) throw new Error("Réglage inconnu.");
  if (r.t === "nombre") {
    v = String(v).trim() === "" ? 0 : nombre(v);
    if (Number.isNaN(v)) throw new Error("Écris un nombre.");
  }
  if (r.a) {
    v = await agir(r.a, "regler", c, v);
    RV[r.a] = F[r.a].J.reglages();
    if (c === "prenom") appliquerPrefs();
  } else if (r.pose) {
    const L = options(c),
      x = L.find(o => o[0] === String(v)) || L.find(o => sansAcc(o[1]) === sansAcc(String(v)));
    if (!L.length) throw new Error("Je ne peux pas lire à voix haute ici.");
    if (!x) throw new Error("Choix possibles : " + L.map(o => o[1]).join(", ") + ".");
    r.pose((v = x[0]));
  } else {
    if (c === "couleur" && !estHex(v)) throw new Error("Couleur attendue, par exemple #D4AF37.");
    regler({ [c]: c === "couleur" ? v.toUpperCase() : !!v, ...(c === "couleur" && { teinte: true }) });
    appliquerPrefs();
    if (c === "bienvenue") retenir(v ? matinee() : "non");
    v = reg()[c];
  }
  return enMots(c, v);
}
/* Valeurs actuelles, pour l'assistant. */
async function valeursReglages() {
  const V = {
    armure: armure().id,
    couleur: enMots("couleur", COUL.choix),
    discret: !!reg().discret,
    sons: SONS,
    bienvenue: reg().bienvenue !== false,
    ...(aVoix() && { voix_nom: voixChoisie(), debit: String(debit()) })
  };
  for (const a of new Set(
    Object.values(REGL)
      .map(r => r.a)
      .filter(Boolean)
  ))
    if (ouvrable(a)) {
      RV[a] = await agir(a, "reglages");
      Object.assign(V, RV[a].valeurs);
    }
  return {
    valeurs: V,
    choix: Object.fromEntries(
      Object.keys(REGL)
        .filter(c => REGL[c].t === "choix" && options(c).length)
        .map(c => [c, options(c).map(o => o.slice(0, 2).join(" : "))])
    )
  };
}

/* --- Les champs --- */
function champ(c, V) {
  const r = REGL[c],
    v = V[c],
    id = "r-" + c,
    d = r.d ? `<small>${esc(r.d)}</small>` : "",
    tete = `<span>${esc(r.n)}</span>${d}`;
  if (r.t === "oui")
    return `<label class="inter"><span>${tete}</span><input type="checkbox" role="switch" id="${id}" data-r="${c}" ${v ? "checked" : ""}></label>`;
  if (r.t === "choix" && options(c).some(o => o[2]))
    return `<fieldset class="choix"><legend>${esc(r.n)}</legend>${options(c)
      .map(
        ([k, n, x]) =>
          `<label><input type="radio" name="${id}" id="${id}-${k}" data-r="${c}" value="${esc(k)}" ${k === String(v) ? "checked" : ""}><span>${esc(n)}<small>${esc(x || "")}</small></span></label>`
      )
      .join("")}</fieldset>`;
  if (r.t === "choix")
    return `<label class="ch">${tete}<select id="${id}" data-r="${c}">${options(c)
      .map(([k, n]) => `<option value="${esc(k)}" ${k === String(v ?? "") ? "selected" : ""}>${esc(n)}</option>`)
      .join("")}</select></label>`;
  if (r.t === "nombre")
    return `<label class="ch">${tete}<span class="un"><input type="text" inputmode="decimal" id="${id}" data-r="${c}" autocomplete="off" value="${v ? String(v).replace(".", ",") : ["fonds_cible", "sport_an", "sport_taille"].includes(c) ? "" : "0"}"><i>${r.u}</i></span></label>`;
  return `<label class="ch">${tete}<input type="${r.t === "date" ? "date" : "text"}" id="${id}" data-r="${c}" autocomplete="off" maxlength="60" value="${esc(v || "")}"></label>`;
}
const champs = (V, ...L) => L.map(c => champ(c, V)).join("");
/* Les réglages d'une appli s'affichent quand elle est prête ; elle s'ouvre derrière si besoin. */
function avecAppli(k, dessin) {
  if (attente) return '<p class="mut">J\'ouvre tes données…</p>';
  if (!ouvrable(k))
    return `<p>Reprends d'abord tes données ${esc(APPS[k].t)} : ses réglages apparaîtront ici.</p><button type="button" class="b p" data-ouvre="${cadreDe(k)}:">Reprendre mes données</button>`;
  if (F[k]?.J) RV[k] = F[k].J.reglages();
  else charger(k);
  return RV[k] ? dessin(RV[k]) : '<p class="mut">J\'ouvre les réglages…</p>';
}
/* La voix : une ligne par voix, avec de quoi l'entendre avant de choisir. */
function champVoix() {
  if (!aVoix()) return groupe("Voix de Cortex", '<p class="mut">Cortex ne peut pas lire à voix haute ici.</p>');
  const L = choixVoix(),
    v = voixChoisie(),
    aide = window.claude
      ? "Les voix de Claude. En français, elles peuvent se ressembler."
      : "Les voix françaises que ce navigateur laisse utiliser." +
        (iOS
          ? " Une voix téléchargée n'y figure pas : choisis-la dans Réglages de l'iPhone, Accessibilité, Lire et énoncer (ou Contenu énoncé), Voix, Français, puis prends ici « Celle de mon iPhone »."
          : "");
  const ligne = ([k, n, x], i) => {
    const id = "essai:" + k;
    return `<div class="voix"><label><input type="radio" name="voix" id="r-vx-${i}" data-r="voix_nom" value="${esc(k)}" ${k === v ? "checked" : ""}><span>${esc(n)}${x ? `<small>${esc(x)}</small>` : ""}</span></label><button type="button" class="b" data-lire="${esc(id)}" aria-label="Écouter, ${esc(n)}">${etat === "parole" && lu === id ? "Arrêter" : "Écouter"}</button></div>`;
  };
  const T = L.map((o, i) => [ligne(o, i), o]),
    gardees = T.filter(([, o]) => !o[3] || o[0] === v),
    autres = T.filter(([, o]) => o[3] && o[0] !== v);
  return groupe(
    "Voix de Cortex",
    (plat
      ? ""
      : `<label class="inter"><span><span>Lire les réponses à voix haute</span></span><input type="checkbox" role="switch" id="r-voix" ${reg().voix ? "checked" : ""}></label>`) +
      (L.length
        ? `<fieldset class="choix"><legend>Voix</legend>${gardees.map(x => x[0]).join("")}</fieldset>${autres.length ? `<details class="cat" id="v-autres"><summary><span>Autres voix</span><small>${autres.length}, plus artificielles</small></summary><div class="choix">${autres.map(x => x[0]).join("")}</div></details>` : ""}<p class="mut">${aide}</p>`
        : '<p class="mut">Ce navigateur ne propose aucune voix française : il lira avec sa voix habituelle.</p>') +
      champs({ debit: String(debit()) }, "debit")
  );
}
const groupe = (titre, h, aide = "") =>
  `<section class="grp">${titre ? `<h3>${esc(titre)}</h3>` : ""}${aide ? `<p class="mut">${aide}</p>` : ""}${h}</section>`;

/* --- Les sections, dans l'ordre de la barre --- */
const SECTIONS = {
  general: [
    "Général",
    "Prénom, armure, couleur, sons",
    () => {
      const c = COUL.choix.toUpperCase();
      return (
        groupe(
          "",
          avecAppli("hub", R => champs(R.valeurs, "prenom"))
        ) +
        groupe(
          "Armure",
          `<div class="choix armures" role="radiogroup" aria-label="Armure">${ARMURES.map(a => `<label style="--t:${a.a};--h:${a.halo};--f:${a.fond}"><input type="radio" name="armure" id="arm-${a.id}" data-r="armure" value="${a.id}" ${a === armure() ? "checked" : ""}><i></i><span>${a.n}</span></label>`).join("")}</div>`,
          "Elle habille Cortex et toutes les applis. Ardoise reprend l'habillage d'avant."
        ) +
        groupe(
          "Couleur",
          `<div class="teintes" role="radiogroup" aria-label="Couleur">${TEINTES.map(([n, h]) => `<label title="${n}" style="--t:${h}"><input type="radio" name="teinte" data-r="couleur" value="${h}" aria-label="${n}" ${h === c ? "checked" : ""}></label>`).join("")}</div><label class="inter"><span><span>Couleur libre</span></span><input type="color" id="r-couleur" data-r="couleur" value="${c.toLowerCase()}"></label>`,
          "Remplace celle de l'armure, dans Cortex et dans toutes les applis."
        ) +
        groupe(
          "",
          champs(
            { discret: !!reg().discret, sons: SONS, bienvenue: reg().bienvenue !== false },
            "discret",
            "sons",
            "bienvenue"
          ) + '<button type="button" class="b" data-bienvenue>Revoir la bienvenue</button>'
        )
      );
    }
  ],
  hub: [
    "Journée",
    "Shugyo : départ et parcours",
    () =>
      avecAppli(
        "hub",
        ({ valeurs, shugyo: s }) =>
          groupe(
            "Shugyo",
            `<p>${s.jour < 1 ? `Commence dans ${pl(1 - s.jour, "jour")}` : s.jour > 100 ? "Les 100 jours sont terminés" : `Jour ${s.jour} sur 100`}. Du ${esc(court(valeurs.shugyo_depart))} au ${esc(long(s.fin))}.</p>
      <form id="f-shu" class="col"><label class="ch"><span>Date de départ</span><input type="date" id="shu" required value="${valeurs.shugyo_depart}"></label><div class="rang"><button class="b p" value="deplacer">Déplacer le départ</button><button class="b" value="zero">Repartir à zéro à cette date</button></div></form>`,
            "Déplacer le départ garde tes cases cochées. Repartir à zéro archive le parcours en cours."
          ) +
          (s.archives.length
            ? groupe(
                "Parcours archivés",
                `<ul class="liste">${s.archives.map(a => `<li><div>${esc(court(a.debut))} au ${esc(long(a.fin))}<small style="display:block">${pl(a.complets, "jour")} à 6 sur 6, ${pl(a.coches, "case cochée", "cases cochées")}</small></div><button type="button" data-shu="${a.i}">Reprendre</button></li>`).join("")}</ul>`
              )
            : "")
      )
  ],
  chess: [
    "Échecs",
    "Palier, pseudo",
    () => avecAppli("chess", R => groupe("", champs(R.valeurs, "echecs_palier", "echecs_pseudo")))
  ],
  jarvis: [
    "Cortex",
    "Voix, façon de répondre, mémoire",
    () =>
      champVoix() +
      groupe(
        "",
        `<label class="ch"><span>Comment il doit te répondre</span><textarea id="cons" rows="3" placeholder="Va droit au but. Propose toujours une prochaine action.">${esc(reg().consignes || "")}</textarea></label>`
      ) +
      groupe(
        "Mémoire",
        `<ul class="liste">${
          liste("memoire")
            .map(m => `<li><div>${esc(m.t)}</div><button type="button" data-sup="${esc(m.id)}">Oublier</button></li>`)
            .join("") || '<li class="mut">Rien de retenu pour l\'instant.</li>'
        }</ul><form id="fm" class="ajout"><input type="text" id="im" aria-label="À retenir" placeholder="Je ne travaille pas le mercredi après-midi" autocomplete="off"><button class="b">Ajouter</button></form>`,
        "Ce que Cortex garde d'une conversation à l'autre. Dis-lui « retiens que… », ou ajoute-le ici."
      )
  ],
  train: [
    "Sport",
    "Programme, cycle, toi",
    () =>
      avecAppli(
        "train",
        R =>
          groupe(
            "",
            champs(R.valeurs, "sport_programme"),
            "Changer de programme range tes séances actuelles : tu les retrouves en y revenant. XP, records et historique ne bougent pas."
          ) +
          groupe(
            "Programme sur mesure",
            '<button type="button" class="b" data-ouvre="train:mesure">' +
              (R.plan ? "Voir ou changer mon programme" : "Créer mon programme") +
              "</button>",
            "Selon ton objectif, tes jours, ton matériel et tes articulations."
          ) +
          groupe(
            `Cycle de ${R.cycle.sur} semaines`,
            `<p>${R.cycle.semaine > R.cycle.sur ? "Le cycle est terminé" : `Semaine ${R.cycle.semaine} sur ${R.cycle.sur}, bloc ${esc(R.cycle.bloc)}`}.</p>` +
              champs(R.valeurs, "sport_debut") +
              '<button type="button" class="b" data-cycle>Nouveau cycle aujourd\'hui</button>'
          ) +
          groupe(
            "Toi",
            `<div class="deux">${champs(R.valeurs, "sport_sexe", "sport_an", "sport_taille", "sport_pas")}</div>`,
            "Ces réponses restent dans Sport. Ton poids se note dans Sport, Corps."
          )
      )
  ],
  fin: [
    "Argent",
    "Objectifs et catégories",
    () =>
      avecAppli("fin", R => {
        const C = R.groupes.flatMap(g => g.cats),
          nb = k => C.filter(c => c.classe === k).length,
          opt = v =>
            R.groupes.map(g => `<option value="${g.k}" ${g.k === v ? "selected" : ""}>${esc(g.nom)}</option>`).join("");
        const seg = (c, k, L, val, titre) =>
          `<fieldset class="seg"><legend>${titre}</legend>${L.map(([v, n]) => `<label><input type="radio" name="${k}-${esc(c.id)}" id="${k}-${esc(c.id)}-${v}" data-cat="${esc(c.id)}" data-ch="${k}" value="${v}" ${v === val ? "checked" : ""}><span>${n}</span></label>`).join("")}</fieldset>`;
        return (
          groupe(
            "Objectifs",
            `<div class="deux">${champs(R.valeurs, "epargne_objectif", "fonds_mois", "fonds_cible", "epargne_depart", "moyenne_mois")}</div>`
          ) +
          groupe(
            "Catégories",
            `<p class="mut">Dépenses : ${pl(nb("g"), "gagnante")}, ${pl(nb("n"), "neutre")}, ${pl(nb("p"), "perdante")}. Épargne : ${eur(R.coffre)} au fonds d'urgence, ${eur(R.hors)} à part.</p>
        <label class="ch"><span>Ordre</span><select id="r-ordre"><option value="manual">À la main</option><option value="alpha" ${R.ordre === "alpha" ? "selected" : ""}>Alphabétique</option><option value="count" ${R.ordre === "count" ? "selected" : ""}>Les plus utilisées d'abord</option></select></label>` +
              R.groupes
                .map(
                  g =>
                    `<div><h4>${esc(g.nom)}</h4>${
                      g.cats
                        .map(
                          (
                            c,
                            i
                          ) => `<details class="cat" id="cat-${esc(c.id)}"><summary><span>${esc(c.nom)}</span><small>${c.classe === "g" ? "gagnante, " : c.classe === "p" ? "perdante, " : c.fonds === false ? "hors fonds, " : ""}${c.n ? pl(c.n, "opération") : "aucune opération"}</small></summary><div class="col">
          <div class="deux"><label class="ch"><span>Nom</span><input type="text" id="nom-${esc(c.id)}" data-cat="${esc(c.id)}" data-ch="nom" maxlength="80" autocomplete="off" value="${esc(c.nom)}"></label><label class="ch"><span>Groupe</span><select id="grp-${esc(c.id)}" data-cat="${esc(c.id)}" data-ch="groupe">${opt(g.k)}</select></label></div>
          ${
            "classe" in c
              ? seg(
                  c,
                  "classe",
                  [
                    ["g", "Gagnante"],
                    ["n", "Neutre"],
                    ["p", "Perdante"]
                  ],
                  c.classe,
                  "Cette dépense est"
                )
              : ""
          }${
            "fonds" in c
              ? seg(
                  c,
                  "fonds",
                  [
                    ["1", "Oui"],
                    ["", "Non"]
                  ],
                  c.fonds ? "1" : "",
                  "Compte dans le fonds d'urgence"
                )
              : ""
          }
          <div class="rang">${R.ordre === "manual" && g.cats.length > 1 ? `<button type="button" class="b" id="ht-${esc(c.id)}" data-bouge="-1" data-cat="${esc(c.id)}" ${i ? "" : "disabled"}>Monter</button><button type="button" class="b" id="bs-${esc(c.id)}" data-bouge="1" data-cat="${esc(c.id)}" ${i < g.cats.length - 1 ? "" : "disabled"}>Descendre</button>` : ""}${c.n ? `<button type="button" class="b" data-ops="${esc(c.id)}">Voir ses opérations</button>` : `<button type="button" class="b" data-suppr="${esc(c.id)}">Supprimer</button>`}</div></div></details>`
                        )
                        .join("") || '<p class="mut">Aucune catégorie.</p>'
                    }</div>`
                )
                .join("") +
              `<form id="f-cat" class="col"><h4>Nouvelle catégorie</h4><div class="deux"><label class="ch"><span>Nom</span><input type="text" id="cat-n" maxlength="80" autocomplete="off" required></label><label class="ch"><span>Groupe</span><select id="cat-g">${opt("essentiel")}</select></label></div><button class="b">Ajouter</button></form>`
          )
        );
      })
  ],
  courses: [
    "Courses",
    "Budget, petits-déjeuners, prix",
    () =>
      avecAppli(
        "courses",
        R =>
          groupe("", champs(R.valeurs, "courses_budget", "courses_semaine", "courses_petits_dejeuners")) +
          groupe(
            "Mes prix",
            R.prix
              ? `<p>${pl(R.prix, "prix corrigé", "prix corrigés")} par toi.</p><button type="button" class="b" data-prix>Revenir aux estimations</button>`
              : '<p class="mut">Tu n\'as corrigé aucun prix : la liste utilise les estimations.</p>'
          )
      )
  ],
  donnees: [
    "Données",
    "Sauvegarde, versions d'avant",
    () => {
      const e = enregistre(),
        s = reg().sauve,
        q = place();
      return (
        groupe(
          "",
          `<p>${e === "local" ? "Tes données sont dans ce navigateur seulement." : "Tes données sont dans ton espace privé et se retrouvent sur tes appareils. " + (e === "ok" ? "Tout est enregistré." : "Enregistrement en cours…")}</p><button type="button" class="b p" id="sauver">Tout sauvegarder</button><p class="petit mut">Un fichier contient toutes les applis, ta liste, la mémoire et les réglages. ${s ? "Dernière sauvegarde " + esc(moment(s)) + "." : ""}</p>`
        ) +
        (e === "local"
          ? groupe(
              "Place",
              `<p>${q === "pleine" ? `Plus de place. Pas enregistré : ${esc(horsDit())}.` : q ? "Presque plus de place. Tout est encore enregistré." : "Il reste de la place."} Ce qui l'occupe :</p><ul class="bilan">${parts()
                .map(
                  ([g, x]) => `<li><span>${esc(g)}</span><b>${x < 0.01 ? "moins de 1" : NF.format(x * 100)} %</b></li>`
                )
                .join("")}</ul>`,
              q
                ? "Sauvegarde d'abord. Ensuite, supprime ce qui ne te sert plus, ici ou dans les autres pages de cette adresse."
                : ""
            )
          : "") +
        groupe(
          "Reprendre une sauvegarde",
          `<label class="b fich">Choisir des fichiers<input type="file" id="fich" data-fich multiple accept=".json,.txt,application/json,text/plain"></label><details id="d-colle"><summary>Coller une sauvegarde</summary><div class="col"><label class="ch"><span>Contenu</span><textarea rows="3" id="colle" data-colle></textarea></label><button type="button" class="b" data-reprend>Reprendre ce texte</button></div></details>`
        ) +
        groupe(
          "Appli par appli",
          DOMS.map(k => {
            const t = T[k]?.modif || T[k]?.at || M["h-" + k]?.at,
              la = !!lireVivant(k),
              A = avants(k);
            return `<details class="cat" id="don-${k}"><summary><span>${esc(APPS[k].n)}</span><small>${la ? (t ? "modifiée " + esc(moment(t)) : "en place") : APPS[k].neuf ? "vide" : "pas encore reprise"}</small></summary><div class="col">
          ${A.length ? `<ul class="liste">${A.map((a, i) => `<li><div>Version ${esc(moment(a.at))}<small style="display:block">${esc(a.pourquoi || "avant un changement")}</small></div><button type="button" data-avant="${k}" data-i="${i}">Remettre</button></li>`).join("")}</ul>` : '<p class="mut">Pas encore de version d\'avant sur cet appareil.</p>'}
          ${la ? `<div class="rang"><button type="button" class="b" data-efface="${k}">Tout effacer</button></div>` : ""}</div></details>`;
          }).join(""),
          "Cortex garde sur cet appareil jusqu'à quatre versions d'avant par appli."
        )
      );
    }
  ]
};

/* --- Affichage : sur téléphone la liste, puis une section ; sur grand écran les deux --- */
let section = null,
  dessinR = "";
/* sauf : le champ qui vient d'être traité, val : la valeur traitée. */
function peindreReglages(sauf, val) {
  if (vue !== "reglages") return;
  const z = $("#v-reglages"),
    el = $("#r-corps"),
    s = section || "general",
    h =
      `<button type="button" class="lien retour" data-section="">‹ Réglages</button><h2 id="r-titre" tabindex="-1">${SECTIONS[s][0]}</h2>` +
      SECTIONS[s][2]();
  z.dataset.ouvert = section ? "1" : "";
  $("#r-nav")
    .querySelectorAll("[data-section]")
    .forEach(b =>
      b.dataset.section === s ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")
    );
  if (h === dessinR && !sauf) return;
  dessinR = h;
  if (el.dataset.s === s) return dessiner(el, h, sauf, val);
  el.dataset.s = s;
  el.innerHTML = h;
  el.scrollTop = 0;
}
$("#r-nav").innerHTML =
  `<h1>Réglages</h1>` +
  Object.entries(SECTIONS)
    .map(([k, [n, d]]) => `<button type="button" data-section="${k}"><span>${n}</span><small>${d}</small></button>`)
    .join("");

/* --- Gestes : les valeurs sont lues tout de suite, car la page peut changer avant que l'action passe --- */
const surReglage = (c, v, id, val) =>
  geste(
    () => changerReglage(c, v),
    r => `${REGL[c].n} : ${r}.`
  ).then(r => {
    if (r === null) teindre(couleurVoulue());
    peindreReglages(id, val);
  });
const surCat = (id, x, msg, champ, val) =>
  geste(() => agir("fin", "catChanger", id, x), msg).then(() => peindreReglages(champ, val));
$("#v-reglages").addEventListener("input", e => {
  if (e.target.type === "color") teindre(e.target.value.toUpperCase());
}); // aperçu pendant le choix
$("#v-reglages").addEventListener("change", async e => {
  const t = e.target,
    d = { ...t.dataset },
    v = t.value;
  if (d.r === "sport_programme") {
    const p = options("sport_programme").find(o => o[0] === v);
    if (
      !(await confirmer(
        `Passer au programme « ${p[1]} » ? Un nouveau cycle démarre aujourd'hui, semaine 1. Tes séances actuelles sont rangées avec leurs modifications.`,
        "Changer"
      ))
    )
      return peindreReglages(t.id);
  }
  if (d.r) return surReglage(d.r, t.type === "checkbox" ? t.checked : v, t.id, v);
  if (d.ch)
    return surCat(
      d.cat,
      { [d.ch]: d.ch === "fonds" ? !!v : v },
      {
        nom: "Catégorie renommée.",
        groupe: "Catégorie déplacée.",
        classe: "Classement enregistré.",
        fonds: "Fonds d'urgence mis à jour."
      }[d.ch],
      t.id,
      v
    );
  if (t.id === "r-ordre")
    return geste(
      () => agir("fin", "catOrdre", v),
      v === "manual" ? "Ordre figé : tu peux le modifier à la main." : "Ordre changé."
    ).then(() => peindreReglages(t.id));
  if (t.id === "r-voix") basculerVoix();
  if (t.id === "cons") {
    regler({ consignes: v.trim().slice(0, 2000) });
    avis("Enregistré.");
  }
});
$("#v-reglages").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target.id,
    vider = c => {
      $(c).value = "";
    };
  if (f === "fm") {
    const v = $("#im").value.trim();
    if (v) {
      vider("#im");
      memo(v);
    }
  }
  if (f === "f-cat") {
    const n = $("#cat-n").value,
      g = $("#cat-g").value;
    if (
      (await geste(
        () => agir("fin", "catAjouter", n, g),
        r => `Catégorie « ${r} » ajoutée.`
      )) !== null
    )
      vider("#cat-n");
    peindreReglages();
  }
  if (f === "f-shu") {
    const d = $("#shu").value,
      zero = e.submitter?.value === "zero";
    await (zero
      ? geste(() => agir("hub", "shugyoRepartir", d), `Nouveau parcours, départ le ${long(d)}.`)
      : geste(
          () => changerReglage("shugyo_depart", d),
          r => `Départ du Shugyo : ${r}.`
        ));
    peindreReglages("shu", d);
  }
});
$("#v-reglages").addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = { ...b.dataset };
  if ("section" in d) {
    section = d.section || null;
    peindreReglages();
    (section ? $("#r-titre") : $("#r-nav [aria-current]"))?.focus({ preventScroll: true });
  } else if ("cycle" in d) surReglage("sport_debut", jour(), "r-sport_debut");
  else if (d.shu)
    geste(
      () => agir("hub", "shugyoReprendre", +d.shu),
      r => `Parcours du ${long(r)} repris. L'autre est archivé.`
    ).then(() => peindreReglages("shu"));
  else if (d.bouge) geste(() => agir("fin", "catBouger", d.cat, +d.bouge)).then(() => peindreReglages());
  else if (d.ops) {
    ouvrir("fin");
    agir("fin", "operations", d.ops).catch(x => avis(x.message));
  } else if (d.suppr)
    geste(
      () => agir("fin", "catSupprimer", d.suppr),
      r => `Catégorie « ${r} » supprimée.`
    ).then(() => peindreReglages());
  else if ("prix" in d) {
    if (await confirmer("Effacer tous les prix que tu as corrigés et revenir aux estimations ?", "Effacer"))
      geste(() => agir("courses", "effacerPrix"), "Les estimations sont rétablies.").then(() => peindreReglages());
  } else if (b.id === "sauver") {
    sauvegarder();
  } else if (d.avant) {
    const a = avants(d.avant)[+d.i];
    if (
      a &&
      (await confirmer(
        `Remettre ${APPS[d.avant].t} dans son état enregistré ${moment(a.at)} ? La version actuelle s'ajoute à la liste.`,
        "Remettre"
      ))
    ) {
      remplacer(d.avant, a.txt, { pourquoi: "avant un retour en arrière" });
      peindreReglages();
      avis("C'est remis.");
    }
  } else if (d.efface) {
    const k = d.efface;
    if (
      !(await confirmer(
        `Effacer toutes les données de ${APPS[k].t} ? ${k === "hub" ? "Les Quêtes ne sont pas touchées. " : ""}La version d'avant reste récupérable ici, sur cet appareil.`,
        "Tout effacer"
      ))
    )
      return;
    garderVersion(k, "avant d'avoir tout effacé");
    await geste(() => agir(k, "effacer"), `${APPS[k].t} : données effacées.`);
    peindreReglages();
  }
});
