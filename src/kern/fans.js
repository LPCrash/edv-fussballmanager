/* Fans: was sie vom nächsten Spiel erwarten, fünf Stufen der Stimmung mit ihrer Wirkung im Heimspiel und
   der Publikumsliebling. Texte stehen in `fans.json`. */
import { FANS } from "../datenbank/index.js";
import { stufeVon } from "./helfer.js";
import { SPIELTAGE, berechneTabelle, ligaVon } from "./liga.js";
import { spielerVon } from "./spieler.js";
import { aendereStimmung, bucheStimmung, vereinsstaerke } from "./verein.js";

/* ---------- Erwartung ---------- */

/** Heimvorteil, in Punkten Stärke. */
const HEIM = 0.35;
/** So viel Stärke ist ein Tabellenplatz wert, sobald die Tabelle etwas aussagt. */
const JE_PLATZ = 0.05,
  TABELLE_AB = 5;
/** Und so viel ein Tor Vorsprung aus dem Hinspiel. */
const JE_TOR = 0.7;
/** Ab hier gilt jemand als klarer Favorit oder Außenseiter. */
const KLAR = 0.3;

/** Was gegen diesen Gegner zu erwarten ist: von −1 (chancenlos) bis 1 (Pflichtsieg). `wo` ist 1 zu Hause,
    −1 auswärts, 0 auf neutralem Platz oder über zwei Spiele. In einer gemeinsamen Liga zählt die Tabelle
    nach dem Spieltag `tag`, also vor dem Spiel. `vorsprung` sind die Tore aus dem Hinspiel. */
export function erwartung(S, i, gegner, wo, tag = S.rd, vorsprung = 0) {
  let d = vereinsstaerke(S.clubs[i]) - vereinsstaerke(S.clubs[gegner]) + wo * HEIM + vorsprung * JE_TOR;
  const l = ligaVon(S, i);
  if (tag >= TABELLE_AB && l?.cl.includes(gegner)) {
    const t = berechneTabelle(S, l, tag).map((z) => z.i);
    d += (t.indexOf(gegner) - t.indexOf(i)) * JE_PLATZ;
  }
  return Math.tanh(d / 1.5);
}

const rolle = (e) => (e > KLAR ? "sieg" : e < -KLAR ? "punkt" : "offen");

/** Dasselbe für eine Pokalpartie `p` (siehe `pokalpartien`, dazu `hin`). Im Hinspiel zählt das Ergebnis,
    danach nur noch das Weiterkommen. `art` ist "hinspiel" oder "weiter". */
export function pokalerwartung(S, p, i) {
  const heim = p.h === i,
    vorsprung = p.hin ? (p.hin[1] - p.hin[0]) * (heim ? 1 : -1) : 0;
  return {
    art: p.einzeln || p.spiel !== 1 ? "weiter" : "hinspiel",
    e: erwartung(S, i, heim ? p.a : p.h, p.neutral ? 0 : heim ? 1 : -1, S.rd, vorsprung),
  };
}

/** `art` ist im Pokal "hinspiel", "weiter" oder "finale". */
export const erwartungstext = (e, art) => (art ? FANS.pokal[art] : FANS.erwartung)[rolle(e)];

/** Das Ergebnis im Licht der Erwartung, für die Begründung im Büro. `d` ist die Tordifferenz. */
export function ergebnistext(d, e) {
  const r = rolle(e);
  if (d > 0) return r === "sieg" ? "Pflichtsieg" : r === "punkt" ? "Sieg gegen einen Stärkeren" : "Sieg";
  if (d < 0)
    return r === "sieg" ? "Pleite gegen einen Schwächeren" : r === "punkt" ? "Niederlage gegen einen Stärkeren" : "Niederlage";
  return r === "sieg" ? "Nur ein Punkt gegen einen Schwächeren" : r === "punkt" ? "Punkt gegen einen Stärkeren" : "Unentschieden";
}

