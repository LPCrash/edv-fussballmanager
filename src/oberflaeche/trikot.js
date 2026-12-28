/* Trikots am Spieltag: gut lesbare Namensschilder, unterscheidbare Mannschaften */

const WEISS = "#ffffff",
  SCHWARZ = "#111111",
  /** Kleinster Kontrast zwischen Schrift und Fläche. Knapp unter 4,5, damit Weiß auf Vereinsgrün gilt */
  LESBAR = 4.4,
  /** Ab diesem Abstand (OKLab) verwechselt man zwei Farben nicht mehr */
  VERSCHIEDEN = 0.2;

const linear = (farbe) =>
  [1, 3, 5]
    .map((i) => parseInt(farbe.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

const helligkeit = (farbe) => {
  const [r, g, b] = linear(farbe);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function kontrast(x, y) {
  const [hell, dunkel] = [helligkeit(x), helligkeit(y)].sort((a, b) => b - a);
  return (hell + 0.05) / (dunkel + 0.05);
}

function oklab(farbe) {
  const [r, g, b] = linear(farbe),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function farbabstand(x, y) {
  const a = oklab(x),
    b = oklab(y);
  return Math.hypot(...a.map((v, i) => v - b[i]));
}

/** Schrift in der Zweitfarbe, wenn man sie lesen kann, sonst schwarz oder weiß. */
export function trikot(flaeche, zweit) {
  const schrift =
      kontrast(flaeche, zweit) >= LESBAR
        ? zweit
        : kontrast(flaeche, WEISS) >= kontrast(flaeche, "#000000")
          ? WEISS
          : "#000000",
    /* Dunkler Streifen mit dunklem Rand verschwindet im schwarzen Ticker, das Schild wirkte dann eingerückt */
    unsichtbar = [schrift, zweit].every((f) => kontrast(f, "#000000") < 2);
  return { flaeche, zweit, schrift, streifen: unsichtbar ? flaeche : zweit };
}

/** Trikots für Heim und Gast. Sind die Farben zu ähnlich, tritt der Gast auswärts an:
    erst in der Zweitfarbe, notfalls in Weiß oder Schwarz. */
export function trikots(heim, gast) {
  const passt = (f) => farbabstand(heim.c1, f) >= VERSCHIEDEN,
    flaeche =
      [gast.c1, gast.c2].find(passt) ||
      [WEISS, SCHWARZ].sort((x, y) => farbabstand(heim.c1, y) - farbabstand(heim.c1, x))[0];
  return [trikot(heim.c1, heim.c2), trikot(flaeche, flaeche === gast.c1 ? gast.c2 : gast.c1)];
}

/** Farben eines Trikots als CSS-Variablen für ein style-Attribut. */
export const trikotfarben = (t) => `--fl:${t.flaeche};--zw:${t.zweit};--st:${t.streifen};--sc:${t.schrift}`;
