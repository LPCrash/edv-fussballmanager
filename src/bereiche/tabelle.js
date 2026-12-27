/* Tabelle: Ligen, Europapokale, letzte Ergebnisse, Torjäger */
import { AUFSTEIGER, DEUTSCHE_LIGEN, berechneTabelle, ligaVon, ligadaten } from "../kern/liga.js";
import { vorjahreserfolge } from "../kern/vorsaison.js";
import { LIGEN, POKALE } from "../datenbank/index.js";
import { RUNDEN } from "../kern/europa.js";
import { aktuellerManager, zustand } from "../oberflaeche/zustand.js";
import { ergebnisliste, knopfleiste, sicher } from "../oberflaeche/bausteine.js";

const manager = () => new Map(zustand.spiel.hum.map((h) => [h.club, h.n]));

function auswahl(wb) {
  return `<div class="box"><h2>Wettbewerb</h2>${knopfleiste(
    "wb",
    wb,
    LIGEN.filter((l) => DEUTSCHE_LIGEN.includes(l.id)).map((l) => [l.id, l.name]),
  )}<div class="laender">${knopfleiste(
    "wb",
    wb,
    LIGEN.filter((l) => !DEUTSCHE_LIGEN.includes(l.id)).map((l) => [l.id, l.land]),
  )}</div>${knopfleiste(
    "wb",
    wb,
    Object.entries(POKALE).map(([k, p]) => [k, p.kurz]),
  )}</div>`;
}

/** Trennlinien und Erklärung: Europaplätze, Aufstieg, Abstieg. */
function grenzen(id, anzahl) {
  const stufe = DEUTSCHE_LIGEN.indexOf(id),
    uff = ligadaten(id).uffplaetze,
    ab = stufe >= 0 && stufe < DEUTSCHE_LIGEN.length - 1,
    linien = {},
    text = ["Drei Punkte pro Sieg."];
  if (uff) {
    linien[1] = "eu";
    linien[1 + uff] = "eu";
    text.push(
      `Platz 1: ${POKALE.L.kurz}. Platz 2 ${uff > 2 ? "bis" : "und"} ${1 + uff}: ${POKALE.U.kurz}. Pokalsieger dürfen ihren Titel verteidigen.`,
    );
  }
  if (stufe > 0) {
    linien[AUFSTEIGER] = "auf";
    text.push(`Die ersten ${AUFSTEIGER} steigen auf.`);
  }
  if (ab) {
    linien[anzahl - AUFSTEIGER] = "cut";
    text.push(`Die letzten ${AUFSTEIGER} steigen ab.`);
  }
  return { linien, text: text.join(" ") };
}

/** Zeichen für die Erfolge der Vorsaison: [Zeichen, Farbe, Erklärung] */
const ERFOLGE = {
  meister: ["M", "y", "Meister"],
  L: ["O", "c", POKALE.L.kurz],
  U: ["U", "p", POKALE.U.kurz],
  auf: ["▲", "g", "Aufsteiger"],
  ab: ["▼", "r", "Absteiger"],
};

const zeichen = (k) => `<b class="erfolg ${ERFOLGE[k][1]}" title="${ERFOLGE[k][2]}">${ERFOLGE[k][0]}</b>`;

/** Erklärt nur die Zeichen, die in der Tabelle vorkommen. */
function legende(tabelle) {
  const S = zustand.spiel,
    da = new Set(tabelle.flatMap((r) => vorjahreserfolge(S, r.i)));
  if (!S.vor)
    return '<p class="dim">Die Vorsaison ist in diesem Spielstand erst ab der nächsten Saison dabei.</p>';
  return da.size
    ? `<p class="legende"><span class="dim">Saison ${S.vor.season}:</span> ${Object.keys(ERFOLGE)
        .filter((k) => da.has(k))
        .map((k) => `<span>${zeichen(k)} ${ERFOLGE[k][2]}</span>`)
        .join(" ")}</p>`
    : "";
}

const saisonwahl = () => {
  const S = zustand.spiel;
  return S.vor
    ? knopfleiste("vorsaison", zustand.vorsaison ? 1 : 0, [
        [0, `Saison ${S.season}`],
        [1, `Vorsaison (${S.vor.season})`],
      ])
    : "";
};

const pokalsieger = () => {
  const S = zustand.spiel;
  return `<div class="box"><h2>Pokalsieger Saison ${S.vor.season}</h2>${Object.entries(POKALE)
    .map(
      ([k, p]) =>
        `<p>${zeichen(k)} ${p.name}: <span class="y">${S.vor.sieger[k] == null ? "nicht ausgespielt" : sicher(S.clubs[S.vor.sieger[k]].n)}</span></p>`,
    )
    .join("")}</div>`;
};

