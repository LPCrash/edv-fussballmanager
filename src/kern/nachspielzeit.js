/* Nachspielzeit: Vor der Pause, nach der 90. Minute und nach der Verlängerung rechnet jeder Schiri zusammen,
   was auf seinem Platz Zeit gekostet hat. Deshalb enden die Partien eines Spieltags verschieden. */
import { begrenze, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { zusatzminute } from "./spielzeit.js";
import { ABGEZOCKT } from "./spielweise.js";

/** Minuten je Verletzung, Platzverweis, Tor und Wechsel und je Mannschaft, die am Ende Zeit schindet. */
const KOSTET = { verletzt: 0.8, rot: 0.6, tore: 0.25, wechsel: 0.1, schinden: 0.7 };

/** Die drei Abschnitte mit dem Feld in der Partie, mindestens und höchstens so vielen Minuten, dem Sockel,
    der immer dazukommt, und dem Zufall: So genau schaut keiner auf die Uhr. */
export const NACHSPIEL = {
  pause: { min: 0, max: 3, sockel: -0.2, zufall: 1.2 },
  nach: { min: 1, max: 6, sockel: 0.7, zufall: 1.4 },
  verlaengert: { min: 0, max: 2, sockel: -0.2, zufall: 1.2 },
};

/** Ab so vielen Minuten nennt der Spruch zur Nachspielzeit den Grund. */
const AUFFAELLIG = 0.75;

/** Was in der Partie bisher aufgehalten hat. */
const bisher = (m) => {
  const summe = (f) => m.s.reduce((s, x) => s + f(x), 0);
  return {
    verletzt: m.verletzte || 0,
    rot: summe((x) => x.off.filter((id) => spielerVon(x.c, id)?.red).length),
    tore: m.sc.length,
    wechsel: summe((x) => x.on.length),
  };
};

/** Legt am Ende eines Abschnitts fest, wie lange nachgespielt wird: `m.pause`, `m.nach` oder `m.verlaengert`
    in Minuten. `m.nachgrund` ist, was am meisten aufgehalten hat, sonst leer. Jeder Vorfall zählt nur in dem
    Abschnitt, in dem er passiert ist. */
export function setzeNachspielzeit(m, art = "nach") {
  /* Im Hintergrund stehen alle Tore schon fest */
  if (m.schnell) return (m[art] = 0);
  const { min, max, sockel, zufall: streuung } = NACHSPIEL[art],
    jetzt = bisher(m),
    zeit = Object.fromEntries(Object.entries(jetzt).map(([k, n]) => [k, KOSTET[k] * (n - (m.gezaehlt?.[k] || 0))]));
  m.gezaehlt = jetzt;
  zeit.schinden = KOSTET.schinden * m.s.filter((x) => x.tac.ein === ABGEZOCKT).length;
  const [grund, laenge] = Object.entries(zeit).sort((a, b) => b[1] - a[1])[0],
    alles = Object.values(zeit).reduce((a, b) => a + b, sockel + streuung * zufall());
  m[art] = begrenze(Math.round(alles), min, max);
  m.nachgrund = m[art] <= 1 ? "kurz" : laenge >= AUFFAELLIG && grund !== "wechsel" ? grund : "";
  return m[art];
}

/** Die letzte Minute eines Abschnitts dieser Partie, unendlich, solange sie nicht feststeht. */
export const schlussminute = (m, art) =>
  m[art] == null ? Infinity : art === "nach" ? 90 + m.nach : zusatzminute(art === "pause" ? 45 : 230, m[art]);
