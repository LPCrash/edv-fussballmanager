/* Karten und Sperren, für jeden Wettbewerb getrennt. Jeder Spieler hat drei Konten: Liga (L),
   PUH-Pokal (P) und Europapokal (E). Das Konto der Liga heißt `yel` und `sus` wie früher das
   gemeinsame, deshalb laufen ältere Spielstände damit einfach weiter. */
import { POKALE } from "../datenbank/index.js";
import { waehleNachGewicht } from "./helfer.js";

/** `grenze`: Bei so vielen Gelben ist ein Spiel Pause. `wo` steht in der Aufstellung dabei. */
const KONTEN = {
  L: { gelb: "yel", sperre: "sus", grenze: 5, wo: "" },
  P: { gelb: "yelP", sperre: "susP", grenze: 2, wo: "im Pokal" },
  E: { gelb: "yelE", sperre: "susE", grenze: 3, wo: "in Europa" },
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

/** Sperrt mindestens für so viele Spiele, etwa nach einem Ereignis im Büro. */
export const sperre = (p, konto, spiele) => (p[KONTEN[konto].sperre] = Math.max(sperreVon(p, konto), spiele));

export const waehleVergehen = (p) =>
  waehleNachGewicht({ ...VERGEHEN, ...("MS".includes(p.pos) && { notbremse: NOTBREMSE_VORN }) });

/** Nach dem Abpfiff einer Partie auf diesem Konto: Ein Spiel der Sperre ist abgesessen, neue kommen
    dazu. Kommt Rot zur letzten Gelben, zählt nur Rot, und der Spieler steht wieder kurz vor der Grenze. */
export function verbucheKarten(p, konto) {
  const { gelb, sperre: s, grenze } = KONTEN[konto];
  if (p[s]) p[s]--;
  if (p.red) {
    p[s] = SPERREN[p.red] || SPERRE_FRUEHER;
    if (p[gelb] >= grenze) p[gelb] = grenze - 1;
    delete p.red;
  }
  if (p[gelb] >= grenze) {
    p[gelb] = 0;
    p[s] = 1;
  }
}

/** Im Sommer ist alles vergeben und vergessen. */
export function loescheKarten(p) {
  for (const k of ["P", "E"]) {
    delete p[KONTEN[k].gelb];
    delete p[KONTEN[k].sperre];
  }
  Object.assign(p, { yel: 0, sus: 0 });
}
