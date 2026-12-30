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

/** Plätze im Stadion dieser Partie. */
const plaetze = (m) => (m.neutral ? FINALE : m.s[0].c.cap);

/* Gezählt wird in Hundertern */
const ausverkauft = (zu, cap) => zu > cap - 100;

/** Auslastung in ganzen Prozent. 100 steht nur da, wenn wirklich ausverkauft ist. */
const auslastung = (zu, cap) => (ausverkauft(zu, cap) ? 100 : Math.min(99, Math.round((zu / cap) * 100)));

/** „24.300 (81 %)“, das Prozentzeichen rutscht nicht allein in die nächste Zeile. */
export const besuchstext = (zu, cap) => `${zu.toLocaleString("de")} (${auslastung(zu, cap)}\u00a0%)`;

/** Für die Kopfzeile während des Spiels. „Zus.“ statt „Zuschauer“, damit es auf dem Handy neben
    „1. Liga, 12. Spieltag“ in eine Zeile passt. */
export const kopfzuschauer = (m) => besuchstext(m.zu, plaetze(m)).replace(" ", " Zus. ");

/** Unter diesem Namen steht eine Partie in `S.besuch`. Jede Paarung mit diesem Heimrecht gibt es je
    Wettbewerb und Saison nur einmal. */
export const besuchsname = (wb, h, a) => `${wb}.${h}.${a}`;

/** Merkt sich nach dem Abpfiff Zuschauer und Plätze für die Saisonspiele. Die Plätze gehören dazu, weil
    später angebaut werden kann. */
export function merkeBesuch(S, m) {
  if (m.zu) (S.besuch ??= {})[besuchsname(m.wb, m.s[0].ci, m.s[1].ci)] = [m.zu, plaetze(m)];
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
  if (ausverkauft(m.zu, c.cap)) return "voll";
  if (voll >= GUT) return fanstufe(c) <= 1 ? "gutmies" : "gut";
  return voll >= MAU ? "mau" : "leer";
}

/** Die Zeile vor dem Anpfiff: Zahl und Spruch. */
export const zuschauerspruch = (m) => `${zuschauertext(m)}. ${waehleFrisch(ZUSCHAUER[lage(m)])}`;
