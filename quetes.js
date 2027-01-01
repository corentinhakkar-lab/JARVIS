/* Ce que Jarvis sait faire dans les Quêtes, avec les fonctions de l'appli elle-même (XP, séries, coffres, liens). */
pont.offrir(
  {
    cocher(id, i, oui) {
      if (weekPending())
        throw new Error(
          "La semaine " + S.week.weekId + " attend d'être clôturée. Ouvre Quêtes : l'appli te propose de le faire."
        );
      const di = S.week.dailies.findIndex(d => d.id === id);
      if (di < 0) throw new Error("Quête introuvable.");
      const d = S.week.dailies[di];
      if ((d.days[i] === true) !== oui)
        for (
          let n = 0;
          n < 3 &&
          (oui
            ? d.days[i] !== true
            : d.days[i] === true || (d.days[i] === "ko" && i === (new Date().getDay() + 6) % 7));
          n++
        )
          toggleDay(di, i);
      try {
        parent.draw();
      } catch {}
      return d.label;
    },
    /* La version deux minutes : le jour compte en entier (XP, série, clôture) ; « mini » retient seulement comment il a été fait, pour la semaine en cours. */
    mini(id, i) {
      const nom = this.cocher(id, i, true),
        d = S.week.dailies.find(d => d.id === id);
      if (d.mini?.s !== S.week.weekId) d.mini = { s: S.week.weekId, j: [0, 0, 0, 0, 0, 0, 0] };
      d.mini.j[i] = 1;
      save();
      render();
      return nom;
    },
    petite(id, texte) {
      const d = S.week.dailies.find(d => d.id === id);
      if (!d) throw new Error("Quête introuvable.");
      const t = String(texte || "").trim().slice(0, 100);
      if (t) d.petite = t;
      else delete d.petite;
      save();
      return t;
    },
    /* Un changement décidé dans la revue du dimanche : { paused: true } ou { dow: sept jours }. La semaine revue garde ses règles jusqu'à sa clôture ; ensuite le changement s'applique. */
    ajuster(id, x, sem) {
      const d = S.week.dailies.find(d => d.id === id);
      if (!d) throw new Error("Quête introuvable.");
      if (S.week.weekId === sem) d.apres = x;
      else Object.assign(d, x);
      save();
      render();
      return d.label;
    },
    /* Les quêtes qui suivent les pas ou le sommeil : L vient de js/auto.js. */
    auto(L) {
      if (weekPending()) return 0;
      let n = 0;
      for (const { id, i, j, oui } of L) {
        const di = S.week.dailies.findIndex(d => d.id === id),
          d = S.week.dailies[di];
        if (!d) continue;
        if (d.autoJ?.s !== S.week.weekId) d.autoJ = { s: S.week.weekId, j: [0, 0, 0, 0, 0, 0, 0] };
        d.autoJ.j[i] = j;
        if (oui === true) for (let k = 0; k < 3 && d.days[i] !== true; k++) toggleDay(di, i);
        else if (oui === false && d.days[i] === true) {
          toggleDay(di, i);
          if (i === (new Date().getDay() + 6) % 7) d.days[i] = false;
        }
        n++;
      }
      save();
      render();
      try {
        parent.draw();
      } catch {}
      return n;
    },
    autoDefaire(L) {
      return this.auto(L.map(x => ({ ...x, j: 1, oui: false })));
    },
    compter(id, n) {
      if (weekPending())
        throw new Error(
          "La semaine " + S.week.weekId + " attend d'être clôturée. Ouvre Quêtes : l'appli te propose de le faire."
        );
      const wi = S.week.weeklies.findIndex(w => w.id === id);
      if (wi < 0) throw new Error("Quête introuvable.");
      bumpWeekly(wi, n);
      try {
        parent.draw();
      } catch {}
      const w = S.week.weeklies[wi];
      return w.label + " : " + w.current + " sur " + (w.objective || 0);
    },
    avancer(genre, id, n) {
      bumpQ(genre, id, n);
      const q = qArr(genre).find(q => q.id === id);
      return q.label + " : " + (q.cur || 0) + (q.target ? " sur " + q.target : "") + (q.unit ? " " + q.unit : "");
    },
    accomplir(genre, id, oui) {
      const q = qArr(genre).find(q => q.id === id);
      if (!q) throw new Error("Quête introuvable.");
      if ((q.status === "accompli") !== oui) toggleQuest(genre, id);
      return q.label;
    },
    cloturer() {
      if (weekPending()) openReport();
    },
    effacer() {
      S = defaultState();
      S.lastLevel = levelFromXP(totalXP()).level;
      save();
      render();
    }
  },
  {
    aller(e) {
      showScreen(e);
      try {
        parent.subnav();
      } catch {}
    }
  }
);
