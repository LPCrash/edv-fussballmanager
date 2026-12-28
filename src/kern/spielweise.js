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
  lang: { chancen: 1, treffer: 0.9, muede: 0.88, kopf: 0.25, konter: 0.12 },
};
/** Bonus auf alle Mannschaftsteile, wenn die eigene Spielweise die des Gegners schlägt. */
const GUT_GEGEN = 0.05;
/** Kurzpass verliert so viel Stärke je Punkt Eingespieltheit unter 50. */
const HOLPRIG = 0.003;
/** Konterspiel gegen „Mauern“, „Normal“, „Alle vor“: Faktor auf die eigenen Chancen. */
const KONTER = [0.85, 1, 1.25];

/** Ausrichtung „Mauern“, „Normal“, „Alle vor“: Faktor auf eigene und gegnerische Chancen.
    „Alle vor“ hilft dem Gegner mehr als einem selbst. Es lohnt sich nur, wenn man selbst deutlich
    mehr Chancen hat oder ein Tor dringend braucht. */
const VORN = [0.78, 1, 1.25],
  HINTEN = [0.82, 1, 1.22];

const STAMMWEISEN = Object.keys(SPIELWEISEN);

export const stammspielweise = () => waehle(STAMMWEISEN);

export const spielweise = (tac) => WERTE[tac.sw];

/** Welche Spielweise schlägt diese? */
export const mittelGegen = (sw) => STAMMWEISEN.find((k) => SPIELWEISEN[k].schlaegt === sw);

/** Faktor auf alle Mannschaftsteile von `x` gegen `y`. */
export const spielweisenwirkung = (x, y) =>
  (y && SPIELWEISEN[x.tac.sw].schlaegt === y.tac.sw ? 1 + GUT_GEGEN : 1) *
  (x.tac.sw === "kurz" ? 1 - Math.max(0, 50 - x.eing) * HOLPRIG : 1);

/** Faktor auf die Zahl der Chancen von `x` gegen `y`. */
export const chancenfaktor = (x, y) =>
  VORN[x.tac.aus + 1] *
  HINTEN[y.tac.aus + 1] *
  spielweise(x.tac).chancen *
  (x.tac.sw === "konter" ? KONTER[y.tac.aus + 1] : 1);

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

/** System, Ausrichtung und Spielweise eines Computervereins gegen `gegner`. */
export function planDesComputers(S, ci, gegner) {
  const c = S.clubs[ci],
    g = S.clubs[gegner],
    q = vereinsstaerke(c) / vereinsstaerke(g),
    f = systemDesComputers(c),
    aus = q > UEBERLEGEN ? 1 : q < 1 / UEBERLEGEN ? -1 : 0,
    manager = S.hum.some((h) => h.club === gegner);
  let sw = c.tac.sw;
  if (zufall() < (manager ? STUDIERT_MANAGER : STUDIERT)) sw = mittelGegen(g.tac.sw);
  else if (aus < 0 && zufall() < 0.35) sw = "konter";
  else if (fitness(c) < PLATT) sw = "lang";
  if (sw === "kurz" && c.eing[f] < 45) sw = "flug";
  return { f, aus, sw };
}

/** Computervereine reagieren in der Schlussphase auf den Spielstand `d` (eigene minus gegnerische Tore). */
export function reagiere(x, y, d) {
  x.tac.aus = d < 0 ? 1 : d > 0 ? -1 : x.plan;
  if (d < 0 && SPIELWEISEN[y.tac.sw].schlaegt === x.tac.sw) x.tac.sw = mittelGegen(y.tac.sw);
}

/** Wie oft ein Gegner anders spielt, als er es sonst tut. */
const ABWEICHUNG = 0.2;

/** Was ein Computerverein üblicherweise spielt (`plan`) und was er im nächsten Spiel wirklich tut. */
export function ueberrasche(plan) {
  if (zufall() >= ABWEICHUNG) return plan;
  return {
    f: zufall() < 0.5 ? stammsystem() : plan.f,
    aus: waehle([-1, 0, 1]),
    sw: waehle(STAMMWEISEN.filter((k) => k !== plan.sw)),
  };
}

/** Spielweise und Ausrichtung in Worten, zum Beispiel „auf Konter und mauert“. */
export const beschreibeTaktik = ({ sw, aus }) =>
  SPIELWEISEN[sw].text + (aus > 0 ? " und stürmt mit allen Mann" : aus < 0 ? " und mauert" : "");
