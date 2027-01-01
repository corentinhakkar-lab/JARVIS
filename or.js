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

const tuile = (d, q, t) => {
  const f = d.days?.[t] === true,
    s = serieQuete(d, q);
  return `<li><button type="button" class="tuile${f ? " faite" : ""}" id="tu-${esc(d.id)}" data-tuile="${esc(d.id)}" aria-pressed="${f}">
    ${objet3D(objetDe(d.label))}<svg class="rond-q" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" pathLength="100"/><path d="M12 18.500l4.200 4.200 8-8.700"/></svg>
    <strong>${esc(d.label)}</strong><small class="${!f && s.rate ? "manque" : ""}">${!f && s.rate ? "Manqué hier" : s.n ? pl(s.n, "jour") + (s.n > 1 ? " tenus" : " tenu") : "À lancer"}</small>
    <span class="sem" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i class="${d.days?.[i] === true ? "ok" : ""}${i === t ? " auj" : ""}${d.dow?.[i] === false ? " non" : ""}"></i>`).join("")}</span></button></li>`;
};
function peindreTuiles(X) {
  const z = $("#tuiles"),
    q = lireVivant("quetes"),
    bon = enOrNoir() && !attente && X.quetes?.source === "en direct" && !X.quetes.semaine_cloturee_a_faire && X.quetes.total;
  z.hidden = !bon;
  if (!bon) return;
  const t = wd(new Date()),
    L = (q.week.dailies || []).filter(d => !d.paused && (!d.dow || d.dow[t] !== false)),
    x = z.querySelector("ul")?.scrollLeft || 0;
  poserH(
    z,
    `<div class="tt"><h2>Quêtes du jour</h2><span>${X.quetes.faites} sur ${X.quetes.total}</span><button type="button" class="lien" data-ouvre="quetes:week">Tout voir</button></div><ul>${L.map(d => tuile(d, q, t)).join("")}</ul>`
  );
  if (x) z.querySelector("ul").scrollLeft = x;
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
$("#tuiles").addEventListener("click", async e => {
  const b = e.target.closest("[data-tuile]");
  if (!b || b.disabled) return;
  const oui = b.getAttribute("aria-pressed") !== "true",
    i = wd(new Date());
  b.disabled = true;
  b.classList.toggle("faite", oui);
  if (oui) etincelles(b);
  await geste(() => agir("quetes", "cocher", b.dataset.tuile, i, oui));
  if (b.isConnected) {
    b.disabled = false;
    b.classList.toggle("faite", b.getAttribute("aria-pressed") === "true");
  }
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
