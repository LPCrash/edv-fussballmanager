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
/** Co-Trainer: zusätzlicher Lerneffekt, wie viel die anderen Systeme noch verlernen, Form pro Woche und
    Chance je Spielminute, die Taktik des Gegners zu erkennen. */
const CO_LERNEN = [0, 0.03, 0.05, 0.08],
  CO_VERLERNEN = [1, 0.8, 0.6, 0.4],
  CO_FORM = [0, 0.03, 0.06, 0.1],
  CO_BLICK = [0, 0.02, 0.05, 0.1];
/** … und wie oft er für einen Standard wirklich den Besten vorschlägt, je Aufgabe und Woche. Ohne ihn rät
    der Zeugwart. */
const CO_STANDARDS = [0.4, 0.55, 0.7, 0.85];
/** Physio: Chance, eine frische Verletzung sofort zu lindern, dann jede Woche auf eine Woche weniger,
    dazu zusätzliche Fitness pro Woche und der Anteil, um den er den Einbruch nach einer Verletzung mildert. */
const PHYSIO_FRISCH = [0, 0.05, 0.1, 0.2],
  PHYSIO_HEILUNG = [0, 0.15, 0.3, 0.45],
  PHYSIO_FITNESS = [0, 0.3, 0.5, 0.8],
  PHYSIO_MILDERT = [0, 0.15, 0.25, 0.35];
/** Wöchentliche Chance auf +0,1 Stärke für Spieler unter 24 und Zuschlag für Nachrücker. */
const JUGEND_TALENT = [0, 0.05, 0.08, 0.12],
  JUGEND_NACHWUCHS = [0, 0.3, 0.6, 0.9];
/** Wie oft sich der Co-Trainer nach dem Spiel beim Urteil über den Plan verschätzt. */
const CO_IRRTUM = [0, 0.25, 0.15, 0.06];
/** Wie oft der Scout nicht danebenliegt. Ob der Gegner dann auch so spielt, weiß selbst der beste nicht. */
const SCOUT_TREFFER = [0, 0.65, 0.8, 0.92];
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

/** Chance je Spielminute, dass der Co-Trainer sieht, was der Gegner spielt. */
export const blickDesCoTrainers = (h) => CO_BLICK[koennen(h, "co")];

/** Wie oft der Vorschlag für einen Standard der beste ist, siehe standards.js. */
export const blickFuerStandards = (h) => CO_STANDARDS[koennen(h, "co")];

/** Chance, dass das Urteil über den Plan danebenliegt, siehe `meinungZumPlan`. */
export const irrtumDesCoTrainers = (h) => CO_IRRTUM[koennen(h, "co")];

export const verlernfaktor = (h) => CO_VERLERNEN[koennen(h, "co")];

/** Anteil, um den Form und Fitness nach einer Verletzung weniger einbrechen, siehe verletzung.js. */
export const milderung = (h) => PHYSIO_MILDERT[koennen(h, "physio")];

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
    if (p.age < 24 && zufall() < talent) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
  }
}

/** Nach einem Spiel legt der Physio Hand an. `p.nu` heißt: gerade erst verletzt. Liefert Meldungen für
    die Zeitung, wenn er eine frische Verletzung lindert oder jemanden früher gesund bekommt. */
export function behandle(h, c, nurFrisch) {
  const physio = mitarbeiterAuf(h, "physio"),
    news = [];
  if (!physio) return news;
  for (const p of c.pl) {
    /* Die letzte Woche heilt von selbst */
    if (!p.inj || (!p.nu && (nurFrisch || p.inj === 1)) || zufall() >= (p.nu ? PHYSIO_FRISCH : PHYSIO_HEILUNG)[physio.koennen]) continue;
    p.inj--;
    if (p.nu) news.push(fuelleMeldung(p.inj ? "gelindert" : "sofort", physio, p));
    /* In dieser Woche heilt ohnehin eine Woche ab, siehe `heile` in woche.js */
    else if (p.inj === 1) news.push(fuelleMeldung("frueher", physio, p));
  }
  return news;
}

const fuelleMeldung = (art, physio, p) =>
  waehle(MITARBEITER.behandlung[art]).replace("{n}", physio.name).replace("{p}", p.n);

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
  for (const k of ["fan", "board"]) if (w[k]) aendereStimmung(c, k, w[k], `Dank ${p.name}`);
  for (const k of ["form", "fit"]) if (w[k]) aendereAlle(c, k, w[k]);
  return p.macke.meldung.replace("{n}", p.name);
}
