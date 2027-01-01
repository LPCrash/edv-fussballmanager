/* Zufall, Zahlen und laufende Nummern */

/** Laufende Nummern, damit jeder Spieler eine eindeutige id hat. */
let naechsteId = 1;
export const neueId = () => naechsteId++;
export const setzeIds = (n) => {
  naechsteId = n;
};

/** Ab hier sind alle Nummern frei. Zählt nie zurück, sonst bekämen zwei Spieler dieselbe. */
export const sichereIds = (n) => {
  naechsteId = Math.max(naechsteId, n);
};

export const zufall = Math.random;

export const zufallszahl = (a, b) => a + Math.floor(zufall() * (b - a + 1));

export const waehle = (a) => a[Math.floor(zufall() * a.length)];

/** Wählt einen Schlüssel; der Wert ist sein Gewicht. */
export function waehleNachGewicht(gewichte) {
  const alle = Object.entries(gewichte);
  let x = zufall() * alle.reduce((s, [, g]) => s + g, 0);
  return (alle.find(([, g]) => (x -= g) < 0) ?? alle.at(-1))[0];
}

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

/** Stufe eines Werts: so viele der aufsteigenden `grenzen` hat er erreicht. */
export const stufeVon = (v, grenzen) => grenzen.filter((g) => v >= g).length;
