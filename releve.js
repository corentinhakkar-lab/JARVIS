/* Relevé bancaire : lire le fichier de la banque, proposer une catégorie, écarter ce qui est déjà noté, puis ajouter au journal.
   Le fichier est lu ici, sur l'appareil. Chargé après le script des Finances, dont il utilise les données et les fenêtres. */
"use strict";

/* ============ 1. Lire : CSV (point-virgule, tabulation, virgule), OFX, QIF ============ */
const Releve = (() => {
  const { nu, mots, cle } = Marchand;
  const deux = n => String(n).padStart(2, "0");

  /* UTF-8, sinon l'ancien codage de Windows, encore courant dans les fichiers des banques. */
  function texte(buf) {
    const o = new Uint8Array(buf),
      debut = String.fromCharCode(...o.slice(0, 5));
    if (debut.startsWith("%PDF")) throw new Error("C'est un PDF. Demande plutôt à ta banque le format CSV ou OFX.");
    if (debut.startsWith("PK") || (o[0] === 0xd0 && o[1] === 0xcf))
      throw new Error("C'est un fichier Excel. Choisis le format CSV ou OFX sur le site de ta banque.");
    if (o[0] === 0xff && o[1] === 0xfe) return new TextDecoder("utf-16le").decode(o);
    if (o[0] === 0xfe && o[1] === 0xff) return new TextDecoder("utf-16be").decode(o);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(o);
    } catch {
      return new TextDecoder("windows-1252").decode(o);
    }
  }

  /* « -1 234,56 € », « 1.234,56 », « 1,234.56 », « 12,50- », « (12,50) ». NaN si ce n'est pas un montant. */
  function montant(s) {
    s = String(s ?? "")
      .replace(/[\u2212\u2013]/g, "-")
      .replace(/^="?|"$/g, "")
      .replace(/(?:eur(?:os?)?|€)/gi, "")
      .replace(/[\s\u00a0\u202f']/g, "");
    if (!/^[-+(]?[\d.,]*\d[\d.,]*[-+)]?$/.test(s)) return NaN;
    const moins = /^[-(]|-$/.test(s);
    s = s.replace(/[-+()]/g, "");
    const i = Math.max(s.lastIndexOf(","), s.lastIndexOf(".")),
      fin = i < 0 ? "" : s.slice(i + 1),
      seul = i >= 0 && s.search(/[.,]/) === i;
    const milliers = fin.length === 3 && seul && !/^0?[.,]/.test(s); // « 1.234 » : mille deux cent trente-quatre
    const n = i < 0 || milliers ? +s.replace(/[.,]/g, "") : +(s.slice(0, i).replace(/[.,]/g, "") + "." + fin);
    return moins ? -n : n;
  }

  const MOISC = {
    janv: 1,
    jan: 1,
    fevr: 2,
    fev: 2,
    feb: 2,
    mars: 3,
    mar: 3,
    avr: 4,
    apr: 4,
    mai: 5,
    may: 5,
    juin: 6,
    jun: 6,
    juil: 7,
    jul: 7,
    aout: 8,
    aug: 8,
    sept: 9,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12
  };
  const bonne = (a, m, j) => {
    a = +a;
    if (a < 100) a += 2000;
    const d = new Date(a, m - 1, j);
    return a > 1999 && a < 2100 && d.getMonth() === m - 1 && d.getDate() === +j ? `${a}-${deux(m)}-${deux(j)}` : null;
  };
  /* En AAAA-MM-JJ. Jour d'abord, sauf si « mois » : fichier où le mois vient en premier. */
  function date(s, mois) {
    s = String(s ?? "")
      .trim()
      .replace(/^="?|"$/g, "");
    let m;
    if (
      (m =
        s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/) ||
        s.match(/^(20\d\d)(\d\d)(\d\d)(?:\d{4,6}(?:\.\d+)?)?(?=$|[\[\sT])/))
    )
      return bonne(m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/.' ]+(\d{4}|\d{2})(?!\d)/)))
      return mois ? bonne(m[3], +m[1], +m[2]) : bonne(m[3], +m[2], +m[1]);
    if ((m = nu(s).match(/^(\d{1,2})(?:er)? ([a-z]+) (\d{4}|\d{2})\b/))) {
      const k = MOISC[m[2].slice(0, 4)] || MOISC[m[2].slice(0, 3)];
      return k ? bonne(m[3], k, +m[1]) : null;
    }
    return null;
  }
  /* Le mois vient en premier si un deuxième nombre dépasse 12 et jamais le premier. */
  const moisDabord = L => {
    let a = 0,
      b = 0;
    for (const s of L) {
      const m = String(s ?? "")
        .trim()
        .match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.' ]/);
      if (m) {
        a = Math.max(a, +m[1]);
        b = Math.max(b, +m[2]);
      }
    }
    return b > 12 && a <= 12;
  };

  /* Les cases d'un CSV, guillemets et retours à la ligne compris. */
  function cases(t, sep) {
    const R = [];
    let l = [],
      c = "",
      q = false;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (q) {
        if (x !== '"') c += x;
        else if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else if (x === '"' && /^[\s=]*$/.test(c)) {
        q = true;
        c = "";
      } else if (x === sep) {
        l.push(c.trim());
        c = "";
      } else if (x === "\n") {
        l.push(c.trim());
        R.push(l);
        l = [];
        c = "";
      } else if (x !== "\r") c += x;
    }
    if (c || l.length) {
      l.push(c.trim());
      R.push(l);
    }
    return R;
  }

  /* Le rôle d'une colonne d'après son titre, du plus sûr au moins sûr. */
  const rang = (k, L) => {
    const i = L.findIndex(r => r.test(k));
    return i < 0 ? 99 : i;
  };
  const DATES = [
    /^date ?(?:d |de l )?op(?:eration)?$/,
    /^date (?:de )?transaction$/,
    /^date$/,
    /^(?:date (?:de )?compta|completed date|booking date)/,
    /^date(?!.*val)|\bdate$/,
    /^date/
  ];
  const NOMS = [
    /^libelle simplifie$/,
    /^(?:libelle|label)(?: (?:de l )?operation)?$/,
    /\b(?:libelle|label)\b/,
    /^(?:description|intitule|payee|partner name|beneficiaire|tiers|contrepartie)\b/,
    /^(?:nature|motif|communication|details?|objet|name|nom|operation|informations? complementaires?)\b/
  ];
  const PAS_NOM = /^(?:date|type|numero|n |ref|account|compte|categor|sous categor|montant|debit|credit|solde)/;
  const MONTANTS = [
    /^montant\b.*\beur/,
    /^amount eur/,
    /^(?:montant|amount|somme)$/,
    /^(?:montant|amount)\b(?!.*(?:franc|foreign|origine|devise))|\bmontant$|^debit credit$|^valeur en euros?$/
  ];
  const trier = (T, L, non) =>
    T.map((k, i) => [non?.test(k) ? 99 : rang(k, L), i])
      .filter(x => x[0] < 99)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(x => x[1]);
  function titres(l) {
    const T = l.map(nu),
      dates = trier(T, DATES),
      noms = trier(T, NOMS, PAS_NOM),
      [mt] = trier(T, MONTANTS);
    const un = (a, b) => T.findIndex(k => a.test(k) && !b.test(k)),
      debit = un(/\bdebit\b|^sorties?$|^depenses?$/, /\bcredit\b|date/),
      credit = un(/\bcredit\b|^entrees?$|^recettes?$/, /\bdebit\b|date/);
    if (!dates.length || (mt === undefined && debit < 0 && credit < 0)) return null;
    return {
      dates,
      noms,
      montant: debit >= 0 || credit >= 0 ? -1 : mt,
      debit,
      credit,
      devise: T.findIndex(k => /^(?:devise|currency|monnaie)$/.test(k)),
      etat: T.findIndex(k => /^(?:state|statut|etat|status)$/.test(k))
    };
  }
  /* Sans titres : les dates, les montants et le texte se reconnaissent à leur contenu. */
  function deviner(R) {
    const L = R.filter(l => l.length > 2),
      n = L.length,
      w = Math.max(0, ...L.map(l => l.length));
    if (n < 1) return null;
    const part = (i, f) => L.filter(l => f(l[i] ?? "")).length / n,
      I = [...Array(w).keys()],
      dates = I.filter(i => part(i, v => date(v)) > 0.8);
    if (!dates.length) return null;
    const sous = I.filter(
      i =>
        !dates.includes(i) &&
        L.some(l => l[i]) &&
        L.every(l => !l[i] || !isNaN(montant(l[i]))) &&
        L.some(l => /[.,]\d{1,2}\D*$/.test(l[i] ?? ""))
    );
    const texteDe = i => L.reduce((a, l) => a + (String(l[i] ?? "").match(/[a-z]/gi) || []).length, 0),
      noms = I.filter(i => !dates.includes(i) && !sous.includes(i) && texteDe(i)).sort(
        (a, b) => texteDe(b) - texteDe(a)
      );
    if (!sous.length || !noms.length) return null;
    const [a, b] = sous,
      paire = b !== undefined && L.every(l => !(l[a] && l[b]));
    return {
      dates,
      noms,
      montant: paire ? -1 : a,
      debit: paire ? a : -1,
      credit: paire ? b : -1,
      devise: -1,
      etat: -1
    };
  }
  function lignes(R, c, de) {
    const ops = [],
      nonLues = [],
      S = R.slice(de).filter(l => l.some(Boolean)),
      mois = moisDabord(S.map(l => l[c.dates[0]]));
    let autres = 0;
    const cotes =
      c.montant < 0
        ? null
        : [...Array(Math.max(0, ...S.map(l => l.length))).keys()].find(i => {
            const V = S.map(l => nu(l[i])).filter(Boolean);
            return V.length > S.length / 2 && V.every(v => /^(?:d|c|debit|credit)$/.test(v));
          });
    for (const l of S) {
      let d = null;
      for (const i of c.dates) if ((d = date(l[i], mois))) break;
      let a;
      if (c.montant >= 0) {
        a = montant(l[c.montant]);
        if (cotes != null) a = Math.abs(a) * (/^d/.test(nu(l[cotes])) ? -1 : 1);
      } else {
        const x = Math.abs(montant(l[c.debit])) || 0,
          y = Math.abs(montant(l[c.credit])) || 0;
        a = y - x;
      }
      if (!d || !a) {
        nonLues.push(l.filter(Boolean).join(" · "));
        continue;
      }
      if (
        (c.etat >= 0 && /revert|declin|refus|annul|pending|attente/.test(nu(l[c.etat]))) ||
        (c.devise >= 0 && l[c.devise] && !/^(?:eur|euros?)$/.test(nu(l[c.devise])) && l[c.devise] !== "€")
      ) {
        autres++;
        continue;
      }
      const T = c.noms.map(i => l[i]).filter(Boolean);
      ops.push({
        date: d,
        a: Math.round(a * 100) / 100,
        brut: T.join(" ").replace(/\s+/g, " ").trim(),
        nom: T.map(joli).find(parlant) || joli(T[0] || "")
      });
    }
    return { ops, nonLues, autres };
  }
  function csv(t) {
    let mieux = null;
    for (const sep of [";", "\t", ",", "|"]) {
      const R = cases(t, sep);
      let r = null,
        vu = false;
      for (let i = 0; i < Math.min(R.length, 60) && !vu; i++) {
        const c = R[i].length > 1 && titres(R[i]);
        if (c) {
          r = lignes(R, c, i + 1);
          vu = !!r.ops.length;
        }
      }
      if (!vu) {
        const c = deviner(R);
        r = c && { ...lignes(R, c, 0), devine: true };
      }
      if (
        r?.ops.length &&
        (!mieux || r.ops.length > mieux.ops.length || (r.ops.length === mieux.ops.length && mieux.devine && !r.devine))
      )
        mieux = r;
    }
    return mieux;
  }
  const sansXml = s =>
    s.replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[k] || "'");
  function ofx(t) {
    const ops = [],
      nonLues = [],
      monnaie = t.match(/<CURDEF>\s*([A-Z]{3})/i)?.[1] || "EUR";
    let autres = 0;
    for (const b of t.split(/<STMTTRN>/i).slice(1)) {
      const x = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0],
        ch = k => sansXml((x.match(new RegExp(`<${k}>([^<\\r\\n]*)`, "i"))?.[1] || "").trim()),
        d = date(ch("DTPOSTED")),
        a = montant(ch("TRNAMT").replace(/([.,]\d\d)0+$/, "$1")),
        n = ch("NAME"),
        m = ch("MEMO");
      if (!d || !a) {
        nonLues.push(n || m || "Ligne vide");
        continue;
      }
      if (monnaie.toUpperCase() !== "EUR") {
        autres++;
        continue;
      }
      const T = [n, m].filter(Boolean);
      ops.push({
        date: d,
        a,
        brut: (nu(m).startsWith(nu(n)) ? m : T.join(" ")).trim(),
        nom: T.map(joli).find(parlant) || joli(n || m || ch("TRNTYPE"))
      });
    }
    return { ops, nonLues, autres };
  }
  function qif(t) {
    const B = t
        .split(/^\^\s*$/m)
        .map(b => b.split(/\r?\n/).filter(l => l && l[0] !== "!"))
        .filter(b => b.length),
      ch = (b, k) => (b.find(l => l[0] === k) || "").slice(1).trim(),
      mois = moisDabord(B.map(b => ch(b, "D"))),
      ops = [],
      nonLues = [];
    for (const b of B) {
      const d = date(ch(b, "D"), mois),
        a = montant(ch(b, "T") || ch(b, "U")),
        T = [ch(b, "P"), ch(b, "M")].filter(Boolean);
      if (d && a) ops.push({ date: d, a, brut: T.join(" "), nom: T.map(joli).find(parlant) || joli(T[0] || "") });
      else nonLues.push(b.join(" · "));
    }
    return { ops, nonLues, autres: 0 };
  }

  /* ---- Un libellé lisible : sans numéro de carte, date d'achat ni référence ---- */
  const SIGLES = new Set(
    "EDF SNCF RATP SFR CAF CPAM DGFIP TGV GMF MAIF MACIF MAAF MGEN IKEA FNAC BHV UGC KFC AXA SEPA LCL BNP PEA LDDS TVA URSSAF SA".split(
      " "
    )
  );
  function joli(brut) {
    let s = String(brut ?? "")
      .replace(/\s+/g, " ")
      .trim();
    const depart = s;
    s = s
      .replace(
        /\bCB\s?\*+\s?\d+|\bX{1,}\d{4}\b|\*{2,}\s?\d+|\b(?:CARTE|CB)\s+(?:N[°O]\s*)?(?=[X*\d]*\d{4}\b)[X*\d]{4,16}\b/gi,
        " "
      )
      .replace(/\b(?:LE |DU |AU )?\d{1,2}[\/.]\d{2}(?:[\/.]\d{2,4})?\b(?:\s+(?:A\s+)?\d{1,2}[H:]\d{2})?/gi, " ");
    s = s
      .replace(/\b(?:REF|REFERENCE|MANDAT|ICS|RUM|ID|N°|NUM(?:ERO)?)\s*[.:]?\s*\S*\d\S*/gi, " ")
      .replace(/\b(?=\S*\d\S*\d\S*\d\S*\d)[A-Z0-9][A-Z0-9\-\/]{5,}\b/gi, " ")
      .trim();
    let tete = "";
    const T = [
      [
        /^(?:VIR(?:EMENTS?)?|VRT)\b[\s.:]*(?:(?:SEPA|INST(?:ANTANE)?|EUROPEEN|PERMANENT|EMIS|RECU|WEB|DE|VERS|POUR|EN VOTRE FAVEUR|FAVEUR)\b[\s.:]*)*/i,
        "Virement"
      ],
      [/^(?:RETRAIT|RET)\b[\s.:]*(?:(?:DAB|CB|CARTE|DE|D'ESPECES|ESPECES|AU DISTRIBUTEUR)\b[\s.:]*)*/i, "Retrait"],
      [/^(?:CHEQUE|CHQ)\b[\s.:]*(?:(?:EMIS|N°?)\b[\s.:]*)*/i, "Chèque"],
      [
        /^(?:(?:PRELEVEMENTS?|PRELEVT|PRLVT?|PRLV|ACHATS?|PAIEMENTS?|PAIEMT|FACTURETTES?|FACTURES?|CARTE|CB|TPE)\b[\s.:]*)(?:(?:PAR|CARTE|CB|SEPA|EUROPEEN|RECURRENT|INTERNET|WEB|PSC|SANS CONTACT|EMIS|DE|D'UN)\b[\s.:]*)*/i,
        ""
      ]
    ];
    const plat = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (plat.length === s.length)
      for (const [r, mot] of T) {
        const m = plat.match(r);
        if (m) {
          tete = mot;
          s = s.slice(m[0].length);
          break;
        }
      }
    s = s.replace(/^[\s\-–:;,.*\/]+|[\s\-–:;,*\/]+$/g, "").replace(/\s{2,}/g, " ");
    if (!/[a-zà-ÿ].*[a-zà-ÿ]/i.test(s)) s = tete ? "" : depart;
    s = s
      .toLowerCase()
      .replace(/(^|[\s\-'\/.&])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase())
      .replace(/[A-Za-z]+/g, m => (SIGLES.has(m.toUpperCase()) ? m.toUpperCase() : m)); // le reste se lit mieux sans tout en capitales
    return [tete, s].filter(Boolean).join(" ").slice(0, 80) || "Opération";
  }
  const parlant = n => mots(n).length > 0;

  /* Une empreinte courte de l'opération : la même ligne, lue deux fois, a la même. */
  function empreinte(s) {
    let a = 0xdeadbeef,
      b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  /* Tout le fichier. ops : { date, a (signé, en euros), nom, brut, cle, bq }. */
  function lire(buf) {
    const t = texte(buf);
    if (!t.trim()) throw new Error("Ce fichier est vide.");
    const r = /<STMTTRN>/i.test(t) || /<OFX>/i.test(t) ? ofx(t) : /^\s*!Type:/im.test(t) ? qif(t) : csv(t);
    if (!r?.ops.length)
      throw new Error(
        r?.autres
          ? "Ce fichier ne contient aucune opération en euros."
          : "Je n'ai reconnu aucune opération dans ce fichier. Il me faut un CSV, un OFX ou un QIF de ta banque."
      );
    const n = {};
    for (const o of r.ops) {
      const k = `${o.date}|${o.a.toFixed(2)}|${nu(o.brut)}`;
      n[k] = (n[k] || 0) + 1;
      o.bq = empreinte(k + "|" + n[k]);
      o.cle = (o.a > 0 ? "+" : "-") + cle(o.nom);
    }
    r.positif = r.ops.length > 2 && r.ops.every(o => o.a > 0);
    return r;
  }

  /* ---- Marchands courants : [mots, catégorie de départ]. Le premier qui convient gagne ; rien si la catégorie n'existe plus. ---- */
  const DEPENSES = [
    [
      /(?:carrefour|leclerc|auchan|intermarche|super u|hyper u).{0,24}\b(?:station|carbu\w*|dac|essence)\b|\b(?:station service|carburants?|essence|esso|shell|avia|total access)\b/,
      "Carburant"
    ],
    [
      /\b(?:uber ?eats|deliveroo|just eat|mc ?donald s?|burger king|kfc|subway|starbucks|restaurant|resto|brasserie|pizzeria|pizza|sushi|kebab|bistrot?|creperie)\b/,
      "Restaurants / Bars"
    ],
    [
      /\b(?:carrefour|leclerc|lidl|aldi|auchan|intermarche|super u|hyper u|u express|monoprix|franprix|picard|biocoop|naturalia|grand frais|netto|boulangerie|boucherie|primeur|fromagerie|poissonnerie|epicerie)\b/,
      "Courses alimentaires"
    ],
    [/\b(?:ratp|navigo|sncf|ile de france mobilites|comutitres|tisseo|tcl)\b/, "Transports en commun"],
    [
      /\b(?:netflix|spotify|deezer|disney ?plus|disney|canal ?plus|prime video|molotov)\b/,
      "Streaming (Netflix, Spotify…)"
    ],
    [
      /\b(?:apple com bill|itunes|icloud|google one|google play|microsoft 365|adobe|openai|chatgpt|anthropic|claude ai|audible)\b/,
      "Abonnements"
    ],
    [/\bedf\b/, "Électricité"],
    [/\b(?:engie|gaz de france)\b/, "Gaz / Chauffage"],
    [/\b(?:veolia|suez|saur|eau de paris)\b/, "Eau"],
    [/\b(?:mutuelle|mgen|harmonie)\b/, "Mutuelle / Santé"],
    [/\b(?:pharmacie|docteur|medecin|dentiste|laboratoire|hopital|clinique|opticien|optique)\b/, "Santé / Pharmacie"],
    [/\b(?:free mobile|sosh|red by sfr|b ?you|prixtel|la poste mobile)\b/, "Téléphone mobile"],
    [/\b(?:freebox|free telecom|free haut debit|livebox|bbox)\b/, "Internet / Box"],
    [
      /\b(?:cotisation (?:carte|compte|mensuelle|trimestrielle|bancaire)|commissions? d intervention|frais (?:bancaires?|de tenue|de rejet|tenue|rejet)|agios|interets debiteurs|tenue de compte)\b/,
      "Frais bancaires"
    ],
    [/\b(?:dgfip|impots?|tresor public|finances publiques|taxe)\b/, "Impôts / Taxes"],
    [/\b(?:basic fit|fitness|keep ?cool|orange bleue|neoness|salle de sport)\b/, "Sport / Salle"],
    [/\b(?:zara|kiabi|celio|uniqlo|primark|vinted|zalando|shein|gemo)\b/, "Shopping / Vêtements"],
    [/\b(?:booking|airbnb|hotel|easyjet|ryanair|air france|transavia|blablacar|abritel)\b/, "Voyages / Vacances"],
    [/\b(?:cinema|pathe|gaumont|ugc|ticketmaster|musee|theatre)\b/, "Sorties / Loisirs"],
    [/\b(?:loyer|credit immobilier|pret immobilier|pret immo)\b/, "Loyer / Crédit immobilier"],
    [/\b(?:syndic|copropriete)\b/, "Charges de copropriété"],
    [/\b(?:livret|ldds?)\b/, "Livret A / LDDS"],
    [/\bassurance vie\b/, "Assurance-vie / PER"],
    [/\b(?:pea|trade republic|bourse direct|degiro)\b/, "Investissements (PEA, actions…)"],
    [/\b(?:cetelem|sofinco|floa|oney|franfinance|younited)\b/, "Remboursement de dettes"],
    [/\b(?:croix rouge|restos du coeur|telethon|unicef|medecins sans frontieres)\b/, "Dons"]
  ];
  const RECETTES = [
    [/\b(?:salaires?|paie|remuneration)\b/, "Salaire net"],
    [/\b(?:caf|allocations?|france travail|pole emploi|prime d activite)\b/, "Aides / allocations"]
  ];

  /* Une catégorie pour chaque opération : d'abord tes choix passés, puis ton journal, puis les marchands courants. */
  function ranger(ops, st) {
    const cats = new Map(st.cats.map(c => [c.id, c])),
      parNom = new Map(st.cats.map(c => [nu(c.name), c.id])),
      vus = {};
    for (const t of st.tx) {
      const c = cats.get(t.cat);
      if (c)
        for (const m of new Set(mots(t.label))) {
          const v = (vus[(c.group === "revenu" ? "+" : "-") + m] ||= {});
          v[t.cat] = (v[t.cat] || 0) + 1;
        }
    }
    const journal = o => {
      for (const m of mots(o.nom).slice(0, 2)) {
        const L = Object.entries(vus[(o.a > 0 ? "+" : "-") + m] || {}).sort((a, b) => b[1] - a[1]),
          n = L.reduce((a, x) => a + x[1], 0);
        if (L.length && L[0][1] / n >= 0.75) return L[0][0];
      }
    };
    const connu = (o, T) => {
      const s = nu(o.nom + " " + o.brut),
        x = T.find(x => x[0].test(s));
      return x && parNom.get(nu(x[1]));
    };
    for (const o of ops) {
      const r = st.regles?.[o.cle];
      o.cat =
        (cats.has(r) ? r : null) || journal(o) || (o.a > 0 ? connu(o, RECETTES) : null) || connu(o, DEPENSES) || "";
    }
  }
  /* deja : l'opération du journal qui correspond. Même ligne déjà importée, sinon même montant à cinq jours près (la banque date souvent plus tard). */
  const ecart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const signe = (t, cats) => (cats.get(t.cat)?.group === "revenu" ? 1 : -1) * (+t.amount || 0);
  function rapprocher(ops, st) {
    const cats = new Map(st.cats.map(c => [c.id, c])),
      parBq = new Map(st.tx.filter(t => t.bq).map(t => [t.bq, t])),
      pris = new Set();
    for (const o of ops) {
      o.deja = parBq.get(o.bq) || null;
      o.sur = !!o.deja;
      if (o.deja) pris.add(o.deja);
    }
    const sous = new Map(),
      mettre = (v, t) => {
        const k = Math.round(v * 100);
        if (!sous.has(k)) sous.set(k, []);
        sous.get(k).push(t);
      },
      P = [];
    for (const t of st.tx)
      if (!pris.has(t)) {
        const v = signe(t, cats);
        mettre(v, t);
        if (t.split) for (const d of [-0.01, 0, 0.01]) mettre(2 * v + d, t);
      } // dépense partagée : le journal garde la moitié
    for (const o of ops)
      if (!o.deja)
        for (const t of sous.get(Math.round(o.a * 100)) || []) {
          const e = ecart(t.date, o.date);
          if (e <= (t.bq ? 1 : 5)) P.push([e, o, t]);
        }
    for (const [, o, t] of P.sort((a, b) => a[0] - b[0]))
      if (!o.deja && !pris.has(t)) {
        o.deja = t;
        pris.add(t);
      }
  }
  /* Même montant, mais ni le même nom ni la même catégorie : à toi de dire. */
  const douteux = o =>
    !o.sur && o.cat !== o.deja.cat && !mots(o.nom + " " + o.brut).some(m => mots(o.deja.label).includes(m));
  return { lire, joli, montant, date, ranger, rapprocher, douteux, cle };
})();

/* ============ 2. La fenêtre : choisir le fichier, vérifier, ajouter ============ */
const RV = { L: [], vu: {}, dernier: null };
const pls = (n, un, des) => n + " " + (n > 1 ? des : un);
function ouvrirReleve() {
  Object.assign(RV, { L: [], nonLues: [], autres: 0, noms: [], positif: false, devine: false, depuis: "" });
  $("rv-corps").innerHTML =
    `<p>Choisis le fichier d'opérations de ta banque, au format CSV, OFX ou QIF. Tu vérifies tout avant d'ajouter.</p>
    <label class="btn fichier">Choisir le fichier<input type="file" id="rv-f" multiple></label><p id="rv-err" class="neg" role="alert"></p>
    <details class="aide"><summary>Où trouver ce fichier</summary><p class="dim">Sur le site de ta banque, ouvre ton compte et cherche « Télécharger » ou « Exporter » les opérations. Choisis CSV ou OFX. Un relevé en PDF ne convient pas.</p><p class="dim">Sur iPhone, le fichier arrive dans l'appli Fichiers, dossier Téléchargements.</p></details>
    <p class="dim">Le fichier est lu sur ton appareil et n'est envoyé nulle part.</p>`;
  $("rv-ok").hidden = true;
  $("rv-bg").classList.add("show");
  sndOpen();
}
const fermerReleve = () => {
  $("rv-bg").classList.remove("show");
  $("rv-corps").innerHTML = "";
};
async function lireReleve(F) {
  const E = $("rv-err");
  E.textContent = "";
  const L = [],
    cles = new Map();
  try {
    for (const f of F) {
      const r = Releve.lire(await f.arrayBuffer());
      RV.nonLues.push(...r.nonLues);
      RV.autres += r.autres;
      RV.positif ||= r.positif;
      RV.devine ||= !!r.devine;
      RV.noms.push(f.name);
      for (const o of r.ops)
        if (!cles.has(o.bq) || cles.get(o.bq) === f) {
          cles.set(o.bq, f);
          L.push(o);
        }
    }
  } catch (e) {
    E.textContent = e.message;
    RV.nonLues = [];
    RV.noms = [];
    sndBad();
    return;
  }
  RV.L = L.sort((a, b) => b.date.localeCompare(a.date));
  RV.depuis = L.at(-1).date;
  preparerReleve();
}
function preparerReleve() {
  Releve.rapprocher(RV.L, st);
  Releve.ranger(RV.L, st);
  RV.L.forEach((o, i) => {
    o.i = i;
    o.touche = false;
    o.zone = o.deja ? (Releve.douteux(o) ? "doute" : "deja") : o.cat ? "pret" : "faire";
    if (o.deja) o.cat = "";
  });
  RV.vu = { faire: 40, doute: 40, pret: 40, deja: 40 };
  RV.ouverts = new Set();
  peindreReleve();
}
const dansPeriode = o => o.date >= RV.depuis,
  zoneRv = z => RV.L.filter(o => o.zone === z && dansPeriode(o));
const optionsRv = (cat, vide) =>
  (cat === null ? '<option value="*" selected disabled>Plusieurs choix</option>' : "") +
  `<option value="">${vide}</option>` +
  catOptions(cat);
const sommeRv = a => `<b class="amount${a > 0 ? " gain" : ""}">${a > 0 ? "+ " : "− "}${eur2(Math.abs(a))}</b>`;
const ligneRv = o =>
  `<div class="rvl${o.cat || o.deja ? "" : " vide"}" data-i="${o.i}"><div><b>${esc(o.nom)}</b><span class="dim">${fdate(o.date)}${o.deja ? (o.sur ? " · déjà importée" : ` · déjà noté : ${esc(o.deja.label)}, le ${fdate(o.deja.date)}`) : ""}</span></div>${sommeRv(o.a)}<select aria-label="Catégorie de ${esc(o.nom)}, ${fdate(o.date)}">${optionsRv(o.cat, o.zone === "faire" ? "Choisir une catégorie" : "Ne pas ajouter")}</select></div>`;
/* À classer et prêtes : une carte par marchand, qu'on peut ouvrir ligne par ligne. */
const groupeRv = (z, cle) => zoneRv(z).filter(o => o.cle === cle);
function carteRv(z, G) {
  if (G.length < 2) return ligneRv(G[0]);
  const cats = new Set(G.map(o => o.cat)),
    k = z + G[0].cle,
    ouvert = RV.ouverts.has(k),
    noms = new Set(G.map(o => o.nom));
  return `<div class="rvg" data-z="${z}" data-k="${esc(G[0].cle)}"><div class="rvl${G.every(o => o.cat) ? "" : " vide"}" data-g><div><b>${esc(G[0].nom)}</b><span class="dim">${G.length} opérations, du ${fdate(G.at(-1).date)} au ${fdate(G[0].date)}</span></div>${sommeRv(G.reduce((a, o) => a + o.a, 0))}<select aria-label="Catégorie de ${esc(G[0].nom)}">${optionsRv(cats.size > 1 ? null : G[0].cat, z === "faire" ? "Choisir une catégorie" : "Ne pas ajouter")}</select>
    <button type="button" class="rvv" data-ouvre aria-expanded="${ouvert}">${ouvert ? "Refermer" : noms.size > 1 ? `Voir les ${G.length}, avec leurs noms` : `Voir les ${G.length}`}</button></div>${ouvert ? G.map(ligneRv).join("") : ""}</div>`;
}
function blocRv(z) {
  const L = zoneRv(z),
    n = RV.vu[z];
  let C;
  if (z === "faire" || z === "pret") {
    const M = new Map();
    for (const o of L) M.has(o.cle) ? M.get(o.cle).push(o) : M.set(o.cle, [o]);
    const poids = G => Math.abs(G.reduce((a, o) => a + o.a, 0));
    C = [...M.values()].sort((a, b) => poids(b) - poids(a)).map(G => () => carteRv(z, G));
  } else C = L.map(o => () => ligneRv(o));
  return (
    C.slice(0, n)
      .map(f => f())
      .join("") +
    (C.length > n
      ? `<button type="button" class="btn ghost sm" data-plus="${z}">Voir ${Math.min(40, C.length - n)} de plus</button>`
      : "")
  );
}
function peindreReleve() {
  const n = z => zoneRv(z).length,
    D = RV.L.map(o => o.date),
    F = n("faire"),
    P = n("pret"),
    Q = n("doute"),
    J = n("deja");
  $("rv-corps").innerHTML =
    `<p>${pls(RV.L.length, "opération lue", "opérations lues")}, du ${fdate(D.at(-1))} au ${fdate(D[0])}.${RV.autres ? ` ${pls(RV.autres, "autre laissée", "autres laissées")} de côté : devise étrangère, en attente ou annulée.` : ""}${RV.devine ? " Le fichier n'a pas de titres de colonnes, je les ai devinés : vérifie bien les montants." : ""}</p>
    <label class="fld">À partir du<input type="date" id="rv-d" value="${RV.depuis}" min="${D.at(-1)}" max="${D[0]}"></label>
    ${RV.positif ? '<div class="avis"><span>Tous les montants sont positifs dans ce fichier.</span><button type="button" class="btn ghost sm" id="rv-inv">Ce sont des dépenses</button></div>' : ""}
    ${F ? `<h3>À classer <span class="dim" id="rv-nf"></span></h3><p class="dim">Un choix par marchand. Argent s'en souvient pour les prochains relevés.</p><div id="rv-faire">${blocRv("faire")}</div>` : ""}
    ${Q ? `<h3>Peut-être déjà notées <span class="dim">${Q}</span></h3><p class="dim">Le même montant est dans ton journal à cinq jours près, sous un autre nom. Si c'est une autre opération, choisis sa catégorie pour l'ajouter.</p><div id="rv-doute">${blocRv("doute")}</div>` : ""}
    ${P ? `<details open><summary><h3>Prêtes <span class="dim">${P}</span></h3></summary><p class="dim">Catégories proposées d'après ton journal ou le nom du marchand. Corrige si besoin.</p><div id="rv-pret">${blocRv("pret")}</div></details>` : ""}
    ${J ? `<details><summary><h3>Déjà dans ton journal <span class="dim">${J}</span></h3></summary><p class="dim">Elles ne seront pas ajoutées, sauf si tu choisis une catégorie.</p><div id="rv-deja">${blocRv("deja")}</div></details>` : ""}
    ${
      RV.nonLues.length
        ? `<details><summary><h3>Lignes non lues <span class="dim">${RV.nonLues.length}</span></h3></summary><p class="dim">Sans date ou sans montant, souvent un titre ou un total.</p>${RV.nonLues
            .slice(0, 30)
            .map(t => `<p class="dim rvx">${esc(t.slice(0, 160))}</p>`)
            .join("")}</details>`
        : ""
    }`;
  $("rv-ok").hidden = false;
  compterRv();
}
function compterRv() {
  const L = RV.L.filter(o => dansPeriode(o) && o.cat),
    r = zoneRv("faire").filter(o => !o.cat).length,
    b = $("rv-ok");
  b.disabled = !L.length;
  b.textContent = L.length ? `Ajouter ${pls(L.length, "opération", "opérations")}` : "Rien à ajouter";
  if ($("rv-nf")) $("rv-nf").textContent = r || "terminé";
}
$("rv-bg").addEventListener("change", e => {
  const t = e.target;
  if (t.id === "rv-f") return void (t.files.length && lireReleve([...t.files]).then(() => (t.value = "")));
  if (t.id === "rv-d") {
    const D = RV.L.map(o => o.date);
    RV.depuis = t.value || D.at(-1);
    return peindreReleve();
  }
  const l = t.closest(".rvl"),
    g = t.closest(".rvg");
  if (!l) return;
  const tout = "g" in l.dataset,
    L = tout ? groupeRv(g.dataset.z, g.dataset.k) : [RV.L[+l.dataset.i]];
  for (const o of L) {
    o.cat = t.value;
    o.touche = tout || !g;
  } // une ligne réglée à part ne change pas la règle du marchand
  redessinerRv(g || l, tout ? null : l.dataset.i);
  compterRv();
});
/* Redessine une carte sur place : la liste ne bouge pas sous le doigt. */
function redessinerRv(el, i) {
  const G = el.dataset.z && groupeRv(el.dataset.z, el.dataset.k),
    d = document.createElement("div");
  d.innerHTML = G ? carteRv(el.dataset.z, G) : ligneRv(RV.L[+el.dataset.i]);
  const n = d.firstElementChild;
  el.replaceWith(n);
  ((i != null && n.querySelector(`[data-i="${i}"] select`)) || n.querySelector("select")).focus({
    preventScroll: true
  });
}
$("rv-bg").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (e.target === $("rv-bg") && !RV.L.length) return fermerReleve();
  if (!b) return;
  if (b.dataset.plus) {
    const z = b.dataset.plus;
    RV.vu[z] += 40;
    $("rv-" + z).innerHTML = blocRv(z);
  } else if ("ouvre" in b.dataset) {
    const g = b.closest(".rvg"),
      k = g.dataset.z + g.dataset.k;
    RV.ouverts.has(k) ? RV.ouverts.delete(k) : RV.ouverts.add(k);
    redessinerRv(g);
  } else if (b.id === "rv-inv") {
    RV.L.forEach(o => {
      o.a = -o.a;
      o.cle = "-" + o.cle.slice(1);
    });
    RV.positif = false;
    preparerReleve();
  } else if (b.id === "rv-non") fermerReleve();
  else if (b.id === "rv-ok") ajouterReleve();
});
function ajouterReleve() {
  const L = RV.L.filter(o => dansPeriode(o) && o.cat);
  if (!L.length) return;
  pont.copie("avant l'ajout d'un relevé bancaire");
  const lot = uid(),
    lies = [];
  st.regles ||= {};
  L.forEach((o, i) => {
    const g = catById(o.cat).group;
    st.tx.push({
      id: uid() + i.toString(36),
      date: o.date,
      label: o.nom,
      amount: Math.round((g === "revenu" ? o.a : -o.a) * 100) / 100,
      cat: o.cat,
      notes: "",
      split: false,
      bq: o.bq,
      lot
    });
  });
  /* Reconnue à la main dans le journal : elle le sera tout de suite au prochain relevé. */
  for (const o of RV.L)
    if (o.zone === "deja" && !o.sur && !o.cat && !o.deja.bq) {
      o.deja.bq = o.bq;
      lies.push(o.deja.id);
    }
  for (const o of RV.L)
    if (o.touche && o.cat) {
      delete st.regles[o.cle];
      st.regles[o.cle] = o.cat;
    }
  const K = Object.keys(st.regles);
  for (const k of K.slice(0, Math.max(0, K.length - 500))) delete st.regles[k]; // les 500 derniers choix
  RV.dernier = { lot, n: L.length, lies };
  save();
  fermerReleve();
  montrerEcran("journal");
  renderAll();
  $("f-month").value = mkey(L[0].date);
  renderJournal();
  peindreLot();
  toast(`${pls(L.length, "opération ajoutée", "opérations ajoutées")} au journal.`);
  sndTick();
  checkRankUp();
}
function peindreLot() {
  const d = RV.dernier;
  $("t-lot").hidden = !d;
  if (d)
    $("t-lot").innerHTML =
      `<span>${pls(d.n, "opération ajoutée", "opérations ajoutées")} depuis ton relevé.</span><button type="button" class="btn ghost sm" id="rv-annule">Annuler</button>`;
}
$("t-lot").addEventListener("click", e => {
  if (e.target.id !== "rv-annule" || !RV.dernier) return;
  const { lot, lies } = RV.dernier,
    n = st.tx.length;
  st.tx = st.tx.filter(t => t.lot !== lot);
  for (const t of st.tx) if (lies.includes(t.id)) delete t.bq;
  RV.dernier = null;
  save();
  renderAll();
  peindreLot();
  toast(`${pls(n - st.tx.length, "opération retirée", "opérations retirées")}.`);
});
$("btn-releve").onclick = ouvrirReleve;
