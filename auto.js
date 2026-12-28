"use strict";
/* ============ Les quêtes qui se cochent toutes seules ============ */
/* Une quête du jour peut suivre les pas ou le sommeil notés dans Journée : auto = { k: "pas" | "sommeil", v: le seuil }. La nuit compte pour le jour du réveil.
   La quête retient ce que Jarvis a fait dans autoJ = { s: la semaine, j: sept jours } : 0 rien ; 1 cochée par Jarvis ; 2 déjà cochée à la main.
   Jarvis coche un jour une seule fois : une case décochée à la main le reste. Il ne décoche que ce qu'il a coché, si le chiffre est corrigé sous le seuil. */
const MESURES = {
  pas: { n: "mes pas", lire: (o, d) => +o.pas?.[d] || 0, dire: v => NF.format(v) + " pas" },
  sommeil: { n: "mon sommeil", lire: (o, d) => +o.sleep?.[d] || 0, dire: v => heuresTxt(v) + " de sommeil" }
};
/* Ce qui reste à cocher ou à décocher cette semaine. Une semaine à clôturer ne bouge plus. */
function autoAFaire(ici = new Date()) {
  const q = attente ? null : D("quetes"),
    h = q?.direct && D("hub"),
    w = q?.o.week,
    L = [];
  if (!h?.direct || w?.weekId !== semISO(ici)) return L;
  const t = wd(ici),
    lundi = plus(jour(ici), -t);
  for (const d of w.dailies || []) {
    const m = MESURES[d.auto?.k],
      s = +d.auto?.v;
    if (!m || !(s > 0) || d.paused) continue;
    const J = d.autoJ?.s === w.weekId ? d.autoJ.j : [];
    for (let i = 0; i <= t; i++) {
      if (d.dow && d.dow[i] === false) continue;
      const v = m.lire(h.o, plus(lundi, i)),
        fait = d.days?.[i] === true,
        x = { id: d.id, i, nom: d.label, quoi: m.dire(v), date: plus(lundi, i) };
      if (v >= s && !J[i]) L.push({ ...x, j: fait ? 2 : 1, oui: fait ? null : true });
      else if (v < s && fait && J[i] === 1) L.push({ ...x, j: 0, oui: false });
    }
  }
  return L;
}
/* Fait ce qui reste, et rend ce qui a vraiment changé. */
async function autoQuetes() {
  const L = autoAFaire();
  if (!L.length) return [];
  try {
    await agir("quetes", "auto", L);
  } catch {
    return [];
  }
  return L.filter(x => x.oui !== null);
}
const autoJour = d =>
  d === jour() ? "" : d === plus(jour(), -1) ? " hier" : " " + P(d).toLocaleDateString("fr-FR", { weekday: "long" });
const autoLigne = x =>
  x.oui ? `${x.nom} : fait${autoJour(x.date)}, ${x.quoi}` : `${x.nom} : décochée${autoJour(x.date)}, ${x.quoi}`;
function autoDit(L) {
  if (L.length === 1) {
    const x = L[0];
    return x.oui
      ? `« ${x.nom} » cochée toute seule${autoJour(x.date)} : ${x.quoi}.`
      : `« ${x.nom} » décochée${autoJour(x.date)} : ${x.quoi}.`;
  }
  const C = L.filter(x => x.oui),
    N = [...new Set((C.length ? C : L).map(x => `« ${x.nom} »`))].join(", ");
  return (
    (C.length > 1
      ? `${C.length} cases cochées toutes seules`
      : C.length
        ? "1 case cochée toute seule"
        : `${L.length} cases décochées`) + ` : ${N}.`
  );
}
/* Après un changement fait dans une appli : un peu plus tard, pour laisser finir un réglage au bouton + ou −. */
let autoT;
function autoBientot() {
  clearTimeout(autoT);
  autoT = setTimeout(() => {
    if (!autoAFaire().length) return;
    filA = filA
      .catch(() => {})
      .then(async () => {
        const L = await autoQuetes();
        if (!L.length) return;
        peindreAccueil(true);
        avis(
          autoDit(L),
          L.some(x => x.oui)
            ? [
                "Annuler",
                () => {
                  filA = filA
                    .catch(() => {})
                    .then(() =>
                      agir(
                        "quetes",
                        "autoDefaire",
                        L.filter(x => x.oui)
                      )
                    )
                    .then(
                      () => {
                        peindreAccueil(true);
                        avis("Annulé. Ces jours-là ne se recocheront pas tout seuls.");
                      },
                      e => avis(e.message)
                    );
                }
              ]
            : null
        );
      });
  }, 1500);
}
/* Où en est une quête qui se coche toute seule, aujourd'hui : « 5 200 pas sur 8 000 ». */
function autoOu(a) {
  const m = MESURES[a?.k],
    o = m && lireVivant("hub");
  if (!o) return "";
  const v = m.lire(o, jour());
  return v ? `${a.k === "pas" ? NF.format(v) : heuresTxt(v)} sur ${m.dire(a.v)}` : `dès ${m.dire(a.v)}`;
}
