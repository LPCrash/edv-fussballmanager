/* Pokale: DAU-Pokal (deutscher Pokal) und die drei Europapokale. Teilnehmer, Auslosung, Hin- und Rückspiel, Verlängerung,
   Elfmeterschießen */
import { LIGEN, POKALE, VEREINE } from "../datenbank/index.js";
import { besteElf } from "./aufstellung.js";
import { effektiveStaerke, grad, spielerVon } from "./spieler.js";
import { dorfplatzVon } from "./dorfplatz.js";
import { elfmeterwirkung } from "./einstudiert.js";
import { merke } from "./uebung.js";
import { mische, zufall } from "./helfer.js";
import { vergissPokaltore } from "./torzaehler.js";
import { pokalzuschauer } from "./zuschauer.js";
import { neueLandespokale, spieleLandespokale } from "./landespokale.js";
import { spieleNach } from "./nachspielzeit.js";
import { neuePartie, schnellePartie, schnelleTore, spieleMinute } from "./spielberechnung.js";
import { DEUTSCHE_LIGEN, SPIELTAGE, amateure, deutscheVereine } from "./liga.js";
import { sorgeFuerKader } from "./verein.js";
import { erwartung, erwartungstext, pokalerwartung } from "./fans.js";
import { kontoVon, verbucheKarten } from "./karten.js";
import { kurzesEreignis } from "./kurztexte.js";
import { feldspieler, nervenstaerke } from "./standards.js";
import { spieltext } from "./spieltexte.js";
import { VERLAENGERUNG } from "./spielzeit.js";

const EUROPA = [
  [2, 4],
  [8, 10],
  [22, 24],
  [28, 30],
];

/** Nach diesen Liga-Spieltagen wird unter der Woche gespielt: je Runde ein Spiel oder Hin- und Rückspiel.
    Deutscher Pokal und Europapokale teilen sich keinen Termin. Die Tage ab 34 sind die Endspiele nach dem
    letzten Spieltag, jedes an einem eigenen Abend: Ein Verein kann in zweien stehen. */
export const TERMINE = {
  P: [[0], [6], [15], [19], [26], [35]],
  L: [...EUROPA.slice(1), [37]],
  C: [...EUROPA.slice(1), [36]],
  U: [...EUROPA, [34]],
};

/** Bis Version 0.2.14 lagen alle Endspiele vor dem letzten Spieltag, das im IDE-Pokal mit Hin- und Rückspiel.
    Saisons von damals fehlt das Zeichen `spaet`, sie laufen mit diesen Terminen zu Ende. */
const EUROPA_FRUEHER = [
  [2, 4],
  [8, 10],
  [15, 17],
  [22, 24],
  [30, 32],
];
const TERMINE_FRUEHER = {
  P: [[0], [6], [12], [19], [26], [33]],
  L: EUROPA_FRUEHER.slice(1),
  C: EUROPA_FRUEHER.slice(1),
  U: EUROPA_FRUEHER,
};

/** Bis Version 0.2.12.1 lag die 1. Runde des deutschen Pokals nach dem 1. Spieltag. Saisons von damals
    fehlt das Zeichen `frueh`, sie laufen mit dem alten Termin zu Ende. */
const FRUEHER = [1];

/** Name der Runde `nr` (ab 0) eines Pokals. */
export const rundenname = (k, nr) =>
  ["Finale", "Halbfinale", "Viertelfinale", "Achtelfinale"][TERMINE[k].length - 1 - nr] || `${nr + 1}. Runde`;

/** Wann und wie Runde `nr` gespielt wird: `tage` sind die Liga-Spieltage davor, bei nur einem Spiel zählt
    der letzte. `e` ist der Pokal im Spielstand oder Archiv. */
export function pokaltermine(k, nr, e) {
  const plan = e?.spaet ? TERMINE : TERMINE_FRUEHER,
    termine = k === "P" && !nr && !e?.frueh ? FRUEHER : plan[k][nr],
    neutral = (k !== "U" || !!e?.spaet) && nr === TERMINE[k].length - 1,
    einzeln = neutral || !!POKALE[k].einzelspiel;
  return { tage: einzeln ? termine.slice(-1) : termine, einzeln, neutral };
}

export const elfmeterschiessenMaximum = 5;

/* ---------- Teilnehmer und Auslosung ---------- */

