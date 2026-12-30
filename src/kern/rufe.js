/* Rufe von der Trainerbank und die Ansprache in der Halbzeit */
import { RUFE as TEXTE, SPIELTEXTE } from "../datenbank/index.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { aendereForm, spielerVon } from "./spieler.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { vereinsstaerke } from "./verein.js";

export const RUFE_PRO_SPIEL = 3;
const MINUTEN = 12;
/** Jede Wiederholung desselben Rufs wirkt nur noch halb so stark. */
const ABNUTZUNG = 0.5;
const TRIBUENE = 0.3,
  VERUNSICHERT = -0.04;

/** Wirkung eines Rufs. `d` ist der eigene Vorsprung, `s` die Seite: 0 Heim, 1 Gast.
    `kraft` Stärke, `chancen` und `treffer` Zahl und Güte der Chancen, `gegner` Zahl der Chancen des
    Gegners, `karten` Kartengefahr, `danach` zahlen alle auf dem Platz, sobald der Ruf verhallt ist.
    `nutzen` bestimmt den Ton der Antwort, wenn Stärke und Chancen ihn nicht hergeben. */
const RUFE = {
  auf: (d) => ({ kraft: d < 0 ? 0.13 : d ? 0 : 0.04 }),
  ruhig: (d) => ({ kraft: d === 1 ? 0.1 : d < 0 ? 0 : 0.03, karten: 0.5 }),
  schiesst: () => ({ kraft: 0, chancen: 0.35, treffer: -0.15 }),
  dicht: (d) => ({ kraft: 0, chancen: -0.25, gegner: -0.3, nutzen: d > 0 ? 0.12 : d ? 0 : 0.04 }),
  lauft: () => ({ kraft: 0.14, danach: { fit: -5, form: -0.3 } }),
  schiri: (d, s, neutral) => ({ kraft: s && !neutral ? 0.08 : 0.13 }),
};

/** Ansprachen wirken die ganze zweite Halbzeit. `q` ist das Verhältnis der Vereinsstärken. */
const ANSPRACHEN = {
  loben: (d, q) => ({ kraft: d === 1 || (!d && q <= 1) ? 0.05 : d < 0 ? -0.02 : 0 }),
  tee: () => ({ kraft: 0, fit: 2 }),
  eimer: (d, q) => ({ kraft: d < 0 || (!d && q > 1) ? 0.06 : -0.04 }),
};

const vorsprung = (m, x, stand = m.g) => {
  const s = m.s.indexOf(x);
  return stand[s] - stand[1 - s];
};

const aufDemPlatz = (x) => x.xi.map((id) => spielerVon(x.c, id)).filter(Boolean);

function kostet(x, { fit = 0, form = 0 }) {
  for (const p of aufDemPlatz(x)) {
    p.fit = begrenze(p.fit + fit, 30, 100);
    if (form) aendereForm(p, form);
  }
}

/** Texte für einen Ruf. Hinter Ruf und Ton steht im Schlüssel die Lage, zu der sie passen: `fuehrung`,
    `remis`, `rueckstand`, `heim`, `gast`, `neutral` oder nichts, dann passen sie immer. Beim zweiten Mal
    im selben Spiel gelten nur die mit `nochmal`. */
export function ruftexte(k, ton, { d, s, neutral, mal }) {
  const lagen = [
      "",
      d > 0 ? "fuehrung" : d < 0 ? "rueckstand" : "remis",
      neutral ? "neutral" : s ? "gast" : "heim",
    ],
    suche = (l) => l.flatMap((lage) => SPIELTEXTE["ruf" + k + ton + lage] || []),
    nochmal = mal > 1 ? suche(["nochmal"]) : [];
  return nochmal.length ? nochmal : suche(lagen);
}

/** Antwort der Mannschaft als Tickerzeile ohne Minute. */
function antwort(m, x, texte) {
  const feld = aufDemPlatz(x).filter((p) => p.id !== x.xi[0]),
    s = m.s.indexOf(x);
  return fuelle(waehleFrisch(texte), { v: x.c.s, b: (waehle(feld) || { n: "Der Zeugwart" }).n }, s);
}

/** Ruft etwas aufs Feld. `stand` ist der gezeigte Spielstand: Mitten in einer Szene kann das nächste Tor schon
    berechnet sein, die Antwort darf es nicht verraten. Liefert { t, teile, kurz, gut } oder null, wenn keine Rufe mehr übrig sind. */
export function rufe(m, x, k, stand = m.g) {
  if (!x.rufe) return null;
  x.rufe--;
  beendeRuf(x);
  if (k === "schiri" && zufall() < TRIBUENE) {
    x.rufe = 0;
    x.tribuene = true;
    x.ruf = { rest: MINUTEN, kraft: VERUNSICHERT };
    return { ...antwort(m, x, SPIELTEXTE.ruftribuene), kurz: "Trainer auf der Tribüne", gut: false };
  }
  const mal = (x.gerufen[k] = (x.gerufen[k] || 0) + 1),
    lage = { d: vorsprung(m, x, stand), s: m.s.indexOf(x), neutral: m.neutral, mal },
    w = RUFE[k](lage.d, lage.s, lage.neutral),
    rest = ABNUTZUNG ** (mal - 1);
  x.ruf = {
    rest: MINUTEN,
    kraft: w.kraft * rest,
    chancen: 1 + (w.chancen || 0) * rest,
    treffer: 1 + (w.treffer || 0) * rest,
    gegner: 1 + (w.gegner || 0) * rest,
    karten: w.karten,
    danach: w.danach,
  };
  const staerke = (w.nutzen ?? w.kraft + (w.chancen || 0) / 5) * rest,
    ton = staerke > 0.055 ? "gut" : staerke > 0.02 ? "matt" : "nix";
  return {
    ...antwort(m, x, ruftexte(k, ton, lage)),
    kurz: `„${TEXTE.rufe[k].name}“ ${{ gut: "wirkt", matt: "hilft", nix: "verpufft" }[ton]}`,
    gut: ton !== "nix",
  };
}

/** Die Ansprache in der Halbzeit, einmal pro Spiel. */
export function halteAnsprache(m, x, k) {
  if (x.rede) return null;
  const s = m.s.indexOf(x),
    w = ANSPRACHEN[k](vorsprung(m, x), vereinsstaerke(x.c) / vereinsstaerke(m.s[1 - s].c));
  x.rede = { k, kraft: w.kraft };
  kostet(x, w);
  const ton = k === "tee" || w.kraft > 0 ? "gut" : k === "loben" && !w.kraft ? "matt" : "schlecht";
  return {
    ...antwort(m, x, SPIELTEXTE["rede" + k + ton]),
    kurz: `${TEXTE.ansprachen[k].name} ${{ gut: "wirkt", matt: "bringt wenig", schlecht: "geht schief" }[ton]}`,
    gut: ton !== "schlecht",
  };
}

function beendeRuf(x) {
  if (x.ruf?.danach) kostet(x, x.ruf.danach);
  x.ruf = null;
}

/** Nach jeder Minute: Rufe verhallen, die Ansprache wirkt bis Minute 90. In der Nachspielzeit ist die
    Rechnung sofort fällig, sonst käme man mit dem Abpfiff davon. */
export function verhalle(x, min) {
  if (x.ruf && (!--x.ruf.rest || (x.ruf.danach && min >= 90 && min < 200))) beendeRuf(x);
  if (x.rede && min >= 90) x.rede.kraft = 0;
}

/** Faktor auf alle Mannschaftsteile. */
export const stimmwirkung = (x) => 1 + (x.ruf?.kraft || 0) + (x.rede?.kraft || 0);
