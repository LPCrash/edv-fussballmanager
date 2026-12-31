/* Laufendes Spiel im Spielstand: `S.live` enthält die Partien so, dass sie als JSON gespeichert und
   nach dem Neuladen der Seite an derselben Stelle fortgesetzt werden können. */

import { kontoVon } from "./karten.js";
import { nimmStandardsMit, ueberlasseStandards } from "./standards.js";

/** Erhöhen, wenn alte unterbrochene Spiele nicht mehr fortgesetzt werden können. Sie beginnen dann
    wieder im Büro. */
const FORMAT = 1;

/** Zu welchem Spieltag ein unterbrochenes Spiel gehört. */
const termin = (S) => [S.season, S.rd, S.europawoche ? 1 : 0].join("/");

/** Nur Zeilen zu Verletzungen verweisen auf eine Mannschaft. */
const packeZeile = (l) => (l?.stop ? { ...l, stop: l.stop.ci } : l);

/** Vereine und Mannschaften stehen nur mit ihrer Nummer da, sonst käme jeder Verein doppelt zurück. */
export const packePartie = (S, P) => ({
  ...P,
  format: FORMAT,
  termin: termin(S),
  tm: 0,
  d: P.d.map((m) => ({
    ...m,
    s: m.s.map(({ c, ...x }) => (x.played ? { ...x, played: [...x.played] } : x)),
  })),
  q: P.q.map(packeZeile),
  sz: packeZeile(P.sz),
  bench: P.bench && P.bench.ci,
  elfwahl: P.elfwahl && P.elfwahl.map((x) => x.ci),
});

/** Nimmt das unterbrochene Spiel aus dem Spielstand und liefert die Partie, null ohne eines. */
export function entpackePartie(S) {
  const L = S?.live;
  if (S) delete S.live;
  if (!L || L.format !== FORMAT || L.termin !== termin(S)) return null;
  const { format, termin: _, ...P } = L;
  for (const m of P.d)
    for (const x of m.s) {
      x.c = S.clubs[x.ci];
      /* Fehlt in Spielen, die mit 0.2.11.1 oder früher begonnen haben */
      x.konto ??= kontoVon(m.wb);
      if (x.played) x.played = new Set(x.played);
      /* Fehlt in Spielen, die vor 0.2.16 begonnen haben. Dort zählen die Minuten ab jetzt. */
      if (x.xi) x.dauer ??= {};
      /* Fehlt in Spielen, die vor der Schützenwahl begonnen haben */
      const h = x.hu && !x.vorschlag && S.hum.find((q) => q.club === x.ci);
      if (h) {
        nimmStandardsMit(S, h, x);
        ueberlasseStandards(x);
      }
    }
  const mannschaft = (ci) => P.d.flatMap((m) => m.s).find((x) => x.ci === ci),
    zeile = (l) => (l?.stop != null ? { ...l, stop: mannschaft(l.stop) } : l);
  P.q = P.q.map(zeile);
  P.sz = zeile(P.sz);
  if (P.bench != null) P.bench = mannschaft(P.bench);
  if (P.elfwahl) P.elfwahl = P.elfwahl.map(mannschaft);
  /* JSON kennt kein -Infinity */
  for (const l of Object.values(P.leer)) l.seit ??= -Infinity;
  return P;
}
