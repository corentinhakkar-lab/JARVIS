"use strict";
/* ============ Accueil : voir et faire sans changer d'écran ============ */
/* Chaque geste passe par la vraie appli (agir) : ses règles, son XP, ses arrondis. */
/* --- Annuler : on garde l'état d'avant et d'après chaque action --- */
/* « prefs » : la couleur, les sons, la bienvenue et la voix ; « seance » : le jour de la séance déjà comptée ; « M:id » : une fiche de Jarvis (tâche, souvenir). */
const fiche = id => (M[id] ? JSON.stringify([M[id].k, M[id].t, M[id].ech ?? null, !!M[id].f, M[id].c ?? null]) : "");
const etatDe = k =>
  k.startsWith("M:")
    ? fiche(k.slice(2))
    : k === "seance"
      ? (reg().seance ?? "")
      : k === "prefs"
        ? JSON.stringify(PREFS.map(c => reg()[c] ?? null))
        : (lire(APPS[k].cle) ?? (APPS[k].neuf ? "{}" : null));
const photo = () => Object.fromEntries([...DOMS, "prefs"].map(k => [k, etatDe(k)])),
  retours = {};
const PREFS = ["couleur", "armure", "teinte", "discret", "sons", "bienvenue", "voixClaude", "voixAppareil", "debit"],
  remettrePrefs = V => {
    const r = { ...reg() };
    PREFS.forEach((c, i) => {
      if (V[i] === null) delete r[c];
      else r[c] = V[i];
    });
    mettre("reglages", r);
    appliquerPrefs();
    peindreReglages();
  };
const garderRetour = (id, ch) => {
  retours[id] = ch;
  const L = Object.keys(retours);
  if (L.length > 12) delete retours[L[0]];
};
/* Une fiche ajoutée ou changée se défait comme le reste. avant : son état d'avant, vide si elle n'existait pas. */
const suivre = (ch, k, avant) => {
  ch[k] = [ch[k]?.[0] ?? avant, etatDe(k)];
};
const defaire = (k, v) => {
  if (k === "prefs") return remettrePrefs(JSON.parse(v));
  if (k === "seance") return regler({ seance: v || null });
  if (!k.startsWith("M:")) return remplacer(k, v, { copie: false });
  const id = k.slice(2);
  if (!v) oter(id);
  else {
    const [g, t, ech, f, c] = JSON.parse(v);
    mettre(id, { ...M[id], k: g, t, ...(g === "tache" && { ech, f }), c: c ?? Date.now() });
  }
  peindreAccueil(true);
  peindre();
};
let filA = Promise.resolve();
/* Les actions passent l'une après l'autre. lot : plusieurs actions annulées ensemble (une réponse de Jarvis). */
const PLEIN = "mémoire pleine, ce n'est pas encore enregistré.";
const faire = (fn, lot) =>
  (filA = filA
    .catch(() => {})
    .then(async () => {
      const a = photo(),
        r = await fn(),
        auto = await autoQuetes();
      if (lot?.L) lot.L.push(...auto.map(autoLigne));
      if (lot?.L && place() === "pleine" && !lot.L.includes(majus(PLEIN))) lot.L.push(majus(PLEIN));
      await new Promise(f => setTimeout(f, 30));
      const b = photo(),
        ch = lot?.ch || {};
      for (const k in a) if (a[k] !== b[k] && a[k] !== null) ch[k] = [ch[k]?.[0] ?? a[k], b[k]];
      const id = !lot && Object.keys(ch).length ? uid() : null;
      if (id) garderRetour(id, ch);
      return { r, id, auto };
    }));
function annuler(id) {
  const ch = retours[id];
  if (!ch) {
    avis("Cette action ne peut plus être annulée d'ici.");
    return false;
  }
  if (Object.entries(ch).some(([k, [, ap]]) => etatDe(k) !== ap)) {
    avis("Tes données ont changé depuis : corrige directement dans l'appli.");
    return false;
  }
  for (const k in ch) defaire(k, ch[k][0]);
  delete retours[id];
  return true;
}
/* Une action lancée depuis l'accueil, avec son message et son bouton Annuler. */
async function geste(fn, msg) {
  try {
    const { r, id, auto } = await faire(fn);
    if (msg)
      avis(
        (typeof msg === "function" ? msg(r) : msg) +
          (auto.length ? " " + autoDit(auto) : "") +
          (place() === "pleine" ? " Attention : " + PLEIN : ""),
        id && ["Annuler", () => annuler(id) && avis("Annulé.")]
      );
    return r;
  } catch (e) {
    avis(e?.message || "Ça n'a pas marché. Réessaie.");
    return null;
  } finally {
    peindreAccueil(true);
  }
}

