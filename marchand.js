"use strict";
/* Les mots qui désignent un marchand dans un libellé bancaire. Partagé par le relevé, les abonnements et l'accueil de Jarvis. */
const Marchand = (() => {
  const nu = s =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  /* Trop courants pour désigner quelqu'un. */
  const CREUX = new Set(
    "virement paiement carte achat retrait cheque operation france paris lyon marseille toulouse lille nantes bordeaux sarl sas sasu eurl courses facture abonnement prelevement remboursement versement recu emis vers pour compte monsieur madame mlle mensuel mois frais ticket magasin service services web com www sepa inst europe the les des une janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(
      " "
    )
  );
  const mots = s =>
    nu(s)
      .split(" ")
      .filter(m => m.length > 2 && !/^\d+$/.test(m) && !CREUX.has(m));
  const cle = s => mots(s).slice(0, 2).join(" ") || nu(s);
  return { nu, mots, cle };
})();
