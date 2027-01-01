"use strict";
/* ============ La revue du dimanche : quatre écrans, de la semaine passée aux trois choses de la prochaine ============ */
/* Proposée du dimanche midi au mardi soir, une fois par semaine. Une revue finie est gardée dans une fiche « rv-semaine » : t contient ses réponses en JSON. */
const JC = ["L", "M", "M", "J", "V", "S", "D"],
  BROUILLON = "cortex-revue";
/* La semaine dont on parle : celle qui finit ce dimanche, sinon la précédente. */
const semRevue = (ici = new Date()) => {
  const j = wd(ici),
    au = j === 6 ? jour(ici) : plus(jour(ici), -j - 1);
  return { du: plus(au, -6), au, sem: semISO(P(au)) };
};
const lireRevue = sem => {
  try {
    return JSON.parse(M["rv-" + sem].t);
  } catch {
    return null;
  }
};
const revues = () =>
  Object.keys(M)
    .filter(id => id.startsWith("rv-"))
    .sort()
    .reverse()
    .map(id => ({ sem: id.slice(3), ...lireRevue(id.slice(3)) }))
    .filter(r => r.au);

/* Ce qui a été fait, quête par quête et jour par jour. Aujourd'hui ne compte que pour ce qui est déjà coché. Une semaine close vient des archives des Quêtes. */
function revueSemaine(s = semRevue(), ici = new Date()) {
  const q = attente ? null : lireVivant("quetes");
  if (!q?.week) return null;
  const D0 = q.week.dailies || [],
    enCours = q.week.weekId === s.sem,
    h = enCours ? null : (q.history || []).find(h => h.weekId === s.sem && Array.isArray(h.dq)),
    i0 = s.sem === semISO(ici) ? wd(ici) : 7;
  if (!enCours && !h) return null;
  const Q = (enCours ? D0.filter(d => !d.paused) : (h.dl || []).map(n => D0.find(d => d.label === n) || { label: n }))
    .map(d => {
      const J = JC.map((_, i) => {
        const f = enCours ? d.days?.[i] === true : (h.dq[i] || []).includes(d.label);
        return f ? true : d.dow?.[i] === false || i >= i0 ? null : false;
      });
      return { id: d.id, nom: d.label, J, a: J.filter(Boolean).length, b: J.filter(v => v !== null).length };
    })
    .filter(x => x.b);
  if (!Q.length) return null;
  const a = Q.reduce((t, x) => t + x.a, 0),
    b = Q.reduce((t, x) => t + x.b, 0),
    av = (q.history || []).find(h => h.weekId === semISO(P(plus(s.du, -1)))),
    prevus = av && (Array.isArray(av.np) ? av.np : (av.days || []).map(() => av.nd)).reduce((t, n) => t + n, 0);
  return {
    Q,
    a,
    b,
    pct: Math.round((100 * a) / b),
    avant: prevus ? Math.round((100 * av.days.reduce((t, n) => t + n, 0)) / prevus) : null,
    jours: JC.map((_, i) => {
      const L = Q.filter(x => x.J[i] !== null);
      return { a: L.filter(x => x.J[i]).length, b: L.length };
    })
  };
}
const revueDue = (ici = new Date()) => {
  const j = wd(ici);
  return ((j === 6 && ici.getHours() >= 12) || j <= 1) && !lireRevue(semRevue(ici).sem) && !!revueSemaine(semRevue(ici), ici);
};

/* --- L'écran --- */
let R = null; // { s, pas, bien, gene, choix, petite, dow, trois }
const brouillon = () => {
    try {
      localStorage.setItem(BROUILLON, JSON.stringify(R));
    } catch {}
  },
  hubDirect = () => calc("hub")?.source === "en direct",
  joursSuivants = s => {
    const T = jour(),
      d0 = T > s.au ? T : plus(s.au, 1);
    return Array.from({ length: ecart(d0, plus(s.au, 7)) + 1 }, (_, i) => plus(d0, i));
  };
/* La quête à ajuster : la moins tenue, si elle existe encore. */
const faibleDe = X =>
  X.Q.filter(x => x.id && x.a / x.b < 0.85).sort((x, y) => x.a / x.b - y.a / y.b || y.b - x.b)[0] || null;
