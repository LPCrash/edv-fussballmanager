/* Zustand der Sitzung und Spielstand im Browser */

import { raeumeArchiv } from "../kern/archiv.js";
import { aktualisiereSpielstand } from "../kern/liga.js";
import { entpackePartie, packePartie } from "../kern/unterbrechung.js";

/** Alles, was sich während der Sitzung ändert. Gespeichert werden `spiel` und die laufende
    `partie`. */
export const zustand = {
  spiel: null,
  partie: null,
  /** Spruch der Rückfrage vor dem Abpfiff, null wenn sie zu ist */
  abpfifffrage: null,
  reiter: "buero",
  /** Unterreiter darin, null für den, mit dem der Bereich beginnt, siehe `BEREICHE` in anzeige.js */
  unterreiter: null,
  /** Gewählte Tabelle: Liga, Pokal oder "spiele", null für die Startansicht */
  wettbewerb: null,
  /** Gewählte Saison, null für die laufende */
  saison: null,
  /** Gewählter Spieltag, null für den letzten gespielten */
  spieltag: null,
  /** Reiter einer Liga: "tabelle", "spieltag" oder "tore" */
  tabellenteil: "tabelle",
  /** Reiter „Spiele“: Nummer des Managers, null für den, der gerade dran ist */
  spielplan: null,
  /** Aufgeklapptes Spiel dort, null wenn alles zu ist */
  spieldetails: null,
  /** Aufgeklappte Erklärung: true oder ihr Thema, wenn es auf der Seite mehrere gibt, siehe `hilfeknopf` */
  hilfe: false,
  /** Von Hand auf- und zugeklappte Pokalrunden */
  runden: {},
  markiert: null,
  /** Aufgeklappte Schützenwahl: { art, nr }, null wenn alles zu ist */
  standard: null,
  /** Aufgeklappter Platz im Einzeltraining: { nr, id }, `id` erst, wenn ein Spieler gewählt ist */
  einzel: null,
  /** Aufgeklappter Mitarbeiterposten im Büro */
  posten: null,
  /** Aufgeklappte Zeile unter „Stimmung“: "vorstand" oder "fans" */
  laune: null,
  /** Trophäenschrank im Büro aufgeklappt */
  schrank: false,
  /** Namen der Müden, Verletzten und Formschwachen unter „Training“ sichtbar */
  befinden: false,
  /** Transfermarkt: Teil, Position, aufgeklappte Zeile, Betrag in Arbeit, Rückmeldung */
  markt: null,
  /** Laufende Pokalauslosung, siehe auslosung.js */
  los: null,
  bereit: false,
  einrichtung: { stand: "", n: 1, names: ["", "", "", ""], cl: [12, 13, 14, 15], farben: [0, 1, 2, 3] },
  /** Unten am Spieltag: "ticker", "konferenz", "tabelle" oder "statistik" */
  nebenan: "ticker",
  hinweis: "",
  /** Inhalt der Speicherplätze: Spielstand, null für einen freien Platz oder UNLESBAR */
  gespeichert: [],
  /** Nummer des Speicherplatzes, auf dem gerade gespielt wird */
  platz: 0,
  /** Startseite: Spielstand, der gerade umbenannt oder gelöscht wird: { art, platz, name } */
  umbau: null,
  /** Startseite: Ergebnis des letzten Herunterladens: { platz, text } */
  ausgabe: null,
  /** Der Browser konnte zuletzt nicht speichern */
  ungesichert: false,
};

/** Öffnet einen Hauptreiter, mit `unter` einen bestimmten Unterreiter darin. */
export function zeigeBereich(reiter, unter = null) {
  Object.assign(zustand, { reiter, unterreiter: unter });
}

/** Der Transfermarkt beginnt mit zugeklappten Zeilen. */
export function neueMarktseite(teil = "kaufen") {
  zustand.markt = { teil, pos: "", kollege: null, offen: null, sicher: null, gegen: null, betrag: 0, text: null };
}
neueMarktseite();

