"use strict";
/* ============ Achats dits en une phrase, compris sans Claude ============ */
/* « j'ai acheté les 3 kg de pommes de terre pour 7 € » : la dépense va dans le journal, et l'article est coché si le besoin de la semaine est couvert. */
/* Aussi : « décoche le lait », « il faut acheter du café », « qu'est-ce qu'il reste à acheter ? ». */
const CHIFFRE = {
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
  onze: 11,
  douze: 12,
  treize: 13,
  quatorze: 14,
  quinze: 15,
  seize: 16,
  vingt: 20,
  vingts: 20,
  trente: 30,
  quarante: 40,
  cinquante: 50,
  soixante: 60,
  cent: 100,
  cents: 100
};
const UNITES = {
  kilogramme: "kg",
  kilo: "kg",
  kg: "kg",
  gramme: "g",
  gr: "g",
  g: "g",
  litre: "l",
  l: "l",
  centilitre: "cl",
  cl: "cl",
  ml: "ml",
  livre: "livre",
  douzaine: "douzaine",
  tranche: "tranche",
  morceau: "morceau",
  piece: "piece",
  unite: "piece",
  filet: "filet",
  boite: "boite",
  pot: "pot",
  brique: "brique",
  ...Object.fromEntries(
    "conserve paquet sachet bouteille barquette plaquette plaque pack lot carton botte tete tube flacon bocal sac"
      .split(" ")
      .map(u => [u, u === "conserve" ? "boite" : "paquet"])
  )
};
const UNITE =
    "(?:" +
    Object.keys(UNITES)
      .sort((a, b) => b.length - a.length)
      .map(u => (u === "livre" ? "livres?(?= de )" : u.length > 2 ? u + "(?:s|x)?" : u))
      .join("|") +
    ")(?![a-z'])",
  uniteDe = m => UNITES[m] || UNITES[m.replace(/[sx]$/, "")];
const LETTRE =
  "(?:" +
  Object.keys(CHIFFRE)
    .sort((a, b) => b.length - a.length)
    .join("|") +
  ")(?![a-z])";
/* Mots qui précisent un article sans en faire un autre ; petits adjectifs placés devant ; morceaux qu'on peut taire (« du colin » pour « Filets de colin »). */
const PRECISION = new Set(
    "entier uht long fin iode tranche moulu doux nature complet bio frais fraiche surgele".split(" ")
  ),
  DEVANT = new Set("petit petite gro grosse grand grande bon bonne nouveau".split(" ")),
  MORCEAU = new Set("filet cuisse cote flocon escalope tranche pave".split(" "));
const AUSSI = [
  [/\bpatates?\b/g, "pommes de terre"],
  [/\b(?:viande hachee|steaks? haches?)\b/g, "boeuf hache"],
  [/\b(?:gruyere|fromage) rape\b/g, "emmental rape"]
];
const racine = m => (m.length > 3 ? m.replace(/[sx]$/, "") : m);

/* ---- 1. Reconnaître un article ---- */
/* Un nom : ses mots, ses compléments en « de », ses compléments en « à » ou « en ». */
function decouper(nom) {
  const o = { t: [], de: [], a: [] };
  let ou = "t";
  for (const m of sansAcc(nom).match(/[a-z]+/g) || [])
    if (/^(de|d|du|des)$/.test(m)) ou = o.t.length && ou !== "a" ? "de" : ou;
    else if (/^(a|au|aux|en)$/.test(m)) ou = o.t.length ? "a" : ou;
    else if (!/^(l|la|le|les|ou|et|un|une)$/.test(m)) o[ou].push(racine(m));
  return o;
}
/* À quel point « dit » désigne l'article : null si non, sinon des écarts, du plus au moins important. */
function ecarts(dit, art) {
  const tout = [...art.t, ...art.de, ...art.a],
    tete = dit.t[0];
  if (!tete || !(art.t.includes(tete) || (MORCEAU.has(art.t[0]) && art.de.includes(tete)))) return null;
  const mots = [...dit.t, ...dit.de, ...dit.a],
    reste = L => L.filter(m => !mots.includes(m) && !PRECISION.has(m)).length;
  if (
    [...dit.de, ...dit.a].some(m => !tout.includes(m)) ||
    (DEVANT.has(tete) && !(dit.t[1] && tout.includes(dit.t[1])))
  )
    return null; // « pain au chocolat » n'est pas « Pain »
  if (dit.t.some(m => !tout.includes(m) && !PRECISION.has(m)) && reste([...art.t, ...art.de])) return null; // « haricots verts » n'est pas « Haricots rouges »
  return [art.t[0] === tete ? 0 : 1, -mots.filter(m => tout.includes(m)).length, reste(art.de), reste(art.t)];
}
/* L'article voulu, plusieurs s'ils se valent, ou rien. */
function trouverArticle(dit, L) {
  const essai = t => {
    const d = decouper(t),
      N = L.map(a => ({ a, e: ecarts(d, decouper(a.nom)) }))
        .filter(x => x.e)
        .sort((x, y) => {
          for (let i = 0; i < 4; i++) if (x.e[i] !== y.e[i]) return x.e[i] - y.e[i];
          return 0;
        });
    const M = N.filter(x => x.e.join() === N[0].e.join()).map(x => x.a),
      libres = M.filter(a => !a.pris);
    return libres.length === 1 ? libres : M;
  };
  const A = essai(dit);
  if (A.length) return A;
  const [un, ...suite] = dit.split(" ");
  return DEVANT.has(racine(un)) && suite.length ? essai(suite.join(" ")) : [];
}
/* « pommes de terre carottes », dicté sans virgule : accepté si chaque bout est un article. */
function chercherArticles(c, A) {
  const un = t => trouverArticle(t, A),
    L = un(c.dit),
    M = L.length || c.nu === c.dit ? L : un(c.nu);
  if (M.length) return [M];
  const suite = m => {
    if (!m.length) return [];
    for (let i = m.length; i > 0; i--) {
      const x = un(m.slice(0, i).join(" ")),
        r = x.length === 1 && !/^(?:de|a|au|aux|en|d'.*|l'.*)$/.test(m[i] || "") && suite(m.slice(i));
      if (r) return [x, ...r];
    }
    return null;
  };
  return suite(c.nu.split(" ")) || [];
}

