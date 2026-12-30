/* Spielweise und Ausrichtung: was sie bewirken und wie Computervereine sie wählen */
import { SPIELWEISEN } from "../datenbank/index.js";
import { eingespieltestes, stammsystem, systemDesComputers } from "./eingespieltheit.js";
import { waehle, zufall } from "./helfer.js";
import { vereinsstaerke } from "./verein.js";

/** `chancen` und `treffer` sind Faktoren auf Zahl und Güte der eigenen Chancen, `muede` auf den
    Fitnessverlust, `kopf` und `konter` der Anteil dieser Szenen an allen Chancen. */
const WERTE = {
  kurz: { chancen: 0.92, treffer: 1.23, muede: 1, kopf: 0.2, konter: 0.12 },
  flug: { chancen: 1.06, treffer: 1, muede: 1, kopf: 0.4, konter: 0.08 },
  konter: { chancen: 1.05, treffer: 1, muede: 1, kopf: 0.15, konter: 0.27 },
  lang: { chancen: 1, treffer: 0.96, muede: 0.88, kopf: 0.25, konter: 0.12 },
};
/** Bonus auf alle Mannschaftsteile, wenn die eigene Spielweise die des Gegners schlägt. */
const GUT_GEGEN = 0.05,
  /** Dasselbe, wenn sie zum eigenen System passt. */
  PASST = 0.03;
/** Kurzpass verliert so viel Stärke je Punkt Eingespieltheit unter 50. */
const HOLPRIG = 0.003;
/** Ausrichtung `tac.aus` und Einsatz `tac.ein` als Zahl im Spielstand. 0 ist beide Male „Normal“. Pressing und
    Abgezockt kamen später dazu, deshalb sagt die Größe der Zahl nichts: immer mit diesen Namen vergleichen. */
export const MAUERN = -1,
  ALLE_VOR = 1,
  PRESSING = 2,
  AUSRICHTUNGEN = [MAUERN, 0, PRESSING, ALLE_VOR],
  BRAV = -1,
  EISENHART = 1,
  ABGEZOCKT = 2,
  EINSAETZE = [BRAV, 0, ABGEZOCKT, EISENHART];

/** Ausrichtungen: `vorn` und `hinten` sind Faktoren auf die eigenen und gegnerischen Chancen, `raum` auf die
    Treffer des Gegners, `muede` auf den Fitnessverlust, `konter` auf die Chancen eines Gegners, der auf Konter spielt.
    „Alle vor“ hilft beiden etwa gleich viel. Es lohnt sich nur, wenn man selbst deutlich mehr Chancen hat
    oder ein Tor dringend braucht. */
const AUSRICHTUNG = {
  [MAUERN]: { vorn: 0.7, hinten: 0.7, raum: 1, muede: 0.92, konter: 0.85 },
  0: { vorn: 1, hinten: 1, raum: 1, muede: 1, konter: 1 },
  [PRESSING]: { vorn: 1.14, hinten: 0.97, raum: 1.12, muede: 1.3, konter: 1.08 },
  [ALLE_VOR]: { vorn: 1.36, hinten: 1.36, raum: 1, muede: 1.12, konter: 1.25 },
};
/** Pressing stört den Aufbau der Kurzpässe, lange Bälle fliegen darüber weg: Faktor auf deren Chancen. */
const GEGEN_PRESSING = { kurz: 0.87, lang: 1.14 };

/** Einsatz: `gegner` ist der Faktor auf die Chancen des Gegners, `verletzt` auf dessen Verletzungen. `frei` und `elfer` sind
    zusätzliche Anteile von Freistößen und Elfmetern an den Chancen des Gegners, `holt` dasselbe für die eigenen. */
const NICHTS = { frei: 0, elfer: 0 };
const EINSATZ = {
  [BRAV]: { gegner: 1.06, karten: 0.45, muede: 0.8, verletzt: 0.4, frei: -0.03, elfer: -0.01, holt: NICHTS },
  0: { gegner: 1, karten: 1, muede: 1, verletzt: 1, ...NICHTS, holt: NICHTS },
  [ABGEZOCKT]: { gegner: 1, karten: 1.45, muede: 1, verletzt: 1, ...NICHTS, holt: { frei: 0.06, elfer: 0.015 } },
  [EISENHART]: { gegner: 0.86, karten: 1.8, muede: 1.2, verletzt: 1.6, frei: 0.05, elfer: 0.012, holt: NICHTS },
};
/** Zeit schinden: Faktor auf die Chancen beider Seiten bei Führung, Gleichstand und Rückstand. */
const SCHINDEN = { vorn: 0.86, remis: 0.96, hinten: 0.92 };

export const einsatz = (tac) => EINSATZ[tac.ein ?? 0];

/** Faktor auf die Trefferquote gegen `y`: Hinter dem Pressing ist Platz. */
export const raumfaktor = (y) => AUSRICHTUNG[y.tac.aus].raum;

/** Faktor durch Zeitschinden von `x`, das mit `d` Toren führt. */
const schinden = (x, d) =>
  x.tac.ein !== ABGEZOCKT ? 1 : d > 0 ? SCHINDEN.vorn : d < 0 ? SCHINDEN.hinten : SCHINDEN.remis;

/** Passt die Spielweise zum System? */
export const passtZumSystem = ({ sw, f }) => SPIELWEISEN[sw].systeme.includes(f);

