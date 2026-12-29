/* Vorstand: Jeder deutsche Verein hat einen Präsidenten mit einem von fünf Typen. Der Typ bestimmt, was
   Ergebnisse, Kasse, Pokal und Fans beim Vorstand zählen. Namen und Sprüche stehen in `vorstand.json`. */
import { VEREINE, VORSTAND } from "../datenbank/index.js";
import { spielklasse } from "./europa.js";
import { ergebnistext } from "./fans.js";
import { begrenze, stufeVon } from "./helfer.js";
import { SPIELTAGE, ligaVon, ligadaten, saisonziel } from "./liga.js";
import { aendereStimmung, bucheStimmung } from "./verein.js";

/** Punkte beim Vorstand. `sieg`, `niederlage` und `minus` (Konto unter null) gelten je Ligaspiel, `pokal`
    malt alle Pokalpunkte. `polster`: So viel zählt eine Niederlage, wenn genug in der Kasse liegt.
    `kurve`: Die Fans reden mit. `erwartung`: So viele Punkte dreht der Gegner höchstens an jedem Ergebnis. */
const TYPEN = {
  gemuetlich: { erwartung: 1, sieg: 3, niederlage: -2, minus: -6, pokal: 1 },
  schleudersitz: { erwartung: 4, sieg: 7, niederlage: -8, minus: -6, pokal: 1 },
  pfennigfuchser: { erwartung: 0, sieg: 3, niederlage: -4, minus: -12, pokal: 1, polster: -2 },
  pokalnarr: { erwartung: 2, sieg: 3, niederlage: -4, minus: -6, pokal: 2 },
  fanversteher: { erwartung: 3, sieg: 3, niederlage: -4, minus: -6, pokal: 1, kurve: true },
};

/** Ab so viel Geld (Tausend Mark der 1. Liga, darunter weniger) ist der Pfennigfuchser milde. */
const POLSTER = 500;
/** Der Fanversteher legt je zehn Punkte Fanstimmung über oder unter `KURVE_MITTE` einen Punkt drauf,
    höchstens drei. */
const KURVE = 3,
  KURVE_MITTE = 65;
const POKAL = { weiter: 6, sieger: 30, raus: -2, blamage: -6 };

/** Unter diesem Wert bestellt der Präsident den Manager ein. */
export const EINBESTELLT = 25;
const VERSPROCHENE_SPIELE = 3;
/** Was ein gehaltenes oder gebrochenes Versprechen und das Aussitzen beim Vorstand zählen. */
const WORT = { gehalten: 10, gebrochen: -10, ausgesessen: -3 },
  WORTGRUND = { gehalten: "Wort gehalten", gebrochen: "Wort gebrochen", ausgesessen: "Gespräch ausgesessen" };
/** So viele Spieltage lässt er den Manager nach einem Gespräch mindestens in Ruhe. */
const RUHE = 5;

/** Der Präsident eines deutschen Vereins: { name, typ, titel, regel, gegner }. */
export function praesident(i) {
  const [name, typ] = VORSTAND.praesidenten[VEREINE[i].id],
    { name: titel, regel, gegner } = VORSTAND.typen[typ];
  return { name, typ, titel, regel, gegner };
}

/** Ab hier beginnt die jeweils nächste der sechs Stufen in `vorstand.json`. Die beiden unteren liegen
    unter `EINBESTELLT`. */
const GRENZEN = [10, EINBESTELLT, 45, 65, 85];
export const vorstandsstufe = (c) => stufeVon(c.board, GRENZEN);

/** Ein Spruch zur Laune. Er wechselt nur von Spieltag zu Spieltag. */
export function vorstandsspruch(S, h) {
  const laune = ["ende", "ende", "mies", "mittel", "gut", "gut"][vorstandsstufe(S.clubs[h.club])],
    sprueche = VORSTAND.typen[praesident(h.club).typ][laune];
  return sprueche[(S.season + S.rd + h.club) % sprueche.length];
}

export const terminspruch = (h) => VORSTAND.typen[praesident(h.club).typ].termin;

/** Satz für die Zeitung nach einem Vereinswechsel. */
export const neuerChef = (i) => {
  const p = praesident(i);
  return ` Dein neuer Präsident: ${p.name}, genannt „${p.titel}“.`;
};

/** Verschiebt ein Ergebnis je nach Erwartung `e` (siehe `erwartung` in fans.js). Ein Sieg schadet nie, eine
    Niederlage nützt nie. */
function gemessen(t, punkte, d, e) {
  const v = punkte - Math.round(t.erwartung * e);
  return d > 0 ? Math.max(1, v) : d < 0 ? Math.min(-1, v) : v;
}

