/* Eingespieltheit: Wie gut ein Verein jedes Spielsystem beherrscht, von 0 bis 100 */
import { EINGESPIELT, FORMATIONEN } from "../datenbank/index.js";
import { begrenze, waehle, zufall, zufallszahl } from "./helfer.js";

/** So viel vom Rest bis 100 holt ein Spiel oder eine Woche Taktiktafel auf. */
const LERNEN_SPIEL = 0.04,
  LERNEN_TAFEL = 0.18;
/** Verlust pro Liga-Spieltag für jedes System, das nicht gespielt wurde. Ganz verlernt wird nichts. */
const VERLERNEN = 1.5,
  UNTERGRENZE = 20;
const SOMMERPAUSE = 15;
/** Ein Neuer kennt die Laufwege noch nicht, ein verkaufter Stammspieler nimmt sie mit. */
export const VERLUST_ZUGANG = 4,
  VERLUST_STAMM = 3;
/** Bei 50 neutral, bei 0 und 100 je 10 % schwächer oder stärker. */
const WIRKUNG = 0.002;

/** Übliche Systeme der Computervereine, das 4-4-2 am häufigsten. Mit 4-2-4 fängt keiner an. */
const UEBLICH = ["4-4-2", "4-4-2", "4-4-2", "4-3-3", "4-3-3", "3-5-2", "3-5-2", "5-3-2", "5-3-2", "4-5-1", "3-4-3", "5-4-1"];

export const stammsystem = () => waehle(UEBLICH);

/** Startwerte: Das Stammsystem sitzt, die anderen kennt man aus dem Lehrbuch. */
export const neueEingespieltheit = (stamm, wert) =>
  Object.fromEntries(Object.keys(FORMATIONEN).map((f) => [f, f === stamm ? wert : zufallszahl(25, 40)]));

export const eingespieltheit = (c, f = c.tac.f) => c.eing[f];

/** Nummer der Stufe in `eingespieltheit.json`, 0 bis 4. Genaue Werte zeigt das Spiel nicht. */
export const eingespieltstufe = (wert) => EINGESPIELT.findLastIndex((s) => wert >= s.ab);

/** Mitten im Spiel auf `f` umgestellt: Die Mannschaft nimmt die Hälfte dessen mit, was sie aus dem System vom
    Anpfiff (`c.tac.f`) kann. Zurück zum besseren System geht ohne Verlust. */
export const eingespieltImSpiel = (c, f) => Math.max(c.eing[f], (c.eing[f] + c.eing[c.tac.f]) / 2);

/** Ältere Spielstände kennen neu dazugekommene Systeme noch nicht. */
export function ergaenzeSysteme(c) {
  for (const f in FORMATIONEN) c.eing[f] ??= zufallszahl(25, 40);
}

/** Faktor auf alle Mannschaftsteile. */
export const wirkung = (wert) => 1 + (wert - 50) * WIRKUNG;

export const lerne = (c, f, anteil) => (c.eing[f] = +(c.eing[f] + (100 - c.eing[f]) * anteil).toFixed(1));

const verlerne = (c, f, v) =>
  (c.eing[f] = +begrenze(c.eing[f] - v, Math.min(UNTERGRENZE, c.eing[f]), 100).toFixed(1));

export const uebeImSpiel = (c, f, anteil = 1) => lerne(c, f, LERNEN_SPIEL * anteil);

/** Anteil jedes Systems an den gespielten Minuten. Fehlt `zeit` wie in Spielen, die vor dem Update begonnen
    haben, zählt nur das letzte. */
export function spielanteile({ zeit, tac }) {
  const alle = Object.entries(zeit || {}),
    summe = alle.reduce((s, [, n]) => s + n, 0);
  return summe ? Object.fromEntries(alle.map(([f, n]) => [f, n / summe])) : { [tac.f]: 1 };
}

export const uebeAnDerTafel = (c, f, kraft = 1) => lerne(c, f, LERNEN_TAFEL * kraft);

/** `anteile` siehe `spielanteile`. `faktor` unter 1: Ein Co-Trainer hält die anderen Systeme frisch. */
export function vergissAndere(c, anteile, faktor = 1) {
  for (const f in c.eing) if (!(anteile[f] >= 1)) verlerne(c, f, VERLERNEN * faktor * (1 - (anteile[f] || 0)));
}

export function sommerpause(c) {
  for (const f in c.eing) verlerne(c, f, SOMMERPAUSE);
}

/** Der Kader ändert sich: Alle Systeme müssen neu einstudiert werden. */
export function mischeKader(c, verlust) {
  for (const f in c.eing) verlerne(c, f, verlust);
}

export const eingespieltestes = (c) => Object.keys(c.eing).reduce((a, b) => (c.eing[b] > c.eing[a] ? b : a));

/** Computervereine spielen, was sie am besten können, und probieren selten etwas anderes. */
export const systemDesComputers = (c) =>
  zufall() < 0.1 ? stammsystem() : eingespieltestes(c);

/** Computervereine gehen an die Tafel, wenn ihr System noch wackelt. */
export const trainingDesComputers = (c, f) => (c.eing[f] < 65 && zufall() < 0.5 ? "taktik" : "ball");
