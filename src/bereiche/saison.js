/* Seiten nach dem Spieltag und nach Testspielen */
import { ansicht as tabelle } from "./tabelle.js";
import { POKALE } from "../datenbank/index.js";
import { offeneAuslosungen, vorErsterAuslosung } from "../kern/europa.js";
import { alsMark, fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { beginneWoche } from "../kern/woche.js";
import { WOCHEN, istWinter, naechsteVorbereitungswoche } from "../kern/vorbereitung.js";
import { ordneTabellenseite, zustand } from "../oberflaeche/zustand.js";

export function ansichtErgebnis() {
  const S = zustand.spiel,
    titel = S.ergebnis ? `${POKALE[S.ergebnis].name}, Endstand` : `${S.rd}. Spieltag, Endstand`,
    weiter = offeneAuslosungen(S).length ? "Weiter zur Auslosung" : "Zum Büro";
  return `<div class="head"><span class="y">${titel}</span><span>Saison ${S.season}</span></div>${tabelle(S.ergebnis)}${fussleiste(`<button class="go" data-a="week">${weiter}</button>`)}`;
}

function testbericht(h) {
  const e = h.testergebnis,
    schuetzen = e.tore.map(([min, n]) => `${sicher(n)} (${min}.)`).join(", "),
    wert = (name, [vor, nach]) =>
      `<p>${name}: ${vor} % → <span class="${nach < vor ? "r" : "g"}">${nach} %</span></p>`;
  return `<div class="box"><h2>${sicher(zustand.spiel.clubs[h.club].n)}</h2>${
    e.g
      ? `<p>Testspiel gegen <span class="c">${sicher(e.gegner)}</span></p><p class="y" style="font-size:52px;line-height:1">${e.g.join(":")}</p>${schuetzen ? `<p>Tore: ${schuetzen}</p>` : ""}`
      : "<p>Kein Testspiel. Die Liegestühle waren gut besetzt.</p>"
  }<div style="margin-top:10px">${wert(`Eingespielt im ${e.f}`, e.eing)}${wert("Fitness im Schnitt", e.fit)}${e.geld ? `<p>Einnahmen: <span class="g">${alsMark(e.geld)}</span></p>` : ""}${e.verletzt.length ? `<p class="r">Verletzt: ${e.verletzt.map(sicher).join(", ")}</p>` : ""}</div></div>`;
}

export function ansichtTestspiele() {
  const S = zustand.spiel,
    weiter = vorErsterAuslosung(S) ? "Weiter zur Auslosung" : "Zum Büro";
  return `<div class="head"><span class="y">${istWinter(S) ? "Winterpause" : "Vorbereitung"}, Woche ${S.vorb} von ${WOCHEN}</span><span>Saison ${S.season}</span></div><div class="cols">${S.hum.map(testbericht).join("")}</div>${fussleiste(`<button class="go" data-a="vorb">${weiter}</button>`)}`;
}

function insBuero() {
  zustand.bereit = false;
  zustand.reiter = "buero";
  ordneTabellenseite();
}

export const aktionen = {
  week() {
    beginneWoche(zustand.spiel);
    insBuero();
  },
  vorb() {
    naechsteVorbereitungswoche(zustand.spiel);
    insBuero();
  },
};
