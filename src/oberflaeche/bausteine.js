/* Wiederverwendbare Teile der Oberfläche */
import { EIGENSCHAFTEN, SPIELWEISEN } from "../datenbank/index.js";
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

const PFEILE = { rein: '<span class="g">▲</span> ', raus: '<span class="r">▼</span> ' };

/** Spieltagszeile als HTML, alle Namen als Schild ihrer Mannschaft. */
export const zeilentext = (l) =>
  l.teile
    ? l.teile
        .map((x) => (x.n == null ? sicher(x) : mitPfeil(x.pfeil, namensschild(x.n, zustand.partie.trikots[l.g][x.s]))))
        .join("")
        /* Satzzeichen bleiben am Schild, sonst rutschen sie allein in die nächste Zeile */
        .replace(/<span class="schild"[^>]*>[^<]*<\/span>[!,.:]/g, '<span class="fest">$&</span>')
    : sicher(l.t);

/** Wechsel: Der Pfeil bleibt am Namen, auch wenn die Zeile umbricht. */
const mitPfeil = (pfeil, schild) => (pfeil ? `<span class="fest">${PFEILE[pfeil]}${schild}</span>` : schild);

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

/** Zeile unter Name und Alter: Ausfall, Eigenschaft und Tore, leer wenn es nichts gibt. */
export function spielerangaben(p) {
  const ausfall = p.inj
    ? `<span class="r">verletzt${p.nu ? "" : ", " + p.inj + " Wo."}</span>`
    : p.sus
      ? `<span class="r">gesperrt, ${p.sus} Sp.</span>`
      : "";
  return [
    ausfall,
    p.t ? EIGENSCHAFTEN[p.t].name : "",
    p.g ? p.g + (p.g === 1 ? " Tor" : " Tore") : "",
  ]
    .filter(Boolean)
    .map((x, i, alle) => `<span class="fest">${x}${i < alle.length - 1 ? "," : ""}</span>`)
    .join(" ");
}

export function spielerzeile(p, slot, dis) {
  return `<button class="pl ${zustand.markiert === p.id ? "sel" : ""}" data-a="pl" data-v="${p.id}" ${dis ? "disabled" : ""}><span class="${slot && slot !== p.pos ? "r" : "c"}">${POSITIONEN[p.pos]}</span><span>${sicher(p.n)} <span class="alter">${p.age} Jahre</span><small>${spielerangaben(p)}</small></span><i class="y">${Math.round(p.s)}</i>${formpfeil(p.form)}<i class="${p.fit < 65 ? "r" : ""}">${Math.round(p.fit)}%</i></button>`;
}

export const listenkopf = (t) =>
  `<div class="pl hd"><span></span><span>${t}</span><i title="Stärke">St</i><i title="Form">Fo</i><i>Fit</i></div>`;

/** Knopf „?“, der die Erklärung einer Seite auf- und zuklappt. */
export const hilfeknopf = () =>
  `<button data-a="hilfe" aria-label="Erklärung" aria-expanded="${zustand.hilfe}" class="${zustand.hilfe ? "on" : ""}">?</button>`;

const HILFE_ELF = `<div class="hilfe"><p>Neben dem Namen steht das Alter, darunter Verletzung oder Sperre, die besondere Eigenschaft und die Tore.</p><p>TW Torwart, AB Abwehr, MF Mittelfeld, ST Sturm: Das hat der Spieler gelernt.</p><p><span class="c">Türkis</span>: Er spielt auf seiner Position. Auf der Bank ist sie immer türkis.</p><p><span class="r">Rot</span>: Er steht auf der falschen Position und ist deutlich schwächer. Am schlimmsten wird es im Tor.</p><p><span class="y">St</span>: Stärke, höchstens 10.</p><p>Fo: Form, <span class="g">▲</span> gut, – normal, <span class="r">▼</span> schlecht.</p><p>Fit: Fitness, unter 65 % <span class="r">rot</span>. Müde Spieler sind schwächer.</p></div>`;

export function aufstellungsliste(xi, sl, c, bn, dis) {
  return `<div class="cols"><div class="box"><div class="blatt links"><h2>Die Elf</h2>${hilfeknopf()}</div>${zustand.hilfe ? HILFE_ELF : ""}${listenkopf("")}${xi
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

/** Kacheln mit Name und kurzer Erklärung; jeder Eintrag ist [Wert, Name, Erklärung]. */
export const kachelleiste = (a, cur, o, klasse = "") =>
  `<div class="kacheln ${klasse}">${o.map(([v, n, text, aus]) => `<button data-a="${a}" data-v="${v}" class="kachel ${cur === v ? "on" : ""}" ${aus ? "disabled" : ""}>${n}<small>${text}</small></button>`).join("")}</div>`;

const AUSRICHTUNG = {
  "-1": "Weniger Tore auf beiden Seiten. Gut bei Führung und gegen Stärkere.",
  0: "Von allem etwas, von nichts zu viel.",
  1: "Mehr Chancen für dich, aber auch für den Gegner. Gut bei Rückstand und gegen Schwächere.",
};
const EINSATZ = {
  "-1": "Etwas schwächer, dafür weniger Karten und frischere Beine.",
  0: "Hart, aber herzlich.",
  1: "Etwas stärker, dafür mehr Karten und müde Beine.",
};
const erklaerung = (t) => `<p class="dim erklaerung">${t}</p>`;

/** Spielweise, Ausrichtung und Einsatz. `eing` ist die Eingespieltheit des Systems `t.f`. */
export const taktikwahl = (t, eing) =>
  `<p>Spielweise</p>${kachelleiste(
    "sw",
    t.sw,
    Object.entries(SPIELWEISEN).map(([k, w]) => [k, w.name, `schlägt ${SPIELWEISEN[w.schlaegt].name}`]),
  )}${erklaerung(SPIELWEISEN[t.sw].wirkung)}${
    t.sw === "kurz" && eing < 50
      ? `<p class="r erklaerung">Das ${t.f} sitzt erst zu ${Math.round(eing)} %. Das wird holprig.</p>`
      : ""
  }<p>Ausrichtung</p>${knopfleiste("aus", t.aus, [
    [-1, "Mauern"],
    [0, "Normal"],
    [1, "Alle vor"],
  ])}${erklaerung(AUSRICHTUNG[t.aus])}<p>Einsatz</p>${knopfleiste("ein", t.ein, [
    [-1, "Brav"],
    [0, "Normal"],
    [1, "Eisenhart"],
  ])}${erklaerung(EINSATZ[t.ein])}`;

/** Spielweise und Ausrichtung in Worten, zum Beispiel „auf Konter und mauert“. */
export const beschreibeTaktik = ({ sw, aus }) =>
  SPIELWEISEN[sw].text + (aus > 0 ? " und stürmt mit allen Mann" : aus < 0 ? " und mauert" : "");

/** Was der Scout über den nächsten Gegner weiß; leer ohne Scout. */
export function scoutbericht(h) {
  const b = bericht(zustand.spiel, h);
  return b
    ? `<p class="c">Scout: Gegner spielt ${b.sicher ? "" : "meist "}<span style="white-space:nowrap">${b.system}</span>${b.sw ? ` ${beschreibeTaktik(b)}` : ""}.</p><p>${b.schwach.text} <span class="y">Dagegen hilft: ${b.schwach.rat}.</span></p>`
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
            { n: spielerVon(x.c, neu).n, pfeil: "rein" },
            ...(o ? [" ", { n: o.n, pfeil: "raus" }] : []),
          ]),
        );
      }
    } else xi[k] = neu;
  }
  zustand.markiert = null;
}
