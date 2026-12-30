/* Der Trainer eines Computervereins im laufenden Spiel: Er schaut alle paar Minuten hin und reagiert auf
   Spielstand, Platzverweise und die Taktik des Gegners. */
import { SPIELWEISEN } from "../datenbank/index.js";
import { stelleUmAuf } from "./aufstellung.js";
import { eingespieltImSpiel } from "./eingespieltheit.js";
import { zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { schlecht } from "./system.js";
import { ABGEZOCKT, ALLE_VOR, BRAV, EISENHART, MAUERN, PRESSING, mittelGegen } from "./spielweise.js";

/** So wahrscheinlich denkt er in einer Minute nach, im Schnitt also alle acht Minuten. Vorher schaut er zu. */
const HINSEHEN = 0.12,
  ZUSCHAUEN = 15;
/** Systemwechsel: höchstens so viele je Spiel, mit so vielen Minuten Abstand, und nur bei so viel Gewinn. */
const WECHSEL = 2,
  ABSTAND = 12,
  LOHNT = 0.07;
/** Wie sehr der Spielstand offensive oder defensive Systeme bevorzugt. */
const DRANG = 0.9;
/** So oft geht er auf eine Spielweise ein, die seine schlägt, und höchstens einmal je Spiel. */
const EINSTELLEN = 0.5;
/** Kurzpass nur, wenn das System halbwegs sitzt. */
const KURZPASS_AB = 45;

/** Wechselt das System von `x`, ohne einen Wechsel zu verbrauchen. Setzt nur neue Objekte ein, damit Kopien
    von `x` unberührt bleiben. Gilt für Manager und Computervereine. */
export function stelleSystemUm(x, f) {
  if (f === x.tac.f) return;
  Object.assign(x, stelleUmAuf(x, f), { eing: eingespieltImSpiel(x.c, f), tac: { ...x.tac, f } });
}

/** Zählt die Minute für das gerade gespielte System. */
export const merkeMinute = (x) => {
  if (x.zeit) x.zeit[x.tac.f] = (x.zeit[x.tac.f] || 0) + 1;
};

/** Unter dieser Fitness im Schnitt hört er mit dem Pressing auf. */
const PUSTE = 74;
const erschoepft = (x) => {
  const elf = x.xi.map((id) => spielerVon(x.c, id)).filter(Boolean);
  return elf.reduce((s, p) => s + p.fit, 0) < PUSTE * elf.length;
};

const aufDemPlatz = (x) => x.xi.filter((id) => id != null).length;

/** Was Spielstand `d`, Minute und Überzahl verlangen: Ausrichtung, Einsatz und wie dringend ein Tor her
    muss (`drang` 1) oder verhindert werden soll (-1). */
export function plane(x, y, d, min) {
  const mehr = aufDemPlatz(x) - aufDemPlatz(y),
    aus = x.plan === PRESSING && erschoepft(x) ? 0 : x.plan,
    normal = { aus, ein: x.einsatz ?? 0, drang: 0 };
  if (d < 0) {
    if (min >= 65 || (d < -1 && min > 45)) return { ...normal, aus: ALLE_VOR, drang: 1 };
    return { ...normal, aus: mehr > 0 ? ALLE_VOR : aus === MAUERN ? 0 : aus };
  }
  if (d > 0) {
    /* Klar vorn: Kräfte schonen. Knapp vorn: Am Ende wird gegrätscht oder Zeit geschunden. */
    if (d > 2) return { aus: 0, ein: min > 60 ? BRAV : normal.ein, drang: 0 };
    if (min >= 70) {
      const knapp = d === 1 && min >= 80;
      return { aus: MAUERN, ein: !knapp ? normal.ein : x.ci % 2 ? ABGEZOCKT : EISENHART, drang: -1 };
    }
    return { ...normal, aus: mehr < 0 || aus === MAUERN ? MAUERN : 0 };
  }
  if (mehr) return { ...normal, aus: mehr > 0 ? ALLE_VOR : MAUERN, drang: min >= 60 ? Math.sign(mehr) : 0 };
  return normal;
}

/** Welche Systeme er bei Rückstand, bei Führung oder Gleichstand überhaupt in Betracht zieht. */
const OFFENSIV = ["4-3-3", "3-4-3", "4-2-4", "3-5-2"],
  DEFENSIV = ["5-3-2", "4-5-1", "5-4-1"];
const kandidaten = (drang, gegen) => (drang > 0 ? OFFENSIV : drang < 0 ? DEFENSIV : schlecht(gegen));

/** Das beste andere System, wenn es sich lohnt. `ordnung` bewertet eine Aufstellung (spielberechnung.js). */
function besseresSystem(x, y, drang, ordnung) {
  const wert = (q) => ordnung(q, y, drang * DRANG);
  let best = { wert: wert(x) + LOHNT };
  for (const f of kandidaten(drang, y.tac.f)) {
    if (f === x.tac.f) continue;
    const q = { ...x };
    stelleSystemUm(q, f);
    const w = wert(q);
    if (w > best.wert) best = { wert: w, f };
  }
  return best.f;
}

/** Eine Minute im Kopf des Trainers. Liefert `true`, wenn er das System gewechselt hat. */
export function denkeNach(x, y, d, min, ordnung) {
  if (min < ZUSCHAUEN || (min !== 46 && min !== 70 && zufall() >= HINSEHEN)) return false;
  const { drang, ...wunsch } = plane(x, y, d, min);
  Object.assign(x.tac, wunsch);
  if (d <= 0 && !x.eingestellt && SPIELWEISEN[y.tac.sw].schlaegt === x.tac.sw && zufall() < EINSTELLEN) {
    const sw = mittelGegen(y.tac.sw);
    if (sw !== "kurz" || x.eing >= KURZPASS_AB) {
      x.tac.sw = sw;
      x.eingestellt = 1;
    }
  }
  const u = x.umgestellt || { mal: 0, min: -ABSTAND };
  if (u.mal >= WECHSEL || min - u.min < ABSTAND) return false;
  /* Ohne Not bleibt er bei dem, was sitzt */
  if (!drang && !(d <= 0 && schlecht(x.tac.f).includes(y.tac.f))) return false;
  /* Dieselbe Lage durchdenkt er nur einmal, die Rechnung ist teuer */
  const lage = [x.tac.f, y.tac.f, Math.sign(drang), aufDemPlatz(x)].join("/");
  if (x.durchdacht === lage) return false;
  x.durchdacht = lage;
  const f = besseresSystem(x, y, drang, ordnung);
  if (!f) return false;
  stelleSystemUm(x, f);
  x.umgestellt = { mal: u.mal + 1, min };
  return true;
}
