/* Jeder Manager hat eine feste Farbe, sie markiert seinen Verein in allen Tabellen und Listen */
import { zustand } from "./zustand.js";

/** Für Manager 1 bis 4, alle mit schwarzer Schrift lesbar */
const MANAGERFARBEN = ["#ffe92e", "#3fe3ea", "#ff7de9", "#ff8a1f"];

/** Liefert zu einem Verein die Attribute für sein Element, mit Farbe nur für Vereine der Manager.
    `vereine` stehen in der Reihenfolge der Manager, für frühere Saisons die von damals. */
export function markierer(vereine = zustand.spiel.hum.map((h) => h.club)) {
  return (verein, klasse = "") => {
    const i = vereine.indexOf(verein);
    return i < 0 ? `class="${klasse}"` : `class="me" style="--mf:${MANAGERFARBEN[i]}"`;
  };
}