/** Dasselbe im Pokal. `weiter` ist nach dem Hinspiel null. */
function pokaltext(d, e, weiter, finale) {
  const r = rolle(e);
  if (finale) return weiter ? "Finale gewonnen" : "Finale verloren";
  if (weiter) return r === "sieg" ? "Pflicht erfüllt" : r === "punkt" ? "Einen Stärkeren ausgeschaltet" : "Duell gewonnen";
  if (weiter === false)
    return r === "sieg" ? "Raus gegen einen Schwächeren" : r === "punkt" ? "Raus gegen einen Stärkeren" : "Ausgeschieden";
  if (d) return ergebnistext(d, e);
  return r === "sieg" ? "Nur Remis gegen einen Schwächeren" : r === "punkt" ? "Remis gegen einen Stärkeren" : "Unentschieden";
}

/* ---------- Ergebnisse ---------- */

/** Sieg und Niederlage, und wie stark die Erwartung daran dreht. */
const LIGA = { ergebnis: 4, erwartung: 3 },
  POKAL = { ergebnis: 3, erwartung: 2 };
/** Torfestival oder Debakel ab drei Toren Unterschied, Siegesserie ab dem dritten Sieg. */
const FEST = 2,
  SERIE = 1,
  SERIE_AB = 3;

/** Ab dieser Laune ist die Kurve verwöhnt: Erfolge zählen nur noch halb. */
const VERWOEHNT = 70;

/** Nach einem Pflichtspiel. `serie` zählt die Ligasiege in Folge. Fällt im Pokal die Entscheidung, zählt nur,
    ob es `weiter` geht, nicht das Ergebnis des Rückspiels. */
export function bewerteErgebnis(c, d, e, { pokal, weiter = null, finale, serie = 0 } = {}) {
  const w = pokal ? POKAL : LIGA,
    v = Math.round((weiter == null ? Math.sign(d) : weiter ? 1 : -1) * w.ergebnis - w.erwartung * e);
  bucheStimmung(c, "fan", [
    [pokal ? pokaltext(d, e, weiter, finale) : ergebnistext(d, e), v > 0 && c.fan >= VERWOEHNT ? Math.ceil(v / 2) : v],
    [d > 0 ? "Torfestival" : "Debakel", Math.abs(d) >= 3 ? Math.sign(d) * FEST : 0],
    ["Siegesserie", serie >= SERIE_AB ? SERIE : 0],
  ]);
}

/* ---------- Eintrittspreis ---------- */

/** Bis zu diesem Preis sagt niemand etwas. */
export const MURRPREIS = 18;
/** Punkte Fanstimmung je Mark darüber. */
const JE_MARK = 2;

/** Nach jedem Heimspiel, in Liga und Pokal. Auswärts und auf neutralem Platz verkauft der Verein keine Karten. */
export function murreUeberPreise(c) {
  if (c.price > MURRPREIS) aendereStimmung(c, "fan", (MURRPREIS - c.price) * JE_MARK, "Karten zu teuer");
}

/* ---------- Stufen ---------- */

const GRENZEN = [15, 35, 55, 88];
const BOYKOTT = 0,
  PFIFFE = 1,
  EKSTASE = 4;

/** Stufe der Stimmung: 0 Boykott bis 4 Ekstase. Wie sie im Spiel heißen, steht in `fans.json`. */
export const fanstufe = (c) => stufeVon(c.fan, GRENZEN);

/** Leere Blöcke beim Boykott, mehr Schals in der Ekstase. */
export const andrangsfaktor = (c) => (fanstufe(c) === BOYKOTT ? 0.75 : 1);
export const kioskfaktor = (c) => (fanstufe(c) === EKSTASE ? 1.25 : 1);

/** Ab dieser Minute beginnt die Schlussphase. */
export const SCHLUSSPHASE = 76;
/** Faktoren auf die Chancen der Heimelf, davor und in der Schlussphase. */
const HEIMSPIEL = { [BOYKOTT]: [0.95, 0.88], [PFIFFE]: [0.97, 0.91], [EKSTASE]: [1.03, 1.14] };

