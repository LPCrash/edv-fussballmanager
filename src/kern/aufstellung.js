/* Formation und Aufstellung */
import { FORMATIONEN } from "../datenbank/index.js";
import { effektiveStaerke, einsatzbereit, kannPosition, spielerVon } from "./spieler.js";

export const positionenIn = (f) => [
  "T",
  ..."A".repeat(FORMATIONEN[f][0]),
  ..."M".repeat(FORMATIONEN[f][1]),
  ..."S".repeat(FORMATIONEN[f][2]),
];

/** Stellt die stärkste einsatzbereite Elf auf. */
export function besteElf(c) {
  const used = new Set();
  return positionenIn(c.tac.f).map((s) => {
    const q = c.pl
      .filter((p) => einsatzbereit(p) && !used.has(p.id))
      .sort((a, b) => effektiveStaerke(b, s) - effektiveStaerke(a, s))[0];
    if (q) used.add(q.id);
    return q ? q.id : null;
  });
}

/** Ersetzt Verletzte und Gesperrte in der Elf. */
export function ergaenzeElf(c) {
  if (c.xi.length !== 11) return (c.xi = besteElf(c));
  const sl = positionenIn(c.tac.f);
  /* Ältere Spielstände können einen Spieler doppelt enthalten, dann zählt nur sein erster Platz */
  const xi = c.xi.map((id, i) => (einsatzbereit(spielerVon(c, id)) && c.xi.indexOf(id) === i ? id : null));
  /* Platz für Platz, damit derselbe Ersatzmann nicht zwei Lücken füllt */
  xi.forEach((id, i) => {
    if (id != null) return;
    const q = c.pl
      .filter((p) => einsatzbereit(p) && !xi.includes(p.id))
      .sort((a, b) => effektiveStaerke(b, sl[i]) - effektiveStaerke(a, sl[i]))[0];
    if (q) xi[i] = q.id;
  });
  c.xi = xi;
}

export const elfStaerke = (c) => {
  const s = positionenIn(c.tac.f);
  return (
    c.xi.reduce((q, id, i) => {
      const p = spielerVon(c, id);
      return q + (p ? effektiveStaerke(p, s[i]) : 0);
    }, 0) / 11
  )
    .toFixed(1)
    .replace(".", ",");
};

/** Bringt der Tausch von a (auf Platz s) und b (auf Platz t) jemanden auf seine gelernte Position?
    Ein Platz ist leer, wenn der Spieler auf der Bank sitzt. */
export function tauschPasst(a, s, b, t) {
  if (!s && !t) return false;
  if (!s) return kannPosition(a, t);
  if (!t) return kannPosition(b, s);
  const richtig = (p, slot) => +kannPosition(p, slot);
  return richtig(a, t) + richtig(b, s) > richtig(a, s) + richtig(b, t);
}

/** Ein leerer Platz hat statt einer Spielernummer eine negative Kennung, damit man ihn antippen kann. */
export const kennungAnPlatz = (xi, i) => xi[i] ?? -1 - i;

export const istLuecke = (kennung) => kennung != null && kennung < 0;

/** Platz eines Spielers oder einer Lücke in der Elf, -1 auf der Bank. */
export const platzVon = (xi, kennung) => (istLuecke(kennung) ? -1 - kennung : xi.indexOf(kennung));
