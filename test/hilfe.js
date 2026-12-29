/* Gemeinsames für die Tests */
import { SPIELTAGE } from "../src/kern/liga.js";
import { beginneWoche } from "../src/kern/woche.js";

/** Nach dem letzten Spieltag weitertippen, bis ein Manager vor seinem Endspiel im Büro sitzt oder die Saison
    abgeschlossen ist. Vorher passiert nichts. */
export function zumEndspiel(S) {
  while (S.rd >= SPIELTAGE && ["result", "finals"].includes(S.phase)) beginneWoche(S);
}
