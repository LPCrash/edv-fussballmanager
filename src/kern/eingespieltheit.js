/* Eingespieltheit: Wie gut ein Verein jedes Spielsystem beherrscht, von 0 bis 100 */
import { FORMATIONEN } from "../datenbank/index.js";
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

/** Übliche Systeme der Computervereine, 4-4-2 doppelt so häufig. */
const UEBLICH = ["4-4-2", "4-4-2", "4-3-3", "3-5-2", "5-3-2"];

export const stammsystem = () => waehle(UEBLICH);

/** Startwerte: Das Stammsystem sitzt, die anderen kennt man aus dem Lehrbuch. */
export const neueEingespieltheit = (stamm, wert) =>
  Object.fromEntries(Object.keys(FORMATIONEN).map((f) => [f, f === stamm ? wert : zufallszahl(25, 40)]));

export const eingespieltheit = (c, f = c.tac.f) => c.eing[f];

/** Faktor auf alle Mannschaftsteile. */
export const wirkung = (wert) => 1 + (wert - 50) * WIRKUNG;

export const lerne = (c, f, anteil) => (c.eing[f] = +(c.eing[f] + (100 - c.eing[f]) * anteil).toFixed(1));

const verlerne = (c, f, v) =>
  (c.eing[f] = +begrenze(c.eing[f] - v, Math.min(UNTERGRENZE, c.eing[f]), 100).toFixed(1));

export const uebeImSpiel = (c, f) => lerne(c, f, LERNEN_SPIEL);

export const uebeAnDerTafel = (c, f, kraft = 1) => lerne(c, f, LERNEN_TAFEL * kraft);

/** `faktor` unter 1: Ein Co-Trainer hält die anderen Systeme frisch. */
export function vergissAndere(c, gespielt, faktor = 1) {
  for (const f in c.eing) if (f !== gespielt) verlerne(c, f, VERLERNEN * faktor);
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