/* --- Dessin --- */
const memoH = new Map();
function poserH(el, h, force) {
  if (!force && memoH.get(el) === h) return;
  memoH.set(el, h);
  dessiner(el, h);
}
const coche = (id, act, fait, nom, detail = "") =>
  `<li><input type="checkbox" id="${id}" data-${act} ${fait ? "checked" : ""}><label for="${id}"><span>${esc(nom)}</span>${detail ? `<small>${esc(detail)}</small>` : ""}</label></li>`;
function peindreAccueil(force) {
  if (vue !== "accueil" && !force) return;
  const X = Object.fromEntries(DOMS.map(k => [k, calc(k)])),
    Z = (k, s) => $("#c-" + k + " " + s),
    T0 = jour(),
    vif = k => X[k]?.source === "en direct";
  const h = new Date().getHours(),
    nom = X.hub?.prenom;
  $("#salut").textContent =
    (h < 5 ? "Encore debout" : h < 18 ? "Bonjour" : "Bonsoir") + (nom ? " " + nom : "") + (h < 5 ? " ?" : ".");
  $("#date").textContent = long(T0) + ".";
  const mots = lireVivant("hub"),
    ci = citationDu(T0, mots?.qoff?.[T0]),
    zc = $("#citation"),
    dit = `«\u00a0${ci.texte}\u00a0»`;
  if (zc.firstChild.textContent !== dit) zc.firstChild.textContent = dit;
  zc.querySelector("span").textContent = ci.source;
  $("#c-autre").hidden = !mots;
  /* Les cartes repliées : une ligne chacune */
  const resume = (k, t) => {
    const z = Z(k, "[data-r]");
    if (z.textContent !== t) z.textContent = t;
  };
  /* Ce qui demande une réponse */
  const manque = attente ? [] : ["hub", "chess", "train", "fin"].filter(k => !ouvrable(k)),
    q = X.quetes;
  let A = "";
  const pl0 = attente ? "" : place();
  if (pl0 === "pleine")
    A += `<section class="alerte" id="a-place"><h2>Mémoire pleine</h2><p>Ce navigateur n'a plus de place. Tes derniers changements (${esc(horsDit())}) disparaîtront si tu fermes Cortex. Ce qui était enregistré avant y est toujours.</p><div class="rang"><button type="button" class="b p" data-sauver="1">Sauvegarder dans un fichier</button><button type="button" class="b" data-ouvre="reglages:donnees">Faire de la place</button></div></section>`;
  else if (pl0 && Date.now() > (reg().placeTard || 0))
    A +=
      '<section class="alerte" id="a-place"><h2>Mémoire presque pleine</h2><p>Tout est encore enregistré, mais ce navigateur n\'a presque plus de place. Fais une sauvegarde, puis regarde ce qui en prend le plus.</p><div class="rang"><button type="button" class="b p" data-sauver="1">Sauvegarder dans un fichier</button><button type="button" class="b" data-ouvre="reglages:donnees">Faire de la place</button><button type="button" class="b" data-sauver="place">Plus tard</button></div></section>';
  if (manque.length)
    A += `<section class="alerte"><h2>${manque.length === 4 ? "Reprends tes données une fois" : "Encore " + pl(manque.length, "appli") + " à reprendre"}</h2><p>Tes applis tournent maintenant dans Cortex, en entier. Donne-leur tes données : choisis tous les fichiers d'un coup.</p><ul>${manque.map(k => `<li><strong>${APPS[k].t}</strong> <span>${esc(APPS[k].ou.slice(1, 2).join(""))}</span></li>`).join("")}</ul><div class="rang"><label class="b p fich">Choisir mes fichiers<input type="file" id="fich-a" data-fich multiple accept=".json,.txt,application/json,text/plain"></label>${manque.includes("chess") ? '<button type="button" class="b" data-ouvre="chess:">Coller mes échecs</button>' : ""}</div></section>`;
  if (vif("quetes") && q.semaine_cloturee_a_faire)
    A +=
      '<section class="alerte ligne"><p>La semaine de quêtes est finie : clôture-la pour ouvrir la nouvelle.</p><button type="button" class="b p" data-cloture>Clôturer</button></section>';
  else if (vif("quetes") || vif("hub")) {
    const j = wd(new Date()),
      h0 = new Date().getHours();
    if (j === 0 && h0 < 12 && !revueDue() && reg().bilan !== semISO(P(plus(T0, -1))))
      A +=
        '<section class="alerte ligne"><p>Nouvelle semaine. Regarde d\'abord ce que t\'a appris la dernière.</p><button type="button" class="b" data-bilan>Voir le bilan</button></section>';
  }
  let S0 = "";
  if (sauvegardeDue()) {
    const s = reg().sauve;
    S0 = `<section class="alerte ligne" id="a-sauve"><p>${s ? `Dernière sauvegarde ${esc(moment(s))}.` : "Aucune sauvegarde pour l'instant."} ${enregistre() === "local" ? "Tes données ne sont que sur cet appareil." : "Tes données sont dans ton espace Claude : garde aussi un fichier chez toi."}</p><div class="rang"><button type="button" class="b" data-sauver="0">Plus tard</button><button type="button" class="b p" data-sauver="1">Sauvegarder</button></div></section>`;
  }
  poserH($("#alertes"), A);
  poserH($("#rappel"), S0);
  peindreMaintenant(X, force);
  /* Quêtes */
  const v = vif("quetes"),
    ok = v && !q.semaine_cloturee_a_faire;
  $("#c-quetes").hidden = $("#c-hub").hidden = !X.hub && !q;
  $("#c-train").hidden = !X.train;
  $("#c-fin").hidden = !X.fin;
  $("#c-chess").hidden = !X.chess;
  if (q) {
    resume("quetes", ok ? q.faites + " sur " + q.total : "");
    Z("quetes", "[data-p]").innerHTML = ok
      ? `Niveau ${q.niveau}, rang ${q.rang}. ${NF.format(q.xp)} XP${q.serie_jours ? `, ${pl(q.serie_jours, "jour")} de suite` : ""}.`
      : esc(PH.quetes(q));
    poserH(
      Z("quetes", "[data-l]"),
      ok
        ? q.quotidiennes
            .map(d =>
              coche(
                "q-" + esc(d.id),
                `q="${esc(d.id)}"`,
                d.faite,
                d.nom,
                d.xp + " XP" + (d.auto && !d.faite ? ", " + autoOu(d.auto) : "")
              )
            )
            .join("")
        : "",
      force
    );
    $("#d-sem").hidden = !ok || !q.hebdomadaires.length;
    if (ok)
      $("#d-sem summary").textContent =
        `Cette semaine : ${q.hebdomadaires.filter(w => w.fait >= w.objectif).length} sur ${q.hebdomadaires.length}`;
    poserH(
      Z("quetes", "[data-s]"),
      ok
        ? q.hebdomadaires
            .map(
              w =>
                `<li><div><span>${esc(w.nom)}</span><small style="display:block">${w.fait} sur ${w.objectif} cette semaine</small></div><span class="qte"><button type="button" id="w-m-${esc(w.id)}" data-w="${esc(w.id)}" data-n="-1" aria-label="Retirer un, ${esc(w.nom)}">−</button><button type="button" id="w-p-${esc(w.id)}" data-w="${esc(w.id)}" data-n="1" aria-label="Ajouter un, ${esc(w.nom)}">+</button></span></li>`
            )
            .join("")
        : "",
      force
    );
  }
  /* Programme */
  if (X.hub) {
    const x = X.hub,
      d = vif("hub"),
      E = x.aujourdhui,
      s = x.sept_jours[0],
      mn = pad(h) + ":" + pad(new Date().getMinutes()),
      R = E.filter(e => !e.fait),
      pr = R.find(e => e.heure >= mn) || R[0];
    resume(
      "hub",
      pr
        ? pr.titre + (pr.heure ? ", " + pr.heure : "")
        : x.priorites.length
          ? pl(x.priorites.length, "priorité") + " à finir"
          : E.length
            ? "Tout est fait"
            : "Rien aujourd'hui"
    );
    const p = Z("hub", "[data-p]");
    p.textContent =
      (E.length ? pl(E.length, "événement") + " aujourd'hui." : "Rien de prévu aujourd'hui. ") +
      (!E.length && s ? `Ensuite : ${s.evenements.map(e => e.titre).join(", ")}, ${long(s.date)}.` : "") +
      (d ? "" : " Dernier état connu : " + long(x.date) + ".");
    p.hidden = !p.textContent;
    poserH(
      Z("hub", "[data-l]"),
      E.map(e =>
        d
          ? coche(
              "e-" + esc(e.id),
              `e="${esc(e.id)}"`,
              e.fait,
              e.titre,
              e.heure ? e.heure + (e.duree_min ? ", " + e.duree_min + " min" : "") : "Dans la journée"
            )
          : `<li><div>${esc(e.titre)}</div></li>`
      ).join(""),
      force
    );
    poserH(
      $("#l-pri"),
      x.priorites
        .map(p => (d ? coche("p-" + p.rang, `pri="${p.rang}"`, false, p.texte) : `<li><div>${esc(p.texte)}</div></li>`))
        .join("") || '<li class="mut">Aucune priorité posée.</li>',
      force
    );
    $("#f-ev").hidden = $("#f-pri").hidden = !d;
    $("#f-pri").hidden ||= x.priorites.length >= 3;
  }
  /* Séance */
  if (X.train) {
    const x = X.train,
      n = x.restantes[0],
      d = vif("train");
    resume("train", x.en_cours && d ? "En cours" : `${x.seances_semaine} sur ${x.objectif_semaine}`);
    Z("train", "[data-p]").textContent =
      `${pl(x.seances_semaine, "séance")} sur ${x.objectif_semaine} cette semaine${quand(x)}.` +
      (x.poids ? ` Poids, en tendance : ${N1.format(x.poids.tendance_kg)} kg.` : "");
    poserH(
      Z("train", "[data-l]"),
      x.en_cours && d
        ? '<button type="button" class="b p" data-ouvre="train:train">Reprendre la séance en cours</button>'
        : n
          ? `<h3>${esc(n.nom)}</h3><ul class="exos">${n.exercices
              .slice(0, 7)
              .map(e => `<li>${esc(e)}</li>`)
              .join(
                ""
              )}${n.exercices.length > 7 ? `<li class="mut">et ${n.exercices.length - 7} autres</li>` : ""}</ul>${d ? `<button type="button" class="b p" data-seance="${esc(n.id)}">Commencer</button>` : ""}`
          : "<p>Toutes les séances de la semaine sont faites.</p>"
    );
    $("#f-poids").hidden = !d;
  }
  /* Argent */
  if (X.fin) {
    const x = X.fin,
      m = x.mois_en_cours,
      d = vif("fin"),
      a = aDepenser();
    resume("fin", a ? `${eur(a.par_jour)} par jour` : eur(m.solde));
    Z("fin", "[data-c]").textContent = a
      ? `${a.par_jour < 0 ? "Budget dépassé." : `À dépenser jusqu'au ${court(a.fin)} : ${eur(a.par_jour)} par jour.`} ${calculDit(a)}.`
      : "";
    Z("fin", "[data-p]").innerHTML =
      `Solde de ${esc(P(m.mois + "-01").toLocaleDateString("fr-FR", { month: "long" }))} : <b>${eur(m.solde)}</b>${esc(quand(x))}, pour ${eur(m.depenses)} de dépenses.`;
    $("#f-op").hidden = !d;
    if (d) {
      const o = lireVivant("fin"),
        G = [
          ["essentiel", "Essentiel"],
          ["loisir", "Loisirs"],
          ["pro", "Pro et divers"],
          ["epargne", "Épargne"],
          ["revenu", "Revenus"]
        ],
        s = $("#op-c"),
        val = s.value;
      poserH(
        s,
        '<option value="">Choisir</option>' +
          G.map(([g, t]) => {
            const L = o.cats.filter(c => (c.group || "pro") === g);
            return L.length
              ? `<optgroup label="${t}">${L.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</optgroup>`
              : "";
          }).join("")
      );
      s.value = val;
      if (!$("#op-d").value) $("#op-d").value = T0;
    }
  }
  /* À table */
  const c = X.courses;
  $("#c-courses").hidden = !c;
  if (c) {
    const r = c.repas_aujourdhui,
      L = c.semaines[c.semaine_affichee - 1].a_prendre,
      sm = c.semaines[c.semaine_affichee - 1];
    resume("courses", r ? (h < 14 ? r.midi : r.soir) : "");
    Z("courses", "[data-p]").innerHTML = r
      ? `<div class="repas"><div><span>Midi</span>${esc(r.midi)}</div><div><span>Soir</span>${esc(r.soir)}</div></div>`
      : "";
    $("#t-courses").textContent = L.length
      ? `${c.semaine_affichee === c.semaine_en_cours ? "À acheter" : `Semaine du ${court(sm.du)}`} : ${pl(L.length, "article")}, ${eur(c.total_semaine)} sur ${eur(c.budget_semaine)}`
      : "Tout est acheté";
    poserH(
      Z("courses", "[data-l]"),
      L.slice(0, 5)
        .map(a => coche("a-" + esc(a.id), `a="${esc(a.id)}"`, false, a.nom, a.nombre + " × " + (a.detail || a.rayon)))
        .join("") +
        (L.length > 5
          ? `<li><button type="button" class="lien" data-ouvre="courses:courses">Voir les ${L.length} articles</button></li>`
          : ""),
      force
    );
  }
  if (X.chess)
    (resume("chess", X.chess.problemes_du_jour + " sur 10"), (Z("chess", "[data-p]").textContent = PH.chess(X.chess)));
  /* À faire */
  const T1 = liste("tache"),
    R = T1.filter(t => !t.f);
  $("#vider").hidden = T1.length === R.length;
  resume("taches", R.length ? String(R.length) : "Rien");
  poserH(
    $("#lt"),
    [...R, ...T1.filter(t => t.f)]
      .map(
        t =>
          `<li><input type="checkbox" id="c-${esc(t.id)}" data-t="${esc(t.id)}" ${t.f ? "checked" : ""}><label for="c-${esc(t.id)}"><span>${esc(t.t)}</span>${t.ech ? `<small>${t.ech < T0 && !t.f ? "En retard, " : ""}${esc(long(t.ech))}</small>` : ""}</label><button type="button" data-sup="${esc(t.id)}" aria-label="Retirer ${esc(t.t)}">Retirer</button></li>`
      )
      .join("") || '<li class="mut">Rien à faire pour l\'instant.</li>',
    force
  );
  peindreEtat();
  peindreCockpit(X);
}

