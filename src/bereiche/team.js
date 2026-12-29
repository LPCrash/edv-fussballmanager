/* Team: Taktik und Aufstellung */
import { FORMATIONEN } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import {
  aufstellungsliste,
  balken,
  knopfleiste,
  scoutbericht,
  taktikwahl,
  tauschhinweis,
  tippeSpielerAn,
} from "../oberflaeche/bausteine.js";
import { standardsImTeam } from "../oberflaeche/standards.js";
import { eingespieltheit, wirkung } from "../kern/eingespieltheit.js";
import { naechstesKonto } from "../kern/europa.js";
import { besteElf, elfStaerke, ergaenzeElf, positionenIn } from "../kern/aufstellung.js";

/** Wer gesperrt ist, hängt vom Wettbewerb des nächsten Spiels ab. */
const konto = () => naechstesKonto(zustand.spiel, aktuellerManager().club);

/** Was die Eingespieltheit im Spiel ausmacht, zum Beispiel „+2,4 % Stärke“. */
function wirkungstext(wert) {
  const w = (wirkung(wert) - 1) * 100;
  return (w < 0 ? "−" : "+") + Math.abs(w).toFixed(1).replace(".", ",") + " % Stärke";
}

export function ansicht() {
  const c = aktuellerVerein(),
    sl = positionenIn(c.tac.f),
    notiz = scoutbericht(aktuellerManager());
  ergaenzeElf(c, konto());
  const bank = c.pl.filter((p) => !c.xi.includes(p.id));
  return `<div class="box"><h2>Taktik</h2><p>Spielsystem und wie gut es sitzt</p>${knopfleiste(
    "form",
    c.tac.f,
    Object.keys(FORMATIONEN).map((f) => [f, `${f}<br><small>${Math.round(eingespieltheit(c, f))} %</small>`]),
  )}${balken(`Eingespielt im ${c.tac.f}`, eingespieltheit(c))}<p class="dim" style="margin-bottom:10px">Im Spiel: ${wirkungstext(eingespieltheit(c))}. Spiele und Taktiktafel verbessern das System, ungenutzte Systeme rosten langsam ein.</p>${taktikwahl(c.tac, eingespieltheit(c))}${notiz ? `<div style="margin-bottom:10px">${notiz}</div>` : ""}<button data-a="auto" style="width:100%">Beste Elf aufstellen (jetzt ${elfStaerke(c)})</button></div>
${standardsImTeam()}
 <p style="margin-top:12px" class="y">${tauschhinweis(c.xi, sl, c, bank) || "Zwei Spieler antippen, um sie zu tauschen."}</p>${aufstellungsliste(
   c.xi,
   sl,
   c,
   bank,
 )}`;
}

export const aktionen = {
  form(v) {
    const c = aktuellerVerein();
    c.tac.f = v;
    c.xi = besteElf(c, konto());
    zustand.markiert = null;
  },
  auto() {
    const c = aktuellerVerein();
    c.xi = besteElf(c, konto());
    zustand.markiert = null;
  },
  aus(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.aus = +v;
  },
  ein(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.ein = +v;
  },
  sw(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.sw = v;
  },
  pl(v) {
    tippeSpielerAn(+v);
  },
};
