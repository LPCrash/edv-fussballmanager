/* Spieltexte wählen und füllen und dabei merken, zu welcher Mannschaft jeder Name gehört */
import { SPIELTEXTE } from "../datenbank/index.js";
import { waehle } from "./helfer.js";

/** Diese Platzhalter gehören zum Gegner der handelnden Mannschaft: Torwart, Abwehrspieler, Verein
    und beim Umschalten der Angreifer, der eben den Ball verloren hat. */
const BEIM_GEGNER = ["k", "d", "g", "s"];

/** Wann welcher Text zuletzt zu sehen war. Gilt über Spiele hinweg bis zum Neuladen der Seite,
    der Spielstand weiß davon nichts. */
const zuletzt = new Map();
let zaehler = 0;

/** Ist der Text unter den letzten `n` gezeigten? */
export const neulich = (text, n) => zuletzt.has(text) && zaehler - zuletzt.get(text) < n;

/** Wählt einen Text, der lange nicht zu sehen war: zufällig aus den 40 %, die am längsten ruhen.
    Partien ohne Zuschauer (`sichtbar` falsch) zählen nicht mit. */
export function waehleFrisch(texte, sichtbar = true) {
  if (!sichtbar) return waehle(texte);
  const alter = (t) => zuletzt.get(t) ?? 0,
    grenze = texte.map(alter).sort((a, b) => a - b)[Math.ceil(texte.length * 0.4) - 1],
    text = waehle(texte.filter((t) => alter(t) <= grenze));
  zuletzt.set(text, ++zaehler);
  return text;
}

/** Füllt die Platzhalter. `seite` ist die handelnde Mannschaft, 0 Heim oder 1 Gast.
    `t` ist der reine Text, `teile` derselbe Text mit Namen als { n, s } (s = Seite). */
export function fuelle(vorlage, namen, seite) {
  const teile = vorlage
    .split(/({\w})/)
    .filter(Boolean)
    .map((stueck) => {
      const q = stueck.match(/^{(\w)}$/)?.[1];
      return q ? { n: namen[q] || "?", s: BEIM_GEGNER.includes(q) ? 1 - seite : seite } : stueck;
    });
  return { t: reinerText(teile), teile };
}

/** Wählt und füllt einen Text der Sorte `sorte` aus `spieltexte.json`. */
export const spieltext = (sorte, namen, seite, sichtbar) =>
  fuelle(waehleFrisch(SPIELTEXTE[sorte], sichtbar), namen, seite);

export const reinerText = (teile) => teile.map((x) => x.n ?? x).join("");
