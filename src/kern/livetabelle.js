/* Tabelle während des Spieltags: So stünde es, wenn jetzt überall Schluss wäre */
import { berechneTabelle, platzwechsel } from "./liga.js";

/** Stand der Liga `id` in der laufenden Partie `P`. Es zählen die gezeigten Tore (`P.sc`), nie `m.g`, sonst
    verriete die Tabelle ein Tor vor seiner Szene. `wechsel` sind die Plätze seit dem Anpfiff, null am
    1. Spieltag. `spiele` nennt je Verein seinen Spielstand aus eigener Sicht und ob gerade ein Tor fiel. */
export function livetabelle(S, P, id) {
  const liga = S.ligen.find((l) => l.id === id),
    spiele = new Map(),
    heute = liga.fx[S.rd].map(([h, a]) => {
      const g = P.d.findIndex((m) => m.wb === id && m.s[0].ci === h),
        [x, y] = P.sc[g],
        neu = P.nw === g;
      spiele.set(h, { erg: [x, y], neu });
      spiele.set(a, { erg: [y, x], neu });
      return [x, y];
    }),
    live = { ...liga, res: [...liga.res.slice(0, S.rd), heute] };
  return { liga, spiele, tabelle: berechneTabelle(S, live), wechsel: platzwechsel(S, live, S.rd + 1) };
}
