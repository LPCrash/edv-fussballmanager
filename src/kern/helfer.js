/* Zufall, Zahlen und laufende Nummern */

/** Laufende Nummern, damit jeder Spieler eine eindeutige id hat. */
let naechsteId = 1;
export const neueId = () => naechsteId++;
export const setzeIds = (n) => {
  naechsteId = n;
};

export const zufall = Math.random;

export const zufallszahl = (a, b) => a + Math.floor(zufall() * (b - a + 1));

export const waehle = (a) => a[Math.floor(zufall() * a.length)];

export const begrenze = (v, a, b) => Math.max(a, Math.min(b, v));
