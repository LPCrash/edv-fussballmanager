/* Jeder Manager hat eine Farbe, die er selbst wählt. Sie markiert seinen Verein in allen Tabellen und Listen */
import { zustand } from "./zustand.js";

/** Name und Wert, alle mit schwarzer Schrift und auf dunklem Blau lesbar. Spielstände merken sich die
    Nummer, deshalb nur am Ende anfügen. */
export const MANAGERFARBEN = [
  ["Gelb", "#ffe92e"],
  ["Türkis", "#3fe3ea"],
  ["Rosa", "#ff7de9"],
  ["Orange", "#ff8a1f"],
  ["Hellgrün", "#5df06a"],
  ["Hellblau", "#7fa8ff"],
  ["Flieder", "#c4a0ff"],
  ["Weiß", "#ffffff"],
];

/** Nummer der Farbe von Manager `i`. Spielstände bis Version 0.2.10 kennen nur die feste Reihenfolge. */
export const farbnummer = (S, i) => S.hum[i].farbe ?? i;

export const managerfarbe = (i) => MANAGERFARBEN[farbnummer(zustand.spiel, i)][1];

/** Acht Farbfelder zum Antippen. `vergeben` nennt je belegter Farbe, wer sie hat. `wert` macht aus der
    Nummer den Wert für die Aktion. */
export const farbwahl = (aktion, gewaehlt, vergeben, wert = (n) => n) =>
  `<div class="farben" role="group" aria-label="Farbe">${MANAGERFARBEN.map(([name, farbe], n) => {
    const wer = vergeben[n];
    return `<button data-a="${aktion}" data-v="${wert(n)}" style="--mf:${farbe}" aria-label="${name}${wer ? `, vergeben an ${wer}` : ""}" aria-pressed="${n === gewaehlt}" ${wer ? "disabled" : ""}></button>`;
  }).join("")}</div>`;

/** Liefert zu einem Verein die Attribute für sein Element, mit Farbe nur für Vereine der Manager.
    `vereine` stehen in der Reihenfolge der Manager, für frühere Saisons die von damals. */
export function markierer(vereine = zustand.spiel.hum.map((h) => h.club)) {
  return (verein, klasse = "") => {
    const i = vereine.indexOf(verein);
    return i < 0 ? `class="${klasse}"` : `class="me" style="--mf:${managerfarbe(i)}"`;
  };
}
