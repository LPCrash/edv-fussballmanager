/* Was jeder Manager im Büro für sich einstellt. Es steht am Manager im Spielstand, ohne Eintrag gilt der Standard. */

export const BANKSEITEN = {
  links: { name: "Links", spruch: "Für alle mit einem starken linken Daumen. Ablöse: keine." },
  rechts: { name: "Rechts", spruch: "Der Klassiker. Dein rechter Daumen kennt den Laufweg." },
};

/** Wo am Spieltag der Knopf zur Trainerbank sitzt (`h.bankseite`), ohne Wahl rechts am Daumen. */
export const bankseite = (h) => (h.bankseite === "links" ? "links" : "rechts");
