"use strict";
/* ============ Tout redessiner ============ */
function peindre(fil) {
  appliquerPrefs();
  peindreAccueil();
  peindreReprise();
  peindreReglages();
  if (fil !== undefined || !$("#fil").firstChild) peindreFil(fil);
}
/* Texte ou fichier de sauvegarde ; la sauvegarde complète contient aussi la liste à faire, la mémoire et les réglages (repris s'ils ne sont pas déjà choisis ici). */
async function reprendreTextes(X) {
  const L = [];
  let v = false,
    j = null;
  for (const t of X) {
    L.push(...reconnaitre(t));
    v ||= vieilleCopie(t);
    try {
      const o = JSON.parse(t);
      if (o?.app === "jarvis" && o.jarvis) j = o.jarvis;
    } catch {}
  }
  if (j)
    for (const id in j)
      if (
        !M[id] &&
        ((/^(t-|m-)[a-z0-9]+$/.test(id) && ["tache", "memoire"].includes(j[id]?.k)) ||
          (/^rv-\d{4}-S\d\d$/.test(id) && j[id]?.k === "revue"))
      )
        mettre(id, j[id]);
  {
    const r = j?.reglages;
    if (r) {
      const b = {
        ...(typeof r.voix === "boolean" && { voix: r.voix }),
        ...(typeof r.consignes === "string" && { consignes: r.consignes.slice(0, 2000) }),
        ...(estHex(r.couleur) && { couleur: r.couleur }),
        ...(typeof r.sons === "boolean" && { sons: r.sons }),
        ...(ARMURES.some(a => a.id === r.armure) && { armure: r.armure, teinte: !!r.teinte }),
        ...(typeof r.discret === "boolean" && { discret: r.discret }),
        ...(typeof r.bienvenue === "boolean" && { bienvenue: r.bienvenue }),
        ...Object.fromEntries(
          ["voixClaude", "voixAppareil"].filter(c => typeof r[c] === "string").map(c => [c, r[c].slice(0, 200)])
        ),
        ...(DEBITS.some(x => x[0] === String(r.debit)) && { debit: r.debit })
      };
      mettre("reglages", { ...b, ...M.reglages, k: "reglages" });
      majVoix();
      appliquerPrefs();
    }
  }
  const G = X.map(deForge).find(Boolean);
  if (G) {
    if (L.length) await bilanReprise(L, v);
    await geste(
      () => agir("train", "reprendreForge", G),
      r => r
    );
    return peindre();
  }
  await bilanReprise(L, v);
}

/* ============ Gestes communs ============ */
document.addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = { ...b.dataset };
  if (d.v === "jarvis") parler(!document.body.classList.contains("causant"));
  else if (d.v) {
    const deja = d.v === vue && d.v !== "reglages" && (large.matches || !document.body.classList.contains("causant"));
    if (!large.matches) parler(false);
    deja ? auDebut(d.v) : d.v === "accueil" ? aller("accueil") : ouvrir(d.v);
  } else if (d.ouvre) {
    const [k, ec] = d.ouvre.split(":");
    if (!large.matches) parler(false);
    ouvrir(k, ec);
  } else if ("x" in d) b.closest("dialog").close();
  else if ("achat" in d) ouvrirAchat();
  else if ("cherche" in d) ouvrirRecherche();
  else if ("liens" in d) ouvrirLiens();
  else if ("bienvenue" in d) {
    aller("accueil");
    accueillir(true);
  } else if (d.i) demander(IDEES[d.i][1]);
  else if ("o" in d) valider(d.m, d.c, !!d.o);
  else if (d.lire) {
    if (lu === d.lire && etat === "parole") taire();
    else if (d.lire.startsWith("essai:")) essayer(d.lire.slice(6));
    else lireVoix(msgs().find(m => m.id === d.lire).t, d.lire, true);
  } else if (d.copie) copier(msgs().find(m => m.id === d.copie).t);
  else if (d.annule) annulerMsg(d.annule);
  else if (d.alerte) alerter(d.alerte);
  else if (d.sup) {
    oter(d.sup);
    peindre();
  } else if ("reprend" in d) {
    const c = b.closest("section,.feuille").querySelector("[data-colle]");
    if (c.value.trim()) {
      await reprendreTextes([c.value.trim()]);
      c.value = "";
    }
  } else if (d.neuf) {
    if (
      await confirmer(
        `Commencer ${APPS[d.neuf].t} avec des données vides ? Tu pourras encore reprendre une sauvegarde plus tard, dans Réglages, Données.`,
        "Commencer"
      )
    ) {
      T[d.neuf] = { ...T[d.neuf], neuf: true };
      garderT();
      peindreReprise();
      charger(d.neuf);
      peindreAccueil();
    }
  } else if (b.id === "neuf") {
    if (occupe) return;
    if (await confirmer("Effacer cette conversation ? Tes données et ta mémoire restent.", "Effacer")) {
      oter("conv");
      taire();
      peindreFil(true);
    }
  }
});
const copier = async t => {
  try {
    await navigator.clipboard.writeText(t);
    avis("Copié.");
  } catch {
    avis("Copie impossible ici.");
  }
};
document.addEventListener("change", async e => {
  if (!("fich" in e.target.dataset)) return;
  const F0 = [...e.target.files];
  e.target.value = "";
  if (F0.length) await reprendreTextes(await Promise.all(F0.map(f => f.text())));
});
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", async e => {
  e.preventDefault();
  const F0 = [...(e.dataTransfer?.files || [])];
  if (F0.length) reprendreTextes(await Promise.all(F0.map(f => f.text())));
});
document.querySelectorAll("dialog").forEach(d =>
  d.addEventListener("click", e => {
    if (e.target === d) d.close();
  })
);
$("#ft-copie").onclick = () => {
  $("#ft-texte").select();
  copier($("#ft-texte").value);
};
$("#barre").addEventListener("submit", e => {
  e.preventDefault();
  if (occupe) {
    ctl?.abort();
    return;
  }
  const q = $("#q").value;
  if (!q.trim()) return;
  const voix = finDictee();
  $("#q").value = "";
  haut();
  demander(q, { voix });
});
$("#q").addEventListener("input", haut);
$("#q").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!occupe) $("#barre").requestSubmit();
  }
});
$("#mic").onclick = ecouter;
$("#q").addEventListener("blur", () => {
  if (dictee)
    setTimeout(() => {
      if (document.activeElement !== $("#q")) finDictee();
    }, 300);
}); // après le clic sur la flèche, s'il y en a un
$("#jferme").onclick = () => parler(false);
$("#parler").onclick = () => {
  if (minuteur) return arreterMinuteur();
  parler(true);
  if (etat === "parole") return taire();
  if (dict || SR || clavier) ecouter();
  else $("#q").focus();
};
const basculerVoix = () => {
  const v = !reg().voix;
  regler({ voix: v });
  majVoix();
  v ? lireVoix("Voix activée. Je t'écoute.") : taire();
  peindreReglages();
};
$("#voix").onclick = basculerVoix;
$("#web").onclick = () => {
  webOn = !webOn;
  $("#web").setAttribute("aria-pressed", webOn);
  const n = $("#note");
  n.hidden = !webOn;
  n.textContent = "Recherche web active : ta question part seule, sans tes données ni la conversation.";
};
large.addEventListener("change", () => {
  $("#noyau").removeAttribute("aria-current");
  parler(large.matches && innerWidth >= 1760);
});
addEventListener("visibilitychange", () => {
  for (const k in F)
    try {
      F[k].win?.pont.voir(visible(k));
    } catch {}
  if (!document.hidden) {
    horloge();
    peindre();
  }
});

