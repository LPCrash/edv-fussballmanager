/* Siegerehrung nach einem Pokalfinale, dazu die Zeichnungen für Einlauf und Pokal. Die Texte stehen fest,
   sobald sie beginnt (`P.ehrung`), und überstehen das Neuladen. */
import { POKALE } from "../datenbank/index.js";
import { siegerVon } from "../kern/europa.js";
import { siegerehrung } from "../kern/finale.js";
import { fussleiste, raenge, sicher, zeilentext } from "../oberflaeche/bausteine.js";
import { zustand } from "../oberflaeche/zustand.js";

const POKAL = String.raw`
 .-=========-.
 \'-=======-'/
 _|   .=.   |_
((|   {1}   |))
 \|   /|\   |/
  \__ '-' __/
    _') ('_
  _/_______\_
 /___________\
`;

const BILDER = {
  rekorder: String.raw`
      ______________
 ____/______________\____
|  .--.  ________  .--.  |
| ( () )|o======o|( () ) |
|  '--' |________| '--'  |
|___[<<]_[>]_[||]_[#]____|
`,
  medaillen: String.raw`
 \\ //   \\ //   \\ //
  \V/     \V/     \V/
 .-"-.   .-"-.   .-"-.
( =2= ) ( =2= ) ( =2= )
 '-.-'   '-.-'   '-.-'
`,
  wartet: String.raw`
      .-=====-.
     /  ? ? ?  \
    /           \
   /_/\_/\_/\_/\_\
 ___________________
|___________________|
   ||           ||
`,
  pokal: `  *    .   *    .    *\n.   *    .    *    .${POKAL.replace(/\n(?=.)/g, "\n   ")}`,
  balkon: String.raw`
          |>
     _____|_____
    /  RATHAUS  \
   /_____________\
   | \o/ \_/ \o/ |
  _|__|__(_)__|__|_
 |_|_|_|_|_|_|_|_|_|
   |  _   _   _  |
   | |_| | | |_| |
`,
  bus: String.raw`
        *        .   (
  .          *        '
  ______________________
 |[__][__][__][__][__]| \
 | o_o  -_-  u_u  z_z |__\
 |____________________|___|
___(_)__(_)________(_)_____
`,
  delle: String.raw`
        .-==.__
 KLONG!  \'-=='=-.
     __   |  .=. /_
   ((  \  /  {1}  <  ))
        \/  /|\  \_/
   *     \__'-'__/
     *    _')('_
        _/_____\_ ,o
       /____  ___\
`,
};

/** Zeichnung als HTML. */
export const bild = (art) =>
  `<pre class="zeichnung ${art}" aria-hidden="true">${sicher(BILDER[art].replace(/^\n|\n$/g, ""))}</pre>`;

/** Entschiedene Endspiele der Manager an diesem Abend, als Nummern der Partien. */
export const endspiele = () =>
  zustand.partie.hg.filter((g) => zustand.partie.d[g].finale && siegerVon(zustand.partie.d[g]) != null);

function beginne(g) {
  const m = zustand.partie.d[g];
  zustand.partie.ehrung = { g, nr: 0, schritte: siegerehrung(m, siegerVon(m)) };
}

/** Das nächste Endspiel des Abends, dessen Sieger noch auf den Pokal wartet. */
const naechstes = () => endspiele().find((g) => g > zustand.partie.ehrung.g);

export function zeigeEhrung() {
  const { g, nr, schritte } = zustand.partie.ehrung,
    m = zustand.partie.d[g],
    l = schritte[nr],
    letzter = nr === schritte.length - 1,
    knopf = !letzter
      ? '<button class="go" data-a="ehrungweiter">Weiter</button><button data-a="ehrungende">Überspringen</button>'
      : naechstes() != null
        ? '<button class="go" data-a="ehrungende">Nächste Siegerehrung</button>'
        : '<button class="go" data-a="fin">Zu den Ergebnissen</button>';
  return `<div class="head"><span class="y">${POKALE[m.wb].name}, Finale</span><span>Saison ${zustand.spiel.season}</span></div><div class="box ehrung ${l.bild}"><h1>${l.titel}</h1>${bild(l.bild)}<p class="t" role="status">${zeilentext({ ...l, g })}</p>${["pokal", "delle", "balkon"].includes(l.bild) ? raenge(g, siegerVon(m)) : ""}</div>${fussleiste(knopf)}`;
}

export const aktionen = {
  ehrung() {
    beginne(endspiele()[0]);
  },
  ehrungweiter() {
    const e = zustand.partie.ehrung;
    if (e.nr < e.schritte.length - 1) e.nr++;
  },
  /** Zum nächsten Endspiel, sonst gleich zum letzten Bild */
  ehrungende() {
    const e = zustand.partie.ehrung,
      g = naechstes();
    if (e.nr < e.schritte.length - 1) e.nr = e.schritte.length - 1;
    else if (g != null) beginne(g);
  },
};
