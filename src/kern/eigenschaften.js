/* Was die Eigenschaften der Spieler im Spiel bewirken. Namen und Erklärungen stehen in
   `eigenschaften.json`. Jede hat eine starke Seite, keine soll ein Muss sein. Die Werte gelten bei
   normaler Übung; `grad` macht sie schwächer oder stärker. */
import { grad, spielerVon } from "./spieler.js";

/** Faktoren auf die Zahl der gegnerischen Chancen je Heißsporn und Abräumer auf dem Platz. Eine Elf
    voller Raubeine soll trotzdem nicht unschlagbar sein, deshalb die Grenze. */
const ZWEIKAMPF = { heiss: 0.92, abr: 0.91 },
  ZWEIKAMPF_GRENZE = 0.8;
/** Faktoren auf die Zahl der eigenen Chancen. */
const BELEBT = { tod: 1.05, wurf: 1.05, zauber: 1.07 };
/** So viel größer ist der Anteil der Konter mit einem Abwurfriesen im Tor. */
export const ABWURF_KONTER = 0.08;
/** … und mit einem Turbo auf dem Platz. Er ist dann oft selbst der Schütze. */
export const TURBO_KONTER = 0.05,
  TURBO_SCHUETZE = 0.5;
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
  FREISTOSS = [0.6, 1.8],
  KNIPSER = 1.25,
  EISKALT = 1.2,
  TURBO = 1.4;

/** Faktor `f`, so stark wie die Fähigkeit von `p` gerade sitzt. */
const mal = (f, p) => 1 + (f - 1) * grad(p);

/** Zuschlag auf die Stärke: Joker nach der Einwechslung, Diva in großen Spielen. */
const JOKER = 1.8,
  DIVA = 2;

/** Fliegenfänger: Zuschlag auf den Andrang beim Heimspiel und auf die Laune der Fans. */
export const PUBLIKUM = { andrang: 0.06, fan: 1 };

/** Welche Eigenschaften gerade auf dem Platz stehen und wie gut sie sitzen. Heißsporne und Abräumer
    zählen zusammen, sonst gilt der Beste. */
export function eigenschaftenVon(x) {
  const da = {};
  for (const id of x.xi) {
    const p = id != null && spielerVon(x.c, id);
    if (p?.t) da[p.t] = p.t in ZWEIKAMPF ? (da[p.t] || 0) + grad(p) : Math.max(da[p.t] || 0, grad(p));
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
  Object.entries(BELEBT).reduce((f, [t, w]) => f * (1 + (w - 1) * (da[t] || 0)), 1) *
  Math.max(ZWEIKAMPF_GRENZE, ZWEIKAMPF.heiss ** (dort.heiss || 0) * ZWEIKAMPF.abr ** (dort.abr || 0));

export const elfmeterZuschlag = (da) => ELFMETER * (da.ohr || 0);

/** Faktor auf den Kopfball, wenn `p` die Flanke schlägt. */
export const flankenfaktor = (p) =>
  p.t === "tod" ? mal(TOD_VORLAGE, p) : p.t === "flanke" ? mal(FLANKE, p) : 1;

/** Faktor auf die Trefferquote: Schütze `a`, Vorlage von `b`, Torwart `k`. */
export function trefferfaktor(art, a, b, k) {
  let f = a.t === "tod" ? mal(TOD_SCHUSS, a) : 1;
  if (art === "elfer") return a.t === "eis" ? mal(EISKALT, a) : f;
  const halten = TORWART[k?.t]?.[art === "kopf" ? 0 : 1] || 1;
  /* Wer übt, wird besser: Die Schwäche einer Katze bei Kopfbällen wächst nicht mit */
  f *= k?.t === "katze" && halten > 1 ? halten : k ? mal(halten, k) : 1;
  if (art === "frei") return f * (a.t === "frei" ? FREISTOSS[0] + (FREISTOSS[1] - FREISTOSS[0]) * grad(a) : FREISTOSS[0]);
  if (a.t === "knips") f *= mal(KNIPSER, a);
  if (art === "konter" && a.t === "turbo") f *= mal(TURBO, a);
  if (b !== a && b.t === "tod") f *= mal(TOD_VORLAGE, b);
  if (art === "kopf") {
    if (a.t === "kopf") f *= mal(KOPFBALL, a);
    if (b !== a && b.t === "flanke") f *= mal(FLANKE, b);
  }
  return f;
}
