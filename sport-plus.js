"use strict";
/* Sport, ce qui vient de Forge : programme sur mesure, bibliothèque d'exercices, chronos guidés, forme du jour, mesures, muscles, nutrition.
   Le moteur est dans forge.js. Ici, les écrans et le lien avec les données de Sport (S). Chargé avant le script de l'appli, qui appelle Plus. */
const Plus = (() => {
  const G = FORGE,
    { EXOS, MUSCLES, nb, signe, borne } = G,
    el = id => document.getElementById(id);
  const ui = { F: null, etape: 0, q: "", m: "", dispo: false, n: 40, mes: "taille", dMes: "", recul: 0, sem: 0 };
  const pl = (n, m, p = m + "s") => nb(n, 0) + " " + (Math.abs(n) >= 2 ? p : m),
    pad = n => String(n).padStart(2, "0");
  const duree = s => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? " " + pad(s % 60) : ""}` : s + " s");
  const mn = s => {
    s = Math.max(0, Math.round(s));
    return s >= 3600
      ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
      : `${Math.floor(s / 60)}:${pad(s % 60)}`;
  };
  const nombre = x => {
    const v = parseFloat(String(x ?? "").replace(",", "."));
    return isFinite(v) ? v : null;
  };
  const sans = s =>
      String(s)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    min1 = s => s.charAt(0).toLowerCase() + s.slice(1);
  const puce = (a, t, on) =>
    `<button type="button" class="pastille${on ? " on" : ""}" aria-pressed="${!!on}" data-a="${esc(a)}">${esc(t)}</button>`;
  const optc = (a, n, s, on) =>
    `<button type="button" class="optc${on ? " on" : ""}" aria-pressed="${!!on}" data-a="${esc(a)}"><b>${esc(n)}</b><small>${esc(s)}</small></button>`;
  const tuile = (v, n, s = "") =>
    `<div class="stat"><b class="v">${v}</b><span class="c">${n}</span>${s ? `<small class="dim">${s}</small>` : ""}</div>`;
  const source = k => {
    const s = G.SOURCES[k];
    return `<a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0].split(". ")[0])}</a>`;
  };
  const jauge = (p, c = "") =>
    `<span class="bar"><i style="width:${Math.round(borne(p, 0, 1) * 100)}%;${c ? "background:" + c : ""}"></i></span>`;
  function fenetre(titre, html) {
    const m = el("modal");
    m.innerHTML = `<h2>${esc(titre)}</h2>${html}`;
    el("modal-bg").classList.add("show");
    m.scrollTop = 0;
  }
  const deIso = d => new Date(d + "T12:00:00"),
    jourDit = d => deIso(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const occupe = () => {
    if (!S.active) return false;
    toast("Une séance est en cours. Termine-la ou abandonne-la d'abord.");
    return true;
  };

  /* ---------- Toi ---------- */
  const profil = () => S.profil || {},
    age = () => (profil().an ? new Date().getFullYear() - profil().an : plan()?.params.age || null);
  const aPesee = () => (S.bodyLog || []).length > 0;
  function noterPoids(kg, d = todayStr()) {
    S.bodyLog ||= [];
    const e = S.bodyLog.find(x => x.date === d);
    if (e) {
      e.kg = r1(kg);
      delete e.s;
    } else S.bodyLog.push({ date: d, kg: r1(kg) });
    S.bodyLog.sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  /* ---------- Le programme sur mesure ----------
     S.plan : { params, nom, semaines, cibles, alertes, le }. Ses séances sont des séances de Sport comme les autres (prog « mesure »),
     avec en plus, au besoin : jour, lieu, chauffe, cardio, circuit, mob. */
  const plan = () =>
    S.plan && Array.isArray(S.plan.semaines) && S.plan.semaines.length && S.plan.params ? S.plan : null;
  const surMesure = () => curProg() === "mesure" && !!plan(),
    nSem = () => (surMesure() ? plan().semaines.length : 12),
    estMesure = s => s?.prog === "mesure" && !!plan();
  const semaine = (w = progInfo().week) => (plan() ? plan().semaines[borne(w, 1, plan().semaines.length) - 1] : null),
    legere = s => s.phase === "Allégée" || s.phase === "Bilan";
  const seances = () => (surMesure() ? S.sessions : S.progSets?.mesure || []).filter(s => s.prog === "mesure");
  const rirSem = (e, sem) => (e.rir == null || !EXOS[e.ref] ? null : G.rirDe({ e: e.ref, rir: e.rir }, sem));
  const rirDit = (e, sem) => {
    const r = rirSem(e, sem);
    return r != null && e.intensity === "RIR " + e.rir ? "RIR " + r : e.intensity;
  };
  const nSeries = (e, sem) => G.seriesDe({ s: e.defSets || 3 }, sem);
  const cibleSem = (e, sem = semaine()) =>
    nSeries(e, sem) + " × " + String(e.target || "").replace(/^\s*\d+\s*[×x]\s*/, "");
  function bloc(w) {
    const p = plan(),
      N = p.semaines.length;
    if (w > N)
      return {
        n: "Bloc terminé",
        rir: "—",
        deload: false,
        tip: "Pèse-toi, reprends tes mesures, puis crée la suite dans Séances, Sur mesure."
      };
    const s = p.semaines[Math.max(1, w) - 1],
      R = seances()
        .flatMap(x => x.exos)
        .map(e => rirSem(e, s))
        .filter(x => x != null),
      a = Math.min(...R),
      b = Math.max(...R);
    return { n: s.phase, rir: !R.length ? "—" : a === b ? String(a) : a + " à " + b, deload: legere(s), tip: s.txt };
  }
  const sousTitre = () => {
    const p = plan();
    return p
      ? `${pl(p.params.jours.length, "séance")} par semaine · ${p.semaines.length} semaines · ${min1(G.OBJECTIFS[p.params.objectif]?.[0] || "")}`
      : "à créer dans Séances, Sur mesure";
  };

  /* Un exercice de la bibliothèque devient un exercice de Sport. */
  const ZONE = {
    pec: "pecs",
    dos: "dos",
    epa: "epaules",
    bic: "biceps",
    tri: "triceps",
    qua: "quadris",
    isc: "ischios",
    fes: "ischios",
    mol: "mollets",
    abd: "abdos"
  };
  function zonesDe(e) {
    const z = {};
    e.s.forEach(m => {
      if (ZONE[m]) z[ZONE[m]] = 1;
    });
    e.p.forEach(m => {
      if (ZONE[m]) z[ZONE[m]] = 2;
      else if (m === "lom") z.dos ||= 1;
    });
    return z;
  }
  /* Le poids du corps entier ne compte dans le volume que si l'exercice le porte vraiment, comme Sport le fait déjà pour les tractions et les pompes. */
  const PLEIN = new Set(["pousseeH", "pousseeV", "tirageV", "tirageH", "skillTir", "skillPou"]),
    AIDE = new Set(["trace", "pompesm", "pompesg", "pompesi", "scap"]);
  const reposDit = s => (s < 100 ? s + '"' : Math.floor(s / 60) + "'" + (s % 60 ? pad(s % 60) : "")),
    cible = (e, x) =>
      `${x.s} × ${x.t ? x.t + " s" : x.r[0] === x.r[1] ? x.r[0] : x.r[0] + "-" + x.r[1]}${e.uni ? " par côté" : ""}`;
  function versExo(x, P, lieu) {
    const e = EXOS[x.e],
      pdc = !e.charge && !e.temps;
    return {
      id: uid(),
      name: e.n,
      ref: e.id,
      target: cible(e, x),
      rest: reposDit(x.repos || 60),
      intensity: x.t ? "position tenue" : "RIR " + x.rir,
      variant: null,
      zones: zonesDe(e),
      defSets: x.s,
      role: x.role,
      ...(x.t ? {} : { rir: x.rir }),
      bw: pdc,
      ...((pdc && !(PLEIN.has(e.f) || ["dipsb", "pompess"].includes(e.id))) || AIDE.has(e.id) ? { nv: true } : {}),
      el: e.charge && G.outil(e, P, lieu).includes("elastique"),
      tps: e.temps,
      ...(x.ss ? { ss: true } : {})
    };
  }
  const COUL = { fb: "#EF854B", haut: "#8FA7FF", bas: "#7FC8A0", hiit: "#F58A8A", cardio: "#7FC8CE", mob: "#B9A8FF" };
  function versSeances(g) {
    const vus = {};
    return g.seances
      .map(s => {
        const n = (vus[s.nom] = (vus[s.nom] || 0) + 1),
          x = {
            id: uid(),
            prog: "mesure",
            name: s.nom + (n > 1 ? " " + n : ""),
            loc: s.lieu === "salle" ? "salle" : "bureau",
            lieu: s.lieu,
            jour: s.jour,
            min: s.min,
            color: COUL[s.zone] || "#EF854B",
            note: s.note || "",
            exos: s.exos.map(e => versExo(e, g.params, s.lieu))
          };
        if (s.chauffe?.length)
          Object.assign(x, {
            chauffe: s.chauffe.filter(e => G.possible(EXOS[e], g.params, s.lieu)),
            chauffeMin: s.chauffeMin
          });
        for (const k of ["cardio", "circuit", "mob", "mobTours"]) if (s[k]) x[k] = s[k];
        const dit = blocs(x).map(j => blocDit(x, j));
        if (dit.length) x.dit = dit;
        return x;
      })
      .sort((a, b) => a.jour - b.jour);
  }
  /* Les noms des trois programmes de Sport, reliés à la bibliothèque : fiche, remplacement et dernière performance s'y retrouvent. */
  const ALIAS = [
    [/^arrache debout/, "arrd"],
    [/^epaule debout/, "epd"],
    [/militaire unilateral/, "dmkb"],
    [/militaire (?:aux )?halteres/, "dmh"],
    [/militaire debout/, "dm"],
    [/incline halteres|halteres incline/, "dcih"],
    [/couche halteres/, "dch"],
    [/developpe au sol/, "dcsol"],
    [/^rowing barre/, "row"],
    [/^rowing unilateral/, "rowh"],
    [/^rowing elastique/, "rowelas"],
    [/^rowing poitrine/, "rowb"],
    [/triceps corde/, "trip"],
    [/triceps au-dessus/, "trin"],
    [/releve de jambes suspendu/, "jambesr"],
    [/squat gobelet/, "sqgob"],
    [/^squat barre/, "sqbarre"],
    [/^presse a cuisses/, "presse"],
    [/leg curl elastique/, "legel"],
    [/^leg curl/, "legcurl"],
    [/^leg extension$/, "legext"],
    [/^mollets debout/, "mold"],
    [/^crunch cable/, "crunchp"],
    [/^tractions lestees/, "tracl"],
    [/^tractions/, "trac"],
    [/^tirage vertical elastique/, "tirelas"],
    [/^tirage vertical/, "tirv"],
    [/^sdt roumain unilateral/, "sdtu"],
    [/^souleve de terre roumain/, "sdtr"],
    [/^roulette abdos/, "roue"],
    [/^fente bulgare/, "fbulg"],
    [/^pont fessier haltere/, "hiph"],
    [/^dead bug/, "deadb"],
    [/^hip thrust/, "hipb"],
    [/^pec deck/, "pecd"]
  ];
  const NOMS = new Map(Object.values(EXOS).map(e => [sans(e.n), e.id])),
    parNom = new Map();
  function refDe(e) {
    if (e?.ref && EXOS[e.ref]) return e.ref;
    const n = sans(e?.name || "").trim();
    if (!parNom.has(n))
      parNom.set(n, /superset|\+/.test(n) ? null : NOMS.get(n) || ALIAS.find(a => a[0].test(n))?.[1] || null);
    return parNom.get(n);
  }
  const params0 = () => ({
    sexe: profil().sexe || "x",
    age: age() || 35,
    taille: profil().taille || null,
    poids: currentBodyweight(),
    niveau: 1,
    objectif: "muscle",
    distance: 10,
    km: 0,
    jours: [{ j: 0, lieu: "maison" }],
    duree: 60,
    semaines: 8,
    matos: { maison: ["chaise", "halteres", "elastique"], salle: G.DEFAUT_MATOS.salle, ext: G.DEFAUT_MATOS.ext },
    limites: [],
    priorites: [],
    decoupe: "auto",
    moyen: "auto",
    supersets: false,
    sansSaut: false,
    situation: "",
    alerte: false,
    accord: false
  });
  const params = () => {
      const P = params0(),
        p = plan();
      return p ? { ...P, ...p.params, matos: { ...P.matos, ...p.params.matos } } : P;
    },
    lieuDe = s => s?.lieu || (s?.loc === "salle" ? "salle" : "maison");

  /* ---------- Une séance se prépare : semaine en cours, chauffe, blocs guidés ---------- */
  const chauffe = s =>
    !s.chauffe
      ? null
      : {
          dur: s.chauffeMin + " min",
          items: [
            ...s.chauffe.map(e => EXOS[e].n + " : " + min1(EXOS[e].c)),
            ...(s.exos.length
              ? [
                  `Deux séries légères du premier exercice (${min1(s.exos[0].name)}), de plus en plus lourdes, sans fatigue`
                ]
              : [])
          ].map(t => ({ t, done: false }))
        };
  function blocs(s, moins = 0) {
    const R = [],
      sem = semaine(),
      P = params(),
      a = age();
    if (s.circuit) {
      const c = s.circuit,
        T = Math.max(1, c.tours - (moins ? 1 : 0)),
        E = [];
      for (let t = 1; t <= T; t++)
        c.exos.forEach((e, i) => {
          const fin = i === c.exos.length - 1;
          E.push({ n: EXOS[e].n, s: c.on, z: "soutenu", e, c: `Tour ${t} sur ${T}` });
          if (!(fin && t === T))
            E.push({ n: fin ? "Repos entre les tours" : "Repos", s: fin ? c.repos : c.off, z: "repos" });
        });
      R.push({ genre: "circuit", nom: "Circuit", E });
    }
    if (s.mob) {
      const E = [];
      for (let t = 1; t <= (s.mobTours || 1); t++)
        for (const x of s.mob) {
          const e = EXOS[x.e];
          E.push({ n: "Place-toi : " + min1(e.n), s: 10, z: "repos", e: x.e });
          (e.uni ? ["Premier côté", "Deuxième côté"] : [""]).forEach(c =>
            E.push({ n: e.n, s: x.t, z: "leger", e: x.e, c })
          );
        }
      R.push({ genre: "mob", nom: "Mobilité", E });
    }
    if (s.cardio)
      R.push({
        genre: "cardio",
        nom: G.MOYENS[s.cardio.moyen],
        moyen: s.cardio.moyen,
        E: G.etapes(s.cardio, sem?.n || 1, plan()?.semaines.length || 1, P.niveau).map(e => ({
          ...e,
          ...(a ? { b: G.zoneBpm(e.z, a) } : {})
        }))
      });
    return R.map(x => ({ ...x, i: 0 }));
  }
  const totalS = j => j.E.reduce((a, e) => a + e.s, 0),
    faitS = (j, z) => j.E.reduce((a, e) => a + (!z || e.z === z ? Math.min(e.s, e.f || 0) : 0), 0);
  const xpBloc = j => Math.round(faitS(j) / 30),
    xpPrevu = s => blocs(s).reduce((a, j) => a + Math.round(totalS(j) / 30), 0); // 2 XP par minute guidée
  const plein = j => faitS(j) >= totalS(j) / 2; // un bloc compte comme complet à la moitié, comme un exercice
  const part = j => (j.fait ? 1 : Math.min(1, faitS(j) / totalS(j)));
  const cardioDe = J =>
    Math.round(
      J.reduce(
        (a, j) =>
          a +
          (j.genre === "cardio"
            ? faitS(j, "modere") + faitS(j, "soutenu") * 2
            : j.genre === "circuit"
              ? faitS(j) * 1.5
              : 0),
        0
      ) / 60
    );
  const blocDit = (s, j) =>
    j.genre === "cardio"
      ? `${j.nom}, ${Math.round(totalS(j) / 60)} min`
      : j.genre === "circuit"
        ? `Circuit : ${pl(s.circuit.tours, "tour")} de ${s.circuit.exos.length} mouvements`
        : `Mobilité : ${pl(s.mob.length, "posture")}, ${Math.round(totalS(j) / 60)} min`;
  /* Fractionné : « 6 fois : vite 2 min puis récupération 1 min », plutôt que douze lignes. */
  function regrouper(E) {
    const R = [];
    for (let i = 0; i < E.length;) {
      let k = 1;
      const p = E[i + 1];
      if (p) while (E[i + 2 * k]?.n === E[i].n && E[i + 2 * k].s === E[i].s && E[i + 2 * k - 1].n === p.n) k++;
      if (k > 1) {
        R.push({ k, L: [E[i], p] });
        i += E[i + 2 * k - 1]?.n === p.n ? 2 * k : 2 * k - 1;
      } else {
        R.push({ k: 1, L: [E[i]] });
        i++;
      }
    }
    return R;
  }
  const blocsHTML = s =>
    blocs(s)
      .map(
        j =>
          `<div class="exoline bl"><span class="xn">${esc(blocDit(s, j))}</span><span class="xt">${
            j.genre === "cardio"
              ? regrouper(j.E)
                  .map(
                    b =>
                      (b.k > 1 ? b.k + " fois " : "") +
                      b.L.map((e, i) => `${esc(b.k > 1 || i ? min1(e.n) : e.n)} ${duree(e.s)}`).join(" puis ")
                  )
                  .join(" · ")
              : (j.genre === "circuit" ? s.circuit.exos : s.mob.map(x => x.e)).map(e => esc(EXOS[e].n)).join(" · ")
          }</span></div>`
      )
      .join("");

  /* ---------- Forme du jour ---------- */
  const forme = () => S.forme?.[todayStr()] || null,
    nuit = () => {
      try {
        return pont.sommeil?.() ?? null;
      } catch {
        return null;
      }
    };
  function verdict() {
    const f = forme();
    if (!f) return null;
    const som = f.som ?? nuit();
    let n = 0;
    if (som != null) n += som < 5 ? 2 : som < 6 ? 1 : 0;
    if (f.ene) n += f.ene <= 1 ? 2 : f.ene === 2 ? 1 : 0;
    if (f.cou) n += f.cou >= 5 ? 2 : f.cou === 4 ? 1 : 0;
    return n === 0
      ? { n: 0, c: "ok", t: "Feu vert", txt: "Séance comme prévu." }
      : n <= 2
        ? {
            n: 1,
            c: "alerte",
            t: "Feu orange",
            txt: "Fatigue notée : la séance s'ouvrira avec une série de moins par exercice."
          }
        : {
            n: 2,
            c: "ko",
            t: "Feu rouge",
            txt: "Grosse fatigue : mobilité, marche ou repos feront mieux qu'une séance dure."
          };
  }
  function noterForme(k, v) {
    S.forme ||= {};
    const d = todayStr(),
      f = { ...S.forme[d] };
    if (f[k] === v) delete f[k];
    else f[k] = v;
    if (Object.keys(f).length) S.forme[d] = f;
    else delete S.forme[d];
    const L = Object.keys(S.forme).sort();
    L.slice(0, -60).forEach(x => delete S.forme[x]);
    sfx("click");
    save();
    rendreForme();
  }
  function rendreForme() {
    const h = el("d-forme");
    if (!h) return;
    const f = forme() || {},
      v = verdict(),
      n = nuit(),
      som = f.som ?? n,
      cinq = k =>
        `<div class="cinq">${[1, 2, 3, 4, 5].map(x => `<button type="button" class="pastille${f[k] === x ? " on" : ""}" aria-pressed="${f[k] === x}" data-a="forme:${k}:${x}">${x}</button>`).join("")}</div>`;
    h.innerHTML = `<div class="tete"><h3>Forme du jour</h3>${v ? `<span class="feu" style="color:var(--${v.c})">${v.t}</span>` : ""}</div><div class="forme"><span>Sommeil</span><div class="pas"><button type="button" class="icobtn" data-a="nuit:-0.5" aria-label="Moins de sommeil">−</button><b>${som != null ? nb(som) + " h" : "–"}</b><button type="button" class="icobtn" data-a="nuit:0.5" aria-label="Plus de sommeil">+</button></div><span>Énergie</span>${cinq("ene")}<span>Courbatures</span>${cinq("cou")}</div><p class="dim">${v ? v.txt : "1 : très peu. 5 : beaucoup. Le feu adapte la séance du jour."}${f.som == null && n != null ? " Sommeil repris de Journée." : ""}</p>`;
  }
  /* Avant de lancer : le feu décide, et le rouge demande. */
  function selonForme(s, variante) {
    const v = verdict();
    if (!v?.n) return launchRaid(s, variante);
    if (v.n === 1) {
      launchRaid(s, variante, 1);
      return toast("Feu orange : une série de moins par exercice.");
    }
    fenetre(
      "Grosse fatigue notée",
      `<p class="muted">Le feu est rouge aujourd'hui. Que veux-tu faire ?</p><div class="pileb"><button type="button" class="btn go" id="fr-mob">Mobilité, 20 minutes</button><button type="button" class="btn ghost" id="fr-moins">La séance, allégée</button><button type="button" class="btn ghost" id="fr-tout">La séance prévue</button></div>`
    );
    el("fr-mob").onclick = () => {
      closeModal();
      mobilite();
    };
    el("fr-moins").onclick = () => {
      closeModal();
      launchRaid(s, variante, 1);
    };
    el("fr-tout").onclick = () => {
      closeModal();
      launchRaid(s, variante);
    };
  }
  /* Vingt minutes de mobilité guidée, hors programme. */
  function mobilite(min = 20) {
    if (occupe()) return showScreen("train");
    const P = params(),
      lieu = P.jours[0]?.lieu || "maison",
      g = G.creer({
        ...P,
        objectif: "mobilite",
        jours: [{ j: 0, lieu }],
        duree: min,
        niveau: Math.min(P.niveau, 1),
        age: borne(P.age, 12, 95),
        decoupe: "auto",
        accord: true,
        situation: "",
        graine: Math.floor(Math.random() * 1e9)
      });
    if (g.erreurs) return toast(g.erreurs[0]);
    launchRaid(
      {
        name: "Mobilité",
        color: COUL.mob,
        loc: lieu === "salle" ? "salle" : "bureau",
        exos: [],
        mob: g.seances[0].mob,
        mobTours: g.seances[0].mobTours,
        horsProg: true
      },
      null
    );
  }

  /* ---------- Pendant la séance ---------- */
  const pas = () => +S.pas || 2.5,
    nbk = x => String(Math.round(x * 100) / 100);
  /* Les haltères de la maison : un seul à 20 kg, ou deux à 14 kg (charge notée par haltère). null : pas de limite connue. */
  const HALTERES = { un: 20, deux: 14 };
  function maxHaltere(e) {
    if (S.active?.loc !== "bureau" || S.active.mesure || exEL(e) || exBW(e)) return null;
    const n = sans(e.name);
    if (/barre|poulie|machine|presse/.test(n)) return null;
    return !/unilateral|un haltere|espagnol/.test(n) && /halteres|superset|curl|elevation|oiseau/.test(n)
      ? HALTERES.deux
      : HALTERES.un;
  }
  /* La suite logique de la dernière fois : des répétitions d'abord, de la charge ensuite. */
  function proposer(e, leger) {
    const lp = lastExoPerf(e.name);
    if (!lp?.sets.length || exTech(e)) return null;
    const n = e.sets.length,
      rep = f => Array.from({ length: n }, (_, i) => f(lp.sets[i] || lp.sets.at(-1)));
    if (e.tps) {
      const but = +(String(e.target).match(/(\d+)\s*s\b/)?.[1] || 30),
        t = Math.max(...lp.sets.map(s => +s.t || 0)),
        tenu = lp.sets.every(s => +s.t >= but);
      if (!t) return null;
      const v = tenu && !leger ? Math.min(120, Math.max(t, but) + 5) : but;
      return { dit: v + " s", sets: rep(() => ({ t: String(v) })) };
    }
    const m = String(e.target).match(/(\d+)\s*[-–]\s*(\d+)/),
      hi = topReps(e.target),
      lo = m ? +m[1] : hi,
      R = lp.sets.map(s => parseFloat(s.r));
    if (!hi || R.some(r => !isFinite(r))) return null;
    const plein = R.every(r => r >= hi) && !leger;
    if (exEL(e)) {
      const k = lp.sets.map(s => CRANS.indexOf(s.b)).filter(i => i >= 0);
      if (!k.length) return null;
      const i = Math.min(...k),
        b = CRANS[plein ? Math.min(i + 1, CRANS.length - 1) : i],
        monte = plein && i < CRANS.length - 1;
      return {
        dit: `${b} × ${monte || leger ? lo : Math.min(R[0] + 1, plein ? R[0] + 1 : hi)}`,
        sets: rep(s => ({ b, r: String(monte || leger ? lo : plein ? +s.r + 1 : Math.min(+s.r + 1, hi)) }))
      };
    }
    const w = Math.max(0, ...lp.sets.map(s => parseFloat(s.w) || 0));
    if (!w && !exBW(e)) return null;
    const max = maxHaltere(e),
      auMax = max && w >= max; // plus rien à ajouter : une répétition de plus
    const sets = plein
      ? w
        ? auMax
          ? rep(s => ({ w: String(s.w), r: String(+s.r + 1) }))
          : rep(() => ({ w: nbk(Math.min(w + pas(), max || Infinity)), r: String(lo) }))
        : rep(s => ({ w: "", r: String(+s.r + 1) }))
      : rep(s => ({
          w: s.w === "" || s.w == null ? "" : String(s.w),
          r: String(leger ? lo : borne(+s.r + 1, lo, hi))
        }));
    return {
      dit: (sets[0].w ? sets[0].w.replace(".", ",") + " kg × " : "") + sets[0].r + (sets[0].w ? "" : " reps"),
      sets
    };
  }
  const aRemplir = (e, leger) =>
    e.sets.length && e.sets.every(s => !s.done && !s.r && !s.t && !s.w) ? proposer(e, leger) : null;
  function remplir(ei) {
    const e = S.active?.exos[ei],
      p = e && proposer(e, S.active.deload || S.active.moins);
    if (!p) return;
    e.sets.forEach((s, i) => {
      if (!s.done) Object.assign(s, p.sets[i]);
    });
    sfx("tick");
    save();
    renderTrain();
  }
  const dun = e => e.sets.filter(s => s.done).length;
  /* Superset : après une série du premier, on enchaîne ; le repos vient après le second. */
  function enchaine(ei) {
    const e = S.active.exos[ei],
      x = S.active.exos[ei + 1];
    return e.ss && x && dun(x) < dun(e) && dun(x) < x.sets.length ? x.name : null;
  }
  function delie(L, i) {
    if (L[i - 1]) delete L[i - 1].ss;
  }
  function remplacer(ei) {
    const e = S.active?.exos[ei],
      ref = e && refDe(e);
    if (!ref) return;
    const P = params(),
      lieu = lieuDe(S.active),
      L = G.alternatives(ref, P, lieu, S.active.exos.map(refDe).filter(Boolean));
    if (!L.length) return toast("Aucune autre option avec ce matériel.");
    choisir(
      "Remplacer pour aujourd'hui",
      L,
      id => {
        const x = nouvel(id, lieu, e.sets.length);
        S.active.exos[ei] = { ...x, ...(e.ss ? { ss: true } : {}), rest: e.rest, sets: vides(x, e.sets.length) };
        closeModal();
        save();
        renderTrain();
      },
      "Du plus proche au plus éloigné. Ton programme ne change pas."
    );
  }
  const vides = (e, n) => Array.from({ length: n }, () => ({ w: "", r: "", ...(e.tps ? { t: "" } : {}), done: false }));
  const nouvel = (id, lieu, s = 3) => {
    const P = params();
    return versExo({ e: id, s, role: "i", ...G.schema(EXOS[id], "i", P) }, P, lieu);
  };

  /* Les chronos reposent sur l'heure, pas sur un décompte : ils restent justes si l'écran s'éteint. */
  const RAYON = 565.5,
    reste = j => (j.fin ? Math.max(0, (j.fin - Date.now()) / 1000) : (j.reste ?? j.E[j.i]?.s ?? 0));
  let iv = null,
    dernier = "";
  const bip = fort => {
    sfx(fort ? "alarm" : "tick");
    if (fort) vibrateAlarm();
  };
  function battre() {
    const a = S.active,
      vif = a && (a.tenue || a.jeux?.some(j => j.fin));
    if (vif && !iv) iv = setInterval(tic, 250);
    if (!vif && iv) {
      clearInterval(iv);
      iv = null;
    }
  }
  const pose = (id, t) => {
      const e = el(id);
      if (e && e.textContent !== t) e.textContent = t;
    },
    compte = (c, r) => {
      const k = c + Math.ceil(r);
      if (r > 0 && r <= 3 && k !== dernier) {
        dernier = k;
        bip();
      }
    };
  function tic() {
    const a = S.active;
    if (!a) return battre();
    const t = Date.now();
    if (a.tenue) {
      const r = (a.tenue.fin - t) / 1000;
      if (r <= 0) finTenue();
      else {
        pose("tenue-n", mn(Math.ceil(r)));
        compte("t", r);
      }
    }
    (a.jeux || []).forEach((j, k) => {
      if (!j.fin) return;
      let change = false;
      while (j.fin && j.fin <= t && !j.fait) {
        j.E[j.i].f = j.E[j.i].s;
        etape(j, j.i + 1, j.fin);
        change = true;
      }
      if (change) {
        bip(true);
        save();
        renderTrain();
      } else {
        const r = reste(j),
          e = j.E[j.i];
        pose("jeu-n-" + k, mn(Math.ceil(r)));
        el("jeu-c-" + k)?.setAttribute("stroke-dasharray", `${RAYON * (1 - r / e.s)} 566`);
        pose("jeu-t-" + k, mn(j.E.slice(j.i + 1).reduce((s, y) => s + y.s, 0) + r));
        compte("j" + k + "-" + j.i + "-", r);
      }
    });
  }
  function etape(j, i, depuis) {
    const court = !!j.fin;
    j.reste = null;
    if (i >= j.E.length) {
      j.fait = true;
      j.fin = null;
      return;
    }
    j.i = Math.max(0, i);
    j.fin = court ? (depuis || Date.now()) + j.E[j.i].s * 1000 : null;
  }
  function jeu(k, quoi) {
    const j = S.active?.jeux?.[k],
      e = j?.E[j.i];
    if (!j) return;
    unlockAudio();
    if (quoi === "zero") {
      j.i = 0;
      j.fait = false;
      j.fin = j.reste = null;
      j.E.forEach(x => delete x.f);
    } else if (quoi === "go") {
      S.active.jeux.forEach(x => {
        if (x !== j && x.fin) {
          x.reste = reste(x);
          x.fin = null;
        }
      });
      j.fin = Date.now() + reste(j) * 1000;
      j.reste = null;
      stopRest();
    } else if (quoi === "pause") {
      e.f = Math.max(e.f || 0, e.s - reste(j));
      j.reste = reste(j);
      j.fin = null;
    } else if (quoi === "fait") {
      if (j.fin) e.f = Math.max(e.f || 0, e.s - reste(j));
      j.E.forEach(x => (x.f = x.s));
      j.fait = true;
      j.fin = j.reste = null;
    } else {
      e.f = Math.max(e.f || 0, e.s - reste(j));
      etape(j, j.i + (quoi === "ap" ? 1 : -1));
    }
    sfx("click");
    save();
    renderTrain();
  }
  const DIT = { leger: "tu peux chanter", modere: "tu peux parler en phrases", soutenu: "quelques mots à la fois" };
  const jeuxHTML = () =>
    (S.active.jeux || [])
      .map((j, k) => {
        const e = j.E[j.i],
          b = (q, t, c = "ghost", d = "") =>
            `<button type="button" class="btn ${c}" data-a="jeu:${k}:${q}"${d}>${t}</button>`;
        if (j.fait || !e)
          return `<div class="exo jeu done"><div class="xhead"><span class="xname">${esc(j.nom)}</span><span class="tag" style="color:var(--ok)">Terminé</span><span class="xmeta">${Math.round(faitS(j) / 60)} min guidées, +${xpBloc(j)} XP</span></div>${b("zero", "Recommencer", "ghost sm")}</div>`;
        const r = reste(j),
          s = j.E[j.i + 1];
        return `<div class="exo jeu"><div class="xhead"><span class="xname">${esc(j.nom)}</span><span class="xmeta">Étape ${j.i + 1} sur ${j.E.length}, ${mn(totalS(j))} au total</span></div>
      <div class="cadran z-${e.z}"><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="90" class="fond"/><circle r="90" id="jeu-c-${k}" stroke-dasharray="${RAYON * (1 - r / e.s)} 566" transform="rotate(-90)"/></svg><div><b id="jeu-n-${k}" role="timer">${mn(Math.ceil(r))}</b><span>${esc(e.c || (e.b ? e.b.join(" à ") + " bpm" : ""))}</span></div></div>
      <p class="etape">${esc(e.n)}</p>${j.genre === "cardio" ? `<p class="dim">Repère : ${DIT[e.z]}.</p>` : e.e ? `<p class="dim">${esc(EXOS[e.e].c)}</p>` : ""}
      <div class="sacts">${b("av", "Avant", "ghost", j.i ? "" : " disabled")}${j.fin ? b("pause", "Pause", "go") : b("go", r < e.s || j.i ? "Reprendre" : "Commencer", "go")}${b("ap", "Après")}</div>
      <p class="dim">${s ? `Ensuite : ${esc(min1(s.n))}, ${duree(s.s)}. ` : "Dernière étape. "}<span id="jeu-t-${k}">${mn(j.E.slice(j.i + 1).reduce((a, y) => a + y.s, 0) + r)}</span> restantes.</p>${b("fait", "Marquer comme fait", "ghost sm")}</div>`;
      })
      .join("");
  /* Un exercice au temps : cinq secondes pour se placer, puis la tenue, un côté après l'autre s'il le faut. */
  function tenir(ei, si) {
    const a = S.active,
      e = a?.exos[ei],
      s = e?.sets[si];
    if (!s) return;
    unlockAudio();
    stopRest();
    if (!(parseFloat(s.t) > 0)) s.t = String(+(String(e.target).match(/(\d+)\s*s\b/)?.[1] || 30));
    a.tenue = { ei, si, prep: true, cote: 1, fin: Date.now() + 5000 };
    save();
    renderTrain();
  }
  function finTenue(arret) {
    const a = S.active,
      T = a?.tenue;
    if (!T) return;
    const e = a.exos[T.ei],
      s = e?.sets[T.si];
    if (!s || (arret && T.prep)) {
      a.tenue = null;
      save();
      return renderTrain();
    }
    if (T.prep) {
      T.prep = false;
      T.fin = Date.now() + s.t * 1000;
      bip(true);
      save();
      return renderTrain();
    }
    if (arret) s.t = String(Math.max(1, Math.round(s.t - (T.fin - Date.now()) / 1000)));
    else if (EXOS[refDe(e)]?.uni && T.cote === 1) {
      Object.assign(T, { cote: 2, prep: true, fin: Date.now() + 5000 });
      bip(true);
      save();
      return renderTrain();
    }
    a.tenue = null;
    if (!arret) bip(true);
    s.done = false;
    toggleSet(T.ei, T.si);
  }
  const tenueHTML = ei => {
    const T = S.active.tenue,
      e = S.active.exos[ei];
    return T?.ei !== ei
      ? ""
      : `<div class="tenue"><b id="tenue-n" role="timer">${mn(Math.ceil((T.fin - Date.now()) / 1000))}</b><span>${T.prep ? "Mets-toi en place" : EXOS[refDe(e)]?.uni ? (T.cote === 1 ? "Premier côté" : "Deuxième côté") : "Tiens"}</span><button type="button" class="btn ghost" onclick="Plus.finTenue(true)">${T.prep ? "Annuler" : "Arrêter ici"}</button></div>`;
  };

  /* ---------- Après la séance ---------- */
  const EFFORT = [
    "",
    "très facile",
    "facile",
    "facile",
    "modéré",
    "soutenu",
    "soutenu",
    "dur",
    "dur",
    "très dur",
    "maximal"
  ];
  const bilanHTML = h =>
    `<div class="bilan"><p class="dim">Effort ressenti, de 1 à 10 (facultatif)</p><div class="dix">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button type="button" class="pastille${h.rpe === n ? " on" : ""}" aria-pressed="${h.rpe === n}" data-a="rpe:${h.id}:${n}" title="${EFFORT[n]}">${n}</button>`).join("")}</div>${(h.blocs || []).some(b => b.genre === "cardio") ? `<label class="fld">Distance (km), facultatif<input type="text" inputmode="decimal" data-h="${h.id}:km" value="${h.km ? nb(h.km, 2) : ""}" autocomplete="off"></label>` : ""}<label class="fld">Note, facultatif<input type="text" data-h="${h.id}:note" maxlength="300" value="${esc(h.note || "")}" autocomplete="off"></label></div>`;
  const suiteDit = h =>
    [
      h.blocs?.map(b => `${b.nom} ${b.min} min`).join(" · "),
      h.km ? nb(h.km, 2) + " km" : "",
      h.cardio ? `cardio : ${h.cardio} min, en équivalent modéré` : "",
      h.rpe ? `effort ${h.rpe} sur 10` : "",
      h.moins ? "allégée d'une série par exercice" : ""
    ]
      .filter(Boolean)
      .join(" · ");

  /* ---------- Une activité hors séance : course, vélo, foot… ---------- */
  const GENRES = {
      course: "Course",
      marche: "Marche",
      velo: "Vélo",
      natation: "Natation",
      rameur: "Rameur",
      rando: "Randonnée",
      foot: "Sport collectif",
      raquette: "Sport de raquette",
      combat: "Sport de combat",
      escalade: "Escalade",
      yoga: "Yoga ou Pilates",
      danse: "Danse",
      autre: "Autre activité"
    },
    DOUX = ["marche", "yoga"];
  /* 2 XP par minute, dans la limite de deux heures. Compte dans l'XP et le cardio, pas comme une séance du programme. */
  function ajouterActivite({ genre, min, km, z, date, note }) {
    min = Math.round(+min);
    if (!(min > 0 && min <= 1440)) throw new Error("Il faut une durée en minutes.");
    const d = date || todayStr();
    if (d > todayStr()) throw new Error("La date ne peut pas être dans le futur.");
    z ||= genre === "yoga" ? "leger" : "modere";
    const h = {
      id: uid(),
      date: d,
      weekId: isoWeekId(deIso(d)),
      name: GENRES[genre] || GENRES.autre,
      variant: null,
      durationMin: min,
      sets: 0,
      volume: 0,
      xp: Math.min(min, 120) * 2,
      full: false,
      zones: {},
      detail: [],
      act: genre,
      cardio: z === "leger" ? 0 : z === "soutenu" ? min * 2 : min,
      ...(+km > 0 ? { km: Math.round(km * 100) / 100 } : {}),
      ...(note ? { note: String(note).slice(0, 300) } : {})
    };
    S.archive.push(h);
    S.archive.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    save();
    render();
    return h;
  }
  function activite() {
    fenetre(
      "Noter une activité",
      `<div class="exm"><label class="fld">Activité<select id="ac-g">${Object.entries(GENRES)
        .map(([k, n]) => `<option value="${k}">${n}</option>`)
        .join(
          ""
        )}</select></label><div class="duo"><label class="fld">Durée (min)<input id="ac-min" type="text" inputmode="numeric" autocomplete="off"></label><label class="fld">Distance (km)<input id="ac-km" type="text" inputmode="decimal" placeholder="Facultatif" autocomplete="off"></label></div><div class="duo"><label class="fld">Date<input id="ac-d" type="date" value="${todayStr()}" max="${todayStr()}"></label><label class="fld">Intensité<select id="ac-z"><option value="leger">Très facile</option><option value="modere" selected>Modérée</option><option value="soutenu">Soutenue</option></select></label></div><label class="fld">Note<input id="ac-n" type="text" maxlength="300" placeholder="Facultatif" autocomplete="off"></label><p class="dim">2 XP par minute, jusqu'à deux heures. Une activité ne remplace pas une séance de ton programme.</p></div><div class="exm-btns"><button type="button" class="btn ghost sm" onclick="closeModal()">Annuler</button><button type="button" class="btn sm" id="ac-ok">Enregistrer</button></div>`
    );
    el("ac-ok").onclick = () => {
      try {
        const h = ajouterActivite({
          genre: el("ac-g").value,
          min: nombre(el("ac-min").value),
          km: nombre(el("ac-km").value),
          z: el("ac-z").value,
          date: el("ac-d").value,
          note: el("ac-n").value.trim()
        });
        closeModal();
        sfx("quest");
        toast(`${h.name} notée : ${h.durationMin} min, +${h.xp} XP.`);
      } catch (e) {
        toast(e.message);
      }
    };
  }

  /* ---------- La bibliothèque ---------- */
  const matosDit = e =>
    !e.m
      ? "Sans matériel"
      : e.m
          .map(c =>
            c
              .map(x => G.MATOS[x] || "Mur")
              .join(" + ")
              .toLowerCase()
          )
          .slice(0, 3)
          .join(", ou ")
          .replace(/^./, c => c.toUpperCase());
  const ligneExo = (e, a) =>
    `<button type="button" class="lignex" data-a="${a}"><b>${esc(e.n)}</b><small>${e.p.map(m => MUSCLES[m]).join(", ")}. ${esc(matosDit(e))}</small></button>`;
  const lieux = () => [
    ...new Set(
      plan()
        ? plan().params.jours.map(j => j.lieu)
        : [curProg() === "salle" || curProg() === "hautbas" ? "salle" : "maison"]
    )
  ];
  function trouve(q, m, dispo) {
    const P = params(),
      L = lieux(),
      s = sans(q.trim());
    return Object.values(EXOS)
      .filter(
        e =>
          (!s || sans(e.n + " " + G.FAMILLES[e.f]).includes(s)) &&
          (!m || e.p.includes(m)) &&
          (!dispo || L.some(l => G.possible(e, P, l)))
      )
      .sort((a, b) => a.n.localeCompare(b.n, "fr"));
  }
  function listeExos() {
    const L = trouve(ui.q, ui.m, ui.dispo),
      h = el("x-list");
    if (!h) return;
    h.innerHTML = `<p class="dim">${pl(L.length, "exercice")}</p>${L.slice(0, ui.n)
      .map(e => ligneExo(e, "fiche:" + e.id))
      .join(
        ""
      )}${L.length > ui.n ? `<button type="button" class="btn ghost sm" data-a="plus">Afficher la suite (${L.length - ui.n})</button>` : ""}`;
  }
  function rendreExos() {
    const h = el("x-corps");
    if (!h) return;
    if (!h.firstChild)
      h.innerHTML = `<div class="panel"><h3>Bibliothèque</h3><div class="filtres"><input type="search" id="x-q" placeholder="Chercher un exercice" aria-label="Chercher un exercice" autocomplete="off"><select id="x-m" aria-label="Muscle"><option value="">Tous les muscles</option>${Object.entries(
        MUSCLES
      )
        .map(([k, n]) => `<option value="${k}">${n}</option>`)
        .join(
          ""
        )}</select><button type="button" class="pastille" id="x-d" data-a="dispo">Faisables avec mon matériel</button></div><div id="x-list"></div></div>`;
    el("x-d").classList.toggle("on", ui.dispo);
    el("x-d").setAttribute("aria-pressed", ui.dispo);
    listeExos();
  }
  function fiche(id, sid, eid) {
    const e = EXOS[id];
    if (!e) return;
    const V = Object.fromEntries([...e.s.map(m => [m, 0.45]), ...e.p.map(m => [m, 1])]),
      lp = lastExoPerf(e.n),
      s = sid && S.sessions.find(x => x.id === sid),
      libre = S.active;
    fenetre(
      e.n,
      `<div class="fichex"><p>${esc(e.c)}</p><dl><dt>Travaille</dt><dd>${e.p.map(m => MUSCLES[m]).join(", ")}${e.s.length ? `, puis ${e.s.map(m => MUSCLES[m].toLowerCase()).join(", ")}` : ""}</dd><dt>Matériel</dt><dd>${esc(matosDit(e))}</dd>${e.tags.length ? `<dt>Sollicite</dt><dd>${e.tags.map(t => G.LIMITES[t].toLowerCase()).join(", ")}</dd>` : ""}${lp ? `<dt>Dernière fois</dt><dd>${esc(fmtPastSets(lp.sets))}, le ${fmtDateShort(lp.date)}</dd>` : ""}</dl>${G.corps(V, "Muscles travaillés")}<p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.n + " musculation technique")}" target="_blank" rel="noopener">Chercher une démonstration sur YouTube</a></p></div>
      <div class="pileb">${s ? `<button type="button" class="btn" data-a="echanger:${sid}:${eid}">Remplacer dans cette séance</button>` : libre ? (libre.exos.some(x => refDe(x) === id) ? "" : `<button type="button" class="btn" data-a="enPlus:${id}">Ajouter à la séance en cours</button>`) : `<button type="button" class="btn" data-a="versSeance:${id}">Ajouter à une séance</button>`}<button type="button" class="btn ghost" onclick="closeModal()">Fermer</button></div>`
    );
  }
  /* Une liste d'exercices avec recherche, dans une fenêtre. */
  let auChoix = null;
  function choisir(titre, L, suite, aide = "") {
    auChoix = suite;
    fenetre(
      titre,
      `${aide ? `<p class="dim">${esc(aide)}</p>` : ""}${L.length > 14 ? `<input type="search" id="ch-q" placeholder="Chercher" aria-label="Chercher" autocomplete="off">` : ""}<div id="ch-l" class="choixl"></div><div class="exm-btns"><button type="button" class="btn ghost sm" onclick="closeModal()">Annuler</button></div>`
    );
    const voir = () => {
      const q = sans(el("ch-q")?.value || ""),
        M = L.filter(e => !q || sans(e.n + " " + e.p.map(m => MUSCLES[m]).join(" ")).includes(q));
      el("ch-l").innerHTML =
        M.slice(0, 40)
          .map(e => ligneExo(e, "choix:" + e.id))
          .join("") +
        (M.length > 40
          ? `<p class="dim">Et ${M.length - 40} autres : précise ta recherche.</p>`
          : M.length
            ? ""
            : `<p class="dim">Rien à ce nom.</p>`);
    };
    el("ch-q")?.addEventListener("input", voir);
    voir();
  }
  const pourSeance = lieu => {
    const P = params();
    return Object.values(EXOS)
      .filter(e => !/^(mob|condi|equilibre)/.test(e.f) && G.possible(e, P, lieu))
      .sort((a, b) => a.n.localeCompare(b.n, "fr"));
  };
  /* Depuis « Nouvel exercice » : le choisir dans la bibliothèque plutôt que tout remplir. */
  function depuisBiblio(sid) {
    const s = sid ? S.sessions.find(x => x.id === sid) : null,
      lieu = lieuDe(s || S.active);
    choisir(
      "Choisir un exercice",
      pourSeance(lieu),
      id => {
        const x = nouvel(id, lieu);
        if (s) s.exos.push(x);
        else if (S.active) S.active.exos.push({ ...x, sets: vides(x, 3) });
        closeModal();
        render();
        toast(EXOS[id].n + " ajouté.");
      },
      "Ceux que ton matériel permet."
    );
  }
  function echanger(sid, eid) {
    const s = S.sessions.find(x => x.id === sid),
      i = s?.exos.findIndex(x => x.id === eid),
      e = s?.exos[i],
      ref = e && refDe(e);
    if (!ref) return;
    const lieu = lieuDe(s),
      L = G.alternatives(ref, params(), lieu, s.exos.map(refDe).filter(Boolean));
    if (!L.length) return toast("Aucune autre option avec ce matériel.");
    choisir(
      "Remplacer " + min1(e.name),
      L,
      id => {
        const P = params(),
          x = versExo(
            { e: id, s: e.defSets || 3, role: e.role || "i", ...G.schema(EXOS[id], e.role || "i", P) },
            P,
            lieu
          );
        s.exos[i] = { ...x, id: e.id, variant: e.variant || null, ...(e.ss ? { ss: true } : {}) };
        closeModal();
        render();
        toast(`${EXOS[id].n} à la place.`);
      },
      "Du plus proche au plus éloigné."
    );
  }
  function versSeance(id) {
    const L = S.sessions;
    if (!L.length) return toast("Crée d'abord une séance.");
    fenetre(
      "Ajouter à quelle séance ?",
      `<div class="pileb">${L.map(s => `<button type="button" class="btn ghost" data-a="dans:${s.id}:${id}">${esc(s.name)}</button>`).join("")}<button type="button" class="btn ghost sm" onclick="closeModal()">Annuler</button></div>`
    );
  }

  /* ---------- Créer un programme ---------- */
  const ETAPES = ["Toi", "Objectif", "Lieu et matériel", "Semaine", "Santé"],
    lundiProchain = () => {
      const d = new Date();
      d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
      return todayStr(d);
    };
  function depart() {
    const p = profil(),
      c = plan()?.params,
      k = aPesee() ? currentBodyweight() : "",
      lieu = ["salle", "hautbas"].includes(curProg()) ? "salle" : "maison",
      M = params0().matos;
    const D = {
      sexe: p.sexe || "",
      age: p.an ? new Date().getFullYear() - p.an : "",
      taille: p.taille || "",
      poids: k,
      poids0: k,
      niveau: 1,
      situation: "",
      objectif: "muscle",
      distance: 10,
      km: "",
      priorites: [],
      lieux: [lieu],
      matos: { salle: [...M.salle], maison: [...M.maison], ext: [...M.ext] },
      jours: [0, 2, 4].map(j => ({ j, lieu })),
      duree: 60,
      semaines: 8,
      decoupe: "auto",
      moyen: "auto",
      supersets: false,
      limites: [],
      sansSaut: false,
      alerte: false,
      accord: false,
      quand: "jour",
      graine: Math.floor(Math.random() * 1e9)
    };
    if (c) {
      for (const x of [
        "niveau",
        "situation",
        "objectif",
        "distance",
        "priorites",
        "duree",
        "semaines",
        "decoupe",
        "moyen",
        "supersets",
        "limites",
        "sansSaut",
        "alerte"
      ])
        if (c[x] != null) D[x] = JSON.parse(JSON.stringify(c[x]));
      D.km = c.km || "";
      D.jours = JSON.parse(JSON.stringify(c.jours));
      D.lieux = [...new Set(c.jours.map(j => j.lieu))];
      D.matos = { ...D.matos, ...JSON.parse(JSON.stringify(c.matos)) };
      D.age ||= c.age || "";
      D.sexe ||= c.sexe || "";
      D.taille ||= c.taille || "";
    }
    return D;
  }
  const criteres = () => {
    const { quand, lieux, poids0, modif, ...P } = ui.F,
      d = ["f", "x"].includes(P.sexe);
    return {
      ...P,
      age: nombre(P.age),
      taille: nombre(P.taille),
      poids: nombre(P.poids),
      km: nombre(P.km) || 0,
      situation: d ? P.situation : "",
      jours: [...P.jours].sort((a, b) => a.j - b.j)
    };
  };
  function manques() {
    const F = ui.F,
      E = [],
      t = nombre(F.taille),
      k = nombre(F.poids);
    if (!F.sexe) E.push([0, "Choisis une réponse pour le sexe."]);
    if (!nombre(F.age)) E.push([0, "Indique ton âge."]);
    if (F.taille && !(t >= 120 && t <= 230)) E.push([0, "La taille se note en centimètres, entre 120 et 230."]);
    if (F.poids && !(k >= 30 && k <= 200)) E.push([0, "Le poids se note en kilos, entre 30 et 200."]);
    if (!E.length)
      for (const e of G.verifier(criteres()))
        E.push([/accouchement|signes/.test(e) ? 4 : /au moins un jour/.test(e) ? 3 : /IMC|perte/.test(e) ? 1 : 0, e]);
    return E;
  }
  const versZones = V => {
      const Z = {};
      for (const z in MUS) Z[z] = Math.max(...MUS[z].map(m => V[m] || 0));
      return Z;
    },
    MUS = {
      epaules: ["epa"],
      pecs: ["pec"],
      dos: ["dos"],
      biceps: ["bic"],
      triceps: ["tri"],
      abdos: ["abd"],
      quadris: ["qua"],
      ischios: ["isc", "fes"],
      mollets: ["mol"]
    };
  function apercu() {
    const F = ui.F,
      E = manques(),
      P = criteres(),
      bloque = E.filter(x => x[1] !== "Choisis une réponse pour le sexe." && x[1] !== "Indique ton âge.");
    if (bloque.length) return bloque.map(x => `<p class="note">${esc(x[1])}</p>`).join("");
    const g = G.creer({ ...P, age: P.age || 35, sexe: P.sexe || "x" });
    if (g.erreurs) return g.erreurs.map(t => `<p class="note">${esc(t)}</p>`).join("");
    return `<h3>Ta semaine</h3>${g.seances.map(s => `<div class="ligne2"><b>${G.JOURS[s.jour]}</b><span>${esc(s.nom)}<small>${s.min} min, ${s.exos.length ? pl(s.exos.length, "exercice") : s.cardio ? min1(G.MOYENS[s.cardio.moyen]) : s.circuit ? "circuit" : "mobilité"}${F.lieux.length > 1 ? ", " + G.LIEUX[s.lieu].toLowerCase() : ""}</small></span></div>`).join("")}${g.alertes.map(a => `<p class="note">${esc(a)}</p>`).join("")}`;
  }
  const bloc2 = (t, h, aide = "") =>
      `<fieldset class="bloc"><legend>${t}</legend>${h}${aide ? `<p class="dim">${aide}</p>` : ""}</fieldset>`,
    puces = h => `<div class="puces">${h}</div>`,
    coche = (k, t, aide) =>
      `<label class="cochex"><input type="checkbox" data-c="${k}" ${ui.F[k] ? "checked" : ""}><span><b>${t}</b>${aide ? `<small>${aide}</small>` : ""}</span></label>`;
  const PAS = [
    F =>
      bloc2(
        "Sexe",
        puces(
          [
            ["f", "Femme"],
            ["h", "Homme"],
            ["x", "Ne pas préciser"]
          ]
            .map(([v, t]) => puce("f:sexe:" + v, t, F.sexe === v))
            .join("")
        ),
        `Il sert aux calories et à la masse grasse. À programme égal, le muscle vient dans les mêmes proportions (${source("sexe20")}).`
      ) +
      `<div class="trio">${[
        ["age", "Âge", "ans", "numeric"],
        ["taille", "Taille", "cm", "decimal"],
        ["poids", "Poids", "kg", "decimal"]
      ]
        .map(
          ([k, t, u, m]) =>
            `<label class="fld">${t}<input type="text" inputmode="${m}" data-i="${k}" value="${esc(String(F[k]).replace(".", ","))}" placeholder="${u}" autocomplete="off"></label>`
        )
        .join("")}</div>` +
      bloc2(
        "Ton niveau",
        `<div class="optcs">${G.NIVEAUX.map(([n, s], i) => optc("f:niveau:" + i, n, s, F.niveau === i)).join("")}</div>`
      ) +
      (["f", "x"].includes(F.sexe)
        ? bloc2(
            "Ta situation",
            puces(
              [
                ["", "Aucune des deux"],
                ["enceinte", "Enceinte"],
                ["postpartum", "Accouchement récent"]
              ]
                .map(([v, t]) => puce("f:situation:" + v, t, F.situation === v))
                .join("")
            )
          )
        : ""),
    F =>
      bloc2(
        "Ton objectif principal",
        `<div class="optcs">${Object.entries(G.OBJECTIFS)
          .map(([k, [n, s]]) => optc("f:objectif:" + k, n, s, F.objectif === k))
          .join("")}</div>`
      ) +
      (F.objectif === "course"
        ? bloc2(
            "Distance visée",
            puces(
              Object.entries(G.DISTANCES)
                .map(([k, d]) => puce("f:distance:" + k, d[0], F.distance === +k))
                .join("")
            )
          )
        : "") +
      (["course", "hybride"].includes(F.objectif)
        ? `<label class="fld">Kilomètres courus par semaine en ce moment<input type="text" inputmode="decimal" data-i="km" value="${esc(F.km)}" placeholder="0" autocomplete="off"></label>`
        : "") +
      bloc2(
        "Des muscles à privilégier ? Deux au plus.",
        puces(
          Object.keys(G.PART)
            .map(m => puce("f:priorites:" + m, MUSCLES[m], F.priorites.includes(m)))
            .join("")
        )
      ),
    F =>
      bloc2(
        "Où t'entraînes-tu ?",
        puces(
          Object.entries(G.LIEUX)
            .map(([k, n]) => puce("f:lieux:" + k, n, F.lieux.includes(k)))
            .join("")
        ),
        "Plusieurs réponses possibles."
      ) +
      F.lieux
        .map(l =>
          bloc2(
            "Matériel : " + G.LIEUX[l].toLowerCase(),
            puces(
              G.MATOS_LIEU[l]
                .map(m =>
                  puce(`f:matos:${l}:${m}`, (l === "ext" && G.NOM_EXT[m]) || G.MATOS[m], F.matos[l].includes(m))
                )
                .join("")
            )
          )
        )
        .join("") +
      `<p class="dim">Rien de coché ? Le programme se fait au poids du corps.</p>`,
    F =>
      bloc2(
        "Tes jours",
        puces(
          G.JOURS.map((n, j) =>
            puce(
              "f:jour:" + j,
              n,
              F.jours.some(x => x.j === j)
            )
          ).join("")
        )
      ) +
      (F.lieux.length > 1 && F.jours.length
        ? `<div class="duo">${F.jours
            .slice()
            .sort((a, b) => a.j - b.j)
            .map(
              x =>
                `<label class="fld">${G.JOURS[x.j]}<select data-lj="${x.j}">${F.lieux.map(l => `<option value="${l}" ${x.lieu === l ? "selected" : ""}>${G.LIEUX[l]}</option>`).join("")}</select></label>`
            )
            .join("")}</div>`
        : "") +
      bloc2(
        "Temps par séance, en minutes",
        puces([15, 20, 30, 45, 60, 75, 90].map(x => puce("f:duree:" + x, String(x), F.duree === x)).join("")),
        "Échauffement compris."
      ) +
      bloc2(
        "Longueur du programme",
        puces([4, 6, 8, 12].map(x => puce("f:semaines:" + x, x + " semaines", F.semaines === x)).join(""))
      ) +
      `<div class="duo"><label class="fld">Commencer<select data-i="quand"><option value="jour" ${F.quand === "jour" ? "selected" : ""}>Aujourd'hui</option><option value="lundi" ${F.quand === "lundi" ? "selected" : ""}>Lundi prochain</option></select></label><label class="fld">Répartition<select data-i="decoupe">${Object.entries(
        G.DECOUPES
      )
        .map(([v, t]) => `<option value="${v}" ${F.decoupe === v ? "selected" : ""}>${t}</option>`)
        .join("")}</select></label></div><label class="fld">Cardio préféré<select data-i="moyen">${Object.entries(
        G.MOYENS
      )
        .map(([v, t]) => `<option value="${v}" ${F.moyen === v ? "selected" : ""}>${t}</option>`)
        .join("")}</select></label>` +
      coche("supersets", "Enchaîner deux exercices", "Des supersets sur les petits exercices, pour gagner du temps."),
    F =>
      bloc2(
        "Articulations à ménager",
        puces(
          Object.entries(G.LIMITES)
            .map(([k, n]) => puce("f:limites:" + k, n, F.limites.includes(k)))
            .join("")
        ),
        "Les exercices qui les sollicitent le plus sont écartés. C'est un filtre de prudence, pas un avis médical."
      ) +
      coche("sansSaut", "Sans saut ni impact", "Pour tes articulations ou pour tes voisins.") +
      coche(
        "alerte",
        "Un de ces signes me concerne",
        "Douleur à la poitrine, malaise ou essoufflement anormal à l'effort, maladie du cœur, tension élevée non suivie, sport déconseillé par un médecin."
      ) +
      (F.alerte || F.situation === "postpartum"
        ? coche(
            "accord",
            F.situation === "postpartum" && !F.alerte
              ? "Ma consultation postnatale est faite"
              : "Un médecin m'a donné son accord",
            ""
          )
        : "")
  ];
  function formulaire() {
    const F = (ui.F ||= depart()),
      e = ui.etape,
      fin = e === PAS.length - 1;
    return `<div class="panel creer"><div class="tete"><h3>${F.modif ? "Changer les critères" : "Un programme sur mesure"}</h3>${plan() ? `<button type="button" class="btn ghost sm" data-a="quitter">Fermer</button>` : ""}</div>${F.modif ? `<p class="dim">Les séances de ce programme seront refaites : tes retouches ne seront pas gardées.</p>` : plan() ? "" : `<p class="dim">Cinq étapes. Tes autres programmes, ton XP et ton historique ne bougent pas.</p>`}<div class="defile etapes">${ETAPES.map((t, i) => `<button type="button" class="pastille${i === e ? " on" : ""}" ${i === e ? 'aria-current="step"' : ""} data-a="etape:${i}">${t}</button>`).join("")}</div>${PAS[e](F)}<div class="sacts">${e ? `<button type="button" class="btn ghost" data-a="etape:${e - 1}">Retour</button>` : ""}<button type="button" class="btn go" data-a="${fin ? "creer" : "etape:" + (e + 1)}">${fin ? (F.modif ? "Mettre à jour" : "Créer mon programme") : "Continuer"}</button></div></div><div class="panel" id="m-apercu">${apercu()}</div>`;
  }
  /* Le programme en place : semaines, séries par muscle, raisons. */
  function vuePlan() {
    const p = plan(),
      on = surMesure(),
      w0 = progInfo().week,
      N = p.semaines.length,
      w = borne(ui.sem || (on ? w0 : 1), 1, N),
      s = p.semaines[w - 1],
      V = prevus(),
      C = versZones(p.cibles),
      futur = on && S.progStart > todayStr();
    return `<div class="panel"><div class="tete"><h3>${esc(p.nom)}</h3><span class="feu" style="color:var(--${on ? "ok" : "mut"})">${on ? "Actif" : "Rangé"}</span></div><p class="dim">${esc(sousTitre().replace(/^./, c => c.toUpperCase()))}. ${futur ? "Commence " + jourDit(S.progStart) + "." : on ? (w0 > N ? "Bloc terminé." : `Semaine ${w0} sur ${N}.`) : "Un autre programme est actif."}</p>
      <div class="defile sems">${p.semaines.map(x => `<button type="button" class="${legere(x) ? "leger" : ""}${on && x.n < w0 ? " passe" : ""}" ${x.n === w ? 'aria-current="true"' : ""} data-a="sem:${x.n}"><b>${x.n}</b><small>${x.phase}</small></button>`).join("")}</div><p>${esc(s.txt)}</p><div class="pileb">${on ? `<button type="button" class="btn go" onclick="showScreen('sessions')">Voir mes séances</button>` : `<button type="button" class="btn go" data-a="activer">Reprendre ce programme</button>`}<button type="button" class="btn ghost" data-a="modifier">Changer les critères</button><button type="button" class="btn ghost" data-a="autre">Autre version, mêmes critères</button></div></div>
      <div class="panel"><h3>Séries par muscle</h3>${carteZones(V, C)}<p class="dim">Prévu sur une semaine normale. Un muscle secondaire compte pour une demi-série.</p>${credit3()}</div>${p.alertes?.length ? `<div class="panel"><h3>À savoir</h3>${p.alertes.map(a => `<p class="note">${esc(a)}</p>`).join("")}</div>` : ""}
      <details class="panel ref"><summary>Pourquoi ces choix</summary><div class="rbody"><ul>${raisons()
        .map(([t, k]) => `<li>${esc(t)}${k ? ` <small>(${source(k)})</small>` : ""}</li>`)
        .join("")}</ul></div></details>`;
  }
  const raisons = () => {
    try {
      const P = plan().params,
        g = G.creer(P);
      return g.erreurs ? [] : G.pourquoi({ ...g, params: P });
    } catch {
      return [];
    }
  };
  function rendreMesure() {
    const h = el("m-corps");
    if (!h) return;
    const F = ui.F || !plan();
    h.innerHTML = F ? formulaire() : vuePlan();
    const c = h.querySelector(".sems [aria-current],.etapes [aria-current]");
    if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 60;
  }
  function poserPlan(g, P, debut) {
    pont.copie("avant le programme sur mesure");
    S.plan = { params: P, nom: g.nom, semaines: g.semaines, cibles: g.cibles, alertes: g.alertes, le: todayStr() };
    const L = versSeances({ ...g, params: P });
    if (curProg() === "mesure") S.sessions = L.concat(S.sessions.filter(s => s.prog !== "mesure"));
    else {
      (S.progSets ||= {}).mesure = L;
      switchProg("mesure");
    }
    if (debut) S.progStart = debut;
    ui.sem = 0;
  }
  function creer() {
    if (occupe()) return;
    const F = ui.F,
      E = manques();
    if (E.length) {
      ui.etape = E[0][0];
      rendreMesure();
      scrollTo(0, 0);
      return toast(E[0][1]);
    }
    const P = criteres(),
      g = G.creer(P);
    if (g.erreurs) return toast(g.erreurs[0]);
    S.profil = {
      ...profil(),
      sexe: P.sexe,
      an: new Date().getFullYear() - P.age,
      ...(P.taille ? { taille: P.taille } : {})
    };
    if (P.poids && P.poids !== nombre(F.poids0)) noterPoids(P.poids);
    P.accord = !!P.accord;
    poserPlan(g, P, F.modif ? null : F.quand === "lundi" ? lundiProchain() : todayStr());
    const modif = F.modif;
    ui.F = null;
    ui.etape = 0;
    sfx("quest");
    save();
    render();
    showScreen("sessions");
    toast(modif ? "Programme mis à jour." : "Programme créé : il est actif. Les autres restent dans Réglages.");
  }

  /* ---------- Muscles de la semaine ----------
     Une série compte 2 points de zone pour un muscle principal, 1 pour un secondaire : la moitié des points donne les séries. */
  const prevus = () => {
    const V = {};
    for (const s of seances())
      for (const e of s.exos) for (const z in e.zones || {}) V[z] = (V[z] || 0) + (e.zones[z] / 2) * (e.defSets || 3);
    return V;
  };
  const faits = wid => {
    const V = {};
    for (const h of S.archive) if (h.weekId === wid) for (const z in h.zones || {}) V[z] = (V[z] || 0) + h.zones[z] / 2;
    return V;
  };
  const ciblesZ = () => (surMesure() ? versZones(plan().cibles) : Object.fromEntries(ZONES.map(z => [z.id, 10])));
  /* ---------- Le corps pendant la séance ---------- */
  /* Par zone : [séries faites, séries prévues]. Un muscle secondaire compte pour une demi-série, comme dans le suivi de la semaine. */
  const zonesSeance = () => {
    const Z = {};
    for (const e of S.active?.exos || [])
      for (const z in e.zones || {}) {
        const k = e.zones[z] / 2,
          t = (Z[z] ??= [0, 0]);
        t[0] += k * e.sets.filter(okSet).length;
        t[1] += k * e.sets.length;
      }
    for (const z in Z) if (!Z[z][1]) delete Z[z];
    return Z;
  };
  const partsSeance = Z => Object.fromEntries(Object.entries(Z).flatMap(([z, [a, b]]) => (MUS[z] || []).map(m => [m, a / b])));
  /* Le petit corps de la barre : il reste en place d'un rendu à l'autre, pour que le muscle s'allume sous tes yeux. */
  function corpsSeance() {
    const h = el("t-corps");
    if (!h) return;
    const Z = zonesSeance(),
      V = partsSeance(Z),
      vu = Object.keys(Z).length > 0,
      d = G.en3d();
    h.hidden = !vu;
    el("t-livebar").classList.toggle("aveccorps", vu);
    if (!vu) return void (h.innerHTML = "");
    h.setAttribute("aria-label", "Muscles de la séance, voir le détail");
    if (!d) return void (h.innerHTML = G.corps(V, ""));
    const neuf = !h.querySelector(".vif");
    if (neuf) h.innerHTML = G.corps3d(V, "", true);
    for (const g of h.querySelectorAll("[data-m]")) {
      const p = V[g.dataset.m],
        o = p === undefined ? 0 : p ? +G.eclat(p) : 0.13, // prévu mais pas commencé : une lueur
        av = +g.dataset.o || 0;
      g.dataset.o = o;
      g.style.setProperty("--p", o);
      if (!neuf && p && o > av && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        g.animate?.([{ opacity: av }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.6 }, { opacity: o }], { duration: 1500, easing: "ease-out" });
    }
  }
  function detailCorps() {
    const Z = zonesSeance();
    fenetre(
      "Muscles de la séance",
      `<div class="fichex">${G.corps(partsSeance(Z), "Muscles de la séance")}<div class="vols">${ZONES.filter(z => Z[z.id])
        .map(z => `<div><span>${z.id === "ischios" ? "Ischios, fessiers" : z.label}</span>${jauge(Z[z.id][0] / Z[z.id][1])}<b>${nb(Z[z.id][0])}<small> / ${nb(Z[z.id][1])}</small></b></div>`)
        .join("")}</div><p class="dim">Séries validées sur séries prévues. Un muscle secondaire compte pour une demi-série.</p>${credit3()}<div class="pileb"><button type="button" class="btn" onclick="closeModal()">Revenir à la séance</button></div></div>`
    );
  }
  const credit3 = () =>
    document.documentElement.dataset.armure === "or"
      ? '<p class="credit3">Corps 3D d\'après BodyParts3D (DBCLS, CC BY-SA 2.1 JP) et Z-Anatomy (CC BY-SA 4.0).</p>'
      : "";
  const carteZones = (V, C) =>
    `${G.corps(Object.fromEntries(ZONES.flatMap(z => MUS[z.id].map(m => [m, (V[z.id] || 0) / (C[z.id] || 10)]))), "Muscles travaillés")}<div class="vols">${ZONES.map(z => `<div><span>${z.id === "ischios" ? "Ischios, fessiers" : z.label}</span>${jauge((V[z.id] || 0) / (C[z.id] || 10))}<b>${nb(V[z.id] || 0)}<small> / ${C[z.id] || 10}</small></b></div>`).join("")}</div>`;
  function rendreMuscles() {
    const h = el("u-corps");
    if (!h) return;
    const d = new Date();
    d.setDate(d.getDate() - 7 * ui.recul);
    const wid = isoWeekId(d),
      V = faits(wid),
      a = age(),
      but = a && a < 18 ? 420 : 150,
      mins = w => S.archive.filter(x => x.weekId === w).reduce((s, x) => s + (x.cardio || 0), 0),
      c = mins(wid);
    const S8 = Array.from({ length: 8 }, (_, i) => {
        const x = new Date();
        x.setDate(x.getDate() - 7 * (7 - i));
        const w = isoWeekId(x);
        return [w, mins(w)];
      }),
      M = Math.max(1, ...S8.map(x => x[1]));
    h.innerHTML = `<div class="panel"><div class="tete"><h3>${ui.recul ? "Semaine " + +wid.slice(6) : "Cette semaine"}</h3><div class="puces"><button type="button" class="icobtn" data-a="recul:1" aria-label="Semaine précédente">‹</button><button type="button" class="icobtn" data-a="recul:-1" aria-label="Semaine suivante" ${ui.recul ? "" : "disabled"}>›</button></div></div>${carteZones(V, ciblesZ())}<p class="dim">Séries validées, muscle par muscle. ${surMesure() ? "Les cibles viennent de ton programme." : `Repère : environ 10 séries par muscle et par semaine pour prendre du volume (${source("acsm26")}).`} Un muscle secondaire compte pour une demi-série.</p>${credit3()}</div>
      <div class="panel"><div class="tete"><h3>Cardio</h3><button type="button" class="btn ghost sm" data-a="activite">Noter une activité</button></div><div class="tete"><b>${nb(c, 0)} min</b><span class="dim">sur ${but}</span></div>${jauge(c / but)}${S8.some(x => x[1]) ? `<div class="bars">${S8.map(([w, v]) => `<div class="bc"><span class="bv">${v || ""}</span><i style="height:${v ? Math.max(4, Math.round((v / M) * 78)) : 0}%;background:var(--or)"></i></div>`).join("")}</div><div class="bw"><span>${S8[0][0].slice(5)}</span><span>${S8[7][0].slice(5)}</span></div>` : ""}<p class="dim">En minutes modérées : une minute soutenue compte double. L'OMS conseille 150 à 300 minutes par semaine aux adultes (${source("oms20")}).</p></div>`;
  }

  /* ---------- Mesures ---------- */
  const serie = k =>
      k === "taille"
        ? (S.waistLog || []).filter(x => x?.date && isFinite(x.cm)).map(x => ({ d: x.date, v: x.cm }))
        : (S.mesures || []).filter(x => x.m?.[k]).map(x => ({ d: x.date, v: x.m[k] })),
    derniere = k => serie(k).at(-1)?.v ?? null;
  function noterMesure(k, v, d) {
    if (k === "taille") {
      S.waistLog = (S.waistLog || []).filter(x => x.date !== d);
      if (v) S.waistLog.push({ date: d, cm: r1(v) });
      S.waistLog.sort((a, b) => (a.date < b.date ? -1 : 1));
      return;
    }
    S.mesures ||= [];
    let x = S.mesures.find(y => y.date === d);
    if (!x) {
      if (!v) return;
      S.mesures.push((x = { date: d, m: {} }));
    }
    if (v) x.m[k] = r1(v);
    else delete x.m[k];
    S.mesures = S.mesures.filter(y => Object.keys(y.m).length).sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  const manqueT = t =>
    `<p class="dim">${t} <button type="button" class="btn ghost sm" data-reglages="train">Compléter dans Réglages</button></p>`;
  function rendreCorps() {
    const h = el("c-mes");
    if (!h) return;
    const M = G.MESURES,
      der = Object.fromEntries(Object.keys(M).map(k => [k, derniere(k)])),
      k = ui.mes,
      m = M[k],
      L = serie(k),
      p = profil(),
      a = age(),
      tour = der.taille || der.ventre,
      ratio = tour && p.taille ? tour / p.taille : null,
      g = p.taille && a >= 18 ? G.masseGrasse(p.sexe, p.taille, der) : null,
      kg = aPesee() ? currentBodyweight() : null;
    h.innerHTML = `<div class="panel"><h3>Mensurations</h3><p class="dim">Touche un point, ou choisis dans la liste. Une fois toutes les deux à quatre semaines suffit.</p>${G.silhouetteMesures(der, k)}
      <div class="saisie"><label class="fld">Mesure<select id="me-k">${Object.entries(M)
        .map(([x, y]) => `<option value="${x}" ${x === k ? "selected" : ""}>${y[0]}</option>`)
        .join(
          ""
        )}</select></label><label class="fld">Centimètres<input id="me-v" type="text" inputmode="decimal" placeholder="${der[k] ? nb(der[k]) : "cm"}" autocomplete="off"></label><label class="fld">Date<input id="me-d" type="date" value="${ui.dMes || todayStr()}" max="${todayStr()}"></label><button type="button" class="btn" data-a="mesurer">Enregistrer</button></div>
      <p class="dim">${esc(m[6])}${k === "taille" && L.length ? " Garde le même endroit que d'habitude, pour comparer." : ""}</p>${L.length > 1 ? `<p>${m[0]} : ${signe(L.at(-1).v - L[0].v)} cm depuis le ${fmtDate(L[0].d)}.</p>` : ""}<div id="g-mes"></div>${
        L.length
          ? `<details class="vals"><summary>Toutes les valeurs (${L.length})</summary>${[...L]
              .reverse()
              .slice(0, 60)
              .map(
                x =>
                  `<div class="ligne2"><b>${fmtDate(x.d)}</b><span>${nb(x.v)} cm</span><button type="button" class="icobtn nu" data-a="oterMes:${k}:${x.d}" title="Supprimer">✕</button></div>`
              )
              .join("")}</details>`
          : ""
      }</div>
      <div class="panel"><h3>Ce que disent tes mesures</h3><div class="grille">${tuile(ratio ? nb(ratio, 2) : "–", "Tour de taille sur stature", ratio ? G.ratioDit(ratio) : "")}${tuile(g ? nb(g) + " %" : "–", "Masse grasse estimée", g ? "± 3,5 points environ" : p.sexe === "f" ? "Il faut cou, taille et hanches" : p.sexe === "h" ? "Il faut cou et ventre" : "")}${g && kg ? tuile(nb(kg * (1 - g / 100)) + " kg", "Masse maigre estimée") : ""}${kg && p.taille && a >= 18 ? tuile(nb(G.imc(kg, p.taille)), "IMC", "Ne sépare pas le muscle du gras") : ""}</div>${!p.taille || !p.sexe || !a ? manqueT("Ta taille, ton année de naissance et ton sexe servent à ces calculs.") : ""}<p class="dim">Repères : ${source("nice25")} pour le tour de taille, ${source(p.sexe === "f" ? "navyf" : "navyh")} pour la masse grasse. Regarde l'évolution plus que le chiffre.</p></div>`;
    if (L.length > 1) G.courbe(el("g-mes"), L, { h: 190, unite: "cm", marge: 1, titre: m[0] });
  }
  function mesurer() {
    const k = el("me-k").value,
      v = nombre(el("me-v").value),
      d = el("me-d").value || todayStr();
    if (!(v >= 15 && v <= 250)) return toast("Note une valeur en centimètres.");
    if (d > todayStr()) return toast("La date ne peut pas être dans le futur.");
    noterMesure(k, v, d);
    sfx("tick");
    save();
    renderBody();
    rendreCorps();
    toast(`${G.MESURES[k][0]} : ${nb(v)} cm.`);
  }

  /* ---------- Nutrition ---------- */
  function rendreNutrition() {
    const h = el("n-corps");
    if (!h) return;
    const p = profil(),
      a = age(),
      kg = aPesee() ? currentBodyweight() : null,
      sit = plan()?.params.situation,
      dire = t => {
        h.innerHTML = `<div class="panel"><h3>Nutrition</h3>${t}</div>`;
      };
    if (a && a < 18)
      return dire(
        `<p>Avant 18 ans, l'appli ne donne ni calories ni objectif de poids. Mange à ta faim, varié, et parle de tes questions à un médecin.</p>`
      );
    if (["enceinte", "postpartum"].includes(sit))
      return dire(
        `<p>Pendant une grossesse ou juste après, tes besoins changent. L'appli ne calcule pas de cible : vois ça avec ton médecin ou ta sage-femme.</p>`
      );
    if (!a || !p.taille || !p.sexe || !kg)
      return dire(
        `<p>Il manque ${[!p.sexe && "ton sexe", !a && "ton année de naissance", !p.taille && "ta taille", !kg && "une pesée"].filter(Boolean).join(", ")} pour calculer tes besoins.</p><div class="puces" style="margin-top:12px">${!p.taille || !p.sexe || !a ? `<button type="button" class="btn" data-reglages="train">Compléter dans Réglages</button>` : ""}${!kg ? `<button type="button" class="btn ghost" onclick="showScreen('corps')">Noter une pesée</button>` : ""}</div>`
      );
    const but = bodyGoal(),
      obj = { bulk: "muscle", cut: "gras" }[but.mode] || "maintien",
      pal = p.pal || 1.6,
      niv = plan()?.params.niveau ?? 1,
      N = G.nutrition({ sexe: p.sexe, kg, cm: p.taille, age: a, pal, objectif: obj, niveau: niv }),
      T = N.prot * 4 + N.lip * 9 + N.gluc * 4,
      rate = bodyRate(bodyTrend()),
      v = bodyVerdict(rate, but, kg),
      C = ["var(--or)", "#F58A8A", "#8FB4FF"],
      mac = [
        ["Protéines", N.prot, 4],
        ["Lipides", N.lip, 9],
        ["Glucides", N.gluc, 4]
      ];
    h.innerHTML = `<div class="panel"><div class="tete"><h3>Ta cible par jour</h3><button type="button" class="btn ghost sm" onclick="openGoalModal()">Objectif</button></div><p class="dim">Objectif de poids : ${esc(but.label.toLowerCase())}.</p><p class="geant"><b>${nb(N.cible, 0)}</b> kcal</p><div class="macros" aria-hidden="true">${mac.map((m, i) => `<i style="flex:${(m[1] * m[2]) / T};background:${C[i]}"></i>`).join("")}</div><div class="mac">${mac.map((m, i) => `<span><i style="background:${C[i]}"></i><b>${m[1]} g</b>${m[0]}</span>`).join("")}</div>${N.maigre && obj === "gras" ? `<p class="note">Ton IMC est sous 18,5 : l'appli ne propose pas de déficit.</p>` : `<p class="note"><b>${esc(v.title)}.</b> ${esc(v.act.replace(/^./, c => c.toUpperCase()))}</p>`}</div>
      <div class="panel"><h3>Ton activité hors sport</h3><div class="optcs">${G.ACTIVITE.map(([x, t]) => optc("pal:" + x, t, "× " + nb(x, 2), pal === x)).join("")}</div></div>
      <details class="panel ref"><summary>Le calcul</summary><div class="rbody"><ol><li>Repos : 10 × ${nb(kg)} + 6,25 × ${nb(p.taille)} − 5 × ${a} ${p.sexe === "h" ? "+ 5" : p.sexe === "f" ? "− 161" : "− 78"} = <b>${nb(N.base, 0)} kcal</b> (${source("mifflin90")}${p.sexe === "x" ? ", sexe non précisé : moyenne des deux constantes, donc moins précis" : ""}).</li><li>Maintien : ${nb(N.base, 0)} × ${nb(pal, 2)} ≈ <b>${nb(N.maintien, 0)} kcal</b> (${source("fao01")}).</li>${obj === "muscle" ? `<li>Surplus de ${niv >= 3 ? 5 : 10} % (${source("iraki19")}).</li>` : ""}${obj === "gras" && !N.maigre ? `<li>Déficit pour perdre environ 0,6 % du poids par semaine (${source("garthe11")}). 7 700 kcal par kilo : une approximation.</li>` : ""}<li>Protéines : ${obj === "gras" ? 2 : "1,6"} g par kilo${N.ref ? ", sur un poids ramené à un IMC de 25" : ""} (${source("morton18")}, ${source("iraki19")}).</li><li>Lipides : ${obj === "gras" ? "0,8" : 1} g par kilo. Glucides : le reste (${source("iraki19")}).</li></ol><p>Chiffres arrondis à la dizaine. Une estimation de départ, que ta courbe de poids corrige. En cas de maladie, de traitement ou de trouble alimentaire, demande à un médecin ou à un diététicien.</p></div></details>`;
  }
  const sourcesHTML = () =>
    `<p>Chiffres relevés dans des résumés en ligne en décembre 2026, sans relecture de chaque article en entier. Les liens mènent aux originaux.</p><ul>${Object.values(
      G.SOURCES
    )
      .map(([t, u, d]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a><br>${esc(d)}</li>`)
      .join(
        ""
      )}</ul><h4>Ce que l'appli choisit elle-même</h4><p>Aucune étude ne fixe ces points : ce sont des repères d'entraîneur.</p><ul>${G.CHOIX_APPLI.map(x => `<li>${esc(x)}</li>`).join("")}<li>L'XP des blocs guidés et des activités : 2 par minute.</li></ul><p>L'appli ne remplace ni un médecin ni un coach présent à côté de toi.</p>`;

  /* ---------- Reprendre les données de Forge ----------
     M : ses fiches, par identifiant. Ajoute sans remplacer : une pesée ou une mesure déjà notée ce jour-là reste, une séance déjà reprise ne revient pas. */
  function reprendre(M) {
    const V = Object.entries(M || {}).filter(x => x[1] && typeof x[1] === "object"),
      pid = M.reglages?.pid && M[M.reglages.pid] ? M.reglages.pid : V.find(x => x[1].k === "profil")?.[0],
      P = M[pid],
      n = { pesees: 0, mesures: 0, seances: 0 },
      date = d => /^\d{4}-\d\d-\d\d$/.test(d) && d <= todayStr(),
      num = (x, a, b) => typeof x === "number" && x >= a && x <= b;
    if (!pid) throw new Error("Ce fichier Forge ne contient pas de profil.");
    pont.copie("avant la reprise de Forge");
    const pr = profil();
    S.profil = {
      ...(["h", "f", "x"].includes(P.sexe) ? { sexe: P.sexe } : {}),
      ...(num(P.an, 1900, 2100) ? { an: P.an } : {}),
      ...(num(P.taille, 120, 230) ? { taille: P.taille } : {}),
      ...(num(P.pal, 1, 3) ? { pal: P.pal } : {}),
      ...pr
    };
    for (const [id, x] of V) {
      if (x.pid !== pid || !date(x.d)) continue;
      if (x.k === "jour") {
        if (num(x.kg, 30, 200) && !(S.bodyLog || []).some(e => e.date === x.d)) {
          noterPoids(x.kg, x.d);
          n.pesees++;
        }
        for (const k in x.m || {})
          if (G.MESURES[k] && num(x.m[k], 15, 250) && !serie(k).some(y => y.d === x.d)) {
            noterMesure(k, x.m[k], x.d);
            n.mesures++;
          }
      }
      if (x.k === "log" && !S.archive.some(h => h.id === "forge-" + id)) {
        const zones = {},
          detail = [];
        let sets = 0,
          volume = 0;
        const corps = bodyAt(x.d);
        for (const y of x.exos || []) {
          const e = EXOS[y.e];
          if (!e || !y.sets?.length) continue;
          const b = versExo(
              { e: y.e, s: y.sets.length, r: [8, 12], t: e.temps ? 30 : null, rir: 2 },
              params0(),
              "maison"
            ),
            L = y.sets.map(s =>
              e.temps ? { w: "", r: "", t: String(s.t || 0) } : { w: s.w ? String(s.w) : "", r: String(s.r || 0) }
            );
          sets += L.length;
          for (const z in b.zones) zones[z] = (zones[z] || 0) + b.zones[z] * L.length;
          const d = {
            name: e.n,
            ref: e.id,
            target: "",
            bw: b.bw,
            ...(b.nv ? { nv: true } : {}),
            ...(b.tps ? { tps: true } : {}),
            el: false,
            sets: L
          };
          L.forEach(s => (volume += chargeDe(d, s, corps) * (parseFloat(s.r) || 0)));
          detail.push(d);
        }
        const min = borne(Math.round(+x.min || 1), 1, 1440),
          act = x.type === "act",
          c = num(x.cardio, 0, 3000) ? Math.round(x.cardio) : 0;
        S.archive.push({
          id: "forge-" + id,
          date: x.d,
          weekId: isoWeekId(deIso(x.d)),
          name: String(x.nom || "Séance Forge").slice(0, 80),
          variant: null,
          durationMin: min,
          sets,
          volume,
          xp: sets * XP_SET + (act || !sets ? Math.min(min, 120) * 2 : 0),
          full: false,
          zones,
          detail,
          bodyKg: corps,
          ...(c ? { cardio: c } : {}),
          ...(act ? { act: x.genre || "autre" } : {}),
          ...(num(x.km, 0.01, 1000) ? { km: x.km } : {}),
          ...(num(x.rpe, 1, 10) ? { rpe: x.rpe } : {}),
          ...(x.note ? { note: String(x.note).slice(0, 300) } : {})
        });
        n.seances++;
      }
    }
    S.archive.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    S.lastLevel = levelFromXP(totalXP()).level;
    S.forgeRepris = todayStr();
    save();
    render();
    rendre();
    return n;
  }
  /* Forge, ouverte sur le même site, range ses données juste à côté : on peut les proposer sans fichier. */
  function forgeIci() {
    if (S.forgeRepris) return null;
    try {
      const M = JSON.parse(localStorage.getItem("forge-fitness-1"))?.M;
      return M && Object.values(M).some(x => ["log", "jour"].includes(x?.k)) ? M : null;
    } catch {
      return null;
    }
  }
  const reprisDit = n => {
    const L = [
      n.seances && pl(n.seances, "séance"),
      n.pesees && pl(n.pesees, "pesée"),
      n.mesures && pl(n.mesures, "mesure")
    ].filter(Boolean);
    return L.length ? "Repris de Forge : " + L.join(", ") + "." : "Rien de nouveau dans Forge.";
  };

  /* ---------- Gestes et écrans ---------- */
  const redonner = () => {
      rendreMesure();
    },
    bascule = (L, v) => {
      const i = L.indexOf(v);
      i < 0 ? L.push(v) : L.splice(i, 1);
    };
  function champ(k, v, x) {
    const F = ui.F;
    if (["sexe", "situation", "objectif"].includes(k)) F[k] = v;
    else if (["niveau", "distance", "duree", "semaines"].includes(k)) F[k] = +v;
    else if (k === "priorites") {
      bascule(F.priorites, v);
      if (F.priorites.length > 2) F.priorites.shift();
    } else if (k === "limites") bascule(F.limites, v);
    else if (k === "matos") bascule(F.matos[v], x);
    else if (k === "lieux") {
      bascule(F.lieux, v);
      if (!F.lieux.length) F.lieux = [v];
      F.jours.forEach(j => {
        if (!F.lieux.includes(j.lieu)) j.lieu = F.lieux[0];
      });
    } else if (k === "jour") {
      const i = F.jours.findIndex(j => j.j === +v);
      i < 0 ? F.jours.push({ j: +v, lieu: F.lieux[0] }) : F.jours.splice(i, 1);
    }
    redonner();
  }
  const A = {
    f: champ,
    etape(i) {
      ui.etape = +i;
      rendreMesure();
      el("screen-mesure").scrollIntoView();
    },
    creer,
    quitter() {
      ui.F = null;
      ui.etape = 0;
      rendreMesure();
    },
    modifier() {
      ui.F = { ...depart(), graine: plan().params.graine, modif: true };
      ui.etape = 1;
      rendreMesure();
    },
    sem(n) {
      ui.sem = +n;
      rendreMesure();
    },
    nouveau() {
      ui.F = depart();
      ui.etape = 0;
      showScreen("mesure");
    },
    activer() {
      if (!occupe()) {
        switchProg("mesure");
        rendreMesure();
        toast("Programme sur mesure actif.");
      }
    },
    autre() {
      if (occupe()) return;
      uiConfirm(
        "Tirer d'autres exercices avec les mêmes critères ? Les séances de ce programme seront remplacées, avec tes retouches.",
        () => {
          const P = { ...plan().params, graine: Math.floor(Math.random() * 1e9) },
            g = G.creer(P);
          if (g.erreurs) return toast(g.erreurs[0]);
          poserPlan(g, P, null);
          save();
          render();
          rendreMesure();
          toast("Nouvelle version en place.");
        }
      );
    },
    fiche,
    echanger,
    versSeance,
    choix(id) {
      auChoix?.(id);
    },
    plus() {
      ui.n += 60;
      listeExos();
    },
    dispo() {
      ui.dispo = !ui.dispo;
      ui.n = 40;
      rendreExos();
    },
    dans(sid, id) {
      const s = S.sessions.find(x => x.id === sid);
      if (!s) return;
      s.exos.push(nouvel(id, lieuDe(s)));
      closeModal();
      render();
      toast(`${EXOS[id].n} ajouté à ${s.name}.`);
    },
    enPlus(id) {
      if (!S.active) return;
      const x = nouvel(id, lieuDe(S.active));
      S.active.exos.push({ ...x, sets: vides(x, 3) });
      closeModal();
      save();
      showScreen("train");
      renderTrain();
      toast(EXOS[id].n + " ajouté.");
    },
    forme: (k, v) => noterForme(k, +v),
    nuit(d) {
      const f = forme() || {},
        v = borne((f.som ?? nuit() ?? 7.5) + (f.som == null && nuit() == null ? 0 : +d), 0, 14);
      noterForme("som", v === f.som ? undefined : v);
    },
    mesure(k) {
      ui.mes = k;
      rendreCorps();
    },
    mesurer,
    oterMes(k, d) {
      uiConfirm(`Supprimer cette valeur du ${fmtDate(d)} ?`, () => {
        noterMesure(k, null, d);
        save();
        renderBody();
        rendreCorps();
      });
    },
    recul(d) {
      ui.recul = Math.max(0, ui.recul + +d);
      rendreMuscles();
    },
    activite,
    mobilite: () => mobilite(),
    pal(v) {
      S.profil = { ...profil(), pal: +v };
      save();
      rendreNutrition();
    },
    jeu: (k, q) => jeu(+k, q),
    rpe(id, n) {
      const h = S.archive.find(x => x.id === id);
      if (!h) return;
      if (h.rpe === +n) delete h.rpe;
      else h.rpe = +n;
      document.querySelectorAll(`#modal [data-a^="rpe:"]`).forEach(b => {
        const on = b.dataset.a === `rpe:${id}:${h.rpe}`;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on);
      });
      save();
    },
    forge() {
      const M = forgeIci();
      if (M)
        uiConfirm(
          "Reprendre les séances, pesées et mesures de Forge ? Rien de ce qui est déjà dans Sport ne sera remplacé.",
          () => {
            try {
              toast(reprisDit(reprendre(M)));
            } catch (e) {
              toast(e.message);
            }
          }
        );
    }
  };
  addEventListener("click", e => {
    const b = e.target.closest?.("[data-a]");
    if (!b || b.disabled) return;
    const [n, ...a] = b.dataset.a.split(":");
    A[n]?.(...a);
  });
  addEventListener("keydown", e => {
    if (["Enter", " "].includes(e.key) && e.target.matches?.('[role="button"][data-a]')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  let attA = 0;
  const plusTard = () => {
    clearTimeout(attA);
    attA = setTimeout(() => {
      const h = el("m-apercu");
      if (h && ui.F) h.innerHTML = apercu();
    }, 250);
  };
  addEventListener("input", e => {
    const t = e.target;
    if (t.id === "x-q") {
      ui.q = t.value;
      ui.n = 40;
      listeExos();
    } else if (t.dataset?.i && ui.F) {
      ui.F[t.dataset.i] = t.value;
      plusTard();
    } else if (t.dataset?.h) {
      const [id, k] = t.dataset.h.split(":"),
        h = S.archive.find(x => x.id === id);
      if (h) {
        const v = k === "km" ? nombre(t.value) : t.value.trim();
        if (v) h[k] = v;
        else delete h[k];
        scheduleSave();
      }
    }
  });
  addEventListener("change", e => {
    const t = e.target;
    if (t.id === "x-m") {
      ui.m = t.value;
      ui.n = 40;
      listeExos();
    } else if (t.id === "me-k") {
      ui.mes = t.value;
      rendreCorps();
    } else if (t.id === "me-d") ui.dMes = t.value;
    else if (t.dataset?.c && ui.F) {
      ui.F[t.dataset.c] = t.checked;
      rendreMesure();
    } else if (t.dataset?.lj && ui.F) {
      ui.F.jours.find(j => j.j === +t.dataset.lj).lieu = t.value;
      plusTard();
    }
  });
  const ECRANS = {
    dashboard: rendreForme,
    mesure: rendreMesure,
    exercices: rendreExos,
    corps: rendreCorps,
    muscles: rendreMuscles,
    nutrition: rendreNutrition
  };
  let ici = "dashboard";
  const rendre = (s = ici) => {
    ici = s;
    ECRANS[s]?.();
  };
  addEventListener("retour", () => {
    if (ici === "dashboard") rendreForme();
  });
  let tl = 0,
    large = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === large) return;
    large = innerWidth;
    clearTimeout(tl);
    tl = setTimeout(() => {
      if (ici === "corps") rendreCorps();
    }, 200);
  });
  const horsHTML = () =>
    `<div class="freecard" data-a="mobilite" role="button" tabindex="0"><span style="flex:1"><span class="fname">Mobilité guidée</span><br><span class="dim">20 minutes, posture par posture, avec le chrono.</span></span><span class="chev">›</span></div><div class="freecard" data-a="activite" role="button" tabindex="0"><span style="flex:1"><span class="fname">Noter une activité</span><br><span class="dim">Course, vélo, foot, natation, marche…</span></span><span class="chev">›</span></div>${plan() ? "" : `<div class="freecard" data-a="nouveau" role="button" tabindex="0"><span style="flex:1"><span class="fname">Créer un programme sur mesure</span><br><span class="dim">Selon ton objectif, tes jours, ton matériel et tes articulations.</span></span><span class="chev">›</span></div>`}${forgeIci() ? `<div class="freecard" data-a="forge" role="button" tabindex="0"><span style="flex:1"><span class="fname">Reprendre mes données de Forge</span><br><span class="dim">Trouvées sur cet appareil : séances, pesées, mesures.</span></span><span class="chev">›</span></div>` : ""}`;

  return {
    plan,
    surMesure,
    estMesure,
    nSem,
    bloc,
    semaine,
    sousTitre,
    nSeries,
    rirDit,
    cibleSem,
    blocs,
    blocsHTML,
    xpPrevu,
    xpBloc,
    faitS,
    plein,
    part,
    cardioDe,
    chauffe,
    vides,
    refDe,
    fiche,
    remplacer,
    depuisBiblio,
    proposer,
    maxHaltere,
    aRemplir,
    remplir,
    enchaine,
    delie,
    selonForme,
    verdict,
    jeuxHTML,
    tenueHTML,
    tenir,
    finTenue,
    battre,
    bilanHTML,
    suiteDit,
    ajouterActivite,
    GENRES,
    DOUX,
    horsHTML,
    sourcesHTML,
    reprendre,
    reprisDit,
    rendre,
    profil,
    pas,
    seances,
    corpsSeance,
    detailCorps
  };
})();
