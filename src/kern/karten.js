/* Karten und Sperren, für jeden Wettbewerb getrennt. Jeder Spieler hat drei Konten: Liga (L),
   DAU-Pokal (P) und Europapokal (E). Das Konto der Liga heißt `yel` und `sus` wie früher das
   gemeinsame, deshalb laufen ältere Spielstände damit einfach weiter. */
import { POKALE } from "../datenbank/index.js";
import { waehleNachGewicht } from "./helfer.js";

/** `grenze`: Bei so vielen Gelben ist ein Spiel Pause. `wo` steht in der Aufstellung dabei.
    `rot` merkt sich, dass die Sperre von einem Platzverweis stammt. */
const KONTEN = {
  L: { gelb: "yel", sperre: "sus", rot: "rotL", grenze: 5, wo: "" },
  P: { gelb: "yelP", sperre: "susP", rot: "rotP", grenze: 2, wo: "im Pokal" },
  E: { gelb: "yelE", sperre: "susE", rot: "rotE", grenze: 3, wo: "in Europa" },
};

/** Spiele Pause nach einem Platzverweis. */
export const SPERREN = { gelbrot: 1, notbremse: 2, foul: 3, taetlich: 4 };
/** Spielstände bis 0.2.11.1 merken sich an einem laufenden Spiel nur, dass es Rot gab. */
const SPERRE_FRUEHER = 2;

/** Wofür es glatt Rot gibt. Letzte Männer stehen meistens hinten. */
const VERGEHEN = { notbremse: 45, foul: 40, taetlich: 10 },
  NOTBREMSE_VORN = 15;

/** Zu welchem Konto eine Partie gehört. `wb` ist die Liga, der Pokal oder "test". */
export const kontoVon = (wb) => (wb === "P" ? "P" : POKALE[wb] ? "E" : "L");

export const gelbeVon = (p, konto = "L") => p[KONTEN[konto].gelb] || 0;
export const sperreVon = (p, konto = "L") => p[KONTEN[konto].sperre] || 0;
export const kontoname = (konto) => KONTEN[konto].wo;

/** Mit der nächsten Gelben droht die Sperre. */
export const istVorbelastet = (p, konto) => gelbeVon(p, konto) >= KONTEN[konto].grenze - 1;

export const gibGelb = (p, konto) => (p[KONTEN[konto].gelb] = gelbeVon(p, konto) + 1);

/** Bei Gelb-Rot zählt nur die Sperre: Die Gelbe aus diesem Spiel wird gestrichen. */
export const streicheGelb = (p, konto) => (p[KONTEN[konto].gelb] = Math.max(0, gelbeVon(p, konto) - 1));

/** Sperrt mindestens für so viele Spiele, etwa nach einem Ereignis im Büro. */
export const sperre = (p, konto, spiele) => (p[KONTEN[konto].sperre] = Math.max(sperreVon(p, konto), spiele));

/** Merkt sich an der Mannschaft `x` die Minute einer Karte, `platz` ist 0 für Gelb und 1 für Platzverweise. */
export const merkeKarte = (x, p, platz, min) => (((x.wann ??= {})[p.id] ??= [])[platz] = min);

/** Alle Karten der Mannschaft `x` im laufenden Spiel nach Minuten: [Name, Art, Minute], Art ist "gelb",
    "gelbrot" oder "rot". Bei Gelb-Rot entfällt die erste Gelbe. Die Minute ist null, wenn das Spiel vor 0.2.16.5
    begonnen hat. Karten ab der Minute `vor` fehlen. Nur gültig, bis `verbucheKarten` lief. */
export function kartenIm(x, vor = Infinity) {
  const minute = (p, platz) => x.wann?.[p.id]?.[platz] ?? null,
    zeile = (p, art) => [p.n, art, minute(p, art === "gelb" ? 0 : 1)];
  return x.c.pl
    .flatMap((p) => {
      const rot = x.off.includes(p.id) && p.red && minute(p, 1) < vor && (p.red === "gelbrot" ? "gelbrot" : "rot");
      return [...(x.yel.includes(p.id) && minute(p, 0) < vor && rot !== "gelbrot" ? [zeile(p, "gelb")] : []), ...(rot ? [zeile(p, rot)] : [])];
    })
    .sort((a, b) => a[2] - b[2]);
}

export const waehleVergehen = (p) =>
  waehleNachGewicht({ ...VERGEHEN, ...("MS".includes(p.pos) && { notbremse: NOTBREMSE_VORN }) });

/** Nach dem Abpfiff einer Partie auf diesem Konto: Ein Spiel der Sperre ist abgesessen, neue kommen
    dazu. Kommt Rot zur letzten Gelben, zählt nur Rot, und der Spieler steht wieder kurz vor der Grenze. */
export function verbucheKarten(p, konto) {
  const { gelb, sperre: s, rot, grenze } = KONTEN[konto];
  if (p[s]) p[s]--;
  if (!p[s]) delete p[rot];
  if (p.red) {
    p[s] = SPERREN[p.red] || SPERRE_FRUEHER;
    p[rot] = 1;
    if (p[gelb] >= grenze) p[gelb] = grenze - 1;
    delete p.red;
  }
  if (p[gelb] >= grenze) {
    p[gelb] = 0;
    p[s] = 1;
  }
}

/** Stammt die laufende Sperre von einem Platzverweis? Spielstände bis 0.2.11.1 merken sich das nicht,
    dort dauern nur Rotsperren länger als ein Spiel. */
const istRotsperre = (p, { sperre: s, rot }) => !!p[rot] || p[s] > 1;

/** Im Sommer verfallen Gelbe Karten und Gelbsperren. Der Rest einer Rotsperre gilt weiter, bis der
    Verein wieder in diesem Wettbewerb spielt. Fehlende Werte heißen null, das spart Speicher. */
export function kartenImSommer(p) {
  for (const k of Object.values(KONTEN)) {
    delete p[k.gelb];
    if (istRotsperre(p, k)) p[k.rot] = 1;
    else delete p[k.sperre];
  }
  p.yel = 0;
  p.sus ||= 0;
}
