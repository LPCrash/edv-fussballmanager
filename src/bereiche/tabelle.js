/* Tabelle, letzte Ergebnisse, Torjäger */
import { berechneTabelle } from "../kern/liga.js";
import { ergebnisliste, sicher } from "../oberflaeche/bausteine.js";
import { zustand } from "../oberflaeche/zustand.js";

export function ansicht() {
  const t = berechneTabelle(zustand.spiel),
    hu = new Map(zustand.spiel.hum.map((h) => [h.club, h.n])),
    sc = zustand.spiel.clubs
      .flatMap((c) => c.pl.map((p) => [p, c]))
      .filter((a) => a[0].g)
      .sort((a, b) => b[0].g - a[0].g)
      .slice(0, 8);
  return `<div class="cols"><div class="box"><h2>Tabelle</h2><table><thead><tr><th></th><th>Verein</th><th>Sp</th><th>Diff</th><th>Pkt</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${hu.has(r.i) ? "me" : ""} ${i === 15 ? "cut" : ""}"><td>${i + 1}</td><td>${sicher(zustand.spiel.clubs[r.i].s)}</td><td>${r.sp}</td><td>${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</td><td>${r.p}</td></tr>`).join("")}</tbody></table><p class="dim" style="margin-top:8px">Zwei Punkte pro Sieg, wie früher.</p></div>
 <div>${zustand.spiel.res.length ? `<div class="box"><h2>${zustand.spiel.rd}. Spieltag</h2>${ergebnisliste(zustand.spiel.fx[zustand.spiel.rd - 1], zustand.spiel.res[zustand.spiel.rd - 1])}</div>` : ""}<div class="box"><h2>Torjäger</h2>${sc.length ? sc.map(([p, c]) => `<div style="display:flex;justify-content:space-between"><span>${sicher(p.n)} <span class="dim">${sicher(c.s)}</span></span><span class="y">${p.g}</span></div>`).join("") : "<p>Noch hat niemand getroffen.</p>"}</div></div></div>`;
}
