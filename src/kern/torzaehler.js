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

/** Zählt ein Tor und liefert die Zeile für die Torszene, manchmal leer. `imSpiel` ist die Zahl seiner Tore
    in dieser Partie, dieses eingeschlossen. Ohne Zuschauer am Bildschirm (`sichtbar` falsch) wird nur gezählt. */
export function zaehleTor(S, m, x, p, imSpiel, sichtbar) {
  const n = verbuche(S, m, x, p);
  if (!sichtbar) return "";
  const satz = n && TORZAEHLER[m.pokal ? "pokal" : "liga"].replace("{n}", n).replace("{p}", POKALE[m.wb]?.name),
    extra = TORZAEHLER.imSpiel[imSpiel] || TORZAEHLER.rund[n];
  if (extra) return waehleFrisch(extra);
  return n === 1 ? `${satz}. ${waehleFrisch(TORZAEHLER.erstes)}` : satz || "";
}
