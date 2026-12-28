/* Ce que Jarvis sait faire dans le Dashboard. */
{
  const fini = () => {
      save();
      draw();
    },
    ev = id => {
      const e = S.ev.find(e => String(e.id) === String(id));
      if (!e) throw new Error("Événement introuvable.");
      return e;
    };
  const jourOk = v => {
    if (!/^\d{4}-\d\d-\d\d$/.test(v) || iso(P(v)) !== v) throw new Error("Choisis une date.");
    return v;
  };
  pont.offrir(
    {
      evenement({ t, date, time = "", dur = 60, rep = null, jm }) {
        let id = Date.now();
        while (S.ev.some(e => e.id === id)) id++;
        S.ev.push({ id, t, date, time, dur, rep, ...(jm && { jm }), done: {} });
        fini();
        return t;
      },
      /* x : ce qui change (t, date, time, dur, rep). fois : une date, pour ne changer que ce jour-là d'une série ; le reste de la série ne bouge pas. */
      changerEvenement(id, x, fois = "") {
        const e = ev(id);
        if ("date" in x) jourOk(x.date);
        if (fois && e.rep !== null) {
          (e.sauf ||= {})[jourOk(fois)] = 1;
          S.ev.push({ id: Date.now(), t: e.t, date: fois, time: e.time, dur: e.dur, done: {}, ...x, rep: null });
          fini();
          return { ...S.ev.at(-1) };
        }
        if ("date" in x && x.date !== e.date) {
          delete e.jm;
          delete e.sauf;
          if (typeof e.rep === "number" && !("rep" in x)) x = { ...x, rep: wd(P(x.date)) };
        }
        if ("rep" in x && x.rep !== e.rep) {
          delete e.jm;
          delete e.sauf;
        }
        Object.assign(e, x);
        fini();
        return { ...e };
      },
      oterEvenement(id, fois = "") {
        const e = ev(id);
        if (fois && e.rep !== null) (e.sauf ||= {})[jourOk(fois)] = 1;
        else S.ev = S.ev.filter(x => x !== e);
        fini();
        return e.t;
      },
      changerPriorite(i, t) {
        const p = prio()[i];
        if (!p?.t) throw new Error("Priorité introuvable.");
        if (t) p.t = t;
        else {
          S.pri.splice(i, 1);
          S.pri.push({ t: "", x: 0 });
        }
        fini();
        return t;
      },
      changerObjectif(i, t) {
        const g = S.goals[i];
        if (!g) throw new Error("Objectif introuvable.");
        if (t) g.t = t;
        else S.goals.splice(i, 1);
        fini();
        return t;
      },
      changerNote(id, t) {
        const n = S.notes.find(n => String(n.id) === String(id));
        if (!n) throw new Error("Note introuvable.");
        if (t) {
          n.t = t;
          n.u = Date.now();
        } else {
          S.notes = S.notes.filter(x => x !== n);
          ns = 0;
        }
        fini();
        return n.t;
      },
      cocher(id, date, oui) {
        const e = ev(id);
        e.done[date] = oui;
        fini();
        return e.t;
      },
      ajouterPriorite(t) {
        const i = prio().findIndex(p => !p.t);
        if (i < 0) throw new Error("Tes trois priorités sont déjà prises. Termines-en une d'abord.");
        prio()[i].t = t;
        fini();
        return t;
      },
      prioriteFaite(i) {
        priDone(i);
      },
      autreCitation() {
        const d = td();
        (S.qoff ||= {})[d] = ((S.qoff[d] || 0) + 1) % 10;
        fini();
      },
      note(titre, texte) {
        S.notes.unshift({ id: Date.now(), t: titre, b: texte, u: Date.now() });
        ns = 0;
        fini();
        return titre;
      },
      sommeil(h, d = td()) {
        S.sleep[d] = Math.min(14, Math.max(0, Math.round(h * 4) / 4));
        if (S.sleepS) delete S.sleepS[d];
        fini();
        return S.sleep[d];
      },
      pas(n, d = td()) {
        if (!(n > 0 && n < 2e5)) throw new Error("Il faut un nombre de pas.");
        (S.pas ||= {})[d] = Math.round(n);
        fini();
        return S.pas[d];
      },
      engagement(i, oui, d = td()) {
        const e = S.sg.d[d]?.c || [];
        if (!!e[i] !== oui) {
          if (sgToggle(d, i) === false) throw new Error("Le Shugyo n'a pas commencé.");
          fini();
        }
        return SGE[i][0];
      },
      regler(nom, v) {
        if (nom === "prenom") S.name = String(v).trim().slice(0, 40);
        else {
          S.sg.start = jourOk(v);
          sgSel = null;
        }
        fini();
        return nom === "prenom" ? S.name : v;
      },
      /* Shugyo : le parcours en cours est archivé, jamais perdu. */
      shugyoRepartir(d) {
        jourOk(d);
        sgArchive();
        S.sg.d = {};
        S.sg.m = {};
        S.sg.start = d;
        sgSel = null;
        fini();
        return d;
      },
      shugyoReprendre(i) {
        const r = (S.sg.runs || [])[i];
        if (!r) throw new Error("Parcours introuvable.");
        S.sg.runs.splice(i, 1);
        sgArchive();
        S.sg.d = r.d;
        S.sg.m = r.m;
        S.sg.start = r.start;
        sgSel = null;
        fini();
        return r.start;
      },
      effacer() {
        S = DF();
        save();
        ov("");
        draw(1);
      }
    },
    {
      ici: () => tab,
      aller(e) {
        tab = e;
        if (e === "s") {
          sgSel = null;
          sgv = "j";
        }
        if (e === "w") wo = 0;
        try {
          magasin.setItem("sys_tab", e);
        } catch {}
        ov("");
        resetView();
        draw(1);
      },
      rafraichir() {
        if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) draw();
      },
      quetes() {
        ensure("q");
      },
      calendrier() {
        calForm();
      },
      voirNote(id) {
        const i = S.notes.findIndex(n => String(n.id) === String(id));
        if (i >= 0) {
          ns = i;
          draw(1);
          document.querySelector("[data-i=nt]")?.scrollIntoView({ block: "center" });
        }
      },
      voirJour(d) {
        dayCard(d);
      },
      voirEvenement(id, d) {
        const e = ev(id),
          lundi = x => ad(x, -wd(P(x)));
        wo = Math.round((P(lundi(d)) - P(lundi(td()))) / 6048e5);
        draw(1);
        evForm(e, false, d);
      },
      comprendre: t => parse(t),
      engagements: () => SGE.map(e => e[0]),
      reglages: () => ({
        valeurs: { prenom: S.name || "", shugyo_depart: iso(sgS0()) },
        shugyo: {
          jour: sgn(td()),
          fin: sgEnd(),
          archives: (S.sg.runs || []).map((r, i) => {
            const v = Object.values(r.d);
            return {
              i,
              debut: r.start,
              fin: ad(r.start, 99),
              complets: v.filter(e => e.c.every(Boolean)).length,
              coches: v.reduce((a, e) => a + e.c.filter(Boolean).length, 0)
            };
          })
        }
      })
    }
  );
}
