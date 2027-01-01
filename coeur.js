"use strict";
/* ============ Le cœur : un réacteur à six bobines, une par domaine ============ */
/* Chaque bobine est une jauge de 20 spires. Autour, un cadran de 24 heures, minuit en haut et midi en bas, avec les rendez-vous du jour.
   Au centre, ce qu'il reste à faire et ce qui est déjà fait ; l'anneau fin montre la part faite, avec les mêmes nombres. */
const SPIRES = 20,
  toile = $("#toile");
const pol = (r, d) => {
  const a = ((d - 90) * Math.PI) / 180;
  return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1);
};
const secteur = (a, b, s, e) => `M${pol(b, s)}A${b} ${b} 0 0 1 ${pol(b, e)}L${pol(a, e)}A${a} ${a} 0 0 0 ${pol(a, s)}Z`;
const arc = (r, s, e) => `M${pol(r, s)}A${r} ${r} 0 ${e - s > 180 ? 1 : 0} 1 ${pol(r, e)}`,
  angleH = h => h * 15;
/* v : la part atteinte, de 0 à 1. l : le détail en entier. c : le même en court, pour le téléphone. */
const BOBINES = [
  {
    k: "quetes",
    n: "Quêtes",
    lit: x => ({
      v: x.semaine_cloturee_a_faire || !x.total ? 0 : x.faites / x.total,
      l: x.semaine_cloturee_a_faire ? "à clôturer" : x.faites + " sur " + x.total,
      c: x.semaine_cloturee_a_faire ? "à clore" : x.faites + "/" + x.total
    })
  },
  {
    k: "train",
    n: "Sport",
    lit: x => ({
      v: x.seances_semaine / x.objectif_semaine,
      l: x.seances_semaine + " sur " + pl(x.objectif_semaine, "séance"),
      c: x.seances_semaine + "/" + x.objectif_semaine
    })
  },
  {
    k: "fin",
    n: "Argent",
    lit: x => ({
      v: x.fonds_urgence.pourcent / 100,
      l: NF.format(x.fonds_urgence.pourcent) + " % du fonds",
      c: NF.format(x.fonds_urgence.pourcent) + " %"
    })
  },
  {
    k: "courses",
    n: "Courses",
    lit: x => {
      const s = x.semaines[x.semaine_affichee - 1],
        r = s.a_prendre.length,
        t = r + (s.pris || 0);
      return { v: t ? (s.pris || 0) / t : 1, l: r ? r + " à prendre" : "tout est pris", c: (s.pris || 0) + "/" + t };
    }
  },
  {
    k: "chess",
    n: "Échecs",
    lit: x => ({ v: x.problemes_du_jour / 10, l: x.problemes_du_jour + " sur 10", c: x.problemes_du_jour + "/10" })
  },
  {
    k: "hub",
    n: "Journée",
    lit: x =>
      x.shugyo.jour
        ? {
            v: x.shugyo.engagements_tenus / 6,
            l: `Shugyo ${x.shugyo.engagements_tenus} sur 6`,
            c: x.shugyo.engagements_tenus + "/6"
          }
        : {
            v: x.aujourdhui.length ? x.aujourdhui.filter(e => e.fait).length / x.aujourdhui.length : 0,
            l: pl(x.aujourdhui.length, "événement"),
            c: String(x.aujourdhui.length)
          }
  }
];
const LARGE = 360 / BOBINES.length,
  coursB = BOBINES.map(() => 0),
  butB = BOBINES.map(() => 0),
  dessinee = BOBINES.map(() => -1);
{
  const traits = Array.from({ length: 96 }, (_, i) => {
    const a = angleH(i / 4);
    return `M${pol(i % 4 ? 275 : 271, a)}L${pol(281, a)}`;
  }).join("");
  const heures = [0, 3, 6, 9, 12, 15, 18, 21]
    .map(h => {
      const [x, y] = pol(301, angleH(h)).split(" ");
      return `<text class="hc" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${h} h</text>`;
    })
    .join("");
  const bobines = BOBINES.map((b, i) => {
    const c = i * LARGE,
      bas = c > 90 && c < 270,
      a = c - LARGE / 2 + 2.2,
      z = c + LARGE / 2 - 2.2,
      g = c - LARGE / 2,
      d = c + LARGE / 2;
    return `<g class="bobine" id="bob-${b.k}" data-bob="${b.k}" role="button" tabindex="0"><path class="zone" d="${secteur(168, 256, g, d)}"/><path class="bord" d="${arc(175, a, z)}${arc(227, a, z)}"/><path class="vide"/><path class="halo" filter="url(#flou)"/><path class="plein"/><path id="rail-${b.k}" fill="none" d="${bas ? `M${pol(251, d)}A251 251 0 0 0 ${pol(251, g)}` : arc(236, g, d)}"/><text class="nm"><textPath href="#rail-${b.k}" startOffset="50%" text-anchor="middle"><tspan class="n1">${b.n}</tspan><tspan class="lo" dx="8"></tspan><tspan class="co" dx="8"></tspan></textPath></text></g>`;
  }).join("");
  toile.innerHTML = `<defs><radialGradient id="lueur"><stop offset="0" stop-color="var(--or)" stop-opacity=".5"/><stop offset=".55" stop-color="var(--or)" stop-opacity=".16"/><stop offset="1" stop-color="var(--or)" stop-opacity="0"/></radialGradient><filter id="flou" filterUnits="userSpaceOnUse" x="-316" y="-316" width="632" height="632"><feGaussianBlur stdDeviation="9"/></filter><radialGradient id="puits"><stop offset=".3" stop-color="var(--fond)" stop-opacity=".82"/><stop offset="1" stop-color="var(--fond)" stop-opacity="0"/></radialGradient></defs>
    <circle r="312" fill="url(#lueur)" opacity=".5"/><path class="gradue" d="${traits}"/><path id="passe" class="passe"/>${heures}${bobines}<g id="rdv"></g><path id="aiguille" d="M0 -269 7 -256H-7Z"/>
    <circle r="156" class="piste"/><circle r="156" class="jour" id="part" transform="rotate(-90)" pathLength="100" stroke-dasharray="0 100"/>
    <g class="tourne"><circle r="143" class="points"/></g><g class="tourne inv"><path class="arcs" d="${arc(136, 0, 52)}${arc(136, 120, 172)}${arc(136, 240, 292)}"/></g>
    <circle r="126" fill="url(#lueur)" class="noyau"/><circle r="116" fill="url(#puits)"/><path id="onde"/>`;
}
/* L'épaisseur des bobines : un arc fin et lumineux en Or noir, des spires ailleurs. */
const epais = () => (armure().id === "or" ? [194, 206] : [182, 220]);
/* Allume n spires sur la bobine i. */
function allumer(i, n) {
  if (dessinee[i] === n) return;
  dessinee[i] = n;
  const c = i * LARGE,
    bas = c > 90 && c < 270,
    a = c - LARGE / 2 + 2.2,
    pas = (LARGE - 4.4) / SPIRES;
  let plein = "",
    vide = "";
  for (let k = 0; k < SPIRES; k++) {
    const s = secteur(...epais(), a + k * pas + 0.34, a + (k + 1) * pas - 0.34);
    if ((bas ? SPIRES - 1 - k : k) < n) plein += s;
    else vide += s;
  }
  const g = $("#bob-" + BOBINES[i].k);
  if (armure().id === "or") {
    const z = a + SPIRES * pas,
      m = bas ? z - n * pas : a + n * pas,
      lg = n ? (bas ? [m, z] : [a, m]) : null,
      trait = lg ? arc(200, ...lg) : "";
    plein = lg ? secteur(...epais(), ...lg) : "";
    vide = n < SPIRES ? secteur(...epais(), ...(bas ? [a, m] : [m, z])) : "";
    g.querySelector(".halo").setAttribute("d", trait);
  }
  g.querySelector(".plein").setAttribute("d", plein);
  g.querySelector(".vide").setAttribute("d", vide);
}
/* X : les calculs de chaque appli. */
function peindreReacteur(X) {
  const d = new Date(),
    h = d.getHours() + d.getMinutes() / 60,
    ici = domaineDe(aFaire[0]);
  BOBINES.forEach((b, i) => {
    let r = null;
    if (X[b.k])
      try {
        r = b.lit(X[b.k]);
      } catch {}
    const g = $("#bob-" + b.k),
      t = r ? r.l : attente ? "…" : b.k === "courses" ? "ouverture" : "à reprendre";
    butB[i] = r ? Math.min(SPIRES, Math.max(r.v > 0 ? 1 : 0, Math.round((r.v || 0) * SPIRES))) : 0;
    g.classList.toggle("eteinte", !r);
    g.classList.toggle("ici", !!r && ici === b.k);
    g.setAttribute("aria-label", b.n + " : " + t);
    g.querySelector(".lo").textContent = t;
    g.querySelector(".co").textContent = r ? r.c : "–";
  });
  const E = (X.hub?.aujourdhui || []).filter(e => e.heure);
  $("#rdv").innerHTML = E.map(e => {
    const a = angleH(minutes(e.heure) / 60),
      l = Math.max(8, Math.min(60, (e.duree_min || 60) / 4));
    return `<path d="${arc(264, a, a + l)}" class="${e.fait ? "fini" : ""}"><title>${esc(e.heure + ", " + e.titre)}</title></path>`;
  }).join("");
  $("#aiguille").setAttribute("transform", `rotate(${angleH(h)})`);
  $("#passe").setAttribute("d", arc(286, 0, Math.max(0.1, angleH(h))));
  peindreCentre(X);
  tracer();
}
/* Ce qui est déjà fait aujourd'hui : quêtes et événements. */
const faitDuJour = X =>
  (X.quetes?.semaine_cloturee_a_faire ? 0 : X.quetes?.faites || 0) +
  (X.hub?.aujourdhui || []).filter(e => e.fait).length;