export const heimwirkung = (c, min) => HEIMSPIEL[fanstufe(c)]?.[min >= SCHLUSSPHASE ? 1 : 0] ?? 1;

/** Text zur Schlussphase aus `spieltexte.json`, leer bei normaler Stimmung. */
export const schlussphasentext = (c) => ({ [BOYKOTT]: "pfiffe", [PFIFFE]: "pfiffe", [EKSTASE]: "hexenkessel" })[fanstufe(c)];

/* ---------- Publikumsliebling ---------- */

/** Nach diesen Spieltagen wählt die Kurve. Beim zweiten Mal nur, wenn sie gerade keinen Liebling hat. */
const WAHL = [5, 22];
const LIEBE = { stein: 5, eigen: 4, treue: 3 };
const SPIELT = 1,
  VERKAUFT = -10;

/** `c.lieb` ist die Nummer des Spielers, 0 in der Trauer nach einem Verkauf. */
export const liebling = (c) => (c.lieb ? spielerVon(c, c.lieb) : undefined);

/** Nach dem Ligaspieltag `gespielt`: vielleicht wählen. Liefert die Meldung für die Zeitung. */
export function waehleLiebling(c, gespielt) {
  const alt = liebling(c);
  if (gespielt < WAHL[0] || (gespielt !== WAHL[0] && (alt || (c.lieb === 0 && gespielt !== WAHL[1])))) return [];
  const schnitt = vereinsstaerke(c),
    wert = (p) =>
      p.g + (p.s - schnitt) + (p.t === "stein" ? LIEBE.stein : 0) + (p.eigen ? LIEBE.eigen : 0) + (p === alt ? LIEBE.treue : 0),
    p = c.pl.reduce((a, b) => (wert(b) > wert(a) ? b : a));
  if (p === alt) return [];
  c.lieb = p.id;
  const warum = p.t === "stein" ? "stein" : p.eigen ? "eigen" : p.g >= 2 ? "tore" : "star";
  return [FANS.gewaehlt[warum].replace("{n}", p.n)];
}

/** Heimspiel: Die Kurve will ihren Liebling sehen. Fehlt er verletzt oder gesperrt, nimmt sie es hin. */
export function feiereLiebling(c, played, fehlte) {
  const p = liebling(c);
  if (!p || fehlte === p.id) return;
  if (played.has(p.id)) aendereStimmung(c, "fan", SPIELT, `${p.n} hat gespielt`);
  else aendereStimmung(c, "fan", -SPIELT, `${p.n} saß nur auf der Bank`);
}

/** Warum die Kurve gerade keinen Liebling hat und wann sie wählt. */
export function ohneLiebling(S, c) {
  const k = FANS.keiner;
  if (S.rd < WAHL[0]) return k.wahl;
  if (S.rd >= SPIELTAGE) return k.sommer;
  if (c.lieb !== 0) return k.bald;
  return S.rd < WAHL[1] ? k.trauer : k.sommer;
}

/** Der Liebling beendet im Sommer seine Karriere. Das nimmt ihm keiner übel. Liefert die Meldung für die
    Zeitung, leer bei allen anderen Spielern. */
export function verabschiedeLiebling(c, p, abschied) {
  if (c.lieb !== p.id) return "";
  delete c.lieb;
  return FANS.aufgehoert.replace("{n}", p.n).replace("{alter}", p.age).replace("{abschied}", abschied);
}

/** Bis 0.2.14.5 blieb nach dem Karriereende die Nummer stehen, ein Neuer hätte sie erben können. */
export function vergissAlteLieblinge(S) {
  for (const c of S.clubs) if (c.lieb && !liebling(c)) delete c.lieb;
}

/** Der Liebling verlässt den Verein. Liefert die Meldung für die Zeitung. */
export function trauereUmLiebling(c, p) {
  if (c.lieb !== p.id) return [];
  c.lieb = 0;
  aendereStimmung(c, "fan", VERKAUFT, `${p.n} ist weg`);
  return [FANS.verkauft.replace("{n}", p.n)];
}
