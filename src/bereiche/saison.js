/* Seiten nach dem Spieltag und am Saisonende */
import { ansicht as tabelle } from "./tabelle.js";
import { berechneTabelle, neueSaison, saisonziel, tabellenplatz } from "../kern/liga.js";
import { fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { zustand } from "../oberflaeche/zustand.js";

export function ansichtErgebnis() {
  return `<div class="head"><span class="y">${zustand.spiel.rd}. Spieltag, Endstand</span><span>Saison ${zustand.spiel.season}</span></div>${tabelle()}${fussleiste('<button class="go" data-a="week">Nächste Woche</button>')}`;
}

export function ansichtSaisonende() {
  const t = berechneTabelle(zustand.spiel),
    w = zustand.spiel.clubs[t[0].i],
    top = zustand.spiel.clubs.flatMap((c) => c.pl).sort((a, b) => b.g - a.g)[0];
  return `<div class="box"><h1>Meister: ${sicher(w.n)}</h1><p style="margin-top:8px">Torschützenkönig: ${sicher(top.n)} mit ${top.g} Treffern.</p>${zustand.spiel.hum
    .map((q) => {
      const k = tabellenplatz(zustand.spiel, q.club);
      return `<p style="margin-top:8px"><span class="y">${sicher(q.n)}</span>: Platz ${k} mit ${sicher(zustand.spiel.clubs[q.club].s)}. ${k === 1 ? "Bierdusche! Der Anzug ist hin." : k <= saisonziel(zustand.spiel, q.club) ? "Vorstandsziel erreicht, es gibt Schnittchen." : "Der Vorstand möchte „mal reden“."}</p>`;
    })
    .join("")}</div>${tabelle()}${fussleiste('<button class="go" data-a="season">Neue Saison</button>')}`;
}

export const aktionen = {
  week() {
    zustand.spiel.phase = "office";
    zustand.bereit = false;
    zustand.reiter = "buero";
  },
  season() {
    neueSaison(zustand.spiel);
    zustand.bereit = false;
    zustand.reiter = "buero";
  },
};
