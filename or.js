"use strict";
/* ============ L'armure Or noir : la montagne qui s'illumine avec la journée, et les quêtes en objets d'or ============ */
/* Rien n'est stocké ici, sauf « orVu » : l'armure est mise en place une fois, puis le choix de Réglages fait foi. */
const enOrNoir = () => armure().id === "or";

/* Les objets, dans l'ordre de la planche objets-or.webp. Le premier mot reconnu dans le nom d'une quête choisit son objet. */
const OBJETS = ["reveil", "haltere", "goutte", "livre", "lotus", "roi", "pieces", "panier", "lune", "carnet", "telephone", "coeur", "maison", "cible", "flamme"],
  MOTS = [
    [/sans telephone|famille|enfant|fille|jade|sarah|couple|proche/, "coeur"],
    [/medit|respir|souffle|calme|pause|gratitude/, "lotus"],
    [/mobilite|kine|etire|sport|muscu|seance|entrain|renfo|gainage|pompe|squat/, "haltere"],
    [/bilan|ecri|journal|noter|planif/, "carnet"],
    [/lire|lecture|livre|page|appren|etudi|reviser|cours|formation/, "livre"],
    [/\beau\b|hydrat|boire/, "goutte"],
    [/echec|tactique|probleme/, "roi"],
    [/argent|epargn|budget|depens|euro/, "pieces"],
    [/course|repas|cuisin|mang|menu/, "panier"],
    [/dormir|sommeil|couch|dodo/, "lune"],
    [/lever|reveil|matin/, "reveil"],
    [/telephone|ecran|reseau|scroll/, "telephone"],
    [/menage|ranger|maison|linge|vaisselle/, "maison"],
    [/marche|pas\b|courir|footing|velo|froid/, "flamme"],
    [/chk|palier|objectif|projet|important|repouss|vente|client/, "cible"]
  ],
  objetDe = nom => (MOTS.find(([r]) => r.test(sansAcc(nom))) || [0, "flamme"])[1],
  objet3D = o => `<i class="obj" style="--o:${OBJETS.indexOf(o)}"></i>`;

/* Jours tenus d'affilée, pour une quête. Un jour manqué n'arrête pas la série, deux de suite l'arrêtent ; un jour où elle n'est pas prévue ne compte pas.
   Les semaines closes ne gardent que le nom des quêtes faites chaque jour : une quête renommée repart donc de sa nouvelle semaine. */
function serieQuete(d, q, T = jour()) {
  const W = Object.fromEntries((q.history || []).filter(h => Array.isArray(h.dq)).map(h => [h.weekId, h.dq])),
    fait = j => {
      const s = semISO(P(j)),
        i = wd(P(j));
      return s === q.week.weekId ? d.days?.[i] === true : W[s] ? (W[s][i] || []).includes(d.label) : null;
    };
  let n = 0,
    rate = 0,
    hier = null;
  for (let i = 0; i < 400; i++) {
    const j = plus(T, -i),
      f = d.dow?.[wd(P(j))] === false ? undefined : fait(j);
    if (f === undefined) continue;
    if (f === null) break;
    if (i && hier === null) hier = f;
    if (f) {
      n++;
      rate = 0;
    } else if (i && ++rate === 2) break;
  }
  return { n, rate: hier === false && n > 0 };
}

/* La version deux minutes : celle que tu as écrite, sinon une proposition d'après l'objet de la quête. */
const PETITES = {
    coeur: "Deux minutes ensemble, sans téléphone",
    lotus: "Six respirations lentes",
    haltere: "Le premier exercice, une seule série",
    carnet: "Une phrase sur ma journée",
    livre: "Lire une page",
    goutte: "Boire un verre d'eau",
    roi: "Résoudre un problème",
    pieces: "Noter une dépense",
    panier: "Écrire trois articles sur la liste",
    lune: "Poser le téléphone loin du lit",
    reveil: "Me lever à la première sonnerie",
    telephone: "Poser le téléphone dans une autre pièce",
    maison: "Ranger cinq objets",
    cible: "Ouvrir le dossier et faire la première étape"
  },
  petiteDe = d => d.petite || (MOTS.some(([r]) => r.test(sansAcc(d.label))) && PETITES[objetDe(d.label)]) || "Commencer, deux minutes seulement",
  enMini = (d, q, i) => d.mini?.s === q.week.weekId && !!d.mini.j?.[i];