/* --- Maintenant : une seule chose à faire, puis la suite, chacune avec son bouton --- */
let aFaire = [],
  toutVoir = false;
function peindreMaintenant(X, force) {
  const z = $("#maintenant");
  aFaire = attente ? [] : aFaireMaintenant();
  z.hidden = attente || (!aFaire.length && !DOMS.some(k => X[k] && k !== "courses"));
  if (z.hidden) return;
  const [x, ...S] = aFaire,
    max = large.matches ? 5 : 3,
    V = toutVoir ? S : S.slice(0, max),
    reste = S.length - max;
  poserH(
    z,
    `<div class="tt"><h2>Maintenant</h2>${S.length ? `<span>puis ${pl(S.length, "autre")}</span>` : ""}</div>` +
      (x
        ? `<div class="quoi"><strong>${esc(majus(x.t))}</strong><span>${flou(esc(x.d))}</span></div><div class="rang"><button type="button" class="b p" id="m-oui" data-jouer="${esc(x.cle)}">${esc(x.b)}</button><button type="button" class="b" id="m-tard" data-tard="${esc(x.cle)}" aria-label="Plus tard : ${esc(x.t)}">Plus tard</button><button type="button" class="b" id="m-demain" data-demain="${esc(x.cle)}" aria-label="Demain : ${esc(x.t)}">Demain</button></div>` +
          (V.length
            ? `<ul class="suite">${V.map(s => `<li><div><strong>${esc(majus(s.t))}</strong><small>${flou(esc(s.d))}</small></div><button type="button" class="fait" id="mo-${esc(s.cle)}" data-jouer="${esc(s.cle)}" aria-label="${esc(s.b + " : " + s.t)}">${esc(s.b)}</button><button type="button" class="tard" id="mt-${esc(s.cle)}" data-tard="${esc(s.cle)}" aria-label="Plus tard : ${esc(s.t)}" title="Plus tard, dans deux heures"><svg><use href="#i-tard"/></svg></button><button type="button" class="tard gd" id="md-${esc(s.cle)}" data-demain="${esc(s.cle)}" aria-label="Demain : ${esc(s.t)}" title="Demain"><svg><use href="#i-demain"/></svg></button></li>`).join("")}</ul>`
            : "") +
          (reste > 0
            ? `<button type="button" class="lien" id="m-suite" data-suite style="justify-self:start">${toutVoir ? "Réduire" : reste > 1 ? `Voir les ${reste} suivantes` : "Voir la suivante"}</button>`
            : "")
        : `<div class="quoi"><strong>Rien ne presse</strong><span>${Object.values(tard).some(t => t > Date.now()) ? "Le reste est remis à plus tard." : "Tout ce qui était prévu est fait."}</span></div>`),
    force
  );
}
/* « Plus tard » : de retour dans deux heures. */
function plusTard(x) {
  remettrePlusTard(x.cle);
  peindreAccueil(true);
  const d = new Date(tard[x.cle]);
  avis(`De retour vers ${d.getHours()} h${d.getMinutes() ? " " + pad(d.getMinutes()) : ""} : ${x.t}.`, [
    "Demain",
    () => demain(x)
  ]);
}
/* « Demain » : un événement ou une tâche d'aujourd'hui passe vraiment à demain ; le reste se cache jusqu'à demain matin. */
async function demain(x) {
  const T = jour(),
    D1 = plus(T, 1),
    [, g, id] = x.a.match(/^fait=(e|t):(.+)$/) || [],
    e = g === "e" && lireVivant("hub")?.ev?.find(e => String(e.id) === id),
    t = g === "t" && M[id],
    lot = { ch: {} };
  if ((e && e.rep !== "d" && !e.src) || (t?.ech && t.ech <= T))
    try {
      remettrePlusTard(x.cle, 0);
      const { r } = await faire(
          () => changerLigne(e ? ["ev", id] : ["t", id], { date: D1 }, lot, e && e.rep != null ? T : ""),
          lot
        ),
        n = uid();
      garderRetour(n, lot.ch);
      peindreAccueil(true);
      return avis(`Passé à demain : ${e ? e.t + (e.time ? ", à " + e.time : "") : x.t}.` + aussiAilleurs(e), [
        "Annuler",
        () => annuler(n) && avis("Annulé.")
      ]);
    } catch (z) {
      peindreAccueil(true);
      return avis(z.message);
    }
  remettrePlusTard(x.cle, demainMatin());
  peindreAccueil(true);
  avis(`Remis à demain : ${x.t}.`, [
    "Annuler",
    () => {
      remettrePlusTard(x.cle, 0);
      peindreAccueil(true);
    }
  ]);
}
/* Ce que fait le bouton : « ouvre=appli:écran », « fait=genre:id », « noter=début de phrase », « seance=id », « recette=nom », « bilan=1 » ou « bilan=mois ». */
async function jouer(x) {
  const i = x.a.indexOf("="),
    quoi = x.a.slice(0, i),
    v = x.a.slice(i + 1),
    j = v.indexOf(":"),
    k = v.slice(0, j),
    id = v.slice(j + 1),
    bon = `Fait : ${x.t}.`;
  if (quoi === "ouvre") ouvrir(k, id);
  else if (quoi === "revue") ouvrirRevue();
  else if (quoi === "bilan") k === "mois" ? ouvrirBilanMois() : k === "annee" ? ouvrirBilanAnnee() : ouvrirBilan();
  else if (quoi === "noter") {
    const c = $("#noter");
    c.value = v;
    c.focus();
    c.setSelectionRange(v.length, v.length);
  } else if (quoi === "seance") lancerSeance(v).catch(e => avis(e.message));
  else if (quoi === "recette") {
    const p = (await agir("courses", "plats")).find(p => p.nom === v);
    ouvrir("courses", "recettes");
    if (p) agir("courses", "recette", p.id);
  } else if (k === "q") geste(() => agir("quetes", "cocher", id, wd(new Date()), true), bon);
  else if (k === "e") geste(() => agir("hub", "cocher", id, jour(), true), bon);
  else if (k === "pri") geste(() => agir("hub", "prioriteFaite", +id), bon);
  else if (k === "t" && M[id]) finirTache(id);
}
const lancerSeance = id => agir("train", "demarrer", id).then(() => ouvrir("train"));
const cocherTache = (id, ch) => {
  const a = fiche(id);
  mettre(id, { ...M[id], f: true });
  suivre(ch, "M:" + id, a);
  peindreAccueil(true);
};
const finirTache = id => {
  const ch = {},
    r = uid();
  cocherTache(id, ch);
  garderRetour(r, ch);
  avis(`Fait : ${M[id].t}.`, ["Annuler", () => annuler(r) && avis("Annulé.")]);
};

