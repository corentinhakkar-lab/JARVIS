/* Ce que Jarvis sait faire dans les Échecs. */
pont.offrir(
  {
    regler(nom, v) {
      if (nom === "echecs_palier") {
        if (!PALIERS[+v]) throw new Error("Palier inconnu.");
        S.lvl = +v;
      } else S.pseudo = String(v).trim().slice(0, 60);
      save();
      if (!occupe) route();
      return nom === "echecs_palier" ? String(S.lvl) : S.pseudo;
    },
    effacer() {
      const n = S.n;
      S = neuf();
      S.n = n;
      save();
      location.hash = "jour";
      route();
    }
  },
  {
    aller(e) {
      if (location.hash.slice(1) === e) route();
      else location.hash = e;
    },
    reglages: () => ({
      valeurs: { echecs_palier: String(niv()), echecs_pseudo: S.pseudo || "" },
      options: {
        echecs_palier: PALIERS.map((p, i) => [
          String(i),
          (p.id === "p9" ? "2000 et plus" : p.de + " à " + p.a) + " : " + p.nom
        ])
      }
    })
  }
);