/** Wer sich sportlich für Europa qualifiziert; den Rest füllen Gäste. `tab` sind die Tabellen der
    Vorsaison, `sieger` ihre Pokalsieger, `pokal` je Land Sieger und Finalist des Landespokals.
    Titelverteidiger sind immer dabei. Niemand spielt in zwei Europapokalen, der wichtigere geht vor. */
export function europafelder({ tab, sieger, pokal = {} }) {
  const dabei = new Set(),
    nimm = (feld, i) => {
      if (i == null || dabei.has(i)) return false;
      dabei.add(i);
      feld.push(i);
      return true;
    },
    ligen = LIGEN.filter((l) => l.europaplaetze),
    L = [],
    C = [],
    U = [];
  nimm(L, sieger.L);
  for (const l of ligen) nimm(L, tab[l.id][0].i);
  nimm(C, sieger.C);
  /* Spielt der Pokalsieger schon bei den Meistern, rückt der Finalist nach */
  for (const l of ligen)
    nimm(
      C,
      pokal[l.id]?.find((i) => !L.includes(i)),
    );
  nimm(U, sieger.U);
  for (const l of ligen) {
    let frei = l.europaplaetze;
    for (const { i } of tab[l.id]) if (frei && nimm(U, i)) frei--;
  }
  return { L, C, U };
}

const vereineMit = (liga) => VEREINE.flatMap((v, i) => (v.liga === liga ? [i] : []));

/** Alle 54 Vereine der drei Ligen in der Reihenfolge der Vorsaison, zuletzt die Aufsteiger der Amateure,
    dazu zufällige Amateurvereine. */
function pokalfeld(S, tab) {
  const folge = LIGEN.filter((l) => l.land === "Deutschland").flatMap((l) => tab[l.id].map((z) => z.i)),
    heute = deutscheVereine(S),
    profis = [...folge.filter((i) => heute.includes(i)), ...heute.filter((i) => !folge.includes(i))];
  return profis.concat(mische(amateure(S)).slice(0, POKALE.P.teilnehmer - profis.length));
}

/** Lost alle Pokale aus. Es zählt die Vorsaison (siehe vorsaison.js); ist sie unbekannt, die Stärke. */
export function neuePokalsaison(S, vor) {
  vor ||= {
    tab: Object.fromEntries(
      S.ligen.map((l) => [
        l.id,
        l.cl.map((i) => ({ i })).sort((a, b) => S.clubs[b.i].base - S.clubs[a.i].base),
      ]),
    ),
    sieger: {},
  };
  /* Ohne bekannte Pokalsieger vertreten die nächststärksten Vereine ihr Land */
  vor.pokal ||= Object.fromEntries(
    Object.entries(vor.tab).map(([id, t]) => [id, t.slice(1, 3).map((z) => z.i)]),
  );
  const felder = { P: pokalfeld(S, vor.tab), ...europafelder(vor) },
    /* Auch ein Gast kann Titelverteidiger sein und ist dann schon dabei */
    gaeste = mische(vereineMit("gast")).filter((i) => !Object.values(felder).flat().includes(i));
  S.eu = {};
  S.lose = [];
  for (const [k, feld] of Object.entries(felder)) {
    while (feld.length < POKALE[k].teilnehmer) feld.push(gaeste.pop());
    S.eu[k] = { runden: [], sieger: null, spaet: 1, ...(k === "P" && { frueh: 1 }) };
    losaus(S, k, feld);
  }
  neueLandespokale(S, vor.tab);
}

/** Spielklasse eines deutschen Vereins: 1 bis 3, Amateure 4. `saison` braucht nur `ligen`. */
export function spielklasse(saison, i) {
  const k = DEUTSCHE_LIGEN.findIndex((id) => saison.ligen.find((l) => l.id === id)?.cl.includes(i));
  return k < 0 ? DEUTSCHE_LIGEN.length + 1 : k + 1;
}

/** Lost die nächste Runde aus. Im deutschen Pokal trifft in der 1. Runde die obere auf die untere Hälfte des
    Feldes, und der Verein aus der tieferen Liga hat immer Heimrecht. In Europa gehen sich zu Beginn Vereine eines Landes
    aus dem Weg. */
