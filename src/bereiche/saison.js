/* Seiten nach dem Spieltag und am Saisonende */
import { ansicht as tabelle } from "./tabelle.js";
import { POKALE } from "../datenbank/index.js";
import { RUNDEN, naechsterDran, rundennummer } from "../kern/europa.js";
import {
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  ligadaten,
  neueSaison,
  saisonziel,
  tabellenplatz,
} from "../kern/liga.js";
import { fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { zustand } from "../oberflaeche/zustand.js";

export function ansichtErgebnis() {
  const S = zustand.spiel,
    titel = S.ergebnis ? "Europapokal, Endstand" : `${S.rd}. Spieltag, Endstand`;
  return `<div class="head"><span class="y">${titel}</span><span>Saison ${S.season}</span></div>${tabelle(S.ergebnis)}${fussleiste(`<button class="go" data-a="week">${S.europawoche ? "Zur Europawoche" : "Nächste Woche"}</button>`)}`;
}

function fazit(q, wechsel) {
  const S = zustand.spiel,
    k = tabellenplatz(S, q.club),
    liga = ligadaten(ligaVon(S, q.club).id),
    text = wechsel.some((w) => w.auf.includes(q.club))
      ? "AUFSTIEG! Der Rathausbalkon ist reserviert."
      : wechsel.some((w) => w.ab.includes(q.club))
        ? "Abstieg. Der Vorstand möchte „mal reden“. Laut."
        : k === 1
          ? "Bierdusche! Der Anzug ist hin."
          : k <= saisonziel(S, q.club)
            ? "Vorstandsziel erreicht, es gibt Schnittchen."
            : "Der Vorstand möchte „mal reden“.",
    europa = !liga.duselplaetze
      ? ""
      : k === 1
        ? ` Nächste Saison: ${POKALE.L.name}.`
        : k <= 1 + liga.duselplaetze
          ? ` Nächste Saison: ${POKALE.U.name}.`
          : "";
  return `<p style="margin-top:8px"><span class="y">${sicher(q.n)}</span>: Platz ${k} in der ${liga.name} mit ${sicher(S.clubs[q.club].s)}. ${text}${europa}</p>`;
}

export function ansichtSaisonende() {
  const S = zustand.spiel,
    erste = S.ligen[0],
    meister = (l) => S.clubs[berechneTabelle(S, l)[0].i],
    top = erste.cl.flatMap((i) => S.clubs[i].pl).sort((a, b) => b.g - a.g)[0],
    wechsel = aufUndAbstieg(S),
    namen = (l) => l.map((i) => sicher(S.clubs[i].s)).join(", ");
  return `<div class="box"><h1>Meister: ${sicher(meister(erste).n)}</h1><p style="margin-top:8px">Torschützenkönig: ${sicher(top.n)} mit ${top.g} Treffern.</p>${S.hum.map((q) => fazit(q, wechsel)).join("")}</div>
 <div class="cols"><div class="box"><h2>Auf und Ab</h2>${wechsel.map((w) => `<p class="c">${ligadaten(w.oben).name} / ${ligadaten(w.unten).name}</p><p><span class="g">▲</span> ${namen(w.auf)}</p><p style="margin-bottom:8px"><span class="r">▼</span> ${namen(w.ab)}</p>`).join("")}</div>
 <div class="box"><h2>Europa</h2>${
   S.eu
     ? Object.entries(POKALE)
         .map(
           ([k, p]) =>
             `<p>${p.name}: <span class="y">${S.eu[k].sieger == null ? RUNDEN[rundennummer(S, k)] : sicher(S.clubs[S.eu[k].sieger].n)}</span></p>`,
         )
         .join("")
     : ""
 }${S.ligen
   .filter((l) => l !== erste && ligadaten(l.id).duselplaetze)
   .map((l) => `<p>Meister ${ligadaten(l.id).land}: ${sicher(meister(l).n)}</p>`)
   .join(
     "",
   )}</div></div>${tabelle()}${fussleiste('<button class="go" data-a="season">Neue Saison</button>')}`;
}

function insBuero() {
  zustand.bereit = false;
  zustand.reiter = "buero";
  zustand.wettbewerb = null;
}

export const aktionen = {
  week() {
    zustand.spiel.phase = "office";
    zustand.spiel.turn = naechsterDran(zustand.spiel, 0);
    insBuero();
  },
  season() {
    neueSaison(zustand.spiel);
    insBuero();
  },
};