/* ============ Démarrage ============ */
if (msgs().some(m => m.p?.some(c => c.etat === "encours")))
  M.conv = {
    ...M.conv,
    m: msgs().map(m =>
      m.p
        ? {
            ...m,
            p: m.p.map(c =>
              c.etat === "encours"
                ? { ...c, etat: "erreur", err: "Interrompu. Vérifie dans l'agenda ou Gmail avant de réessayer." }
                : c
            )
          }
        : m
    )
  };
$("#mic").hidden = !(SR || clavier);
horloge();
setInterval(horloge, 5000);
humeur("repos");
peindre(true);
bienvenueDuJour();
requestAnimationFrame(boucle);
if (large.matches && innerWidth >= 1760) parler(true);
if (minuteur) rythmer();
setTimeout(chercherLien, 2500);
/* Minuit passé, page restée ouverte : l'accueil change de jour. */
{
  let j0 = jour();
  setInterval(() => {
    if (jour() !== j0) {
      j0 = jour();
      etatC = null;
      peindreAccueil(true);
      try {
        F.hub?.J?.rafraichir();
      } catch {}
    } else if (vue === "accueil" && !document.hidden) peindreAccueil();
  }, 30000);
}
base();
if (attente)
  setTimeout(() => {
    if (!attente) return;
    if (["hub", "train", "fin", "chess"].some(k => lireVivant(k))) libre();
    else {
      lent = true;
      peindreReprise();
      $("#etat-d").textContent = "Je n'arrive pas à joindre tes données pour l'instant. Je continue d'essayer.";
    }
  }, 8000);
if (window.claude?.use) {
  const u = n => claude.use(n).catch(() => null);
  u("downloads").then(d => (telecharge = d));
  u("sample").then(async s => {
    sample = s;
    lim = await s?.limits?.().catch(() => null);
    $("#web").hidden = !lim?.webSearch;
  });
  u("mcp").then(m => (mcp = m));
  u("tts").then(async t => {
    tts = t;
    if (t?.soundButton) {
      $("#son").hidden = false;
      $("#voix").hidden = true;
      plat = await t.soundButton($("#son"), { tone: "dark" }).catch(() => false);
      $("#son").hidden = !plat;
      if (plat)
        t.onSound?.(e => {
          sonOn = e.on;
        });
    }
    t?.onState(({ state }) => {
      if (state === "speaking") humeur("parole");
      else if (state === "idle" && etat === "parole") humeur("repos");
    });
    majVoix();
    if (!occupe) peindreFil();
    const L = await t?.voices?.().catch(() => null);
    if (L?.length) voixC = L;
    peindreReglages();
  });
  u("dictation").then(d => {
    dict = d;
    $("#mic").hidden = !d;
    if (!d) return;
    d.onPartial(({ text }) => entendu(text));
    d.onFinal(({ text }) => entendu(text, true));
    d.onState(({ state }) => {
      if (state === "idle" && etat === "ecoute") finir();
    });
  });
  const CH = ["q", "noter", "it", "im", "ev", "pri", "art", "op-m", "op-l"];
  claude.hot?.snapshot?.(() => ({ c: CH.map(i => $("#" + i)?.value || ""), vue, section }));
  claude.hot?.ready?.(d => {
    d?.c?.forEach((v, i) => {
      const e = $("#" + CH[i]);
      if (v && e && !e.value) e.value = v;
    });
    if (APPS[d?.vue] || d?.vue === "reglages") ouvrir(d.vue, d.vue === "reglages" ? d.section : undefined);
  });
}