const tuile = (d, q, t) => {
  const f = d.days?.[t] === true,
    s = serieQuete(d, q),
    manque = !f && s.rate;
  return `<li><button type="button" class="tuile${f ? " faite" : ""}" id="tu-${esc(d.id)}" data-tuile="${esc(d.id)}" aria-pressed="${f}"${manque ? ' aria-haspopup="dialog"' : ""}>
    ${objet3D(objetDe(d.label))}<svg class="rond-q" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" pathLength="100"/><path d="M12 18.500l4.200 4.200 8-8.700"/></svg>
    <strong>${esc(d.label)}</strong><small class="${manque ? "manque" : ""}">${manque ? "Raté hier" : s.n ? pl(s.n, "jour") + (f && enMini(d, q, t) ? ", en 2 min" : "") : "À lancer"}</small>
    <span class="sem" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i class="${d.days?.[i] === true ? (enMini(d, q, i) ? "ok mini" : "ok") : ""}${i === t ? " auj" : ""}${d.dow?.[i] === false ? " non" : ""}"></i>`).join("")}</span></button>${f ? "" : `<button type="button" class="t-mini" id="dx-${esc(d.id)}" data-deux="${esc(d.id)}" aria-haspopup="dialog" aria-label="Version deux minutes : ${esc(d.label)}">2 min</button>`}</li>`;
};
/* Une quête validée s'illumine, puis glisse à la fin ; les autres prennent sa place. */
function glisser(z, avant, apres, validee) {
  if (calme.matches || !avant.size) return;
  for (const b of z.querySelectorAll("[data-tuile]")) {
    const id = b.dataset.tuile,
      dx = avant.has(id) ? avant.get(id) - apres.get(id) : 0;
    if (Math.abs(dx) < 2) continue;
    const li = b.parentElement;
    if (validee && dx < 0) li.classList.add("part"); // celle qui part passe au-dessus
    li.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], {
      duration: 620,
      delay: validee ? 480 : 0,
      fill: "backwards",
      easing: "cubic-bezier(.45,.05,.15,1)"
    }).onfinish = () => (li.classList.remove("part"));
  }
}
function peindreTuiles(X) {
  const z = $("#tuiles"),
    q = lireVivant("quetes"),
    bon = enOrNoir() && !attente && X.quetes?.source === "en direct" && !X.quetes.semaine_cloturee_a_faire && X.quetes.total;
  z.hidden = !bon;
  if (!bon) return;
  const t = wd(new Date()),
    fait = d => d.days?.[t] === true,
    V = (q.week.dailies || []).filter(d => !d.paused && (!d.dow || d.dow[t] !== false)),
    L = [...V.filter(d => !fait(d)), ...V.filter(fait)], // ce qui reste à faire d'abord
    x = z.querySelector("ul")?.scrollLeft || 0,
    ou = () => new Map([...z.querySelectorAll("[data-tuile]")].map(b => [b.dataset.tuile, b.parentElement.getBoundingClientRect().left])),
    avant = ou(),
    faites = new Set([...z.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.tuile));
  poserH(
    z,
    `<div class="tt"><h2>Quêtes du jour</h2><span>${X.quetes.faites} sur ${X.quetes.total}</span><button type="button" class="lien" data-ouvre="quetes:week">Tout voir</button></div><ul>${L.map(d => tuile(d, q, t)).join("")}</ul>`
  );
  const u = z.querySelector("ul");
  const der = u.children[V.filter(d => !fait(d)).length - 1]; // la dernière encore à faire reste en vue
  u.scrollLeft = der ? Math.min(x, Math.max(0, der.offsetLeft - u.firstElementChild.offsetLeft)) : x; // même à 0 : le focus rendu à la tuile validée l'emmènerait au bout
  glisser(z, avant, ou(), L.some(d => fait(d) && avant.has(d.id) && !faites.has(d.id)));
}

/* La part de la journée déjà faite monte dans la montagne, du pied au sommet. */
function peindreDecor(X) {
  const f = faitDuJour(X),
    n = aFaire.length,
    p = f ? f / (f + n) : 0;
  document.documentElement.style.setProperty("--part-jour", attente ? 0 : p.toFixed(3));
  document.body.classList.toggle("sommet", !attente && p >= 1);
}

/* Quelques étincelles quand une quête est faite. */
function etincelles(el) {
  if (calme.matches || !el?.animate) return;
  const r = el.getBoundingClientRect(),
    x = r.right - 26,
    y = r.top + 26;
  for (let i = 0; i < 14; i++) {
    const e = document.createElement("i"),
      a = Math.random() * 6.283,
      d = 26 + Math.random() * 54;
    e.className = "etincelle";
    e.style.left = x + "px";
    e.style.top = y + "px";
    document.body.append(e);
    e.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 16}px) scale(.1)`, opacity: 0 }
      ],
      { duration: 480 + Math.random() * 380, easing: "cubic-bezier(.2,.8,.2,1)" }
    ).onfinish = () => e.remove();
  }
}
async function cocherTuile(id, oui, mini) {
  const b = document.getElementById("tu-" + id),
    i = wd(new Date());
  if (b) {
    b.disabled = true;
    b.classList.toggle("faite", oui);
    if (oui) etincelles(b);
  }
  await geste(
    () => (mini ? agir("quetes", "mini", id, i) : agir("quetes", "cocher", id, i, oui)),
    mini ? r => `${r} : fait en deux minutes, ta journée compte.` : null
  );
  const z = document.getElementById("tu-" + id);
  if (z) {
    z.disabled = false;
    z.classList.toggle("faite", z.getAttribute("aria-pressed") === "true");
  }
}
/* La petite fenêtre : le lendemain d'un jour manqué, ou par « 2 min » un mauvais jour. */
/* Un champ d'une phrase : il grandit pour montrer tout le texte, et Entrée le valide */
const hausser = t => {
  t.style.height = "auto";
  t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + "px";
};
document.addEventListener("input", e => e.target.matches?.("textarea.pousse") && hausser(e.target));
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || !e.target.matches?.("textarea.pousse")) return;
  e.preventDefault();
  e.target.blur();
});
addEventListener("resize", () => document.querySelectorAll("textarea.pousse").forEach(t => t.offsetParent && hausser(t)));
let deuxId = null;
const queteDe = id => lireVivant("quetes")?.week.dailies.find(d => d.id === id);
function ouvrirDeux(id) {
  const q = lireVivant("quetes"),
    d = queteDe(id);
  if (!d) return;
  const s = serieQuete(d, q);
  deuxId = id;
  $("#h-dm").textContent = d.label;
  $("#dm-objet").innerHTML = objet3D(objetDe(d.label));
  $("#dm-mot").textContent = s.rate
    ? `Ratée hier. Fais-la aujourd'hui et ${s.n > 1 ? `tes ${s.n} jours comptent` : "ton jour compte"} toujours.`
    : "Journée compliquée ? Fais la petite version, elle compte aussi.";
  $("#dm-t").value = petiteDe(d);
  $("#dm").showModal();
  hausser($("#dm-t"));
}
async function garderPetite() {
  const id = deuxId,
    d = id && queteDe(id),
    v = $("#dm-t").value.replace(/\s+/g, " ").trim();
  if (d && v !== petiteDe(d)) await geste(() => agir("quetes", "petite", id, v));
}
$("#dm-t").addEventListener("change", garderPetite);
for (const [b, mini] of [
  ["#dm-oui", false],
  ["#dm-mini", true]
])
  $(b).onclick = async () => {
    const id = deuxId;
    if (!id) return;
    await garderPetite();
    deuxId = null;
    $("#dm").close();
    cocherTuile(id, true, mini);
  };