let dernierX = {};
function peindreCentre(X = dernierX) {
  dernierX = X;
  const n = aFaire.length,
    fait = faitDuJour(X),
    m = minuteur,
    part = m ? Math.max(0, (m.fin - Date.now()) / m.duree) : fait ? fait / (fait + n) : 0,
    dit = (el, t) => {
      el = $(el);
      if (el.textContent !== t) el.textContent = t;
    };
  const des = DOMS.some(k => X[k] && k !== "courses");
  const enOr = armure().id === "or",
    pct = Math.round(part * 100);
  dit("#c-n", m ? mmss(m.fin - Date.now()) : des ? (enOr ? pct + "\u202f%" : String(n)) : "–");
  dit(
    "#c-t",
    etat === "ecoute"
      ? "Je t'écoute"
      : etat === "reflexion"
        ? "Je réfléchis"
        : m
          ? m.nom || "Minuteur"
          : des
            ? enOr
              ? "de ta journée"
              : "à faire"
            : attente
              ? "J'ouvre tes données"
              : "En veille"
  );
  dit("#c-d", m ? "toucher pour arrêter" : enOr && des ? (n ? `${n} à faire` : "tout est fait") : fait ? `${fait} déjà ${fait > 1 ? "faits" : "fait"}` : "");
  $("#parler").classList.toggle("compte", !!m);
  $("#parler").setAttribute("aria-label", m ? "Arrêter le minuteur" : "Parler à Cortex");
  $("#part").setAttribute("stroke-dasharray", `${(Math.min(1, part) * 100).toFixed(2)} 100`);
  $("#part").style.opacity = part > 0 ? 1 : 0;
  $("#coeur").classList.toggle("compte", !!m);
}
const mmss = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600
    ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
    : pad(Math.floor(s / 60)) + ":" + pad(s % 60);
};