/* --- Sauvegarde : rappelée chaque semaine quand rien n'est gardé en ligne --- */
/* Un rappel par semaine quand tout est dans ce navigateur, un par mois quand l'espace Claude garde déjà les données. */
const SEMAINE = 6048e5,
  sauvegardeDue = () =>
    !attente &&
    ["hub", "quetes", "train", "fin", "chess"].some(k => lireVivant(k)) &&
    Date.now() - (reg().sauve || 0) > (enregistre() === "local" ? SEMAINE : 2592e6) &&
    Date.now() > (reg().sauveTard || 0);
const sauvegarder = async () => {
  if (await toutSauver()) {
    regler({ sauve: Date.now() });
    peindreReglages();
    peindreAccueil(true);
    return true;
  }
};

/* --- Cartes : ce qu'on déplie le reste --- */
const PLIS = "jarvis-plis";
let plis = {};
try {
  plis = JSON.parse(localStorage.getItem(PLIS)) || {};
} catch {}
document.querySelectorAll("[data-pli]").forEach(d => {
  d.open = plis[d.dataset.pli] ?? (large.matches && d.dataset.pli === "quetes");
  d.firstElementChild.addEventListener("click", () =>
    setTimeout(() => {
      plis[d.dataset.pli] = d.open;
      try {
        localStorage.setItem(PLIS, JSON.stringify(plis));
      } catch {}
    })
  );
});
function peindreEtat() {
  const e = enregistre();
  $("#etat-d").textContent = attente
    ? "J'ouvre tes données…"
    : place() === "pleine"
      ? "Mémoire pleine : tes derniers changements ne sont pas enregistrés."
      : e === "ok"
        ? "Tout est enregistré."
        : e === "attente"
          ? "Enregistrement en cours…"
          : "Enregistré sur cet appareil seulement.";
}

