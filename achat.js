"use strict";
/* ============ « Je peux me l'offrir ? » : ce qu'un achat change au budget du mois ============ */
/* Part du même calcul que « à dépenser par jour » (js/conseils.js). Une dépense est « habituelle » si ce n'est ni un revenu, ni de l'épargne, ni une charge fixe. */
function effetAchat(montant) {
  const v = arr(montant),
    a = aDepenser(),
    x = calc("fin"),
    T = jour();
  if (!a || !(v > 0)) return null;
  const reste = arr(a.reste - v),
    epargner = a.a_epargner;
  /* D'habitude : les 90 derniers jours, ou depuis la première opération s'il y en a au moins 30. */
  const o = D("fin").o,
    debut = o.tx.reduce((d, t) => (t.date < d ? t.date : d), T),
    du = debut > plus(T, -90) ? debut : plus(T, -90),
    nj = ecart(du, T),
    dep = nj >= 30 ? depensesCourantes(o)(du, plus(T, -1)).reduce((n, t) => n + (+t.amount || 0), 0) : 0,
    habitude = nj >= 30 && dep > 0 ? arr(dep / nj) : null;
  /* La marge d'un mois : revenus moins dépenses moins épargne, en moyenne sur les trois derniers mois. */
  const M = x.mois_precedents.filter(m => m.revenus > 0),
    marge = M.length ? arr(M.reduce((n, m) => n + m.solde, 0) / M.length) : null,
    f = x.fonds_urgence;
  const r = {
    montant: v,
    reste_avant: a.reste,
    reste,
    jours: a.jours,
    fin: a.fin,
    estime: a.estime,
    par_jour_avant: a.par_jour,
    par_jour: arr(reste / a.jours),
    objectif_pct: a.objectif_pct,
    a_epargner: epargner,
    objectif_perdu: epargner > 0 && a.reste < epargner,
    manque_objectif: Math.max(0, arr(epargner - reste)),
    habitude,
    marge_mensuelle: marge,
    mois_pour_payer: marge > 0 ? Math.ceil(v / marge) : null,
    fonds:
      f.cible > 0 && f.epargne > 0
        ? {
            avant: Math.round(f.pourcent),
            apres: Math.round(((f.epargne - v) / f.cible) * 100),
            possible: f.epargne >= v
          }
        : null
  };
  r.verdict =
    reste < 0
      ? "non"
      : epargner > 0 && !r.objectif_perdu && reste < epargner
        ? "objectif"
        : habitude !== null && r.par_jour < habitude * 0.8
          ? "juste"
          : "oui";
  return r;
}
const VERDICTS = {
  oui: "Oui, ça passe",
  juste: "Oui, mais ce sera juste",
  objectif: "Oui, mais pas en épargnant comme prévu",
  non: "Pas sur le budget de ce mois"
};
/* Les raisons, une phrase chacune, avec leurs chiffres. */
function raisonsAchat(r) {
  const L = [];
  if (r.reste < 0)
    L.push(
      r.reste_avant < 0
        ? `Le budget du mois est déjà dépassé de ${euros(-r.reste_avant)}.`
        : `Il reste ${euros(r.reste_avant)} jusqu'au ${court(r.fin)} : il manquerait ${euros(-r.reste)}.`
    );
  else
    L.push(
      `Il te resterait ${euros(r.reste)} jusqu'au ${court(r.fin)}, soit ${eur(r.par_jour)} par jour au lieu de ${eur(r.par_jour_avant)}.`
    );
  if (r.reste >= 0 && r.habitude !== null)
    L.push(`D'habitude, tu dépenses ${eur(r.habitude)} par jour, hors charges fixes.`);
  if (r.verdict === "objectif")
    L.push(`Pour mettre ${NF.format(r.objectif_pct)} % de côté, il manquerait ${euros(r.manque_objectif)}.`);
  else if (r.reste >= 0 && r.objectif_perdu)
    L.push(`Ton objectif d'épargne de ${NF.format(r.objectif_pct)} % est déjà hors d'atteinte ce mois-ci.`);
  if (r.reste < 0)
    L.push(
      r.marge_mensuelle > 0
        ? `Ces derniers mois, il te reste ${eur(r.marge_mensuelle)} par mois en moyenne : ${r.mois_pour_payer > 1 ? `compte ${r.mois_pour_payer} mois pour le payer sans toucher à ton épargne` : "un mois suffirait pour le payer sans toucher à ton épargne"}.`
        : r.marge_mensuelle !== null
          ? "Ces derniers mois, il ne te reste rien en moyenne une fois tout payé : il faudrait d'abord réduire une dépense."
          : ""
    );
  if (r.reste < 0 && r.fonds)
    L.push(
      r.fonds.possible
        ? `Payé avec ton fonds d'urgence, celui-ci passerait de ${r.fonds.avant} % à ${r.fonds.apres} % de sa cible.`
        : "Ton fonds d'urgence n'y suffirait pas."
    );
  if (r.estime)
    L.push(
      "Les revenus de ce mois ne sont pas encore tous notés : le calcul prend la moyenne des trois derniers mois."
    );
  return L.filter(Boolean);
}
const SANS_REVENU =
  "Je ne peux pas le calculer : il me faut des revenus notés ce mois-ci, ou sur l'un des trois derniers mois.";
