/* Europapokale: Teilnehmer, Auslosung, Hin- und Rückspiel, Verlängerung, Elfmeterschießen */
import { LIGEN, POKALE, SPIELTEXTE, VEREINE } from "../datenbank/index.js";
import { besteElf } from "./aufstellung.js";
import { effektiveStaerke, spielerVon } from "./spieler.js";
import { mische, waehle, zufall } from "./helfer.js";
import { neuePartie, schnellePartie, schnelleTore, spieleMinute } from "./spielberechnung.js";
import { sorgeFuerKader } from "./verein.js";

export const RUNDEN = ["1. Runde", "Achtelfinale", "Viertelfinale", "Halbfinale", "Finale"];

/** Nach diesen Liga-Spieltagen wird unter der Woche europäisch gespielt: je Runde Hin- und Rückspiel. */
const TERMINE = [
  [2, 4],
  [8, 10],
  [15, 17],
  [22, 24],
  [30, 32],
];

/** Verlängerungsminuten laufen intern von 201 bis 230, damit sie nicht mit der Nachspielzeit kollidieren. */
export const VERLAENGERUNG = [200, 230];

const elfmeterschiessenMaximum = 5;

/* ---------- Teilnehmer und Auslosung ---------- */

/** Qualifikation nach der Vorsaison (siehe vorsaison.js). Ist sie unbekannt, entscheidet die Stärke. */
export function neueEuropasaison(S, vor) {
  const tabellen = vor
      ? Object.fromEntries(Object.entries(vor.tab).map(([id, t]) => [id, t.map((z) => z.i)]))
      : Object.fromEntries(
          S.ligen.map((l) => [l.id, [...l.cl].sort((a, b) => S.clubs[b].base - S.clubs[a].base)]),
        ),
    titel = Object.fromEntries(Object.keys(POKALE).map((k) => [k, vor?.sieger[k]])),
    dabei = new Set(),
    gaeste = mische(VEREINE.flatMap((v, i) => (v.liga === "gast" ? [i] : [])));
  /* Die Landesmeister zuerst, damit niemand in beiden Pokalen antritt */
  S.eu = {};
  for (const [k, p] of Object.entries(POKALE)) {
    const feld = [],
      nimm = (i) => {
        if (i == null || dabei.has(i) || feld.length >= p.teilnehmer) return false;
        dabei.add(i);
        feld.push(i);
        return true;
      };
    nimm(titel[k]);
    for (const l of LIGEN) {
      const t = tabellen[l.id];
      if (!l.uffplaetze) continue;
      if (k === "L") nimm(t[0]);
      else {
        let frei = l.uffplaetze;
        for (const i of t) if (frei && nimm(i)) frei--;
      }
    }
    for (const g of gaeste) nimm(g);
    S.eu[k] = { runden: [], sieger: null };
    losaus(S, k, feld);
  }
}

/** Lost die nächste Runde aus; zu Beginn gehen sich Vereine eines Landes aus dem Weg. */
function losaus(S, k, feld) {
  const e = S.eu[k],
    erste = !e.runden.length,
    land = (i) => S.ligen.find((l) => l.cl.includes(i))?.id || S.clubs[i].land;
  let t;
  for (let versuch = 0; versuch < 200; versuch++) {
    t = mische(feld);
    if (!erste || t.every((x, i) => i % 2 || land(x) !== land(t[i + 1]))) break;
  }
  e.runden.push(
    t.flatMap((a, i) => (i % 2 ? [] : [{ a, b: t[i + 1], hin: null, rueck: null, w: null, zus: "" }])),
  );
}

/** Nummer der laufenden Runde in RUNDEN. */
export const rundennummer = (S, k) => POKALE[k].ersteRunde + S.eu[k].runden.length - 1;

/* ---------- Termine ---------- */

/** Pokalpartien nach dem Liga-Spieltag `rd`: { k, nr, h, a, spiel, einzeln } */
export function pokalpartien(S, rd = S.rd) {
  const runde = TERMINE.findIndex((t) => t.includes(rd));
  if (runde < 0 || !S.eu) return [];
  const spiel = TERMINE[runde].indexOf(rd) + 1;
  return Object.keys(POKALE).flatMap((k) => {
    const e = S.eu[k];
    if (e.sieger != null || rundennummer(S, k) !== runde) return [];
    const einzeln = POKALE[k].einzelfinale && runde === RUNDEN.length - 1;
    if (einzeln && spiel === 1) return [];
    return e.runden.at(-1).map(({ a, b }, nr) => ({
      k,
      nr,
      spiel,
      einzeln,
      h: spiel === 1 || einzeln ? a : b,
      a: spiel === 1 || einzeln ? b : a,
    }));
  });
}

