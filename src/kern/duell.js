/* Duelle: In jeder Torszene zählen die Werte derer, die darin vorkommen. Der Schütze misst sich mit dem Mann, der sich
   im Text in den Weg stellt, und mit dem Torwart, der Vorlagengeber hilft mit. Wie stark die Mannschaften insgesamt sind, rechnet
   schon die Spielberechnung, hier geht es nur um die Unterschiede von Mann zu Mann. */
import { begrenze } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { abwehrwert, neigung, ruhe, vorzug } from "./werte.js";

/** Je Art der Chance: womit der Schütze (`a`) und der Mitspieler (`b`) es versuchen, womit Verteidiger (`d`) und Torwart
    (`k`) dagegenhalten. `mitte` ist, was Schützen im Schnitt mitbringen, damit nicht mehr Tore fallen als ohne Duelle. */
const DUELL = {
  schuss: { a: { ab: 0.7, te: 0.3 }, b: "te", d: { zw: 1 }, k: "re", mitte: -0.2 },
  kopf: { a: { ko: 1 }, b: "te", d: { ko: 1 }, k: "st", mitte: -0.4 },
  konter: { a: { at: 0.5, ab: 0.5 }, d: { at: 0.7, zw: 0.3 }, k: "he", mitte: -0.1 },
  frei: { a: { te: 0.6, ab: 0.4 }, k: "re", mitte: 0.8 },
};
/** Was ein Punkt Unterschied an der Trefferquote ändert, je Beteiligtem. */
const SCHUETZE = 0.055,
  VORLAGE = 0.02,
  VERTEIDIGER = 0.04,
  TORWART = 0.045;
/** Steht ein Schwacher in einer starken Abwehr, sucht man ihn aus. */
const SCHWACHES_GLIED = 0.5;
/** Nerven zählen gegen Ende eines engen Spiels und in großen Spielen. */
const NERVEN = 0.07,
  ZITTERN_AB = 80;
const GRENZE = [0.65, 1.4];

const summe = (p, teile) => Object.entries(teile).reduce((s, [k, g]) => s + g * neigung(p, k), 0);
const abwehr = (p, teile) => Object.entries(teile).reduce((s, [k, g]) => s + g * abwehrwert(p, k), 0);

/** Anteil des Schützen allein. Danach sucht auch der Co-Trainer die Freistoßschützen aus. */
export const schuetzenwert = (art, a) => SCHUETZE * (summe(a, DUELL[art].a) - DUELL[art].mitte);

const schnittStaerke = (x) => {
  const da = x.xi.map((id) => spielerVon(x.c, id)).filter((p) => p && p.pos !== "T");
  return da.reduce((s, p) => s + p.s, 0) / (da.length || 1);
};

/** Muss jetzt jemand die Nerven behalten? `vorsprung` aus Sicht des Schützen. */
export const zittert = (x, min, vorsprung) => !!x.gross || (min >= ZITTERN_AB && Math.abs(vorsprung) < 2);

/** Faktor auf die Trefferquote. `b` zählt nur, wenn er ein anderer ist, `d` und `k` dürfen fehlen. */
export function duellfaktor(art, { a, b, d, k }, y, eng) {
  const t = DUELL[art];
  let f = 1 + schuetzenwert(art, a);
  if (t.b && b && b !== a) f += VORLAGE * neigung(b, t.b);
  if (t.d && d) f -= VERTEIDIGER * (abwehr(d, t.d) + SCHWACHES_GLIED * (d.s - schnittStaerke(y)));
  if (k?.pos === "T") f -= TORWART * vorzug(k, t.k);
  if (eng) f += NERVEN * (ruhe(a) - (k ? ruhe(k) / 2 : 0));
  return begrenze(f, ...GRENZE);
}

/** Der beste Köpfer aus `n` zufälligen: Bei Ecken rücken die Langen auf. */
export const besterKoepfer = (pool) => pool.reduce((a, b) => (b.s + neigung(b, "ko") > a.s + neigung(a, "ko") ? b : a));

/** Wer im Mittelfeld und hinten zweikampfstark besetzt ist, lässt weniger Chancen zu. Faktor auf die des Gegners. */
const ZWEIKAMPF = 0.05;
export function zweikampffaktor(y) {
  let s = 0,
    n = 0;
  y.xi.forEach((id, i) => {
    const p = "AM".includes(y.sl[i]) && spielerVon(y.c, id);
    if (!p) return;
    s += vorzug(p, "zw");
    n++;
  });
  return begrenze(1 - (ZWEIKAMPF * s) / (n || 1), 0.88, 1.12);
}

/** Wer gut trainiert ist, wird langsamer müde. Faktor auf den Kraftverlust. */
const AUSDAUER = 0.06;
export const ausdauer = (p) => (p.pos === "T" ? 1 : begrenze(1 - AUSDAUER * vorzug(p, "at"), 0.8, 1.2));