function losaus(S, k, feld) {
  const e = S.eu[k],
    erste = !e.runden.length,
    land = (i) => S.clubs[i].land || "Deutschland";
  let t;
  if (k === "P") {
    t = mische(feld);
    if (erste) {
      const oben = mische(feld.slice(0, feld.length / 2)),
        unten = mische(feld.slice(feld.length / 2));
      t = oben.flatMap((a, i) => mische([a, unten[i]]));
    }
    for (let i = 0; i < t.length; i += 2)
      if (spielklasse(S, t[i + 1]) > spielklasse(S, t[i])) [t[i], t[i + 1]] = [t[i + 1], t[i]];
  } else
    for (let versuch = 0; versuch < 200; versuch++) {
      t = mische(feld);
      if (!erste || t.every((x, i) => i % 2 || land(x) !== land(t[i + 1]))) break;
    }
  e.runden.push(
    t.flatMap((a, i) => (i % 2 ? [] : [{ a, b: t[i + 1], hin: null, rueck: null, w: null, zus: "" }])),
  );
  if (feld.some((i) => S.hum.some((h) => h.club === i))) (S.lose ??= []).push(k);
}

/** Paarungen der Manager in der neuesten Runde, in der Reihenfolge der Manager. */
export const eigenePaarungen = (S, k) => [
  ...new Set(S.hum.flatMap((h) => S.eu[k].runden.at(-1).filter((p) => p.a === h.club || p.b === h.club))),
];

/** Pokale, deren neue Runde ausgelost ist, aber den Managern noch nicht gezeigt wurde. */
export const offeneAuslosungen = (S) => (S.lose || []).filter((k) => eigenePaarungen(S, k).length);

/** Erste Vorbereitungswoche im Sommer: Alle Pokale liegen noch in der Lostrommel. Ohne wartende Lose (alte
    Spielstände) wurde schon alles gezeigt. */
export const vorErsterAuslosung = (S) => S.vorb === 1 && !S.rd && !!S.lose?.length;

/** Nummer der laufenden Runde, ab 0. */
export const rundennummer = (S, k) => S.eu[k].runden.length - 1;

/* ---------- Termine ---------- */

/** Pokalpartien nach dem Liga-Spieltag `rd`: { k, nr, h, a, spiel, einzeln, neutral } */
export function pokalpartien(S, rd = S.rd) {
  return Object.keys(POKALE).flatMap((k) => {
    const e = S.eu?.[k];
    if (!e || e.sieger != null) return [];
    const { tage, einzeln, neutral } = pokaltermine(k, rundennummer(S, k), e),
      spiel = tage.indexOf(rd) + 1;
    if (!spiel) return [];
    return e.runden.at(-1).map(({ a, b }, nr) => ({
      k,
      nr,
      spiel,
      einzeln,
      neutral,
      h: spiel === 1 || einzeln ? a : b,
      a: spiel === 1 || einzeln ? b : a,
    }));
  });
}

/** Steht in dieser Woche der deutsche Pokal an und nicht Europa? */
export const istDeutschePokalwoche = (S) => pokalpartien(S)[0]?.k === "P";

/** Spielt dieser Verein in dieser Woche ein Pokalfinale? */
export const istFinalwoche = (S, club) =>
  pokalpartien(S).some((p) => (p.h === club || p.a === club) && rundenname(p.k, rundennummer(S, p.k)) === "Finale");

/** Pokale, deren Endspiel ausgelost, aber noch nicht entschieden ist, nach Termin. */
export function offeneEndspiele(S) {
  const tag = (k) => pokaltermine(k, rundennummer(S, k), S.eu[k]).tage[0];
  return Object.keys(S.eu || {})
    .filter((k) => S.eu[k].sieger == null && S.eu[k].runden.length === TERMINE[k].length)
    .sort((a, b) => tag(a) - tag(b));
}

/** Hat dieser Verein noch ein Endspiel vor sich? */
export const stehtImEndspiel = (S, club) =>
  offeneEndspiele(S).some((k) => {
    const { a, b } = S.eu[k].runden.at(-1)[0];
    return a === club || b === club;
  });

/** Die nächsten Endspiele bis zu dem, in dem ein Manager steht. */
export function endspieleOhneManager(S) {
  const offen = offeneEndspiele(S),
    erstes = offen.findIndex((k) => eigenePaarungen(S, k).length);
  return erstes < 0 ? offen : offen.slice(0, erstes);
}

const partieVon = (S, club) => pokalpartien(S).find((p) => p.h === club || p.a === club);

/** Ist das nächste Spiel dieses Vereins ein Pokalspiel? In Pokalwochen gilt das nicht für jeden. */
export const istImPokal = (S, club) => !!S.europawoche && !!partieVon(S, club);