const partieVon = (S, club) => pokalpartien(S).find((p) => p.h === club || p.a === club);

/** Muss dieser Manager jetzt ins Büro? In der Europawoche nur, wer auch spielt. */
export const istDran = (S, h) => !S.europawoche || !!partieVon(S, h.club);

/** Der nächste Manager, der dran ist, ab Platz `ab`; -1, wenn alle fertig sind. */
export const naechsterDran = (S, ab) => S.hum.findIndex((h, i) => i >= ab && istDran(S, h));

/** Die nächste Partie eines Vereins, für das Büro. */
export function naechstePartie(S, club) {
  if (S.europawoche) {
    const p = partieVon(S, club),
      { hin } = S.eu[p.k].runden.at(-1)[p.nr];
    return {
      h: p.h,
      a: p.a,
      neutral: p.einzeln,
      titel: `${POKALE[p.k].name}, ${RUNDEN[rundennummer(S, p.k)]}`,
      zusatz: p.einzeln
        ? "Ein Spiel, ein Pokal. Neutraler Platz."
        : p.spiel === 1
          ? "Hinspiel. Auswärtstore zählen bei Gleichstand doppelt."
          : `Rückspiel. Hinspiel aus deiner Sicht: ${(p.a === club ? hin : [hin[1], hin[0]]).join(":")}.`,
    };
  }
  const l = S.ligen.find((q) => q.cl.includes(club)),
    [h, a] = l.fx[S.rd].find((f) => f.includes(club));
  return { h, a, titel: "", zusatz: "" };
}

/* ---------- Spielen ---------- */

/** Partien mit Managern laufen ausführlich, alle anderen im Hintergrund. */
export function starteEuropa(S) {
  return pokalpartien(S).map((p) => {
    const mensch = S.hum.some((h) => h.club === p.h || h.club === p.a),
      m = mensch ? neuePartie(S, p.k, p.h, p.a) : schnellePartie(S, p.k, p.h, p.a, p.einzeln);
    m.neutral = p.einzeln;
    m.pokal = { ...p, hin: p.einzeln ? null : S.eu[p.k].runden.at(-1)[p.nr].hin };
    return m;
  });
}

/** 0 oder 1 für den Sieger, -1 bei Gleichstand. Ohne Entscheidungsspiel immer null. */
export function siegerVon(m) {
  if (!m.pokal || (m.pokal.spiel === 1 && !m.pokal.einzeln)) return null;
  if (m.elf) return m.elf[0] > m.elf[1] ? 0 : 1;
  const hin = m.pokal.hin || [0, 0],
    d = m.g[0] + hin[1] - (m.g[1] + hin[0]) || (m.pokal.hin ? hin[1] - m.g[1] : 0);
  return d > 0 ? 0 : d < 0 ? 1 : -1;
}

/** Bereitet nach Minute 90 die Verlängerung vor. Liefert false, wenn keine Partie sie braucht. */
export function starteVerlaengerung(S, d) {
  const offen = d.filter((m) => siegerVon(m) === -1);
  for (const m of d) m.aus = !offen.includes(m);
  for (const m of offen) {
    m.nv = true;
    if (m.schnell)
      m.tore = schnelleTore(S, m.s[0].ci, m.s[1].ci, m.neutral, VERLAENGERUNG[0] + 1, VERLAENGERUNG[1]);
  }
  return offen.length > 0;
}

