/* Talent: Jeder Spieler hat eines, aber niemand kennt es genau.
   `p.tal` ist das wahre Talent (1 bis 3) und darf nie auf dem Bildschirm stehen, auch nicht über
   Preise oder Texte. Gezeigt wird immer nur `schaetzeTalent`. `p.blick` (-1 bis 1) sagt, wie sehr
   und in welche Richtung sich alle bei ihm täuschen. Er bleibt gleich, damit die Schätzung nicht
   flackert: Nur ein besserer Mitarbeiter ändert sie. */
import { begrenze, zufall } from "./helfer.js";

export const TALENT_MAX = 3;

/** Häufigkeit von einem, zwei und drei Sternen. */
const HAEUFIGKEIT = { 1: 0.35, 2: 0.45, 3: 0.2 };

/** Größter Irrtum in Sternen, bevor gerundet wird, nach Können des Mitarbeiters.
    Platz 0: Posten unbesetzt. Richtig liegen sie damit in rund 46, 60, 73 und 88 % der Fälle. */
const IRRTUM = [2, 1.1, 0.8, 0.6];

/** Was ein Spieler unter 24 im Sommer dazulernt. */
const WACHSTUM = { 1: [0, 0.15], 2: [0, 0.3], 3: [0.2, 0.6] };
/** Ab 24 macht Talent nur noch wenig aus: etwas mehr Aufschwung, etwas später alt. */
const SPAETER = { 1: -0.05, 2: 0, 3: 0.1 };

function wuerfleTalent() {
  let w = zufall();
  for (const [tal, chance] of Object.entries(HAEUFIGKEIT)) if ((w -= chance) < 0) return +tal;
  return 2;
}

/** Gibt einem Spieler Talent, wenn er noch keines hat. */
export function gibTalent(p) {
  p.tal ??= wuerfleTalent();
  p.blick ??= +(zufall() * 2 - 1).toFixed(2);
  return p;
}

/** Geschätzte Sterne (1 bis 3) durch jemanden mit null bis drei Sternen Können. */
export const schaetzeTalent = (p, koennen) =>
  begrenze(Math.round(p.tal + p.blick * IRRTUM[koennen]), 1, TALENT_MAX);

export function lernzuwachs(p) {
  const [a, b] = WACHSTUM[p.tal];
  return a + zufall() * (b - a);
}

export const talentSpaeter = (p) => SPAETER[p.tal];