/** Welches Kartenkonto (siehe karten.js) im nächsten Spiel dieses Vereins zählt. */
export const naechstesKonto = (S, club) =>
  istImPokal(S, club) ? kontoVon(partieVon(S, club).k) : "L";

/** Spielt dieser Manager als Nächstes? In der Pokalwoche nur, wer noch dabei ist. */
export const istDran = (S, h) => !S.europawoche || istImPokal(S, h.club);

/** Hat dieser Manager noch Montag? Den hat jeder, auch wer am Mittwoch nicht spielt. Nur in den Finalwochen nach dem
    letzten Spieltag haben die anderen frei. */
export const hatMontag = (S, h) => !S.vorb && !h.trainiert && (S.rd < SPIELTAGE || istDran(S, h));

/** Der nächste Manager, der dran ist, ab Platz `ab`; -1, wenn alle fertig sind. Erst wenn alle ihren Montag hinter
    sich haben, beginnt der Tag des nächsten Spiels. */
export function naechsterDran(S, ab) {
  const wer = S.hum.some((h) => hatMontag(S, h)) ? hatMontag : istDran;
  return S.hum.findIndex((h, i) => i >= ab && wer(S, h));
}

/** Die nächste Partie eines Vereins, für das Büro. */
export function naechstePartie(S, club) {
  if (istImPokal(S, club)) {
    const p = partieVon(S, club),
      { hin } = S.eu[p.k].runden.at(-1)[p.nr],
      runde = rundenname(p.k, rundennummer(S, p.k)),
      { art, e } = pokalerwartung(S, { ...p, hin: p.einzeln ? null : hin }, club);
    return {
      erwartet: erwartungstext(e, runde === "Finale" ? "finale" : art),
      h: p.h,
      a: p.a,
      neutral: p.neutral,
      dorf: dorfplatzVon(S, p.k, p.h, p.neutral),
      titel: `${POKALE[p.k].name}, ${runde}`,
      zusatz: p.neutral
        ? "Ein Spiel, ein Pokal. Neutraler Platz."
        : p.einzeln
          ? "Nur ein Spiel, wer verliert, ist raus."
          : p.spiel === 1
            ? "Hinspiel. Auswärtstore zählen bei Gleichstand doppelt."
            : `Rückspiel. Hinspiel aus deiner Sicht: ${(p.a === club ? hin : [hin[1], hin[0]]).join(":")}.`,
    };
  }
  const l = S.ligen.find((q) => q.cl.includes(club)),
    [h, a] = l.fx[S.rd].find((f) => f.includes(club));
  return { h, a, titel: "", zusatz: "", erwartet: erwartungstext(erwartung(S, club, h === club ? a : h, h === club ? 1 : -1)) };
}

/* ---------- Spielen ---------- */

