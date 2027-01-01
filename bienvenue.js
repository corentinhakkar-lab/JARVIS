"use strict";
/* ============ La bienvenue : une fois par jour, à la première ouverture ============ */
/* Le réacteur s'allume bobine par bobine, Jarvis salue et dit l'essentiel, puis le réacteur rejoint sa place sur l'accueil.
   iOS n'autorise le son qu'après un toucher : le réacteur attend donc éteint, trois secondes au plus, puis part seul et sans bruit.
   Une fois l'animation lancée, un geste ou une touche l'écourte. Le script d'index.html décide avant le premier affichage, pour que l'accueil n'apparaisse pas avant. */
const VUE = "jarvis-bienvenue",
  veil = $("#bienvenue");
/* La journée commence à 5 heures : ouvrir Jarvis à minuit et demi ne prend pas la bienvenue du lendemain. */
const matinee = () => jour(new Date(Date.now() - 5 * 36e5));
const retenir = v => {
  try {
    localStorage.setItem(VUE, v);
  } catch {}
};
const dejaVue = () => {
  try {
    return [matinee(), "non"].includes(localStorage.getItem(VUE));
  } catch {
    return true;
  }
};
let finB = null; // termine la bienvenue en cours

/* Mêmes mesures que le vrai réacteur : les deux se superposent à la fin. Une image par bobine, pour que l'animation reste fluide pendant que les applis s'ouvrent. */
const spiresB = i => {
  const a = i * LARGE - LARGE / 2 + 2.2,
    pas = (LARGE - 4.4) / SPIRES;
  let s = "";
  for (let k = 0; k < SPIRES; k++) s += secteur(...epais(), a + k * pas + 0.34, a + (k + 1) * pas - 0.34);
  return s;
};
$("#bv-coeur").innerHTML =
  `<svg class="bv-g" viewBox="-316 -316 632 632"><path d="${BOBINES.map((_, i) => spiresB(i)).join("")}"/></svg>` +
  BOBINES.map((b, i) => {
    const a = i * LARGE - LARGE / 2 + 2.2,
      z = a + LARGE - 4.4;
    return `<svg class="bv-b" style="--i:${i}" viewBox="-316 -316 632 632"><path d="${spiresB(i)}"/><path class="bv-t" d="${arc(175, a, z)}${arc(227, a, z)}"/></svg>`;
  }).join("") +
  `<svg class="bv-a" viewBox="-316 -316 632 632"><circle r="156" pathLength="100"/></svg><i class="bv-n"></i><i class="bv-o"></i>`;

/* Deux lignes au plus, sans montant : quelqu'un peut regarder l'écran. */
function essentiel() {
  const X = calc("hub"),
    d = new Date(),
    n = d.getHours() * 60 + d.getMinutes(),
    r = (X?.source === "en direct" ? X.aujourdhui : []).find(e => e.heure && !e.fait && minutes(e.heure) >= n),
    L = [];
  if (r) L.push(`${majus(r.titre)} à ${r.heure}`);
  if (aFaire.length) L.push(pl(aFaire.length, "chose") + " à faire aujourd'hui");
  return L;
}
function ecrireBienvenue() {
  const h = new Date().getHours(),
    nom = PRENOM || calc("hub")?.prenom;
  $("#bv-s").textContent = (h < 18 ? "Bonjour" : "Bonsoir") + (nom ? " " + nom : "") + ".";
  $("#bv-d").textContent = majus(long(jour()));
  $("#bv-l").innerHTML = attente
    ? ""
    : essentiel()
        .map(t => `<li>${esc(t)}</li>`)
        .join("");
}
/* Le son du démarrage, fabriqué sur place et calé sur l'image : une montée grave, une note par bobine, puis l'allumage.
   Renvoie de quoi le faire taire en douceur. */
