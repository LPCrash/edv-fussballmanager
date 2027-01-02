/* Talent: Jeder Spieler hat eines, aber niemand kennt es genau.
   `p.tal` ist das wahre Talent (1 bis 5) und darf nie auf dem Bildschirm stehen, auch nicht über
   Preise oder Texte. Gezeigt wird immer nur `schaetzeTalent`. `p.blick` (-1 bis 1) sagt, wie sehr
   und in welche Richtung sich alle bei ihm täuschen. Er bleibt gleich, damit die Schätzung nicht
   flackert: Nur ein besserer Mitarbeiter ändert sie. */
import { begrenze, zufall } from "./helfer.js";

export const TALENT_MAX = 5;

/** Mittleres Talent nach Grundstärke des Vereins: 1. Liga knapp vier Sterne, 2. Liga drei, 3. Liga gut zwei. */
const MITTE = 3,
  MITTE_BEI = 4.7,
  JE_PUNKT = 0.6;
/** So weit streut es höchstens um die Mitte. */
const STREUUNG = 2;

/** Größter Irrtum in Stufen, bevor gerundet wird, je nachdem wie gut man den Spieler kennt (0 bis 4,
    siehe `kenntnis` in `mitarbeiter.js`). Ganz sicher ist sich nie jemand. */
const IRRTUM = [2.6, 1.6, 1.1, 0.7, 0.55];

/** So viel zählt das Talent beim Lernen noch: bis 23 ganz, dann jedes Jahr ein Fünftel weniger, ab 28 nicht mehr. */
const REIF_AB = 24,
  REIFEJAHRE = 5;
export const lernanteil = (p) => begrenze(1 - (p.age - REIF_AB + 1) / REIFEJAHRE, 0, 1);

/** Was ein Spieler unter 24 im Sommer dazulernt, danach immer weniger davon, siehe `lernanteil`. */
const WACHSTUM = { 1: [0, 0.05], 2: [0, 0.1], 3: [0, 0.16], 4: [0.02, 0.18], 5: [0.1, 0.26] };
/** Bei fertigen Spielern macht Talent nur noch wenig aus: etwas mehr Aufschwung, etwas später alt. */
const SPAETER = { 1: -0.06, 2: -0.03, 3: -0.01, 4: 0, 5: 0.04 };

const wuerfleTalent = (niveau) =>
  begrenze(
    Math.round(MITTE + (niveau - MITTE_BEI) * JE_PUNKT + (zufall() + zufall() - 1) * STREUUNG),
    1,
    TALENT_MAX,
  );

/** Gibt einem Spieler Talent, wenn er noch keines hat. `niveau` ist die Grundstärke seines Vereins. */
export function gibTalent(p, niveau) {
  p.tal ??= wuerfleTalent(niveau);
  p.blick ??= +(zufall() * 2 - 1).toFixed(2);
  return p;
}

/** Bis Version 0.2.4 hatten nur Jugendspieler Talent, in drei Stufen. */
export const ausDreiStufen = (tal) => [2, 3, 5][tal - 1];

/** Geschätztes Talent (1 bis 5) durch jemanden, der den Spieler so gut kennt (0 bis 4). */
export const schaetzeTalent = (p, kenntnis) =>
  begrenze(Math.round(p.tal + p.blick * IRRTUM[kenntnis]), 1, TALENT_MAX);

export function lernzuwachs(p) {
  const [a, b] = WACHSTUM[p.tal];
  return a + zufall() * (b - a);
}

export const talentSpaeter = (p) => SPAETER[p.tal];
