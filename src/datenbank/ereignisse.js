/* Ereignisse im Büro. {p} wird durch einen zufälligen Spieler ersetzt.
   Spielstände merken sich die Nummer des Ereignisses: neue nur am Ende anfügen. */
import { aendereAlle, aendereStimmung } from "../kern/verein.js";
import { aendereForm } from "../kern/spieler.js";
import { zufall } from "../kern/helfer.js";

export const EREIGNISSE = [
  {
    text: "{p} verlangt goldene Schuhe. Die alten seien „farblich nicht mehr vermittelbar“.",
    antworten: [
      {
        knopf: "Kaufen (40)",
        folge: (c, p) => {
          c.cash -= 40;
          aendereForm(p, 2);
        },
        ergebnis: "{p} glänzt im Training. Wörtlich.",
      },
      {
        knopf: "Schuhcreme anbieten",
        folge: (c, p) => aendereForm(p, -2),
        ergebnis: "{p} schmollt und grüßt nur noch den Zeugwart.",
      },
    ],
  },
  {
    text: "Der Bratwurstlieferant ist pleite. Am Samstag kommen Zuschauer, und zwar hungrige.",
    antworten: [
      {
        knopf: "Eilwurst ordern (25)",
        folge: (c) => {
          c.cash -= 25;
          aendereStimmung(c, "fan", 5);
        },
        ergebnis: "Die Kurve singt ein Lied über die Wurst.",
      },
      {
        knopf: "Es gibt Rohkost",
        folge: (c) => aendereStimmung(c, "fan", -7),
        ergebnis: "Es fliegen Radieschen.",
      },
    ],
  },
  {
    text: "Ein Möbelhaus will die Mannschaft einen ganzen Tag auf Sofas fotografieren.",
    antworten: [
      {
        knopf: "Zusagen (+60)",
        folge: (c) => {
          c.cash += 60;
          aendereAlle(c, "fit", -5);
        },
        ergebnis: "Drei Spieler sind erst nach Ladenschluss aufgewacht.",
      },
      {
        knopf: "Absagen",
        folge: (c) => aendereStimmung(c, "board", -2),
        ergebnis: "Der Schatzmeister weint leise.",
      },
    ],
  },
  {
    text: "{p} wurde um 3 Uhr nachts auf einem Schützenfest gesehen. Auf der Bühne. Mit Tuba.",
    antworten: [
      {
        knopf: "Geldstrafe (+15)",
        folge: (c, p) => {
          c.cash += 15;
          aendereForm(p, -1);
        },
        ergebnis: "{p} zahlt. In Münzen.",
      },
      {
        knopf: "Nach dem Lied fragen",
        folge: (c, p) => {
          aendereForm(p, 2);
          aendereStimmung(c, "board", -4);
        },
        ergebnis: "{p} blüht auf. Der Vorstand hasst Tuba.",
      },
    ],
  },
  {
    text: "Das Maskottchen, eine Ziege, hat den halben Elfmeterpunkt gefressen.",
    antworten: [
      {
        knopf: "Rasen flicken (15)",
        folge: (c) => {
          c.cash -= 15;
          aendereStimmung(c, "fan", 5);
        },
        ergebnis: "Die Ziege bleibt. Die Fans sind selig.",
      },
      {
        knopf: "Ziege beurlauben",
        folge: (c) => aendereStimmung(c, "fan", -6),
        ergebnis: "Transparent in der Kurve: „Trainer raus, Ziege rein“.",
      },
    ],
  },
  {
    text: "Ein Fernsehteam möchte in die Kabine. Mit Scheinwerfern. Und einem Clown.",
    antworten: [
      {
        knopf: "Rein damit (+50)",
        folge: (c) => {
          c.cash += 50;
          aendereAlle(c, "form", -0.5);
        },
        ergebnis: "Die Quote stimmt, die Konzentration nicht.",
      },
      {
        knopf: "Tür zu",
        folge: (c) => aendereAlle(c, "form", 0.3),
        ergebnis: "Endlich Ruhe. Die Mannschaft dankt es.",
      },
    ],
  },
  {
    text: "Der Neffe des Präsidenten sei „ein kommender Weltstar“. Er ist 41.",
    antworten: [
      {
        knopf: "Probetraining",
        folge: (c) => {
          aendereStimmung(c, "board", 7);
          aendereAlle(c, "form", -0.4);
        },
        ergebnis: "Er traf einmal. Den Zeugwart.",
      },
      {
        knopf: "Freundlich ablehnen",
        folge: (c) => aendereStimmung(c, "board", -6),
        ergebnis: "Der Präsident nennt dich jetzt „Herr Dings“.",
      },
    ],
  },
  {
    text: "Eine Wahrsagerin bietet an, die Mannschaft auszupendeln.",
    antworten: [
      {
        knopf: "Pendeln lassen (5)",
        folge: (c) => {
          c.cash -= 5;
          aendereAlle(c, "form", zufall() < 0.5 ? 1 : -0.7);
        },
        ergebnis: "Das Pendel hat gesprochen. Ob das gut war, zeigt der Platz.",
      },
      {
        knopf: "An Taktik glauben",
        folge: () => {},
        ergebnis: "Sie wusste, dass du das sagst.",
      },
    ],
  },
  {
    text: "Der Fanklub „Kurvendiskussion“ fordert billigere Karten.",
    antworten: [
      {
        knopf: "2 Mark runter",
        folge: (c) => {
          c.price = Math.max(5, c.price - 2);
          aendereStimmung(c, "fan", 9);
        },
        ergebnis: "Du bekommst einen selbst gestrickten Schal.",
      },
      {
        knopf: "Auf die Inflation verweisen",
        folge: (c) => aendereStimmung(c, "fan", -6),
        ergebnis: "Der Schal wird wieder aufgeribbelt.",
      },
    ],
  },
  {
    text: "Der Mannschaftsbus springt nicht mehr an. Er ist älter als {p}.",
    antworten: [
      {
        knopf: "Reparieren (45)",
        folge: (c) => {
          c.cash -= 45;
        },
        ergebnis: "Er fährt wieder. Er riecht nur anders.",
      },
      {
        knopf: "Mit der Regionalbahn",
        folge: (c) => {
          aendereAlle(c, "fit", -4);
          aendereStimmung(c, "fan", 3);
        },
        ergebnis: "Zwei Stunden im Gang gestanden, aber volksnah.",
      },
    ],
  },
  {
    text: "{p} hat ein Buch geschrieben: „Ich, der Beste“. Du kommst darin auf Seite 80 vor.",
    antworten: [
      {
        knopf: "Lesung im Vereinsheim",
        folge: (c, p) => {
          aendereForm(p, 2);
          aendereStimmung(c, "fan", 2);
          c.pl.forEach((q) => q !== p && zufall() < 0.4 && aendereForm(q, -1));
        },
        ergebnis: "Ausverkauft. Die Mitspieler rollen mit den Augen.",
      },
      {
        knopf: "Als Türstopper nutzen",
        folge: (c, p) => aendereForm(p, -1),
        ergebnis: "{p} hat es gesehen.",
      },
    ],
  },
  {
    text: "{p} hat einen Grill in die Kabine geschleppt. Die Mannschaft guckt dich an wie ein Rudel Dackel.",
    antworten: [
      {
        knopf: "Grillabend! (20)",
        folge: (c) => {
          c.cash -= 20;
          aendereAlle(c, "form", 0.75);
          aendereAlle(c, "fit", -5);
        },
        ergebnis: "Beste Stimmung seit Jahren. Beim Auslaufen rollen einige eher.",
      },
      {
        knopf: "Es gibt Salat",
        folge: (c) => {
          aendereAlle(c, "form", -0.3);
          aendereAlle(c, "fit", 3);
        },
        ergebnis: "Alle topfit. {p} hat heimlich eine Bratwurst im Stutzen.",
      },
    ],
  },
];
