/* Farben, mit denen Tabelle und Ergebnisse die Vereine der Manager und ihre Gegner hervorheben */
import { farbabstand, kontrast, trikot } from "./trikot.js";
import { zustand } from "./zustand.js";

/** Zum Vergleich: false gibt jedem Manager eine feste Farbe, true nimmt die Vereinsfarben. */
const VEREINSFARBEN = false;

/** Feste Farben für Manager 1 bis 4, alle mit schwarzer Schrift */
const MANAGERFARBEN = ["#ffe92e", "#3fe3ea", "#ff7de9", "#ff8a1f"];

const HINTERGRUND = "#10155e",
  WEISS = "#ffffff",
  /** Ab diesem Abstand (OKLab) verwechselt man zwei Farben nicht mehr */
  VERSCHIEDEN = 0.2,
  /** Abgedunkelt muss sich eine Farbe noch vom Hintergrund abheben, das braucht mehr Abstand */
  AUFFAELLIG = 0.3;

const dunkler = (farbe, anteil) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(farbe.slice(i, i + 2), 16) * anteil)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Dieselbe Farbe, so weit abgedunkelt, dass weiße Schrift gut lesbar ist. */
function schwach(farbe) {
  let anteil = 0.6;
  while (kontrast(dunkler(farbe, anteil), WEISS) < 5.5) anteil -= 0.02;
  return dunkler(farbe, anteil);
}

const stil = (flaeche, schrift, rand) => `--mf:${flaeche};--ms:${schrift};--mr:${rand}`;

/** Je Verein der Manager die Stile für ihn (`eigen`) und seinen Gegner (`gegner`). */
export function markierungen(vereine = zustand.spiel.hum.map((h) => h.club)) {
  const vergeben = [];
  return new Map(
    vereine.map((id, i) => {
      if (!VEREINSFARBEN) {
        const f = MANAGERFARBEN[i % MANAGERFARBEN.length];
        return [id, { eigen: stil(f, "#000000", f), gegner: stil(schwach(f), WEISS, schwach(f)) }];
      }
      const { c1, c2 } = zustand.spiel.clubs[id],
        frei = (f) => vergeben.every((v) => farbabstand(v, f) >= VERSCHIEDEN),
        /* Hat ein anderer Manager schon eine ähnliche Farbe, gilt die Zweitfarbe */
        flaeche = [c1, c2].find(frei) || c1,
        hell = [flaeche, c1, c2].find((f) => farbabstand(f, HINTERGRUND) >= AUFFAELLIG) || WEISS,
        matt = schwach(hell);
      vergeben.push(flaeche);
      /* Der weiße Rand hält auch Dunkelblau und Schwarz vom Hintergrund getrennt */
      return [
        id,
        { eigen: stil(flaeche, trikot(flaeche, flaeche === c1 ? c2 : c1).schrift, WEISS), gegner: stil(matt, WEISS, matt) },
      ];
    }),
  );
}
