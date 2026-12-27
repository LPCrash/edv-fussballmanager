/* Spieltexte füllen und dabei merken, zu welcher Mannschaft jeder Name gehört */
import { SPIELTEXTE } from "../datenbank/index.js";
import { waehle } from "./helfer.js";

/** Diese Platzhalter gehören zum Gegner der handelnden Mannschaft: Torwart, Abwehrspieler, Verein. */
const BEIM_GEGNER = ["k", "d", "g"];

/** Wählt einen Text der Sorte `sorte`. `seite` ist die handelnde Mannschaft, 0 Heim oder 1 Gast.
    `t` ist der reine Text, `teile` derselbe Text mit Namen als { n, s } (s = Seite). */
export function spieltext(sorte, namen, seite) {
  const teile = waehle(SPIELTEXTE[sorte])
    .split(/({\w})/)
    .filter(Boolean)
    .map((stueck) => {
      const q = stueck.match(/^{(\w)}$/)?.[1];
      return q ? { n: namen[q] || "?", s: BEIM_GEGNER.includes(q) ? 1 - seite : seite } : stueck;
    });
  return { t: reinerText(teile), teile };
}

export const reinerText = (teile) => teile.map((x) => x.n ?? x).join("");
