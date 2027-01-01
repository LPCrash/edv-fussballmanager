/* Einstudierte Standards: `c.einst` (0 bis 100) sagt, wie gut Ecken, Freistöße und Elfmeter einer Managermannschaft
   sitzen. Anders als der Schub einer Trainingswoche bleibt das, lässt ohne Übung aber langsam nach. Computervereine
   haben den Wert nicht und gelten als durchschnittlich. */
import { begrenze } from "./helfer.js";

const MITTE = 50,
  /** Womit ein Manager anfängt. */
  START = 45,
  /** So viel vom Rest bis 100 bringt eine Woche, so viel geht ohne Übung verloren, und weniger wird es nie. */
  LERNEN = 0.18,
  VERGESSEN = 1,
  UNTERGRENZE = 35,
  SOMMER = 10;
/** Wirkung je Punkt über oder unter der Mitte: eigene Standards, die des Gegners, Elfmeter. */
const ANGRIFF = 0.004,
  ABWEHR = 0.002,
  ELFMETER = 0.0008;

export const einstudiert = (c) => c.einst ?? MITTE;

const setze = (c, v) => (c.einst = +begrenze(v, UNTERGRENZE, 100).toFixed(1));

/** Eine Trainingswoche: `kraft` über 0, wenn Standards dran waren. */
export function uebeStandards(c, kraft) {
  const v = c.einst ?? START;
  setze(c, kraft ? v + (100 - v) * LERNEN * kraft : v - VERGESSEN);
}

export const aendereEinstudiert = (c, v) => setze(c, (c.einst ?? START) + v);

export const vergissImSommer = (c) => c.einst != null && setze(c, c.einst - SOMMER);

/** Faktor auf Treffer der Mannschaft von `c` nach Standards gegen `gegner`. */
export const standardwirkung = (c, gegner) => (1 + (einstudiert(c) - MITTE) * ANGRIFF) * (1 - (einstudiert(gegner) - MITTE) * ABWEHR);

/** Zuschlag auf die Trefferquote vom Punkt. */
export const elfmeterwirkung = (c) => (einstudiert(c) - MITTE) * ELFMETER;
