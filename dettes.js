/* Une dette qui baisse toute seule : chaque mensualité paie les intérêts du mois, le reste réduit le capital.
   Rien n'est réécrit dans les données : on garde le capital noté et la date de la mensualité qui suit, et on recalcule.
   Chargé par Argent et par Jarvis, qui affichent ainsi le même reste. */
const Dettes = {
  /* La même date n mois plus tard. Le 31 devient le dernier jour des mois courts. */
  mois(iso, n) {
    const [a, m, j] = iso.split("-").map(Number),
      dernier = new Date(Date.UTC(a, m + n, 0)),
      z = x => String(x).padStart(2, "0");
    return `${dernier.getUTCFullYear()}-${z(dernier.getUTCMonth() + 1)}-${z(Math.min(j, dernier.getUTCDate()))}`;
  },
  date: iso => (/^20\d\d-\d\d-\d\d$/.test(iso || "") ? iso : null),
  /* La première échéance après ce jour, sans rien retirer. */
  suivante(iso, jour) {
    let n = 0;
    while (Dettes.mois(iso, n) <= jour) n++;
    return Dettes.mois(iso, n);
  },
  /* Où en est la dette ce jour-là. apres : ce qu'il restera après la prochaine mensualité. */
  etat(d, jour) {
    const c0 = Math.round((+d.capital || 0) * 100),
      m = Math.round((+d.monthly || 0) * 100),
      t = (+d.taux || 0) / 1200,
      p = Dettes.date(d.prochaine);
    if (!p || !(m > 0)) return { capital: c0 / 100, prochaine: null, apres: null, bloque: false };
    const baisse = c => Math.min(c, Math.max(0, c + Math.round(c * t) - m)); // une mensualité plus petite que les intérêts ne réduit rien
    let c = c0,
      n = 0;
    while (n < 1200 && Dettes.mois(p, n) <= jour) {
      c = baisse(c);
      n++;
    }
    return { capital: c / 100, prochaine: Dettes.mois(p, n), apres: baisse(c) / 100, bloque: c > 0 && baisse(c) === c };
  },
  /* Partagé à deux : le montant entier est noté, la moitié est comptée. */
  part: x => (x.moitie ? 0.5 : 1)
};
