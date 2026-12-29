/* Le calendrier du téléphone. Une page web ne peut pas le lire ni y écrire seule :
   - envoyer : un fichier de calendrier (.ics) avec un rappel, que le téléphone propose d'ajouter ;
   - reprendre : l'app Raccourcis copie les événements, on les colle ici ; ou un fichier .ics.
   Chargé après le script du Dashboard, dont il utilise les données et la fenêtre. */
"use strict";

/* ============ 1. Écrire et lire ============ */
const Calendrier = (() => {
  const nu = s =>
      String(s ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim(),
    JC = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
  const colle = s => s.replace(/[-:]/g, ""),
    utc = d => colle(d.toISOString().replace(/\.\d+/, "")),
    ech = s =>
      String(s)
        .replace(/\\/g, "\\\\")
        .replace(/([;,])/g, "\\$1")
        .replace(/\r?\n/g, "\\n");
  const instant = (date, h) => {
    const d = P(date),
      [a, b] = (h || "0:0").split(":").map(Number);
    d.setHours(a, b);
    return d;
  };
  /* 75 octets par ligne au plus, la suite après une espace. */
  const plier = l => {
    const R = [];
    let c = "",
      n = 0;
    for (const x of l) {
      const k = new TextEncoder().encode(x).length;
      if (n + k > 74) {
        R.push(c);
        c = " ";
        n = 1;
      }
      c += x;
      n += k;
    }
    return [...R, c].join("\r\n");
  };
  const PARIS =
    "BEGIN:VTIMEZONE|TZID:Europe/Paris|BEGIN:DAYLIGHT|TZOFFSETFROM:+0100|TZOFFSETTO:+0200|TZNAME:CEST|DTSTART:19700329T020000|RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU|END:DAYLIGHT|BEGIN:STANDARD|TZOFFSETFROM:+0200|TZOFFSETTO:+0100|TZNAME:CET|DTSTART:19701025T030000|RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU|END:STANDARD|END:VTIMEZONE".split(
      "|"
    );
  /* rappel : minutes avant, « jour » pour la veille, "" pour aucun. Sans heure, le rappel sonne à 9 h. */
  function ecrire(L, rappel, T = td()) {
    const paris = Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Paris",
      R = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Jarvis//FR",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        ...(paris && L.some(e => e.rep !== null && e.time) ? PARIS : [])
      ];
    for (const e of L) {
      const d = prochaine(e, T),
        q = e.jm || +e.date.slice(8),
        mois =
          q > 28 ? "BYMONTHDAY=" + [28, 29, 30, 31].filter(n => n <= q).join(",") + ";BYSETPOS=-1" : "BYMONTHDAY=" + q; // la prochaine fois ; le 31 d'un mois court devient son dernier jour
      R.push(
        "BEGIN:VEVENT",
        `UID:${e.id}@jarvis`,
        "DTSTAMP:" + utc(new Date()),
        "SEQUENCE:" + (e.calN || 0),
        "SUMMARY:" + ech(e.t)
      );
      if (!e.time) R.push("DTSTART;VALUE=DATE:" + colle(d), "DTEND;VALUE=DATE:" + colle(ad(d, 1)));
      else {
        const a = instant(d, e.time),
          b = new Date(+a + (e.dur || 60) * 6e4),
          loc = x => colle(iso(x)) + "T" + pad(x.getHours()) + pad(x.getMinutes()) + "00",
          z = e.rep === null ? null : paris ? ";TZID=Europe/Paris:" : ":";
        R.push("DTSTART" + (z ? z + loc(a) : ":" + utc(a)), "DTEND" + (z ? z + loc(b) : ":" + utc(b)));
      } // une répétition garde son heure locale, hiver comme été
      if (e.rep !== null) {
        R.push(
          "RRULE:FREQ=" +
            (e.rep === "d"
              ? "DAILY"
              : e.rep === "m"
                ? "MONTHLY;" + mois
                : e.rep === "y"
                  ? `YEARLY;BYMONTH=${+e.date.slice(5, 7)};${mois}`
                  : "WEEKLY;BYDAY=" + JC[e.rep])
        );
        for (const x of Object.keys(e.sauf || {})
          .filter(x => x >= d)
          .sort())
          R.push(
            "EXDATE" +
              (!e.time
                ? ";VALUE=DATE:" + colle(x)
                : paris
                  ? `;TZID=Europe/Paris:${colle(x)}T${colle(e.time)}00`
                  : `:${colle(x)}T${colle(e.time)}00`)
          );
      }
      if (rappel !== "")
        R.push(
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          "DESCRIPTION:" + ech(e.t),
          "TRIGGER:" +
            (e.time
              ? rappel === "jour"
                ? "-P1D"
                : +rappel
                  ? `-PT${+rappel}M`
                  : "PT0M"
              : rappel === "jour"
                ? "-PT15H"
                : "PT9H"),
          "END:VALARM"
        );
      R.push("END:VEVENT");
    }
    return [...R, "END:VCALENDAR"].map(plier).join("\r\n") + "\r\n";
  }

  /* --- Lire un fichier .ics --- */
  function vraiInstant(v, zone) {
    // en heure de l'appareil
    const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/);
    if (!m) return null;
    const [, a, mo, j, h, mi, , z] = m;
    if (h === undefined) return { d: new Date(+a, mo - 1, +j), jour: true };
    const nus = Date.UTC(+a, mo - 1, +j, +h, +mi);
    if (z) return { d: new Date(nus) };
    if (zone)
      try {
        const F = new Intl.DateTimeFormat("en-CA", {
            timeZone: zone,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
          }),
          vu = t => {
            const o = Object.fromEntries(F.formatToParts(t).map(p => [p.type, p.value]));
            return Date.UTC(+o.year, o.month - 1, +o.day, +o.hour, +o.minute);
          };
        let t = nus;
        for (let i = 0; i < 2; i++) t += nus - vu(t);
        return { d: new Date(t) };
      } catch {} // zone inconnue : heure telle quelle
    return { d: new Date(+a, mo - 1, +j, +h, +mi) };
  }
  const duree = s => {
    const m = s.match(/P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);
    return m ? ((+m[1] || 0) * 7 + (+m[2] || 0)) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0) : 60;
  };
  /* Un événement sur plusieurs jours devient un événement par jour, qui garde la date de début (deb). b : exclue. */
  const etaler = (...a) => {
    const R = etaler1(...a);
    if (R.length > 1) for (const e of R) e.deb = R[0].date;
    return R;
  };
  function etaler1(t, a, b, jour, rep = null) {
    const T = t.trim().slice(0, 200) || "Sans titre";
    if (jour) {
      const R = [];
      for (let d = iso(a); d < iso(b) && R.length < 60; d = ad(d, 1)) R.push({ t: T, date: d, time: "", dur: 60, rep });
      return R.length ? R : [{ t: T, date: iso(a), time: "", dur: 60, rep }];
    }
    const min = Math.max(5, Math.round((b - a) / 6e4) || 60),
      minuit = 1440 - a.getHours() * 60 - a.getMinutes(),
      R = [
        {
          t: T,
          date: iso(a),
          time: pad(a.getHours()) + ":" + pad(a.getMinutes()),
          dur: Math.min(min, Math.max(5, minuit)),
          rep
        }
      ];
    if (rep === null && min > minuit + 360)
      for (let d = ad(iso(a), 1); d <= iso(new Date(b - 1)) && R.length < 60; d = ad(d, 1))
        R.push({ t: T, date: d, time: "", dur: 60, rep: null });
    return R; // au-delà de six heures le lendemain
  }
  const HORIZON = 90;
  function lireIcs(txt, T = td()) {
    const E = [],
      l = txt.replace(/\r?\n[ \t]/g, ""),
      fin = ad(T, HORIZON);
    for (const b of l.split(/^BEGIN:VEVENT\s*$/m).slice(1)) {
      const x = b.split(/^END:VEVENT/m)[0].replace(/^BEGIN:VALARM[\s\S]*?^END:VALARM\s*$/gm, ""),
        ch = k => {
          const m = x.match(new RegExp(`^${k}((?:;[^:\\r\\n]*)?):(.*)$`, "m"));
          return m ? { v: m[2].trim(), zone: m[1].match(/TZID="?([^";:]+)/)?.[1] } : null;
        };
      const s = ch("DTSTART"),
        a = s && vraiInstant(s.v, s.zone);
      if (!a || /CANCELLED/.test(ch("STATUS")?.v || "")) continue;
      const f = ch("DTEND"),
        du = ch("DURATION"),
        z = f && vraiInstant(f.v, f.zone),
        b0 = z ? z.d : new Date(+a.d + (du ? duree(du.v) : a.jour ? 1440 : 60) * 6e4);
      const t = (ch("SUMMARY")?.v || "").replace(/\\n/gi, " ").replace(/\\(.)/g, "$1"),
        R = ch("RRULE")?.v;
      if (!R) {
        E.push(...etaler(t, a.d, b0, a.jour));
        continue;
      }
      const r = Object.fromEntries(R.split(";").map(p => p.split("="))),
        pas = +r.INTERVAL || 1,
        J = (r.BYDAY || "").split(",").filter(Boolean),
        sans = new Set(
          [...x.matchAll(/^EXDATE((?:;[^:\r\n]*)?):(.*)$/gm)].flatMap(m =>
            m[2]
              .trim()
              .split(",")
              .map(v => {
                const i = vraiInstant(v, m[1].match(/TZID="?([^";:]+)/)?.[1]);
                return i && iso(i.d);
              })
          )
        );
      const long = b0 - a.d > 864e5,
        sem = J.length ? J.map(j => JC.indexOf(j.slice(-2))) : [wd(a.d)];
      if (
        /^(?:DAILY|WEEKLY)$/.test(r.FREQ) &&
        pas === 1 &&
        !r.COUNT &&
        !r.UNTIL &&
        !sans.size &&
        !long &&
        !(r.FREQ === "DAILY" && J.length)
      ) {
        for (const q of r.FREQ === "DAILY" ? ["d"] : sem) E.push(...etaler(t, a.d, b0, a.jour, q).slice(0, 1));
        continue;
      }
      const lePlus = +iso(a.d).slice(8),
        sansPlus = Object.keys(r).every(k => /^(?:FREQ|INTERVAL|WKST|BYMONTHDAY|BYMONTH)$/.test(k)); // chaque mois ou chaque année, à la même date
      if (
        /^(?:MONTHLY|YEARLY)$/.test(r.FREQ) &&
        pas === 1 &&
        sansPlus &&
        !sans.size &&
        !long &&
        lePlus < 29 &&
        (!r.BYMONTHDAY || +r.BYMONTHDAY === lePlus) &&
        (r.FREQ === "YEARLY" ? !r.BYMONTH || +r.BYMONTH === a.d.getMonth() + 1 : !r.BYMONTH)
      ) {
        E.push(...etaler(t, a.d, b0, a.jour, r.FREQ === "MONTHLY" ? "m" : "y").slice(0, 1));
        continue;
      }
      const der =
          r.FREQ === "MONTHLY" &&
          (r.BYMONTHDAY === "-1"
            ? 31
            : r.BYSETPOS === "-1" && /^28(,29)?(,30)?(,31)?$/.test(r.BYMONTHDAY || "")
              ? +r.BYMONTHDAY.slice(-2)
              : 0),
        dm = new Date(a.d.getFullYear(), a.d.getMonth() + 1, 0).getDate(); // « le 31, ou le dernier jour » : comme Jarvis les envoie
      if (
        der &&
        pas === 1 &&
        !J.length &&
        !r.BYMONTH &&
        !r.COUNT &&
        !r.UNTIL &&
        !sans.size &&
        !long &&
        lePlus === Math.min(der, dm)
      ) {
        E.push(
          ...etaler(t, a.d, b0, a.jour, "m")
            .slice(0, 1)
            .map(e => ({ ...e, ...(der !== lePlus && { jm: der }) }))
        );
        continue;
      }
      /* Les autres répétitions : chaque date des trois prochains mois. */
      const jusqu = r.UNTIL ? iso(vraiInstant(r.UNTIL)?.d || P(fin)) : fin,
        d0 = iso(a.d),
        lun = ad(d0, -wd(a.d)),
        ecart = (u, v) => Math.round((P(v) - P(u)) / 864e5);
      let n = 0;
      for (let d = d0; d <= fin && d <= jusqu && (!r.COUNT || n < +r.COUNT); d = ad(d, 1)) {
        const D = P(d),
          i = ecart(d0, d),
          mois = (D.getFullYear() - a.d.getFullYear()) * 12 + D.getMonth() - a.d.getMonth(),
          rangJ = Math.ceil(D.getDate() / 7),
          dernier = P(ad(d, 7)).getMonth() !== D.getMonth();
        const ok =
          r.FREQ === "DAILY"
            ? i % pas === 0 && (!J.length || sem.includes(wd(D)))
            : r.FREQ === "WEEKLY"
              ? sem.includes(wd(D)) && Math.floor(ecart(lun, d) / 7) % pas === 0
              : r.FREQ === "MONTHLY"
                ? mois % pas === 0 &&
                  (J.length
                    ? J.some(
                        j =>
                          JC[wd(D)] === j.slice(-2) &&
                          (!/\d/.test(j) || (/^-1/.test(j) ? dernier : parseInt(j) === rangJ))
                      )
                    : (r.BYMONTHDAY ? r.BYMONTHDAY.split(",").map(Number) : [a.d.getDate()])
                        .map(k => (k < 0 ? new Date(D.getFullYear(), D.getMonth() + 1, 0).getDate() + 1 + k : k))
                        .filter(
                          (k, i, L) =>
                            r.BYSETPOS !== "-1" ||
                            k ===
                              Math.max(...L.filter(x => x <= new Date(D.getFullYear(), D.getMonth() + 1, 0).getDate()))
                        )
                        .includes(D.getDate()))
                : r.FREQ === "YEARLY"
                  ? D.getDate() === a.d.getDate() && D.getMonth() === a.d.getMonth() && (mois / 12) % pas === 0
                  : i === 0;
        if (!ok) continue;
        n++;
        if (d < T || sans.has(d)) continue;
        const u = new Date(D);
        u.setHours(a.d.getHours(), a.d.getMinutes());
        E.push(...etaler(t, u, new Date(+u + (b0 - a.d)), a.jour));
      }
    }
    return { E, nonLus: [] };
  }

  /* --- Lire ce que le raccourci a copié : une ligne par événement, « titre | début | fin » --- */
  const MOISC = "janv,fevr,mars,avr,mai,juin,juil,aout,sept,oct,nov,dec".split(","),
    MOISA = "jan,feb,mar,apr,may,jun,jul,aug,sep,oct,nov,dec".split(",");
  function dateDite(s) {
    s = String(s).trim();
    let m,
      d = null;
    if ((m = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::\d\d)?(?:\.\d+)?\s*(Z|[+-]\d\d:?\d\d)?)?/))) {
      if (!m[4]) return { d: new Date(+m[1], m[2] - 1, +m[3]), jour: true };
      return {
        d: m[6]
          ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${m[6].replace(/^([+-]\d\d)(\d\d)$/, "$1:$2")}`)
          : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5])
      };
    }
    const z = s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase(),
      moisDe = k => {
        let i = MOISC.findIndex(x => k.startsWith(x));
        if (i < 0) i = MOISA.findIndex(x => k.startsWith(x));
        return i;
      };
    if ((m = z.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)\b/)))
      d = [+m[3] < 100 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]];
    else if ((m = z.match(/\b(\d{1,2})(?:er)?\.? ([a-z]{3,})\.? (\d{4})\b/)) && moisDe(m[2]) >= 0)
      d = [+m[3], moisDe(m[2]), +m[1]];
    else if ((m = z.match(/\b([a-z]{3,})\.? (\d{1,2}),? (\d{4})\b/)) && moisDe(m[1]) >= 0)
      d = [+m[3], moisDe(m[1]), +m[2]];
    if (!d) return null;
    const h = z.slice(m.index + m[0].length).match(/\b(\d{1,2})[:h](\d\d)(?::\d\d)?\s*([ap])?/);
    if (!h) return { d: new Date(...d), jour: true };
    return { d: new Date(...d, (+h[1] % (h[3] ? 12 : 24)) + (h[3] === "p" ? 12 : 0), +h[2]) };
  }
  function lireTexte(txt) {
    const E = [],
      nonLus = [];
    for (const l of txt
      .split(/\r?\n/)
      .map(x => x.trim())
      .filter(Boolean)) {
      const c = l.split(/\s*[|\t]\s*/),
        F = [];
      while (c.length > 1 && F.length < 2) {
        const x = dateDite(c.at(-1));
        if (!x) break;
        F.unshift(x);
        c.pop();
      }
      if (!F.length) {
        nonLus.push(l);
        continue;
      }
      const [a, b] = F,
        z = a.d.getHours() + a.d.getMinutes() === 0,
        h = b ? (b.d - a.d) / 36e5 : 0,
        jour = a.jour || (z && !!b && h >= 23.9 && (h % 24 < 0.1 || h % 24 > 23.9)); // de minuit à minuit, ou à 23:59
      E.push(
        ...etaler(
          c.join(" | "),
          a.d,
          b ? (jour ? new Date(+b.d + (b.jour ? 864e5 : 9e4)) : b.d) : new Date(+a.d + 36e5),
          jour
        )
      );
    }
    return { E, nonLus };
  }
  const lire = txt => {
    const r = /BEGIN:VCALENDAR/.test(txt) ? { ...lireIcs(txt), fichier: true } : lireTexte(txt);
    if (!r.E.length)
      throw new Error(
        txt.trim()
          ? "Je n'ai reconnu aucun événement. Chaque ligne doit donner le titre, le début et la fin, séparés par des barres « | »."
          : "Il n'y a rien à reprendre."
      );
    return r;
  };
  return { nu, ecrire, lire, dateDite };
})();

/* ============ 2. Envoyer ============ */
const RAPPELS = [
  ["", "Aucun"],
  ["0", "À l'heure"],
  ["10", "10 minutes avant"],
  ["30", "30 minutes avant"],
  ["60", "1 heure avant"],
  ["jour", "La veille"]
];
const choixRappel = v =>
  RAPPELS.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("");
const traceCal = e => [e.t, e.date, e.time, e.dur, e.rep, ...Object.keys(e.sauf || {}).sort()].join("|"),
  aEnvoyer = tous => S.ev.filter(e => !e.src && (e.rep !== null || e.date >= td()) && (tous || e.cal !== traceCal(e)));
/* À appeler dans le geste même : le partage du téléphone l'exige. */
async function envoyerCal(L, rappel) {
  const nom =
      "cortex-" +
      (L.length === 1 ? Calendrier.nu(L[0].t).replace(/ /g, "-").slice(0, 40) || "evenement" : "calendrier") +
      ".ics",
    ok = await pont.enregistrer(nom, new Blob([Calendrier.ecrire(L, rappel)], { type: "text/calendar" }));
  if (!ok) return false;
  for (const e of L) {
    const x = S.ev.find(q => q.id === e.id);
    if (x) {
      x.cal = traceCal(x);
      x.calN = (x.calN || 0) + 1;
    }
  }
  S.calR = rappel;
  save();
  draw();
  return true;
}

/* ============ 3. Reprendre ============ */
let calAvant = null;
/* src : « raccourci » (la prochaine copie le remplace) ou « fichier ». Les événements déjà notés dans Jarvis ne sont pas doublés. */
function reprendreCal(r) {
  const T = td(),
    n = Calendrier.nu,
    src = r.fichier ? "fichier" : "raccourci",
    cle = e => [n(e.t), e.date, e.time, e.rep].join("|"),
    M = new Map(r.E.map(e => [cle(e), e])),
    a = { neufs: 0, gardes: 0, doubles: 0, retires: 0 };
  const deja = e =>
    S.ev.some(
      o =>
        !o.src &&
        n(o.t) === n(e.t) &&
        (o.time || "") === e.time &&
        (o.rep === null
          ? o.date === e.date && e.rep === null
          : e.rep === null
            ? tombe(o, e.date)
            : o.rep === e.rep &&
              (!/^[my]$/.test(o.rep) ||
                (o.rep === "m"
                  ? (o.jm || +o.date.slice(8)) === (e.jm || +e.date.slice(8))
                  : o.date.slice(5) === e.date.slice(5))))
    );
  /* Le raccourci donne les prochains événements, dans l'ordre : on ne retire que ce qui devrait y être et n'y est plus. */
  const D = new Date(),
    h = d => d + "T",
    debut = e => (e.deb ? h(e.deb) + "00:00" : h(e.date) + (e.time || "00:00")),
    ici = h(T) + pad(D.getHours()) + ":" + pad(D.getMinutes()),
    dernier = r.E.reduce((m, e) => (debut(e) > m ? debut(e) : m), "");
  /* Le raccourci donne aussi ce qui est en cours : une journée entière d'aujourd'hui, ou des vacances commencées et pas finies (tous leurs jours partent alors). */
  const enCours = e =>
    e.deb
      ? debut(e) < ici && S.ev.some(o => o.src === e.src && o.deb === e.deb && o.t === e.t && o.date >= T)
      : !e.time && e.date === T;
  calAvant = JSON.stringify(S.ev);
  const max = r.E.reduce((m, e) => (e.date > m ? e.date : m), ""),
    la = new Map(S.ev.filter(e => e.src).map(e => [cle(e), e]));
  if (!r.fichier) {
    const partis = new Set(
        S.ev.filter(
          e => e.src === "raccourci" && (debut(e) >= ici || enCours(e)) && debut(e) < dernier && !M.has(cle(e))
        )
      ),
      noms = new Set([...partis].map(e => (e.deb ? e.t + "|" + e.deb : e.id))); // des vacances comptent pour un événement, pas un par jour
    a.retires = noms.size;
    S.ev = S.ev.filter(e => !partis.has(e));
  }
  let id = Date.now();
  for (const [k, e] of M)
    if (la.has(k)) a.gardes++;
    else if (deja(e)) a.doubles++;
    else {
      S.ev.push({
        id: id++,
        t: e.t,
        date: e.date,
        time: e.time,
        dur: e.dur,
        rep: e.rep,
        done: {},
        src,
        ...(e.jm && { jm: e.jm }),
        ...(e.deb && { deb: e.deb })
      });
      a.neufs++;
    }
  a.nonLus = r.nonLus.length;
  a.du = r.E.reduce((m, e) => (e.date < m ? e.date : m), max);
  a.au = max;
  if (!r.fichier) S.calI = 1;
  save();
  draw();
  return a;
}

/* ============ 4. La fenêtre ============ */
const plc = (n, un, des) => n + " " + (n > 1 ? des : un);
function calForm(fait) {
  const N = aEnvoyer(),
    A = aEnvoyer(true),
    v = S.calR ?? "30",
    c = pont.dansClaude,
    chg = N.filter(e => e.cal).length;
  ov(`<div class="panel ef cal"><div class="tete"><h3>Calendrier et santé du téléphone</h3><button class="icobtn nu" data-a="close" aria-label="Fermer">✕</button></div>${fait || ""}
 <h4>Envoyer mes événements</h4>${
   A.length
     ? `<div class="sub">${N.length ? plc(N.length, "événement à envoyer", "événements à envoyer") + "." : "Tout est déjà envoyé."} Le téléphone te prévient même quand Cortex est fermé.${chg ? ` ${chg > 1 ? chg + " ont changé" : "Un a changé"} depuis le dernier envoi : supprime l'ancien s'il apparaît en double.` : ""}</div>
 <label class="fld">Rappel<select id="cal-r">${choixRappel(v)}</select></label>
 <button class="b p" data-a="calenv${N.length ? "" : ":1"}">${N.length ? `Envoyer ${plc(N.length, "événement", "événements")}` : `Renvoyer ${A.length > 1 ? "les " + A.length : "l'événement"}`}</button>
 <details class="aide"><summary>Et ensuite</summary><div class="sub">Dans la fenêtre de partage de l'iPhone, choisis Calendrier. S'il n'y est pas, choisis « Enregistrer dans Fichiers », puis ouvre le fichier et ajoute les événements.</div></details>`
     : '<div class="sub">Rien à venir pour l\'instant. Ajoute un événement, puis reviens ici.</div>'
 }
 <h4>Reprendre mon calendrier et ma santé</h4><div class="sub">Cortex ne peut pas lire seul le calendrier ni l'app Santé de l'iPhone. L'app Raccourcis copie tout, et tu colles ici.${c ? " Ton agenda Google, lui, est déjà lu par Cortex." : ""}</div>
 <details class="aide"${S.calI ? "" : " open"}><summary>Créer le raccourci, une seule fois</summary><ol class="sub"><li>Dans l'app Raccourcis, crée un raccourci nommé <b>Jarvis</b>.</li><li>Ajoute « Obtenir les événements à venir » et demande 30 événements.</li><li>Ajoute « Répéter chaque élément ». Dans la boucle, ajoute « Texte » et mets-y trois fois l'événement répété, réglé sur le titre, la date de début et la date de fin, avec des barres entre eux : <b>Titre | Date de début | Date de fin</b>.</li><li>Après la boucle, ajoute « Copier dans le Presse-papiers », avec les résultats de la répétition.</li></ol></details>${Sante.AIDE}
 ${c ? '<div class="sub">Lance ton raccourci Jarvis, puis reviens ici.</div><button class="b p" data-a="calcol">Coller</button>' : '<div class="duo"><a class="b" href="shortcuts://run-shortcut?name=Jarvis" target="_top">1. Copier</a><button class="b p" data-a="calcol">2. Coller</button></div>'}
 <label class="fld">Ou colle ici à la main<textarea id="cal-x" rows="2" placeholder="Dentiste | 28/12/2026 14:00 | 28/12/2026 14:30"></textarea></label><div id="cal-e" class="ko" role="alert"></div>
 <div class="row"><button class="b" data-a="calrep">Reprendre</button><label class="b fichier">Fichier .ics<input type="file" id="cal-f" multiple></label></div></div>`);
}
const jmois = d => P(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const majE = t => E(t[0].toUpperCase() + t.slice(1));
const dejaDit = a =>
  [
    a.neufs ? plc(a.neufs, "ajouté", "ajoutés") : "",
    a.gardes ? plc(a.gardes, "déjà là", "déjà là") : "",
    a.doubles ? plc(a.doubles, "déjà noté dans Cortex", "déjà notés dans Cortex") : "",
    a.retires ? plc(a.retires, "retiré, car absent du calendrier", "retirés, car absents du calendrier") : ""
  ]
    .filter(Boolean)
    .join(", ");
let calDefaire = null;
async function importerCal(textes) {
  try {
    const X = textes.map(Sante.trier),
      s = X.reduce(
        (a, x) => ({
          pas: { ...a.pas, ...x.pas },
          nuits: { ...a.nuits, ...x.nuits },
          poids: { ...a.poids, ...x.poids },
          lignes: a.lignes + x.lignes,
          nonLus: a.nonLus + x.nonLus
        }),
        { pas: {}, nuits: {}, poids: {}, lignes: 0, nonLus: 0 }
      ),
      sante = s.lignes + s.nonLus > 0;
    let r = null;
    for (const t of X.map(x => x.reste.join("\n")).filter(t => t.trim() || !sante)) {
      const x = Calendrier.lire(t);
      r = r ? { E: [...r.E, ...x.E], nonLus: [...r.nonLus, ...x.nonLus], fichier: r.fichier || x.fichier } : x;
    }
    calAvant = calDefaire = null;
    const a = r && reprendreCal(r),
      b = sante && (await Sante.reprendre(s));
    calDefaire = b && b.annuler;
    calForm(
      `<div class="avis" role="status"><span>${a ? `${majE(dejaDit(a))}, ${a.du === a.au ? "le " + jmois(a.du) : `du ${jmois(a.du)} au ${jmois(a.au)}`}.${a.nonLus ? ` ${plc(a.nonLus, "ligne non lue", "lignes non lues")}.` : ""}` : ""}${b ? (a ? "<br>" : "") + E(Sante.dire(b, s)) : ""}</span>${(a && (a.neufs || a.retires)) || (b && (b.pas || b.nuits || b.poids)) ? '<button class="b sm" data-a="calann">Annuler</button>' : ""}</div>`
    );
    $("#ov").scrollTop = $("#ov .panel").scrollTop = 0;
  } catch (e) {
    $("#cal-e").textContent = e.message;
  }
}
async function collerCal() {
  let t = "";
  try {
    t = await navigator.clipboard.readText();
  } catch {}
  if (t.trim()) return importerCal([t]);
  $("#cal-e").textContent = "Appuie longuement dans la case, choisis Coller, puis « Reprendre ».";
  $("#cal-x").focus();
}
document.addEventListener(
  "click",
  e => {
    const b = e.target.closest?.("[data-a^=cal]");
    if (!b) return;
    const [a, x] = b.dataset.a.split(":");
    e.stopImmediatePropagation();
    if (a === "cal") calForm();
    else if (a === "calcol") collerCal();
    else if (a === "calrep") importerCal([$("#cal-x").value]);
    else if (a === "calenv") {
      const L = aEnvoyer(!!x);
      envoyerCal(L, $("#cal-r").value).then(
        ok =>
          ok &&
          calForm(
            `<div class="avis" role="status"><span>${plc(L.length, "événement envoyé", "événements envoyés")}. Vérifie qu'ils sont bien dans ton calendrier.</span></div>`
          )
      );
    } else if (a === "calann" && (calAvant || calDefaire)) {
      if (calAvant) S.ev = JSON.parse(calAvant);
      const f = calDefaire;
      calAvant = calDefaire = null;
      save();
      draw();
      if (f) f();
      calForm('<div class="avis" role="status"><span>Annulé.</span></div>');
    }
  },
  true
);
document.addEventListener("change", async e => {
  if (e.target.id === "cal-f" && e.target.files.length)
    importerCal(await Promise.all([...e.target.files].map(f => f.text())));
});
