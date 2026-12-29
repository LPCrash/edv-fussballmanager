/* Zuschauer: Die Zahl steht schon vor dem Anpfiff fest (`m.zu`) und wird nach dem Spiel genau so abgerechnet.
   Sprüche dazu stehen in `zuschauer.json`. */
import { ZUSCHAUER } from "../datenbank/index.js";
import { PUBLIKUM } from "./eigenschaften.js";
import { andrangsfaktor, fanstufe } from "./fans.js";
import { begrenze } from "./helfer.js";
import { berechneTabelle, ligadaten, ligaVon } from "./liga.js";
import { grad, spielerVon } from "./spieler.js";
import { waehleFrisch } from "./spieltexte.js";

/** Das Finale auf neutralem Platz ist immer ausverkauft, abgerechnet wird dort ein fester Anteil. */
const FINALE = 70000;

const anzahl = (c, andrang) =>
  Math.min(c.cap, Math.round((c.cap * begrenze(andrang * andrangsfaktor(c), 0.06, 1)) / 100) * 100);

/** Ligaspiel: Es zählen Tabellenplatz und Laune vor dem Spiel, der Kartenpreis und ein Fliegenfänger im
    Tor der Heimelf. */
export function ligazuschauer(S, m) {
  const { c, ci, xi } = m.s[0],
    platz = berechneTabelle(S, ligaVon(S, ci), S.rd).findIndex((z) => z.i === ci) + 1,
    show = Math.max(0, ...xi.map((id) => spielerVon(c, id)).filter((p) => p?.t === "fliege").map(grad));
  return anzahl(
    c,
    (0.35 + c.fan / 140 + (19 - platz) / 60 + PUBLIKUM.andrang * show) * ligadaten(m.wb).nachfrage -
      (c.price - 14) * 0.036,
  );
}

/** Pokalspiel: Mit jeder Runde (ab 0) kommen mehr. */
export function pokalzuschauer(m, runde) {
  if (m.neutral) return FINALE;
  const { c } = m.s[0];
  return anzahl(c, 0.5 + c.fan / 160 + runde * 0.05 - (c.price - 16) * 0.03);
}

export const zuschauertext = (m) => `${m.zu.toLocaleString("de")} Zuschauer`;

/** Ab dieser Auslastung ist es gut besucht, darunter mau und schließlich fast leer. */
const GUT = 0.6,
  MAU = 0.3;

function lage(m) {
  const { c } = m.s[0],
    voll = m.zu / c.cap;
  if (m.neutral) return "finale";
  if (m.dorf) return "dorf";
  /* Gezählt wird in Hundertern */
  if (m.zu > c.cap - 100) return "voll";
  if (voll >= GUT) return fanstufe(c) <= 1 ? "gutmies" : "gut";
  return voll >= MAU ? "mau" : "leer";
}

/** Die Zeile vor dem Anpfiff: Zahl und Spruch. */
export const zuschauerspruch = (m) => `${zuschauertext(m)}. ${waehleFrisch(ZUSCHAUER[lage(m)])}`;
