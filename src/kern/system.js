/* Spielsysteme: Charakter jedes Systems und wem es liegt */
import { FORMATIONEN, SYSTEME } from "../datenbank/index.js";

/** Faktoren auf Abwehr, Mittelfeld und Angriff. Sie sind so gewählt, dass zwei gleich gute Mannschaften mit jedem
    System im Schnitt gleich viele Punkte holen (`node werkzeug/balance.js --taktik`). Wie viele Spieler in einem
    Mannschaftsteil stehen, steckt hier drin; die Spieler selbst zählen in `mannschaftswerte` als Durchschnitt. */
const CHARAKTER = {
  "4-4-2": { hinten: 1, mitte: 1, vorn: 1 },
  "4-3-3": { hinten: 0.8, mitte: 0.97, vorn: 1.15 },
  "3-5-2": { hinten: 0.79, mitte: 1.12, vorn: 0.985 },
  "5-3-2": { hinten: 1.25, mitte: 0.97, vorn: 0.92 },
  "4-5-1": { hinten: 1.05, mitte: 1.1, vorn: 0.876 },
  "3-4-3": { hinten: 0.68, mitte: 1, vorn: 1.2 },
  "5-4-1": { hinten: 1.35, mitte: 1.02, vorn: 0.832 },
  "4-2-4": { hinten: 0.73, mitte: 0.9, vorn: 1.3 },
};
/** Bonus auf alle Mannschaftsteile, wenn das eigene System das des Gegners schlägt. */
const LIEGT = 0.04;

export const charakter = (f) => CHARAKTER[f];

export const systemwirkung = (x, y) => (y && SYSTEME[x.tac.f].schlaegt.includes(y.tac.f) ? 1 + LIEGT : 1);

/** Diese Systeme liegen `f` nicht. */
export const schlecht = (f) => Object.keys(FORMATIONEN).filter((k) => SYSTEME[k].schlaegt.includes(f));