/** Nach einem Ligaspiel mit der Tordifferenz `d` und der Erwartung `e`. */
export function bewerteLigaspiel(S, i, d, zielErreicht, e = 0) {
  const c = S.clubs[i],
    t = TYPEN[praesident(i).typ],
    reich = t.polster && c.cash >= POLSTER * ligadaten(ligaVon(S, i).id).geld;
  bucheStimmung(c, "board", [
    [ergebnistext(d, e), gemessen(t, d > 0 ? t.sieg : d < 0 ? (reich ? t.polster : t.niederlage) : 0, d, e)],
    [zielErreicht ? "Saisonziel in Sicht" : "Saisonziel in Gefahr", zielErreicht ? 1 : -1],
    ["Konto im Minus", c.cash < 0 ? t.minus : 0],
    ["Stimmung der Kurve", t.kurve ? begrenze(Math.round((c.fan - KURVE_MITTE) / 10), -KURVE, KURVE) : 0],
  ]);
}

/** Raus gegen einen Verein aus einer tieferen Liga? */
export const istBlamage = (S, wb, i, gegner) => wb === "P" && spielklasse(S, gegner) > spielklasse(S, i);

const POKALGRUND = { weiter: "Weiter im Pokal", sieger: "Pokalsieg", raus: "Raus aus dem Pokal" };

/** Eine Pokalrunde ist entschieden: `weiter`, `sieger` oder `raus`. */
export function bewertePokal(S, i, ausgang, e = 0, blamage = false) {
  const t = TYPEN[praesident(i).typ];
  bucheStimmung(S.clubs[i], "board", [
    [POKALGRUND[ausgang], gemessen(t, POKAL[ausgang], POKAL[ausgang], e) * t.pokal],
    ["Blamage gegen einen Kleineren", blamage ? POKAL.blamage * t.pokal : 0],
  ]);
}

/* ---------- Einbestellung ---------- */

/** So viele Punkte verlangt der Präsident: Wer oben stehen soll, muss mehr liefern. */
function verlangt(S, h) {
  const ziel = saisonziel(S, h.club);
  return ziel <= 5 ? 5 : ziel <= 11 ? 4 : 3;
}

const beende = (h, gespielt) => (h.chef = { art: "ruhe", bis: gespielt + RUHE });

function loeseEin(S, h, was, gespielt, meldung) {
  aendereStimmung(S.clubs[h.club], "board", WORT[was], WORTGRUND[was]);
  beende(h, gespielt);
  h.news.push(meldung);
}

/** Nach jedem Pflichtspiel eines Managers, wenn alles andere gebucht ist. `gespielt` zählt die
    Ligaspieltage, `punkte` gibt es nur in der Liga. Liefert true, wenn der Manager gehen muss. */
export function sprichMitManager(S, h, gespielt, punkte) {
  const { name } = praesident(h.club),
    c = S.clubs[h.club];
  if (h.chef?.art === "termin")
    loeseEin(S, h, "ausgesessen", gespielt, `${name} hat vergeblich auf dich gewartet. Der Kaffee ist kalt, die Laune auch.`);
  else if (h.chef?.art === "wort" && punkte != null) {
    const w = h.chef;
    w.spiele++;
    w.punkte += punkte;
    if (w.punkte >= w.soll)
      loeseEin(S, h, "gehalten", gespielt, `Wort gehalten! ${name} streicht deinen Namen von der Liste. Mit Bleistift.`);
    else if (w.spiele >= VERSPROCHENE_SPIELE)
      loeseEin(S, h, "gebrochen", gespielt, `Wort gebrochen: ${w.punkte} statt ${w.soll} Punkte. ${name} hat mitgezählt, mit den Fingern einer Hand.`);
  }
  if (c.board <= 0) return true;
  /* Ein Versprechen muss vor dem letzten Spieltag eingelöst sein */
  if (
    c.board < EINBESTELLT &&
    gespielt + VERSPROCHENE_SPIELE < SPIELTAGE &&
    (!h.chef || (h.chef.art === "ruhe" && gespielt >= h.chef.bis))
  ) {
    h.chef = { art: "termin", soll: verlangt(S, h) };
    h.news.push(`Gelbe Karte vom Chef: ${name} erwartet dich im Büro.`);
  }
  return false;
}

/** Der Manager antwortet auf die Einbestellung: „wort“ oder „aussitzen“. */
export function antworteDemChef(S, h, antwort) {
  if (h.chef?.art !== "termin") return;
  if (antwort === "wort") h.chef = { art: "wort", soll: h.chef.soll, spiele: 0, punkte: 0 };
  else {
    aendereStimmung(S.clubs[h.club], "board", WORT.ausgesessen, WORTGRUND.ausgesessen);
    beende(h, S.rd);
  }
}

/** Das laufende Versprechen: { soll, punkte, rest } oder null. */
export const versprechen = (h) =>
  h.chef?.art === "wort"
    ? { soll: h.chef.soll, punkte: h.chef.punkte, rest: VERSPROCHENE_SPIELE - h.chef.spiele }
    : null;
