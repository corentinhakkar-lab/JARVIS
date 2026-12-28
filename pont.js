/* Le pont entre Jarvis et une appli intégrée. Chargé en premier dans chaque appli. Tout ce qui est commun aux applis vit ici ou dans Jarvis :
   - magasin : remplace le stockage du navigateur ; Jarvis garde les données et les synchronise.
   - couleur, prénom, sons, fichiers et versions d'avant : une seule version pour toutes les applis.
   - confirm, alert : la visionneuse bloque les fenêtres du navigateur ; Jarvis pose la question, puis rejoue le clic.
   - animations : suspendues tant que l'appli n'est pas à l'écran. */
"use strict";
{
  const script = document.currentScript,
    app = script.dataset.app;
  let J = null,
    f = window;
  while (f !== f.parent) {
    f = f.parent;
    try {
      if (f.Jarvis) {
        J = f.Jarvis;
        break;
      }
    } catch {
      break;
    }
  }
  if (!J)
    location.replace(new URL("index.html", script.src)); // une appli ne s'ouvre que dans Jarvis
  else {
    let geste = false,
      cible = null,
      accord = null;
    const marquer = e => {
      if (e.isTrusted) {
        geste = true;
        if (e.type === "click") cible = e.target;
      }
    };
    for (const t of ["pointerdown", "click", "keydown", "input", "drop"]) addEventListener(t, marquer, true);

    window.magasin = {
      getItem: k => J.lire(k),
      setItem: (k, v) => J.ecrire(app, k, String(v), geste),
      removeItem: k => J.effacer(app, k, geste)
    };

    /* --- Questions --- */
    window.confirm = texte => {
      if (accord === texte) {
        accord = null;
        return true;
      }
      const el = cible;
      J.confirmer(texte).then(oui => {
        if (!oui || !el?.isConnected) return;
        accord = texte;
        el.click();
        accord = null;
      });
      return false;
    };
    window.alert = texte => void J.dire(texte);

    /* --- Couleur et prénom, choisis dans Réglages --- */
    const suiveurs = [];
    const habiller = () => {
      const c = (pont.couleurs = J.couleurs()),
        r = document.documentElement.style,
        nom = J.prenom();
      for (const [k, v] of Object.entries({ "--or": c.a, "--or2": c.b, "--encre": c.encre })) r.setProperty(k, v);
      document.querySelectorAll("[data-prenom]").forEach(e => (e.textContent = nom));
      for (const fn of suiveurs)
        try {
          fn(c);
        } catch (e) {
          console.error(e);
        }
    };

    /* --- Sons : [de (Hz), vers (0 : note fixe), durée, départ (s), forme, volume] --- */
    const SONS = {
      click: [[620, 0, 0.06, 0, "square", 0.022]],
      tick: [
        [880, 0, 0.08, 0, "triangle", 0.05],
        [1320, 0, 0.06, 0.05, "triangle", 0.03]
      ],
      untick: [[420, 0, 0.08, 0, "triangle", 0.04]],
      alarm: [
        [988, 0, 0.15, 0, "square", 0.08],
        [988, 0, 0.15, 0.24, "square", 0.08],
        [1318, 0, 0.3, 0.48, "square", 0.09]
      ],
      quest: [
        [523, 0, 0.12, 0, "triangle", 0.06],
        [659, 0, 0.12, 0.09, "triangle", 0.06],
        [784, 0, 0.2, 0.18, "triangle", 0.07]
      ],
      level: [
        [523, 0, 0.15, 0, "square", 0.045],
        [659, 0, 0.15, 0.12, "square", 0.045],
        [784, 0, 0.15, 0.24, "square", 0.05],
        [1046, 0, 0.4, 0.36, "triangle", 0.08],
        [1568, 0, 0.5, 0.48, "sine", 0.05]
      ],
      piece: [[880, 1320, 0.12, 0, "square", 0.12]],
      ouvre: [[520, 760, 0.15, 0, "sine", 0.12]],
      gagne: [
        [523, 1046, 0.4, 0, "sine", 0.12],
        [659, 1318, 0.4, 0.14, "sine", 0.12],
        [784, 1568, 0.6, 0.3, "sine", 0.12]
      ],
      erreur: [[330, 180, 0.3, 0, "sawtooth", 0.12]]
    };
    let ac = null;
    const audio = () => {
      try {
        ac ||= new (window.AudioContext || window.webkitAudioContext)();
      } catch {}
      return ac;
    };
    const son = nom => {
      const c = J.sons() && SONS[nom] && audio();
      if (!c) return;
      if (c.state === "suspended") c.resume();
      for (const [de, vers, duree, dep, forme, vol] of SONS[nom]) {
        const o = c.createOscillator(),
          g = c.createGain(),
          t = c.currentTime + dep;
        o.type = forme;
        o.frequency.setValueAtTime(de, t);
        if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + duree);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + duree + 0.05);
      }
    };

    /* --- Hors de l'écran, les animations attendent --- */
    const raf = window.requestAnimationFrame.bind(window),
      caf = window.cancelAnimationFrame.bind(window),
      attente = new Map(),
      vifs = new Map();
    let visible = J.visible(app),
      n = 0;
    const lancer = (id, fn) =>
      vifs.set(
        id,
        raf(t => {
          vifs.delete(id);
          fn(t);
        })
      );
    window.requestAnimationFrame = fn => {
      const id = ++n;
      if (visible) lancer(id, fn);
      else attente.set(id, fn);
      return id;
    };
    window.cancelAnimationFrame = id => {
      attente.delete(id);
      if (vifs.has(id)) {
        caf(vifs.get(id));
        vifs.delete(id);
      }
    };

    /* Nouvel appui sur l'onglet de l'appli, dans la barre de Jarvis : ses fenêtres se ferment, son premier écran revient, en haut. */
    function debut(premier) {
      for (let i = 0; i < 3; i++)
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); // chaque appli ferme ainsi la fenêtre du dessus
      if ((this.ici?.() ?? pont.ici) === premier)
        return scrollTo({
          top: 0,
          behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"
        });
      this.aller(premier);
      scrollTo({ top: 0, behavior: "instant" });
    }

    window.pont = {
      ecran: J.ecranVoulu(app) || null,
      couleurs: null,
      rangs: { SS: "#F58A8A", S: "#E5C158", A: "#B9A8FF", B: "#8FB4FF", C: "#7FDDB4", D: "#F0A16B", E: "#C3C9D4" },
      habiller,
      suivre(fn) {
        suiveurs.push(fn);
      },
      son,
      audio,
      get sons() {
        return J.sons();
      },
      signaler: quoi => J.signaler(app, quoi), // « seance » : terminée ; « cardio » : terminée, sans aucune série
      argent: {
        parJour: () => J.parJour(),
        courses: (du, au) => J.depensesCourses(du, au),
        noter: (m, d, avec) => J.noterTicket(m, d, avec),
        achat: () => J.achat()
      }, // calculé ou noté par Jarvis dans Argent
      sommeil: () => J.sommeil(), // les heures de la dernière nuit, notées dans Journée, ou null
      poids: (L, defaire) => J.poids(L, defaire), // des pesées reprises de Santé, notées dans Sport
      dansClaude: J.dansClaude,
      enregistrer: (nom, blob) => J.enregistrer(nom, blob),
      copie: pourquoi => J.copie(app, pourquoi), // garde la version d'avant un gros changement
      voir(v) {
        visible = v;
        if (v) {
          const L = [...attente];
          attente.clear();
          L.forEach(x => lancer(...x));
          dispatchEvent(new Event("resize"));
          dispatchEvent(new Event("retour"));
        }
      },
      /* Cinq onglets au plus : les écrans voisins partagent un onglet, avec une seconde rangée. G : [nom, { écran: nom }, si] ; ouvre(écran) l'affiche. Rend montrer(écran), à appeler à chaque changement (sans écran : l'onglet « si » a changé). */
      onglets(G, ouvre) {
        const nav = document.getElementById("nav"),
          sous = document.createElement("div"),
          vus = G.map(g => Object.keys(g[1])[0]);
        let ici = null;
        sous.className = "sous-onglets";
        sous.id = "sous";
        nav.after(sous);
        const bouton = (e, t, la) =>
            `<button type="button" data-s="${e}"${la ? ' aria-current="page"' : ""}>${t}</button>`,
          poser = (el, h) => {
            if (el._h !== h) el.innerHTML = el._h = h;
          };
        for (const el of [nav, sous])
          el.addEventListener("click", e => {
            const b = e.target.closest("[data-s]");
            if (b) ouvre(b.dataset.s);
          });
        return e => {
          ici = pont.ici = e || ici;
          const i = G.findIndex(g => ici in g[1]);
          if (i >= 0) vus[i] = ici;
          poser(nav, G.map((g, j) => (g[2] && !g[2]() && j !== i ? "" : bouton(vus[j], g[0], j === i))).join(""));
          const E = i < 0 ? [] : Object.entries(G[i][1]);
          sous.hidden = E.length < 2;
          poser(sous, E.length < 2 ? "" : E.map(([k, t]) => bouton(k, t, k === ici)).join(""));
        };
      },
      /* Ce que Jarvis peut faire ici (agit : compte comme un geste de l'utilisateur) et ce qu'il peut seulement lire ou montrer. */
      offrir(agit, montre = {}) {
        const B = { debut, ...montre };
        for (const k in agit)
          B[k] = (...a) => {
            geste = true;
            return agit[k](...a);
          };
        J.pret(app, B, window);
      }
    };
    habiller();
    addEventListener("DOMContentLoaded", habiller);
    /* L'onglet ouvert reste visible, même quand la rangée déborde de l'écran. */
    addEventListener("DOMContentLoaded", () =>
      document.querySelectorAll(".onglets,.sous-onglets").forEach(n => {
        // celles de l'appli et la seconde rangée
        const cadrer = () => {
          const a = n.querySelector(".on,.active,[aria-current]"),
            x = a && a.offsetLeft - n.offsetLeft;
          if (a && (x < n.scrollLeft + 24 || x + a.offsetWidth > n.scrollLeft + n.clientWidth - 24))
            n.scrollLeft = x - (n.clientWidth - a.offsetWidth) / 2;
        };
        new MutationObserver(cadrer).observe(n, {
          subtree: true,
          childList: true,
          attributeFilter: ["class", "aria-current"]
        });
        addEventListener("resize", cadrer);
        cadrer();
      })
    );
    /* Un lien vers le menu Réglages : data-reglages="section" */
    addEventListener("click", e => {
      const b = e.target.closest?.("[data-reglages]");
      if (b) J.reglages(b.dataset.reglages);
    });
  }
}