/* ---- 2. Lire les nombres, les prix, les quantités ---- */
/* « trois kilos et demi » → 3.5 kilos ; « sept euros cinquante » → 7 euros 50 ; « un kilo » → 1 kilo */
const enChiffres = s =>
  s
    .replace(new RegExp(`\\b${LETTRE}(?:[ -](?:et )?(?:${LETTRE}|une?(?![a-z])))*`, "g"), r => {
      let n = 0,
        der = 0,
        sou = 0;
      for (const m of r.match(/[a-z]+/g)) {
        const v = CHIFFRE[m] || (/^une?$/.test(m) ? 1 : 0);
        if (!v) continue;
        if (v === 100) n = (n || 1) * 100;
        else if (v === 20 && der === 4) n += 76;
        else if (der && der < 20 && v >= 20) sou = v;
        else n += v;
        der = v;
      }
      return n + sou / 100;
    })
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(new RegExp(`\\b(?:une? )?demie?[- ](?=${UNITE})`, "g"), "0.5 ")
    .replace(new RegExp(`\\bune? (?=(?:${UNITE}|euros?\\b))`, "g"), "1 ")
    .replace(new RegExp(`(\\d+(?:\\.\\d+)?) ?(${UNITE}) et demie?\\b`, "g"), (_, n, u) => +n + 0.5 + " " + u);
