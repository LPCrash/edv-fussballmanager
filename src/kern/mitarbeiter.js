/* Mitarbeiter: einstellen, entlassen, was sie jede Woche bewirken und kosten.
   Sie gehören zum Manager (`h.mit`: Posten → Kürzel) und ziehen bei einer Entlassung mit ihm um. */
import { MITARBEITER } from "../datenbank/index.js";
import { ligadaten, ligaVon } from "./liga.js";
import { buche } from "./finanzen.js";
import { lerne } from "./eingespieltheit.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { aendereForm } from "./spieler.js";
import { schaetzeTalent } from "./talent.js";
import { aendereAlle, aendereStimmung } from "./verein.js";

/* Alle Werte nach Können: Platz 0 heißt „Posten unbesetzt“, danach ein bis drei Sterne. */
/** Co-Trainer: zusätzlicher Lerneffekt, wie viel die anderen Systeme noch verlernen, Form pro Woche. */
const CO_LERNEN = [0, 0.03, 0.05, 0.08],
  CO_VERLERNEN = [1, 0.8, 0.6, 0.4],
  CO_FORM = [0, 0.03, 0.06, 0.1];
/** Chance auf eine Woche weniger Verletzung und zusätzliche Fitness pro Woche. */
const PHYSIO_HEILUNG = [0, 0.3, 0.5, 0.75],
  PHYSIO_FITNESS = [0, 0.3, 0.5, 0.8];
/** Wöchentliche Chance auf +0,1 Stärke für Spieler unter 24 und Zuschlag für Nachrücker. */
const JUGEND_TALENT = [0, 0.05, 0.08, 0.12],
  JUGEND_NACHWUCHS = [0, 0.3, 0.6, 0.9];
/** Wie oft der Scout die richtige Schwachstelle meldet. */
const SCOUT_TREFFER = [0, 0.7, 0.85, 1];
/** Chance pro Woche und Mitarbeiter, dass eine Macke zuschlägt. Höchstens eine pro Woche. */
const MACKE = 0.08;
const ABFINDUNG_WOCHEN = 2;
const ANGEBOTE = 3;

const person = (id) => MITARBEITER.personen.find((p) => p.id === id);

/** Wer den Posten besetzt, sonst undefined. */
export const mitarbeiterAuf = (h, posten) => person(h.mit?.[posten]);

const koennen = (h, posten) => mitarbeiterAuf(h, posten)?.koennen || 0;

/** Wochengehalt; in den unteren Ligen sind alle bescheidener. */
export const wochengehalt = (S, h, p) => Math.round(p.gehalt * ligadaten(ligaVon(S, h.club).id).geld);

export const personalkosten = (S, h) =>
  Object.keys(MITARBEITER.posten).reduce((s, k) => {
    const p = mitarbeiterAuf(h, k);
    return s + (p ? wochengehalt(S, h, p) : 0);
  }, 0);

export const abfindung = (S, h, p) => ABFINDUNG_WOCHEN * wochengehalt(S, h, p);

/** Bis zu drei Bewerber, die bei keinem Manager arbeiten. Jede Saison rückt die Liste weiter. */
export function bewerber(S, posten) {
  const alle = MITARBEITER.personen.filter((p) => p.posten === posten),
    ab = (S.season - 1) % alle.length;
  return [...alle.slice(ab), ...alle.slice(0, ab)]
    .filter((p) => !S.hum.some((h) => h.mit?.[posten] === p.id))
    .slice(0, ANGEBOTE);
}

export function stelleEin(S, h, id) {
  const p = person(id);
  if (!p || mitarbeiterAuf(h, p.posten) || !bewerber(S, p.posten).includes(p)) return;
  h.mit = { ...h.mit, [p.posten]: id };
}

export function entlasse(S, h, posten) {
  const p = mitarbeiterAuf(h, posten);
  if (!p) return;
  buche(S, h, "personal", -abfindung(S, h, p));
  delete h.mit[posten];
}

export const trefferquote = (h) => SCOUT_TREFFER[koennen(h, "scout")];

export const verlernfaktor = (h) => CO_VERLERNEN[koennen(h, "co")];

export const nachwuchsbonus = (h) => JUGEND_NACHWUCHS[koennen(h, "jugend")];

/** Wie gut man die Spieler kennt, die dieser Posten einschätzt, von 0 (geraten) bis 4 (sehr gut).
    Die eigene Mannschaft sieht man jeden Tag, deshalb eine Stufe mehr als bei Fremden und Jugend. */
export const kenntnis = (h, posten) => koennen(h, posten) + (posten === "co" ? 1 : 0);

/** Talent in fünf Stufen, wie es die Mitarbeiter dieses Managers sehen: der Co-Trainer („co“) bei der
    eigenen Mannschaft, der Jugendleiter („jugend“) beim Nachwuchs, der Scout („scout“) bei Fremden. */
export const geschaetztesTalent = (h, p, posten) => schaetzeTalent(p, kenntnis(h, posten));

/** Die wöchentliche Arbeit aller Mitarbeiter eines Managers. */
export function arbeite(h, c) {
  const physio = koennen(h, "physio"),
    form = CO_FORM[koennen(h, "co")],
    talent = JUGEND_TALENT[koennen(h, "jugend")];
  lerne(c, c.tac.f, CO_LERNEN[koennen(h, "co")]);
  for (const p of c.pl) {
    aendereForm(p, form);
    p.fit = begrenze(p.fit + PHYSIO_FITNESS[physio], 30, 100);
    /* `nu`: im letzten Spiel verletzt, da hilft auch der beste Physio noch nicht */
    if (p.inj && !p.nu && zufall() < PHYSIO_HEILUNG[physio]) p.inj--;
    if (p.age < 24 && zufall() < talent) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
  }
}

/** Ab und zu schlägt eine Macke zu. Liefert die Meldung für die Zeitung oder null. */
export function macke(S, h) {
  const team = Object.keys(MITARBEITER.posten)
    .map((k) => mitarbeiterAuf(h, k))
    .filter(Boolean);
  if (zufall() >= MACKE * team.length) return null;
  const p = waehle(team),
    c = S.clubs[h.club],
    w = p.macke.wirkung;
  if (w.geld) buche(S, h, "sonst", Math.round(w.geld * ligadaten(ligaVon(S, h.club).id).geld));
  for (const k of ["fan", "board"]) if (w[k]) aendereStimmung(c, k, w[k]);
  for (const k of ["form", "fit"]) if (w[k]) aendereAlle(c, k, w[k]);
  return p.macke.meldung.replace("{n}", p.name);
}
