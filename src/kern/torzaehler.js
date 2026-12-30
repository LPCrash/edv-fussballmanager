/* Das wievielte Tor war es? Ligatore stehen in `p.g`, Pokaltore je Wettbewerb in `p.gp` ({ P: 2 }).
   Texte stehen in `torzaehler.json`. */
import { POKALE, TORZAEHLER } from "../datenbank/index.js";
import { waehleFrisch } from "./spieltexte.js";

/** Pokaltore werden erst seit 0.2.14 gezählt. In einer Saison, die vorher begann, wären sie falsch.
    Die erfundene Vorsaison hat gar keine Nummer. */
const zaehltPokal = (S) => S.torzaehler != null && S.torzaehler === S.season;

/** Zur neuen Saison, vor dem ersten Pokalspiel. */
export const beginneTorzaehler = (S) => {
  S.torzaehler = S.season;
};

/** Was ein Tor in Minute `min` bedeutet; `df` ist der Vorsprung danach. */
export const torbedeutung = (min, df) =>
  (min > 84 && Math.abs(df) < 2 ? "Spät! " : "") +
  (!df
    ? "Der Ausgleich"
    : df === 1
      ? "Die Führung"
      : df === -1
        ? "Der Anschluss"
        : df < 0
          ? "Ergebniskosmetik"
          : df === 2
            ? "Zwei Tore Vorsprung"
            : "Jetzt wird es ein Torfestival");

/** Verbucht ein Tor von `p` aus der Mannschaft `x`. Liefert seine laufende Nummer im Wettbewerb oder
    null, wenn sie nicht sicher ist. */
function verbuche(S, m, x, p) {
  if (!m.pokal) return ++p.g;
  if (!zaehltPokal(S)) return null;
  p.gp ??= {};
  if (p.gp[m.wb] === null) return null;
  p.gp[m.wb] = (p.gp[m.wb] || 0) + 1;
  /* Bei Computervereinen fehlen Spiele, in denen kein Manager dabei war */
  return x.hu ? p.gp[m.wb] : null;
}

/** Pokalspiel im Hintergrund: Die Torschützen kennt keiner. Wechselt einer später zu einem Manager,
    gibt es für ihn in diesem Pokal keine Zahl. */
export function vergissPokaltore(S, m) {
  if (!m.schnell || !zaehltPokal(S)) return;
  m.s.forEach(({ c }, i) => {
    if (m.g[i]) for (const p of c.pl) (p.gp ??= {})[m.wb] = null;
  });
}

/** Nach so vielen Pflichtspielen ohne Tor platzt beim nächsten der Knoten. Von Torwart und Abwehr erwartet
    niemand Tore. */
const TORFLAUTE = { M: 8, S: 5 };

/** Nach dem Abpfiff: Wer gespielt und nicht getroffen hat, ist wieder ein Spiel länger ohne Tor.
    `p.ot` zählt diese Spiele, -1 heißt: hat in diesem Spiel getroffen. */
export function zaehleTorflaute(x) {
  for (const p of x.c.pl) if (TORFLAUTE[p.pos] && x.played?.has(p.id)) p.ot = (p.ot ?? 0) + 1;
}

/** Zählt ein Tor und liefert die Zeile für die Torszene, manchmal leer. `imSpiel` ist die Zahl seiner Tore
    in dieser Partie, dieses eingeschlossen. Ohne Zuschauer am Bildschirm (`sichtbar` falsch) wird nur gezählt. */
export function zaehleTor(S, m, x, p, imSpiel, sichtbar) {
  const n = verbuche(S, m, x, p),
    knoten = p.ot >= TORFLAUTE[p.pos];
  if (TORFLAUTE[p.pos]) p.ot = -1;
  if (!sichtbar) return "";
  const satz = n && TORZAEHLER[m.pokal ? "pokal" : "liga"].replace("{n}", n).replace("{p}", POKALE[m.wb]?.name),
    extra = TORZAEHLER.imSpiel[imSpiel] || TORZAEHLER.rund[n];
  if (extra) return waehleFrisch(extra);
  const spruch = knoten ? TORZAEHLER.knoten : n === 1 && TORZAEHLER.erstes;
  return [satz, spruch && waehleFrisch(spruch)].filter(Boolean).join(". ");
}
