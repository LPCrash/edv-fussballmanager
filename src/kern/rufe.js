/* Rufe von der Trainerbank und die Ansprache in der Halbzeit */
import { RUFE as TEXTE, SPIELTEXTE } from "../datenbank/index.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { aendereForm, spielerVon } from "./spieler.js";
import { fanstufe } from "./fans.js";
import { begrenze, waehle, zufall, zufallszahl } from "./helfer.js";
import { ALLE_VOR, MAUERN, PRESSING } from "./spielweise.js";
import { vereinsstaerke } from "./verein.js";

export const RUFE_PRO_SPIEL = 3;
/** So viele Minuten wirkt ein Ruf, ausgelost: wenn er passt und sonst. */
const MINUTEN = [7, 15],
  MINUTEN_KURZ = [5, 9];
/** Wie gut ein Ruf passt: -1 komplett falsch, 0 verpufft, 1 hilft etwas, 2 passt, 3 passt perfekt. */
const FALSCH = -1,
  WIRKT = { 0: 0, 1: 0.5, 2: 1, 3: 1.3 };
/** Nichts ist fest: Jede Wirkung schwankt um diesen Faktor. */
const SCHWANKT = [0.7, 1.3];
const schwanke = () => SCHWANKT[0] + zufall() * (SCHWANKT[1] - SCHWANKT[0]);
/** Komplett falsch gerufen, verliert die Mannschaft im Schnitt so viel Stärke. Etwa halb so viel, wie ein passender
    Ruf bringt. */
const SCHADEN = -0.05;
/** Jede Wiederholung desselben Rufs wirkt nur noch halb so stark. */
const ABNUTZUNG = 0.5;
const VERUNSICHERT = -0.04;

/** So viele Minuten nach Gegentor, Karte, Elfmeter oder Verletzung kocht die Stimmung noch. */
const FRISCH = 5,
  /** So lange ohne eigenen Schuss, dann muss mal einer kommen. */
  TROCKEN = 15,
  /** Fitness der Elf: ab hier sind die Beine frisch, darunter läuft niemand mehr schneller. */
  AUSGERUHT = 80,
  MUEDE = 68;

/** Was ein Ruf bewirkt, der genau passt: `kraft` Stärke, `chancen` und `treffer` Zahl und Güte der eigenen Chancen,
    `gegner` Zahl der Chancen des Gegners, `karten` Kartengefahr. `danach` zahlen alle auf dem Platz, sobald der Ruf
    verhallt ist, auch wenn er nichts gebracht hat.
    `passt` rechnet aus der Lage (siehe `lageVon`) die Passung aus, über 3 wird gekappt. */
