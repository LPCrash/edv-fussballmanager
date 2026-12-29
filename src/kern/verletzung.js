/* Verletzungen heilen Woche für Woche. Wer lange fehlt, kommt außer Form zurück. */
import { MITARBEITER } from "../datenbank/index.js";
import { begrenze, waehle } from "./helfer.js";
import { aendereForm } from "./spieler.js";

/** Einbruch je nach Wochen, die jemand wirklich gefehlt hat. */
const EINBRUCH = {
  leicht: { form: -0.3, fit: -5 },
  mittel: { form: -1.5, fit: -15 },
  schwer: { form: -2.5, fit: -35 },
};
const stufe = (wochen) => (wochen < 2 ? "leicht" : wochen < 4 ? "mittel" : "schwer");

/** In so vielen Einsätzen holt sich ein Rückkehrer zusätzlich Form (`PRAXIS_FORM` in training.js). */
const PRAXIS = 3;

/** Eine Woche heilt ab. `ausfall` zählt die Wochen, die er fehlt. Liefert, ob er wieder gesund ist. */
export function heileEineWoche(p) {
  p.inj--;
  p.ausfall = (p.ausfall || 0) + 1;
  return !p.inj;
}

/** Der Spieler ist wieder gesund. `milderung` ist der Anteil des Einbruchs, den der Physio abfängt. */
export function kehreZurueck(p, milderung = 0) {
  const s = stufe(p.ausfall || 0),
    { form, fit } = EINBRUCH[s];
  delete p.ausfall;
  aendereForm(p, form * (1 - milderung));
  p.fit = begrenze(p.fit + fit * (1 - milderung), 30, 100);
  if (s === "leicht") delete p.praxis;
  else p.praxis = PRAXIS;
  return s;
}

const WIEDER_FIT = " ist wieder fit, ";

/** Lässt alle Gesunden zurückkehren. Liefert Meldungen für die Zeitung. Hat der Physio die Genesung in
    `versorgt` schon verkündet, folgt nur noch das Aber. */
export function begruesseRueckkehrer(wer = [], milderung = 0, versorgt = []) {
  return wer.flatMap((p) => {
    const s = kehreZurueck(p, milderung),
      text = waehle(MITARBEITER.rueckkehr[s]);
    if (!versorgt.some((t) => t.includes(p.n))) return p.n + WIEDER_FIT + text;
    return s === "leicht" ? [] : `${p.n} ${text}`;
  });
}
