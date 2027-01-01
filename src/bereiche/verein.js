/* Verein: „Geld“ mit Kasse, Trikotsponsor, Banden, Fernsehen und Saisonübersicht, „Stadion“ mit Eintritt und Ausbau */
import { BANDEN } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { alsMark, sicher } from "../oberflaeche/bausteine.js";
import {
  POSTEN,
  bandengeld,
  betriebskosten,
  buche,
  fernsehgeld,
  firmenspruch,
  halbserie,
  vertragstext,
  waehleBande,
  waehleSponsor,
} from "../kern/finanzen.js";
import { tabellenplatz } from "../kern/liga.js";
import { personalkosten } from "../kern/mitarbeiter.js";
import { gehaelter } from "../kern/verein.js";
import { MURRPREIS } from "../kern/fans.js";

const AUSBAU = 350;

const summe = (l) => l.reduce((s, v) => s + v, 0);

const farbe = (v) => (v < 0 ? "r" : "g");

const zeile = (text, v, klasse = "") =>
  `<div class="posten ${klasse}"><span>${sicher(text)}</span><span class="${farbe(v)}">${alsMark(v)}</span></div>`;

function kasse(h, c) {
  const S = zustand.spiel,
    feste = gehaelter(c) + personalkosten(S, h);
  return `<div class="box"><h2>Kasse: ${alsMark(c.cash)}</h2><p class="dim">T steht für Tausend Mark.</p>${
    h.bill
      ? `<p style="margin-top:10px" class="c">Letzte Abrechnung</p>${h.bill.map(([text, v]) => zeile(text, v)).join("")}${zeile("Unterm Strich", summe(h.bill.map((b) => b[1])), "summe")}`
      : `<p style="margin-top:10px">Gehälter: ${alsMark(feste)} pro Woche. Stadionbetrieb: ${alsMark(betriebskosten(c))} pro Heimspiel.</p>`
  }</div>`;
}

function bandentext(art) {
  const S = zustand.spiel;
  return BANDEN.arten[art].text.replace("{geld}", bandengeld(S, aktuellerManager().club, art).toLocaleString("de"));
}

function vertraege(h, c) {
  const S = zustand.spiel,
    platz = tabellenplatz(S, h.club),
    tv = fernsehgeld(S, h.club, platz);
  return `<div class="box"><h2>Werbung und Fernsehen</h2><p class="c">Trikotsponsor</p>${
    c.sp
      ? `<p>${sicher(c.sp.name)}: ${sicher(vertragstext(c.sp))}</p>`
      : `<p class="dim" style="margin-bottom:8px">Gilt für die ganze Saison. Ohne Wahl nimmt der Zeugwart die erste Firma.</p>${(h.angebote || [])
          .map(
            (v, i) =>
              `<button data-a="spon" data-v="${i}" class="angebot"><span class="y">${sicher(v.name)}</span><small>„${sicher(firmenspruch(v))}“</small>${sicher(vertragstext(v))}</button>`,
          )
          .join("")}`
  }<p class="c" style="margin-top:10px">Bandenwerbung, ${halbserie(S)}</p>${
    c.bande
      ? `<p>${sicher(c.bande.namen.join(" und "))}: ${sicher(bandentext(c.bande.art))}</p>`
      : `<p class="dim" style="margin-bottom:8px">Ohne Wahl hängt der Platzwart zum ersten Heimspiel die Firmen aus dem Ort auf.</p>${Object.entries(h.banden || {})
          .map(
            ([k, namen]) =>
              `<button data-a="bande" data-v="${k}" class="angebot"><span class="y">${BANDEN.arten[k].name}</span><small>${sicher(namen.join(", "))}</small>${sicher(bandentext(k))}</button>`,
          )
          .join("")}`
  }<p class="c" style="margin-top:10px">Fernsehen</p><p>${tv.toLocaleString("de")} T pro Spieltag auf Platz ${platz}. Weiter oben gibt es mehr, im Pokal extra.</p></div>`;
}

/** Alle Posten der Saison, daneben die letzte Saison. */
function uebersicht(h) {
  const { buch, vorbuch } = h,
    dabei = Object.keys(POSTEN).filter((k) => buch.posten[k] || vorbuch?.posten[k]),
    zelle = (v) => `<td class="${v ? farbe(v) : "dim"}">${v ? Math.round(v).toLocaleString("de").replace("-", "−") : "–"}</td>`,
    reihe = (name, wert) =>
      `<td>${name}</td>${zelle(wert(buch))}${vorbuch ? zelle(wert(vorbuch)) : ""}`;
  return `<div class="box"><h2>Saisonübersicht</h2>${
    dabei.length
      ? `<table class="buch"><thead><tr><th>in T</th><th>${vorbuch ? "Jetzt" : "Saison " + buch.season}</th>${vorbuch ? "<th>Vorsaison</th>" : ""}</tr></thead><tbody>${dabei.map((k) => `<tr>${reihe(POSTEN[k], (b) => b.posten[k] || 0)}</tr>`).join("")}<tr class="summe">${reihe("Unterm Strich", (b) => summe(Object.values(b.posten)))}</tr></tbody></table>`
      : '<p class="dim">Noch keine Mark bewegt.</p>'
  }${buch.ab > 1 ? `<p class="dim" style="margin-top:8px">Gezählt ab dem ${buch.ab}. Spieltag.</p>` : ""}</div>`;
}

export function ansichtGeld() {
  const c = aktuellerVerein(),
    h = aktuellerManager();
  return `<div class="cols"><div>${kasse(h, c)}${vertraege(h, c)}</div><div>${uebersicht(h)}</div></div>`;
}

export function ansichtStadion() {
  const c = aktuellerVerein();
  return `<div class="cols"><div class="box"><h2>Eintrittspreis</h2><label for="price">Stehplatz: <span id="prv" class="y">${c.price} Mark</span></label><input id="price" type="range" min="5" max="35" value="${c.price}"><p class="dim">Teuer bringt Geld, vergrault aber die Kurve. Ab ${MURRPREIS + 1} Mark wird nach jedem Heimspiel gemurrt. Gut gelaunte Fans kaufen mehr Wurst.</p></div>
 <div class="box"><h2>Stadion: ${c.cap.toLocaleString("de")} Plätze</h2><button data-a="bau" ${c.cash < AUSBAU ? "disabled" : ""} style="width:100%">1.000 Plätze anbauen (${AUSBAU} T)</button><p class="dim" style="margin-top:8px">Betrieb: ${alsMark(betriebskosten(c))} pro Heimspiel, auch für leere Plätze.</p></div></div>`;
}

export const aktionen = {
  bau() {
    const c = aktuellerVerein();
    if (c.cash < AUSBAU) return;
    buche(zustand.spiel, aktuellerManager(), "ausbau", -AUSBAU);
    c.cap += 1000;
  },
  spon(v) {
    waehleSponsor(zustand.spiel, aktuellerManager(), +v);
  },
  bande(v) {
    waehleBande(zustand.spiel, aktuellerManager(), v);
  },
};
