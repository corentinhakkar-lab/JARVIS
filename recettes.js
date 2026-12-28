/* Tes recettes : les écrire ou les coller, relier leurs ingrédients aux articles de Courses, et les garder.
   Une recette : S["rec-…"] = { n nom, p préparation, c cuisson, pour nombre de repas des quantités, l lignes écrites [{ t, id, q }], i quantités par repas, x lignes hors liste, s étapes, k enfant }.
   Un ingrédient à toi : S["art-…"] = { n, ray, u, lot, lib, prix }. Courses les ajoute à ses listes R et A sous « m-… » (fonction miens). Chargé après ticket.js. */
"use strict";

/* ============ 1. Lire une recette ============ */
const Recettes = (() => {
  const nu = Ticket.nu,
    virg = n => String(n).replace(".", ","),
    FR = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
  const MOTS = {
    un: 1,
    une: 1,
    deux: 2,
    trois: 3,
    quatre: 4,
    cinq: 5,
    six: 6,
    sept: 7,
    huit: 8,
    neuf: 9,
    dix: 10,
    douze: 12,
    demi: 0.5,
    "demi-": 0.5,
    "une demi": 0.5,
    "un demi": 0.5,
    quelques: null
  };
  const NB = "(?:\\d+\\s+\\d\\/\\d|\\d+\\s*[½¼¾⅓⅔]|\\d\\/\\d|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔])";
  const valeur = t => {
    t = t.trim();
    let m;
    if ((m = t.match(/^(\d+)\s+(\d)\/(\d)$/))) return +m[1] + m[2] / m[3];
    if ((m = t.match(/^(\d)\/(\d)$/))) return m[1] / m[2];
    if ((m = t.match(/^(\d*)\s*([½¼¾⅓⅔])$/))) return (+m[1] || 0) + FR[m[2]];
    return +t.replace(",", ".");
  };
  /* Les mesures, de la plus longue à la plus courte. */
  const CUIL = "(?:cuill?(?:[eèé]res?|\\.)?|cuil\\.?|c\\.?)\\s*(?:à|a)\\.?\\s*",
    FINM = "(?![a-zà-ÿ])\\.?";
  const UNITES = [
    ["cs", CUIL + "s(?:oupe)?" + FINM + "|c\\.?s" + FINM],
    ["cc", CUIL + "(?:c(?:af[ée])?|th[ée])" + FINM + "|c\\.?c" + FINM],
    ["kg", "kg\\b|kilos?\\b|kilogrammes?\\b"],
    ["g", "gr?\\b\\.?|grammes?\\b"],
    ["cl", "cl\\b|centilitres?\\b"],
    ["ml", "ml\\b|millilitres?\\b"],
    ["dl", "dl\\b|d(?:é|e)cilitres?\\b"],
    ["l", "l\\b|litres?\\b"],
    ["pincee", "pinc(?:é|e)es?\\b"],
    ["gousse", "gousses?\\b"],
    ["tete", "t(?:ê|e)tes?\\b"],
    ["tranche", "tranches?\\b"],
    ["boite", "bo(?:î|i)tes?\\b|conserves?\\b"],
    ["brique", "briques?\\b|briquettes?\\b"],
    ["pot", "pots?\\b"],
    ["sachet", "sachets?\\b"],
    ["paquet", "paquets?\\b"],
    ["botte", "bottes?\\b"]
  ];
  const RX = UNITES.map(([u, r]) => [u, new RegExp(`^(?:${r})`, "i")]);
  /* « 500 g de pommes de terre », « 2 c. à soupe d'huile », « Farine : 200 g ». { nom, n, u } ; n null : rien de dit. */
  function ligne(t) {
    let s = t
        .replace(/[\u00a0\u202f]/g, " ")
        .replace(/’/g, "'")
        .replace(/\s+/g, " ")
        .trim(),
      n = null,
      u = "",
      m;
    if ((m = s.match(new RegExp(`^(\\D+?)\\s*[:=]\\s*(${NB}.*)$`)))) s = m[2] + " " + m[1]; // « Farine : 200 g »
    if ((m = s.match(new RegExp(`^(?:environ\\s+)?(${NB})\\s*(?:(?:à|a|-)\\s*(${NB})\\s*(?=\\D))?`, "i")))) {
      n = m[2] ? (valeur(m[1]) + valeur(m[2])) / 2 : valeur(m[1]);
      s = s.slice(m[0].length);
    } else if (
      (m = s.match(/^(une? demi(?:e)?|demi(?:e)?|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze)[\s-]+/i))
    ) {
      n = MOTS[m[1].toLowerCase().replace(/demie$/, "demi")] ?? null;
      s = s.slice(m[0].length);
    }
    if (n !== null)
      for (const [k, r] of RX)
        if ((m = s.match(r))) {
          u = k;
          s = s.slice(m[0].length);
          break;
        }
    s = s
      .replace(/^\s*(?:(?:bonnes?|grosses?|gros|petites?|petits?|belles?|beaux|grandes?|grands?|rases?)\s+)*/i, " ")
      .replace(/^\s*(?:(?:de la|du|des|de)\s+|(?:de l'|d')\s*)/i, "")
      .replace(/\s+/g, " ")
      .trim();
    return { nom: s.replace(/\s*\([^)]*\)\s*/g, " ").trim() || s, n: n > 0 ? n : null, u };
  }
  /* Les noms courts d'une recette, que le ticket de caisse n'écrit jamais ainsi. */
  const COURTS = [
    ["sel", /^(?:gros |fleur de )?sel(?: fin)?\b/],
    ["lait", /^lait(?: entier| demi ecreme| de vache)?$/],
    ["creme", /^creme(?: (?:fraiche|liquide|entiere|fluide|epaisse|semi epaisse|legere))*$/],
    ["emm", /^(?:fromage|gruyere|emmental|comte)s? rapes?$|^emmental$/],
    ["yaourt", /^yaourts?(?: natures?)?$/],
    ["cafe", /^cafe$/],
    ["pain", /^pain(?: complet)?$/],
    ["cumin", /^cumin\b/],
    ["curry", /^curry\b|^poudre de curry$/],
    ["papri", /^paprika\b/],
    ["carotte", /^carottes? rapees?$/],
    ["beurre", /^beurre\b(?!.*cacah)/],
    ["poivre", /^poivre\b/],
    ["pdt", /^pommes? de terre\b/],
    ["ail", /^ail\b/],
    ["oignon", /^oignons?\b/],
    ["oeuf", /^(?:jaunes? d |blancs? d )?oeufs?\b/],
    ["tom", /^(?:pulpe de |coulis de )?tomates? (?:concassees?|pelees?|en des)\b|^pulpe de tomates?$/],
    ["hr", /^haricots? rouges?\b/],
    ["conc", /^concentre de tomates?\b/]
  ];
  /* L'article de Courses : le tien d'abord, puis les noms courts, puis ceux du ticket. */
  function article(nom, A, miens) {
    const k = nu(nom)
        .replace(
          /\b(?:frais|fraiches?|coupee?s?|hachee?s?(?! (?:de )?boeuf)|emincee?s?|bio|surgelee?s?|cuite?s?|crue?s?)\b/g,
          (x, i, t) => (/boeuf|steak|viande/.test(t) ? x : " ")
        )
        .replace(/\s+/g, " ")
        .trim(),
      M = miens.length ? Ticket.article(nom, miens) : {};
    if (M.id && miens.some(x => x[0] === M.id)) return M.id.slice(2);
    const c = COURTS.find(([, r]) => r.test(k));
    if (c) return c[0];
    const t = Ticket.article(nom);
    return t.id && !t.doute && A[t.id.slice(2)] ? t.id.slice(2) : "";
  }
  const duree = t => {
    const m = t.match(/(\d+)\s*h(?:eures?)?\s*(\d{1,2})?|(\d+)\s*(?:min|mn)/i);
    return m ? (m[3] ? +m[3] : m[1] * 60 + (+m[2] || 0)) : null;
  };
  /* Un texte copié d'un site ou d'un message : le nom, les temps, les ingrédients, les étapes. */
  function decouper(texte) {
    const r = { n: "", p: null, c: null, pour: "", ing: [], s: [] };
    let ou = "",
      vuTitre = false;
    for (let l of String(texte).split(/\r?\n/)) {
      l = l
        .replace(/[\u00a0\u202f]/g, " ")
        .replace(/^[\s\-–—•*·▢☐□◦‣✓]+/, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!l) continue;
      const k = nu(l);
      let m;
      if ((m = l.match(/\b(\d+)(?:\s*(?:à|-)\s*\d+)?\s*(?:personnes?|pers\b|parts?|portions?|couverts?)/i))) {
        if (!r.pour) r.pour = m[0];
        if (l.length < 45 && !/^\d+\s*(?:g|kg|cl|ml|l)\b/i.test(l)) {
          if (/^(?:les )?ingredients?/.test(k)) ou = "i";
          continue;
        }
      }
      if (/^(?:temps de )?(?:preparation|prepa?|cuisson|repos|temps total|total)\b.*\d/.test(k) && l.length < 60) {
        const a = l.match(/pr[ée]p\S*\D*?((?:\d+\s*h\D{0,8}\d{0,2})|\d+\s*(?:min|mn))/i),
          b = l.match(/cuisson\D*?((?:\d+\s*h\D{0,8}\d{0,2})|\d+\s*(?:min|mn))/i);
        if (a) r.p = duree(a[1]);
        if (b) r.c = duree(b[1]);
        if (a || b || /^(?:repos|temps total|total)/.test(k)) continue;
      }
      if (/^(?:les |liste des )?ingredients?\b.{0,20}$/.test(k)) {
        ou = "i";
        continue;
      }
      if (
        /^(?:la )?(?:preparation|etapes?|instructions?|realisation|methode|recette|deroule)(?: de (?:la|cette) recette)?$/.test(
          k
        )
      ) {
        ou = "s";
        continue;
      }
      if (
        /^(?:ustensiles?|materiel|difficulte|cout|facile|tres facile|bon marche|imprimer|partager|enregistrer|note|avis|commentaires?|photo|video)\b/.test(
          k
        ) &&
        l.length < 40
      )
        continue;
      if (/^(?:etape )?\d{1,2}$/.test(k)) {
        ou = "s";
        continue;
      }
      const num = /^(?:étape\s*)?\d{1,2}\s*(?:[.)\/:]|°)\s*(?=\D)/i.test(l) || /^étape\s*\d/i.test(l),
        q =
          !num &&
          new RegExp(`^(?:${NB}|une?|deux|trois|quatre|cinq|six|demi)(?=[\\s\\d]|k?g\\b|[cm]?l\\b)`, "i").test(l),
        nettoyee = l
          .replace(/^(?:étape\s*)?\d{1,2}\s*(?:[.)\/:]|°)\s*(?=\D)/i, "")
          .replace(/^étape\s*\d{1,2}\s*:?\s*/i, "");
      if (!vuTitre && !ou && !q && !num) {
        vuTitre = true;
        r.n = l.slice(0, 90);
        continue;
      }
      if (ou === "i" && !num && !(l.length > 90 && /[.!]$/.test(l))) r.ing.push(l);
      else if (ou === "s" || num) {
        ou = "s";
        r.s.push(nettoyee);
      } else if (q && l.length < 80 && !/[.!]$/.test(l)) r.ing.push(l);
      else if (r.ing.length && l.length > 25) {
        ou = "s";
        r.s.push(nettoyee);
      } else if (r.ing.length) r.ing.push(l);
    }
    return r;
  }
  /* Une ligne « sel, poivre » en fait deux. */
  const lignes = t =>
    String(t)
      .split(/\r?\n/)
      .map(l => l.replace(/^[\s\-–—•*·▢☐□]+/, "").trim())
      .filter(Boolean)
      .flatMap(l => (/^(?:gros )?sel\s*(?:,|et|&|\/)\s*poivre\.?$/i.test(l) ? ["Sel", "Poivre"] : [l]));
  const DIT = { cs: "c. à soupe", cc: "c. à café", pincee: "pincée", boite: "boîte", tete: "tête" },
    ecrire = (n, u) =>
      n == null
        ? ""
        : virg(Math.round(n * 100) / 100) +
          (u
            ? " " +
              (DIT[u] || u) +
              (n >= 2 && /^(?:pincee|boite|tete|gousse|tranche|brique|pot|sachet|paquet|botte)$/.test(u) ? "s" : "")
            : "");
  return { ligne, article, decouper, lignes, ecrire, duree };
})();

