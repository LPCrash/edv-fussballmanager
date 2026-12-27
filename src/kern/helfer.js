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

/** Neue Liste mit denselben Einträgen in zufälliger Reihenfolge. */
export function mische(a) {
  const l = [...a];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

export const begrenze = (v, a, b) => Math.max(a, Math.min(b, v));