const PRIX = new RegExp(
  `(?:\\b(pour|a|de)\\s+)?(?:(?:seulement|environ|juste|un total de)\\s+)?(\\d+(?:\\.\\d+)?) ?(?:€|euros?\\b|balles\\b)(?: ?(?:et )?(\\d{1,2})(?![\\d.])(?! ?${UNITE})(?: centimes?)?)?(?:\\s*(?:(?:le|la|du|au|par|chaque)\\s+|l'|/ ?)?(${UNITE}|chacune?s?\\b))?|(?:\\b(pour|a)\\s+)?(\\d{1,2}) centimes?\\b(?:\\s*(?:(?:le|la|du|au|par|chaque)\\s+|l'|/ ?)?(${UNITE}|chacune?s?\\b))?`,
  "g"
);
/* La phrase en lignes { n, u, dit, nu } et en prix { val, par, L : lignes payées }. */
function lireAchats(s) {
  const prix = [];
  for (const [de, vers] of AUSSI) s = s.replace(de, vers);
  s = enChiffres(s)
    .replace(PRIX, (_, mot, eu, ct, par, mot2, c2, par2) => {
      const p = par || par2;
      prix.push({
        val: eu ? +eu + (ct ? +ct.padEnd(2, "0") / 100 : 0) : +c2 / 100,
        un: mot === "a" || mot2 === "a",
        par: p ? uniteDe(p) || "piece" : "",
        L: []
      });
      return ` , @${String.fromCharCode(96 + prix.length)} , `;
    })
    .replace(
      /\b(?:ce|cet|cette)\s+(?:matin|midi|apres-midi|soir|semaine)\b|\b(?:avant-)?hier(?: matin| midi| soir)?\b|\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: (?:dernier|matin|midi|soir|apres-midi))?\b|\baujourd'hui\b|\btout a l'heure\b|\bs'il te plait\b|\ben (?:promo\w*|solde)\b|\b(?:en|le) tout\b|\bau total\b/g,
      ","
    )
    .replace(/\bchez\s+(?:le |la |mon |ma )?\S+/g, ",")
    .replace(
      /(?:\b(?:au|a la|a|dans le|dans la)\s+|\ba l')(?:marche|supermarche|hypermarche|magasin|drive|boulangerie|boucherie|epicerie|ferme|carrefour|lidl|leclerc|auchan|intermarche|monoprix|casino|aldi|super u)\b/g,
      ","
    )
    .replace(/\d+(?:\.\d+)?/g, " , #$& ")
    .replace(/\b(?:pour|avec)\b[^,]*/g, ",")
    .replace(
      /(^|[^a-z'])(a |au )?(?:de la |de l'|du |des |les |le |la |l'|une? |mes |mon |ma |nos |notre |ces |cette |ce )/g,
      (x, av, a) => (a ? x : av + ", ")
    ); // « à l'huile » reste entier
  const L = [];
  let ouvert = [],
    avance = null,
    lot = null;
  for (let x of s.split(/[,;:!?+]|\.(?!\d)| et | puis | ainsi que /)) {
    x = x.trim();
    const p = x.match(/^@([a-z])$/);
    if (p) {
      const d = prix[p[1].charCodeAt(0) - 97];
      if (!ouvert.length) avance = d;
      else {
        d.L = d.un || d.par ? ouvert.slice(-1) : ouvert;
        ouvert = ouvert.filter(l => !d.L.includes(l));
        avance = null;
      }
      continue;
    }
    let n = null,
      u = "";
    const q = x.match(new RegExp(`^#(\\S+)\\s*(${UNITE})?`));
    if (q) {
      n = +q[1];
      u = q[2] ? uniteDe(q[2]) : "";
      x = x.slice(q[0].length);
    }
    x = x
      .replace(/[^a-z0-9'\- ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const dit = x
      .replace(
        /^(?:de |d'|en |au |aux |aussi |encore |tous? |toutes? )+|(?:^| )(?:(?:de|a|au|aussi|encore|deja|le|la|les|en|tous?|toutes?)(?: |$))+$/g,
        ""
      )
      .trim();
    if (!dit) {
      if (n != null) {
        const der = ouvert.at(-1);
        if (der && der.n == null) Object.assign(der, { n, u });
        else lot = { n, u };
      }
      continue;
    } // « des pâtes, 3 paquets » ; « 2 paquets de 500 g »
    const nu = dit.replace(new RegExp(`^(?:${UNITE})(?: de | (?=d'))?(?:d')?`), "").trim();
    if (nu.length < 2 || /^(?:(?:ai|on|plus|courses?)$|(?:j'|je |ils? |elles? |c'|c |ca |on |qui |que |qu'))/.test(nu))
      continue;
    if (lot) {
      n = lot.n * (n ?? 1);
      u ||= lot.u;
      lot = null;
    }
    const l = { n, u, dit, nu };
    L.push(l);
    if (avance) {
      avance.L.push(l);
      if (avance.un || avance.par) avance = null;
    } else ouvert.push(l);
  }
  return { L, prix };
}

/* ---- 3. Agir ---- */
let attente1 = null; // question posée par Jarvis : { h, fn } ; la réponse suivante la complète
const KILO = { kg: 1, g: 0.001, livre: 0.5 },
  LITRE = { l: 1, cl: 0.01, ml: 0.001 },
  NOMU = { kg: "kg", g: "g", l: "L", cl: "cl", ml: "ml", piece: "pièce", boite: "boîte" };
const nb = n => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(n),
  euros = v => (Number.isInteger(v) ? nb(v) : N2.format(v)) + " €",
  enNoms = L => L.join(", "),
  majus = t => t[0].toUpperCase() + t.slice(1);
const quantiteDite = l =>
  l.n == null
    ? ""
    : l.u === "g" && l.n >= 1000
      ? nb(l.n / 1000) + " kg"
      : nb(l.n) +
        (l.u
          ? " " +
            (NOMU[l.u] || l.u) +
            (l.n >= 2 && !/^(kg|g|l|cl|ml)$/.test(l.u) ? (l.u === "morceau" ? "x" : "s") : "")
          : "");
/* Le total payé : 3 kg à 2 € le kilo font 6 €. null : il manque le poids ou le volume. */
function totalDe(p) {
  const l = p.L[0];
  if (!p.par || !l) return { v: p.val };
  const T = KILO[p.par] ? KILO : LITRE[p.par] ? LITRE : null,
    n = T ? (T[l.u] ? (l.n * T[l.u]) / T[p.par] : null) : (l.n ?? 1);
  if (n == null) return null;
  return {
    v: Math.round(n * p.val * 100) / 100,
    calcul: n === 1 ? "" : `${T ? nb(n) + " " + NOMU[p.par] : nb(n)} × ${euros(p.val)}`
  };
}
/* Mots courants → mot attendu dans le nom d'une catégorie. */
const RAYONS = {
  restaurant: "resto restaurant cafe bar biere verre cocktail kebab burger pizzeria",
  carburant: "essence gasoil diesel plein gazole",
  transport: "train bus metro tram taxi",
  vetement: "pull chaussure pantalon jean chemise robe veste manteau basket chaussette pyjama",
  pharmacie: "medicament medecin dentiste ordonnance",
  loisir: "cinema livre concert musee jeu"
};
/* La catégorie : dite, celle des courses, celle déjà choisie pour le même achat, ou un nom qui correspond sans hésitation. Sinon null : Jarvis demande. */
async function categorieDe(nom, alimentaire, dite) {
  const cat = n => agir("fin", "categorie", n);
  if (dite) {
    const c = await cat(dite);
    if (c) return c;
  }
  if (alimentaire)
    for (const n of ["Courses alimentaires", "courses", "aliment", "supermarche"]) {
      const c = await cat(n);
      if (c && c.groupe !== "revenu") return c;
    }
  const mots = t => (sansAcc(t).match(/[a-z]{3,}/g) || []).map(racine),
    mot = mots(nom).find(m => !DEVANT.has(m));
  if (!mot) return null;
  const n = {},
    s = D("fin"),
    C = new Map(s?.o.cats.map(c => [c.id, c]));
  for (const o of (s?.o.tx || []).map(t => ({
    libelle: t.label || "",
    categorie: C.get(t.cat)?.name,
    groupe: C.get(t.cat)?.group || "pro"
  }))) {
    if (!o.categorie) continue;
    if (!/revenu|epargne/.test(o.groupe) && mots(o.libelle).includes(mot)) n[o.categorie] = (n[o.categorie] || 0) + 1;
  }
  const m = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  if (m) return cat(m[0]);
  for (const x of [mot, Object.keys(RAYONS).find(k => RAYONS[k].split(" ").includes(mot))]) {
    if (!x) continue;
    const L = [];
    for (const c of calc("fin")?.categories || []) if (mots(c).includes(racine(x))) L.push(await cat(c));
    const bon = L.filter(c => c && !/revenu|epargne/.test(c.groupe));
    if (bon.length === 1) return bon[0];
  }
  return null;
}
const dateDite = s => {
  if (/\bavant-hier\b/.test(s)) return plus(jour(), -2);
  if (/\bhier\b/.test(s)) return plus(jour(), -1);
  const i = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"].findIndex(j =>
    new RegExp(`\\b${j}\\b`).test(s)
  );
  return i < 0 ? jour() : plus(jour(), -((wd(new Date()) - i + 7) % 7));
};
/* Ce qui entoure une dépense et n'en est pas le sujet : le jour, le compte joint, un montant dit sans « € ».
   Renvoie { q, date, joint } avec une phrase nettoyée, ou null s'il n'y a rien à préparer. */
const COMPTEJ =
    /,? ?(?:\b(?:avec|sur|via|par|depuis|de|du|au|en) )*(?:\b(?:le|la|notre|mon) )?\b(?:compte|carte) (?:bancaire )?(?:joint|jointe|commune?)(?![a-z])/,
  SANSUNITE =
    "(?![\\d.,]|\\d| ?(?:€|euros?|balles|kg|kilos?|g|grammes?|l|litres?|cl|ml|km|m|metres?|h|heures?|min|minutes?|pas|kcal|calories|%|/|:)(?![a-z]))";
function preparerDepense(q0) {
  let q = q0.normalize("NFC").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
  const s0 = plat1(q);
  if (
    s0.length !== q.length ||
    /\?\s*$|\b(?:combien|chaque|tous les|toutes les|par mois|par an|recu|touche|gagne|epargne|de cote|livret|pese|poids|dormi|couru)\b/.test(
      s0
    ) ||
    /^(?:change|corrige|modifie|deplace|decale|supprime|enleve|retire|annule|remplace|remets?|ouvre|affiche|montre|cherche|rappelle|bilan)/.test(
      s0
    )
  )
    return null;
  const ote = (i, f) =>
    (q = (q.slice(0, i) + " " + q.slice(f))
      .replace(/\s+/g, " ")
      .replace(/ (?=[,.])/g, "")
      .trim());
  const j = s0.match(COMPTEJ);
  if (j) ote(j.index, j.index + j[0].length);
  /* « 28,32 McDonald's », « j'ai dépensé 28 au restaurant » */
  let s = plat1(q);
  if (!/€|\beuros?\b|\bballes\b|\bcentimes?\b/.test(s)) {
    const verbe = /\b(?:depense|paye|coute|regle)/.test(s),
      m =
        s.match(new RegExp(`(?<![\\d.,])\\d{1,5},\\d{1,2}${SANSUNITE}`)) ||
        ((verbe || j) &&
          s.match(
            new RegExp(
              `(?<![\\d.,/])\\d{1,5}(?:\\.\\d{2})?${SANSUNITE}(?! (?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec))`
            )
          ));
    if (!m || !(verbe || j || m.index === 0 || m.index + m[0].length === s.length)) return null;
    const f = m.index + m[0].length;
    q = q.slice(0, f) + " €" + q.slice(f);
    s = plat1(q);
  }
  /* Une heure ou un jour à venir : c'est un rendez-vous ou une échéance, pas une dépense faite. */
  const J = reperes(q);
  if (J.some(x => x.h || x.d.sem || x.d.mois || x.d.rel > 0)) return null;
  const T = [...new Set(J.map(x => jourVise(x.d, { passe: true })))];
  if (T.some((t, i) => !J[i].d.a && t < plus(jour(), -120))) return null;
  if (T.length === 1) for (const x of J.reverse()) ote(x.i, x.f);
  q = q.replace(/^[\s:,;-]+|[\s:,;-]+$/g, "");
  return { q, joint: !!j, date: T.length === 1 ? T[0] : "", dates: T.length };
}
async function noterDepense({ date, libelle, montant: total, calcul, c, joint }, lot, encore) {
  /* Le compte joint : le journal ne garde que la moitié, comme « Dépense partagée » dans Argent. */
  const montant = joint ? Math.round((total / 2) * 100) / 100 : total;
  calcul = joint ? `ta moitié de ${euros(total)}, compte joint` : calcul;
  if (
    !encore &&
    operations({ du: date, au: date }).operations.some(
      o => o.categorie === c.nom && Math.abs(o.montant - montant) < 0.005 && sansAcc(o.libelle) === sansAcc(libelle)
    )
  )
    return {
      double: true,
      t: `Déjà dans le journal : ${libelle}, ${euros(montant)}. Je ne l'ai pas noté deux fois. Si c'est un second achat, redis-le avec « encore ».`
    };
  await faire(
    () =>
      agir("fin", "ajouter", {
        date,
        libelle,
        montant,
        cat: c.id,
        ...(joint && { partage: true, notes: `Compte joint – total ${N2.format(total)} € (½ conservé)` })
      }),
    lot
  );
  lot.L.push(`${libelle} : ${euros(montant)}, ${c.nom}`);
  return {
    t: `Dépense notée dans le journal : ${libelle}, ${euros(montant)}${calcul ? ` (${calcul})` : ""}, dans ${c.nom}${date === jour() ? "" : ", " + long(date)}.`
  };
}
const ALIM =
    /^(?:boulang|patiss|bouch|charcut|poissonn|fromag|epicer|primeur|marche$|supermarche|hypermarche|carrefour|lidl|leclerc|auchan|intermarche|monoprix|casino$|aldi|super u|courses$)/,
  LIEU = /(?:\bchez (?:le |la |les |mon |ma )?|\b(?:au|a la|dans (?:le|la)) |\ba l')([a-z][a-z'-]{2,})/; // un achat dit par son magasin
const VERBE =
    "(?:r?achet(?:er|ees?|es?)|pris(?:es?)?|repris|prendre|paye(?:es?|s|r)?|depens(?:er|ees?|es?)|trouvee?s?|ramenee?s?|rapportee?s?|recuperee?s?)",
  FORT = /\br?achet/;
/* Renvoie la réponse, ou null si la phrase ne parle ni des courses ni d'un achat. */
async function parlerCourses(q, lot, ctx = {}) {
  const s = sansAcc(q.normalize("NFC")).replace(/[’`]/g, "'").replace(/\s+/g, " ").trim(),
    O = new Map(
      (q.match(/[\p{L}\p{N}-]+/gu) || []).map(m => [
        sansAcc(m),
        /^\p{Lu}\p{Ll}+\p{Lu}\p{Ll}/u.test(m) ? m : m.toLowerCase()
      ])
    ),
    beau = t => majus(t.replace(/[a-z0-9-]+/g, m => O.get(m) || m)).slice(0, 80);
  if (attente1) {
    const a = attente1;
    attente1 = null;
    if (Date.now() - a.h < 6e5) {
      const r = await a.fn(s, lot);
      if (r) return r;
    }
  }
  /* Une question ne coche jamais rien. */
  const question =
    /\?$|^(?:est-ce|ai-je|as-tu|a-t-on|avons-nous|faut-il|y a-t-il|dis-moi si|qu|combien|ou en|quel)/.test(s);
  if (question && new RegExp(`\\b(?:${VERBE}|coche|liste|courses)`).test(s)) {
    const A = await agir("courses", "articles"),
      N = lireAchats(
        s.replace(
          new RegExp(
            `\\b(?:est-ce qu(?:e |')|dis-moi si|ai-je|as-tu|a-t-on|avons-nous|faut-il|y a-t-il|il (?:me |nous )?(?:faut|reste|manque)|j'ai|on a|je dois|on doit|deja|bien|encore|est|sont|a ${VERBE}|${VERBE}|coche|(?:dans|sur) (?:ma |la |les )?(?:liste )?(?:de )?courses?|(?:dans|sur) (?:ma |la )?liste)(?![a-z])`,
            "g"
          ),
          " , "
        )
      )
        .L.flatMap(c => chercherArticles(c, A))
        .flat();
    if (N.length) return N.map(a => a.nom + (a.pris ? " : déjà pris." : " : à prendre.")).join("\n");
  }
  const reste =
    !/budget/.test(s) &&
    /\b(?:reste|manque)\b.*\b(?:r?acheter|prendre|courses)\b|\bqu(?:oi|e|'est-ce)\b.*\br?acheter\b|^(?:ma |la |montre |donne |lis )*(?:moi )?(?:ma |la )?liste (?:de |des )courses\b/.test(
      s
    ) &&
    !/^(?:ajoute|rajoute|mets?)\b/.test(s);
  if (reste) {
    const e = await agir("courses", "etat"),
      L = e.semaines[e.semaine - 1].a_prendre,
      R = {};
    L.forEach(a => (R[a.rayon] ||= []).push(a.nom + (a.nombre > 1 ? " × " + a.nombre : "")));
    return L.length
      ? `Il te reste ${pl(L.length, "article")} à prendre, semaine ${e.semaine} du plan :\n` +
          Object.entries(R)
            .map(([r, N]) => `- ${r} : ${enNoms(N)}`)
            .join("\n")
      : `Tout est pris pour la semaine ${e.semaine} du plan.`;
  }
  if (question) return null;
  let m,
    mode = null,
    objet = "",
    sur = false,
    tout = false,
    fort = false;
  const dansCourses = "(?:a|dans|sur|aux)\\s*(?:la |les |ma |mes )?(?:liste (?:de |des ))?courses?",
    argent = /\d\s*€|\beuros?\b|\bballes\b|\bcentimes?\b/.test(s);
  if (
    (m = s.match(new RegExp(`^(?:r?ajoute[rz]?|mets?|note) (.+?) ${dansCourses}\\b`))) ||
    (m = s.match(new RegExp(`^(?:r?ajoute[rz]?|mets?|note) ${dansCourses} ?:? (.+)`))) ||
    (m = s.match(/^(?:il )?(?:faut|faudrait|je dois|on doit|il faut que j')\s?(?:aussi )?r?achet(?:er|e) (.+)/))
  )
    [mode, objet, sur] = ["ajout", m[1], true];
  else if (
    (m = s.match(/^(?:il (?:n')?y a plus|on (?:n')?a plus|(je (?:n')?ai plus|j'ai plus|il (?:me |nous )?manque)) (.+)/))
  )
    [mode, objet, sur] = ["ajout", m[2], !m[1]];
  else if (
    (m = s.match(
      new RegExp(`\\b(?:ai|a|avons) (?:toujours |encore |finalement )?pas (?:encore |du tout )?${VERBE}\\b(.*)`)
    )) ||
    (m = s.match(/^(?:decoche|j'ai oublie)\b(.*)/))
  )
    [mode, objet] = ["retour", m[1]];
  else if (argent && (m = s.match(/\bfait (?:les|mes|nos|des|quelques) (?:courses|achats)\b(.*)/)))
    [mode, objet] = ["total", m[1]];
  else if (
    (m = s.match(
      new RegExp(
        `(?:\\b(?:j'ai|on a|nous avons|(?:je viens|on vient) d(?:e |'))\\s?|^)((?:(?:bien|deja|aussi|encore|enfin|juste|tout) )*)${VERBE}\\b(.*)`
      )
    ))
  ) {
    if (!/^(?:j'|on|nous|je)/.test(m[0]) && !argent) return null;
    fort = FORT.test(m[0].slice(0, m[0].length - m[2].length));
    [mode, objet, sur, tout] = [
      "pris",
      s.slice(0, m.index).replace(/^.*\bj'ai\b.*$/, "") + " , " + m[2],
      fort || argent,
      /tout/.test(m[1])
    ];
  } else if ((m = s.match(/^coche\b(.*?)(?: comme .*| (?:dans|sur) .*courses?)?$/))) [mode, objet] = ["pris", m[1]];
  else if ((m = s.match(/\bmis(?:es?)? (.+?) (?:dans|au) (?:le |mon |notre )?(?:caddie|caddy|panier|chariot)/)))
    [mode, objet] = ["pris", m[1]];
  else if (
    (m = s.match(/^(.+?)\s*[,:]?\s*(?:\b(?:c'est|est|sont) )?(?:deja |bien )?\b(?:achet|pris)(?:e?e?s?)( .*|)$/))
  )
    [mode, objet] = ["pris", m[1] + " " + m[2]];
  if (!mode) return null;
  /* « … catégorie Loisirs » ; « tout, sauf le lait » ; « un café » pris n'est pas un paquet de café. */
  let dite = "";
  objet = objet.replace(/,?\s*\b(?:dans |en )?(?:la )?categorie (.+)$/, (_, c) => {
    dite = c;
    return "";
  });
  const boisson =
      mode === "pris" &&
      !fort &&
      /(?:^|[^a-z])(?:une?|mon|notre|\d+|deux|trois) (?:petits? )?cafes?\b(?! moulu)/.test(objet),
    encore = /\bencore\b/.test(s),
    date = ctx.date || dateDite(s);
  let [garde, sauf = ""] = objet.split(/\b(?:sauf|sans|pas|mais (?=pas|plus|il|je|j'|on|n')|(?:j'ai )?oublie)\b(.*)/);
  if (
    /^[\s,]*(?:tout(?:es)?|toute la liste)\b(?! petit)/.test(garde) &&
    !/^[\s,]*tout(?:es)? (?:le|la|les) (?!courses|liste)/.test(garde)
  ) {
    tout = true;
    garde = garde.replace(/^[\s,]*(?:toute la liste|toutes? (?:les|mes) courses|tout(?:es)?)/, " ");
  }
  const A = await agir("courses", "articles"),
    { L, prix } = lireAchats(garde),
    fait = [],
    deja = [],
    flou = [],
    absent = [],
    vus = new Set(),
    R = [],
    suite = [],
    noter = (N, t) =>
      N.length > 6 ? lot.L.push(pl(N.length, "article") + " : " + t) : N.forEach(a => lot.L.push(a.nom + " : " + t));
  let cat = null;
  const auCatalogue = async c =>
      (cat ||= await agir("courses", "catalogue")) &&
      (chercherArticles(c, cat).length > 0 || cat.some(a => decouper(a.nom).t[0] === decouper(c.nu).t[0])),
    boire = l => boisson && /^(?:petits? )?cafes?\b/.test(l.nu);
  tout = tout && mode === "pris" && !L.length;
  if (tout) {
    const non = lireAchats(sauf)
      .L.flatMap(c => chercherArticles(c, A))
      .flat()
      .map(a => a.id);
    fait.push(...A.filter(a => !a.pris && !non.includes(a.id)));
  } else if (mode !== "total")
    for (const l of L) {
      const N = boire(l) ? [] : chercherArticles(l, A);
      l.trouve = N.length > 0;
      if (!N.length) absent.push(l);
      for (const a of N)
        if (a.length > 1) flou.push(a);
        else if (!vus.has(a[0].id)) {
          vus.add(a[0].id);
          a[0].l = N.length === 1 ? l : { n: null };
          (a[0].pris === (mode === "pris") ? deja : fait).push(a[0]);
        }
    }
  const payes = mode === "pris" || mode === "total" ? prix : [],
    rien = !fait.length && !deja.length && !flou.length;
  if (rien && !payes.length && (!sur || !absent.length) && !tout) return null;
  if (tout && !fait.length && !payes.length) return "Tout est déjà coché dans tes courses.";

  /* Les dépenses d'abord : un achat déjà noté n'est pas compté deux fois dans les courses. */
  const doubles = new Set();
  for (const p of payes) {
    const T = totalDe(p),
      noms = p.L.map(l => beau(l.nu));
    if (!p.L.length && (tout || mode === "total")) {
      noms.push("Courses");
      p.courses = true;
    }
    const lieu = !noms.length && s.match(LIEU)?.[1];
    if (lieu && !/^(?:matin|midi|soir|fait|total)$/.test(lieu)) noms.push(beau(lieu));
    /* « 33 € à Carrefour », « 12 € chez Paul » : le magasin suit le montant. */
    const mag =
      !noms.length &&
      s.match(/(?:€|euros?) (?:a|en|pour) (?!midi|credit|plusieurs|deux\b)([a-z][a-z'-]{2,}(?: [a-z'-]{3,})?)/)?.[1];
    if (mag) noms.push(beau(mag));
    if (!noms.length) {
      suite.push(`${euros(p.val)} : pour quoi ? Réponds avec l'achat ou le magasin, et je le note.`);
      attente1 = {
        h: Date.now(),
        fn: async (r, lot) => {
          const quoi = r
            .replace(
              /^(?:(?:c'est|c'etait|pour|de la|de l'|des|du|de|d'|a|au|aux|en|chez|le|la|les|un|une)(?: |(?<=')))+/,
              ""
            )
            .replace(/[.!]+$/, "")
            .trim();
          if (quoi.length < 3 || quoi.split(" ").length > 5 || /\?|€|\d/.test(quoi)) return null;
          return parlerCourses(`j'ai dépensé ${String(p.val).replace(".", ",")} € en ${quoi}`, lot, { ...ctx, date });
        }
      };
      continue;
    }
    if (!T) {
      const l = p.L[0];
      suite.push(
        `${euros(p.val)} ${LITRE[p.par] ? "le litre" : "le kilo"} : dis-moi ${LITRE[p.par] ? "combien de litres" : "le poids"} et je note la dépense.`
      );
      attente1 = {
        h: Date.now(),
        fn: async (r, lot) => {
          const x = enChiffres(r).match(
            new RegExp(`^(?:j'en ai pris |il y en a |environ |pour )?(\\d+(?:\\.\\d+)?) ?(${UNITE})?\\W*$`)
          );
          if (!x) return null;
          const a = l.trouve && chercherArticles(l, await agir("courses", "articles"));
          if (a && a.length === 1 && a[0].length === 1 && a[0][0].pris)
            await faire(() => agir("courses", "cocherLot", [a[0][0].id], false), lot);
          return parlerCourses(
            `j'ai acheté ${x[1].replace(".", ",")} ${x[2] || (LITRE[p.par] ? "litres" : "kg")} de ${beau(l.nu)} à ${String(p.val).replace(".", ",")} € le ${LITRE[p.par] ? "litre" : "kilo"}`,
            lot,
            { ...ctx, date }
          );
        }
      };
      continue;
    }
    const seul = p.L.length === 1 && p.L[0].n != null && p.L[0],
      libelle = (
        seul && !seul.u
          ? nb(seul.n) + " " + noms[0].toLowerCase()
          : noms.map((n, i) => (i ? n.toLowerCase() : n)).join(", ") + (seul ? ", " + quantiteDite(seul) : "")
      ).slice(0, 120),
      alim =
        p.courses ||
        ALIM.test(sansAcc(noms[0])) ||
        (await Promise.all(p.L.map(async l => !boire(l) && (l.trouve || (await auCatalogue(l)))))).some(Boolean);
    try {
      const c = await categorieDe(noms[0], alim, dite),
        d = { date, libelle, montant: T.v, calcul: T.calcul, joint: ctx.joint };
      if (!c) {
        suite.push(
          `${libelle}, ${euros(T.v)} : dans quelle catégorie ? Réponds avec son nom, et je le note dans le journal.`
        );
        attente1 = {
          h: Date.now(),
          encore: () =>
            `${libelle}, ${euros(T.v)} : je ne trouve pas cette catégorie. Au choix : ${calc("fin").categories.join(", ")}.`,
          fn: async (r, lot) => {
            const n = r.replace(/^(?:dans |en |c'est |la |les |le |categorie )+|[.!]$/g, "").trim(),
              c = n.length > 2 && n.split(" ").length < 6 && (await agir("fin", "categorie", n));
            return c ? (await noterDepense({ ...d, c }, lot, encore)).t : null;
          }
        };
        continue;
      }
      const r = await noterDepense({ ...d, c }, lot, encore);
      R.push(r.t);
      if (r.double) p.L.forEach(l => doubles.add(l));
    } catch (e) {
      suite.push("Dépense non notée. " + e.message);
    }
  }
  /* Puis les courses. */
  const coches = [];
  for (const a of mode === "pris" && !tout ? fait.splice(0) : []) {
    if (doubles.has(a.l)) continue;
    if (a.l.n == null) {
      coches.push(a);
      continue;
    }
    const { r } = await faire(() => agir("courses", "acheter", a.id, a.l.n, a.l.u), lot);
    if (r.pris) noter([a], "pris");
    const pa = payes.find(p => p.L.length === 1 && p.L[0] === a.l),
      T = pa && totalDe(pa);
    if (T) {
      const { r: v } = await faire(() => agir("courses", "prixPaye", a.id, a.l.n, a.l.u, T.v, date), lot);
      if (v) lot.L.push(`${v.nom}, ${v.pour} : ${euros(v.prix)}`);
    } // l'évolution des prix
    if (!r.verifie)
      R.push(
        `Pas coché : ${a.nom}. Je ne sais pas comparer « ${quantiteDite(a.l)} » au besoin de la semaine, ${r.besoin}. Redis-le avec le poids, ou coche-le toi-même.`
      );
    else if (r.pris)
      R.push(`Coché dans tes courses : ${a.nom}${r.cuisine ? "" : `, ${r.achete} pour un besoin de ${r.besoin}`}.`);
    else {
      lot.L.push(`${a.nom} : ${r.achete} sur ${r.besoin}`);
      R.push(
        `Pas coché : ${a.nom}. Tu en as ${r.achete}, il en faut ${r.besoin} pour la semaine ${r.semaine}. Il manque ${r.manque}.`
      );
    }
  }
  fait.push(...coches);
  if (fait.length) {
    await faire(
      () =>
        agir(
          "courses",
          "cocherLot",
          fait.map(a => a.id),
          mode === "pris"
        ),
      lot
    );
    noter(fait, mode === "pris" ? "pris" : "à prendre");
    const N = enNoms(fait.map(a => a.nom));
    R.push(
      mode !== "pris"
        ? `De nouveau à prendre : ${N}.`
        : fait.length > 6
          ? `C'est coché : ${pl(fait.length, "article")} de ta liste de courses.`
          : `C'est coché dans tes courses : ${N}.`
    );
  }
  if (deja.length)
    R.push(
      (mode === "pris" ? "Déjà coché dans tes courses : " : "Déjà sur ta liste, à prendre : ") +
        enNoms(deja.map(a => a.nom)) +
        "."
    );
  if (mode === "ajout" && sur)
    for (const c of absent.splice(0)) {
      const nom = beau(c.nu),
        n = Number.isInteger(c.n) ? c.n : 1;
      await faire(() => agir("courses", "ajouter", nom, n), lot);
      lot.L.push(nom + " : ajouté à la liste");
      R.push(`Ajouté à tes courses : ${nom}${n > 1 ? " × " + n : ""}.`);
    }
  for (const a of flou) R.push(`Lequel : ${a.map(x => x.nom).join(" ou ")} ? Redis-le avec le nom complet.`);
  const hors = absent.filter(l => !payes.some(p => p.L.includes(l)));
  if (hors.length && mode !== "total")
    R.push(`Pas dans ta liste de la semaine : ${hors.map(c => beau(c.nu).toLowerCase()).join(", ")}.`);
  return [...R, ...suite].join(" ") || null;
}