/* ============ 2. Le formulaire ============ */
{
  const I = window.interne,
    $ = i => document.getElementById(i),
    esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
    eur = n => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }),
    nombre = t => parseFloat(String(t).replace(/[\s€]/g, "").replace(",", ".")),
    pl = (n, a, b) => n + " " + (n > 1 ? b || a + "s" : a),
    arr = v => Math.round(v * 100) / 100,
    aMoi = id => /^m-/.test(id);
  let V = null; // la recette en cours d'écriture : { id, L: [{ t, id, q, n: nouvel article }] }
  const miensNoms = () =>
      Object.keys(I.A)
        .filter(aMoi)
        .map(k => ["i-" + k, I.A[k][0]]),
    NOUVEAU = "+",
    dit = u =>
      ({ g: "grammes", ml: "millilitres" })[u] ||
      (/^c\. /.test(u) ? u.replace("c.", "cuillères") : u + (/s$/.test(u) ? "" : "s"));

  /* Une quantité dans l'unité d'un article. null : on ne peut pas la convertir sans deviner. */
  function enUnite(a, conv, n, u) {
    const b = Ticket.nu(a[2]);
    if (!(n > 0)) return null;
    if (u === "cs" || u === "cc") {
      const ml = n * (u === "cs" ? 15 : 5);
      return b === "c a soupe"
        ? ml / 15
        : b === "c a cafe"
          ? ml / 5
          : b === "g" || b === "pincee"
            ? null
            : conv(ml, "ml");
    }
    if (u === "pincee") return b === "pincee" ? n : null;
    if (b === "pincee" && !u) return null;
    return conv(n, u);
  }
  /* Le paquet d'un nouvel article, écrit « 500 g », « 1 L » ou « 6 ». */
  function paquet(t) {
    const c = Ticket.quantite(t);
    if (!c) return null;
    if (c.v) {
      const v = c.v;
      return {
        u: c.base,
        lot: v,
        lib:
          "paquet " +
          (c.base === "g"
            ? v >= 1000
              ? String(v / 1000).replace(".", ",") + " kg"
              : v + " g"
            : v >= 1000
              ? String(v / 1000).replace(".", ",") + " L"
              : String(v / 10).replace(".", ",") + " cl")
      };
    }
    const n = c.pieces || c.n;
    return n > 0 && Number.isInteger(n) ? { u: "pièce", lot: n, lib: n > 1 ? "lot de " + n : "à la pièce" } : null;
  }
  function compte(l) {
    // { q par quantité écrite, a : l'article } ou { err }
    const x = Recettes.ligne((l.q || "").trim() + " x"),
      n = x.n,
      u = x.u;
    if (l.id === NOUVEAU) {
      const p = paquet(l.n.paq);
      if (!l.n.nom.trim()) return { err: "Donne un nom à cet article." };
      if (!p) return { err: "Écris comment il se vend : « 500 g », « 1 L » ou « 6 »." };
      const a = [l.n.nom.trim(), +l.n.ray, p.u, p.lot, p.lib, nombre(l.n.prix) || 0],
        M = { kg: ["g", 1000], g: ["g", 1], l: ["ml", 1000], dl: ["ml", 100], cl: ["ml", 10], ml: ["ml", 1] };
      if (n === null) return { a, err: `Quantité à écrire, en ${dit(p.u)}.` };
      const q = enUnite(
        a,
        (n, u) =>
          M[u]
            ? M[u][0] === p.u
              ? n * M[u][1]
              : null
            : p.u === "pièce"
              ? n
              : /^(?:paquet|sachet|boite|pot|brique)$/.test(u)
                ? n * p.lot
                : null,
        n,
        u
      );
      return q ? { q, a } : { a, err: `Je ne peux pas convertir : écris la quantité en ${dit(p.u)}.` };
    }
    const a = I.A[l.id];
    if (!a) return {};
    if (n === null) return { a, err: `Quantité à écrire, en ${dit(a[2])}.` };
    const q = enUnite(a, (n, u) => I.enUnite(l.id, n, u), n, u);
    return q ? { q, a } : { a, err: `Je ne peux pas convertir sans deviner : écris la quantité en ${dit(a[2])}.` };
  }
  function lire(t) {
    const x = Recettes.ligne(t),
      id = Recettes.article(x.nom, I.A, miensNoms());
    let q = Recettes.ecrire(x.n, x.u);
    if (!q && (id === "sel" || id === "poivre")) q = "2 pincées";
    return {
      t,
      id,
      q,
      n: { nom: x.nom ? x.nom[0].toUpperCase() + x.nom.slice(1, 60) : "", ray: 5, paq: "", prix: "" }
    };
  }
  /* Les lignes déjà vérifiées gardent leur choix tant que leur texte ne change pas. */
  function relire() {
    const R = [...V.L];
    V.L = Recettes.lignes($("rfi").value).map(t => {
      const i = R.findIndex(l => l.t === t);
      return i >= 0 ? R.splice(i, 1)[0] : lire(t);
    });
  }
  const pour = () => {
    const n = nombre($("rfr").value);
    return n > 0 && n <= 30 ? n : 1;
  };
  const prixDe = l => {
    const { q, a } = compte(l);
    return q ? (q * ((l.id === NOUVEAU ? a[5] : I.price(l.id)) || 0)) / a[3] : 0;
  };
  function effet(l) {
    const { q, a, err } = compte(l);
    if (err)
      return `<b class="d">${esc(err)}</b> Sinon, cette ligne reste dans la recette, mais pas dans la liste de courses.`;
    if (!q) return l.id ? "" : "Dans la recette, mais pas dans la liste de courses.";
    const p = prixDe(l);
    return (
      (l.id !== NOUVEAU && !/^(?:c\.|pinc)/.test(a[2]) && I.qty(l.id, q).replace(/\s/g, "") !== l.q.replace(/\s/g, "")
        ? I.qty(l.id, arr(q)) + ". "
        : "") + (p >= 0.005 ? "Environ " + eur(p) + "." : "Compté dans la liste.")
    );
  }
  function options(l) {
    const o = (v, t) => `<option value="${esc(v)}"${v === l.id ? " selected" : ""}>${esc(t)}</option>`,
      T = Object.keys(I.A).sort((a, b) => I.A[a][0].localeCompare(I.A[b][0], "fr"));
    return (
      o("", "Pas dans la liste de courses") +
      o(NOUVEAU, "Créer un article…") +
      `<optgroup label="Articles">${T.map(k => o(k, I.A[k][0])).join("")}</optgroup>`
    );
  }
  const neuf = (l, i) =>
    l.id !== NOUVEAU
      ? ""
      : `<div class="rfn"><label class="fld">Nom<input data-n="nom" maxlength="60" value="${esc(l.n.nom)}"></label><label class="fld">Rayon<select data-n="ray">${I.RAY.map((r, k) => `<option value="${k}"${k === +l.n.ray ? " selected" : ""}>${esc(r)}</option>`).join("")}</select></label><label class="fld">Vendu par<input data-n="paq" placeholder="500 g, 1 L, 6…" autocomplete="off" value="${esc(l.n.paq)}"></label><label class="fld">Prix (€)<input data-n="prix" inputmode="decimal" autocomplete="off" value="${esc(l.n.prix)}"></label></div>`;
  function peindreL() {
    $("rfl").innerHTML = V.L.map(
      (l, i) =>
        `<div class="rfx" data-i="${i}"><b>${esc(l.t)}</b><select data-a aria-label="Article pour ${esc(l.t)}">${options(l)}</select>${neuf(l, i)}<div class="tkq"${l.id ? "" : " hidden"}><input data-q value="${esc(l.q)}" placeholder="Quantité" autocomplete="off" aria-label="Quantité, ${esc(l.t)}"><span class="m"></span></div></div>`
    ).join("");
    maj();
  }
  function maj() {
    V.L.forEach((l, i) => {
      const e = document.querySelector(`.rfx[data-i="${i}"] .tkq`);
      if (!e) return;
      e.hidden = !l.id;
      e.lastElementChild.innerHTML = effet(l);
    });
    const ok = V.L.filter(l => compte(l).q).length,
      p = V.L.reduce((a, l) => a + prixDe(l), 0) / pour();
    $("rfb").textContent = V.L.length
      ? `${pl(V.L.length, "ingrédient")}, ${ok} dans la liste de courses. Environ ${eur(p)} par repas.`
      : "Écris un ingrédient par ligne. Chacun est relié à un article, pour la liste et le budget.";
  }
  const sale = () =>
      V &&
      (relire(), 1) &&
      JSON.stringify([V.L, ...["rfa", "rfp", "rfc", "rfr", "rfs", "rfk"].map(i => $(i).value)]) !== V.depart,
    photo = () => JSON.stringify([V.L, ...["rfa", "rfp", "rfc", "rfr", "rfs", "rfk"].map(i => $(i).value)]);
  function remplir({ n = "", p = "", c = "", pour = 1, ing = [], s = [], k = "" }) {
    $("rfa").value = n;
    $("rfp").value = p ?? "";
    $("rfc").value = c ?? "";
    $("rfr").value = String(pour).replace(".", ",");
    $("rfi").value = ing.join("\n");
    $("rfs").value = s.join("\n");
    $("rfk").value = k;
  }
  /* id : une recette à toi, à modifier. x : de quoi remplir une nouvelle recette. */
  function ouvrir(id = null, x = {}) {
    const o = id && I.S["rec-" + id.slice(2)];
    if (id && !o) return;
    V = { id: o ? id : null, L: [] };
    remplir(o ? { ...o, ing: o.l.map(l => l.t) } : x);
    if (o) V.L = o.l.map(l => ({ ...lire(l.t), id: l.id && I.A[l.id] ? l.id : "", q: l.q || "" }));
    relire();
    $("rft").textContent = o ? "Modifier la recette" : "Nouvelle recette";
    $("rfe").textContent = x.pourDit ? `Le texte dit « ${x.pourDit} ». Écris combien de vos repas cela fait.` : "";
    $("rf").hidden = false;
    $("rfo").hidden = true;
    peindreL();
    V.depart = photo();
    $("rf").scrollIntoView();
  }
  const fermer = () => {
    V = null;
    $("rf").hidden = true;
    $("rfo").hidden = false;
  };
  function recevoir(t) {
    const r = Recettes.decouper(t);
    if (!r.ing.length && !r.s.length)
      return ($("rfe").textContent = "Je n'y reconnais pas de recette. Écris les ingrédients un par ligne.");
    ouvrir(null, { n: r.n, p: r.p, c: r.c, ing: Recettes.lignes(r.ing.join("\n")), s: r.s, pourDit: r.pour });
    $("rfe").textContent =
      `${pl(r.ing.length, "ingrédient")} et ${pl(r.s.length, "étape")} lus. ` +
      (r.pour
        ? `Le texte dit « ${r.pour} » : écris combien de vos repas cela fait.`
        : "Vérifie tout avant d'enregistrer.");
    V.depart = "";
  }
  function enregistrer() {
    const n = $("rfa").value.trim();
    if (!n) {
      $("rfe").textContent = "Donne un nom à la recette.";
      return $("rfa").focus();
    }
    relire();
    if (!V.L.length) {
      $("rfe").textContent = "Écris au moins un ingrédient.";
      return $("rfi").focus();
    }
    const meme = Object.keys(I.R).find(k => k !== V.id && Ticket.nu(I.R[k].n) === Ticket.nu(n));
    if (meme) {
      peindreL();
      $("rfe").textContent = "Une recette porte déjà ce nom. Choisis-en un autre.";
      return $("rfa").focus();
    }
    const N = pour(),
      i = {},
      x = [],
      l = [],
      uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    for (const z of V.L) {
      const { q, a } = compte(z);
      let id = z.id;
      if (q && id === NOUVEAU) {
        const pareil = Object.keys(I.A).find(k => Ticket.nu(I.A[k][0]) === Ticket.nu(a[0]) && I.A[k][2] === a[2]);
        if (pareil) id = pareil;
        else {
          const k = uid();
          I.put("art-" + k, { n: a[0], ray: a[1], u: a[2], lot: a[3], lib: a[4], prix: a[5] });
          id = "m-" + k;
        }
      }
      if (q) i[id] = Math.round(((i[id] || 0) + q / N) * 1000) / 1000;
      else {
        x.push(z.t);
        if (id === NOUVEAU) id = "";
      }
      l.push({ t: z.t, id, q: z.q });
    }
    const t = v => {
        const n = Math.round(nombre(v));
        return n > 0 && n < 1500 ? n : 0;
      },
      cle = V.id ? V.id.slice(2) : uid(),
      nouveau = !V.id;
    I.put("rec-" + cle, {
      n: n.slice(0, 90),
      p: t($("rfp").value),
      c: t($("rfc").value),
      pour: N,
      l,
      i,
      x,
      s: $("rfs")
        .value.split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean),
      k: $("rfk").value.trim()
    });
    I.menage();
    fermer();
    I.all("m-" + cle);
    $("rfm").textContent = nouveau
      ? `« ${n} » est enregistrée. Pour la mettre au menu : Menus, puis « Changer ».`
      : `« ${n} » est à jour. La liste et le budget suivent.`;
    $("rfm").hidden = false;
    scrollTo(0, 0);
  }
  $("rfo").onclick = () => {
    $("rfm").hidden = true;
    ouvrir();
  };
  $("rfz").onclick = async () => {
    let t = "";
    try {
      t = await navigator.clipboard.readText();
    } catch {}
    if (t.trim()) return recevoir(t);
    $("rfe").textContent = "Colle les ingrédients dans leur case, un par ligne, puis les étapes dans la leur.";
    $("rfi").focus();
  };
  /* Une recette entière collée dans la case des ingrédients est répartie toute seule. */
  $("rfi").onpaste = e => {
    const t = e.clipboardData?.getData("text") || "";
    if (!$("rfi").value.trim() && /\n/.test(t) && Recettes.decouper(t).s.length) {
      e.preventDefault();
      recevoir(t);
    }
  };
  /* Relu un peu après la frappe, jamais au moment de quitter la case : la page bougerait sous le doigt, et l'appui sur « Enregistrer » serait perdu. */
  let att;
  $("rfi").oninput = () => {
    clearTimeout(att);
    att = setTimeout(() => {
      if (V) {
        relire();
        peindreL();
      }
    }, 350);
  };
  $("rfr").oninput = maj;
  const ici = e => {
    const d = e.target.closest(".rfx");
    return d && V?.L[+d.dataset.i];
  };
  $("rfl").addEventListener("input", e => {
    const l = ici(e),
      t = e.target;
    if (!l) return;
    if ("q" in t.dataset) l.q = t.value;
    else if (t.dataset.n && t.tagName === "INPUT") l.n[t.dataset.n] = t.value;
    else return;
    maj();
  });
  $("rfl").addEventListener("change", e => {
    const l = ici(e),
      t = e.target;
    if (!l) return;
    if ("a" in t.dataset) {
      l.id = t.value;
      const i = t.closest(".rfx").dataset.i;
      peindreL();
      document
        .querySelector(`.rfx[data-i="${i}"] ${l.id === NOUVEAU ? "[data-n=paq]" : l.id ? "[data-q]" : "[data-a]"}`)
        ?.focus();
    } else if (t.dataset.n === "ray") {
      l.n.ray = +t.value;
      maj();
    }
  });
  $("rfok").onclick = enregistrer;
  $("rfno").onclick = () => {
    if (!sale() || confirm("Fermer sans enregistrer cette recette ?")) fermer();
  };
  addEventListener("keydown", e => {
    if (e.key === "Escape" && V && !sale()) fermer();
  });
  $("recs").addEventListener("click", e => {
    const b = e.target.closest("[data-rm],[data-rs]");
    if (!b) return;
    $("rfm").hidden = true;
    if (b.dataset.rm) return ouvrir(b.dataset.rm);
    const id = b.dataset.rs,
      r = I.R[id],
      w = [0, 1, 2, 3].filter(w => I.plan(w).includes(id));
    if (
      !confirm(
        `Supprimer « ${r.n} » ?${w.length ? ` Elle est au menu ${w.length > 1 ? "des semaines" : "de la semaine"} ${w.map(x => x + 1).join(", ")} : le repas proposé au départ la remplacera.` : ""}`
      )
    )
      return;
    I.oter("rec-" + id.slice(2));
    I.menage();
    if (V?.id === id) fermer();
    I.all();
  });
  Object.assign(I, {
    nouvelleRecette: x => {
      if (V && sale()) return $("rf").scrollIntoView();
      $("rfm").hidden = true;
      ouvrir(null, x);
    },
    recevoirRecette: recevoir
  });
}