/** Faktor auf den Fitnessverlust durch die gesamte Taktik. */
export const laufpensum = (tac) => spielweise(tac).muede * AUSRICHTUNG[tac.aus].muede * einsatz(tac).muede;

const STAMMWEISEN = Object.keys(SPIELWEISEN);

export const stammspielweise = () => waehle(STAMMWEISEN);

export const spielweise = (tac) => WERTE[tac.sw];

/** Welche Spielweise schlägt diese? */
export const mittelGegen = (sw) => STAMMWEISEN.find((k) => SPIELWEISEN[k].schlaegt === sw);

/** Faktor auf alle Mannschaftsteile von `x` gegen `y`. */
export const spielweisenwirkung = (x, y) =>
  (y && SPIELWEISEN[x.tac.sw].schlaegt === y.tac.sw ? 1 + GUT_GEGEN : 1) *
  (passtZumSystem(x.tac) ? 1 + PASST : 1) *
  (x.tac.sw === "kurz" ? 1 - Math.max(0, 50 - x.eing) * HOLPRIG : 1);

/** Faktor auf die Zahl der Chancen von `x` gegen `y`, wenn `x` mit `d` Toren führt. */
export const chancenfaktor = (x, y, d = 0) =>
  AUSRICHTUNG[x.tac.aus].vorn *
  AUSRICHTUNG[y.tac.aus].hinten *
  spielweise(x.tac).chancen *
  einsatz(y.tac).gegner *
  schinden(x, d) *
  schinden(y, -d) *
  (x.tac.sw === "konter" ? AUSRICHTUNG[y.tac.aus].konter : 1) *
  ((y.tac.aus === PRESSING && GEGEN_PRESSING[x.tac.sw]) || 1);

/* ---------- Computervereine ---------- */

/** Ab diesem Verhältnis der Vereinsstärken stürmt der Stärkere und mauert der Schwächere. */
const UEBERLEGEN = 1.15;
/** Fitness der Elf, unter der lange Bälle die Beine schonen sollen. */
const PLATT = 72;
/** Wie oft Computervereine auf die übliche Spielweise des Gegners eingehen. Manager werden genauer
    beobachtet: Wer nie wechselt, wird ausrechenbar. */
const STUDIERT = 0.2,
  STUDIERT_MANAGER = 0.4;

const fitness = (c) => {
  const elf = c.pl.filter((p) => c.xi.includes(p.id));
  return elf.length ? elf.reduce((s, p) => s + p.fit, 0) / elf.length : 100;
};

/** Pressing statt „Alle vor“ oder „Normal“, wenn die Beine frisch sind, und wie oft jemand grätscht oder
    schauspielert. */
const PRESST = { stark: 0.4, sonst: 0.15 },
  FRISCH = 80,
  GRAETSCHT = 0.2,
  SCHAUSPIELERT = 0.1;

/** System, Ausrichtung, Spielweise und Einsatz eines Computervereins gegen `gegner`. */
export function planDesComputers(S, ci, gegner) {
  const c = S.clubs[ci],
    g = S.clubs[gegner],
    q = vereinsstaerke(c) / vereinsstaerke(g),
    f = systemDesComputers(c),
    lage = q > UEBERLEGEN ? 1 : q < 1 / UEBERLEGEN ? -1 : 0,
    presst = lage >= 0 && fitness(c) >= FRISCH && zufall() < (lage ? PRESST.stark : PRESST.sonst),
    aus = presst ? PRESSING : lage,
    w = zufall(),
    ein = lage < 1 && w < GRAETSCHT ? EISENHART : w > 1 - SCHAUSPIELERT ? ABGEZOCKT : 0,
    manager = S.hum.some((h) => h.club === gegner);
  let sw = c.tac.sw;
  if (zufall() < (manager ? STUDIERT_MANAGER : STUDIERT)) sw = mittelGegen(g.tac.sw);
  else if (lage < 0 && zufall() < 0.35) sw = "konter";
  else if (fitness(c) < PLATT) sw = "lang";
  if (sw === "kurz" && c.eing[f] < 45) sw = "flug";
  return { f, aus, sw, ein };
}

/** Wie oft ein Gegner anders spielt, als er es sonst tut. */
const ABWEICHUNG = 0.2;

/** Was ein Computerverein üblicherweise spielt (`plan`) und was er im nächsten Spiel wirklich tut. */
export function ueberrasche(plan) {
  if (zufall() >= ABWEICHUNG) return plan;
  return {
    ...plan,
    f: zufall() < 0.5 ? stammsystem() : plan.f,
    aus: waehle(AUSRICHTUNGEN),
    sw: waehle(STAMMWEISEN.filter((k) => k !== plan.sw)),
  };
}

const AUS_TEXT = { [MAUERN]: " und mauert", [PRESSING]: " und presst früh", [ALLE_VOR]: " und stürmt mit allen Mann" },
  EIN_TEXT = { [BRAV]: ", ganz brav", [ABGEZOCKT]: ", dazu abgezockt", [EISENHART]: ", dazu eisenhart" };

/** Taktik in Worten, zum Beispiel „auf Konter und mauert, dazu eisenhart“. Der Scout kennt `ein` nicht. */
export const beschreibeTaktik = ({ sw, aus, ein }) => SPIELWEISEN[sw].text + (AUS_TEXT[aus] || "") + (EIN_TEXT[ein] || "");
