/* Zustand der Sitzung und Spielstand im Browser */

import { aktualisiereSpielstand } from "../kern/liga.js";

/** Alles, was sich während der Sitzung ändert. Gespeichert wird nur `spiel`. */
export const zustand = {
  spiel: null,
  partie: null,
  reiter: "buero",
  /** Gewählte Tabelle: Liga oder Pokal, null für die eigene Liga */
  wettbewerb: null,
  /** Reiter einer Liga: "tabelle", "vor", "spieltag" oder "tore" */
  tabellenteil: "tabelle",
  /** Erklärung zur Tabelle oder zur Aufstellung sichtbar */
  hilfe: false,
  /** Von Hand auf- und zugeklappte Pokalrunden */
  runden: {},
  markiert: null,
  /** Aufgeklappter Mitarbeiterposten im Büro */
  posten: null,
  /** Transfermarkt: Teil, Position, aufgeklappte Zeile, Betrag in Arbeit, Rückmeldung */
  markt: null,
  bereit: false,
  einrichtung: { n: 1, names: ["", "", "", ""], cl: [12, 13, 14, 15] },
  hinweis: "",
  gespeichert: null,
};

/** Der Transfermarkt beginnt mit zugeklappten Zeilen. */
export function neueMarktseite(teil = "kaufen") {
  zustand.markt = { teil, pos: "", kollege: null, offen: null, sicher: null, gegen: null, betrag: 0, text: null };
}
neueMarktseite();

/** Die Tabellenseite beginnt wieder bei der eigenen Liga. */
export function ordneTabellenseite() {
  Object.assign(zustand, { wettbewerb: null, tabellenteil: "tabelle", hilfe: false, runden: {} });
}

/** Nicht ändern, sonst findet das Spiel alte Spielstände nicht mehr. */
export const SPEICHERNAME = "anstoss1530";

export const speicher = {
  get() {
    try {
      return aktualisiereSpielstand(JSON.parse(localStorage.getItem(SPEICHERNAME)));
    } catch {
      return null;
    }
  },
  set() {
    try {
      localStorage.setItem(SPEICHERNAME, JSON.stringify(zustand.spiel));
    } catch {}
  },
};

export const aktuellerManager = () => zustand.spiel.hum[zustand.spiel.turn];

export const aktuellerVerein = () => zustand.spiel.clubs[aktuellerManager().club];
