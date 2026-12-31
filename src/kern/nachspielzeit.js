/* Nachspielzeit: Vor der Pause, nach der 90. Minute und nach der Verlängerung rechnet jeder Schiri zusammen,
   was auf seinem Platz Zeit gekostet hat. Deshalb enden die Partien eines Spieltags verschieden. */
import { begrenze, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { schnelleTore, spieleMinute } from "./spielberechnung.js";
import { VERLAENGERUNG, zusatzminute } from "./spielzeit.js";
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

/** Partien im Hintergrund kennen nur Tore. Was sonst aufhält, kostet im Schnitt so viele Minuten. */
const UNGESEHEN = { pause: 0.4, nach: 1, verlaengert: 0.4 };

/** Ab so vielen Minuten nennt der Spruch zur Nachspielzeit den Grund. */
const AUFFAELLIG = 0.75;

/** Die `n`-te Minute der Nachspielzeit eines Abschnitts. */
const nachspielminute = (art, n) => (art === "nach" ? 90 + n : zusatzminute(art === "pause" ? 45 : VERLAENGERUNG[1], n));

/** Was in der Partie bisher aufgehalten hat. */
const bisher = (m) => {
  if (m.schnell) return { tore: m.g[0] + m.g[1] };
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
  const { min, max, sockel, zufall: streuung } = NACHSPIEL[art],
    jetzt = bisher(m),
    zeit = Object.fromEntries(Object.entries(jetzt).map(([k, n]) => [k, KOSTET[k] * (n - (m.gezaehlt?.[k] || 0))]));
  m.gezaehlt = jetzt;
  zeit.schinden = m.schnell ? 2 * UNGESEHEN[art] * zufall() : KOSTET.schinden * m.s.filter((x) => x.tac.ein === ABGEZOCKT).length;
  const [grund, laenge] = Object.entries(zeit).sort((a, b) => b[1] - a[1])[0],
    alles = Object.values(zeit).reduce((a, b) => a + b, sockel + streuung * zufall());
  m[art] = begrenze(Math.round(alles), min, max);
  /* Im Hintergrund stehen die Tore vorher fest, auch die der Nachspielzeit */
  if (m.schnell)
    m.tore.push(...schnelleTore(m.s[0].c, m.s[1].c, m.neutral, 1, m[art]).map(([n, i]) => [nachspielminute(art, n), i]));
  m.nachgrund = m[art] <= 1 ? "kurz" : laenge >= AUFFAELLIG && grund !== "wechsel" ? grund : "";
  return m[art];
}

/** Die letzte Minute eines Abschnitts dieser Partie, unendlich, solange sie nicht feststeht. */
export const schlussminute = (m, art) =>
  m[art] == null ? Infinity : nachspielminute(art, m[art]);

/** Spielt die Nachspielzeit von Partien, bei denen niemand zuschaut. */
export function spieleNach(S, d, art) {
  for (const m of d) {
    if (m.aus) continue;
    const n = setzeNachspielzeit(m, art);
    for (let i = 1; i <= n; i++) spieleMinute(S, m, nachspielminute(art, i));
  }
}
