/* Entlassen und neu anfangen: Ein Manager übernimmt einen anderen Verein */
import { neueVertraege, neuesKassenbuch } from "./finanzen.js";
import { raeumeMarkt } from "./transfers.js";
import { neuerChef } from "./vorstand.js";

/** Setzt den Manager `h` auf den Stuhl von Verein `neu`. Seine Mitarbeiter ziehen mit um. */
export function uebernimmVerein(S, h, neu) {
  const alt = h.club;
  h.club = neu;
  raeumeMarkt(S, h, alt);
  h.folgen = [];
  Object.assign(S.clubs[neu], { board: 55, fan: 55, cash: 900 });
  neueVertraege(S, h);
  h.buch = neuesKassenbuch(S);
  h.buch.ab++;
  delete h.vorbuch;
  delete h.geuebt;
  delete h.chef;
  h.bill = null;
}

/** Was nach dem Umzug in der Zeitung steht: Mitarbeiter und neuer Präsident. */
export const umzug = (h) =>
  (Object.keys(h.mit || {}).length ? " Deine Mitarbeiter ziehen mit um." : "") + neuerChef(h.club);
