/* Seiten nach dem Spieltag und am Saisonende */
import { ansicht as tabelle } from "./tabelle.js";
import { POKALE } from "../datenbank/index.js";
import { europafelder, offeneAuslosungen, rundenname, rundennummer, vorErsterAuslosung } from "../kern/europa.js";
import {
  AMATEURE,
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  ligadaten,
  neueSaison,
  saisonziel,
  tabellenplatz,
} from "../kern/liga.js";
import { alsMark, fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { torjaeger } from "../kern/archiv.js";
import { rueckblick } from "../kern/vorsaison.js";
import { beginneWoche } from "../kern/woche.js";
import { WOCHEN, istWinter, naechsteVorbereitungswoche } from "../kern/vorbereitung.js";
import { ordneTabellenseite, zustand } from "../oberflaeche/zustand.js";

export function ansichtErgebnis() {
  const S = zustand.spiel,
    titel = S.ergebnis ? `${POKALE[S.ergebnis].name}, Endstand` : `${S.rd}. Spieltag, Endstand`,
    weiter = offeneAuslosungen(S).length
      ? "Weiter zur Auslosung"
      : S.ergebnis
        ? "Weiter zum Wochenende"
        : "Zum Büro";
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
    danach = istWinter(S)
      ? `Auf zum ${S.rd + 1}. Spieltag`
      : S.eu?.P?.frueh
        ? `Auf zum ${POKALE.P.name}`
        : "Auf zum 1. Spieltag";
  return `<div class="head"><span class="y">${istWinter(S) ? "Winterpause" : "Vorbereitung"}, Woche ${S.vorb} von ${WOCHEN}</span><span>Saison ${S.season}</span></div><div class="cols">${S.hum.map(testbericht).join("")}</div>${fussleiste(`<button class="go" data-a="vorb">${S.vorb < WOCHEN ? (vorErsterAuslosung(S) ? "Weiter zur Auslosung" : "Zweite Woche") : danach}</button>`)}`;
}

function fazit(q, wechsel, felder) {
  const S = zustand.spiel,
    k = tabellenplatz(S, q.club),
    liga = ligadaten(ligaVon(S, q.club).id),
    runter = wechsel.find((w) => w.ab.includes(q.club)),
    text = wechsel.some((w) => w.auf.includes(q.club))
      ? "AUFSTIEG! Der Rathausbalkon ist reserviert."
      : runter
        ? runter.unten === AMATEURE
          ? "Abstieg zu den Amateuren! Dein Schreibtisch steht schon auf dem Parkplatz. Nächste Saison musst du woanders anfangen."
          : "Abstieg. Der Vorstand möchte „mal reden“. Laut."
        : k === 1
          ? "Bierdusche! Der Anzug ist hin."
          : k <= saisonziel(S, q.club)
            ? "Vorstandsziel erreicht, es gibt Schnittchen."
            : "Der Vorstand möchte „mal reden“.",
    pokal = Object.keys(felder).find((p) => felder[p].includes(q.club)),
    europa = pokal ? ` Nächste Saison: ${POKALE[pokal].name}.` : "";
  if (q.gefeuert)
    return `<p style="margin-top:8px"><span class="y">${sicher(q.n)}</span>: <span class="r">ENTLASSEN!</span> Der Vorstand von ${sicher(q.gefeuert.von)} hatte kein Vertrauen mehr. Nächste Saison sitzt du auf der Bank von ${sicher(S.clubs[q.club].n)}.</p>`;
  return `<p style="margin-top:8px"><span class="y">${sicher(q.n)}</span>: Platz ${k} in der ${liga.name} mit ${sicher(S.clubs[q.club].s)}. ${text}${europa}</p>`;
}

export function ansichtSaisonende() {
  const S = zustand.spiel,
    erste = S.ligen[0],
    meister = (l) => S.clubs[berechneTabelle(S, l)[0].i],
    [[koenig, , treffer]] = torjaeger(S, erste),
    wechsel = aufUndAbstieg(S),
    ende = rueckblick(S),
    felder = europafelder(ende),
    namen = (l) => l.map((i) => sicher(S.clubs[i].s)).join(", ");
  return `<div class="box"><h1>Meister: ${sicher(meister(erste).n)}</h1><p style="margin-top:8px">Torschützenkönig: ${sicher(koenig)} mit ${treffer} Treffern.</p>${S.hum.map((q) => fazit(q, wechsel, felder)).join("")}</div>
 <div class="cols"><div class="box"><h2>Auf und Ab</h2>${wechsel.map((w) => `<p class="c">${ligadaten(w.oben).name} / ${ligadaten(w.unten)?.name || "Amateure"}</p><p><span class="g">▲</span> ${namen(w.auf)}</p><p style="margin-bottom:8px"><span class="r">▼</span> ${namen(w.ab)}</p>`).join("")}</div>
 <div class="box"><h2>Pokale und Ausland</h2>${
   S.eu
     ? Object.entries(POKALE)
         .map(
           ([k, p]) =>
             `<p>${p.name}: <span class="y">${!S.eu[k] ? "ab nächster Saison" : S.eu[k].sieger == null ? rundenname(k, rundennummer(S, k)) : sicher(S.clubs[S.eu[k].sieger].n)}</span></p>`,
         )
         .join("")
     : ""
 }${S.ligen
   .filter((l) => l !== erste && ligadaten(l.id).europaplaetze)
   .map(
     (l) =>
       `<p><span class="c">${ligadaten(l.id).land}</span>: Meister ${sicher(meister(l).s)}, Pokalsieger ${sicher(S.clubs[ende.pokal[l.id][0]].s)}</p>`,
   )
   .join(
     "",
   )}</div></div>${tabelle()}${fussleiste('<button class="go" data-a="season">Neue Saison</button>')}`;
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
  season() {
    neueSaison(zustand.spiel);
    insBuero();
  },
};
