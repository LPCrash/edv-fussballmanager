/* Was die Eigenschaften der Spieler im Spiel bewirken. Namen und Erklärungen stehen in
   `eigenschaften.json`. Jede hat eine starke Seite, keine soll ein Muss sein. */
import { spielerVon } from "./spieler.js";

/** Faktoren auf die Zahl der gegnerischen Chancen je Heißsporn und Abräumer auf dem Platz. Eine Elf
    voller Raubeine soll trotzdem nicht unschlagbar sein, deshalb die Grenze. */
const ZWEIKAMPF = { heiss: 0.92, abr: 0.91 },
  ZWEIKAMPF_GRENZE = 0.8;
/** Faktoren auf die Zahl der eigenen Chancen. */
const BELEBT = { tod: 1.05, wurf: 1.05 };
/** So viel größer ist der Anteil der Konter mit einem Abwurfriesen im Tor. */
export const ABWURF_KONTER = 0.08;
/** So viele zusätzliche Elfmeter je Chance holt ein Schlitzohr heraus. */
const ELFMETER = 0.025;
/** Gelb für eine Schwalbe, Wahrscheinlichkeit je Minute. */
export const SCHWALBE = 0.0015;

/** Faktoren auf die Trefferquote des Gegners je Torwart, für Kopfbälle und alles andere. */
const TORWART = { raum: [0.68, 1], katze: [1.2, 0.86], fliege: [1.04, 1.04] };
/** Abzug von der Trefferquote beim Elfmeter gegen einen Elfmeterkiller. */
export const ELFMETERKILLER = 0.3;

/** Chancentod: trifft selbst seltener, dafür ist jede Vorlage besser und er gibt sie öfter. */
const TOD_SCHUSS = 0.7,
  TOD_VORLAGE = 1.12;
export const TOD_LEGT_AUF = 0.5;
const KOPFBALL = 1.6,
  FLANKE = 1.3,
  FREISTOSS = [0.6, 1.8];

/** Zuschlag auf die Stärke: Joker nach der Einwechslung, Diva in großen Spielen. */
const JOKER = 1.8,
  DIVA = 2;

/** Fliegenfänger: Zuschlag auf den Andrang beim Heimspiel und auf die Laune der Fans. */
export const PUBLIKUM = { andrang: 0.06, fan: 1 };

/** Welche Eigenschaften gerade auf dem Platz stehen und wie oft. */
export function eigenschaftenVon(x) {
  const da = {};
  for (const id of x.xi) {
    const t = id != null && spielerVon(x.c, id)?.t;
    if (t) da[t] = (da[t] || 0) + 1;
  }
  return da;
}

export const spielerMit = (x, t, ausser) =>
  x.xi.map((id) => spielerVon(x.c, id)).find((p) => p && p.t === t && p !== ausser);

/** Zuschlag auf die Stärke eines Spielers, der von der Lage im Spiel abhängt. */
export const zuschlag = (x, p) =>
  p.t === "joker" && x.on.includes(p.id) ? JOKER : p.t === "diva" && x.gross ? DIVA : 0;

/** Faktor auf die Zahl der Chancen; `da` sind die eigenen, `dort` die gegnerischen Eigenschaften. */
export const eigenschaftenChancen = (da, dort) =>
  (da.tod ? BELEBT.tod : 1) *
  (da.wurf ? BELEBT.wurf : 1) *
  Math.max(ZWEIKAMPF_GRENZE, ZWEIKAMPF.heiss ** (dort.heiss || 0) * ZWEIKAMPF.abr ** (dort.abr || 0));

export const elfmeterZuschlag = (da) => (da.ohr ? ELFMETER : 0);

/** Faktor auf die Trefferquote: Schütze `a`, Vorlage von `b`, Torwart `k`. */
export function trefferfaktor(art, a, b, k) {
  let f = a.t === "tod" ? TOD_SCHUSS : 1;
  if (art === "elfer") return f;
  f *= TORWART[k?.t]?.[art === "kopf" ? 0 : 1] || 1;
  if (art === "frei") return f * FREISTOSS[+(a.t === "frei")];
  if (b !== a && b.t === "tod") f *= TOD_VORLAGE;
  if (art === "kopf") {
    if (a.t === "kopf") f *= KOPFBALL;
    if (b !== a && b.t === "flanke") f *= FLANKE;
  }
  return f;
}
