/* Jugend: Vor jeder Saison stehen ein bis zwei Talente vor der Tür, die ein Manager übernehmen kann.
   Ein Angebot ist { p, auf, urteil } in `h.jugend`. Es gilt bis zum Ende der Vorbereitung. */
import { JUGEND } from "../datenbank/index.js";
import { ergaenzeElf } from "./aufstellung.js";
import { begrenze, mische, waehle, zufall, zufallszahl } from "./helfer.js";
import { JE_POSITION, anzahl, frischeIds, nimmAuf, zugangVerboten } from "./kader.js";
import { geschaetztesTalent, nachwuchsbonus } from "./mitarbeiter.js";
import { neuerSpieler } from "./spieler.js";
import { vereinsstaerke } from "./verein.js";
import { werteVon } from "./werte.js";

/** So oft kommen zwei statt einem. */
const ZWEI = 0.5;
/** Abstand zur Mannschaft und wie weit die Stärke streut. */
const ABSTAND = 1.7,
  STREUUNG = 0.6;
/** Einfluss der heutigen Mannschaft und des Jugendleiters auf die Stärke der Angebote. */
const MANNSCHAFT = 0.25,
  JUGENDLEITER = 1 / 3;
/** Zuschlag auf die Stärke von heute je nach wahrem Talent. Wer viel verspricht, kann noch wenig. */
const ZUSCHLAG = { 1: 0.3, 2: 0.15, 3: 0, 4: -0.15, 5: -0.3 };

/** Positionen für die Neuen: lieber dort, wo noch Platz ist, und selten ein Torwart. */
function positionen(c) {
  const platz = (pos) => anzahl(c, pos) < JE_POSITION[pos][1],
    wahl = mische([..."AMS"]);
  wahl.splice(zufall() < 0.4 ? zufallszahl(0, 1) : 3, 0, "T");
  return wahl.sort((a, b) => platz(b) - platz(a));
}

export function neueJugend(S, h) {
  frischeIds(S);
  const c = S.clubs[h.club],
    /* Vor allem der Verein zählt, nicht die heutige Mannschaft, sonst schaukelt sich beides hoch */
    niveau =
      (c.base + 0.4) * (1 - MANNSCHAFT) + vereinsstaerke(c) * MANNSCHAFT - ABSTAND + nachwuchsbonus(h) * JUGENDLEITER,
    urteile = mische(JUGEND.talent[1].map((_, i) => i));
  h.jugend = [];
  for (const pos of positionen(c).slice(0, zufall() < ZWEI ? 2 : 1)) {
    const p = neuerSpieler(pos, 5, zufallszahl(17, 18), undefined, [...c.pl, ...h.jugend.map((a) => a.p)], c.base);
    p.s = +begrenze(niveau + ZUSCHLAG[p.tal] + (zufall() * 2 - 1) * STREUUNG, 1.5, 9.9).toFixed(1);
    werteVon(p);
    h.jugend.push({ p, auf: waehle(JUGEND.auf[pos]), urteil: urteile.pop() });
  }
  h.news.push(
    h.jugend.length > 1
      ? "Zwei aus der eigenen Jugend hoffen auf einen Profivertrag. Sie warten vor dem Büro."
      : "Einer aus der eigenen Jugend hofft auf einen Profivertrag. Er wartet vor dem Büro.",
  );
}

/** Was der Jugendleiter über das Talent sagt. Richtet sich nach seiner Schätzung, nicht nach der
    Wahrheit. `a.urteil` ist die Nummer des Spruchs. */
export const urteilUeber = (h, a) => JUGEND.talent[geschaetztesTalent(h, a.p, "jugend")][a.urteil];

const meldung = (art, p) => waehle(JUGEND[art]).replace("{n}", p.n);

/** Übernimmt einen Jugendspieler. Er kennt den Verein, deshalb leidet die Eingespieltheit nicht,
    und er zählt nicht als Neuzugang des Transferfensters. */
export function uebernimm(S, h, nr) {
  const a = h.jugend?.[nr],
    c = S.clubs[h.club];
  if (!a || a.done || zugangVerboten(c, a.p)) return;
  frischeIds(S);
  nimmAuf(c, a.p);
  a.p.lehre = S.season;
  /* Eigengewächse mag die Kurve besonders */
  a.p.eigen = 1;
  ergaenzeElf(c);
  h.jugend[nr] = { done: meldung("ja", a.p) };
}

export function schickeWeg(h, nr) {
  const a = h.jugend?.[nr];
  if (a && !a.done) h.jugend[nr] = { done: meldung("nein", a.p) };
}

/** Am Ende der Vorbereitung verfallen offene Angebote. */
export function schliesseJugend(h) {
  for (const a of h.jugend || []) if (!a.done) h.news.push(meldung("zuspaet", a.p));
  delete h.jugend;
}
