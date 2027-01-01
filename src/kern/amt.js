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
  /* Beim alten Verein beruhigt sich die Kurve wieder */
  Object.assign(S.clubs[alt], { fan: 60 });
  Object.assign(S.clubs[neu], { board: 55, fan: 55, cash: 900 });
  delete h.mentor;
  delete h.lager;
  for (const i of [alt, neu]) {
    for (const k of ["int", "serie", "einzel", "einst", "woche"]) delete S.clubs[i][k];
    delete S.clubs[i].lieb;
    delete S.clubs[i].gruende;
  }
  neueVertraege(S, h);
  h.buch = neuesKassenbuch(S);
  h.buch.ab++;
  delete h.vorbuch;
  delete h.kabine;
  delete h.trainiert;
  delete h.chef;
  h.bill = null;
}

/** Was nach dem Umzug in der Zeitung steht: Mitarbeiter und neuer Präsident. */
export const umzug = (h) =>
  (Object.keys(h.mit || {}).length ? " Deine Mitarbeiter ziehen mit um." : "") + neuerChef(h.club);