/* Moins de jours : on garde ceux où elle a été faite, puis on complète en les espaçant. */
const moinsDeJours = x => {
  const n = Math.max(1, Math.min(x.b - 1, x.a + 1)),
    L = new Set(x.J.flatMap((v, i) => (v ? [i] : [])));
  for (const i of [0, 2, 4, 1, 3, 5, 6]) if (L.size < n) L.add(i);
  return JC.map((_, i) => L.has(i));
};
/* Ce que la semaine a donné de mieux, tiré de ce qui est noté. */
function bonsMoments(X, s) {
  const L = [],
    q = [...X.Q].sort((x, y) => y.a / y.b - x.a / x.b)[0],
    i = X.jours.reduce((m, j, i) => (j.b && j.a / j.b > (X.jours[m].b ? X.jours[m].a / X.jours[m].b : -1) ? i : m), 0),
    t = lireVivant("train"),
    n = (t?.archive || []).filter(a => !a.act && a.date >= s.du && a.date <= s.au).length;
  if (X.jours[i].a) L.push(`${majus(JSEM[i])} : ${X.jours[i].a} quêtes sur ${X.jours[i].b}`);
  if (q?.a) L.push(`« ${q.nom} » : ${q.a} fois sur ${q.b}`);
  if (n) L.push(pl(n, "séance") + " de sport");
  return L;
}
/* Des idées pour la suite : ce qui n'a pas été fait, les objectifs, la quête faible. */
function ideesTrois(f) {
  const L = [],
    p = revues()[0],
    h = lireVivant("hub");
  for (const x of p?.trois || []) if (!troisFait(x)) L.push([x.t, x.t]);
  for (const g of (h?.goals || []).filter(g => !g.x)) L.push([g.t, g.t + " : "]);
  if (f) L.push([f.nom, f.nom]);
  return L.slice(0, 6);
}
const troisFait = x => {
  const e = (lireVivant("hub")?.ev || []).find(e => String(e.id) === String(x.id));
  return !!e && Object.values(e.done || {}).some(Boolean);
};
const coches = L =>
  `<ul class="rv-trois">${L.map(x => `<li class="${troisFait(x) ? "ok" : ""}"><i aria-hidden="true">${troisFait(x) ? "✓" : "→"}</i><span>${esc(x.t)}</span><small>${troisFait(x) ? "fait" : x.d >= jour() ? esc(JSEM[wd(P(x.d))]) : "à reprendre"}</small></li>`).join("")}</ul>`;

