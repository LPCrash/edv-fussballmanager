/* Wiederverwendbare Teile der Oberfläche */
import { EIGENSCHAFTEN } from "../datenbank/index.js";
import { bericht } from "../kern/beobachtung.js";
import { POSITIONEN, einsatzbereit, spielerVon } from "../kern/spieler.js";
import { aktuellerVerein, zustand } from "./zustand.js";
import { wechsle } from "../kern/spielberechnung.js";
import { reinerText } from "../kern/spieltexte.js";
import { trikotfarben } from "./trikot.js";

export const $ = (q) => document.querySelector(q);

export const app = $("#app");

/** Macht Text sicher für die Ausgabe als HTML. */
export const sicher = (t) => String(t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";");

/** Name auf einem kleinen Schild in den Farben des Trikots. */
export const namensschild = (name, trikot) =>
  `<span class="schild" style="${trikotfarben(trikot)}">${sicher(name)}</span>`;

/** Spieltagszeile als HTML, alle Namen als Schild ihrer Mannschaft. */
export const zeilentext = (l) =>
  l.teile
    ? l.teile
        .map((x) => (x.n == null ? sicher(x) : namensschild(x.n, zustand.partie.trikots[l.g][x.s])))
        .join("")
        /* Satzzeichen bleiben am Schild, sonst rutschen sie allein in die nächste Zeile */
        .replace(/<span class="schild"[^>]*>[^<]*<\/span>[!,.:]/g, '<span class="fest">$&</span>')
    : sicher(l.t);

/** Zeile zu einer Mannschaft außerhalb der Spielberechnung, etwa ein Wechsel. */
export function mannschaftszeile(x, k, stuecke) {
  const { d, min } = zustand.partie,
    g = d.findIndex((m) => m.s.includes(x)),
    s = d[g].s.indexOf(x),
    teile = stuecke.map((q) => (q.n == null ? q : { ...q, s }));
  return { min, k, g, ci: x.ci, hu: true, t: reinerText(teile), teile };
}

export const alsMark = (v) => (v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("de") + " T";

export const formpfeil = (f) => (f >= 1 ? '<i class="g">▲</i>' : f <= -1 ? '<i class="r">▼</i>' : "<i>–</i>");

export const balken = (n, v) =>
  `<div>${n}: ${Math.round(v)} %</div><div class="meter"><b style="width:${v}%;background:${v < 30 ? "#ff5a5a" : v < 55 ? "var(--yel)" : "var(--lime)"}"></b></div>`;

export function spielerzeile(p, slot, dis) {
  const st = p.inj
    ? `<span class="r">verletzt${p.nu ? "" : ", " + p.inj + " Wo."}</span>`
    : p.sus
      ? `<span class="r">gesperrt, ${p.sus} Sp.</span>`
      : [p.t ? EIGENSCHAFTEN[p.t].name : "", p.g ? p.g + " Tore" : ""].filter(Boolean).join(", ") ||
        p.age + " Jahre";
  return `<button class="pl ${zustand.markiert === p.id ? "sel" : ""}" data-a="pl" data-v="${p.id}" ${dis ? "disabled" : ""}><span class="${slot && slot !== p.pos ? "r" : "c"}">${POSITIONEN[p.pos]}</span><span>${sicher(p.n)}<small>${st}</small></span><i class="y">${Math.round(p.s)}</i>${formpfeil(p.form)}<i class="${p.fit < 65 ? "r" : ""}">${Math.round(p.fit)}%</i></button>`;
}

export const listenkopf = (t) =>
  `<div class="pl hd"><span></span><span>${t}</span><i title="Stärke">St</i><i title="Form">Fo</i><i>Fit</i></div>`;

export function aufstellungsliste(xi, sl, c, bn, dis) {
  return `<div class="cols"><div class="box"><h2>Die Elf</h2>${listenkopf("")}${xi
    .map((id, i) => {
      const p = spielerVon(c, id);
      return (
        (i && sl[i] !== sl[i - 1] ? '<div style="height:8px"></div>' : "") +
        (p
          ? spielerzeile(p, sl[i])
          : `<div class="pl r"><span>${POSITIONEN[sl[i]]}</span><span>unbesetzt</span></div>`)
      );
    })
    .join(
      "",
    )}</div><div class="box"><h2>Bank</h2>${listenkopf("")}${bn.map((p) => spielerzeile(p, "", dis || !einsatzbereit(p))).join("")}</div></div>`;
}

export const knopfleiste = (a, cur, o) =>
  `<div class="row" style="margin-bottom:10px">${o.map(([v, n]) => `<button data-a="${a}" data-v="${v}" class="${cur == v ? "on" : ""}">${n}</button>`).join("")}</div>`;

export const taktikwahl = (t) =>
  `<p>Ausrichtung</p>${knopfleiste("aus", t.aus, [
    [-1, "Mauern"],
    [0, "Normal"],
    [1, "Alle vor"],
  ])}<p>Einsatz</p>${knopfleiste("ein", t.ein, [
    [-1, "Brav"],
    [0, "Normal"],
    [1, "Eisenhart"],
  ])}`;

/** Was der Scout über den nächsten Gegner weiß; leer ohne Scout. */
export function scoutbericht(h) {
  const b = bericht(zustand.spiel, h);
  return b
    ? `<p class="c">Scout: Gegner spielt ${b.sicher ? "" : "meist "}<span style="white-space:nowrap">${b.system}</span>.</p><p>${b.schwach.text} <span class="y">Dagegen hilft: ${b.schwach.rat}.</span></p>`
    : "";
}

/** Ergebnisse als Liste; jede Zeile ist { h, a, erg, neu }. */
export const ergebnisliste = (zeilen) =>
  zeilen
    .map(
      ({ h, a, erg, neu }) =>
        `<div class="gm ${neu ? "new" : ""}"><span>${sicher(zustand.spiel.clubs[h].s)}</span><b>${erg.join(":")}</b><span>${sicher(zustand.spiel.clubs[a].s)}</span></div>`,
    )
    .join("");

export function fussleiste(b) {
  return `<div class="foot"><div>${b}</div></div>`;
}

/** Erster Tipp markiert, zweiter tauscht oder wechselt ein. */
export function tippeSpielerAn(id) {
  if (zustand.markiert == null) {
    zustand.markiert = id;
    return;
  }
  if (zustand.markiert === id) {
    zustand.markiert = null;
    return;
  }
  const x = zustand.partie && zustand.partie.bench,
    xi = x ? x.xi : aktuellerVerein().xi,
    i = xi.indexOf(zustand.markiert),
    j = xi.indexOf(id);
  if (i >= 0 && j >= 0) [xi[i], xi[j]] = [xi[j], xi[i]];
  else if (i < 0 && j < 0) {
    zustand.markiert = id;
    return;
  } else {
    const k = i >= 0 ? i : j,
      neu = i >= 0 ? id : zustand.markiert;
    if (x) {
      if (x.subs) {
        const o = spielerVon(x.c, xi[k]);
        wechsle(x, k, neu);
        zustand.partie.lines.push(
          mannschaftszeile(x, "g", [
            "Wechsel bei ",
            { n: x.c.s },
            ": ",
            { n: spielerVon(x.c, neu).n },
            " kommt",
            ...(o ? [" für ", { n: o.n }] : []),
            ".",
          ]),
        );
      }
    } else xi[k] = neu;
  }
  zustand.markiert = null;
}
