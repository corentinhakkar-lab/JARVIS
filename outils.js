"use strict";
/* ============ Outils et dates (heure locale) ============ */
const $ = s => document.querySelector(s),
  pad = n => String(n).padStart(2, "0");
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const jour = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const P = s => {
    const [a, b, c] = s.split("-");
    return new Date(+a, b - 1, +c);
  },
  plus = (s, n) => {
    const d = P(s);
    d.setDate(d.getDate() + n);
    return jour(d);
  };
const wd = d => (d.getDay() + 6) % 7,
  ecart = (a, b) => Math.round((P(b) - P(a)) / 864e5);
const semISO = d => {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const j = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - j);
  const a = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return d.getUTCFullYear() + "-S" + pad(Math.ceil(((d - a) / 864e5 + 1) / 7));
};
const NF = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }),
  N1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }),
  N2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur = n => NF.format(Math.round(+n || 0) || 0) + "\u00a0€";
const premier = t => t.replace(/(^|\s)1(?=\s[a-zà-ÿ])/, (_, a) => a + "1er"), // « 1er janvier »
  court = s => premier(P(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })),
  long = s => premier(P(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }));
const moment = t => {
  const d = new Date(t),
    h = pad(d.getHours()) + ":" + pad(d.getMinutes());
  return jour(d) === jour()
    ? "à " + h
    : "le " + premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })) + " à " + h;
};
const pl = (n, s, p) => n + " " + (n > 1 ? p || s + "s" : s),
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sansAcc = s =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
const nombre = s => {
  const v = parseFloat(
    String(s ?? "")
      .replace(/\s/g, "")
      .replace(",", ".")
  );
  return Number.isFinite(v) ? v : NaN;
};
const calme = matchMedia("(prefers-reduced-motion:reduce)");
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";

/* ============ Dessin ============ */
/* Met h dans el en gardant en place tout ce qui n'a pas changé : le champ en cours, sa sélection, les volets ouverts et ce qui est sous le doigt.
   fait : l'id du champ qui vient d'être traité, val : la valeur traitée. Tout autre texte en train d'être tapé reste. */
function dessiner(el, h, fait, val) {
  const t = document.createElement("template"),
    a = document.activeElement,
    id = el.contains(a) && a.id;
  t.innerHTML = h;
  raccorder(el, t.content, y => y.id === fait && (val === undefined || y.value === val));
  if (id && document.activeElement?.id !== id) document.getElementById(id)?.focus({ preventScroll: true });
}
const cleDe = n => n.id || (n.nodeName === "LI" && n.querySelector("[id]")?.id) || "";
function raccorder(vieux, neuf, fait) {
  const L = [...neuf.childNodes],
    C = new Set(L.map(cleDe));
  let x = vieux.firstChild;
  for (const n of L) {
    while (x && cleDe(x) && !C.has(cleDe(x))) {
      const y = x.nextSibling;
      x.remove();
      x = y;
    }
    const k = cleDe(n),
      pareil = y => y && y.nodeName === n.nodeName && cleDe(y) === k && y.type === n.type;
    let y = x;
    if (!pareil(y)) {
      y = null;
      if (k) for (let z = x; z && !y; z = z.nextSibling) if (pareil(z)) y = z;
      vieux.insertBefore(y || n, x);
      if (!y) continue;
    } else x = x.nextSibling;
    if (y.nodeType !== 1) {
      if (y.data !== n.data) y.data = n.data;
      continue;
    }
    const champ = "defaultValue" in y && y.type !== "file" && y.type !== "checkbox" && y.type !== "radio",
      tape = champ && y.value !== y.defaultValue && !fait(y);
    for (const { name, value } of [...n.attributes]) if (y.getAttribute(name) !== value) y.setAttribute(name, value);
    for (const { name } of [...y.attributes])
      if (!n.hasAttribute(name) && !(name === "open" && y.nodeName === "DETAILS")) y.removeAttribute(name);
    raccorder(y, n, fait);
    if (champ) {
      if (!tape && y.value !== y.defaultValue) y.value = y.defaultValue;
    } else if (y.type === "checkbox" || y.type === "radio") y.checked = n.checked;
    else if (y.nodeName === "SELECT" && !y.form) y.value = n.value; // dans un formulaire, c'est un choix pas encore envoyé
  }
  while (x) {
    const y = x.nextSibling;
    x.remove();
    x = y;
  }
}

/* ============ Messages et questions ============ */
let tAvis;
/* action, autre : [libellé, fonction], par exemple « Annuler ». haut : en haut de l'écran, pour ne pas cacher un formulaire qui vient de s'ouvrir. */
function avis(t, action, autre, haut) {
  const a = $("#avis");
  a.classList.toggle("haut", !!haut);
  a.replaceChildren(Object.assign(document.createElement("span"), { textContent: t }));
  for (const x of [autre, action])
    if (x) {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: x[0] });
      b.onclick = () => {
        a.hidden = true;
        x[1]();
      };
      a.append(b);
    }
  a.hidden = false;
  clearTimeout(tAvis);
  tAvis = setTimeout(() => (a.hidden = true), autre ? 14000 : action ? 8000 : Math.max(4200, t.length * 60));
}
/* Une seule question à la fois ; les suivantes attendent leur tour. */
let filQ = Promise.resolve();
function question({ titre = "", texte = "", choix }) {
  const poser = () =>
    new Promise(ok => {
      const d = $("#dx"),
        z = $("#x-choix");
      let r = null;
      $("#x-titre").textContent = titre;
      $("#x-titre").hidden = !titre;
      $("#x-texte").textContent = texte;
      $("#x-texte").hidden = !texte;
      z.replaceChildren(
        ...choix.map(([v, t, fort]) => {
          const b = Object.assign(document.createElement("button"), {
            type: "button",
            className: "b" + (fort ? " p" : ""),
            textContent: t
          });
          b.onclick = () => {
            r = v;
            d.close();
          };
          return b;
        })
      );
      d.addEventListener("close", () => ok(r), { once: true });
      d.showModal();
      z.lastElementChild.focus();
    });
  return (filQ = filQ.then(poser, poser));
}
const confirmer = (texte, oui = "Confirmer") =>
  question({
    texte,
    choix: [
      [false, "Annuler"],
      [true, oui, 1]
    ]
  }).then(r => r === true);
const dire = texte => question({ texte, choix: [[true, "Fermer", 1]] });