const ECRANS = [
  X => {
    const d = X.avant === null ? null : X.pct - X.avant,
      p = revues().find(r => r.sem < R.s.sem);
    return `<h2 id="rv-h">Ta semaine</h2><p class="mut">Du ${esc(court(R.s.du))} au ${esc(court(R.s.au))}${R.s.au === jour() ? " ; dimanche ne compte que ce qui est déjà coché." : ""}</p>
      <div class="rv-tete"><div class="rv-rond"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${X.pct} 100"/></svg><b>${X.pct}<small>%</small></b></div>
      <p><strong>${X.a} sur ${X.b}</strong> quêtes du jour tenues.<br><span class="mut">${d === null ? "Pas de semaine précédente à comparer." : d ? `${d > 0 ? "+" : "−"}${Math.abs(d)} ${Math.abs(d) > 1 ? "points" : "point"} par rapport à la semaine d'avant (${X.avant} %).` : "Comme la semaine d'avant."}</span></p></div>
      <div class="rv-jours" role="img" aria-label="${X.jours.map((j, i) => `${JSEM[i]} ${j.a} sur ${j.b}`).join(", ")}">${X.jours.map((j, i) => `<div><small>${j.b ? j.a : ""}</small><span><i style="height:${j.b ? Math.round((100 * j.a) / j.b) : 0}%"></i></span><em>${JC[i]}</em></div>`).join("")}</div>
      <ul class="rv-q">${X.Q.map(x => `<li><span>${esc(x.nom)}</span><b>${x.a} sur ${x.b}</b></li>`).join("")}</ul>
      ${p?.trois?.length ? `<h3>Ce que tu avais prévu</h3>${coches(p.trois)}` : ""}`;
  },
  X =>
    `<h2 id="rv-h">Qu'est-ce qui a marché ?</h2><p class="mut">Touche une ligne pour partir de là, ou écris la tienne.</p><div class="rv-idees">${bonsMoments(X, R.s)
      .map(t => `<button type="button" class="chip" data-mot="${esc(t)}">${esc(t)}</button>`)
      .join("")}</div><textarea id="rv-bien" rows="5" maxlength="600" aria-label="Ce qui a marché" placeholder="Ce que je garde pour la semaine prochaine">${esc(R.bien)}</textarea>`,
  X => {
    const f = faibleDe(X),
      o = (v, t, d) =>
        `<label class="rv-o"><input type="radio" name="rv-c" value="${v}" ${R.choix === v ? "checked" : ""}><span><strong>${t}</strong><small>${d}</small></span></label>`;
    return `<h2 id="rv-h">Qu'est-ce qui a gêné ?</h2><textarea id="rv-gene" rows="3" maxlength="600" aria-label="Ce qui a gêné" placeholder="Fatigue, imprévu, horaire…">${esc(R.gene)}</textarea>
      ${
        f
          ? `<h3>${esc(f.nom)}</h3><p class="mut">Ta quête la moins tenue : ${f.a} fois sur ${f.b}. On change quoi ?</p><div class="rv-choix" role="radiogroup" aria-label="Changer cette quête">${o("garder", "La garder telle quelle", "Elle me va, c'était la semaine.")}${o("moins", "Moins de jours", "Seulement ceux que je peux tenir.")}<div class="rv-sous" id="rv-moins" ${R.choix === "moins" ? "" : "hidden"}>${JC.map((n, i) => `<button type="button" class="rv-j" data-dow="${i}" aria-pressed="${!!R.dow[i]}" aria-label="${JSEM[i]}">${n}</button>`).join("")}</div>${o("petite", "Une version plus petite", "Deux minutes, les mauvais jours.")}<div class="rv-sous" id="rv-petite" ${R.choix === "petite" ? "" : "hidden"}><textarea id="rv-pt" class="pousse" rows="1" maxlength="100" aria-label="Ta version deux minutes" autocomplete="off" enterkeyhint="done">${esc(R.petite)}</textarea></div>${o("pause", "La mettre en pause", "Tu la reprends quand tu veux dans Quêtes.")}</div>
          <p class="petit mut">Moins de jours et pause s'appliquent après la clôture de la semaine, sans toucher à tes XP.</p>`
          : `<p>Toutes tes quêtes sont tenues à 85 % ou plus : rien à changer.</p>`
      }`;
  },
  X => {
    const J = joursSuivants(R.s);
    return `<h2 id="rv-h">Trois choses pour la suite</h2>${
      hubDirect()
        ? `<p class="mut">Des pas concrets, avec un jour et une heure. Ils iront dans ton programme.</p><div class="rv-idees">${ideesTrois(
            faibleDe(X)
          )
            .map(([n, t]) => `<button type="button" class="chip" data-chose="${esc(t)}">${esc(n)}</button>`)
            .join("")}</div>${R.trois
            .map(
              (x, i) =>
                `<div class="rv-chose" role="group" aria-label="Chose ${i + 1}"><textarea class="pousse" rows="1" data-c="t" data-n="${i}" maxlength="120" placeholder="${["Appeler 2 contacts pour CHK", "Une séance à la maison", "Une sortie en famille"][i]}" aria-label="Quoi" autocomplete="off" enterkeyhint="done">${esc(x.t)}</textarea><select data-c="d" data-n="${i}" aria-label="Jour">${J.map(d => `<option value="${d}" ${d === x.d ? "selected" : ""}>${esc(majus(JSEM[wd(P(d))]))} ${+d.slice(8)}</option>`).join("")}</select><input type="time" data-c="h" data-n="${i}" value="${esc(x.h)}" aria-label="Heure"></div>`
            )
            .join("")}<p class="petit mut">Une seule suffit si la semaine est chargée.</p>`
        : "<p>Reprends d'abord tes données de Journée pour pouvoir planifier.</p>"
    }`;
  }
];
function peindreRevue(haut) {
  const X = revueSemaine(R.s);
  if (!X) return $("#rv").close();
  $("#rv-pas").innerHTML = ECRANS.map((_, i) => `<i class="${i <= R.pas ? "on" : ""}"></i>`).join("");
  $("#rv-corps").innerHTML = ECRANS[R.pas](X);
  $("#rv-av").style.visibility = R.pas ? "visible" : "hidden";
  $("#rv-ap").textContent = R.pas === 3 ? "Terminer" : "Continuer";
  document.documentElement.style.setProperty("--part-jour", ((R.pas + 1) / 4).toFixed(2));
  document.querySelectorAll("#rv-corps .pousse").forEach(t => t.offsetParent && hausser(t));
  if (haut) $("#rv-corps").scrollTop = 0;
}
function ouvrirRevue() {
  const s = semRevue(),
    X = revueSemaine(s);
  if (!X) return avis("Je n'ai pas de quêtes notées pour cette semaine-là.");
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  let B = null;
  try {
    B = JSON.parse(localStorage.getItem(BROUILLON));
  } catch {}
  const f = faibleDe(X),
    d = f && queteDe(f.id),
    J = joursSuivants(s),
    deja = lireRevue(s.sem);
  R =
    B?.s?.sem === s.sem && B.trois?.length === 3
      ? { ...B, s }
      : {
          s,
          pas: 0,
          bien: deja?.bien || "",
          gene: deja?.gene || "",
          choix: "garder",
          petite: d ? petiteDe(d) : "",
          dow: f ? moinsDeJours(f) : [],
          trois: [0, 2, 4].map(i => ({ t: "", d: J[Math.min(i, J.length - 1)], h: "20:30" }))
        };
  for (const x of R.trois) if (!J.includes(x.d)) x.d = J[0];
  if (f && R.dow.length !== 7) R.dow = moinsDeJours(f);
  aller("accueil");
  document.body.classList.add("en-revue");
  $("#rv").append($("#avis")); // une fenêtre ouverte passe devant les messages : ils la suivent
  $("#rv").showModal();
  peindreRevue(true);
}
async function finirRevue() {
  for (const x of R.trois) x.t = x.t.trim().replace(/\s*:$/, ""); // un objectif laissé sans suite
  const X = revueSemaine(R.s),
    f = X && faibleDe(X),
    V = hubDirect() ? R.trois.filter(x => x.t.trim()) : [],
    s = R.s;
  if (V.some(x => !/^\d\d:\d\d$/.test(x.h))) return avis("Choisis une heure pour chaque chose.", null, null, true);
  if (f && R.choix === "moins" && !R.dow.some(Boolean)) {
    R.pas = 2;
    peindreRevue(true);
    return avis("Garde au moins un jour, ou mets la quête en pause.", null, null, true);
  }
  const lot = { ch: {}, L: [] },
    id = "rv-" + s.sem,
    bt = $("#rv-ap");
  bt.disabled = true;
  try {
    let suite = "";
    await faire(async () => {
      const trois = [];
      for (const x of V) {
        await agir("hub", "evenement", { t: x.t.trim(), date: x.d, time: x.h, dur: 30 });
        trois.push({ id: lireVivant("hub").ev.at(-1).id, t: x.t.trim(), d: x.d, h: x.h });
      }
      if (f && R.choix === "petite" && R.petite.trim()) {
        await agir("quetes", "petite", f.id, R.petite);
        suite = ` «\u00a0${f.nom}\u00a0» a sa version deux minutes.`;
      } else if (f && ["moins", "pause"].includes(R.choix)) {
        await agir("quetes", "ajuster", f.id, R.choix === "pause" ? { paused: true } : { dow: R.dow.map(Boolean) }, s.sem);
        suite = ` «\u00a0${f.nom}\u00a0» : ${R.choix === "pause" ? "en pause" : pl(R.dow.filter(Boolean).length, "jour") + " par semaine"}${lireVivant("quetes").week.weekId === s.sem ? " dès la clôture" : ""}.`;
      }
      const avant = fiche(id);
      mettre(id, {
        k: "revue",
        t: JSON.stringify({
          au: s.au,
          pct: X.pct,
          bien: R.bien.trim(),
          gene: R.gene.trim(),
          trois: [...(lireRevue(s.sem)?.trois || []), ...trois]
        }),
        c: M[id]?.c || Date.now()
      });
      suivre(lot.ch, "M:" + id, avant);
    }, lot);
    const n = uid();
    garderRetour(n, lot.ch);
    regler({ bilan: s.sem });
    try {
      localStorage.removeItem(BROUILLON);
    } catch {}
    R = null;
    $("#rv").close();
    avis(
      `Revue enregistrée.${V.length ? ` ${V.length > 1 ? V.length + " choses sont" : "Une chose est"} dans ton programme.` : ""}${suite}`,
      ["Annuler", () => annuler(n) && avis("Annulé.")]
    );
  } catch (e) {
    avis(e?.message || "Ça n'a pas marché. Réessaie.", null, null, true);
  } finally {
    bt.disabled = false;
  }
}
$("#rv").addEventListener("close", () => {
  document.body.classList.remove("en-revue");
  document.body.append($("#avis"));
  if (R) brouillon();
  peindreAccueil(true);
});
$("#rv-x").onclick = () => $("#rv").close();
$("#rv-av").onclick = () => {
  R.pas--;
  peindreRevue(true);
};
$("#rv-ap").onclick = () => {
  if (R.pas === 3) return finirRevue();
  R.pas++;
  brouillon();
  peindreRevue(true);
};
$("#rv-corps").addEventListener("input", e => {
  const x = e.target;
  if (x.id === "rv-bien") R.bien = x.value;
  else if (x.id === "rv-gene") R.gene = x.value;
  else if (x.id === "rv-pt") R.petite = x.value.replace(/\s+/g, " ");
  else if (x.name === "rv-c") {
    R.choix = x.value;
    $("#rv-moins").hidden = R.choix !== "moins";
    $("#rv-petite").hidden = R.choix !== "petite";
    if (R.choix === "petite") hausser($("#rv-pt"));
  } else if (x.dataset.c) R.trois[x.dataset.n][x.dataset.c] = x.value;
  brouillon();
});
$("#rv-corps").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.mot) {
    const z = $("#rv-bien");
    z.value = (z.value.trim() ? z.value.trimEnd() + "\n" : "") + b.dataset.mot + ". ";
    R.bien = z.value;
    z.focus();
  } else if (b.dataset.dow) {
    const i = +b.dataset.dow;
    R.dow[i] = !R.dow[i];
    b.setAttribute("aria-pressed", R.dow[i]);
  } else if (b.dataset.chose) {
    const i = R.trois.findIndex(x => !x.t.trim());
    if (i < 0) return avis("Tes trois lignes sont prises.", null, null, true);
    R.trois[i].t = b.dataset.chose;
    const z = $(`#rv-corps [data-c="t"][data-n="${i}"]`);
    z.value = b.dataset.chose;
    z.focus();
    z.setSelectionRange(z.value.length, z.value.length);
  }
  brouillon();
});
/* Dans le bilan de la semaine : ouvrir la revue, et relire les précédentes. */
function revuesDites() {
  const L = revues(),
    un = r =>
      `${r.bien ? `<p><strong>A marché :</strong> ${esc(r.bien)}</p>` : ""}${r.gene ? `<p><strong>A gêné :</strong> ${esc(r.gene)}</p>` : ""}${r.trois?.length ? coches(r.trois) : ""}`;
  return `<section class="point rv-passees"><h3>Revue du dimanche</h3>${
    revueSemaine() && !lireRevue(semRevue().sem)
      ? `<p>Ce qui a marché, ce qui a gêné, et trois choses pour la suite.</p><div class="rang"><button type="button" class="b p" data-revue>Faire ma revue</button></div>`
      : L.length
        ? ""
        : `<p class="mut">La première t'attendra dimanche midi.</p>`
  }${L.slice(0, 8)
    .map(r => `<details><summary>Semaine au ${esc(court(r.au))} : ${r.pct} %</summary>${un(r)}</details>`)
    .join("")}</section>`;
}
document.addEventListener("click", e => {
  if (e.target.closest("[data-revue]")) ouvrirRevue();
});