/** Partien mit Managern laufen ausführlich, alle anderen im Hintergrund. */
export function starteEuropa(S) {
  return pokalpartien(S).map((p) => {
    const mensch = S.hum.some((h) => h.club === p.h || h.club === p.a),
      m = mensch ? neuePartie(S, p.k, p.h, p.a) : schnellePartie(S, p.k, p.h, p.a, p.neutral);
    m.neutral = p.neutral;
    m.pokal = { ...p, hin: p.einzeln ? null : S.eu[p.k].runden.at(-1)[p.nr].hin };
    if (mensch) {
      m.finale = rundenname(p.k, rundennummer(S, p.k)) === "Finale";
      m.dorf = dorfplatzVon(S, p.k, p.h, p.neutral);
      if (m.dorf) m.s[1].dorf = true;
      m.zu = pokalzuschauer(m, rundennummer(S, p.k));
    }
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
      m.tore = schnelleTore(m.s[0].c, m.s[1].c, m.neutral, VERLAENGERUNG[0] + 1, VERLAENGERUNG[1]);
  }
  return offen.length > 0;
}

/** Wer in welcher Reihenfolge schießt: erst die vom Manager gewählten `x.schuetzen`, dann der Rest, wie
    ihn der Co-Trainer aufschreiben würde. Eiskalte schießen zuerst, wer Chancen verhext, zuletzt. */
export function schuetzenfolge(x) {
  const rang = (p) => (p.t === "eis") - (p.t === "tod"),
    gewaehlt = (x.schuetzen || []).map((id) => spielerVon(x.c, id)).filter(Boolean),
    rest = feldspieler(x)
      .filter((p) => !gewaehlt.includes(p))
      .sort((a, b) => rang(b) - rang(a) || effektiveStaerke(b, "") - effektiveStaerke(a, ""));
  return [...gewaehlt, ...rest];
}

/** Schießt den Sieger aus und liefert die Textzeilen dazu (im Hintergrund keine). */
export function elfmeterschiessen(m, min) {
  const zeilen = [],
    stand = [0, 0],
    schuetzen = m.s.map((x) => (m.schnell ? [] : schuetzenfolge(x))),
    sichtbar = m.s.some((x) => x.hu),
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
        a,
        k,
        o;
      if (!m.schnell) {
        a = schuetzen[i].length ? schuetzen[i][n % schuetzen[i].length] : null;
        k = spielerVon(y.c, y.xi[0]);
        quote +=
          0.1 * (x.c.pen || 0) +
          elfmeterwirkung(x.c) +
          nervenstaerke(x, a) -
          (k?.t === "kil" ? 0.2 * grad(k) : 0) -
          (a?.t === "tod" ? 0.15 * grad(a) : 0) +
          (a?.t === "eis" ? 0.15 * grad(a) : 0);
        o = { v: x.c.s, a: a ? a.n : "Der Zeugwart", k: k ? k.n : "Der Aushilfstorwart" };
      }
      const drin = zufall() < quote;
      if (drin) stand[i]++;
      fertig = entschieden(n, i);
      if (m.schnell) continue;
      merke(x, a, drin ? "elfertor" : "elferdaneben");
      merke(y, k, drin ? "elferdrin" : "elfergehalten");
      zeilen.push(
        { min, ci: x.ci, k: "", st: 3, w: 2300, ball: i ? 8 : 92, ...spieltext("momelf", o, i, sichtbar) },
        {
          min,
          ci: x.ci,
          k: drin ? "y" : "",
          w: 2000,
          ball: i ? 5 : 95,
          ...spieltext(drin ? "elfdrin" : "elfnix", o, i, sichtbar),
          kurz: kurzesEreignis(drin ? "elfdrin" : "elfnix", o, i),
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
  laufe(1, 45);
  spieleNach(S, d, "pause");
  laufe(46, 90);
  spieleNach(S, d, "nach");
  if (starteVerlaengerung(S, d)) {
    laufe(VERLAENGERUNG[0] + 1, VERLAENGERUNG[1]);
    spieleNach(S, d, "verlaengert");
  }
  for (const m of d) if (siegerVon(m) === -1) elfmeterschiessen(m, 120);
  return d;
}

/** Spielt eine ganze Pokalsaison ohne Manager im Hintergrund, von der Auslosung bis zum Finale. */
export function spielePokaleDurch(S) {
  neuePokalsaison(S);
  for (S.rd = 0; S.rd <= Math.max(...Object.values(TERMINE).flat(2)); S.rd++)
    trageEuropaEin(S, spieleDurch(S, starteEuropa(S)));
  spieleLandespokale(S, Infinity);
}

/** [Sieger, Finalist] des deutschen Pokals, solange er nicht entschieden ist undefined. */
export function deutschesFinale(eu) {
  const e = eu?.P;
  if (e?.sieger == null) return undefined;
  const { a, b } = e.runden.at(-1)[0];
  return e.sieger === a ? [a, b] : [b, a];
}

/* ---------- Eintragen ---------- */

/** Trägt die Ergebnisse ein und lost die nächste Runde aus. Liefert neue Pokalsieger als [Pokal, Verein]. */
export function trageEuropaEin(S, d) {
  const sieger = [];
  for (const m of d) {
    vergissPokaltore(S, m);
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

/** Nach einem Liga-Spieltag, vor dem ersten und in den Finalwochen: Pokalwoche (`europawoche`, auch für den deutschen Pokal)
    ansetzen oder, wenn kein Manager spielt, im Hintergrund austragen. */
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
  spieleLandespokale(S);
  if (!partien.length) return [];
  const d = spieleDurch(S, starteEuropa(S));
  /* Auch ohne Manager sitzt ein Spieler hier seine Sperre ab */
  for (const m of d) for (const { c } of m.s) for (const p of c.pl) verbucheKarten(p, kontoVon(m.wb));
  return trageEuropaEin(S, d);
}