$("#tuiles").addEventListener("click", e => {
  const x = e.target.closest("[data-deux]"),
    b = e.target.closest("[data-tuile]");
  if (x) return ouvrirDeux(x.dataset.deux);
  if (!b || b.disabled) return;
  const oui = b.getAttribute("aria-pressed") !== "true",
    d = queteDe(b.dataset.tuile);
  if (oui && d && serieQuete(d, lireVivant("quetes")).rate) return ouvrirDeux(d.id);
  cocherTuile(b.dataset.tuile, oui);
});

/* La première fois : l'armure est mise, avec de quoi revenir à la précédente. */
function installerOr() {
  if (attente || reg().orVu || document.documentElement.classList.contains("accueillir")) return;
  const r = reg(),
    avant = { armure: r.armure || ARMURES[0].id, teinte: !!r.teinte };
  regler({ orVu: 1, armure: "or", teinte: false });
  setTimeout(() => {
    appliquerPrefs();
    peindreReglages();
    peindreAccueil(true);
    avis("Nouvelle armure : Or noir. Tu peux en changer dans Réglages, Général.", [
      "Revenir",
      () => {
        regler(avant);
        appliquerPrefs();
        peindreReglages();
        peindreAccueil(true);
      }
    ]);
  });
}
function peindreOr(X) {
  installerOr();
  peindreDecor(X);
  peindreTuiles(X);
}