/* --- Le mouvement : l'onde de la voix, et les bobines qui s'allument --- */
let phase = 0,
  force = 0,
  tVu = 0,
  humeurVue = "";
function onde(k) {
  let d = "";
  for (let i = 0; i < 72; i++) {
    const v = 1.5 + k * 17 * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + phase * 3) * Math.cos(i * 0.6 - phase * 2.1)));
    d += `M${pol(119, i * 5)}L${pol(119 - v, i * 5)}`;
  }
  $("#onde").setAttribute("d", d);
}
function tracer() {
  if (calme.matches) BOBINES.forEach((_, i) => allumer(i, (coursB[i] = butB[i])));
  else
    BOBINES.forEach((_, i) => {
      if (dessinee[i] < 0) allumer(i, 0);
    });
  if (etat !== humeurVue) {
    humeurVue = etat;
    $("#coeur").dataset.etat = etat;
    peindreCentre();
  }
  if ((etat === "repos" && force < 0.01) || calme.matches) onde(etat === "repos" ? 0 : 0.5);
}
function boucle(t) {
  if (!calme.matches && !document.hidden && vue === "accueil" && t - tVu >= 40) {
    const dt = Math.min(0.08, (t - tVu) / 1000);
    tVu = t;
    if (etat !== humeurVue) tracer();
    BOBINES.forEach((_, i) => {
      if (coursB[i] !== butB[i]) {
        coursB[i] += Math.sign(butB[i] - coursB[i]);
        allumer(i, coursB[i]);
      }
    });
    const vise = { repos: 0, reflexion: 0.3, ecoute: 1, parole: 0.8 }[etat];
    if (force > 0.004 || vise) {
      force += (vise - force) * 0.15;
      if (force < 0.004) force = 0;
      phase += dt * (etat === "reflexion" ? 2.4 : 1);
      onde(force);
    }
  }
  requestAnimationFrame(boucle);
}
const horloge = () => {
  const d = new Date();
  $("#heure").textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
};
