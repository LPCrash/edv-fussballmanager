/* Formation und Aufstellung */
import { FORMATIONEN } from "../datenbank/index.js";
import { effektiveStaerke, einsatzbereit, kannPosition, spielerVon } from "./spieler.js";

export const positionenIn = (f) => [
  "T",
  ..."A".repeat(FORMATIONEN[f][0]),
  ..."M".repeat(FORMATIONEN[f][1]),
  ..."S".repeat(FORMATIONEN[f][2]),
];

/** Stellt die stärkste einsatzbereite Elf auf, verglichen als Ganzes: Platz für Platz schnappten sich
    sonst Stürmer die freien Plätze im Mittelfeld, und vorn stünde ein Verteidiger.
    Spieler für Spieler merkt sich `stand` zu jeder Belegung (wie viele T, A, M, S) die beste Elf. */
export const besteElf = (c, konto) =>
  verteile(
    c.pl.filter((q) => einsatzbereit(q, konto)),
    positionenIn(c.tac.f),
  );

/** Die stärkste Belegung der Plätze `sl` (nach Mannschaftsteilen sortiert) mit diesen Spielern. */
function verteile(spieler, sl) {
  const teile = [...new Set(sl)],
    platz = teile.map((s) => sl.filter((x) => x === s).length),
    /* Schritt je Mannschaftsteil, damit jede Belegung eine eigene Nummer hat */
    schritt = platz.map((_, k) => platz.slice(0, k).reduce((q, n) => q * (n + 1), 1));
  let stand = new Map([[0, { wert: 0 }]]);
  for (const p of spieler) {
    const e = teile.map((s) => effektiveStaerke(p, s)),
      neu = new Map(stand);
    for (const [nr, elf] of stand)
      teile.forEach((_, k) => {
        if (Math.floor(nr / schritt[k]) % (platz[k] + 1) === platz[k]) return;
        const wert = elf.wert + e[k],
          ziel = nr + schritt[k];
        if (!(neu.get(ziel)?.wert >= wert)) neu.set(ziel, { wert, p, k, vorher: elf });
      });
    stand = neu;
  }
  const wahl = teile.map(() => []);
  for (let x = [...stand.values()].reduce((a, b) => (b.wert > a.wert ? b : a)); x.p; x = x.vorher) wahl[x.k].push(x.p);
  return teile.flatMap((s, k) => {
    const l = wahl[k].sort((a, b) => effektiveStaerke(b, s) - effektiveStaerke(a, s)).map((p) => p.id);
    return Array.from({ length: platz[k] }, (_, n) => l[n] ?? null);
  });
}

/** Dieselben Spieler in einem anderen System, für den Wechsel im Spiel. Wer im Tor steht, bleibt dort.
    Lücken nach Roten Karten bleiben im selben Mannschaftsteil, solange er Platz hat. Liefert { sl, xi }. */
export function stelleUmAuf(x, f) {
  const sl = positionenIn(f),
    luecken = new Set(x.xi[0] == null ? [0] : []);
  x.xi.forEach((id, i) => {
    if (id != null || !i) return;
    const frei = sl.map((_, k) => k).filter((k) => k && !luecken.has(k));
    luecken.add(frei.findLast((k) => sl[k] === x.sl[i]) ?? frei.findLast((k) => sl[k] === "M") ?? frei.at(-1));
  });
  const plaetze = sl.map((_, k) => k).filter((k) => k && !luecken.has(k)),
    feld = verteile(
      x.xi.slice(1).map((id) => spielerVon(x.c, id)).filter(Boolean),
      plaetze.map((k) => sl[k]),
    ),
    xi = sl.map(() => null);
  xi[0] = x.xi[0];
  plaetze.forEach((k, n) => (xi[k] = feld[n]));
  return { sl, xi };
}

/** Ersetzt Verletzte und Gesperrte in der Elf. `konto` ist der Wettbewerb des Spiels, siehe karten.js. */
export function ergaenzeElf(c, konto) {
  if (c.xi.length !== 11) return (c.xi = besteElf(c, konto));
  const sl = positionenIn(c.tac.f);
  /* Ältere Spielstände können einen Spieler doppelt enthalten, dann zählt nur sein erster Platz */
  const xi = c.xi.map((id, i) => (einsatzbereit(spielerVon(c, id), konto) && c.xi.indexOf(id) === i ? id : null));
  /* Platz für Platz, damit derselbe Ersatzmann nicht zwei Lücken füllt */
  xi.forEach((id, i) => {
    if (id != null) return;
    const q = c.pl
      .filter((p) => einsatzbereit(p, konto) && !xi.includes(p.id))
      .sort((a, b) => effektiveStaerke(b, sl[i]) - effektiveStaerke(a, sl[i]))[0];
    if (q) xi[i] = q.id;
  });
  c.xi = xi;
}

/** Durchschnittliche Stärke der aufgestellten Elf. */
export const staerkeDerElf = (c) => {
  const s = positionenIn(c.tac.f);
  return (
    c.xi.reduce((q, id, i) => {
      const p = spielerVon(c, id);
      return q + (p ? effektiveStaerke(p, s[i]) : 0);
    }, 0) / 11
  );
};

/** Dieselbe zum Anzeigen: „6,3“. */
export const elfStaerke = (c) => staerkeDerElf(c).toFixed(1).replace(".", ",");

/** Plätze der Elf, auf denen niemand steht oder jemand, der im nächsten Spiel (`konto`) ausfällt. */
export const luecken = (c, konto) => c.xi.filter((id) => !einsatzbereit(spielerVon(c, id), konto));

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