/* --- Gestes : les valeurs sont lues tout de suite, car la page peut changer avant que l'action passe --- */
$("#v-accueil").addEventListener("change", async e => {
  const d = { ...e.target.dataset },
    oui = e.target.checked,
    i = wd(new Date());
  if (d.q) await geste(() => agir("quetes", "cocher", d.q, i, oui));
  else if (d.e) await geste(() => agir("hub", "cocher", d.e, jour(), oui));
  else if (d.pri) await geste(() => agir("hub", "prioriteFaite", +d.pri), "Priorité faite.");
  else if (d.a)
    await geste(
      () => agir("courses", "cocher", d.a, true),
      r => r + " : pris."
    );
  else if (d.t && M[d.t] && oui) finirTache(d.t);
  else if (d.t && M[d.t]) {
    mettre(d.t, { ...M[d.t], f: oui });
    peindreAccueil();
  }
});
$("#v-accueil").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = { ...b.dataset };
  if (d.w)
    geste(
      () => agir("quetes", "compter", d.w, +d.n),
      r => r + "."
    );
  else if (d.jouer) {
    const x = aFaire.find(x => x.cle === d.jouer);
    if (x) jouer(x);
  } else if (d.tard || d.demain) {
    const x = aFaire.find(x => x.cle === (d.tard || d.demain));
    if (x) d.tard ? plusTard(x) : demain(x);
  } else if (d.sauver) {
    if (d.sauver === "1") sauvegarder();
    else if (d.sauver === "place") {
      regler({ placeTard: Date.now() + 864e5 });
      peindreAccueil(true);
    } else {
      regler({ sauveTard: Date.now() + (enregistre() === "local" ? 864e5 : SEMAINE) });
      peindreAccueil(true);
    }
  } else if ("bilan" in d) d.bilan === "mois" ? ouvrirBilanMois() : ouvrirBilan();
  else if (d.seance) lancerSeance(d.seance).catch(x => avis(x.message));
  else if ("cloture" in d) {
    ouvrir("quetes", "week");
    agir("quetes", "cloturer").catch(x => avis(x.message));
  }
});
const formu = (id, champ, fn) =>
  $(id).addEventListener("submit", async e => {
    e.preventDefault();
    const c = $(champ),
      v = c.value.trim();
    if (v && (await fn(v)) !== null) c.value = "";
  });
