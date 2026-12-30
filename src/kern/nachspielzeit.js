/* Nachspielzeit: Jeder Schiri rechnet nach der 90. Minute zusammen, was auf seinem Platz Zeit gekostet hat.
   Deshalb enden die Partien eines Spieltags verschieden. */
import { begrenze, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { ABGEZOCKT } from "./spielweise.js";

/** Minuten je Verletzung, Platzverweis, Tor und Wechsel und je Mannschaft, die am Ende Zeit schindet. */
const KOSTET = { verletzt: 0.8, rot: 0.6, tore: 0.25, wechsel: 0.1, schinden: 0.8 };
/** Was immer dazukommt, dazu der Zufall: So genau schaut keiner auf die Uhr. */
const SOCKEL = 0.4,
  ZUFALL = 1.4;
export const NACHSPIEL_MAX = 6;

/** Ab so vielen Minuten nennt der Spruch zur Nachspielzeit den Grund. */
const AUFFAELLIG = 0.75;

/** Legt nach Minute 90 fest, wie lange nachgespielt wird: `m.nach` in Minuten und `m.nachgrund`, was am
    meisten aufgehalten hat, sonst leer. Tore und Wechsel zählen aus der zweiten Halbzeit. */
export function setzeNachspielzeit(m) {
  /* Im Hintergrund fallen nach Minute 90 keine Tore mehr */
  if (m.schnell) return (m.nach = 0);
  const summe = (f) => m.s.reduce((s, x) => s + f(x), 0),
    zeit = {
      verletzt: KOSTET.verletzt * (m.verletzte || 0),
      rot: KOSTET.rot * summe((x) => x.off.filter((id) => spielerVon(x.c, id)?.red).length),
      tore: KOSTET.tore * m.sc.filter(([min]) => min > 45).length,
      wechsel: KOSTET.wechsel * summe((x) => x.on.length),
      schinden: KOSTET.schinden * summe((x) => +(x.tac.ein === ABGEZOCKT)),
    },
    [grund, laenge] = Object.entries(zeit).sort((a, b) => b[1] - a[1])[0],
    alles = Object.values(zeit).reduce((a, b) => a + b, SOCKEL + ZUFALL * zufall());
  m.nach = begrenze(Math.round(alles), 1, NACHSPIEL_MAX);
  m.nachgrund = m.nach === 1 ? "kurz" : laenge >= AUFFAELLIG && grund !== "wechsel" ? grund : "";
  return m.nach;
}

/** Ist die reguläre Spielzeit dieser Partie in Minute `min` schon vorbei? */
export const istAbgepfiffen = (m, min) => m.nach != null && min > 90 + m.nach;