function sonReacteur(ctx) {
  const t = ctx.currentTime + 0.03,
    sortie = ctx.createGain();
  sortie.gain.value = 1.1;
  sortie.connect(ctx.destination);
  const voix = (type, f, debut, fin, volumes, vers = sortie) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    f.forEach(([d, hz], i) =>
      i ? o.frequency.exponentialRampToValueAtTime(hz, t + d) : o.frequency.setValueAtTime(hz, t + d)
    );
    g.gain.setValueAtTime(0.0001, t + debut);
    for (const [d, v] of volumes) g.gain.linearRampToValueAtTime(v, t + d);
    o.connect(g);
    g.connect(vers);
    o.start(t + debut);
    o.stop(t + fin);
  };
  const filtre = ctx.createBiquadFilter();
  filtre.type = "lowpass";
  filtre.Q.value = 3;
  filtre.frequency.setValueAtTime(140, t);
  filtre.frequency.exponentialRampToValueAtTime(1300, t + 1.05);
  filtre.frequency.exponentialRampToValueAtTime(180, t + 2.7);
  filtre.connect(sortie);
  for (const k of [1, 1.006, 1.5])
    voix(
      "sawtooth",
      [
        [0, 82 * k],
        [1.05, 110 * k]
      ],
      0,
      2.9,
      [
        [1, 0.07],
        [2.85, 0.0001]
      ],
      filtre
    );
  [330, 392, 440, 494, 587, 659].forEach((hz, i) => {
    const d = 0.15 + i * 0.13;
    voix("triangle", [[d, hz]], d, d + 0.3, [
      [d + 0.012, 0.075],
      [d + 0.28, 0.0001]
    ]);
  });
  voix(
    "sine",
    [
      [1.05, 340],
      [1.5, 80]
    ],
    1.05,
    1.75,
    [
      [1.07, 0.28],
      [1.7, 0.0001]
    ]
  );
  for (const hz of [440, 659, 880])
    voix("sine", [[1.05, hz]], 1.05, 3.2, [
      [1.12, 0.06],
      [3.15, 0.0001]
    ]);
  return () => {
    const n = ctx.currentTime;
    sortie.gain.setValueAtTime(sortie.gain.value, n);
    sortie.gain.linearRampToValueAtTime(0, n + 0.3);
  };
}
/* touche : un geste vient d'avoir lieu, le son est donc permis. */
function accueillir(touche = false) {
  finB?.(true);
  retenir(matinee());
  ecrireBienvenue();
  const racine = document.documentElement,
    guet = attente ? setInterval(() => attente || (clearInterval(guet), ecrireBienvenue()), 150) : 0; // le nom et la journée arrivent avec les données
  let parti = false,
    lance = false,
    minuterie = 0,
    faireTaire = null;
  const partir = net => {
    if (parti) return;
    parti = true;
    clearInterval(guet);
    clearTimeout(minuterie);
    removeEventListener("keydown", gesteB, true);
    veil.removeEventListener("click", gesteB);
    const ranger = () => {
      if (finB !== partir) return;
      finB = null;
      racine.classList.remove("accueillir", "bv-pret", "bv-joue", "bv-part");
      $("#bv-coeur").style.transform = "";
    };
    if (net === "ecourte" || net === true) faireTaire?.();
    if (net === true) return ranger();
    if (vue === "accueil") {
      const a = $("#bv-coeur").getBoundingClientRect(),
        b = toile.getBoundingClientRect();
      if (a.width && b.width)
        $("#bv-coeur").style.transform =
          `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.y + b.height / 2 - a.y - a.height / 2}px) scale(${b.width / a.width})`;
    }
    racine.classList.add("bv-part");
    setTimeout(ranger, 750);
  };
  const lancer = son => {
    if (parti || lance) return;
    lance = true;
    clearTimeout(minuterie);
    if (son && SONS)
      try {
        acM ||= new (window.AudioContext || window.webkitAudioContext)();
        acM.resume?.();
        faireTaire = sonReacteur(acM);
      } catch {}
    $("#bv-p").textContent = "Touche l'écran pour passer";
    racine.classList.remove("bv-pret");
    racine.classList.add("bv-joue");
    minuterie = setTimeout(partir, 4200);
  };
  const gesteB = e => {
    if (lance || e.key === "Escape") partir("ecourte");
    else lancer(true);
  };
  finB = partir;
  racine.classList.add("accueillir");
  racine.classList.remove("bv-pret", "bv-joue", "bv-part");
  void veil.offsetWidth; // l'animation repart de zéro
  addEventListener("keydown", gesteB, true);
  veil.addEventListener("click", gesteB);
  if (touche || !SONS) return lancer(touche);
  $("#bv-p").textContent = "Touche pour allumer";
  racine.classList.add("bv-pret");
  minuterie = setTimeout(lancer, 3000, false);
}
/* Au démarrage, puis quand l'appli, restée ouverte en fond depuis la veille, revient à l'écran sur l'accueil. */
function bienvenueDuJour() {
  if (reg().bienvenue === false) retenir("non");
  const prevue = document.documentElement.classList.contains("accueillir");
  if (reg().bienvenue === false || calme.matches) return document.documentElement.classList.remove("accueillir");
  if (prevue) accueillir();
}
addEventListener("visibilitychange", () => {
  if (document.hidden || finB || calme.matches || dejaVue()) return;
  if (vue === "accueil" && !document.body.classList.contains("causant") && !document.querySelector("dialog[open]"))
    accueillir();
});