formu("#f-ev", "#ev", v =>
  geste(
    async () => {
      const F = [];
      for (const p of plusieursRdv(v)?.map(x => x.t) || [v]) {
        const x = await agir("hub", "comprendre", p);
        if (!x.t?.trim()) x.t = p;
        await agir("hub", "evenement", x);
        F.push(x);
      }
      return F;
    },
    F =>
      `Ajouté : ${F.map(x => `${x.t}, ${x.date === jour() ? "aujourd'hui" : long(x.date)}${x.time ? " à " + x.time : ""}${x.rep != null ? ", " + repCourt(x.rep) : ""}`).join(" ; ")}.`
  )
);
formu("#f-pri", "#pri", v => geste(() => agir("hub", "ajouterPriorite", v)));
formu("#f-poids", "#poids", v =>
  geste(
    () => agir("train", "peser", nombre(v)),
    r => `Noté : ${N1.format(r.kg)} kg, tendance ${N1.format(r.tendance)} kg.`
  )
);
formu("#f-art", "#art", v =>
  geste(
    () => {
      const m = v.match(/^(\d{1,2})\s+(.+)/);
      return agir("courses", "ajouter", m ? m[2] : v, m ? +m[1] : 1);
    },
    r => "Ajouté à la liste : " + r + "."
  )
);
formu("#f-t", "#it", v => {
  tache(v);
});
$("#f-noter").addEventListener("submit", e => {
  e.preventDefault();
  const c = $("#noter"),
    v = c.value.trim();
  if (!v || occupe) return;
  c.value = "";
  if (!large.matches) c.blur();
  demander(v, { discret: true });
});
$("#op-m").addEventListener("focus", () => charger("fin"), { once: true });
$("#f-op").addEventListener("submit", async e => {
  e.preventDefault();
  const montant = nombre($("#op-m").value),
    cat = $("#op-c").value,
    date = $("#op-d").value || jour(),
    s = $("#op-c"),
    libelle = $("#op-l").value.trim() || s.selectedOptions[0].textContent;
  if (!(montant > 0)) return avis("Écris un montant, par exemple 12,50.");
  if (!cat) return avis("Choisis une catégorie.");
  try {
    const deja = await agir("fin", "doublon", { date, montant, cat });
    if (
      deja &&
      !(await confirmer(
        `Tu as déjà « ${deja} », ${N2.format(montant)} €, le même jour dans cette catégorie. L'ajouter quand même ?`,
        "Ajouter"
      ))
    )
      return;
  } catch (x) {
    return avis(x.message);
  }
  if (
    (await geste(
      () => agir("fin", "ajouter", { date, libelle, montant, cat }),
      r => `${N2.format(montant)} € ajoutés dans ${r.categorie}.`
    )) !== null
  ) {
    $("#op-m").value = $("#op-l").value = "";
    $("#op-c").value = "";
  }
});
$("#c-autre").onclick = () => geste(() => agir("hub", "autreCitation"));
$("#vider").onclick = () => {
  liste("tache")
    .filter(t => t.f)
    .forEach(t => oter(t.id));
  peindreAccueil();
};
const tache = (t, ech) => {
  const id = "t-" + uid();
  mettre(id, {
    k: "tache",
    t: String(t).slice(0, 300),
    ech: /^\d{4}-\d\d-\d\d$/.test(ech) ? ech : null,
    f: false,
    c: Date.now()
  });
  peindreAccueil();
  return id;
};
const memo = t => {
  const id = "m-" + uid();
  mettre(id, { k: "memoire", t: String(t).slice(0, 500), c: Date.now() });
  peindre();
  return id;
};
