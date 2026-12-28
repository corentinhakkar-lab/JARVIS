/* Santé : pas, sommeil et poids copiés par le raccourci du téléphone, une ligne par relevé :
     SANTE pas | date | valeur        SANTE sommeil | début | fin | phase        SANTE poids | date | valeur
   Une page web ne peut pas lire l'app Santé : c'est l'app Raccourcis qui copie, et on colle ici. Ce qui a été noté à la main n'est jamais remplacé.
   Chargé après calendrier.js, dont il utilise la lecture des dates. */
"use strict";
const Sante = (() => {
  const SORTES = {
    pas: /^(?:pas|steps?|nombre de pas|step count)$/,
    sommeil: /^(?:sommeil|sleep|analyse du sommeil|sleep analysis)$/,
    poids: /^(?:poids|weight|masse corporelle|body mass|weight body mass)$/
  };
  /* « 8 543 », « 8,543.2 », « 78,4 kg ». entier : trois chiffres après un point ou une virgule sont des milliers. */
  function num(t, entier) {
    const m = String(t)
      .replace(/[\s\u00a0\u202f'’]/g, "")
      .match(/^\d[\d.,]*/);
    if (!m) return null;
    let x = m[0].replace(/[.,]$/, "");
    const v = x.lastIndexOf(","),
      p = x.lastIndexOf(".");
    if (v >= 0 && p >= 0) {
      const d = Math.max(v, p);
      x = x.slice(0, d).replace(/[.,]/g, "") + "." + x.slice(d + 1);
    } else if (entier && /^\d{1,3}(?:[.,]\d{3})+$/.test(x)) x = x.replace(/[.,]/g, "");
    else x = x.replace(",", ".");
    return isFinite(+x) ? +x : null;
  }
  /* Sépare les lignes de santé des événements du calendrier. */
  function trier(txt) {
    const r = { reste: [], pas: {}, poids: {}, nuits: {}, lignes: 0, nonLus: 0 },
      N = {};
    if (/BEGIN:VCALENDAR/.test(txt)) return { ...r, reste: [txt] };
    for (const l of txt.split(/\r?\n/)) {
      let c = l.split(/\s*[|\t]\s*/).map(x => x.trim()),
        t = Calendrier.nu(c[0]);
      if (t === "sante" && c.length > 1) {
        c = c.slice(1);
        t = "sante " + Calendrier.nu(c[0]);
      }
      const sur = /^sante\b/.test(t),
        nom = t.replace(/^sante ?/, ""),
        k = Object.keys(SORTES).find(k => SORTES[k].test(nom));
      if (!k) {
        if (sur) r.nonLus++;
        else r.reste.push(l);
        continue;
      }
      const V = c.slice(1).filter(Boolean),
        D = V.map(Calendrier.dateDite),
        dates = D.filter(Boolean),
        autres = V.filter((_, i) => !D[i]),
        non = () => {
          if (sur) r.nonLus++;
          else r.reste.push(l);
        };
      if (k === "sommeil") {
        if (
          dates.length < 2 ||
          (!sur && !autres.length) ||
          dates[1].d <= dates[0].d ||
          dates[1].d - dates[0].d > 864e5
        ) {
          non();
          continue;
        }
        const a = +dates[0].d,
          b = +dates[1].d,
          d = iso(new Date((a + b) / 2 + 216e5)),
          p = Calendrier.nu(autres.join(" "));
        if (!/eveil|awake|reveil/.test(p)) (N[d] ||= []).push([a, b, /\blit\b|\bbed\b/.test(p)]);
        r.lignes++;
        continue;
      } // la nuit compte pour le jour du réveil : on change de jour à 18 h
      const v = dates.length ? num(autres.find(x => num(x, k === "pas") !== null) ?? "", k === "pas") : null;
      if (v === null) {
        non();
        continue;
      }
      const d = iso(dates[0].d);
      r.lignes++;
      if (k === "pas") r.pas[d] = (r.pas[d] || 0) + v;
      else {
        const kg = /\b(?:lb|lbs|livres?)\b/i.test(autres.join(" ")) ? v * 0.45359237 : v;
        if (!r.poids[d] || dates[0].d >= r.poids[d].h) r.poids[d] = { h: +dates[0].d, kg: Math.round(kg * 10) / 10 };
      }
    }
    /* Les phases se chevauchent, et deux appareils peuvent noter la même nuit : on compte chaque minute une fois. Sans phase de sommeil, le temps passé au lit. */
    for (const d in N) {
      const dodo = N[d].filter(x => !x[2]),
        L = (dodo.length ? dodo : N[d]).sort((a, b) => a[0] - b[0]);
      let s = 0,
        fin = 0;
      for (const [a, b] of L) {
        s += Math.max(0, b - Math.max(a, fin));
        fin = Math.max(fin, b);
      }
      const h = Math.round(s / 36e3) / 100;
      if (h >= 1) r.nuits[d] = { h: Math.min(14, h), lit: !dodo.length };
    }
    for (const d in r.pas) r.pas[d] = Math.round(r.pas[d]);
    return r;
  }
  /* Le premier jour d'une copie est souvent coupé (« les 7 derniers jours » partent de l'heure qu'il est) : on ne le prend que s'il est seul. */
  const jours = o => {
    const L = Object.keys(o)
      .filter(d => d <= td())
      .sort();
    return L.length > 1 ? L.slice(1) : L;
  };
  async function reprendre(r) {
    const avant = JSON.stringify([S.sleep, S.sleepS, S.pas]),
      a = { pas: 0, nuits: 0, gardees: 0, lit: 0, poids: 0, err: "" };
    S.pas ||= {};
    S.sleepS ||= {};
    for (const d of jours(r.pas))
      if (r.pas[d] > 0 && r.pas[d] < 2e5) {
        S.pas[d] = Math.max(S.pas[d] || 0, r.pas[d]);
        a.pas++;
      }
    for (const d of jours(r.nuits)) {
      if (S.sleep[d] && !S.sleepS[d]) {
        a.gardees++;
        continue;
      }
      S.sleep[d] = r.nuits[d].h;
      S.sleepS[d] = 1;
      a.nuits++;
      if (r.nuits[d].lit) a.lit++;
    }
    save();
    draw();
    const P = Object.entries(r.poids)
      .filter(([d]) => d <= td())
      .map(([d, x]) => [d, x.kg]);
    let pese = [];
    if (P.length)
      try {
        pese = await pont.poids(P);
        a.poids = pese.length;
      } catch (e) {
        a.err = e?.message || "";
      }
    a.annuler = async () => {
      [S.sleep, S.sleepS, S.pas] = JSON.parse(avant).map(x => x || {});
      if (pese.length) await pont.poids(pese, true);
      save();
      draw();
    };
    return a;
  }
  const n2 = (n, un, des) => n + " " + (n > 1 ? des : un);
  const dire = (a, r) => {
    const L = [
      a.pas && `pas de ${n2(a.pas, "jour", "jours")}`,
      a.nuits &&
        `sommeil de ${n2(a.nuits, "nuit", "nuits")}${a.lit ? ` (${a.lit === a.nuits ? "d'après le temps passé au lit" : n2(a.lit, "d'après le temps passé au lit", "d'après le temps passé au lit")})` : ""}`,
      a.poids && n2(a.poids, "pesée", "pesées")
    ].filter(Boolean);
    return (
      `Santé : ${L.length ? L.join(", ") : "rien de nouveau"}.` +
      (a.gardees
        ? ` ${n2(a.gardees, "nuit notée", "nuits notées")} à la main, gardée${a.gardees > 1 ? "s" : ""}.`
        : "") +
      (a.err ? ` Poids non repris : ${a.err}` : "") +
      (r.nonLus ? ` ${n2(r.nonLus, "ligne de santé non lue", "lignes de santé non lues")}.` : "")
    );
  };
  /* La carte des pas, dans Aujourd'hui : elle n'apparaît qu'avec des données. */
  const nf = v => Math.round(v).toLocaleString("fr-FR");
  function carte(d) {
    const p = S.pas || {},
      J = [6, 5, 4, 3, 2, 1, 0].map(i => ad(d, -i));
    if (!J.some(k => p[k])) return "";
    const H = J.slice(0, 6).filter(k => p[k]),
      mx = Math.max(...J.map(k => p[k] || 0));
    return `<div class="panel"><div class="tete"><h3>Pas</h3><span class="sub">${H.length ? `moy. ${nf(H.reduce((a, k) => a + p[k], 0) / H.length)} sur ${n2(H.length, "jour", "jours")}` : ""}</span></div><div class="num">${p[d] ? nf(p[d]) : "—"}</div><div class="sub">${p[d] ? "Aujourd'hui, à la dernière reprise" : "Pas encore repris aujourd'hui"}</div><div class="mb pasb">${J.map(k => `<i class="${p[k] ? "on" : ""}" style="height:${Math.max(8, ((p[k] || 0) / mx) * 100)}%" title="${dLong(k)} : ${p[k] ? nf(p[k]) + " pas" : "rien"}"></i>`).join("")}</div><div class="mbl pasb">${J.map((k, i) => `<span class="${i === 6 ? "on" : ""}">${i === 6 ? "Auj." : "LMMJVSD"[wd(P(k))]}</span>`).join("")}</div></div>`;
  }
  const AIDE = `<details class="aide"><summary>Y ajouter pas, sommeil et poids</summary><ol class="sub"><li>Dans le même raccourci, avant « Copier dans le Presse-papiers », ajoute l'action qui recherche des <b>échantillons de santé</b>. Type : Pas. Filtre : date de début dans les 8 derniers jours. Regroupe par jour.</li><li>Ajoute « Répéter chaque élément », et dans la boucle un « Texte » : <b>SANTE pas | Date de début | Valeur</b>, avec les deux derniers pris dans l'élément répété.</li><li>Recommence avec le type Sommeil, sans regrouper : <b>SANTE sommeil | Date de début | Date de fin | Valeur</b>.</li><li>Puis avec le type Poids : <b>SANTE poids | Date de début | Valeur</b>.</li><li>Dans « Copier dans le Presse-papiers », mets les résultats des quatre répétitions, un par ligne.</li><li>Au premier lancement, l'iPhone demande l'accès à Santé : accepte.</li></ol><p class="sub">Les noms exacts des actions changent un peu selon la version d'iOS. Une nuit notée à la main n'est jamais remplacée.</p></details>`;
  return { trier, reprendre, dire, carte, AIDE, num };
})();
/* La page est déjà dessinée : la carte des pas arrive maintenant. */
if (tab === "o" && Object.keys(S.pas || {}).length) draw();