const achatDit = (montant, quoi = "") => {
  const r = effetAchat(montant);
  return r
    ? `${quoi ? majus(quoi) + ", " : ""}${euros(r.montant)} : ${VERDICTS[r.verdict][0].toLowerCase() + VERDICTS[r.verdict].slice(1)}. ${raisonsAchat(r).join(" ")}`
    : SANS_REVENU;
};

/* La fenêtre : le résultat suit ce qui est tapé. */
const prixDit = t => {
  const m = enChiffres(plat1(t))
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1")
    .match(/(\d+(?:\.\d{1,2})?)\s*(?:€|euros?)?(?:\s*(\d{2})(?!\d))?/);
  return m ? +m[1] + (m[2] && !m[1].includes(".") ? +m[2] / 100 : 0) : NaN;
};
function peindreAchat() {
  const v = prixDit($("#pa-v").value),
    z = $("#pa-r"),
    r = v > 0 && effetAchat(v);
  $("#pa-n").hidden = !r;
  z.innerHTML = !(v > 0)
    ? '<p class="mut">Écris un prix : la réponse s\'affiche ici.</p>'
    : !r
      ? `<p>${esc(SANS_REVENU)}</p>`
      : `<section class="point"><h3 class="v-${r.verdict}">${esc(VERDICTS[r.verdict])}</h3>${raisonsAchat(r)
          .map(t => `<p>${esc(t)}</p>`)
          .join("")}<p class="petit mut">Calculé sur ce qui est noté dans ton journal.</p></section>`;
}
async function ouvrirAchat(montant, quoi = "") {
  if (!ouvrable("fin")) return ouvrir("fin");
  charger("fin");
  $("#pa-v").value = montant > 0 ? String(montant).replace(".", ",") : "";
  $("#pa-q").value = quoi;
  peindreAchat();
  if (!$("#pa").open) $("#pa").showModal();
  $("#pa-v").focus();
}
$("#pa-v").addEventListener("input", peindreAchat);
$("#f-pa").addEventListener("submit", e => {
  e.preventDefault();
  $("#pa-v").blur();
});
/* Achat décidé : la phrase est prête dans « Noter », il reste à l'envoyer. */
$("#pa-n").onclick = () => {
  const v = prixDit($("#pa-v").value),
    q = $("#pa-q").value.trim();
  $("#pa").close();
  if (!large.matches) parler(false);
  aller("accueil");
  const c = $("#noter");
  c.value = `${N2.format(v).replace(/,00$/, "")} € ${q || ""}`;
  c.focus();
  c.setSelectionRange(c.value.length, c.value.length);
};
