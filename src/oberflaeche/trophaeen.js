/* Trophäen als Pixelbilder: je Liga und Pokal eine eigene, gezeichnet in `trophaeen.json`. Jedes Zeichen in
   `bild` ist ein Pixel, `farben` übersetzt es, ein Punkt bleibt durchsichtig. */
import { TROPHAEEN } from "../datenbank/index.js";
import { sicher } from "./bausteine.js";

export const trophaeenname = (id) => TROPHAEEN[id].name;

/** Die Trophäe als SVG. Gleichfarbige Nachbarn werden ein Rechteck. */
export function trophaee(id, klasse = "") {
  const { farben, bild, name } = TROPHAEEN[id],
    teile = bild.flatMap((zeile, y) =>
      [...zeile.matchAll(/([^.])\1*/g)].map(
        ({ 0: lauf, 1: farbe, index }) => `<path fill="${farben[farbe]}" d="M${index} ${y}h${lauf.length}v1h-${lauf.length}z"/>`,
      ),
    );
  return `<svg class="trophaee ${klasse}" viewBox="0 0 ${bild[0].length} ${bild.length}" shape-rendering="crispEdges" role="img" aria-label="${sicher(name)}">${teile.join("")}</svg>`;
}