/** Schießt den Sieger aus und liefert die Textzeilen dazu (im Hintergrund keine). */
export function elfmeterschiessen(m, min) {
  const zeilen = [],
    stand = [0, 0],
    schuetzen = m.s.map((x) =>
      m.schnell
        ? []
        : x.xi
            .slice(1)
            .map((id) => spielerVon(x.c, id))
            .filter(Boolean)
            .sort((a, b) => effektiveStaerke(b, "") - effektiveStaerke(a, "")),
    ),
    entschieden = (n, i) => {
      if (n >= elfmeterschiessenMaximum) return i === 1 && stand[0] !== stand[1];
      const rest = [elfmeterschiessenMaximum - n - 1, elfmeterschiessenMaximum - n - (i ? 1 : 0)];
      return stand[0] > stand[1] + rest[1] || stand[1] > stand[0] + rest[0];
    };
  for (let n = 0, fertig = false; !fertig; n++)
    for (let i = 0; i < 2 && !fertig; i++) {
      const x = m.s[i],
        y = m.s[1 - i];
      let quote = 0.75,
        o;
      if (!m.schnell) {
        const a = schuetzen[i].length ? schuetzen[i][n % schuetzen[i].length] : null,
          k = spielerVon(y.c, y.xi[0]);
        quote += (x.c.pen ? 0.1 : 0) - (k?.t === "kil" ? 0.2 : 0) - (a?.t === "tod" ? 0.15 : 0);
        o = { a: a ? a.n : "Der Zeugwart", k: k ? k.n : "Der Aushilfstorwart" };
      }
      const drin = zufall() < quote;
      if (drin) stand[i]++;
      fertig = entschieden(n, i);
      if (m.schnell) continue;
      const text = (k) => waehle(SPIELTEXTE[k]).replace(/{(\w)}/g, (_, q) => o[q]);
      zeilen.push(
        { min, ci: x.ci, k: "", st: 3, w: 2300, ball: i ? 8 : 92, t: text("momelf"), nolog: 1 },
        {
          min,
          ci: x.ci,
          k: drin ? "y" : "",
          w: 2000,
          ball: i ? 5 : 95,
          t: text(drin ? "elfdrin" : "elfnix"),
          es: [...stand],
          drin,
        },
      );
    }
  m.elf = stand;
  return zeilen;
}

/** Spielt Partien ohne Anzeige zu Ende. */
export function spieleDurch(S, d) {
  const laufe = (von, bis) => {
    for (let min = von; min <= bis; min++) for (const m of d) if (!m.aus) spieleMinute(S, m, min);
  };
  laufe(1, 90);
  if (starteVerlaengerung(S, d)) laufe(VERLAENGERUNG[0] + 1, VERLAENGERUNG[1]);
  for (const m of d) if (siegerVon(m) === -1) elfmeterschiessen(m, 120);
  return d;
}

/** Spielt eine ganze Europapokalsaison ohne Manager im Hintergrund, von der Auslosung bis zum Finale. */
export function spielePokaleDurch(S) {
  neueEuropasaison(S);
  for (S.rd of TERMINE.flat()) trageEuropaEin(S, spieleDurch(S, starteEuropa(S)));
}

/* ---------- Eintragen ---------- */

/** Trägt die Ergebnisse ein und lost die nächste Runde aus. Liefert neue Pokalsieger als [Pokal, Verein]. */
export function trageEuropaEin(S, d) {
  const sieger = [];
  for (const m of d) {
    const p = S.eu[m.wb].runden.at(-1)[m.pokal.nr],
      w = siegerVon(m);
    p[m.pokal.spiel === 1 || m.pokal.einzeln ? "hin" : "rueck"] = [...m.g];
    if (w == null) continue;
    p.w = m.s[w].ci;
    const hin = m.pokal.hin;
    p.zus = m.elf
      ? `${(m.s[0].ci === p.a ? m.elf : [m.elf[1], m.elf[0]]).join(":")} n.E.`
      : m.nv
        ? "n.V."
        : hin && m.g[0] + hin[1] === m.g[1] + hin[0]
          ? "Ausw."
          : "";
  }
  for (const k of new Set(d.map((m) => m.wb))) {
    const r = S.eu[k].runden.at(-1);
    if (r.some((p) => p.w == null)) continue;
    if (r.length > 1)
      losaus(
        S,
        k,
        r.map((p) => p.w),
      );
    else {
      S.eu[k].sieger = r[0].w;
      sieger.push([k, r[0].w]);
    }
  }
  return sieger;
}

/** Nach einem Liga-Spieltag: Europawoche ansetzen oder, wenn kein Manager spielt, im Hintergrund austragen. */
export function pruefeEuropawoche(S) {
  const partien = pokalpartien(S);
  S.europawoche = partien.some((p) => S.hum.some((h) => h.club === p.h || h.club === p.a));
  if (S.europawoche) {
    for (const p of partien)
      if (S.hum.some((h) => h.club === p.h || h.club === p.a))
        for (const c of [S.clubs[p.h], S.clubs[p.a]]) {
          sorgeFuerKader(c);
          if (!c.xi.length) c.xi = besteElf(c);
        }
    return [];
  }
  return partien.length ? trageEuropaEin(S, spieleDurch(S, starteEuropa(S))) : [];
}
