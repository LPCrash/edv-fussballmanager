/* Leerlauf: Sprüche im Szenenfeld, solange nichts passiert. Sie kündigen nie eine Chance an und
   passen zu dem Spielstand, der gerade zu sehen ist. */
import { ABGEZOCKT, ALLE_VOR, MAUERN, PRESSING } from "./spielweise.js";
import { LEERLAUF } from "../datenbank/index.js";
import { fanstufe } from "./fans.js";
import { waehle, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { fuelle, neulich, waehleFrisch } from "./spieltexte.js";
import { VERLAENGERUNG } from "./spielzeit.js";
import { istInternational } from "./szenen.js";

/** Wie oft die Lage den Spruch bestimmt, wenn sie etwas hergibt. */
const LAGE = 0.55,
  /** So viele Texte lang ruht ein Spruch zur Lage, das sind etwa zwei Spiele. */
  RUHE = 200;

const feld = (x) =>
  x.xi
    .slice(1)
    .map((id) => spielerVon(x.c, id))
    .filter(Boolean);

/** Alle zutreffenden Lagen als [Schlüssel, Seite]. Ohne feste Seite ist sie -1. `stand` ist der gezeigte
    Spielstand, `rd` der Spieltag ab 0, `finale` ein Pokalfinale. */
export function leerlauflagen({ m, stand, min, rd, finale }) {
  const verl = min > VERLAENGERUNG[0],
    [e, g] = stand,
    liga = !m.pokal,
    lagen = {
      frueh: min <= 9,
      vorpause: min >= 37 && min <= 44,
      nachpause: min >= 46 && min <= 53,
      spaet: min >= 78 && !verl,
      nullnull: !e && !g && min >= 20 && !verl,
      nullnulllang: !e && !g && min >= 65 && !verl,
      remis: e === g && e > 0,
      torreich: e + g >= 5,
      liga,
      liga3: m.wb === "d3",
      saisonstart: liga && rd === 0,
      saisonende: liga && rd >= 30,
      pokal: !liga,
      finale: !!finale,
      europa: istInternational(m),
      verlaengerung: verl,
    },
    seiten = m.s.flatMap((x, i) => {
      const y = m.s[1 - i],
        d = stand[i] - stand[1 - i],
        leute = feld(x);
      return Object.entries({
        vorn: d === 1 || d === 2,
        spaetvorn: d === 1 && ((min >= 80 && !verl) || min >= VERLAENGERUNG[1] - 10),
        deutlich: d >= 3,
        [x.tac.sw]: min >= 6,
        [x.tac.f]: min >= 6,
        vor: x.tac.aus === ALLE_VOR,
        pressing: x.tac.aus === PRESSING,
        mauer: x.tac.aus === MAUERN,
        schinden: x.tac.ein === ABGEZOCKT,
        unterzahl: leute.length < feld(y).length,
        platt: min >= 60 && leute.reduce((s, p) => s + p.fit, 0) < 60 * leute.length,
        heimvoll: !i && !m.neutral && fanstufe(x.c) === 4,
        heimmies: !i && !m.neutral && fanstufe(x.c) <= 1,
        auswaerts: !!i && !m.neutral,
        reise: istInternational(m) && (!!i || !!m.neutral),
        ...(!i && m.dorf && { dorf: true, [m.dorf]: true }),
        amateur: x.c.land === "Amateure" && y.c.land !== "Amateure",
      })
        .filter(([, gilt]) => gilt)
        .map(([k]) => [k, i]);
    });
  return [
    ...Object.entries(lagen)
      .filter(([, gilt]) => gilt)
      .map(([k]) => [k, -1]),
    ...seiten,
  ];
}

function fuelleFuer(m, text, seite) {
  const s = seite < 0 ? (zufall() < 0.5 ? 0 : 1) : seite,
    x = m.s[s],
    y = m.s[1 - s],
    wer = (q) => waehle(feld(q))?.n || "Der Zeugwart";
  return fuelle(
    text,
    { v: x.c.s, g: y.c.s, b: wer(x), d: wer(y), k: spielerVon(y.c, y.xi[0])?.n || "Der Aushilfstorwart" },
    s,
  );
}

/** Ein Spruch für die Lage der Partie, als { t, teile }. */
export function leerlauf(lage) {
  if (zufall() < LAGE) {
    /* Erst die Lage ziehen, dann den Text, sonst gewinnen immer die Lagen mit den längsten Listen */
    const passend = leerlauflagen(lage)
      .map(([k, s]) => [LEERLAUF.lagen[k].filter((t) => !neulich(t, RUHE)), s])
      .filter(([texte]) => texte.length);
    if (passend.length) {
      const [texte, s] = waehle(passend);
      return fuelleFuer(lage.m, waehleFrisch(texte), s);
    }
  }
  return fuelleFuer(lage.m, waehleFrisch(LEERLAUF.alle), -1);
}

/** Im Pokal haben manche Anlässe eigene Sprüche, je nachdem, was die Partie besonders macht. */
const besonders = (m) =>
  !m?.pokal ? "" : m.finale ? "finale" : m.dorf ? "dorf" : istInternational(m) ? "europa" : m.wb === "P" ? "pokal" : "";
const anlasstexte = (art, m) => LEERLAUF.anlass[art + besonders(m)] || LEERLAUF.anlass[art];

/** Fester Anlass wie Anpfiff oder Halbzeit, mit `m` passend zur Partie. */
export const anlass = (art, m) => waehleFrisch(anlasstexte(art, m));

/** Der Spruch zum Abpfiff kennt das Ergebnis. Allgemein bleibt er nach Elfmeterschießen und Rückspiel,
    weil dort nicht unbedingt weiterkommt, wer gerade gewonnen hat. */
export function schlusswort(m, [e, g]) {
  const art = m.pokal?.hin ? null : e !== g ? "abpfiffsieg" : m.pokal ? null : "abpfiffremis",
    texte = [...anlasstexte("abpfiff", m), ...(art ? LEERLAUF.anlass[art] : [])];
  return fuelleFuer(m, waehleFrisch(texte), e < g ? 1 : 0);
}