/** Die Tabellenseite beginnt wieder von vorn in der laufenden Saison: im Büro bei den Saisonspielen, nach
    dem Spieltag bei der eigenen Liga oder dem gespielten Pokal. */
export function ordneTabellenseite() {
  Object.assign(zustand, {
    wettbewerb: null,
    saison: null,
    spieltag: null,
    tabellenteil: "tabelle",
    spielplan: null,
    spieldetails: null,
    hilfe: false,
    runden: {},
  });
}

/** Nicht ändern, sonst findet das Spiel alte Spielstände nicht mehr. Auf dem ersten Platz lag bis
    Version 0.2.4 der einzige Spielstand. */
export const SPEICHERNAMEN = ["anstoss1530", "anstoss1530-2", "anstoss1530-3"];

/** Länge des Namens eines Spielstands. */
export const NAME_MAX = 24;

/** Name des Spielstands; ältere haben keinen und heißen nach ihren Managern. */
export const standname = (S) => S.name || S.hum.map((h) => h.n).join(", ");

/** Der Spielstand zum Speichern, mit dem laufenden Spiel. */
export const fuerSpeicher = (S = zustand.spiel) =>
  S && S === zustand.spiel && zustand.partie ? { ...S, live: packePartie(S, zustand.partie) } : S;

/** Übernimmt einen Spielstand. Ein unterbrochenes Spiel geht weiter, sobald der Manager es will. */
export function setzeSpiel(S) {
  const P = entpackePartie(S);
  zustand.spiel = S;
  zustand.partie = P;
  if (!P || P.end) return;
  P.pause = true;
  /* Halbzeit, Verletzung oder Schützenwahl haben schon ihren eigenen Hinweis */
  if (!P.bench) P.note ||= "Das Spiel war unterbrochen. Der Schiri hat so lange auf den Ball aufgepasst.";
}

/** Steht für einen belegten Platz, dessen Inhalt sich nicht lesen lässt. Er zählt nie als frei, denn vielleicht kann
    ihn eine spätere Version wieder lesen. */
export const UNLESBAR = { unlesbar: true };

function lies(text) {
  try {
    const S = aktualisiereSpielstand(JSON.parse(text));
    /* Das Mindeste, was die Startseite braucht */
    return S.hum.length && S.hum.every((h) => S.clubs[h.club].s) && S.season ? S : UNLESBAR;
  } catch {
    return UNLESBAR;
  }
}

export const speicher = {
  /** Spielstand auf einem Platz, null für einen freien oder UNLESBAR. */
  get(platz = zustand.platz) {
    let text;
    try {
      text = localStorage.getItem(SPEICHERNAMEN[platz]);
    } catch {}
    return text == null ? null : lies(text);
  },
  /** Ist der Speicher des Browsers voll, weicht das Älteste aus dem Archiv, siehe `raeumeArchiv`. */
  set(S = zustand.spiel, platz = zustand.platz) {
    for (;;)
      try {
        localStorage.setItem(SPEICHERNAMEN[platz], JSON.stringify(fuerSpeicher(S)));
        zustand.ungesichert = false;
        return;
      } catch (e) {
        zustand.ungesichert = true;
        if (e?.name !== "QuotaExceededError" || !raeumeArchiv(S)) return;
      }
  },
  loesche(platz) {
    try {
      localStorage.removeItem(SPEICHERNAMEN[platz]);
    } catch {}
  },
  /** Liest alle Plätze für die Startseite. */
  liesAlle() {
    zustand.gespeichert = SPEICHERNAMEN.map((_, i) => speicher.get(i));
  },
};

export const aktuellerManager = () => zustand.spiel.hum[zustand.spiel.turn];

export const aktuellerVerein = () => zustand.spiel.clubs[aktuellerManager().club];
