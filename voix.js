"use strict";
/* ============ Voix ============ */
const humeur = e => {
  etat = e;
  document
    .querySelectorAll("[data-lire]")
    .forEach(b => (b.textContent = e === "parole" && b.dataset.lire === lu ? "Arrêter" : "Écouter"));
  $("#humeur").textContent = { ecoute: "Je t'écoute", reflexion: "Je réfléchis", parole: "Je parle", repos: "" }[e];
  document.body.classList.toggle("actif-voix", e === "ecoute");
  $("#mic").setAttribute("aria-pressed", e === "ecoute");
  $("#ic").setAttribute("d", occupe ? "M7 7h10v10H7z" : "M12 19V5M6 11l6-6 6 6");
  $("#envoi").setAttribute("aria-label", occupe ? "Arrêter" : "Envoyer");
  if (calme.matches) requestAnimationFrame(tracer);
};
const nu = t =>
  t
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`]/g, "")
    .replace(/^\s*-\s+/gm, "")
    .trim();
/* --- La voix choisie. Dans Claude : ses voix. Ailleurs : les voix françaises que le navigateur donne. Deux choix séparés : ce ne sont pas les mêmes. ---
   Safari cache les voix téléchargées et montre parfois deux fois la même (github.com/readium/speech, docs/WebSpeech.md). */
let voixC = ["buttery", "airy", "glassy", "rounded"];
const cleVoix = () => (window.claude ? "voixClaude" : "voixAppareil"),
  PAYS = { FR: "France", CA: "Canada", BE: "Belgique", CH: "Suisse", LU: "Luxembourg" };
const VIEILLES = /^(?:eddy|flo|grandma|grandpa|grand-mere|grand-pere|jacques|reed|rocko|sandy|shelley)\b/; // Eloquence : des voix artificielles, installées d'office par Apple
function voixFr() {
  const D = new Map();
  for (const v of window.speechSynthesis?.getVoices() || []) {
    const lang = String(v.lang).replace("_", "-");
    if (!/^fr\b/i.test(lang)) continue;
    const nom =
        v.name
          .replace(/^Microsoft |^Android Speech Recognition and Synthesis from /g, "")
          .replace(/ Online| - French.*$| ?\([^()]*(?:\([^()]*\))?[^()]*\)/gi, "")
          .trim() || v.name,
      s = v.voiceURI + " " + v.name,
      pays = lang.slice(3, 5).toUpperCase();
    const q =
        /eloquence/i.test(s) || VIEILLES.test(sansAcc(nom))
          ? 0
          : /premium/i.test(s)
            ? 4
            : /enhanced|am[ée]lior|natural|google/i.test(s)
              ? 3
              : /super-compact/i.test(s)
                ? 1
                : 2,
      id = nom + "|" + lang;
    if (!(D.get(id)?.q >= q)) D.set(id, { id, v, nom, q, pays });
  }
  return [...D.values()].sort(
    (a, b) => !a.q - !b.q || (b.pays === "FR") - (a.pays === "FR") || b.q - a.q || a.nom.localeCompare(b.nom)
  );
}
/* [identifiant, nom, détail, à part] ; « » : le choix automatique. TEL : aucune voix imposée, l'iPhone prend celle de ses réglages,
   même téléchargée, que Safari ne montre pas aux pages (à l'essai : developer.apple.com/forums/thread/804648 pour iOS 26). */
const TEL = "iphone";
const choixVoix = () => {
  if (window.claude) return tts ? [["", "Celle de mes réglages Claude", ""], ...voixC.map(v => [v, majus(v), ""])] : [];
  const L = voixFr();
  return L.length
    ? [
        ["", "Automatique", L[0].nom + " en ce moment"],
        ...(iOS ? [[TEL, "Celle de mon iPhone", "choisie dans ses réglages"]] : []),
        ...L.map(x => [
          x.id,
          x.nom,
          [
            PAYS[x.pays] || "",
            x.q === 4
              ? "qualité supérieure"
              : /enhanced|am[ée]lior/i.test(x.v.voiceURI + x.v.name)
                ? "qualité améliorée"
                : ""
          ]
            .filter(Boolean)
            .join(", "),
          !x.q
        ])
      ]
    : [];
};
const voixChoisie = () => {
    const v = reg()[cleVoix()] || "";
    return choixVoix().some(o => o[0] === v) ? v : "";
  },
  DEBITS = [
    ["0.8", "Lente"],
    ["1", "Normale"],
    ["1.2", "Rapide"],
    ["1.4", "Très rapide"]
  ],
  debit = () => (DEBITS.some(d => d[0] === String(reg().debit)) ? reg().debit : 1);
const essayer = v =>
  lireVoix(`Bonjour${PRENOM ? " " + PRENOM : ""}. Je suis Cortex, et voici ma voix.`, "essai:" + v, true, v);
/* Des morceaux courts : une lecture de plus de 14 secondes peut s'arrêter en route dans Chrome (même source). */
function morceaux(x, n = 200) {
  const L = [];
  for (const p of x.split(/\n+/)) {
    let c = "";
    for (let s of p
      .trim()
      .replace(/([.!?…:;])\s+/g, "$1\n")
      .split("\n")) {
      while (s.length > n) {
        const i = s.lastIndexOf(" ", n);
        if (c) L.push(c);
        c = "";
        L.push(s.slice(0, i > 0 ? i : n));
        s = s.slice(i > 0 ? i : n).trim();
      }
      if (c && (c + " " + s).length > n) {
        L.push(c);
        c = s;
      } else c = (c + " " + s).trim();
    }
    if (c) L.push(c);
  }
  return L;
}
let lu = null,
  plat = false,
  sonOn = false,
  file = [];
const vocal = () => (plat ? sonOn : !!reg().voix);
async function lireVoix(t, id, clic, voix = voixChoisie()) {
  const x = nu(t);
  if (!x) return;
  lu = id;
  if (tts) {
    const L = [];
    for (const p of x.split(/\n+/)) {
      let r = p.trim();
      while (r.length > 1500) {
        let i = r.lastIndexOf(". ", 1500);
        i = i > 0 ? i + 1 : 1500;
        L.push({ text: r.slice(0, i) });
        r = r.slice(i).trim();
      }
      if (r) L.push({ text: r });
    }
    try {
      await tts.speak(L.length === 1 ? L[0].text : L, { language: "fr", rate: debit(), ...(voix && { voice: voix }) });
    } catch (e) {
      if (plat && !sonOn) {
        if (clic)
          avis(
            vue === "reglages" && !document.body.classList.contains("causant")
              ? "Ouvre Cortex, active le son en haut à droite, puis réessaie."
              : "Active d'abord le son avec le bouton en haut à droite."
          );
        return;
      }
      if (e?.code === "not_granted") {
        tts = null;
        majVoix();
      } else if (e?.code === "rate_limited") avis("Lecture vocale limitée pour l'instant.");
    }
  } else if (window.speechSynthesis && !window.claude) {
    speechSynthesis.cancel();
    const V = voixFr(),
      v = voix === TEL ? null : (V.find(o => o.id === voix) || V[0])?.v,
      L = (file = morceaux(x).map(m => {
        const u = new SpeechSynthesisUtterance(m);
        u.lang = v?.lang || "fr-FR";
        if (v) u.voice = v;
        u.rate = debit();
        return u;
      })); // file : gardée, sinon Safari peut perdre la fin
    const fin = () => {
      if (file === L && etat === "parole") humeur("repos");
    };
    L[0].onstart = () => {
      if (file === L) humeur("parole");
    };
    L.forEach(u => (u.onerror = fin));
    L.at(-1).onend = fin;
    L.forEach(u => speechSynthesis.speak(u));
  }
}
function taire() {
  try {
    tts?.stop();
  } catch {}
  try {
    if (!window.claude) window.speechSynthesis?.cancel();
  } catch {}
  if (etat === "parole") humeur("repos");
}
const aVoix = () => !!(tts || (window.speechSynthesis && !window.claude));
const majVoix = () => {
  const b = $("#voix");
  b.hidden = !aVoix() || plat;
  b.setAttribute("aria-pressed", !!reg().voix);
  b.textContent = reg().voix ? "Voix active" : "Voix";
};
/* La liste des voix arrive parfois après l'ouverture de la page, sans prévenir sur iPhone. */
if (!window.claude && window.speechSynthesis) {
  let n = 0;
  const v = () => {
    if (voixFr().length) peindreReglages();
    else if (n++ < 20) setTimeout(v, 300);
  };
  speechSynthesis.addEventListener?.("voiceschanged", () => peindreReglages());
  setTimeout(v, 300);
}
/* ============ Écouter ============ */
/* Dans Claude : sa dictée. Ailleurs : la reconnaissance du navigateur, ou le micro du clavier quand l'iPhone la refuse.
   WebKit ne la fournit pas aux applis de l'écran d'accueil (bugs.webkit.org, 225298) : elle y est présente mais échoue. */
const SR = (!window.claude && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null,
  iOS =
    /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let clavier = !window.claude && iOS && (!SR || navigator.standalone === true),
  dictee = false,
  rec = null,
  dit = "",
  ouie = false,
  tFin,
  tRien;
const DELAI = { depart: 12000, silence: 10000, pause: 1600 }; // depart : le temps d'accepter le micro
/* dit : ce qui est déjà acquis (dont un texte tapé avant). ouie : quelque chose a été entendu cette fois. */
const entendu = (t, fin) => {
  if (!t) return;
  ouie = true;
  $("#q").value = (dit + " " + t).trim();
  haut();
  if (fin) dit = (dit + " " + t).trim();
  clearTimeout(tFin);
  tFin = setTimeout(finir, DELAI.pause);
};
/* Rend le micro. Ce qui arrive encore de cette écoute est ignoré. */
function couper() {
  clearTimeout(tRien);
  const r = rec;
  rec = null;
  if (r) {
    r.onstart = r.onresult = r.onerror = r.onend = null;
    try {
      r.abort();
    } catch {}
  }
}
async function finir() {
  clearTimeout(tFin);
  if (etat !== "ecoute") return;
  if (dict)
    try {
      await dict.stop();
    } catch {}
  couper();
  const q = $("#q").value.trim();
  humeur("repos");
  dit = "";
  if (q && ouie) {
    $("#q").value = "";
    haut();
    demander(q, { voix: true });
  }
}
const RATE = {
  "not-allowed": "Micro refusé. Autorise-le pour ce site dans les réglages du navigateur.",
  "audio-capture": "Je n'ai pas accès au micro. Une autre appli l'utilise peut-être.",
  network: "La reconnaissance vocale n'a pas pu se connecter. Vérifie Internet, puis réessaie."
};
function rate(code) {
  couper();
  clearTimeout(tFin);
  humeur("repos");
  dit = "";
  if (code === "service-not-allowed" || code === "language-not-supported" || code === "muet") {
    if (iOS) clavier = true;
    return avis(
      iOS
        ? "Safari ne peut pas écouter ici. Touche encore le micro : tu dicteras avec le clavier."
        : "Ce navigateur ne peut pas écouter ici. Tu peux écrire."
    );
  }
  avis(RATE[code] || "Je n'ai rien entendu. Touche le micro, puis parle tout de suite.");
}
function ouvrirMicro() {
  const r = (rec = new SR());
  let debut = 0;
  const veille = (ms, code) => {
    clearTimeout(tRien);
    tRien = setTimeout(() => {
      if (rec === r && !ouie) rate(code);
    }, ms);
  };
  r.lang = "fr-FR";
  r.interimResults = r.continuous = true;
  r.onstart = () => {
    debut = Date.now();
    veille(DELAI.silence);
  };
  r.onresult = e => {
    let i = "";
    for (let k = e.resultIndex; k < e.results.length; k++) {
      const x = e.results[k];
      if (x.isFinal) entendu(x[0].transcript.trim(), true);
      else i += x[0].transcript;
    }
    if (i) entendu(i.trim());
  };
  r.onerror = e => rate(e.error);
  r.onend = () => (ouie ? finir() : rate(debut && Date.now() - debut > 800 ? "" : "muet")); // arrêt immédiat : le service est absent
  try {
    r.start();
    humeur("ecoute");
    veille(DELAI.depart, "muet");
  } catch {
    rate("muet");
  }
}
/* Le clavier ne s'ouvre que dans le geste lui-même : rien d'asynchrone avant focus(). */
function dicter() {
  dictee = true;
  $("#aide").hidden = false;
  $("#idees").hidden = true;
  $("#q").focus();
}
function finDictee() {
  const d = dictee;
  dictee = false;
  $("#aide").hidden = true;
  $("#idees").hidden = false;
  if (d) {
    $("#q").blur();
    try {
      speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    } catch {}
  }
  return d;
} // l'iPhone ne lit la réponse que si une lecture a commencé dans un geste
function ecouter() {
  if (occupe) return;
  if (etat === "ecoute") return finir();
  taire();
  dit = $("#q").value.trim();
  ouie = false;
  if (dict) {
    const p = dict.start();
    humeur("ecoute");
    p?.catch(e => {
      humeur("repos");
      if (e?.code === "not_granted") {
        dict = null;
        $("#mic").hidden = true;
        avis("Micro refusé. Tu peux toujours écrire.");
      } else if (e?.code !== "dismissed") avis("Le micro n'a pas démarré. Réessaie.");
    });
  } else if (clavier) dicter();
  else if (SR) ouvrirMicro();
}
