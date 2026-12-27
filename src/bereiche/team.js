/* Team: Taktik und Aufstellung */
import { FORMATIONEN } from "../datenbank/index.js";
import { aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { aufstellungsliste, knopfleiste, taktikwahl, tippeSpielerAn } from "../oberflaeche/bausteine.js";
import { besteElf, elfStaerke, ergaenzeElf, positionenIn } from "../kern/aufstellung.js";

export function ansicht() {
  const c = aktuellerVerein(),
    sl = positionenIn(c.tac.f);
  ergaenzeElf(c);
  return `<div class="box"><h2>Taktik</h2><p>Formation</p>${knopfleiste(
    "form",
    c.tac.f,
    Object.keys(FORMATIONEN).map((f) => [f, f]),
  )}${taktikwahl(c.tac)}<button data-a="auto" style="width:100%">Beste Elf aufstellen (jetzt ${elfStaerke(c)})</button></div>
 <p style="margin-top:12px" class="y">${zustand.markiert ? "Jetzt den zweiten Spieler antippen." : "Zwei Spieler antippen, um sie zu tauschen."}</p>${aufstellungsliste(
   c.xi,
   sl,
   c,
   c.pl.filter((p) => !c.xi.includes(p.id)),
 )}`;
}

export const aktionen = {
  form(v) {
    const c = aktuellerVerein();
    c.tac.f = v;
    c.xi = besteElf(c);
    zustand.markiert = null;
  },
  auto() {
    const c = aktuellerVerein();
    c.xi = besteElf(c);
    zustand.markiert = null;
  },
  aus(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.aus = +v;
  },
  ein(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.ein = +v;
  },
  pl(v) {
    tippeSpielerAn(+v);
  },
};
