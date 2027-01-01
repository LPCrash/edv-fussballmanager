/* Seiten nach dem Spieltag und nach Testspielen */
import { ansicht as tabelle } from "./tabelle.js";
import { POKALE } from "../datenbank/index.js";
import { endspieleOhneManager, offeneAuslosungen, offeneEndspiele, pokaltermine, rundennummer, vorErsterAuslosung } from "../kern/europa.js";
import { pokaldatum } from "../kern/kalender.js";
import { SPIELTAGE } from "../kern/liga.js";
import { alsMark, eingespieltzeile, fussleiste, listenname, sicher, tendenz } from "../oberflaeche/bausteine.js";
import { fitnessbericht } from "../kern/kabine.js";
import { beginneWoche } from "../kern/woche.js";
import { trophaee } from "../oberflaeche/trophaeen.js";
import { WOCHEN, istWinter, naechsteVorbereitungswoche } from "../kern/vorbereitung.js";
import { ordneTabellenseite, zeigeBereich, zustand } from "../oberflaeche/zustand.js";

/** Wohin es nach dem letzten Spieltag oder einem Endspiel weitergeht. */
function nachSaisonende(S) {
  const ohne = endspieleOhneManager(S);
  if (ohne.length) return ohne.length > 1 ? "Zu den Endspielen" : `Zum Finale im ${POKALE[ohne[0]].name}`;
  return offeneEndspiele(S).length ? "Zum Büro" : "Zum Saisonabschluss";
}

export function ansichtErgebnis() {
  const S = zustand.spiel,
    titel = S.ergebnis ? `${POKALE[S.ergebnis].name}, Endstand` : `${S.rd}. Spieltag, Endstand`,
    weiter = S.rd >= SPIELTAGE ? nachSaisonende(S) : offeneAuslosungen(S).length ? "Weiter zur Auslosung" : "Zum Büro";
  return `<div class="head"><span class="y">${titel}</span><span>Saison ${S.season}</span></div>${tabelle(S.ergebnis)}${fussleiste(`<button class="go" data-a="week">${weiter}</button>`)}`;
}

/** Endspiele ohne Manager, alle auf einer Seite. */
export function ansichtEndspiele() {
  const S = zustand.spiel,
    endspiel = (k) => {
      const e = S.eu[k],
        { a, b, hin, w, zus } = e.runden.at(-1)[0],
        verein = (i) => `<span class="${i === w ? "y" : ""}">${listenname(S.clubs[i])}</span>`;
      return `<li>${trophaee(k)}<div><small>${POKALE[k].name}, ${pokaldatum(pokaltermine(k, rundennummer(S, k), e).tage[0])}</small>${verein(a)} – ${verein(b)} <span class="fest">${hin.join(":")}${zus ? ` ${zus}` : ""}</span></div></li>`;
    };
  return `<div class="head"><span class="y">${S.endspiele.length > 1 ? "Die Endspiele" : "Das Endspiel"}</span><span>Saison ${S.season}</span></div><div class="box"><ul class="titel">${S.endspiele.map(endspiel).join("")}</ul><p class="dim">Ohne euch, aber mit Bratwurst vor dem Fernseher.</p></div>${fussleiste(`<button class="go" data-a="week">${S.europawoche ? "Zum Büro" : "Zum Saisonabschluss"}</button>`)}`;
}

function testbericht(h) {
  const e = h.testergebnis,
    schuetzen = e.tore.map(([min, n]) => `${sicher(n)} (${min}.)`).join(", "),
    fit = fitnessbericht(e.fit);
  return `<div class="box"><h2>${sicher(zustand.spiel.clubs[h.club].n)}</h2>${
    e.g
      ? `<p>Testspiel gegen <span class="c">${sicher(e.gegner)}</span></p><p class="y" style="font-size:52px;line-height:1">${e.g.join(":")}</p>${schuetzen ? `<p>Tore: ${schuetzen}</p>` : ""}`
      : "<p>Kein Testspiel. Die Liegestühle waren gut besetzt.</p>"
  }<div style="margin-top:10px">${eingespieltzeile(e.f, e.eing[1], e.eing[0])}<p>Fitness: ${fit.text}${fit.d ? ` ${tendenz(fit.d * 3)}` : ""}</p>${e.geld ? `<p>Einnahmen: <span class="g">${alsMark(e.geld)}</span></p>` : ""}${e.verletzt.length ? `<p class="r">Verletzt: ${e.verletzt.map(sicher).join(", ")}</p>` : ""}</div></div>`;
}

export function ansichtTestspiele() {
  const S = zustand.spiel,
    weiter = vorErsterAuslosung(S) ? "Weiter zur Auslosung" : "Zum Büro";
  return `<div class="head"><span class="y">${istWinter(S) ? "Winterpause" : "Vorbereitung"}, Woche ${S.vorb} von ${WOCHEN}</span><span>Saison ${S.season}</span></div><div class="cols">${S.hum.map(testbericht).join("")}</div>${fussleiste(`<button class="go" data-a="vorb">${weiter}</button>`)}`;
}

function insBuero() {
  zustand.bereit = false;
  zeigeBereich("buero");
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
