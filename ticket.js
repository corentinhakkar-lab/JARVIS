/* Ticket de caisse : lire le texte copié depuis une photo, reconnaître les articles, et tout faire vérifier avant de noter.
   Le texte est lu ici, sur l'appareil. Chargé après le script de Courses, dont il utilise les données (window.interne). */
"use strict";

/* ============ 1. Lire ============ */
const Ticket = (() => {
  const nu = s =>
      String(s ?? "")
        .replace(/œ/gi, "oe")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9%]+/g, " ")
        .trim(),
    arr = v => Math.round(v * 100) / 100,
    num = s => +String(s).replace(/\s/g, "").replace(",", ".");
  const M = "(-?\\d{1,4}[.,]\\d{2})(?!\\d)",
    EU = "\\s*(?:€|eur\\b|e\\b)?";
  const PRIX = new RegExp(`^${M}${EU}\\s*(?:[(*]?[a-z0-9]{1,2}%?[)*]?)?\\s*-?$`, "i"),
    FIN = new RegExp(`^(.*?\\S)[\\s.:_]*\\s${M}${EU}\\s*(?:[(*]?[a-z]?\\d?[)*]?)?\\s*(-)?$`, "i"),
    COLLE = new RegExp(`^(.*[a-z%)])${M}${EU}$`, "i");
  const FOIS = new RegExp(
      `^(\\d{1,3})\\s*(?:[x*×]|pc?s?\\s*[x*×]?)\\s*${M}${EU}(?:\\s*(?:/\\s*(?:p\\w*|u\\w*))?\\s*=?\\s+${M}${EU})?\\s*[a-z0-9]?$`,
      "i"
    ),
    FOIS2 = new RegExp(`^${M}${EU}\\s*[x*×]\\s*(\\d{1,3})(?!\\s*[.,\\d])(?:\\s*=?\\s*${M}${EU})?\\s*[a-z0-9]?$`, "i"),
    POIDS = new RegExp(
      `^(\\d{1,2}[.,]\\d{1,3})\\s*kg\\s*(?:[x*×à]|a)?\\s*${M}${EU}\\s*(?:/|le|par)?\\s*(?:kg|kilo)?\\s*=?(?:\\s*${M}${EU})?\\s*[a-z0-9]?$`,
      "i"
    );
  const SOUS = /\b(?:sous ?-? ?total|s total|total (?:ht|tva|remises?|avantages?|economies?|fidelite|eligible)|dont)\b/,
    TOTAL =
      /^(?:.{0,4}\b)?(?:total|montant (?:du|a payer|total|ttc|reel)|net a payer|a payer|reste a payer|somme due)\b/,
    PAYER = /\b(?:a payer|montant du|somme due)\b/;
  const PAYE =
      /^(?:cb|carte (?:bancaire|bleue|credit)|visa|mastercard|especes?|cheques?|(?:ticket|titres?|carte)s? (?:resto|restaurant)|paiement|reglement|paye|rendu|monnaie|sans contact|contactless|debit|montant reel)\b/,
    REMISE =
      /\b(?:remises?|reduc\w*|promo(?:tion)?s?|avantages?|bon (?:de )?(?:reduction|achat)|rabais|coupon|offerte?s?|immediate?|cagnott\w*|lidl plus)\b|^-?\d+ ?%/;
  const BRUIT =
    /\b(?:tel|siret|siren|rcs|naf|ape|www|http|merci|bienvenue|caissiere?|caisse|hotesse|tickets?|factures?|clients?|fidelite|horaires?|ouvert|rue|avenue|boulevard|cedex|transaction|autorisation|aid|bientot|conservez|echanges?|duplicata|nombre d|magasin|visite|tva|ht|ttc|taux|arc|iban|sas|sarl)\b|^\d{5} [a-z]|^(?:designation|description|article|prix(?: unitaire| ttc)?|montant|qte|quantite|eur|euros?|e|p ?u|libelle)$|\b\d+ articles?\b|^(?:\d+ ?)+$|\d{2} \d{2} \d{2} \d{2}/;
  const RAYON =
    /^(?:[>*#= -]*)(?:fruits?(?: et | )legumes?|legumes?|fruits|epicerie(?: \w+)?|cremerie|frais|produits? (?:frais|laitiers?)|boucherie|charcuterie|volaille|surgeles?|boissons?|liquides?|boulangerie|patisserie|hygiene|entretien|bazar|droguerie|poissonnerie|maree|traiteur|parfumerie|bebe|animalerie|textile|marche|alimentaire|non alimentaire)$/;
  const MAGASINS = [
    ["carrefour", "Carrefour"],
    ["leclerc", "Leclerc"],
    ["lidl", "Lidl"],
    ["aldi", "Aldi"],
    ["auchan", "Auchan"],
    ["intermarche", "Intermarché"],
    ["super u|hyper u|u express|systeme u", "Super U"],
    ["monoprix", "Monoprix"],
    ["casino", "Casino"],
    ["franprix", "Franprix"],
    ["picard", "Picard"],
    ["biocoop", "Biocoop"],
    ["grand frais", "Grand Frais"],
    ["cora", "Cora"],
    ["match", "Match"],
    ["netto", "Netto"],
    ["costco", "Costco"],
    ["naturalia", "Naturalia"],
    ["spar", "Spar"],
    ["vival", "Vival"],
    ["action", "Action"]
  ];

  const ENSEIGNE = new RegExp(
    `^(?:e )?(?:${MAGASINS.map(m => m[0]).join("|")})(?: (?:market|city|express|contact|drive|super|hyper|supermarches?|france|sas?))*$`
  );

  /* Une date de ticket : jour d'abord, dans l'année écoulée. */
  function dateDe(L, T) {
    for (const l of L)
      for (const m of l.matchAll(/(?<!\d)(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d\d|\d\d)(?!\d)/g)) {
        const a = +m[3] < 100 ? 2000 + +m[3] : +m[3],
          d = new Date(Date.UTC(a, m[2] - 1, +m[1]));
        if (d.getUTCMonth() !== m[2] - 1 || d.getUTCDate() !== +m[1]) continue;
        const s = d.toISOString().slice(0, 10),
          e = (Date.parse(T) - d) / 864e5;
        if (e >= 0 && e < 370) return s;
      }
    return "";
  }
  /* Ce que contient le paquet, d'après son nom : « 6X1L », « 500G », « X12 ». v en g ou en ml, pour un paquet. */
  function contenu(nom) {
    const K = {
        kg: ["g", 1000],
        kilo: ["g", 1000],
        g: ["g", 1],
        gr: ["g", 1],
        l: ["ml", 1000],
        litre: ["ml", 1000],
        cl: ["ml", 10],
        ml: ["ml", 1]
      },
      un = "(kg|kilo|gr?|litre|l|cl|ml)(?![a-z])";
    let m;
    const t = nom
        .replace(/,/g, ".")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase(),
      r = {};
    if ((m = t.match(new RegExp(`(\\d{1,2})\\s*[x*×]\\s*(\\d+(?:\\.\\d+)?)\\s*${un}`)))) {
      const [b, x] = K[m[3]];
      r.pieces = +m[1];
      r.v = +m[1] * m[2] * x;
      r.base = b;
    } else {
      if ((m = t.match(new RegExp(`(?<![\\d.])(\\d+(?:\\.\\d+)?)\\s*${un}`)))) {
        const [b, x] = K[m[2]];
        r.v = m[1] * x;
        r.base = b;
      }
      if (
        (m = t.match(
          /\bx\s?(\d{1,2})\b(?!\s*\.)|\b(\d{1,2})\s*(?:tr(?:anches?)?|oeufs?|pieces?|pcs?|pots?)\b|\b(?:boite|lot|barquette|filet) de (\d{1,2})\b/
        ))
      )
        r.pieces = +(m[1] || m[2] || m[3]);
    }
    return r;
  }

  /* Chaque ligne devient un signe : article avec ou sans prix, prix seul, quantité, total, remise. Le bruit disparaît. */
  function signes(L) {
    const S = [];
    let apres = false;
    for (let l of L) {
      l = l
        .replace(/[|\u00a0\u202f]/g, " ")
        .replace(/[\u2212\u2013]/g, "-")
        .replace(/(\d)\s?([.,])\s?(\d{2})(?!\d)/g, "$1$2$3")
        .replace(/^[\s>*#=•]+|[\s*=]+$/g, "")
        .trim();
      if (!l) continue;
      let m;
      if ((m = l.match(POIDS))) {
        S.push({ t: "q", kg: num(m[1]), pu: num(m[2]), tot: m[3] ? num(m[3]) : null });
        continue;
      }
      if ((m = l.match(FOIS))) {
        S.push({ t: "q", n: +m[1], pu: num(m[2]), tot: m[3] ? num(m[3]) : null });
        continue;
      }
      if ((m = l.match(FOIS2))) {
        S.push({ t: "q", n: +m[2], pu: num(m[1]), tot: m[3] ? num(m[3]) : null });
        continue;
      }
      if ((m = l.match(PRIX))) {
        S.push({ t: "p", v: /-\s*$/.test(l) ? -Math.abs(num(m[1])) : num(m[1]) });
        continue;
      }
      let v = null,
        nom = l;
      if ((m = l.match(FIN) || l.match(COLLE))) {
        nom = m[1];
        v = num(m[2]) * (m[3] ? -1 : 1);
      }
      const k = nu(nom.replace(/\d+[.,]\d{2}\s*(?:€|eur)/gi, " "));
      if (!/[a-z]{2}/.test(k)) {
        if (v != null) S.push({ t: "p", v });
        continue;
      }
      const sorte = SOUS.test(k)
        ? "sous"
        : TOTAL.test(k)
          ? "total"
          : PAYE.test(k)
            ? "paye"
            : REMISE.test(k) || v < 0
              ? "remise"
              : BRUIT.test(k)
                ? "bruit"
                : "art";
      if (sorte === "total" && v != null) apres = true;
      if (sorte === "bruit" || (v == null && (RAYON.test(k) || ENSEIGNE.test(k)))) continue;
      if (apres && sorte === "art") continue;
      /* « POMMES 2,99 x 2 » ou « POMMES 0,845 kg x 1,99 » : la quantité est restée dans le nom. */
      const x = { t: "l", sorte, nom, v };
      if (sorte === "art") {
        if ((m = nom.match(new RegExp(`^(.*?\\S)\\s+${M}${EU}\\s*[x*×]\\s*(\\d{1,3})$`, "i"))))
          Object.assign(x, { nom: m[1], pu: num(m[2]), n: +m[3] });
        else if ((m = nom.match(new RegExp(`^(\\d{1,2})\\s*[x*×]\\s+(\\D.*)$`, "i"))))
          Object.assign(x, { nom: m[2], n: +m[1] });
        else if ((m = nom.match(new RegExp(`^(.*?\\S)\\s+(\\d{1,3})\\s*[x*×]\\s*${M}$`, "i"))))
          Object.assign(x, { nom: m[1], n: +m[2], pu: num(m[3]) });
        else if ((m = nom.match(new RegExp(`^(.*?\\S)\\s+(\\d{1,2}[.,]\\d{2,3})\\s*kg\\s*[x*×àa]?\\s*${M}.*$`, "i"))))
          Object.assign(x, { nom: m[1], kg: num(m[2]), pu: num(m[3]) });
        if (!/[a-z]{2}/.test(nu(x.nom))) continue;
      }
      S.push(x);
    }
    return S;
  }

  /* T : aujourd'hui, au format AAAA-MM-JJ. */
  function lire(texte, T) {
    const L = String(texte).split(/\r?\n/),
      S = signes(L),
      R = [],
      doute = [];
    let avant = null;
    const poser = (x, q) => {
        x.n = q.n ?? x.n;
        x.kg = q.kg ?? x.kg;
        x.pu = q.pu;
        if (q.tot != null) x.v ??= q.tot;
        if (x.v == null) x.aCalculer = true;
      },
      va = (x, q) => x.v != null && Math.abs((q.n ?? q.kg) * q.pu - x.v) < 0.02;
    for (let i = 0; i < S.length; i++) {
      const x = S[i];
      if (x.t === "l") {
        if (avant && x.sorte === "art") {
          if (x.v == null || va(x, avant)) poser(x, avant);
          avant = null;
        }
        R.push(x);
      } else if (x.t === "q") {
        const d = R.at(-1),
          suite = S[i + 1];
        if (d?.t === "l" && d.sorte === "art" && d.pu == null && (d.v == null || va(d, x))) poser(d, x);
        else if (suite?.t === "l") avant = x;
      } else R.push(x);
    }
    /* Les prix lus à part : même nombre que de noms, dans le même ordre ; sinon les derniers noms, à vérifier. */
    for (let i = 0; i < R.length;) {
      if (R[i].t !== "p") {
        i++;
        continue;
      }
      let j = i;
      while (R[j]?.t === "p") j++;
      const P = R.slice(i, j);
      let d = i;
      while (d > 0 && R[d - 1].t === "l" && (R[d - 1].v == null || R[d - 1].aCalculer)) d--;
      const N = R.slice(d, i);
      if (N.length) {
        const n = Math.min(N.length, P.length),
          cible = N.slice(-n);
        cible.forEach((x, k) => {
          x.v = P[k].v;
          if (N.length !== P.length && N.length > 1) x.doute = true;
        });
        if (N.length !== P.length && N.length > 1) doute.push([N.length, P.length]);
      }
      i = j;
    }
    const A = R.filter(x => x.t === "l"),
      art = A.filter(x => x.sorte === "art").map(x => {
        if (x.v == null && x.pu) x.v = arr((x.kg ?? x.n ?? 1) * x.pu);
        return x;
      }),
      tot = A.filter(x => x.sorte === "total" && x.v > 0),
      remise = arr(A.filter(x => x.sorte === "remise" && x.v).reduce((a, x) => a - Math.abs(x.v), 0));
    /* Des noms sans prix avant le premier article : l'enseigne, l'adresse, une rubrique. */
    const lignes = art
        .filter(x => x.v > 0)
        .map(x => ({
          nom: x.nom
            .replace(/[\s.:*]+$/, "")
            .replace(/\s+/g, " ")
            .slice(0, 80),
          n: x.n || 1,
          kg: x.kg || null,
          prix: arr(x.v),
          doute: !!x.doute,
          ...contenu(x.nom)
        })),
      somme = arr(lignes.reduce((a, l) => a + l.prix, 0));
    const lu =
        tot.find(x => PAYER.test(nu(x.nom))) ||
        tot.at(-1) ||
        A.filter(x => x.sorte === "paye" && !/rendu|monnaie/.test(nu(x.nom)) && x.v > 0).at(-1),
      plat = nu(L.join(" ")),
      mg = MAGASINS.find(([r]) => new RegExp(`\\b(?:${r})\\b`).test(plat));
    return {
      lignes,
      remise,
      somme,
      total: lu ? lu.v : null,
      date: dateDe(L, T),
      magasin: mg ? mg[1] : "",
      sansPrix: doute.length ? art.filter(x => !(x.v > 0)).map(x => x.nom) : [],
      ecart: lu ? arr(lu.v - somme) : null
    };
  }

  /* ============ 2. Reconnaître les articles ============ */
  /* Pour chaque article de l'appli : ce que son nom de ticket contient, et ce qui en fait autre chose. */
  const NOMS = {
    pdt: ["pdt|pdterre|pommes? (?:de )?terres?|p de t(?:erre)?", "frites?|chips|puree|duchesse|noisettes?|rissole"],
    carotte: ["carottes?|carot", "rapees?|jus|puree|pois"],
    oignon: ["oignons?", "frits?|soupe"],
    ail: ["ail", "fines|boursin|pain|sauciss|croutons|olives?"],
    poireau: ["poireaux?", "soupe|veloute"],
    citron: ["citrons?", "jus|tarte|yaourt|sirop|the|eau|glace|sorbet|limonade|vaisselle|thon|creme|mayo"],
    pomme: [
      "pommes?",
      "terres?|compotes?|jus|cidre|tarte|chaussons?|dauphines?|frites?|noisettes?|puree|rissolees?|vinaigre|gourde"
    ],
    banane: ["bananes?", "yaourt|gourde|compotes?|sechees?|smoothie"],
    clem: ["clem(?:entines?)?", "jus"],
    poulet: [
      "poulet .*(?:entier|pac|fermier|label)|poulet pret a cuire",
      "cuisses?|filets?|escalopes?|blancs?|aiguillettes?|nuggets?|cordon|roti|ailes?"
    ],
    cuisse: ["cuisses? .*(?:poulet|plt)|poulet .*cuisses?", ""],
    boeuf: ["(?:boeuf|bf) .*hach\\w*|steaks? hach\\w*|hach\\w* .*(?:boeuf|bf)|viande hachee", "vegetal|soja|lasagnes?"],
    porc: ["cotes? .*porc|porc .*cotes?", ""],
    jambon: ["jambon|jamb|jbn", "cru|sec|serrano|bayonne|parme|pizza|croque|pates|dinde|poulet"],
    oeuf: ["oeufs?|ufs", "kinder|choco\\w*|pates?|tagliatelles?|nouilles|mayo\\w*|surprise"],
    lait: [
      "(?:lait|lt) .*(?:ent(?:ier)?|uht|vache)|lait ent(?:ier)?",
      "coco|demi|1 2|ecr\\w*|amandes?|avoine|soja|riz|yaourts?|yt|croissance|infantile|creme|choco\\w*|corps"
    ],
    emm: ["emm?ent\\w* .*rap\\w*|rape .*emm?ent\\w*|gruyere rape", "pizza"],
    comte: ["comte|emm?ental", "rap\\w*"],
    creme: [
      "creme .*(?:ent(?:iere)?|uht|fluide|fl|fraiche|fr|liq\\w*|30)",
      "dessert|brulee|mains?|corps|solaire|visage|glacee|patiss\\w*|legere|leg|douche|soja"
    ],
    beurre: ["beurre|brre", "cacahuet\\w*|petit|biscuits?|croissants?|haricots?|demi|sale|1 2|cacao"],
    yaourt: ["(?:yaourts?|yt|yrt|yogh?ourts?) .*nat\\w*|nature .*yaourts?", "sucres?|vanille|fruits?|soja"],
    brocoli: ["brocolis?", "gratin|soupe"],
    epi: ["epinards?", "gratin|ravioli\\w*"],
    hv: ["(?:haricots?|har\\w*) v(?:er)?ts?", ""],
    pp: ["(?:petits?|pts?) pois", "carottes?|bebe"],
    colin: ["colin", "panes?|pane|poele"],
    pain: ["pain .*(?:complet|cplt|cereales?|tranche)", "mie|lait|choc\\w*|burger|epices?|hot"],
    mie: ["pain .*mie|mie", ""],
    torti: ["tortillas?|wraps?", "chips"],
    pates: [
      "pates?|coquillettes?|spaghetti\\w*|penne|macaroni\\w*|fusilli|farfalle|torsades?|tagliatelles?",
      "feuillet\\w*|brisee|sablee|pizza|tartin\\w*|dentifrice|fruits?|lasagnes?|tarte|campagne|foie|amande"
    ],
    riz: ["riz", "lait|galettes?|souffle|vinaigre|cuisine|cantonais"],
    corail: ["lentilles? .*corail", ""],
    verte: ["lentilles? .*(?:vertes?|puy)", "cuisinees?|saucisse"],
    hr: ["haricots? .*rouges?", ""],
    pc: ["pois chiches?", "houmous"],
    tom: ["tomates? .*(?:concass\\w*|pelees?|pulpe|des|cubes?)|pulpe .*tomates?", "cerises?"],
    conc: ["(?:concentre|cctre|conc|double conc\\w*) .*tom\\w*", ""],
    coco: ["lait .*coco", ""],
    sard: ["sardines?", ""],
    maq: ["maquereaux?", ""],
    avoine: ["flocons? .*avoine|avoine", "lait|boisson"],
    conf: ["confitures?|conf", ""],
    cafe: ["cafe", "glace|desserts?|capsules?|caps|dosettes?|soluble|lait|liegeois|filtres?"],
    farine: ["farine", ""],
    colza: ["(?:huile |hle )?.*colza", ""],
    olive: ["(?:huile|hle) .*oliv\\w*", "sardines?|thon"],
    vin: ["vinaigre", "menage|menager|alcool"],
    mout: ["moutarde", ""],
    sel: ["sel (?:fin|iode|table)", "beurre"],
    poivre: ["poivre", "sauce|steaks?|boursin"],
    cumin: ["cumin", "gouda"],
    curry: ["curry", "sauce|poulet|riz"],
    papri: ["paprika", "chips"],
    herbes: ["herbes .*provence", ""]
  };
  const RX = Object.entries(NOMS).map(([id, [o, n]]) => [
    id,
    new RegExp(`\\b(?:${o})\\b`),
    n && new RegExp(`\\b(?:${n})\\b`)
  ]);
  /* Le nom sans ses chiffres ni ses mesures : la clé sous laquelle ton choix est retenu. */
  const cle = nom =>
    nu(String(nom).replace(/\d+(?:[.,]\d+)?\s*(?:kg|gr?|cl|ml|l|%)?(?![a-z])/gi, " "))
      .replace(/\bx\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  /* perso : [id, nom] des articles ajoutés. appris : { clé: id, ou « - » pour rien }. */
  function article(nom, perso = [], appris = {}) {
    const c = cle(nom),
      k = nu(nom);
    if (appris[c]) return { id: appris[c] === "-" ? "" : appris[c], appris: true };
    const mots = s =>
        nu(s)
          .split(" ")
          .filter(m => m.length > 2)
          .map(m => m.replace(/[sx]$/, "")),
      N = mots(nom),
      x = perso.find(([, n]) => {
        const W = mots(n);
        return W.length && W.every(w => N.some(m => m === w || (w.length > 4 && w.startsWith(m) && m.length > 3)));
      });
    if (x) return { id: x[0] };
    const L = RX.filter(([, o, n]) => o.test(k) && !(n && n.test(k)));
    return {
      id:
        L.length === 1
          ? "i-" + L[0][0]
          : L.length
            ? "i-" + (L.find(l => l[0] !== "comte" && l[0] !== "pomme") || L[0])[0]
            : "",
      doute: L.length > 1
    };
  }
  /* « 2,5 kg », « 2 », « 6 x 1 L » tapés dans une case. */
  function quantite(t) {
    const s = String(t).trim().replace(",", "."),
      c = contenu(t),
      m = s.match(/^(\d+(?:\.\d+)?)$/);
    if (m) return { n: +m[1] };
    if (c.v) return { v: c.v, base: c.base, pieces: c.pieces, n: 1 };
    if (c.pieces) return { pieces: c.pieces, n: 1 };
    const n = parseFloat(s);
    return n > 0 ? { n } : null;
  }
  return { lire, article, cle, contenu, quantite, nu };
})();

/* ============ 3. Vérifier, puis valider ============ */
{
  const I = window.interne,
    $ = i => document.getElementById(i),
    esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
    arr = v => Math.round(v * 100) / 100,
    eur = n => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }),
    nombre = t => parseFloat(String(t).replace(/[\s€]/g, "").replace(",", ".")),
    virg = n => String(n).replace(".", ","),
    pl = (n, a, b) => n + " " + (n > 1 ? b : a);
  let V = null; // le ticket en cours de vérification
  const connus = () => [
    ...persos(),
    ...Object.keys(I.A)
      .filter(k => k.startsWith("m-"))
      .map(k => ["i-" + k, I.A[k][0]])
  ]; // ce que l'utilisateur a ajouté, reconnu par son nom
  const auj = () => I.jourDe(new Date()),
    dire = t => ($("tke").textContent = t),
    persos = () =>
      Object.entries(I.S)
        .filter(([k, o]) => k.startsWith("x-") && o && !o.del)
        .map(([k, o]) => [k, o.n]);
  const semaineDe = d => [0, 1, 2, 3].find(w => d >= I.jourDe(I.dateDe(w)) && d <= I.jourDe(I.dateDe(w, 6))) ?? I.W,
    listeDe = w => {
      const m = I.month()[w];
      return new Set([...m.L.map(l => "i-" + l.id), ...m.X.map(l => l.k)]);
    };

  /* La quantité d'une ligne, telle qu'on l'écrirait : « 0,845 kg », « 2 x 1 kg », « 12 ». */
  const quantiteDe = l =>
    l.kg
      ? virg(l.kg) + " kg"
      : l.v
        ? (l.n > 1 ? l.n + " x " : "") +
          (l.v >= 1000
            ? virg(l.v / 1000) + (l.base === "g" ? " kg" : " L")
            : l.base === "ml" && l.v % 10 === 0
              ? l.v / 10 + " cl"
              : l.v + " " + l.base)
        : l.pieces
          ? (l.n > 1 ? l.n + " x " : "") + l.pieces
          : "";
  /* Dans l'unité de l'article. Rien d'écrit : un ou plusieurs paquets habituels. */
  function enArticle(l) {
    const k = l.id.slice(2),
      t = l.qt.trim(),
      perso = l.id.startsWith("x-");
    if (perso) return { q: nombre(t) > 0 && /^\d+$/.test(t) ? +t : l.n, suppose: false };
    const A = I.A[k],
      lot = A[3],
      fois = t.match(/^(\d{1,2})\s*[x*×]\s*(.+)$/),
      piece = /^(piece|pot|tranche|boite|brique|gousse)$/.test(Ticket.nu(A[2]));
    if (!t) return { q: l.n * lot, suppose: true, n: l.n };
    const x = Ticket.quantite(fois ? fois[2] : t),
      n = fois ? +fois[1] : 1;
    if (!x) return { q: null };
    if (x.v) {
      const q = I.enUnite(k, x.v, x.base);
      return q ? { q: q * n } : { q: n * (x.pieces || 1) * lot, suppose: true, n };
    }
    if (x.pieces) return { q: n * x.pieces };
    return piece ? { q: n * x.n } : { q: n * x.n * lot, suppose: true, n: n * x.n };
  }
  /* Ce que la ligne va faire, en clair. */
  function effet(l) {
    if (!l.id) return "";
    const perso = l.id.startsWith("x-"),
      k = l.id.slice(2),
      { q, suppose, n } = enArticle(l);
    if (!(q > 0)) return "Quantité non comprise : écris par exemple « 500 g » ou « 2 ».";
    const lot = perso ? 1 : I.A[k][3],
      pour = perso ? "l'unité" : I.A[k][4],
      p = l.prix > 0 ? arr((l.prix / q) * lot) : null,
      av = I.S[l.id]?.p,
      dans = V.liste.has(l.id);
    return [
      suppose && !perso ? `Compté comme ${n} × ${pour}.` : "",
      p
        ? `${pour[0].toUpperCase() + pour.slice(1)} : ${eur(p)}${av > 0 && Math.abs(av - p) >= 0.01 ? `, ${eur(av)} avant` : ""}.`
        : "",
      dans ? "" : "Pas dans la liste de cette semaine : seul le prix est gardé."
    ]
      .filter(Boolean)
      .join(" ");
  }
  function options(l) {
    const o = (id, n) => `<option value="${esc(id)}"${id === l.id ? " selected" : ""}>${esc(n)}</option>`,
      T = [...Object.entries(I.A).map(([k, a]) => ["i-" + k, a[0]]), ...persos()].sort((a, b) =>
        a[1].localeCompare(b[1], "fr")
      ),
      g = (t, L) => (L.length ? `<optgroup label="${t}">${L.map(x => o(...x)).join("")}</optgroup>` : "");
    return (
      `<option value="">Aucun article suivi</option>` +
      g(
        "Dans la liste de la semaine",
        T.filter(([k]) => V.liste.has(k))
      ) +
      g(
        "Autres articles",
        T.filter(([k]) => !V.liste.has(k))
      )
    );
  }
  const gardees = () => V.L.filter(l => l.oui),
    comptes = () => {
      const s = arr(gardees().reduce((n, l) => n + (l.prix > 0 ? l.prix : 0), 0));
      return { s, e: arr(V.total - s - V.remise) };
    };
  function bilan() {
    const { s, e } = comptes(),
      N = gardees().length,
      r = V.remise ? `, remises ${eur(V.remise)}` : "";
    if (!(V.total > 0)) return `${pl(N, "ligne", "lignes")}, ${eur(s)}${r}. Écris le total payé pour le noter.`;
    return Math.abs(e) < 0.015
      ? `${pl(N, "ligne", "lignes")}, ${eur(s)}${r} : le compte est bon.`
      : `${pl(N, "ligne", "lignes")}, ${eur(s)}${r}. Écart de ${eur(Math.abs(e))} avec le total : ${e > 0 ? "une ligne n'a pas été lue, ou un prix est trop bas" : "une remise n'a pas été lue, ou un prix est trop haut"}.`;
  }
  const maj = () => {
    V.L.forEach((l, i) => {
      const e = $("tkq" + i);
      if (!e) return;
      e.parentElement.hidden = !l.id;
      e.textContent = effet(l);
    });
    $("tkb").textContent = bilan();
    $("tkok").textContent = V.noter && V.total > 0 ? `Valider et noter ${eur(V.total)}` : "Valider";
  };
  function peindre() {
    const el = $("tkv");
    el.hidden = !V;
    if (!V) return void (el.innerHTML = "");
    const r = pont.argent.courses(V.date, V.date);
    el.innerHTML = `<h4>À vérifier${V.magasin ? " : " + esc(V.magasin) : ""}</h4><div class="tkh"><label class="fld">Date<input type="date" id="tkd" value="${V.date}" max="${auj()}"></label><label class="fld">Total payé (€)<input id="tkt2" inputmode="decimal" autocomplete="off" value="${V.total ? virg(V.total.toFixed(2)) : ""}"></label><label class="fld">Liste à cocher<select id="tkw">${[0, 1, 2, 3].map(w => `<option value="${w}"${w === V.w ? " selected" : ""}>Semaine ${w + 1}, ${I.duAu(w)}</option>`).join("")}</select></label></div>
<div>${V.L.map((l, i) => `<div class="tkl" data-i="${i}"><input type="checkbox" ${l.oui ? "checked" : ""} aria-label="Garder ${esc(l.nom)}"><span class="nm">${esc(l.nom)}${l.n > 1 && !l.qt ? ` <span class="m">× ${l.n}</span>` : ""}${l.doute ? ' <span class="m d">prix à vérifier</span>' : ""}</span><input class="tp" inputmode="decimal" autocomplete="off" value="${l.prix ? virg(l.prix.toFixed(2)) : ""}" aria-label="Prix payé, ${esc(l.nom)}"><select aria-label="Article correspondant à ${esc(l.nom)}">${options(l)}</select><div class="tkq"${l.id ? "" : " hidden"}><input class="tq2" value="${esc(l.qt)}" placeholder="Quantité" autocomplete="off" aria-label="Quantité, ${esc(l.nom)}"><span class="m" id="tkq${i}"></span></div></div>`).join("")}</div>
<p class="m" id="tkb" role="status"></p>${r ? `<label class="oui"><input type="checkbox" id="tkn" ${V.noter ? "checked" : ""}>Noter le total dans Argent, ${esc(r.categorie)}</label>` : '<p class="m">Pour noter aussi la dépense, crée une catégorie « Courses » dans Réglages, Argent.</p>'}
<div class="row"><button class="btn" id="tkok">Valider</button><button class="btn ghost" id="tkno">Annuler</button></div>`;
    maj();
  }
  function lire() {
    const r = Ticket.lire($("tkx").value, auj());
    if (!r.lignes.length) {
      V = null;
      peindre();
      $("tka").open = true;
      return dire(
        "Je n'y trouve aucun article avec son prix. Vérifie que le texte copié contient aussi la colonne des prix."
      );
    }
    const X = connus(),
      appris = I.S.cfg?.tk || {},
      date = r.date || auj();
    V = {
      ...r,
      date,
      w: semaineDe(date),
      noter: !!pont.argent.courses(date, date),
      L: r.lignes.map(l => {
        const a = Ticket.article(l.nom, X, appris);
        return {
          ...l,
          id: a.id && (a.id[0] === "x" ? I.S[a.id] && !I.S[a.id].del : I.A[a.id.slice(2)]) ? a.id : "",
          oui: true,
          qt: quantiteDe(l)
        };
      })
    };
    V.liste = listeDe(V.w);
    dire(
      [
        `${pl(V.L.length, "ligne lue", "lignes lues")}, ${pl(V.L.filter(l => l.id).length, "article reconnu", "articles reconnus")}.`,
        r.date ? "" : "Date non trouvée : j'ai mis aujourd'hui.",
        r.total ? "" : "Total non trouvé."
      ]
        .filter(Boolean)
        .join(" ")
    );
    $("tkl").hidden = true;
    $("tka").open = false;
    peindre();
    $("tkv").scrollIntoView({ block: "nearest" });
  }
  function recevoir(t) {
    t = t.trim();
    const x = $("tkx"),
      a = x.value.trim();
    if (!t) return;
    if (a && a.includes(t)) {
      if (V) return dire("Ce texte est déjà là. Copie la suite du ticket, ou valide.");
      return lire();
    }
    x.value = V && a ? a + "\n" + t : t;
    lire();
  }
  const fermer = m => {
    V = null;
    $("tkx").value = "";
    $("tkl").hidden = true;
    peindre();
    dire(m || "");
  };
  async function valider() {
    const d = $("tkd").value;
    if (d) V.date = d;
    const L = gardees(),
      parId = {};
    let pris = 0,
      reste = 0,
      prix = 0;
    for (const l of L)
      if (l.id) {
        const { q } = enArticle(l);
        if (!(q > 0)) {
          dire(`Quantité à préciser pour « ${l.nom} ».`);
          return document.querySelector(`.tkl[data-i="${V.L.indexOf(l)}"] .tq2`)?.focus();
        }
        const p = (parId[l.id] ||= { q: 0, t: 0, qp: 0 });
        p.q += q;
        if (l.prix > 0) {
          p.t += l.prix;
          p.qp += q;
        }
      }
    const noter = V.noter && V.total > 0 && !!pont.argent.courses(V.date, V.date),
      ici = V;
    if (!noter && !Object.keys(parId).length)
      return dire("Rien à valider : relie au moins une ligne à un article, ou note le total.");
    $("tkok").disabled = true; // pas deux fois
    const ok = await pont.argent.noter(noter ? V.total : 0, V.date, () => {
      /* Tes corrections servent au prochain ticket. */
      const X = connus(),
        tk = { ...I.S.cfg?.tk };
      for (const l of L) {
        const c = Ticket.cle(l.nom);
        if (!c) continue;
        delete tk[c];
        if (Ticket.article(l.nom, X).id !== l.id) tk[c] = l.id || "-";
      }
      const K = Object.entries(tk).slice(-300);
      I.put("cfg", { ...I.S.cfg, tk: Object.fromEntries(K) });
      for (const [id, p] of Object.entries(parId)) {
        if (p.qp && Prix.retenir(id, (p.t / p.qp) * (id[0] === "x" ? 1 : I.A[id.slice(2)][3]), ici.date)) prix++;
        if (ici.liste.has(id))
          try {
            const r = I.prendre(id, p.q, ici.w);
            if (r.pris) {
              if (!r.deja) pris++;
            } else reste++;
          } catch {}
      }
      I.all();
      return [
        pris && pl(pris, "article coché", "articles cochés"),
        reste && pl(reste, "article pris en partie", "articles pris en partie"),
        prix && pl(prix, "prix retenu", "prix retenus")
      ]
        .filter(Boolean)
        .join(", ");
    });
    if (ok) fermer("Ticket rangé.");
    else if ($("tkok")) $("tkok").disabled = false;
  }
  $("tkc").onclick = async () => {
    let t = "";
    try {
      t = await navigator.clipboard.readText();
    } catch {}
    if (t.trim()) return recevoir(t);
    $("tka").open = true;
    dire("Appuie longuement dans la case, choisis « Coller », puis « Lire ce texte ».");
    $("tkx").focus();
  };
  $("tkx").onpaste = e => {
    const t = e.clipboardData?.getData("text");
    if (t?.trim()) {
      e.preventDefault();
      recevoir(t);
    }
  };
  $("tkx").oninput = () => ($("tkl").hidden = !$("tkx").value.trim());
  $("tkl").onclick = lire;
  const ligne = e => {
    const d = e.target.closest(".tkl");
    return d && V.L[+d.dataset.i];
  };
  $("tkv").addEventListener("input", e => {
    const t = e.target,
      l = ligne(e);
    if (t.id === "tkt2") V.total = nombre(t.value) || 0;
    else if (l && t.matches(".tp")) l.prix = nombre(t.value) || 0;
    else if (l && t.matches(".tq2")) l.qt = t.value;
    else return;
    maj();
  });
  $("tkv").addEventListener("change", e => {
    const t = e.target,
      l = ligne(e);
    if (l && t.type === "checkbox") l.oui = t.checked;
    else if (l && t.matches("select")) l.id = t.value;
    else if (t.id === "tkn") V.noter = t.checked;
    else if (t.id === "tkw" || (t.id === "tkd" && t.value)) {
      if (t.id === "tkw") V.w = +t.value;
      else {
        V.date = t.value;
        V.w = semaineDe(t.value);
      }
      V.liste = listeDe(V.w);
      return peindre();
    } else return;
    maj();
  });
  $("tkv").addEventListener("click", e => {
    if (e.target.id === "tkok") valider();
    else if (e.target.id === "tkno") fermer();
  });
}
