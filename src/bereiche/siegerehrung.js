/* Siegerehrung nach einem Pokalfinale und Feiern in der Liga, dazu die Zeichnungen. Die Texte stehen fest,
   sobald es losgeht (`P.ehrung`, `S.feiern`), und überstehen das Neuladen. */
import { POKALE, SAISON } from "../datenbank/index.js";
import { siegerVon } from "../kern/europa.js";
import { siegerehrung } from "../kern/finale.js";
import { ligadaten } from "../kern/liga.js";
import { halteRede } from "../kern/saisonfeier.js";
import { fussleiste, raenge, sicher, zeilentext } from "../oberflaeche/bausteine.js";
import { trikotfarben, trikots } from "../oberflaeche/trikot.js";
import { trophaee, trophaeenname } from "../oberflaeche/trophaeen.js";
import { zustand } from "../oberflaeche/zustand.js";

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
  dusche: String.raw`
    .  o  .  o   .
   _______________
  |=-=-=-=-=-=-=-=|__
  |               |  \
  |   P R O S T   |  |
  |               |__/
  |_______________|
   ' , ' ,  ' , '
    '  ,  '  ,  '
        \o_o/
`,
  korso: String.raw`
  TUUUT!       TUUUT!
     \o/ \o/
    __|___|__     ____
  _/__|__|___\_ _/__|_\_
 |_ __   __ __||_ __ _ _|
__(_)______(_)___(_)_(_)__
`,
  markt: String.raw`
 v^v^v^v^v^v^v^v^v^v^v
 |   ___________     |
 |  | FREIBIER! |    |
 |  |___________|    |
 |   \o/  o/  \o     |
 |____|___|____|_____|
  \o/ \o/ \o/ \o/ \o/
`,
  jubel: String.raw`
   *   .   *   .   *
 \o/  \o/ _  _ \o/ \o/
  |  \o/ (_)/ \ | \o/
 / \  |  \o/ \o/   |
  \o/ / \  |   |  / \
   |  \o/ / \ / \ \o/
  / \  |  \o/ \o/  |
`,
  kiste: String.raw`
      .-=====-.
     /  ? ? ?  \
    /           \
   /_/\_/\_/\_/\_\
 ___________________
|___________________|
   ||           ||
`,
};

/** Zeichnung als HTML. Der Pokal selbst, heil oder verbeult, ist die Trophäe `id` des Wettbewerbs. */
export const bild = (art, id) =>
  art === "pokal" || art === "delle"
    ? `<figure class="hoch">${art === "delle" ? '<b class="klong">KLONG!</b>' : ""}${trophaee(id, art === "delle" ? "delle" : "")}<figcaption>${trophaeenname(id)}</figcaption></figure>`
    : `<pre class="zeichnung ${art}" aria-hidden="true">${sicher(BILDER[art].replace(/^\n|\n$/g, ""))}</pre>`;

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
  return `<div class="head"><span class="y">${POKALE[m.wb].name}, Finale</span><span>Saison ${zustand.spiel.season}</span></div><div class="box ehrung ${l.bild}"><h1>${l.titel}</h1>${bild(l.bild, m.wb)}<p class="t" role="status">${zeilentext({ ...l, g })}</p>${["pokal", "delle", "balkon"].includes(l.bild) ? raenge(g, siegerVon(m)) : ""}</div>${fussleiste(knopf)}`;
}

const FROH = ["pokal", "delle", "dusche", "korso", "markt", "jubel", "balkon"];

/** Die nächste Feier nach einem Ligaspieltag. Bei der Rede wählt der Manager, sonst geht es mit „Weiter“. */
export function zeigeFeier() {
  const S = zustand.spiel,
    f = S.feiern[0],
    c = S.clubs[f.club],
    h = S.hum.find((q) => q.club === f.club),
    farben = trikots(c, c),
    l = f.schritte[f.nr],
    letzter = f.nr === f.schritte.length - 1,
    knopf = letzter
      ? '<button class="go" data-a="feierende">Weiter</button>'
      : '<button class="go" data-a="feierweiter">Weiter</button><button data-a="feierende">Überspringen</button>',
    reden = SAISON.reden
      .map((r, i) => `<button data-a="meisterrede" data-v="${i}" class="kachel">${r.knopf}<small>${r.folge}</small></button>`)
      .join("");
  return `<div class="head"><span class="y">${sicher(h.n)}, ${ligadaten(f.liga).name}</span><span>Saison ${S.season}</span></div><div class="box ehrung ${l.bild}"><h1>${l.titel}</h1>${bild(l.bild, f.liga)}<p class="t" role="status">${zeilentext(l, farben)}</p>${l.rede ? `<div class="reden">${reden}</div>` : FROH.includes(l.bild) ? `<div class="raenge" aria-hidden="true"><span style="${trikotfarben(farben[0])}">\\o/ \\o/ \\o/ \\o/</span></div>` : ""}</div>${l.rede ? "" : fussleiste(knopf)}`;
}

export const aktionen = {
  feierweiter() {
    const [f] = zustand.spiel.feiern;
    if (f.nr < f.schritte.length - 1) f.nr++;
  },
  /** Überspringen führt erst zum letzten Bild, dort wartet beim Meister die Rede */
  feierende() {
    const { feiern } = zustand.spiel,
      [f] = feiern;
    if (f.nr < f.schritte.length - 1) f.nr = f.schritte.length - 1;
    else feiern.shift();
  },
  meisterrede(nr) {
    halteRede(zustand.spiel, zustand.spiel.feiern[0], +nr);
  },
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
