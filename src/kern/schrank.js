/* Trophäenschrank: `h.titel` sammelt die Titel eines Managers als [Trophäe, Saison, Vereinsnummer], der
   älteste zuerst. Er gehört dem Manager und zieht bei einer Entlassung mit um. */
import { TROPHAEEN } from "../datenbank/index.js";
import { ehrentafel } from "./archiv.js";

/** Stellt dem Manager die Trophäe `id` der laufenden Saison in den Schrank. */
export const stelleInSchrank = (S, h, id) => (h.titel ??= []).push([id, S.season, h.club]);

/** Trägt in Spielständen von vor 0.2.14 die Titel aus dem Archiv nach. Gezählt wird der Verein, den der
    Manager am Ende der Saison hatte. */
export function ergaenzeTitel(S) {
  if (S.hum.every((h) => h.titel)) return;
  const tafel = ehrentafel(S).reverse();
  S.hum.forEach((h, nr) => {
    h.titel ??= tafel.flatMap(({ season, hum, meister, sieger }) => {
      /* Nach einer Entlassung am Saisonende steht hier schon der neue Verein */
      if (!hum[nr] || h.gefeuert?.season === season) return [];
      const [club] = hum[nr];
      return Object.entries({ ...meister, ...sieger })
        .filter(([id, i]) => TROPHAEEN[id] && i === club)
        .map(([id]) => [id, season, club]);
    });
  });
}
