/* Kader: Marktwert, Grenzen für Größe und Positionen, Vereinswechsel eines Spielers */
import { besteElf } from "./aufstellung.js";
import { begrenze, neueId, setzeIds, zufall, zufallszahl } from "./helfer.js";
import { istUrgestein, nachname, neuerSpieler } from "./spieler.js";

/** Grenzen für Manager. Computervereine bleiben immer bei ihren 18 Spielern. */
export const KADER_MIN = 16,
  KADER_MAX = 24;
export const JE_POSITION = { T: [2, 3], A: [5, 9], M: [5, 9], S: [3, 7] };
const COMPUTERKADER = { T: 2, A: 6, M: 6, S: 4 };

/** Marktwert in Tausend Mark: Ein 5er kostet im besten Alter 350 T, jeder Punkt mehr gut das Doppelte. */
const WERT = 350,
  WERT_JE_PUNKT = 0.86;
/** Faktor nach Alter: Talente kosten Aufschlag, ab 30 geht es bergab. */
const ALTER = { 18: 1.5, 21: 1.35, 24: 1.1, 27: 1, 29: 0.85, 31: 0.6, 33: 0.32, 35: 0.12 };
const EIGENSCHAFT = {
  glas: 0.95,
  chef: 1.1,
  frei: 1.1,
  flanke: 1.1,
  kil: 1.05,
  raum: 1.05,
  katze: 1.05,
  wurf: 1.05,
  joker: 1.05,
  kopf: 1.05,
  abr: 1.05,
  ohr: 1.05,
  zauber: 1.1,
  knips: 1.1,
  eis: 1.05,
  turbo: 1.05,
  all: 1.05,
};

function altersfaktor(age) {
  const stufen = Object.keys(ALTER).map(Number);
  if (age <= stufen[0]) return ALTER[stufen[0]];
  const k = stufen.findIndex((x) => x >= age);
  if (k < 0) return ALTER[stufen.at(-1)];
  const [a, b] = [stufen[k - 1], stufen[k]];
  return ALTER[a] + ((ALTER[b] - ALTER[a]) * (age - a)) / (b - a);
}

/** Runde Beträge, wie sie auf Schecks stehen. */
export function rundeBetrag(v) {
  const stufe = v < 200 ? 5 : v < 1000 ? 10 : 50;
  return Math.max(5, Math.round(v / stufe) * stufe);
}

export const marktwert = (p) =>
  rundeBetrag(
    WERT *
      Math.exp(WERT_JE_PUNKT * (p.s - 5)) *
      altersfaktor(p.age) *
      (EIGENSCHAFT[p.t] || 1) *
      (p.inj > 2 ? 0.7 : 1),
  );

export const anzahl = (c, pos) => c.pl.filter((p) => p.pos === pos).length;

export const kenntNamen = (c, p, ausser) =>
  c.pl.some((q) => q !== ausser && q !== p && nachname(q) === nachname(p));

/** Warum ein Spieler nicht gehen kann, sonst "". */
export function abgangVerboten(c, p) {
  if (c.pl.length <= KADER_MIN) return `Unter ${KADER_MIN} Spieler darf der Kader nicht schrumpfen.`;
  if (anzahl(c, p.pos) <= JE_POSITION[p.pos][0])
    return `Mindestens ${JE_POSITION[p.pos][0]} Spieler brauchst du auf dieser Position.`;
  return "";
}

/** Warum ein Spieler nicht kommen kann, sonst "". */
export function zugangVerboten(c, p) {
  if (c.pl.length >= KADER_MAX) return `Der Kader ist voll. Mehr als ${KADER_MAX} Spinde gibt es nicht.`;
  if (anzahl(c, p.pos) >= JE_POSITION[p.pos][1])
    return `Mehr als ${JE_POSITION[p.pos][1]} Spieler auf dieser Position treten sich auf die Füße.`;
  if (kenntNamen(c, p)) return "Zwei mit demselben Nachnamen? Der Trikotdrucker streikt.";
  return "";
}

/** Nummern gelten im ganzen Spiel, auch nach dem Laden eines Spielstands. */
export const frischeIds = (S) =>
  setzeIds(S.clubs.reduce((m, c) => c.pl.reduce((x, p) => Math.max(x, p.id), m), 0) + 1);

/** Nimmt einen Spieler aus dem Kader. */
export function entferne(c, p) {
  c.pl = c.pl.filter((q) => q !== p);
  c.xi = c.xi.map((id) => (id === p.id ? null : id));
}

/** Nimmt einen Spieler in den Kader auf, mit neuer Nummer und ohne Altlasten. Ein Vereinsurgestein ist
    er beim neuen Verein nicht mehr. */
export function nimmAuf(c, p) {
  delete p.vk;
  delete p.nu;
  if (istUrgestein(p)) p.t = "";
  p.id = neueId();
  c.pl.push(p);
}

/** Ein Computerverein ersetzt einen Abgang durch jemanden von auswärts, etwas schwächer. */
export function besorgeErsatz(c, p) {
  const neu = neuerSpieler(p.pos, 5, zufallszahl(21, 29), undefined, c.pl, c.base);
  neu.s = +begrenze(p.s - 0.2 - zufall() * 0.7, 1.5, 9.9).toFixed(1);
  c.pl.push(neu);
  c.xi = besteElf(c);
}

export const schwaechster = (c, pos) =>
  c.pl.filter((p) => p.pos === pos).reduce((a, b) => (b.s < a.s ? b : a));

/** Nach einem Managerwechsel hat ein Computerverein wieder die übliche Mischung. */
export function ordneKader(c) {
  for (const [pos, n] of Object.entries(COMPUTERKADER)) {
    while (anzahl(c, pos) > n) entferne(c, schwaechster(c, pos));
    while (anzahl(c, pos) < n) c.pl.push(neuerSpieler(pos, c.base - 0.5, 0, undefined, c.pl, c.base));
  }
  for (const p of c.pl) {
    delete p.vk;
    delete p.seit;
    delete p.lehre;
  }
  c.xi = besteElf(c);
}
