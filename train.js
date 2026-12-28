/* Ce que Jarvis sait faire dans l'Entraînement. */
{
  const toi = (k, v) => {
    S.profil = { ...S.profil };
    if (v) S.profil[k] = v;
    else delete S.profil[k];
    save();
    render();
    return v;
  };
  const REG = {
    sport_programme(v) {
      if (!PROGS[v]) throw new Error("Programme inconnu.");
      if (v === "mesure" && !Plus.plan()) throw new Error("Crée d'abord ton programme : Sport, Séances, Sur mesure.");
      switchProg(v);
      return curProg();
    },
    sport_sexe(v) {
      if (!["", "f", "h", "x"].includes(v)) throw new Error("Choix inconnu.");
      return toi("sexe", v || null) || "";
    },
    sport_an(v) {
      const n = Math.round(+v),
        y = new Date().getFullYear();
      if (n && !(n >= y - 100 && n <= y - 10)) throw new Error("Il faut une année de naissance, par exemple 1990.");
      return toi("an", n || null) || 0;
    },
    sport_taille(v) {
      const n = +v;
      if (n && !(n >= 120 && n <= 230)) throw new Error("La taille se note en centimètres, entre 120 et 230.");
      return toi("taille", n || null) || 0;
    },
    sport_pas(v) {
      const n = +v;
      if (n && !(n >= 0.25 && n <= 20)) throw new Error("Il faut un ajout entre 0,25 et 20 kg.");
      if (n) S.pas = n;
      else delete S.pas;
      save();
      render();
      return Plus.pas();
    },
    sport_debut(v) {
      if (!/^\d{4}-\d\d-\d\d$/.test(v)) throw new Error("Choisis une date.");
      S.progStart = v;
      save();
      render();
      return v;
    }
  };
  pont.offrir(
    {
      demarrer(id) {
        if (S.active) return showScreen("train");
        showScreen("sessions");
        startSession(id);
      },
      /* Des pesées datées, reprises de Santé. Celles notées à la main restent. Rend [date, valeur d'avant] pour pouvoir défaire. */
      peserLot(L) {
        const R = [];
        S.bodyLog ||= [];
        for (const [d, kg] of L) {
          if (!(kg >= 30 && kg <= 200)) continue;
          const e = S.bodyLog.find(e => e.date === d);
          if (e && (!e.s || e.kg === r1(kg))) continue;
          R.push([d, e ? e.kg : null]);
          if (e) e.kg = r1(kg);
          else S.bodyLog.push({ date: d, kg: r1(kg), s: 1 });
        }
        S.bodyLog.sort((a, b) => (a.date < b.date ? -1 : 1));
        if (R.length) {
          save();
          renderBody();
        }
        return R;
      },
      depeser(R) {
        for (const [d, avant] of R) {
          const i = S.bodyLog.findIndex(e => e.date === d && e.s);
          if (i >= 0) avant === null ? S.bodyLog.splice(i, 1) : (S.bodyLog[i].kg = avant);
        }
        save();
        renderBody();
      },
      peser(kg) {
        if (!isFinite(kg) || kg < 30 || kg > 200) throw new Error("Il faut un poids entre 30 et 200 kg.");
        S.bodyLog ||= [];
        const d = todayStr(),
          e = S.bodyLog.find(e => e.date === d);
        if (e) {
          e.kg = r1(kg);
          delete e.s;
        } else S.bodyLog.push({ date: d, kg: r1(kg) });
        S.bodyLog.sort((a, b) => (a.date < b.date ? -1 : 1));
        save();
        renderBody();
        return { kg: r1(kg), tendance: Math.round(currentBodyweight() * 10) / 10 };
      },
      reprendreForge: M => Plus.reprisDit(Plus.reprendre(M)),
      regler: (nom, v) => REG[nom](String(v)),
      effacer() {
        stopRest();
        const ui = S.ui;
        S = defaultState();
        S.ui = ui;
        S.lastLevel = 1;
        save();
        render();
      }
    },
    {
      aller(e) {
        showScreen(e === "train" && !S.active ? "sessions" : e);
      }, // pas de séance en cours : la liste
      voirSeance(id) {
        showScreen("history");
        showDetail(id);
      },
      voirExercice(nom) {
        _prSel = exoKey(nom);
        showScreen("progression");
        renderPR();
        document.getElementById("pr-select")?.closest(".panel")?.scrollIntoView();
      },
      reglages() {
        const w = progInfo();
        return {
          valeurs: {
            sport_programme: curProg(),
            sport_debut: S.progStart,
            sport_sexe: Plus.profil().sexe || "",
            sport_an: Plus.profil().an || 0,
            sport_taille: Plus.profil().taille || 0,
            sport_pas: Plus.pas()
          },
          options: {
            sport_programme: Object.entries(PROGS)
              .filter(([k]) => k !== "mesure" || Plus.plan())
              .map(([k, p]) => [k, p.label, p.sub])
          },
          plan: !!Plus.plan(),
          cycle: { semaine: w.week, bloc: w.n, sur: Plus.nSem() }
        };
      }
    }
  );
}
