"use strict";
/* ============ Ce qui sera prélevé bientôt, et ce qui a augmenté ============ */
/* Le même repérage que l'écran Abonnements d'Argent : apps/abonnements.js, chargé juste après, calcule tout. Il ne lui manque que la clé de marchand d'apps/releve.js, recopiée ici. */
const Releve = (() => {
  const nu = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const CREUX = new Set("virement paiement carte achat retrait cheque operation france paris lyon marseille toulouse lille nantes bordeaux sarl sas sasu eurl courses facture abonnement prelevement remboursement versement recu emis vers pour compte monsieur madame mlle mensuel mois frais ticket magasin service services web com www sepa inst europe the les des une janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(" "));
  return { cle: s => nu(s).split(" ").filter(m => m.length > 2 && !/^\d+$/.test(m) && !CREUX.has(m)).slice(0, 2).join(" ") || nu(s) };
})();
let chargesLues = null;
/* Les paiements qui reviennent, relus seulement quand le journal change. null : pas de journal. */
function charges() {
  const x = D("fin"); if (!x?.direct) return null; const T = jour(), v = lire(APPS.fin.cle);
  if (chargesLues?.v !== v || chargesLues.T !== T) chargesLues = { v, T, b: Abos.bilan(Abos.lister(x.o.tx, x.o.cats, T, x.o.settings?.pasAbo), T), fin: x.o.tx.reduce((m, t) => t.date <= T && t.date > m ? t.date : m, "") };
  return chargesLues;
}
/* La prochaine date. Si elle est passée sans que le journal aille plus loin, il n'est pas à jour : on compte la fois d'après. */
function prochainPaiement(a, fin, T) {
  let d = a.prochain; for (let i = 0; d < T && i < 60; i++) { if (i === 0 && ecart(d, fin) > 4) return null; d = a.fois === 13 ? plus(d, 28) : Dettes.mois(d, 12 / a.fois) } return d;
}
/* Les prélèvements des n prochains jours, dans l'ordre : { nom, montant, le, variable }. */
function prelevementsAVenir(n = 7) {
  const c = charges(); if (!c) return []; return c.b.actifs.map(a => ({ nom: a.nom, montant: a.montant, variable: a.variable, le: prochainPaiement(a, c.fin, c.T) })).filter(a => a.le && ecart(c.T, a.le) <= n).sort((a, b) => a.le < b.le ? -1 : a.le > b.le ? 1 : b.montant - a.montant);
}
const prelevement = a => `${a.nom}, ${a.variable ? "environ " : ""}${euros(a.montant)}, ${a.le === jour() ? "aujourd'hui" : a.le === plus(jour(), 1) ? "demain" : "le " + court(a.le)}`;
/* Les prix qui ont monté depuis moins de n jours. */
const haussesRecentes = (n = 45) => { const c = charges(); return c ? c.b.hausses.filter(x => ecart(x.h.le, c.T) <= n) : [] };
const hausseDite = ({ a, h }) => `${a.nom}, ${euros(h.de)} → ${euros(h.a)} depuis le ${court(h.le)}`;