function ansichtLiga(liga) {
  const S = zustand.spiel,
    alt = zustand.vorsaison && S.vor,
    t = alt ? alt.tab[liga.id] : berechneTabelle(S, liga),
    hu = manager(),
    daten = ligadaten(liga.id),
    { linien, text } = grenzen(liga.id, t.length),
    deutsch = DEUTSCHE_LIGEN.includes(liga.id),
    n = liga.res.length,
    sc = liga.cl
      .map((i) => S.clubs[i])
      .flatMap((c) => c.pl.map((p) => [p, c]))
      .filter((a) => a[0].g)
      .sort((a, b) => b[0].g - a[0].g)
      .slice(0, 8);
  return `<div class="cols"><div class="box"><h2>${deutsch ? daten.name : `${daten.land}: ${daten.name}`}</h2>${saisonwahl()}<table><thead><tr><th></th><th>Verein</th><th>Sp</th><th>Diff</th><th>Pkt</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${hu.has(r.i) ? "me" : ""} ${linien[i + 1] || ""}"><td>${i + 1}</td><td>${[sicher(S.clubs[r.i].s), ...vorjahreserfolge(S, r.i).map(zeichen)].join(" ")}</td><td>${r.sp}</td><td>${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</td><td>${r.p}</td></tr>`).join("")}</tbody></table>${legende(t)}<p class="dim" style="margin-top:8px">${text}</p></div>
 <div>${alt ? pokalsieger() : ""}${n && !alt ? `<div class="box"><h2>${n}. Spieltag</h2>${ergebnisliste(liga.fx[n - 1].map(([h, a], i) => ({ h, a, erg: liga.res[n - 1][i] })))}</div>` : ""}${deutsch && !alt ? `<div class="box"><h2>Torjäger</h2>${sc.length ? sc.map(([p, c]) => `<div style="display:flex;justify-content:space-between"><span>${sicher(p.n)} <span class="dim">${sicher(c.s)}</span></span><span class="y">${p.g}</span></div>`).join("") : "<p>Noch hat niemand getroffen.</p>"}</div>` : ""}</div></div>`;
}

function pokalpaarung(p, hu, einzeln) {
  const S = zustand.spiel,
    zeile = (i, hin, rueck, zus) =>
      `<div class="${p.w === i ? "w" : p.w != null ? "dim" : ""}"><span>${hu.has(i) ? `<b>${sicher(S.clubs[i].s)}</b>` : sicher(S.clubs[i].s)} <small>${sicher(S.clubs[i].land || ligadaten(ligaVon(S, i).id).land)}</small></span><i>${hin ?? "–"}</i><i>${einzeln ? "" : (rueck ?? "–")}</i><i>${zus}</i></div>`;
  return `<div class="ko">${zeile(p.a, p.hin?.[0], p.rueck?.[1], p.zus)}${zeile(p.b, p.hin?.[1], p.rueck?.[0], "")}</div>`;
}

function ansichtPokal(k) {
  const S = zustand.spiel,
    p = POKALE[k],
    e = S.eu?.[k],
    hu = manager();
  if (!e)
    return `<div class="box"><h2>${p.name}</h2><p>Der Bus ist schon weg. Europa startet mit der nächsten Saison.</p></div>`;
  return `<div class="box"><h1>${p.name}</h1>${p.untertitel ? `<p class="c">${p.untertitel}</p>` : ""}<p style="margin-top:8px">${e.sieger != null ? `Sieger: <span class="y">${sicher(S.clubs[e.sieger].n)}</span>` : "Hin- und Rückspiel, Auswärtstore zählen bei Gleichstand doppelt. Danach Verlängerung und Elfmeterschießen."}</p>${S.vor?.sieger[k] != null ? `<p>Titelverteidiger: <span class="c">${sicher(S.clubs[S.vor.sieger[k]].n)}</span></p>` : ""}</div><div class="cols">${e.runden
    .map((r, i) => {
      const nr = p.ersteRunde + i,
        paare = [...r].sort((x, y) => (hu.has(y.a) || hu.has(y.b)) - (hu.has(x.a) || hu.has(x.b)));
      return `<div class="box"><h2>${RUNDEN[nr]}</h2>${paare.map((q) => pokalpaarung(q, hu, p.einzelfinale && nr === RUNDEN.length - 1)).join("")}</div>`;
    })
    .reverse()
    .join("")}</div>`;
}

/** `wb` gibt den Wettbewerb vor, sonst gilt die Auswahl oder die Liga des Managers. */
export function ansicht(wb) {
  const S = zustand.spiel,
    k = zustand.wettbewerb || wb || ligaVon(S, aktuellerManager().club).id;
  return auswahl(k) + (POKALE[k] ? ansichtPokal(k) : ansichtLiga(S.ligen.find((l) => l.id === k)));
}

export const aktionen = {
  wb(v) {
    zustand.wettbewerb = v;
  },
  vorsaison(v) {
    zustand.vorsaison = v === "1";
  },
};
