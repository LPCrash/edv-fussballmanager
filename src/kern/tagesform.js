/* Trainingsleistung: Der Co-Trainer glaubt schon beim Training zu sehen, wer am Spieltag einen guten oder schlechten Tag
   erwischt. Er nennt höchstens zwei Namen und irrt sich je nach Können. */
import { waehle, zufall } from "./helfer.js";
import { irrtumDesCoTrainers, mitarbeiterAuf } from "./mitarbeiter.js";

/** Unter diesem Ausschlag fällt niemand auf. */
const AUFFAELLIG = 0.5;
/** Wie oft er noch einen zweiten nennt. */
const ZWEITER = 0.5;

/** Was der Co-Trainer ahnt: [[Nummer des Spielers, "gut" oder "schlecht"], …]. Ohne Co-Trainer nichts. */
export function waehleTipp(h, c, tag) {
  if (!mitarbeiterAuf(h, "co")) return [];
  const da = c.pl.filter((p) => !p.inj),
    nach = [...da].sort((a, b) => tag[b.id][0] - tag[a.id][0]),
    irrtum = irrtumDesCoTrainers(h);
  const alle = [
    ["gut", nach[0]],
    ["schlecht", nach.at(-1)],
  ].filter(([, p]) => p && Math.abs(tag[p.id][0]) >= AUFFAELLIG);
  if (zufall() < 0.5) alle.reverse();
  const tipp = alle.slice(0, zufall() < ZWEITER ? 2 : 1).map(([art, p]) => [zufall() < irrtum ? waehle(da).id : p.id, art]);
  /* Denselben Spieler lobt und tadelt er nicht zugleich */
  return tipp[1]?.[0] === tipp[0]?.[0] ? tipp.slice(0, 1) : tipp;
}