const vorne = (aus) => aus === ALLE_VOR || aus === PRESSING;
const RUFE = {
  auf: {
    kraft: 0.12,
    passt: ({ d, min, aus, gegentor }) =>
      d > 0
        ? min >= 75 || aus === MAUERN
          ? FALSCH
          : 0
        : Math.max(0, (d < 0 ? 2 : 1) + (min >= 75) + gegentor + vorne(aus) - (aus === MAUERN)),
  },
  ruhig: {
    kraft: 0.09,
    karten: 0.5,
    passt: ({ d, min, aus, sw, gelbe }) =>
      d < 0
        ? min >= 60 || d < -1
          ? FALSCH
          : 0
        : Math.max(0, (d === 1 ? 2 : d > 2 ? 0 : 1) + (gelbe >= 3) + (sw === "kurz") - (aus === ALLE_VOR)),
  },
  schiesst: {
    chancen: 0.35,
    treffer: -0.15,
    passt: ({ d, aus, trocken }) =>
      d > 0 && aus === MAUERN ? FALSCH : Math.max(0, 1 + trocken + (d < 0) + vorne(aus) - (aus === MAUERN)),
  },
  dicht: {
    chancen: -0.25,
    gegner: -0.32,
    passt: ({ d, min, aus }) =>
      aus === ALLE_VOR || (d < 0 && min >= 60)
        ? FALSCH
        : d < 0
          ? 0
          : (d ? 2 : 1) + (d > 0 && min >= 75) + (aus === MAUERN) - (aus === PRESSING),
  },
  lauft: {
    kraft: 0.13,
    danach: { fit: -5, form: -0.3 },
    passt: ({ d, aus, fit }) =>
      fit < MUEDE ? FALSCH : Math.max(0, 1 + (fit >= AUSGERUHT) + (aus === PRESSING) - (d > 2)),
  },
  /* Ein Schiri merkt sich, wer meckert: Ohne Anlass auswärts oder beim zweiten Mal ist er beleidigt */
  schiri: {
    kraft: 0.13,
    auswaerts: 0.08,
    karten: 0.6,
    beleidigt: 1.6,
    tribuene: { [FALSCH]: 0.5, 1: 0.3, 2: 0.1, 3: 0.1 },
    passt: ({ zuHause, neutral, fans, mal, aerger }) =>
      mal > 1 || (!aerger && !zuHause && !neutral) ? FALSCH : aerger ? 2 + (fans >= 3) : 1,
  },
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

/** Merkt sich aus einer gezeigten Tickerzeile, was für Rufe zählt: { gegentor, aerger, schuss } mit der Minute.
    Erst wenn die Zeile zu sehen war, sonst verriete ein Ruf, was gleich kommt. */
export function merkeAnlass(x, l) {
  if (l.ci == null) return;
  const A = (x.anlass ??= {}),
    eigene = l.ci === x.ci;
  if (l.sc && !eigene) A.gegentor = l.min;
  if (l.st === 2 && eigene) A.schuss = l.min;
  /* Karte gegen uns, Verletzung eines eigenen Spielers oder Elfmeter für den Gegner */
  if ((eigene && l.wen != null && (l.k === "y" || l.k === "r")) || (!eigene && l.elfer)) A.aerger = l.min;
}

/** Alles, wonach sich entscheidet, ob Ruf `k` passt. `d` eigener Vorsprung, `s` Seite (0 Heim, 1 Gast), `mal`
    der wievielte gleiche Ruf es wäre, `fans` Stimmung daheim. */
function lageVon(m, x, k, stand, min) {
  const leute = aufDemPlatz(x),
    s = m.s.indexOf(x),
    zuHause = !s && !m.neutral,
    A = x.anlass || {},
    seit = (was) => min - (A[was] ?? -Infinity);
  return {
    d: vorsprung(m, x, stand),
    s,
    neutral: !!m.neutral,
    zuHause,
    mal: (x.gerufen[k] || 0) + 1,
    min: min >= 200 ? 90 : min,
    aus: x.tac.aus,
    sw: x.tac.sw,
    fit: leute.reduce((q, p) => q + p.fit, 0) / leute.length,
    gelbe: (x.davor?.yel || x.yel).filter((id) => x.xi.includes(id)).length,
    fans: zuHause ? fanstufe(x.c) : null,
    gegentor: seit("gegentor") <= FRISCH,
    aerger: seit("aerger") <= FRISCH,
    trocken: min - (A.schuss ?? 0) >= TROCKEN,
  };
}

const passung = (k, lage) => Math.min(3, RUFE[k].passt(lage));

/** Wäre dieser Ruf jetzt komplett falsch? Dann warnt die Trainerbank. */
export const waereFalsch = (m, x, k, stand, min) => passung(k, lageVon(m, x, k, stand, min)) === FALSCH;

/** Ruft etwas aufs Feld. `stand` ist der gezeigte Spielstand: Mitten in einer Szene kann das nächste Tor schon
    berechnet sein, die Antwort darf es nicht verraten. Liefert { t, teile, kurz, gut } oder null, wenn keine Rufe mehr übrig sind. */
export function rufe(m, x, k, stand = m.g, min = 45) {
  if (!x.rufe) return null;
  const w = RUFE[k],
    lage = lageVon(m, x, k, stand, min),
    passt = passung(k, lage),
    falsch = passt === FALSCH;
  x.rufe--;
  beendeRuf(x);
  if (w.tribuene && zufall() < w.tribuene[passt] * schwanke()) {
    x.rufe = 0;
    x.tribuene = true;
    x.ruf = { rest: zufallszahl(...MINUTEN), kraft: VERUNSICHERT * schwanke(), karten: falsch ? w.beleidigt : undefined };
    return { ...antwort(m, x, SPIELTEXTE.ruftribuene), kurz: "Trainer auf der Tribüne", gut: false };
  }
  x.gerufen[k] = lage.mal;
  const erwartet = falsch ? 0 : WIRKT[passt] * ABNUTZUNG ** (lage.mal - 1),
    wirkt = erwartet * schwanke(),
    faktor = (v = 0) => 1 + v * wirkt;
  x.ruf = {
    rest: zufallszahl(...(passt > 1 ? MINUTEN : MINUTEN_KURZ)),
    kraft: falsch ? SCHADEN * schwanke() : ((!lage.zuHause && !lage.neutral && w.auswaerts) || w.kraft || 0) * wirkt,
    chancen: faktor(w.chancen),
    treffer: faktor(w.treffer),
    gegner: faktor(w.gegner),
    karten: falsch ? w.beleidigt && w.beleidigt * schwanke() : passt > 0 && w.karten ? w.karten * schwanke() : undefined,
    danach: w.danach,
  };
  const ton = falsch ? "schlecht" : erwartet > 0.6 ? "gut" : erwartet > 0.2 ? "matt" : "nix";
  return {
    ...antwort(m, x, ruftexte(k, ton, lage)),
    kurz: `„${TEXTE.rufe[k].name}“ ${{ gut: passt > 2 ? "zündet" : "wirkt", matt: "hilft", nix: "verpufft", schlecht: "geht nach hinten los" }[ton]}`,
    gut: ton === "gut" || ton === "matt",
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
    kurz: `${TEXTE.ansprachen[k].name} ${{ gut: passt > 2 ? "zündet" : "wirkt", matt: "bringt wenig", schlecht: "geht schief" }[ton]}`,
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
