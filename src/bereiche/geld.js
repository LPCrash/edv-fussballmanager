/* Geld: Kasse, Eintritt, Stadionausbau */
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { alsMark, sicher } from "../oberflaeche/bausteine.js";
import { personalkosten } from "../kern/mitarbeiter.js";
import { gehaelter } from "../kern/verein.js";
import { sponsorenvertrag } from "../kern/woche.js";

export function ansicht() {
  const c = aktuellerVerein(),
    h = aktuellerManager(),
    sp = sponsorenvertrag(zustand.spiel, h.club, c.sp ?? 0);
  return `<div class="cols"><div><div class="box"><h2>Kasse: ${alsMark(c.cash)}</h2><p class="dim">T steht für Tausend Mark.</p>${h.bill ? `<p style="margin-top:10px" class="c">Letzte Abrechnung</p>${h.bill.map((b) => `<div style="display:flex;justify-content:space-between;gap:10px"><span>${sicher(b[0])}</span><span class="${b[1] < 0 ? "r" : "g"}">${alsMark(b[1])}</span></div>`).join("")}` : `<p style="margin-top:10px">Gehälter: ${alsMark(gehaelter(c) + personalkosten(zustand.spiel, h))} pro Woche. ${c.sp == null ? "Sponsor im Büro wählen." : "Sponsor: " + sp.name + "."}</p>`}</div></div>
 <div><div class="box"><h2>Eintrittspreis</h2><label for="price">Stehplatz: <span id="prv" class="y">${c.price} Mark</span></label><input id="price" type="range" min="5" max="35" value="${c.price}"><p class="dim">Teuer bringt Geld, vergrault aber die Kurve. Ab 19 Mark wird gemurrt.</p></div>
 <div class="box"><h2>Stadion: ${c.cap.toLocaleString("de")} Plätze</h2><button data-a="bau" ${c.cash < 350 ? "disabled" : ""} style="width:100%">1.000 Plätze anbauen (350 T)</button></div></div></div>`;
}

export const aktionen = {
  bau() {
    const c = aktuellerVerein();
    if (c.cash >= 350) {
      c.cash -= 350;
      c.cap += 1000;
    }
  },
};
